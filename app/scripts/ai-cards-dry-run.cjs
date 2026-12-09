#!/usr/bin/env node
/**
 * DRY RUN ONLY. Never calls an AI API and never writes to R2.
 *
 * Which shared AI cards (worker/lib/sharedAiCards.ts) are missing from the durable store, for every library book
 * (src/data/bookRegistry.ts BOOKS), edition and chapter, and what writing them ahead of readers would cost.
 * Generating them needs Anders's spend approval; this script only counts.
 *
 * Cards counted (the ones a reader can open on any chapter, with the default settings a new reader has):
 *  - summary: the whole book's Summary (Catch me up's timeline over the whole book, catchUpPlan wholeBook), one
 *    entry per group of chapters, /api/lab-catch-up, Haiku 4.5;
 *  - end: a chapter's "in brief" card, /api/lab-chapter-notes, Sonnet 5, Standard length (the default);
 *  - primer: a chapter's Primer card, the same route and model, Standard length.
 * Not counted: "so far" cards and recaps (they depend on the reader's paragraph), the catch-up timeline from a
 * place (its groups depend on the place), Brief and Detailed lengths, other reply languages than the edition's,
 * cards with a reader's own instructions (never shared), and added (`pd-`) books.
 *
 * Usage (from app/):
 *   node scripts/ai-cards-dry-run.cjs                 # summary table, every library book
 *   node scripts/ai-cards-dry-run.cjs --book bible    # one book
 *   node scripts/ai-cards-dry-run.cjs --out file.json # also the missing keys, per edition
 *   node scripts/ai-cards-dry-run.cjs --no-r2         # do not list R2: count every card as missing
 *
 * R2 is listed read-only (prefix `ai-cards/`) through the Cloudflare REST API when CLOUDFLARE_API_TOKEN is set
 * (CLOUDFLARE_ACCOUNT_ID optional); without it, every card counts as missing and the report says so. A card in the
 * edition's pre-made summaries file (public/data/summaries/, src/premadeSummaries.ts) is never missing: those are
 * written in the conversation at no API cost.
 *
 * The report ends with the ten largest books by chapter count and what each would cost alone, so the big ones can
 * be chosen on their own.
 */
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { buildSync } = require('esbuild')

const APP = path.resolve(__dirname, '..')
const args = process.argv.slice(2)
const flag = name => args.includes(name)
const option = name => { const at = args.indexOf(name); return at >= 0 ? args[at + 1] : null }

/** Output tokens a card is assumed to take (the prompts' word limits at Standard length; max_tokens is the cap). */
const ASSUMED_OUTPUT_TOKENS = { end: 200, primer: 210, summaryChapter: 60, summaryBlock: 90 }
/** Forced tool use adds a system prompt of its own (Anthropic's tool-use docs: about 313 tokens for tool_choice tool). */
const TOOL_SYSTEM_TOKENS = 313
/** Share of Summary entries over their length that take one corrective (shortening) call, and its size. */
const SHORTEN_SHARE = 0.25
const SHORTEN_TOKENS = { input: 700, output: 80 }

function loadModules() {
  const entry = `
    export { BOOKS } from './src/data/bookRegistry'
    export { isEditionWithheld } from './src/data/withheldEditions'
    export { editionHold } from './src/data/editionAvailability'
    export { catchUpUnits, catchUpPlan, catchUpCacheKey } from './src/catchUp'
    export { chapterNotesCacheKey } from './src/chapterNotes'
    export { sharedCardPath, SHARED_AI_CARDS_PREFIX } from './src/worker/lib/sharedAiCards'
    export { CHAPTER_NOTES_MODEL, CHAPTER_NOTES_MAX_TOKENS, CHAPTER_NOTES_MAX_PASSAGE_CHARS, chapterNotesSystem, chapterPlace } from './src/worker/routes/labChapterNotes'
    export { CATCH_UP_SYSTEM_PROMPT, CATCH_UP_BLOCK_SYSTEM_PROMPT, CATCH_UP_MAX_TOKENS, CATCH_UP_BLOCK_MAX_TOKENS, buildCatchUpPassage, catchUpSystem } from './src/worker/routes/labCatchUp'
    export { RECAP_ENTRY_TOOL_PAYLOAD } from './src/worker/lib/recapEntry'
    export { resolveReplyLanguage } from './src/companion/replyLanguage'
    export { AI_PRICING } from './src/worker/lib/aiUsage'
    export { estimateAiCostMicros } from './src/worker/lib/aiSpend'
    export { RECAP_FAST_MODEL, COMPANION_MODEL } from './src/companionModel'
    export { parsePremadeSummaries, premadeChapterCard, premadeSummaryEntry, premadeSummariesPath } from './src/premadeSummaries'
  `
  const out = buildSync({ stdin: { contents: entry, resolveDir: APP, loader: 'ts' }, bundle: true, platform: 'node', format: 'cjs', write: false, logLevel: 'silent', external: ['cloudflare:*'], loader: { '.wasm': 'empty', '.ttf': 'empty', '.woff2': 'empty', '.png': 'empty' } })
  const file = path.join(os.tmpdir(), `ai-cards-dry-run-${process.pid}.cjs`)
  fs.writeFileSync(file, out.outputFiles[0].text)
  try { return require(file) } finally { fs.rmSync(file, { force: true }) }
}

const readJson = file => { try { return JSON.parse(fs.readFileSync(file, 'utf8')) } catch { return null } }
const clean = text => String(text).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()

/** An edition as the reader and the Worker see it: chapters with sizes, sections, and each chapter's text. */
function loadEdition(bookId, editionKey) {
  const id = `${bookId}-${editionKey}`
  const dir = path.join(APP, 'public/data/editions-chapters', id)
  const manifest = readJson(path.join(dir, 'manifest.json'))
  if (manifest && Array.isArray(manifest.chapters) && manifest.chapters.length) {
    const texts = new Map()
    for (const entry of manifest.chapters) {
      const data = entry.path ? readJson(path.join(dir, entry.path)) : null
      texts.set(entry.number, { title: entry.title, paragraphs: Array.isArray(data?.paragraphs) ? data.paragraphs.map(p => (typeof p === 'string' ? p : p?.text ?? '')) : [] })
    }
    // The reader's chapter list for a sharded edition: the manifest's sizes (labSource.ts).
    const chapters = manifest.chapters.map(c => ({ number: c.number, title: c.title, ...(c.wordCount ? { wordCount: c.wordCount } : {}), ...(c.paragraphCount ? { paragraphCount: c.paragraphCount } : {}) }))
    return { chapters, sections: manifest.sections, texts }
  }
  const whole = readJson(path.join(APP, 'public/data/editions', `${id}.json`))
  if (!whole || !Array.isArray(whole.chapters)) return null
  const texts = new Map()
  const chapters = whole.chapters.map((c, i) => {
    const number = typeof c.number === 'number' ? c.number : i + 1
    const paragraphs = Array.isArray(c.paragraphs) ? c.paragraphs.map(p => (typeof p === 'string' ? p : p?.text ?? '')) : []
    texts.set(number, { title: c.title || `Chapter ${number}`, paragraphs })
    // A whole edition is loaded whole: the reader counts its words (labSource.ts).
    return { number, title: c.title || `Chapter ${number}`, wordCount: paragraphs.join(' ').trim().split(/\s+/).filter(Boolean).length, paragraphCount: paragraphs.length }
  })
  return { chapters, sections: whole.sections, texts }
}

function sample(text, maxChars) {
  if (text.length <= maxChars) return text
  const marker = ' […] '
  const head = Math.floor((maxChars - marker.length) * 0.5)
  return `${text.slice(0, head)}${marker}${text.slice(text.length - (maxChars - marker.length - head))}`
}

async function listStored(prefix) {
  const token = process.env.CLOUDFLARE_API_TOKEN
  if (flag('--no-r2')) return { keys: new Set(), note: 'R2 not listed (--no-r2): every card counted as missing.' }
  if (!token) return { keys: new Set(), note: 'R2 not listed (no CLOUDFLARE_API_TOKEN): every card counted as missing.' }
  const account = process.env.CLOUDFLARE_ACCOUNT_ID || '58f26c4a077e8c66e0b017d2399ae1b3'
  const base = `https://api.cloudflare.com/client/v4/accounts/${account}/r2/buckets/tinct-audio/objects`
  const keys = new Set()
  let cursor = null
  const seen = new Set()
  try {
    for (;;) {
      const params = new URLSearchParams({ prefix: `${prefix}/`, per_page: '1000', ...(cursor ? { cursor } : {}) })
      const response = await fetch(`${base}?${params}`, { headers: { Authorization: `Bearer ${token}` } })
      const payload = await response.json().catch(() => null)
      if (!response.ok || !payload?.success) return { keys: new Set(), note: `R2 list refused (HTTP ${response.status}): every card counted as missing.` }
      for (const object of payload.result || []) keys.add(object.key)
      const info = payload.result_info || {}
      if (!info.is_truncated) break
      cursor = info.cursor
      if (!cursor || seen.has(cursor)) return { keys, note: 'R2 list pagination incomplete: counts are an upper bound.' }
      seen.add(cursor)
    }
  } catch (error) {
    return { keys: new Set(), note: `R2 not reachable (${error?.name || 'error'}): every card counted as missing.` }
  }
  return { keys, note: `R2 listed: ${keys.size} stored card(s) under ${prefix}/.` }
}

async function main() {
  const m = loadModules()
  const only = option('--book')
  const books = m.BOOKS.filter(book => !only || book.id === only)
  if (!books.length) throw new Error(`No library book ${only}`)
  const stored = await listStored(m.SHARED_AI_CARDS_PREFIX)
  const price = model => m.AI_PRICING.anthropic[model] ?? m.AI_PRICING.anthropicFallback
  const toolTokens = TOOL_SYSTEM_TOKENS + Math.ceil(JSON.stringify(m.RECAP_ENTRY_TOOL_PAYLOAD).length / 4)
  const standard = { length: 'standard', row: 'summary' }

  const rows = []
  const report = { mode: 'dry-run', generatedAt: new Date().toISOString(), r2: stored.note, assumptions: {
    outputTokens: ASSUMED_OUTPUT_TOKENS, toolSystemTokens: TOOL_SYSTEM_TOKENS, shortenShare: SHORTEN_SHARE, shortenTokens: SHORTEN_TOKENS,
    inputTokens: 'characters / 4 of the prompt the route would send (system + message), as estimateAiCostMicros counts',
    prices: { [m.COMPANION_MODEL]: price(m.COMPANION_MODEL), [m.RECAP_FAST_MODEL]: price(m.RECAP_FAST_MODEL), source: `src/worker/lib/aiUsage.ts AI_PRICING ${m.AI_PRICING.version}` },
  }, editions: [] }

  for (const book of books) {
    for (const edition of book.editions || []) {
      const editionKey = edition.key
      if (m.isEditionWithheld(book.id, editionKey) || m.editionHold(book.id, editionKey)) continue
      const data = loadEdition(book.id, editionKey)
      if (!data || !data.chapters.length) continue
      const reply = m.resolveReplyLanguage(book.id, editionKey)
      const language = reply.code
      const premade = m.parsePremadeSummaries(readJson(path.join(APP, 'public', m.premadeSummariesPath(book.id, editionKey, reply))), { bookId: book.id, editionKey, language })
      const cards = { summary: [], end: [], primer: [] }
      const add = (kind, key, model, inputChars, outputTokens, maxTokens, extra = {}) => {
        const route = kind === 'summary' ? 'catch-up' : 'chapter-notes'
        const r2Key = m.sharedCardPath(route, key)
        const written = kind === 'summary' ? !!m.premadeSummaryEntry(premade, extra.unitId) : !!m.premadeChapterCard(premade, extra.chapterNumber, kind)
        cards[kind].push({ key: r2Key, model, inputTokens: Math.ceil(inputChars / 4) + (extra.toolTokens || 0), outputTokens, reserveMicros: m.estimateAiCostMicros({ inputChars, maxTokens }), missing: !written && !stored.keys.has(r2Key), ...extra })
      }

      // The whole book's Summary, as the sheet plans it (LabCatchUpSheet wholeBook).
      const units = m.catchUpUnits({ title: book.title, chapters: data.chapters, sections: data.sections, bible: book.id === 'bible' })
      const last = data.chapters[data.chapters.length - 1]
      const plan = m.catchUpPlan({ bookId: book.id, editionKey, bookTitle: book.title, units, chapters: data.chapters, chapterNumber: last.number, wholeBook: true })
      for (const entry of plan) {
        const texts = entry.chapters.map(n => ({ number: n, ...data.texts.get(n) })).filter(t => t.paragraphs && t.paragraphs.length)
        const block = entry.chapters.length > 1
        const system = m.catchUpSystem(block ? m.CATCH_UP_BLOCK_SYSTEM_PROMPT : m.CATCH_UP_SYSTEM_PROMPT, reply)
        const content = `Location: ${book.title}, ${entry.title}. The reader has read all of ${entry.title}.\n\nPassage:\n\n${m.buildCatchUpPassage(texts)}\n\nWrite the catch-up entry.`
        add('summary', m.catchUpCacheKey({ bookId: book.id, editionKey, unitId: entry.request.unitId, throughChapter: null }), m.RECAP_FAST_MODEL,
          system.length + content.length, block ? ASSUMED_OUTPUT_TOKENS.summaryBlock : ASSUMED_OUTPUT_TOKENS.summaryChapter,
          block ? m.CATCH_UP_BLOCK_MAX_TOKENS : m.CATCH_UP_MAX_TOKENS, { toolTokens, chapters: entry.chapters.length, unitId: entry.request.unitId })
      }

      // Each chapter's "in brief" and Primer cards, Standard length.
      const index = { chapters: data.chapters, sections: data.sections }
      const body = (t, cap) => `${t.title}\n\n${sample(t.paragraphs.map(clean).filter(Boolean).join('\n\n'), cap)}`
      for (const chapter of data.chapters) {
        const text = data.texts.get(chapter.number)
        if (!text || !text.paragraphs.length) continue
        const where = `Location: ${book.title}, ${text.title}.\n\n`
        const endSystem = m.chapterNotesSystem('end', standard, reply)
        add('end', m.chapterNotesCacheKey({ bookId: book.id, editionKey, chapterNumber: chapter.number, kind: 'end', through: null, ai: standard }), m.CHAPTER_NOTES_MODEL.end,
          endSystem.length + where.length + body(text, m.CHAPTER_NOTES_MAX_PASSAGE_CHARS).length + 30, ASSUMED_OUTPUT_TOKENS.end, m.CHAPTER_NOTES_MAX_TOKENS.end, { chapterNumber: chapter.number })
        const previous = data.texts.get(chapter.number - 1)
        const primerSystem = m.chapterNotesSystem('primer', { length: 'standard', row: 'primer' }, reply)
        const passage = [m.chapterPlace(index, chapter.number, book.title, book.id), previous && previous.paragraphs.length ? `PREVIOUS CHAPTER (what the reader has read):\n\n${body(previous, 12_000)}` : 'PREVIOUS CHAPTER: none — this is the opening.', `COMING CHAPTER (not yet read — never reveal its events):\n\n${body(text, 14_000)}`].join('\n\n')
        add('primer', m.chapterNotesCacheKey({ bookId: book.id, editionKey, chapterNumber: chapter.number, kind: 'primer', through: null, ai: { length: 'standard', row: 'primer' } }), m.CHAPTER_NOTES_MODEL.primer,
          primerSystem.length + where.length + passage.length + 30, ASSUMED_OUTPUT_TOKENS.primer, m.CHAPTER_NOTES_MAX_TOKENS.primer, { chapterNumber: chapter.number })
      }

      const cost = list => list.filter(c => c.missing).reduce((usd, c) => {
        const rate = price(c.model)
        return usd + (c.inputTokens * rate.inputPerMTok + c.outputTokens * rate.outputPerMTok) / 1e6
      }, 0)
      const summaryMissing = cards.summary.filter(c => c.missing)
      const shorten = summaryMissing.length * SHORTEN_SHARE * (SHORTEN_TOKENS.input * price(m.RECAP_FAST_MODEL).inputPerMTok + SHORTEN_TOKENS.output * price(m.RECAP_FAST_MODEL).outputPerMTok) / 1e6
      const row = {
        book: book.id, edition: editionKey, language, chapters: data.chapters.length,
        summary: { total: cards.summary.length, missing: summaryMissing.length, usd: cost(cards.summary) + shorten, reserveUsd: summaryMissing.reduce((s, c) => s + c.reserveMicros, 0) / 1e6, avgInputTokens: Math.round(avg(cards.summary.map(c => c.inputTokens))) },
        end: { total: cards.end.length, missing: cards.end.filter(c => c.missing).length, usd: cost(cards.end), avgInputTokens: Math.round(avg(cards.end.map(c => c.inputTokens))) },
        primer: { total: cards.primer.length, missing: cards.primer.filter(c => c.missing).length, usd: cost(cards.primer), avgInputTokens: Math.round(avg(cards.primer.map(c => c.inputTokens))) },
      }
      rows.push(row)
      report.editions.push({ ...row, missingKeys: flag('--keys') || option('--out') ? Object.fromEntries(Object.entries(cards).map(([k, list]) => [k, list.filter(c => c.missing).map(c => c.key)])) : undefined })
    }
  }

  const sum = (list, pick) => list.reduce((s, r) => s + pick(r), 0)
  const totals = list => ({
    editions: list.length,
    summary: { missing: sum(list, r => r.summary.missing), usd: sum(list, r => r.summary.usd), reserveUsd: sum(list, r => r.summary.reserveUsd) },
    end: { missing: sum(list, r => r.end.missing), usd: sum(list, r => r.end.usd) },
    primer: { missing: sum(list, r => r.primer.missing), usd: sum(list, r => r.primer.usd) },
  })
  report.totals = { all: totals(rows), english: totals(rows.filter(r => r.language === 'en')) }
  // The ten largest books by chapter count (their default, first-listed edition), each costed alone.
  const rowUsd = r => r.summary.usd + r.end.usd + r.primer.usd
  report.largest = [...new Set(rows.map(r => r.book))].map(id => {
    const own = rows.filter(r => r.book === id)
    const first = own[0]
    return {
      book: id, chapters: first.chapters, defaultEdition: first.edition,
      defaultEditionUsd: { summary: first.summary.usd, end: first.end.usd, primer: first.primer.usd, total: rowUsd(first) },
      allEditions: own.length, allEditionsUsd: sum(own, rowUsd),
      englishEditionsUsd: sum(own.filter(r => r.language === 'en'), rowUsd),
    }
  }).sort((a, b) => b.chapters - a.chapters).slice(0, 10)

  const usd = n => `$${n.toFixed(2)}`
  console.log('DRY RUN: no AI call, no R2 write.')
  console.log(stored.note)
  console.log('book/edition                              ch   summary(miss, $)        in brief(miss, $)     primer(miss, $)')
  for (const r of rows) {
    console.log(`${`${r.book}/${r.edition}`.padEnd(40)} ${String(r.chapters).padStart(5)}   ${String(r.summary.missing).padStart(5)} ${usd(r.summary.usd).padStart(9)}   ${String(r.end.missing).padStart(6)} ${usd(r.end.usd).padStart(9)}   ${String(r.primer.missing).padStart(6)} ${usd(r.primer.usd).padStart(9)}`)
  }
  for (const [label, t] of Object.entries(report.totals)) {
    const all = t.summary.usd + t.end.usd + t.primer.usd
    console.log(`\n${label}: ${t.editions} editions. Summary ${t.summary.missing} entries ${usd(t.summary.usd)} (reserved against the daily ceiling if made live: ${usd(t.summary.reserveUsd)}); in brief ${t.end.missing} cards ${usd(t.end.usd)}; Primer ${t.primer.missing} cards ${usd(t.primer.usd)}; total ${usd(all)}.`)
  }
  console.log('\nThe ten largest books by chapter count (default edition: Summary + in brief + Primer = total; then every edition, and the English ones):')
  for (const b of report.largest) {
    const d = b.defaultEditionUsd
    console.log(`${b.book.padEnd(30)} ${String(b.chapters).padStart(5)} ch  ${b.defaultEdition.padEnd(12)} ${usd(d.summary)} + ${usd(d.end)} + ${usd(d.primer)} = ${usd(d.total)}   all ${b.allEditions} editions ${usd(b.allEditionsUsd)}, English ${usd(b.englishEditionsUsd)}`)
  }
  const out = option('--out')
  if (out) { fs.writeFileSync(out, `${JSON.stringify(report, null, 2)}\n`); console.log(`\nReport with missing keys: ${out}`) }
}

function avg(list) { return list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0 }

main().catch(error => { console.error(error?.message || error); process.exit(1) })
