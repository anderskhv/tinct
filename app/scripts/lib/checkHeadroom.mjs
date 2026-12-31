// Release pre-flight (30 Dec 2026, Anders: "I want smooth releases"): does one full acceptance (every check group,
// both browsers) fit in what is left today of every cap Tinct's own checks (`x-tinct-check: 1`) run into? Two
// releases rolled back that day on our own caps: the 60-a-minute narration ensure limit (R3) and the check listening
// pool (R4). Pure functions here; scripts/check-headroom.mjs reads the code and today's counters and calls them.
//
// The limits come from the code about to be deployed (a bundle may raise a check pool), the usage from the Worker
// now serving (its Durable Object counters outlive a deploy). Unit-tested in src/scripts.checkHeadroom.test.ts,
// which also proves the limits read here equal the ones the Worker exports.

/**
 * Seconds of recorded narration one full acceptance takes from the check listening pool. Only the inline audio
 * check (audio-smoke group) asks the deployed Worker for narration; every other audio check answers ensure itself.
 * Measured 30 Dec 2026: the 12 h pool (43,200 s) ran out on the 12th deploy run of the day, so about 3,900 s a run
 * (other scheduled checks included); a run that passed served 417 recorded chunks over 99 ensure calls. Doubled
 * for scripts/retry-once.sh, whose second run of a check starts from the beginning.
 */
export const ACCEPTANCE_LISTEN_SECONDS = 7_800
/** A tagged [reader-voice-qa] release runs one real guest Talk call (grok-capture-acceptance.mjs); others none. */
export const ACCEPTANCE_TALK_TRIALS = 1

const number = (text, name, file) => {
  const match = text.match(new RegExp(`(?:export\\s+)?const\\s+${name}\\s*=\\s*([0-9_.\\s*+]+?)\\s*(?:\\n|//|;)`))
  if (!match) throw new Error(`${name} not found in ${file}`)
  const expression = match[1].replace(/_/g, '').trim()
  if (!/^[0-9.]+(\s*[*+]\s*[0-9.]+)*$/.test(expression)) throw new Error(`${name} in ${file} is not a plain number: ${match[1]}`)
  return expression.split('+').reduce((sum, term) => sum + term.split('*').reduce((product, factor) => product * Number(factor), 1), 0)
}

/**
 * The caps as the code to be deployed sets them. `sources`: file name -> text for
 * src/worker/lib/listenTrial.ts, src/worker/lib/talkTrial.ts, src/worker/lib/aiUsage.ts,
 * src/worker/routes/narration.ts, wrangler.jsonc and scripts/check-inline-audio-loading.mjs.
 */
export function readLimits(sources) {
  const get = file => {
    if (typeof sources[file] !== 'string') throw new Error(`missing source ${file}`)
    return sources[file]
  }
  const listenTrial = get('src/worker/lib/listenTrial.ts')
  const talkTrial = get('src/worker/lib/talkTrial.ts')
  const narration = get('src/worker/routes/narration.ts')
  const inlineAudio = get('scripts/check-inline-audio-loading.mjs')
  const wrangler = get('wrangler.jsonc')
  const voice = get('src/worker/lib/aiUsage.ts').match(/voicePerMinute:\s*([0-9.]+)/)
  if (!voice) throw new Error('voicePerMinute not found in src/worker/lib/aiUsage.ts')
  const guestCents = wrangler.match(/"GUEST_AI_DAILY_CENTS":\s*"(\d+)"/)
  if (!guestCents) throw new Error('GUEST_AI_DAILY_CENTS not found in wrangler.jsonc')
  const talkSeconds = number(talkTrial, 'TALK_TRIAL_SECONDS', 'talkTrial.ts')
  return {
    listenSeconds: number(listenTrial, 'LISTEN_TRIAL_CHECK_SERVED_SECONDS', 'listenTrial.ts'),
    talkTrials: number(talkTrial, 'TALK_TRIAL_CHECKS_PER_DAY', 'talkTrial.ts'),
    // As talkTrial.ts TALK_TRIAL_RESERVE_MICROS: two minutes of Talk at the voice price, reserved per guest call.
    talkReserveMicros: Math.ceil(talkSeconds / 60 * Number(voice[1]) * 1_000_000),
    guestAiMicros: Number(guestCents[1]) * 10_000,
    ensurePerMinute: number(narration, 'NARRATION_ENSURE_RATE_PER_MINUTE', 'narration.ts'),
    ensurePaceMax: number(inlineAudio, 'ENSURE_PACE_MAX', 'check-inline-audio-loading.mjs'),
  }
}

/**
 * One row per cap: what one full acceptance needs, what is left today, and whether it fits.
 * `usage` is the body of GET /api/release/check-pools, or null when it could not be read (rows then carry used: null
 * and only the static checks decide). `voiceQa`: the release runs the tagged Grok microphone check.
 */
export function evaluateHeadroom({ limits, usage, voiceQa = false, listenNeed = ACCEPTANCE_LISTEN_SECONDS }) {
  const rows = []
  const daily = (cap, limit, used, need, unit, fix) => {
    const headroom = used == null ? null : Math.max(0, limit - used)
    rows.push({ cap, unit, limit, used, need, headroom, ok: need === 0 || used == null || used + need <= limit, fix })
  }
  daily('check listening pool (rl:listen-trial:<day>:check)', limits.listenSeconds, usage ? usage.listen.used : null, listenNeed, 's',
    'raise LISTEN_TRIAL_CHECK_SERVED_SECONDS (app/src/worker/lib/listenTrial.ts) in this bundle; it is a check-only pool')
  daily('check Talk trials (rl:talk-trial:<day>:check)', limits.talkTrials, usage ? usage.talk.used : null, voiceQa ? ACCEPTANCE_TALK_TRIALS : 0, 'calls',
    'raise TALK_TRIAL_CHECKS_PER_DAY (app/src/worker/lib/talkTrial.ts) in this bundle; it is a check-only pool')
  daily('signed-out AI ceiling (spend:guest-ai, shared with guests)', limits.guestAiMicros, usage ? usage.guestAi.usedMicros : null, voiceQa ? limits.talkReserveMicros : 0, 'µ$',
    'GUEST_AI_DAILY_CENTS (app/wrangler.jsonc) is a guest-facing limit: ask Anders, or release without [reader-voice-qa]')
  // Per minute and per runner IP (fixed 60 s window): the inline audio check paces itself so no 60 s holds more than
  // ENSURE_PACE_MAX calls, across retry-once's second run too. Nothing else on a check runner calls ensure live.
  rows.push({
    cap: 'narration ensure per IP per minute (narration:reader:<ip>)', unit: 'calls/min', limit: limits.ensurePerMinute, used: 0,
    need: limits.ensurePaceMax, headroom: limits.ensurePerMinute, ok: limits.ensurePaceMax <= limits.ensurePerMinute,
    fix: 'keep ENSURE_PACE_MAX (app/scripts/check-inline-audio-loading.mjs) at or below NARRATION_ENSURE_RATE_PER_MINUTE (app/src/worker/routes/narration.ts)',
  })
  return rows
}

/** Markdown table for the run summary, and one `::error::` line per cap without headroom. */
export function formatHeadroom(rows, { origin, day }) {
  const cell = value => value == null ? 'unknown' : String(value)
  const lines = [`Check headroom on ${origin}${day ? ` (UTC day ${day})` : ''}: one full acceptance, every group, both browsers.`, '',
    '| Cap | Limit | Used today | One acceptance needs | Left | Fits |', '|---|---|---|---|---|---|']
  for (const row of rows) lines.push(`| ${row.cap} | ${row.limit} ${row.unit} | ${cell(row.used)} | ${row.need} | ${cell(row.headroom)} | ${row.ok ? 'yes' : '**no**'} |`)
  const errors = rows.filter(row => !row.ok).map(row =>
    `::error::No headroom for one full acceptance in ${row.cap}: limit ${row.limit} ${row.unit}, used ${cell(row.used)}, needs ${row.need}. Fix: ${row.fix}.`)
  return { summary: lines.join('\n'), errors }
}
