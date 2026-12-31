import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
// @ts-expect-error: plain ES module without types (scripts/lib)
import { ACCEPTANCE_LISTEN_SECONDS, evaluateHeadroom, formatHeadroom, readLimits } from '../scripts/lib/checkHeadroom.mjs'
import { LISTEN_TRIAL_CHECK_SERVED_SECONDS } from './worker/lib/listenTrial'
import { TALK_TRIAL_CHECKS_PER_DAY, TALK_TRIAL_RESERVE_MICROS } from './worker/lib/talkTrial'
import { NARRATION_ENSURE_RATE_PER_MINUTE } from './worker/routes/narration'
import { guestAiDailyMicros } from './worker/lib/aiSpend'

const FILES = ['src/worker/lib/listenTrial.ts', 'src/worker/lib/talkTrial.ts', 'src/worker/lib/aiUsage.ts',
  'src/worker/routes/narration.ts', 'wrangler.jsonc', 'scripts/check-inline-audio-loading.mjs']
const sources = () => Object.fromEntries(FILES.map(file => [file, readFileSync(file, 'utf8')]))

type Row = { cap: string; ok: boolean; used: number | null; need: number; headroom: number | null; limit: number }
const limits = { listenSeconds: 43_200, talkTrials: 12, talkReserveMicros: 160_000, guestAiMicros: 50_000_000, ensurePerMinute: 60, ensurePaceMax: 45 }
const usage = (listen: number, talk = 0, guestAiMicros = 0) => ({ day: '2026-12-30', listen: { used: listen, resetAt: null }, talk: { used: talk, resetAt: null }, guestAi: { usedMicros: guestAiMicros } })
const row = (rows: Row[], start: string) => rows.find(item => item.cap.startsWith(start))!

describe('release pre-flight: limits come from the code about to be deployed', () => {
  it('reads exactly the values the Worker and the inline audio check use', () => {
    const read = readLimits(sources())
    expect(read.listenSeconds).toBe(LISTEN_TRIAL_CHECK_SERVED_SECONDS)
    expect(read.talkTrials).toBe(TALK_TRIAL_CHECKS_PER_DAY)
    expect(read.talkReserveMicros).toBe(TALK_TRIAL_RESERVE_MICROS)
    expect(read.ensurePerMinute).toBe(NARRATION_ENSURE_RATE_PER_MINUTE)
    const cents = JSON.parse(readFileSync('wrangler.jsonc', 'utf8').replace(/^\s*\/\/.*$/gm, '')).vars.GUEST_AI_DAILY_CENTS
    expect(read.guestAiMicros).toBe(guestAiDailyMicros({ GUEST_AI_DAILY_CENTS: cents }))
    expect(read.ensurePaceMax).toBe(Number(readFileSync('scripts/check-inline-audio-loading.mjs', 'utf8').match(/ENSURE_PACE_MAX = (\d+)/)![1]))
  })

  it('refuses a limit it cannot read instead of guessing', () => {
    const broken = { ...sources(), 'src/worker/lib/listenTrial.ts': 'export const LISTEN_TRIAL_CHECK_SERVED_SECONDS = hours(12)\n' }
    expect(() => readLimits(broken)).toThrow(/not a plain number|not found/)
    const { 'wrangler.jsonc': _omitted, ...missing } = sources()
    expect(() => readLimits(missing)).toThrow(/missing source wrangler.jsonc/)
  })
})

describe('release pre-flight: headroom math', () => {
  it('passes when one full acceptance fits in what is left of the check listening pool', () => {
    const rows = evaluateHeadroom({ limits, usage: usage(43_200 - ACCEPTANCE_LISTEN_SECONDS) }) as Row[]
    expect(row(rows, 'check listening pool')).toMatchObject({ ok: true, headroom: ACCEPTANCE_LISTEN_SECONDS, need: ACCEPTANCE_LISTEN_SECONDS })
    expect(rows.every(item => item.ok)).toBe(true)
  })

  it('fails one second short, and names the cap and the fix (30 Dec 2026, R4)', () => {
    const rows = evaluateHeadroom({ limits, usage: usage(43_200 - ACCEPTANCE_LISTEN_SECONDS + 1) }) as Row[]
    expect(row(rows, 'check listening pool').ok).toBe(false)
    const { errors, summary } = formatHeadroom(rows, { origin: 'https://tinct.app', day: '2026-12-30' })
    expect(errors).toHaveLength(1)
    expect(errors[0]).toMatch(/^::error::No headroom .*rl:listen-trial:<day>:check.*LISTEN_TRIAL_CHECK_SERVED_SECONDS/)
    expect(summary).toContain('| **no** |')
  })

  it('a pool already over its limit has no headroom (never negative)', () => {
    expect(row(evaluateHeadroom({ limits, usage: usage(50_000) }) as Row[], 'check listening pool')).toMatchObject({ ok: false, headroom: 0 })
  })

  it('72 h of check listening fits a heavy release day: 6 full acceptances and more', () => {
    const big = { ...limits, listenSeconds: 72 * 3600 }
    expect(row(evaluateHeadroom({ limits: big, usage: usage(6 * ACCEPTANCE_LISTEN_SECONDS) }) as Row[], 'check listening pool').ok).toBe(true)
    // And the 12 h pool did not: it fit five.
    expect(row(evaluateHeadroom({ limits, usage: usage(5 * ACCEPTANCE_LISTEN_SECONDS) }) as Row[], 'check listening pool').ok).toBe(false)
  })

  it('Talk and the guest AI ceiling count only for a [reader-voice-qa] release', () => {
    const spent = usage(0, 12, 50_000_000)
    expect(evaluateHeadroom({ limits, usage: spent }).every((item: Row) => item.ok)).toBe(true)
    const tagged = evaluateHeadroom({ limits, usage: spent, voiceQa: true }) as Row[]
    expect(row(tagged, 'check Talk trials').ok).toBe(false)
    expect(row(tagged, 'signed-out AI ceiling').ok).toBe(false)
    const roomy = evaluateHeadroom({ limits, usage: usage(0, 11, 50_000_000 - 160_000), voiceQa: true }) as Row[]
    expect(roomy.every(item => item.ok)).toBe(true)
  })

  it('narration ensure: the check paces at or under the per-minute limit (30 Dec 2026, R3)', () => {
    expect(row(evaluateHeadroom({ limits, usage: null }) as Row[], 'narration ensure').ok).toBe(true)
    expect(row(evaluateHeadroom({ limits: { ...limits, ensurePaceMax: 61 }, usage: null }) as Row[], 'narration ensure').ok).toBe(false)
    expect(row(evaluateHeadroom({ limits: { ...limits, ensurePerMinute: 40 }, usage: null }) as Row[], 'narration ensure').ok).toBe(false)
  })

  it('unknown usage checks only the static limits, and says so', () => {
    const rows = evaluateHeadroom({ limits, usage: null, voiceQa: true }) as Row[]
    expect(rows.filter(item => item.used === null)).toHaveLength(3)
    expect(rows.every(item => item.ok)).toBe(true)
    expect(formatHeadroom(rows, { origin: 'https://tinct.app' }).summary).toContain('| unknown |')
  })

  it('the repository as it stands passes with an empty day', () => {
    expect(evaluateHeadroom({ limits: readLimits(sources()), usage: usage(0) }).every((item: Row) => item.ok)).toBe(true)
  })
})
