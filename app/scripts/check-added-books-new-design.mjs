#!/usr/bin/env node
/**
 * The 42 books added through Add to Tinct (`pd-…`) in the new reader's design (16 Dec 2026; the content package
 * books/wip/added-books-new-design-20261216/content, its README, REVIEW.md and REVIEW-2.md; AUDIT.md § 4).
 *
 * 1. The files (no browser): every reviewed intro-data and primer file is in public/lab/library_2 byte for byte, with its
 *    book-openers.json and primer-structure-ranges.json entries; what is held is in none of them; the difficulty table's
 *    added books equal difficulty.json.
 * 2. The reader (state page server, Chromium): three added books (a novel, an essay collection, a translation), on the
 *    spread (1440 × 900, 2×) and the phone (390 × 844, 3×), each with the record R2 has today and the corrected record of
 *    the treatment package's r2/ copies (its upload is Anders's decision, so both must draw). The title page shows the
 *    author's byline, the edition pill (translator or Original, and a year where the record has a true one), the
 *    difficulty, and the whole-book line with its Primer and its Character gallery, which lists the People (step 3).
 *
 * Fixtures stand in for R2: the records are the treatment package's r2/<id>.meta-book-entry.json (corrected) and the
 * same with edition-credits.json's `was` values (today's), the editions the treatment package's editions/. No request
 * leaves 127.0.0.1: service workers are blocked, every `/api/` call is answered here or stubbed, other hosts abort.
 *
 *   node scripts/check-added-books-new-design.mjs [--base http://127.0.0.1:3210] [--out artifacts/added-books] [--static]
 *
 * Exit 1 on any failed check.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const REPO = path.resolve(APP, '..')
const CONTENT = path.join(REPO, 'books/wip/added-books-new-design-20261216/content')
const TREATMENT = path.join(REPO, 'books/wip/public-books-treatment-20261216')
const LIBRARY = path.join(APP, 'public/lab/library_2')
const args = process.argv.slice(2)
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
const BASE = option('--base', 'http://127.0.0.1:3210').replace(/\/(reader|library)$/, '')
const OUT = option('--out', 'artifacts/added-books')
const STATIC_ONLY = args.includes('--static')

let failed = 0, passed = 0
const check = (label, ok, detail = '') => {
  if (ok) passed += 1; else failed += 1
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${!ok && detail ? ` — ${detail}` : ''}`)
}
const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'))
const same = (a, b) => fs.existsSync(a) && fs.existsSync(b) && fs.readFileSync(a).equals(fs.readFileSync(b))

/**
 * Held from this release, with why (the content package's README and reviews). Byline and difficulty ship for both.
 * - The Complete Works: its primer's structure rows follow the volume's alphabetical order, which waits on Anders's
 *   structure decision (AUDIT.md (c)5: keep and restructure per play, or withdraw); it has no People list.
 * - The Yale Sonnets: no primer was written, because the text holds the first lines only, not the poems (REVIEW-2.md).
 */
const HELD_PRIMERS = { 'pd-pg-100': 'structure waits on AUDIT.md (c)5', 'pd-ws-en-q62656433-1vl0imw': 'no primer: the text lacks the poems' }

// ---- 1. The files ------------------------------------------------------------------------------------------------
const ids = fs.readdirSync(path.join(CONTENT, 'intro-data')).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).sort()
check('the content package has the 42 added books', ids.length === 42 && ids.every(id => id.startsWith('pd-')), `${ids.length}`)
const introMissing = ids.filter(id => !same(path.join(CONTENT, 'intro-data', `${id}.json`), path.join(LIBRARY, 'intro-data', `${id}.json`)))
check('byline: every intro-data/<id>.json is in public/lab/library_2 as reviewed', !introMissing.length, introMissing.join(', '))
const noName = ids.filter(id => { const file = path.join(LIBRARY, 'intro-data', `${id}.json`); return !fs.existsSync(file) || !readJson(file).author?.name?.trim() })
check('byline: every added book names its author', !noName.length, noName.join(', '))

const primerIds = fs.readdirSync(path.join(CONTENT, 'primer-data')).filter(f => f.endsWith('.en.json')).map(f => f.slice(0, -8)).sort()
const shipped = primerIds.filter(id => !HELD_PRIMERS[id])
const primerMissing = shipped.filter(id => !same(path.join(CONTENT, 'primer-data', `${id}.en.json`), path.join(LIBRARY, 'primer-data', `${id}.en.json`)))
check(`primer: the ${shipped.length} reviewed primers are in public/lab/library_2 as reviewed`, shipped.length === 40 && !primerMissing.length, primerMissing.join(', '))
const openers = new Map(readJson(path.join(LIBRARY, 'book-openers.json')).books.map(b => [b.workId, b]))
const packOpeners = new Map(readJson(path.join(CONTENT, 'book-openers.json')).books.map(b => [b.workId, b]))
const openerBad = shipped.filter(id => JSON.stringify(openers.get(id)) !== JSON.stringify(packOpeners.get(id)))
check('primer: book-openers.json carries each shipped opening as reviewed', !openerBad.length, openerBad.join(', '))
const ranges = readJson(path.join(APP, 'scripts/primer-structure-ranges.json'))
const packRanges = readJson(path.join(CONTENT, 'primer-structure-ranges.json')).ranges
const rangeBad = shipped.filter(id => JSON.stringify(ranges[id]) !== JSON.stringify(packRanges[id]))
check('primer: primer-structure-ranges.json carries each shipped book\'s ranges as reviewed', !rangeBad.length, rangeBad.join(', '))
for (const [id, why] of Object.entries(HELD_PRIMERS)) {
  const present = [fs.existsSync(path.join(LIBRARY, 'primer-data', `${id}.en.json`)) && 'primer-data', openers.has(id) && 'book-openers', ranges[id] && 'ranges'].filter(Boolean)
  check(`held: ${id} has no primer, opener or ranges (${why})`, !present.length, present.join(', '))
}
const completeWorks = path.join(LIBRARY, 'primer-data', 'pd-pg-100.en.json')
check('held: the Complete Works ships no People list', !fs.existsSync(completeWorks) || !(readJson(completeWorks).people ?? []).length)

// The difficulty table's added books, read from the source (editionDifficulty.ts `addedBooks`).
const tableSource = fs.readFileSync(path.join(APP, 'src/lab/editionDifficulty.ts'), 'utf8')
const block = tableSource.match(/const addedBooks: Record<string, EditionDifficulty> = (\{[\s\S]*?\n\})/)
const table = block ? JSON.parse(block[1]) : null
const ratings = readJson(path.join(CONTENT, 'difficulty.json')).ratings
check('difficulty: editionDifficulty.ts rates the 42 added books as difficulty.json does', !!table && JSON.stringify(table) === JSON.stringify(ratings)
  && ids.every(id => ratings[`${id}:original-en`]), block ? '' : 'no addedBooks table')

if (STATIC_ONLY) finish()

// ---- 2. The reader ---------------------------------------------------------------------------------------------
const { chromium } = await import('@playwright/test')
fs.mkdirSync(OUT, { recursive: true })
const credits = new Map(readJson(path.join(CONTENT, 'edition-credits.json')).credits.map(c => [c.id, c]))
const DOTS = { Easy: 2, Medium: 3, Hard: 4 } // opening/frontMatter.ts difficultyFilled
const sentence = name => name.charAt(0).toLocaleUpperCase() + name.slice(1) // core/text.ts nrEditionLabel: names keep their letters
const BOOKS = [
  // A novel, an English original: "Original" today, "Original (1925)" corrected.
  { id: 'pd-pg-71865', kind: 'novel', old: 'Original' },
  // An essay collection, translated: "Translated by Charles Cotton" today, "Cotton/Hazlitt (1877)" corrected (the pill
  // keeps the name's capitals: "Cotton/Hazlitt · 1877", bug fix 16 Dec 2026).
  { id: 'pd-pg-3600', kind: 'essays', old: 'Cotton' },
  // A translation with the work's year in today's record (1923 is not Sharp's): "Translated by R. Farquharson (Robert
  // Farquharson) Sharp" today, "Sharp (1910)" corrected.
  { id: 'pd-pg-2542', kind: 'translation', old: 'Sharp' },
]

function records(id, which) {
  const corrected = readJson(path.join(TREATMENT, 'r2', `${id}.meta-book-entry.json`))
  if (which === 'corrected') return corrected
  // Today's record: the edition credit as R2 has it before the upload (edition-credits.json `was`).
  const was = credits.get(id).was
  const today = JSON.parse(JSON.stringify(corrected))
  for (const editions of [today.book.editions, today.entry.editions]) {
    const edition = editions.find(e => e.key === 'original-en')
    edition.label = was.label
    if (was.translator) edition.translator = was.translator; else if ('translator' in edition && editions === today.entry.editions) edition.translator = null; else delete edition.translator
    if (was.year != null) edition.year = was.year; else if (editions === today.entry.editions) edition.year = null; else delete edition.year
  }
  return today
}

const executablePath = process.env.PW_CHROMIUM || undefined
const browser = await chromium.launch({ headless: true, args: ['--mute-audio'], ...(executablePath ? { executablePath } : {}) })
for (const book of BOOKS) for (const surface of ['spread', 'phone']) for (const which of ['today', 'corrected']) {
  const tag = `${book.kind} ${book.id} ${surface} ${which}`
  const desk = surface === 'spread'
  const record = records(book.id, which)
  const intro = readJson(path.join(LIBRARY, 'intro-data', `${book.id}.json`))
  const primer = readJson(path.join(LIBRARY, 'primer-data', `${book.id}.en.json`))
  const editionFile = path.join(TREATMENT, 'editions', `${book.id}-original-en.json`)
  const first = readJson(editionFile).chapters[0].number
  const context = await browser.newContext({
    viewport: desk ? { width: 1440, height: 900 } : { width: 390, height: 844 }, deviceScaleFactor: desk ? 2 : 3,
    hasTouch: !desk, isMobile: !desk, serviceWorkers: 'block', locale: 'en-US', timezoneId: 'UTC', reducedMotion: 'reduce',
  })
  const apiCalls = []
  await context.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, route => route.abort())
  await context.route('**/api/**', route => {
    const p = new URL(route.request().url()).pathname
    apiCalls.push(p)
    if (p === `/api/public-books/${book.id}`) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(record) })
    if (p === '/api/public-books') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ books: [record.entry] }) })
    return route.fulfill({ status: 404, contentType: 'application/json', body: '{"error":"stubbed"}' })
  })
  const editionUrls = []
  // Any query (`?v=…`): the reader stamps edition files with a version.
  await context.route(url => url.pathname === `/data/editions/${book.id}-original-en.json`, route => { editionUrls.push(route.request().url()); return route.fulfill({ path: editionFile, contentType: 'application/json' }) })
  context.on('request', request => { if (/\/data\/editions(-chapters)?\//.test(request.url()) && !request.url().includes(`${book.id}-original-en.json`)) editionUrls.push('other ' + request.url()) })
  await context.addInitScript(([id, first, desk]) => {
    try {
      if (sessionStorage.getItem('check-added-books')) return
      sessionStorage.setItem('check-added-books', '1')
      localStorage.setItem('tinct:new-reader', '1')
      // A returning reader (the whole-book line shows from the second visit on, F013), new to this book.
      localStorage.setItem('tinct:selection-actions-used', '1')
      localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme: 'light', seenOnce: { 'intro:device': true } }))
      if (desk) localStorage.setItem('tinct:reader-desktop-layout', JSON.stringify({ [id]: 'two-page' }))
      // The library's first opening of a book (labReaderHandoff.ts): its title page.
      sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify({ kind: 'open-reader', bookId: id, primaryEditionKey: 'original-en', resumeLatest: true, firstOpening: true,
        savedPlace: { bookId: id, chapterNumber: first, paragraphIndex: 0, wordIndex: 0, page: 0 } }))
    } catch { /* storage is optional */ }
  }, [book.id, first, desk])
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  try {
    await page.goto(`${BASE}/reader?sharedReader=1&layout=${desk ? 'desktop&view=two-page' : 'phone'}`, { waitUntil: 'domcontentloaded' })
    const title = page.locator('[data-testid="nr-title-page"]').filter({ has: page.locator('[data-testid="nr-title-title"]') }).first()
    await title.waitFor({ state: 'visible', timeout: 45000 })
    await page.waitForFunction(() => document.fonts?.status === 'loaded', null, { timeout: 10000 }).catch(() => {})
    await title.locator('[data-testid="nr-title-author"]').waitFor({ timeout: 15000 }).catch(() => {})
    await title.locator('[data-testid="nr-primer-line-primer"]').waitFor({ timeout: 15000 }).catch(() => {})
    await page.waitForTimeout(400)
    const seen = await title.evaluate(node => ({
      author: node.querySelector('[data-testid="nr-title-author"]')?.textContent?.trim() ?? null,
      title: node.querySelector('[data-testid="nr-title-title"]')?.textContent?.trim() ?? null,
      pills: [...node.querySelectorAll('[data-testid="nr-edition-pill"]')].map(pill => pill.textContent.trim()),
      difficulty: node.querySelector('[data-testid="nr-difficulty"]')?.getAttribute('aria-label') ?? null,
      line: !!node.querySelector('[data-testid="nr-whole-book-line"]'),
      primer: !!node.querySelector('[data-testid="nr-primer-line-primer"]'),
    }))
    const shot = path.join(OUT, `${book.kind}-${surface}-${which}.png`)
    await page.screenshot({ path: shot })
    const credit = credits.get(book.id)
    const pill = which === 'corrected' ? sentence(credit.pill) : book.old
    const rating = ratings[`${book.id}:original-en`]
    check(`${tag}: the byline is the author (${intro.author.name})`, seen.author === intro.author.name, JSON.stringify(seen))
    check(`${tag}: the edition pill reads "${pill}"`, seen.pills[0] === pill, JSON.stringify(seen.pills))
    check(`${tag}: the difficulty is ${rating}`, seen.difficulty === `Difficulty ${DOTS[rating]}/5`, String(seen.difficulty))
    check(`${tag}: the whole-book line offers the Primer`, seen.line && seen.primer, JSON.stringify(seen))
    if (seen.primer) {
      // Leather book step 3 (Anders, 16 Dec 2026): the Primer is the introduction and the book's structure; its People
      // are the Character gallery, the whole-book line's second link (release 2 integration).
      const wanted = (primer.people ?? []).map(person => person.name)
      await title.locator('[data-testid="nr-primer-line-primer"]').click()
      const body = page.locator('[data-testid="lab-book-primer-body"]').first()
      await body.locator('.lab-book-primer-opening').waitFor({ state: 'visible', timeout: 15000 }).catch(() => {})
      await page.waitForTimeout(300)
      const opening = await body.textContent().catch(() => '')
      check(`${tag}: the Primer is the reviewed one`, opening.includes(primer.opening.slice(0, 60)))
      await page.screenshot({ path: path.join(OUT, `${book.kind}-${surface}-${which}-primer.png`) })
      // The Character gallery from a fresh opening of the same book (a new tab: its own session, so the library's
      // first-opening hand-off again): closing the Primer leaves the title page (on the spread, Book mode lands on the
      // book's first page), so the gallery is reached the way a reader first meets it.
      const galleryPage = await context.newPage()
      galleryPage.on('pageerror', error => errors.push(error.message))
      await galleryPage.goto(`${BASE}/reader?sharedReader=1&layout=${desk ? 'desktop&view=two-page' : 'phone'}`, { waitUntil: 'domcontentloaded' })
      const galleryTitle = galleryPage.locator('[data-testid="nr-title-page"]').filter({ has: galleryPage.locator('[data-testid="nr-title-title"]') }).first()
      await galleryTitle.waitFor({ state: 'visible', timeout: 45000 }).catch(() => {})
      const gallery = galleryTitle.locator('[data-testid="nr-primer-line-characters"]').first()
      await gallery.waitFor({ state: 'visible', timeout: 15000 }).catch(() => {})
      const galleryShown = await gallery.isVisible().catch(() => false)
      check(`${tag}: the whole-book line offers the Character gallery`, galleryShown)
      if (galleryShown) {
        await gallery.click()
        const people = galleryPage.locator('[data-testid="lab-book-characters"] li')
        await people.first().waitFor({ state: 'visible', timeout: 15000 }).catch(() => {})
        await page.waitForTimeout(300)
        const names = await people.evaluateAll(items => items.map(item => item.querySelector('strong')?.textContent?.trim()))
        check(`${tag}: the Character gallery lists its People (${wanted.length})`, wanted.length > 0 && JSON.stringify(names) === JSON.stringify(wanted), JSON.stringify(names))
        await galleryPage.screenshot({ path: path.join(OUT, `${book.kind}-${surface}-${which}-characters.png`) })
      }
    }
    const outside = apiCalls.filter(p => p !== `/api/public-books/${book.id}` && /chat|assistant|chapter-notes|primer|summary|catch-up|narration\/ensure|voice-session|explain/.test(p))
    check(`${tag}: no AI request`, !outside.length, outside.join(', '))
    check(`${tag}: the edition came from the fixture`, editionUrls.some(u => !u.startsWith('other ')), editionUrls.join(', '))
    check(`${tag}: no page error`, !errors.length, errors.join(' | ').slice(0, 300))
  } catch (error) {
    check(`${tag}: the title page draws`, false, String(error).slice(0, 300))
    await page.screenshot({ path: path.join(OUT, `${book.kind}-${surface}-${which}-error.png`) }).catch(() => {})
  }
  await context.close()
}
await browser.close()
finish()

function finish() {
  console.log(failed ? `ADDED_BOOKS_NEW_DESIGN_FAIL ${failed} of ${passed + failed}` : `ADDED_BOOKS_NEW_DESIGN_PASS ${passed}`)
  process.exit(failed ? 1 : 0)
}
