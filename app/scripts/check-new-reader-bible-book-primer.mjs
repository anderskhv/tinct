#!/usr/bin/env node
/**
 * A biblical book's title page asks for the whole book's Primer and Summary (Anders, 16 Dec 2026, "1 yes": pressing
 * Primer on the title page of Colossians opened chapter 1's Primer; he wanted a Primer for the book of Colossians).
 *
 * On the spread and on the phone, at Colossians 1 in the Berean Standard Bible:
 *   1. the title page's Primer sends scope `book:Colossians` with Colossians' first chapter (the edition's own
 *      number for Colossians 1), kind `primer`; its Summary the same with kind `end`;
 *   2. the answer is drawn as the book's card, labelled "Colossians · Primer" / "Colossians · Summary";
 *   3. a second click is no second generation: the same reader's reopen sends nothing (the card is on the device),
 *      and another reader's click is answered from the stub's cache, keyed as the Worker keys it (edition, book,
 *      kind), never generated again;
 *   4. chapter 1's own Primer under its head keeps the chapter's scope (no `scope`, its own card).
 * Built dist served on 127.0.0.1; every /api/ route stubbed (the chapter-notes route by a stub that plays the Worker's
 * cache); service workers blocked. No AI call leaves the machine.
 *
 *   node scripts/check-new-reader-bible-book-primer.mjs   (BOOK_PRIMER_SHOTS=<dir> for screenshots)
 */
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only (it answers the AI routes itself).'); process.exit(2) }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const EDITION = 'bsb-en'
const manifest = JSON.parse(fs.readFileSync(path.join(dist, 'data', 'editions-chapters', `bible-${EDITION}`, 'manifest.json'), 'utf8'))
const COLOSSIANS_1 = manifest.chapters.find(chapter => chapter.title === 'Colossians 1')?.number
if (!COLOSSIANS_1) { console.error('no Colossians 1 in the built Bible'); process.exit(2) }

const { origin, close } = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
const results = []
const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`) }

const BOOK_BEATS = {
  primer: [{ title: 'In the Bible', text: 'BOOK-PRIMER: a letter of Paul to the church at Colossae.' }, { title: "How it's built", text: 'Chapters 1–2 teach; chapters 3–4 exhort.' }, { title: 'Watch for', text: 'The word fullness.' }],
  end: [{ title: 'Christ over all', text: 'BOOK-SUMMARY: chapters 1–2 set Christ above every power.' }, { title: 'A new household', text: 'Chapters 3–4 turn to daily life.' }],
}
const CHAPTER_BEATS = { primer: [{ title: 'In Colossians', text: 'CHAPTER-PRIMER: the letter opens.' }], end: [{ title: 'Greeting', text: 'CHAPTER-SUMMARY: Paul greets them.' }] }

// The Worker's cache, played by the stub and shared by every reader below: one generation per key.
const generated = new Map()
const served = []
const stubKey = body => body.scope ? `${body.bookId}/${body.editionKey}/${body.scope}/${body.kind}` : `${body.bookId}/${body.editionKey}/${body.chapterNumber}/${body.kind}`
async function readerOn(layout) {
  const context = await readerContext(browser, origin, { phone: layout.phone, init: { handoff: handoffAt('bible', COLOSSIANS_1, 0, 0, EDITION) } })
  const requests = []
  await context.route(/\/api\/lab-chapter-notes(?:\?|$)/, route => {
    let body = {}
    try { body = route.request().postDataJSON() ?? {} } catch {}
    requests.push(body)
    const key = stubKey(body)
    const hit = generated.has(key)
    if (!hit) generated.set(key, 1)
    served.push({ key, source: hit ? 'cache' : 'model' })
    const beats = (body.scope ? BOOK_BEATS : CHAPTER_BEATS)[body.kind === 'primer' ? 'primer' : 'end']
    return route.fulfill({ status: 200, json: { beats, kind: body.kind, chapterNumber: body.chapterNumber, through: null, source: hit ? 'cache' : 'model', ...(body.scope ? { scope: body.scope } : {}) } })
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  if (process.env.BOOK_PRIMER_SHOTS) await (await context.newCDPSession(page)).send('Emulation.setDeviceMetricsOverride', {
    ...(layout.phone ? { width: 390, height: 844, mobile: true, deviceScaleFactor: 3 } : { width: 1440, height: 900, mobile: false, deviceScaleFactor: 2 }) })
  await page.goto(`${origin}/reader?${layout.query}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForTimeout(1500)
  return { context, page, requests, errors }
}
const titleLink = (page, kind) => page.locator(`[data-testid="nr-half-title"]:visible [data-testid="nr-primer-line-${kind}"]`).first()
// On the phone a biblical book's title page is a page of its own before chapter 1 (leather book step 3; Anders, 16 Dec
// 2026: "the title block and chapter 1's drop cap never share a page"): a reader at chapter 1's start turns back once
// to reach it (release 2 integration).
const toTitle = async (page, layout) => {
  if (!layout.phone || await page.locator('[data-testid="nr-half-page"]').count()) return
  await page.keyboard.press('ArrowLeft')
  await page.locator('[data-testid="nr-half-page"]').first().waitFor({ state: 'visible', timeout: 8000 }).catch(() => {})
}
const card = kind => `[data-testid="nr-card"][data-kind="${kind}"]`
const cardText = (page, kind) => page.locator(card(kind)).first().textContent({ timeout: 10000 }).catch(() => '')
const waitText = (page, kind, text) => page.waitForFunction(({ selector, text }) => [...document.querySelectorAll(selector)].some(el => el.textContent.includes(text)), { selector: card(kind), text }, { timeout: 10000 }).then(() => true, () => false)
// The card's ×; the phone's sheet has none and closes on its scrim (NrAiCard).
const closeCard = async page => {
  const close = page.locator('[data-testid="nr-card-close"]:visible').first()
  const scrim = page.locator('[data-testid="nr-card-scrim"]').first()
  if (await close.count()) await close.click()
  else if (await scrim.count()) await scrim.click({ position: { x: 20, y: 140 } })
  else await page.keyboard.press('Escape')
  await page.locator('[data-testid="nr-card"]').first().waitFor({ state: 'detached', timeout: 5000 }).catch(() => {})
  await page.waitForTimeout(400)
}

const LAYOUTS = [
  { name: 'spread', query: 'layout=desktop&view=two-page' },
  { name: 'phone', query: 'layout=phone', phone: true },
]
for (const layout of LAYOUTS) for (const kind of ['primer', 'summary']) {
  const tag = `${layout.name} ${kind}`
  const wanted = kind === 'primer' ? 'primer' : 'end'
  const label = kind === 'primer' ? 'Primer' : 'Summary'
  const marker = kind === 'primer' ? 'BOOK-PRIMER' : 'BOOK-SUMMARY'
  generated.clear()
  const first = await readerOn(layout)
  await toTitle(first.page, layout)
  const link = titleLink(first.page, kind)
  if (!await link.waitFor({ state: 'visible', timeout: 15000 }).then(() => true, () => false)) { ok(`${tag}: Colossians' title page shows its ${kind} link`, false); await first.context.close(); continue }
  ok(`${tag}: the title page is Colossians'`, (await first.page.locator('[data-testid="nr-half-title"]:visible [data-testid="nr-half-title-name"]').first().textContent()) === 'Colossians')
  const before = generated.size

  // 1. The request names the whole book.
  await link.click()
  const drawn = await waitText(first.page, kind, marker)
  const request = first.requests[0]
  ok(`${tag}: one request, scope book:Colossians, from Colossians' first chapter (${COLOSSIANS_1})`,
    first.requests.length === 1 && request?.scope === 'book:Colossians' && request?.chapterNumber === COLOSSIANS_1 && request?.kind === wanted && request?.bookId === 'bible' && request?.editionKey === EDITION, first.requests)
  // 2. Drawn as the book's card.
  ok(`${tag}: the answer is drawn as the book's card`, drawn)
  const shown = await first.page.locator(`${card(kind)} [data-testid="nr-card-label"]`).first().textContent().catch(() => '')
  ok(`${tag}: labelled "Colossians · ${label}"`, shown.replace(/⁂\s*/, '').trim().toLowerCase() === `colossians · ${label}`.toLowerCase(), shown)
  ok(`${tag}: it is generated once`, generated.size === before + 1 && served.at(-1)?.source === 'model', served.at(-1))
  if (process.env.BOOK_PRIMER_SHOTS) await first.page.screenshot({ path: path.join(process.env.BOOK_PRIMER_SHOTS, `${tag.replace(/[^a-z0-9]+/gi, '-')}.png`) })

  // 3a. The same reader's second click: the card from the device, nothing sent.
  await closeCard(first.page)
  await toTitle(first.page, layout)
  await titleLink(first.page, kind).click()
  ok(`${tag}: a second click reopens the card without a request`, await waitText(first.page, kind, marker) && first.requests.length === 1, first.requests.length)
  await closeCard(first.page)

  // 4. Chapter 1's own Primer / Summary under its head keeps the chapter's scope.
  // On the phone the title page closed with the card: chapter 1's head is under it, its line the chapter's.
  const head = first.page.locator(`[data-testid="nr-chapter-head"][data-chapter="${COLOSSIANS_1}"]:visible [data-testid="nr-primer-line"]:not(.nr-half-title-primer) [data-testid="nr-primer-line-${kind}"]`).first()
  if (await head.waitFor({ state: 'visible', timeout: 8000 }).then(() => true, () => false)) {
    await head.click()
    const chapterDrawn = await waitText(first.page, kind, kind === 'primer' ? 'CHAPTER-PRIMER' : 'CHAPTER-SUMMARY')
    const chapter = first.requests[1]
    ok(`${tag}: chapter 1's own ${kind} keeps the chapter's scope`, chapterDrawn && first.requests.length === 2 && chapter && !('scope' in chapter) && chapter.chapterNumber === COLOSSIANS_1 && chapter.kind === wanted, first.requests.slice(1))
    const chapterLabel = await first.page.locator(`${card(kind)} [data-testid="nr-card-label"]`).first().textContent().catch(() => '')
    ok(`${tag}: and its card is the chapter's ("${label}", no book name)`, !/colossians/i.test(chapterLabel), chapterLabel)
  } else ok(`${tag}: chapter 1's head shows its ${kind} link`, false)
  ok(`${tag}: no page error`, first.errors.length === 0, first.errors)
  await first.context.close()

  // 3b. Another reader's click: answered from the cache stub, not a second generation.
  const second = await readerOn(layout)
  await toTitle(second.page, layout)
  await titleLink(second.page, kind).click()
  const again = await waitText(second.page, kind, marker)
  ok(`${tag}: another reader's click hits the cache, not a second generation`, again && second.requests.length === 1 && second.requests[0]?.scope === 'book:Colossians' && served.at(-1)?.source === 'cache' && generated.get(stubKey(second.requests[0])) === 1, served.at(-1))
  await second.context.close()
}

await browser.close()
close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
