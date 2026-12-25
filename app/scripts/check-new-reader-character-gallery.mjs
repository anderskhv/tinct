#!/usr/bin/env node
/**
 * The title page offers the Character gallery only on a book with characters (Anders, 18 Dec 2026, Poetics on an
 * iPhone: "there's a character gallery when there's no characters - let's cut that for books that don't have
 * characters"). The rule is the library's own classification (src/lab/labBookCharacters.ts): a book whose form is
 * argument (philosophy, political, strategy) has none, Plato's dialogues aside.
 *
 * On a built app, the library's first opening of each book (its title page), on the phone and on the desktop's spread
 * (the title page facing chapter 1):
 *   - Poetics, Nicomachean Ethics, On Liberty: the whole-book line is "Primer · Summary", no Character gallery, and
 *     nothing on the page names one;
 *   - Moby-Dick, Hamlet, Symposium (a dialogue): the Character gallery is there, between Primer and Summary, and opens
 *     the book's people.
 * While the link is hidden (Anders, 25 Dec 2026: "Hide it for now"; CHARACTER_GALLERY_OFFERED in labBookCharacters.ts) every
 * book's line is "Primer · Summary", those with characters too.
 * Every /api/ is answered empty by the server and by the route; nothing else leaves the machine.
 *
 *   node scripts/check-new-reader-character-gallery.mjs [--out artifacts/new-reader/character-gallery]
 *   (NEW_READER_DIST=<dir> for another build)
 */
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { serveDist } from './lib/newReaderDist.mjs'
import { CHARACTER_GALLERY_OFFERED } from './lib/characterGallery.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
const OUT = path.resolve(option('--out', 'artifacts/new-reader/character-gallery'))
fs.mkdirSync(OUT, { recursive: true })
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(dist)
const results = []
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` ${detail}` : ''}`) }

/** A book with no characters, and one with: the whole-book line as the title page must draw it. */
const BOOKS = [
  { id: 'poetics', gallery: false },
  { id: 'nicomachean-ethics', gallery: false },
  { id: 'on-liberty', gallery: false },
  { id: 'moby-dick', gallery: true },
  { id: 'hamlet', gallery: true },
  { id: 'symposium', gallery: true },
]
const SURFACES = [
  { name: 'phone', phone: true, query: 'layout=phone' },
  { name: 'spread', phone: false, query: 'layout=desktop&view=two-page' },
]

const browser = await markInternal(await chromium.launch({ headless: true, executablePath: process.env.PW_CHROMIUM || undefined, args: ['--mute-audio'] }))
try {
  for (const surface of SURFACES) for (const book of BOOKS) {
    const tag = `${surface.name} ${book.id}`
    // The book's introduction as shipped: the check is about books whose introduction does carry `people` rows.
    const primer = JSON.parse(fs.readFileSync(path.join(dist, 'lab/library_2/primer-data', `${book.id}.en.json`), 'utf8'))
    const people = (primer.people ?? []).map(row => row.name).filter(Boolean)
    const context = await browser.newContext({
      viewport: surface.phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: surface.phone ? 2 : 1,
      hasTouch: surface.phone, isMobile: surface.phone, serviceWorkers: 'block',
    })
    await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.fulfill({ status: 404, body: '' }))
    await context.route('**/api/**', route => route.fulfill({ status: 404, contentType: 'application/json', body: '{}' }))
    await context.addInitScript(([id, desk]) => {
      try {
        if (sessionStorage.getItem('check-character-gallery')) return
        sessionStorage.setItem('check-character-gallery', '1')
        localStorage.setItem('tinct:new-reader', '1')
        localStorage.setItem('tinct:selection-actions-used', '1')
        localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme: 'light', seenOnce: { 'intro:device': true } }))
        if (desk) localStorage.setItem('tinct:reader-desktop-layout', JSON.stringify({ [id]: 'two-page' }))
        // The library's first opening of a book (labReaderHandoff.ts): its title page.
        sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify({ kind: 'open-reader', bookId: id, primaryEditionKey: 'original-en', resumeLatest: true, firstOpening: true,
          savedPlace: { bookId: id, chapterNumber: 1, paragraphIndex: 0, wordIndex: 0, page: 0 } }))
      } catch { /* storage is optional */ }
    }, [book.id, !surface.phone])
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    try {
      await page.goto(`${origin}/reader?sharedReader=1&newReader=1&${surface.query}`, { waitUntil: 'domcontentloaded' })
      const title = page.locator('[data-testid="nr-title-page"]').filter({ has: page.locator('[data-testid="nr-title-title"]') }).first()
      await title.waitFor({ state: 'visible', timeout: 45000 })
      await title.locator('[data-testid="nr-primer-line-primer"]').waitFor({ timeout: 15000 }).catch(() => {})
      await page.waitForTimeout(400)
      const seen = await title.evaluate(node => {
        const line = node.querySelector('[data-testid="nr-whole-book-line"]')
        return {
          links: line ? [...line.querySelectorAll('button')].map(button => button.textContent.trim()) : null,
          gallery: !!node.querySelector('[data-testid="nr-primer-line-characters"]'),
          // Every copy of the line on the page (the spread's hidden leaf draws the flow a second time).
          anywhere: document.querySelectorAll('.nr-tp-whole').length, named: [...document.querySelectorAll('.nr-tp-whole button')].filter(button => /character|gallery|people/i.test(button.textContent)).length,
        }
      })
      await page.screenshot({ path: path.join(OUT, `${surface.name}-${book.id}.png`) })
      check(`${tag}: its introduction has people rows (the check is about a book that could show a gallery)`, people.length > 0, JSON.stringify(people))
      if (book.gallery && CHARACTER_GALLERY_OFFERED) {
        check(`${tag}: the whole-book line is Primer · Character gallery · Summary`, JSON.stringify(seen.links) === JSON.stringify(['Primer', 'Character gallery', 'Summary']), JSON.stringify(seen))
        await title.locator('[data-testid="nr-primer-line-characters"]').click()
        const list = page.locator('[data-testid="lab-book-characters"]').first()
        await list.waitFor({ state: 'visible', timeout: 15000 }).catch(() => {})
        const names = await list.locator('li strong').allTextContents().catch(() => [])
        check(`${tag}: the gallery opens the book's people`, JSON.stringify(names) === JSON.stringify(people), JSON.stringify(names))
      } else {
        check(`${tag}: the whole-book line is Primer · Summary, with no Character gallery`, JSON.stringify(seen.links) === JSON.stringify(['Primer', 'Summary']) && !seen.gallery, JSON.stringify(seen))
        check(`${tag}: no copy of the line on the page names a gallery`, seen.anywhere > 0 && seen.named === 0, JSON.stringify(seen))
        // The Primer still opens (the line's other links are untouched).
        await title.locator('[data-testid="nr-primer-line-primer"]').click()
        const body = page.locator('[data-testid="lab-book-primer-body"]').first()
        await body.locator('.lab-book-primer-opening').waitFor({ state: 'visible', timeout: 15000 }).catch(() => {})
        const text = await body.textContent().catch(() => '')
        check(`${tag}: the Primer opens as before`, !!primer.opening && (text ?? '').includes(primer.opening.slice(0, 60)))
      }
      check(`${tag}: the new reader shows the aid above its title page`, await title.isVisible() && await page.getByTestId('nr-card').isVisible())
      await page.keyboard.press('Escape')
      await page.getByTestId('nr-card').waitFor({ state: 'detached', timeout: 5000 })
      check(`${tag}: the title is still here and its controls take a click`, await title.evaluate(node => {
        const link = node.querySelector('[data-testid="nr-primer-line-primer"]')
        const r = link.getBoundingClientRect()
        return link.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
      }))
      check(`${tag}: no page error`, errors.length === 0, JSON.stringify(errors))
    } catch (error) {
      check(`${tag}: the title page was reached`, false, String(error).slice(0, 300))
    } finally {
      await context.close()
    }
  }
} finally {
  await browser.close()
  close()
}
const failed = results.filter(ok => !ok).length
console.log(`\n${results.length - failed}/${results.length} passed`)
process.exit(failed ? 1 : 0)
