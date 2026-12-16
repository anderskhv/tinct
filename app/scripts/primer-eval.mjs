#!/usr/bin/env node
/**
 * Primer eval: chapter primer prompt v4 (production) against the v5 draft (docs/primers-v5-proposal-2026-12-16.md),
 * through the production model, on a fixed set of chapters. Writes a side-by-side HTML page and a JSON file.
 *
 * SPENDS MONEY when run for real: every card is one Messages API call to COMPANION_MODEL. It refuses to run
 * unless PRIMER_EVAL=1 and ANTHROPIC_API_KEY are both set, so CI and local runs never spend by accident. It is
 * meant for the `Claude (grant)` workflow (Anders comments "@claude run the primer eval" on the PR), which the
 * Anthropic startup grant pays for. `--dry` never calls the API.
 *
 * Every request is built by the Worker's own code (bundled from src/ with esbuild), reading the edition files
 * in public/data through the same retrieval the route uses:
 *  - v4: labChapterNotes.ts primerSources → primerPassage → chapterNotesUserTurn, chapterNotesSystem('primer',
 *    { length }) and chapterNotesPayload: byte for byte what /api/lab-chapter-notes sends for a primer;
 *  - v5: labChapterNotesPrimerV5.ts primerV5Payload: the same model, output bound and effort, the draft prompt,
 *    POSITION facts and, in a run of consecutive chapters, the previous chapter's v5 card as PREVIOUS PRIMER.
 * The call goes through production's transport (chatUpstream.ts fetchChatUpstream: one retry on a provider blip).
 *
 * Usage (from the repository root or app/; run `npm ci` in app/ first, for esbuild):
 *   node app/scripts/primer-eval.mjs --dry                       # print every request; no API call
 *   node app/scripts/primer-eval.mjs --dry --match war-and-peace/4/standard   # only the requests whose id matches
 *   node app/scripts/primer-eval.mjs --estimate                  # the cost estimate only
 *   PRIMER_EVAL=1 ANTHROPIC_API_KEY=… node app/scripts/primer-eval.mjs [--out docs/primer-eval] [--max-usd 10]
 *   node app/scripts/primer-eval.mjs --render artifacts/primer-eval/results.json   # rebuild the page; no API call
 *
 * Output: <out>/index.html and <out>/results.json (default out: artifacts/primer-eval at the repository root,
 * gitignored). results.json is written after every card, so a run cut short keeps what it paid for.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ROOT = path.resolve(APP, '..')
const args = process.argv.slice(2)
const flag = name => args.includes(name)
const option = name => { const at = args.indexOf(name); return at >= 0 ? args[at + 1] : null }

const DRY = flag('--dry')
const ESTIMATE_ONLY = flag('--estimate')
const RENDER = option('--render')
const MATCH = option('--match')
const OUT = path.resolve(process.cwd(), option('--out') ?? path.join(ROOT, 'artifacts/primer-eval'))
const MAX_USD = Number(option('--max-usd') ?? 10)
const CONCURRENCY = Math.max(1, Number(option('--concurrency') ?? 4))
const LENGTHS = ['brief', 'standard', 'detailed']
const VERSIONS = ['v4', 'v5']
const ORIGIN = 'https://tinct.app'

/** The chapters, as Anders asked (PR brief, 16 Dec 2026). `story` turns on the name heuristic. */
const SINGLES = [
  { bookId: 'bible', editionKey: 'web-en', chapters: [1092, 1094], note: 'Galatians 1 and 3' },
  { bookId: 'the-manual', editionKey: 'modern-en', chapters: [1, 3], note: 'sections 1 and 3' },
  { bookId: 'war-and-peace', editionKey: 'modern-en', chapters: [4, 221], story: true, note: 'Book One ch. 4; Book Ten ch. 31 (Borodino, Pierre at the battery)' },
  { bookId: 'moby-dick', editionKey: 'modern-en', chapters: [1], story: true, note: 'Loomings' },
  { bookId: 'hamlet', editionKey: 'modern-en', chapters: [8], story: true, note: 'Act 3, Scene 1' },
]
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i)
/** Consecutive runs, Standard only, generated in order. `premise`: phrases that belong only in the first chapter. */
const RUNS = [
  { bookId: 'war-and-peace', editionKey: 'modern-en', chapters: range(1, 8), story: true, premise: ['evening party', 'July 1805'], note: 'Book One, chapters 1–8' },
  { bookId: 'bible', editionKey: 'web-en', chapters: range(1092, 1097), premise: [], note: 'Galatians 1–6' },
  { bookId: 'the-manual', editionKey: 'modern-en', chapters: range(1, 8), premise: [], note: 'sections 1–8' },
  { bookId: 'moby-dick', editionKey: 'modern-en', chapters: range(1, 6), story: true, premise: [], note: 'chapters 1–6' },
]
/** Output tokens a card is assumed to take, for the estimate (the bound is CHAPTER_NOTES_MAX_TOKENS.primer). */
const ASSUMED_OUTPUT_TOKENS = { brief: 140, standard: 260, detailed: 420 }
/** A v5 card sent as PREVIOUS PRIMER in a run, for the dry run and the estimate (Standard is about 115 words). */
const PREVIOUS_PRIMER_PLACEHOLDER = [
  { title: "Why it's here", text: '(the previous chapter\'s v5 card goes here: in the real run it is generated first, in order, and sent as written)' },
  { title: 'In …', text: '(about 115 words in all at Standard length)' },
]

function loadModules() {
  let esbuild
  try { esbuild = require('esbuild') } catch {
    console.error('primer-eval: esbuild is missing. Run `npm ci` in app/ first.')
    process.exit(1)
  }
  const entry = `
    export { BOOKS } from './src/data/bookRegistry'
    export { createBookRetrieval } from './src/worker/lib/bookRetrieval'
    export { CHAPTER_NOTES_MODEL, CHAPTER_NOTES_MAX_TOKENS, chapterNotesSystem, chapterNotesPayload, chapterNotesUserTurn, primerPassage, primerSources } from './src/worker/routes/labChapterNotes'
    export { primerV5Payload, PRIMER_V5_DRAFT_VERSION } from './src/worker/routes/labChapterNotesPrimerV5'
    export { parsePrimerCardStrict, primerCardFaults } from './src/primerCardChecks'
    export { lengthScore, namesWithoutIntroduction, runScore, TRIGRAM_OVERLAP_LIMIT, PRIMER_V5_TARGET_WORDS } from './src/primerEvalScores'
    export { parseAiRequestPrefs } from './src/aiSettings'
    export { resolveReplyLanguage } from './src/companion/replyLanguage'
    export { fetchChatUpstream } from './src/worker/lib/chatUpstream'
    export { anthropicCostUsd } from './src/worker/lib/aiUsage'
    export { CHAPTER_NOTES_PROMPT_VERSIONS } from './src/chapterNotes'
    export { parsePremadeSummaries, premadeChapterCard, premadeSummariesPath } from './src/premadeSummaries'
  `
  const out = esbuild.buildSync({ stdin: { contents: entry, resolveDir: APP, loader: 'ts' }, bundle: true, platform: 'node', format: 'cjs', write: false, logLevel: 'silent', external: ['cloudflare:*'], loader: { '.wasm': 'empty', '.ttf': 'empty', '.woff2': 'empty', '.png': 'empty' } })
  const file = path.join(os.tmpdir(), `primer-eval-${process.pid}.cjs`)
  fs.writeFileSync(file, out.outputFiles[0].text)
  try { return require(file) } finally { fs.rmSync(file, { force: true }) }
}

/** The Worker's ASSETS binding, served from app/public. */
const PUBLIC = path.join(APP, 'public')
const assets = {
  fetch: async request => {
    const pathname = decodeURIComponent(new URL(request.url).pathname)
    const file = path.resolve(PUBLIC, `.${pathname}`)
    if (!file.startsWith(`${PUBLIC}${path.sep}`) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return new Response('Not found', { status: 404 })
    return new Response(fs.readFileSync(file), { status: 200, headers: { 'Content-Type': 'application/json' } })
  },
}

function bookMeta(M, bookId) {
  const book = M.BOOKS.find(entry => entry.id === bookId)
  if (!book) throw new Error(`primer-eval: no book ${bookId} in the registry`)
  return { title: book.title, author: book.author ?? '' }
}

/** What production would serve at Standard instead of generating: a pre-made card for prompt v4. */
function premadeV4(M, bookId, editionKey, chapterNumber) {
  const reply = M.resolveReplyLanguage(bookId, editionKey, undefined)
  const file = path.join(PUBLIC, M.premadeSummariesPath(bookId, editionKey, reply))
  if (!fs.existsSync(file)) return null
  const parsed = M.parsePremadeSummaries(JSON.parse(fs.readFileSync(file, 'utf8')), { bookId, editionKey, language: reply.code })
  return M.premadeChapterCard(parsed, chapterNumber, 'primer')
}

/** The chapter and its sources, read as the route reads them. */
async function chapterInput(M, bookId, editionKey, chapterNumber) {
  const retrieval = M.createBookRetrieval({ assets, origin: ORIGIN, book: { bookId, editionKey, chapterNumber } })
  const chapter = await retrieval.chapterText(chapterNumber)
  if (!chapter || !chapter.paragraphs.length) throw new Error(`primer-eval: ${bookId}-${editionKey} has no chapter ${chapterNumber}`)
  const sources = await M.primerSources(retrieval, chapterNumber)
  return { chapter, sources }
}

/** The request for one card, built by production's code (v4) or the v5 builder. */
function buildPayload(M, job, input, previousPrimer) {
  const { bookTitle } = job
  const book = { chapterNumber: job.chapterNumber, bookTitle, bookId: job.bookId }
  if (job.version === 'v4') {
    // The route: parseChapterNotesRequest's ai, chapterNotesSystem with the reply language, the shared user turn.
    const ai = M.parseAiRequestPrefs({ length: job.length })
    const system = M.chapterNotesSystem('primer', ai, M.resolveReplyLanguage(job.bookId, job.editionKey, ai?.replyLanguage))
    const content = M.chapterNotesUserTurn(bookTitle, input.chapter, M.primerPassage(input.sources, input.chapter, book))
    return M.chapterNotesPayload('primer', system, content)
  }
  return M.primerV5Payload({ sources: input.sources, chapter: input.chapter, book, length: job.length, previousPrimer })
}

function payloadChars(payload) {
  return payload.system.length + payload.messages.map(message => message.content.length).reduce((a, b) => a + b, 0)
}

/** Every card the eval makes: the singles at all three lengths, then the runs at Standard, both prompts. */
function plan(M) {
  const jobs = []
  for (const group of SINGLES) {
    const meta = bookMeta(M, group.bookId)
    for (const chapterNumber of group.chapters) for (const length of LENGTHS) for (const version of VERSIONS) {
      jobs.push({ id: `single/${version}/${group.bookId}/${chapterNumber}/${length}`, mode: 'single', version, length, bookId: group.bookId, editionKey: group.editionKey, chapterNumber, bookTitle: meta.title, author: meta.author, story: !!group.story })
    }
  }
  for (const run of RUNS) {
    const meta = bookMeta(M, run.bookId)
    for (const version of VERSIONS) {
      run.chapters.forEach((chapterNumber, position) => {
        jobs.push({ id: `run/${version}/${run.bookId}/${chapterNumber}/standard`, mode: 'run', run: run.bookId, position, version, length: 'standard', bookId: run.bookId, editionKey: run.editionKey, chapterNumber, bookTitle: meta.title, author: meta.author, story: !!run.story })
      })
    }
  }
  return MATCH ? jobs.filter(job => job.id.includes(MATCH)) : jobs
}

const usd = value => `$${value.toFixed(2)}`

async function estimate(M, jobs, inputs) {
  const model = M.CHAPTER_NOTES_MODEL.primer
  const bound = M.CHAPTER_NOTES_MAX_TOKENS.primer
  const seen = new Set()
  let calls = 0, inputTokens = 0, outputTokens = 0, worstOutput = 0
  for (const job of jobs) {
    const input = inputs.get(`${job.bookId}/${job.chapterNumber}`)
    const previous = job.mode === 'run' && job.version === 'v5' && job.position > 0 ? PREVIOUS_PRIMER_PLACEHOLDER : null
    const payload = buildPayload(M, job, input, previous)
    const key = JSON.stringify(payload)
    if (seen.has(key)) continue // the same request twice (a v4 Standard single and its run card) is made once
    seen.add(key)
    calls++
    // As the Worker estimates (aiSpend.ts): four characters a token. A v5 card in a run also carries the previous card (~250 tokens).
    inputTokens += Math.ceil(payloadChars(payload) / 4) + (previous ? 250 : 0)
    outputTokens += ASSUMED_OUTPUT_TOKENS[job.length]
    worstOutput += bound
  }
  const typical = M.anthropicCostUsd(model, { input_tokens: inputTokens, output_tokens: outputTokens })
  const worst = M.anthropicCostUsd(model, { input_tokens: inputTokens, output_tokens: worstOutput })
  return { model, calls, cards: jobs.length, inputTokens, outputTokens, typical, worst }
}

function printEstimate(e) {
  console.log(`Estimate: ${e.cards} cards, ${e.calls} API calls to ${e.model} (identical requests made once).`)
  console.log(`  input about ${e.inputTokens.toLocaleString('en')} tokens, output about ${e.outputTokens.toLocaleString('en')} tokens`)
  console.log(`  cost about ${usd(e.typical)}; at most ${usd(e.worst)} if every card used its whole output bound. Excludes the grant agent's own tokens.`)
}

async function callModel(M, payload, apiKey) {
  const response = await M.fetchChatUpstream(apiKey, payload)
  const body = await response.json().catch(() => null)
  if (!response.ok) return { ok: false, status: response.status, error: body?.error?.message ?? null }
  const text = body.stop_reason === 'refusal' ? '' : (body.content ?? []).filter(block => block?.type === 'text').map(block => block.text ?? '').join('')
  return { ok: true, text, stopReason: body.stop_reason ?? null, usage: body.usage ?? {} }
}

/** Scores for one card. */
function scoreCard(M, job, beats) {
  if (!beats) return null
  const faults = M.primerCardFaults(beats, { version: job.version, length: job.length })
  const length = M.lengthScore(beats, job.version, job.length)
  const names = job.story ? M.namesWithoutIntroduction(beats, [job.bookTitle, job.author]) : []
  const notes = []
  if (job.version === 'v5') {
    const first = beats[0]?.title ?? ''
    const opening = /opens this way/i.test(first)
    const isFirst = job.chapterNumber === firstChapterOf(job)
    if (isFirst && !opening) notes.push('first chapter, but the first beat is not "Why it opens this way"')
    if (!isFirst && opening) notes.push('"Why it opens this way" on a chapter that does not open the book')
  }
  return { faults, length, names, notes }
}

/** The book's first chapter (Galatians 1 in the Bible), for the "Why it opens this way" check. */
const FIRST_CHAPTER = { bible: 1092, 'the-manual': 1, 'war-and-peace': 1, 'moby-dick': 1, hamlet: 1 }
const firstChapterOf = job => FIRST_CHAPTER[job.bookId] ?? 1

function runScores(M, results) {
  const out = []
  for (const run of RUNS) {
    for (const version of VERSIONS) {
      const cards = run.chapters.map(chapterNumber => {
        const result = results.find(r => r.mode === 'run' && r.version === version && r.bookId === run.bookId && r.chapterNumber === chapterNumber)
        return { chapterNumber, beats: result?.beats ?? null }
      })
      if (!cards.some(card => card.beats)) continue
      out.push({ bookId: run.bookId, note: run.note, version, premisePhrases: run.premise, ...M.runScore(cards, run.premise) })
    }
  }
  return out
}

// ---------- the page ----------

const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]))
const termsHtml = text => esc(text).replace(/\*([^*]+)\*/g, '<em>$1</em>')

function cardHtml(result) {
  if (!result) return '<div class="card empty">Not run.</div>'
  if (!result.beats) {
    return `<div class="card bad"><p class="flag">No card: ${esc(result.error ?? 'the reply did not parse')}</p>${result.text ? `<pre class="raw">${esc(result.text)}</pre>` : ''}</div>`
  }
  const s = result.score
  const words = new Map(s.length.beats.map(row => [row.title, row]))
  const beats = result.beats.map(beat => {
    const row = words.get(beat.title)
    const count = row ? `<span class="count${row.over ? ' over' : ''}">${row.words}${row.limit ? `/${row.limit}` : ''}</span>` : ''
    return `<div class="beat"><h4>${esc(beat.title)} ${count}</h4><p>${/^words$/i.test(beat.title) ? termsHtml(beat.text) : esc(beat.text)}</p></div>`
  }).join('')
  const flags = [
    ...s.faults.map(f => `<li class="fault">${esc(f.code.replace('_', ' '))}${f.beat !== undefined ? ` (beat ${f.beat + 1})` : ''}: ${esc(f.detail)}</li>`),
    ...s.length.over.map(o => `<li class="over">Over length: ${esc(o)}</li>`),
    ...(s.names.length ? [`<li class="names">Names without an introduction (heuristic): ${esc(s.names.join(', '))}</li>`] : []),
    ...s.notes.map(n => `<li class="note">${esc(n)}</li>`),
    ...(result.premadeV4 ? ['<li class="note">Production serves a pre-made card here at Standard, not this one.</li>'] : []),
    ...(result.previousPrimerSent ? ['<li class="note">Sent the previous chapter\'s v5 card as PREVIOUS PRIMER.</li>'] : []),
  ]
  return `<div class="card${s.faults.length ? ' bad' : ''}">${beats}<p class="meta">${s.length.total} words${result.usage ? ` · ${result.usage.input_tokens ?? '?'} in, ${result.usage.output_tokens ?? '?'} out` : ''}${result.stopReason && result.stopReason !== 'end_turn' ? ` · stop: ${esc(result.stopReason)}` : ''}</p>${flags.length ? `<ul class="flags">${flags.join('')}</ul>` : ''}</div>`
}

function summaryRows(results) {
  return VERSIONS.map(version => {
    const mine = results.filter(r => r.version === version)
    const parsed = mine.filter(r => r.beats)
    const count = code => parsed.filter(r => r.score.faults.some(f => f.code === code)).length
    const over = parsed.filter(r => r.score.length.over.length).length
    const names = parsed.filter(r => r.score.names.length).length
    return `<tr><th>${version}</th><td>${parsed.length}/${mine.length}</td><td>${count('script')}</td><td>${count('bracket')}</td><td>${count('banned_verb')}</td><td>${count('beat_order')}</td><td>${over}</td><td>${names}</td></tr>`
  }).join('')
}

function runSummaryHtml(scores, limit) {
  if (!scores.length) return '<p>No runs in this result.</p>'
  const rows = scores.map(s => {
    const overs = s.overlaps.filter(o => o.over)
    const maxOverlap = s.overlaps.reduce((m, o) => Math.max(m, o.overlap), 0)
    return `<tr><th>${esc(s.bookId)} <span class="muted">${esc(s.note)}</span></th><td>${s.version}</td>`
      + `<td class="${s.sameOpenings.length > 1 ? 'over' : ''}">${s.sameOpenings.length}${s.sameOpenings.length ? ` <span class="muted">(${s.sameOpenings.slice(0, 4).map(p => `${p.chapters.join('–')}: “${esc(p.words)}”`).join('; ')}${s.sameOpenings.length > 4 ? `; ${s.sameOpenings.length - 4} more` : ''})</span>` : ''}</td>`
      + `<td class="${overs.length ? 'over' : ''}">${overs.length} over ${Math.round(limit * 100)}% <span class="muted">(max ${Math.round(maxOverlap * 100)}%)</span></td>`
      + `<td class="${s.premise.length ? 'over' : ''}">${s.premisePhrases.length ? `${s.premise.length}${s.premise.length ? ` <span class="muted">(${s.premise.map(p => `ch. ${p.chapterNumber}: “${esc(p.phrase)}”`).join('; ')})</span>` : ''}` : '<span class="muted">no phrase set</span>'}</td></tr>`
  }).join('')
  return `<table><thead><tr><th>Run</th><th>Prompt</th><th>Same first three words (goal: at most one pair)</th><th>Neighbouring overlap</th><th>Premise after chapter 1 (goal: 0)</th></tr></thead><tbody>${rows}</tbody></table>`
}

function renderPage(data) {
  const { results, meta } = data
  const byId = new Map(results.map(r => [r.id, r]))
  const chapterTitle = (bookId, n) => results.find(r => r.bookId === bookId && r.chapterNumber === n)?.chapterTitle ?? `Chapter ${n}`
  const singles = SINGLES.flatMap(group => group.chapters.map(n => {
    const rows = LENGTHS.map(length => `<div class="pair"><h3>${length[0].toUpperCase()}${length.slice(1)}</h3><div class="cols"><div><h5>v4 (production)</h5>${cardHtml(byId.get(`single/v4/${group.bookId}/${n}/${length}`))}</div><div><h5>v5 (draft)</h5>${cardHtml(byId.get(`single/v5/${group.bookId}/${n}/${length}`))}</div></div></div>`).join('')
    return `<section><h2>${esc(results.find(r => r.bookId === group.bookId)?.bookTitle ?? group.bookId)}: ${esc(chapterTitle(group.bookId, n))}</h2>${rows}</section>`
  })).join('')
  const runs = RUNS.map(run => {
    const rows = run.chapters.map(n => `<div class="pair"><h3>${esc(chapterTitle(run.bookId, n))}</h3><div class="cols"><div>${cardHtml(byId.get(`run/v4/${run.bookId}/${n}/standard`))}</div><div>${cardHtml(byId.get(`run/v5/${run.bookId}/${n}/standard`))}</div></div></div>`).join('')
    return `<section><h2>${esc(results.find(r => r.bookId === run.bookId)?.bookTitle ?? run.bookId)}, ${esc(run.note)}</h2><div class="cols heads"><h5>v4 (production)</h5><h5>v5 (draft), each card sent the one before it</h5></div>${rows}</section>`
  }).join('')
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Primer eval</title>
<style>
:root { --bg: #fbfaf7; --fg: #1d1b18; --muted: #6b665e; --card: #fff; --line: #e4e0d8; --bad: #b3261e; --warn: #9a6700; --note: #3d5a80; }
@media (prefers-color-scheme: dark) { :root { --bg: #161513; --fg: #ece8e1; --muted: #a39d93; --card: #1f1e1b; --line: #34312c; --bad: #f2b8b5; --warn: #e3b341; --note: #9ab8e0; } }
* { box-sizing: border-box; }
body { margin: 0; padding: 24px 16px 64px; background: var(--bg); color: var(--fg); font: 15px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; font-variant-numeric: tabular-nums; }
main { max-width: 1180px; margin: 0 auto; }
h1 { font-size: 28px; margin: 0 0 4px; } h2 { font-size: 21px; margin: 40px 0 8px; border-top: 1px solid var(--line); padding-top: 24px; }
h3 { font-size: 15px; margin: 18px 0 6px; color: var(--muted); } h4 { font-size: 14px; margin: 0 0 2px; } h5 { font-size: 13px; margin: 0 0 6px; color: var(--muted); font-weight: 600; }
.cols { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; } @media (max-width: 760px) { .cols { grid-template-columns: 1fr; } }
.card { background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 14px 16px; }
.card.bad { border-color: var(--bad); } .card.empty { color: var(--muted); }
.beat + .beat { margin-top: 10px; } .beat p { margin: 0; }
.count { font-weight: 400; color: var(--muted); font-size: 12px; } .count.over, td.over { color: var(--warn); }
.meta { margin: 10px 0 0; font-size: 12px; color: var(--muted); }
.flags { margin: 8px 0 0; padding-left: 18px; font-size: 13px; } .fault { color: var(--bad); } .over { color: var(--warn); } .names, .note { color: var(--note); }
.raw { white-space: pre-wrap; font: inherit; font-size: 12px; color: var(--muted); }
table { border-collapse: collapse; width: 100%; font-size: 14px; margin: 8px 0 16px; } th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid var(--line); vertical-align: top; }
.muted { color: var(--muted); font-weight: 400; }
.wrap { overflow-x: auto; }
</style></head><body><main>
<h1>Primer eval: prompt v4 against the v5 draft</h1>
<p class="muted">${esc(meta.generatedAt)} · ${esc(meta.model)} · ${meta.calls} calls · ${meta.inputTokens.toLocaleString('en')} input and ${meta.outputTokens.toLocaleString('en')} output tokens · ${usd(meta.costUsd)}</p>
<p>v4 is production's request byte for byte. v5 is the draft in docs/primers-v5-proposal-2026-12-16.md, sent with the same model, output bound and effort. Counts show words/limit per beat. Faults (red) are the stricter parser checks: another script, stray brackets, banned verbs, beat order. Names and the repetition measures are heuristics: they flag, the reading decides. Not included: an own-PDF primer (it is made by the companion chat route, not this one).</p>
<h2>Summary</h2>
<div class="wrap"><table><thead><tr><th>Prompt</th><th>Cards parsed</th><th>Other script</th><th>Brackets</th><th>Banned verbs</th><th>Beat order</th><th>Over length</th><th>Names flagged</th></tr></thead><tbody>${summaryRows(results)}</tbody></table></div>
<h3>Runs of consecutive chapters (Standard)</h3>
<div class="wrap">${runSummaryHtml(data.runs, data.trigramLimit)}</div>
<h2 id="singles">Single chapters, all three lengths</h2>
${singles}
<h2 id="runs">Runs, read top to bottom</h2>
${runs}
</main></body></html>`
}

function writeOutputs(data) {
  fs.mkdirSync(OUT, { recursive: true })
  fs.writeFileSync(path.join(OUT, 'results.json'), `${JSON.stringify(data, null, 2)}\n`)
  fs.writeFileSync(path.join(OUT, 'index.html'), renderPage(data))
}

// ---------- main ----------

async function main() {
  const M = loadModules()
  if (RENDER) {
    const data = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), RENDER), 'utf8'))
    data.runs = runScores(M, data.results)
    writeOutputs(data)
    console.log(`Wrote ${path.relative(process.cwd(), path.join(OUT, 'index.html'))}`)
    return
  }
  const jobs = plan(M)
  if (!jobs.length) { console.error(`primer-eval: no request matches "${MATCH}"`); process.exit(1) }
  const inputs = new Map()
  for (const job of jobs) {
    const key = `${job.bookId}/${job.chapterNumber}`
    if (!inputs.has(key)) inputs.set(key, await chapterInput(M, job.bookId, job.editionKey, job.chapterNumber))
  }
  const est = await estimate(M, jobs, inputs)

  if (DRY) {
    for (const job of jobs) {
      const previous = job.mode === 'run' && job.version === 'v5' && job.position > 0 ? PREVIOUS_PRIMER_PLACEHOLDER : null
      const payload = buildPayload(M, job, inputs.get(`${job.bookId}/${job.chapterNumber}`), previous)
      const { system, messages, ...rest } = payload
      console.log(`\n===== ${job.id} =====`)
      console.log(`PARAMETERS: ${JSON.stringify(rest)}`)
      console.log(`----- SYSTEM -----\n${system}`)
      console.log(`----- USER -----\n${messages[0].content}`)
    }
    console.log('')
    printEstimate(est)
    return
  }
  printEstimate(est)
  if (ESTIMATE_ONLY) return

  if (process.env.PRIMER_EVAL !== '1' || !process.env.ANTHROPIC_API_KEY) {
    console.error('primer-eval: refusing to call the API. This run spends money: set PRIMER_EVAL=1 and ANTHROPIC_API_KEY (the grant workflow), or use --dry or --estimate.')
    process.exit(2)
  }
  if (est.typical > MAX_USD) {
    console.error(`primer-eval: the estimate (${usd(est.typical)}) is over --max-usd ${MAX_USD}. Raise it to go on.`)
    process.exit(2)
  }
  const apiKey = process.env.ANTHROPIC_API_KEY
  const model = M.CHAPTER_NOTES_MODEL.primer
  const data = {
    format: 'tinct-primer-eval-v1',
    meta: { generatedAt: new Date().toISOString(), model, maxTokens: M.CHAPTER_NOTES_MAX_TOKENS.primer, v4Version: M.CHAPTER_NOTES_PROMPT_VERSIONS.primer, v5Version: M.PRIMER_V5_DRAFT_VERSION, calls: 0, inputTokens: 0, outputTokens: 0, costUsd: 0 },
    trigramLimit: M.TRIGRAM_OVERLAP_LIMIT,
    results: [],
    runs: [],
  }
  /** One call per distinct request: a v4 Standard single and the same chapter's run card share it. */
  const made = new Map()
  let stopped = false

  async function runJob(job, previousPrimer) {
    const input = inputs.get(`${job.bookId}/${job.chapterNumber}`)
    const payload = buildPayload(M, job, input, previousPrimer)
    const key = JSON.stringify(payload)
    let pending = made.get(key)
    const reused = !!pending
    if (!pending) {
      if (stopped || data.meta.costUsd > MAX_USD) { stopped = true; return null }
      pending = callModel(M, payload, apiKey).catch(error => ({ ok: false, status: 0, error: String(error?.message ?? error) }))
      made.set(key, pending)
    }
    const reply = await pending
    if (!reused && reply.ok) {
      data.meta.calls++
      data.meta.inputTokens += reply.usage.input_tokens ?? 0
      data.meta.outputTokens += reply.usage.output_tokens ?? 0
      data.meta.costUsd += M.anthropicCostUsd(model, reply.usage)
    } else if (!reused) data.meta.calls++
    const strict = reply.ok ? M.parsePrimerCardStrict(reply.text, { version: job.version, length: job.length }) : { beats: null }
    const result = {
      id: job.id, mode: job.mode, version: job.version, length: job.length, bookId: job.bookId, editionKey: job.editionKey,
      bookTitle: job.bookTitle, chapterNumber: job.chapterNumber, chapterTitle: input.chapter.title, position: job.position ?? null,
      reusedCall: reused, stopReason: reply.stopReason ?? null, usage: reply.usage ?? null,
      error: reply.ok ? null : `HTTP ${reply.status}${reply.error ? `: ${reply.error}` : ''}`,
      text: reply.text ?? '', beats: strict.beats,
      previousPrimerSent: previousPrimer?.length ? previousPrimer : null,
      premadeV4: job.version === 'v4' && job.length === 'standard' ? premadeV4(M, job.bookId, job.editionKey, job.chapterNumber) : null,
    }
    result.score = scoreCard(M, job, strict.beats)
    data.results.push(result)
    writeOutputs(data)
    console.log(`${result.beats ? 'ok  ' : 'FAIL'} ${job.id}${reused ? ' (same request as another card)' : ''}${result.score?.faults.length ? `  faults: ${result.score.faults.map(f => f.code).join(', ')}` : ''}${result.error ? `  ${result.error}` : ''}`)
    return result
  }

  // Independent cards in a small pool; each v5 run is one chain, in order, each card sent the one before it.
  const tasks = []
  for (const job of jobs.filter(job => !(job.mode === 'run' && job.version === 'v5'))) tasks.push(() => runJob(job, null))
  for (const run of RUNS) {
    const chain = jobs.filter(job => job.mode === 'run' && job.version === 'v5' && job.bookId === run.bookId).sort((a, b) => a.position - b.position)
    if (!chain.length) continue
    tasks.push(async () => {
      let previous = null
      for (const job of chain) {
        const result = await runJob(job, previous)
        // As the Worker would: only a card that parsed is stored, so only it is sent on.
        previous = result?.beats ?? null
      }
    })
  }
  let next = 0
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, tasks.length) }, async () => {
    while (next < tasks.length) await tasks[next++]()
  }))
  data.results.sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }))
  data.runs = runScores(M, data.results)
  writeOutputs(data)
  const failed = data.results.filter(r => !r.beats).length
  console.log(`\nDone: ${data.results.length} cards (${failed} without a card), ${data.meta.calls} API calls, ${data.meta.inputTokens.toLocaleString('en')} input and ${data.meta.outputTokens.toLocaleString('en')} output tokens, ${usd(data.meta.costUsd)}.`)
  if (stopped) console.log(`Stopped early: spend passed --max-usd ${MAX_USD}.`)
  console.log(`Report: ${path.relative(process.cwd(), path.join(OUT, 'index.html'))}`)
}

main().catch(error => { console.error(error); process.exit(1) })
