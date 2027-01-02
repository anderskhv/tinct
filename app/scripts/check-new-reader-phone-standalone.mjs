#!/usr/bin/env node
/**
 * The phone's last lines stay through a page turn when Tinct runs from the Home Screen (Anders, 29 Dec 2026, iPhone,
 * Tinct added to the Home Screen from Safari, a converted PDF: while a page slid in it showed the paragraph to the foot,
 * two lines more than the page that then stood still; only as the web app, never in Safari itself).
 *
 * As a Home Screen web app there are no browser bars: the window is the whole screen and the page runs under the
 * status bar and the home indicator, so env(safe-area-inset-top) and env(safe-area-inset-bottom) are no longer 0 (59
 * and 34 px on a 393 × 852 iPhone). Every earlier phone check ran with both insets 0 (Playwright cannot set them;
 * check-new-reader-phone-lastline.mjs says so), which is Safari's own case: the page box ignores the bottom inset,
 * the foot the after-paint check measures (.lab-bottom-chrome) grew with it, so every page was cut back a line or two
 * as it landed, after the slide had shown it whole.
 *
 * Here the insets are real: Chromium is given them by DevTools (Emulation.setSafeAreaInsetsOverride); WebKit, which
 * has no such switch, is served the built CSS and JS with each env(safe-area-inset-*) written as the inset's pixels.
 * display-mode: standalone and navigator.standalone are true. Phones: 393 × 852 and 430 × 932 (insets 59 / 34),
 * 375 × 667 (20 / 0); and Safari itself, 393 × 659 with no insets, which must pass the same. Books: Moby-Dick 1,
 * Genesis 1 and a made-up converted PDF (an own book in this browser's store). From a chapter's first page, turns
 * forward, each turn:
 *   1. the slide ran, and its incoming page, halfway and at its last frame, shows exactly the lines of the page that
 *      settles (the leaf's text is the page's);
 *   2. the page that settles is the page the map laid out: no after-paint cut (layout trace `paint-shrink`);
 *   3. its last line clears the foot (24 px above the bar, LAB_OVERFLOW_CLEAR_PX), lies inside the page box and above
 *      the page number, and no line of the page lies under the box;
 *   4. its words follow on from the page before's, word for word in the chapter's order: none missing, none twice.
 * The insets are checked to have reached the layout (the top bar is the top inset + 42 px tall).
 *
 * Built dist, every /api/ and every other host stubbed; headless. Engines: READER_ENGINES (chromium,webkit).
 *   npm run build && node scripts/check-new-reader-phone-standalone.mjs [--only <phone,...>] [--book <book,...>] [--out dir]
 */
import { chromium, devices, webkit } from '@playwright/test'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { handoffAt, readerReady, serveDist } from './lib/newReaderDist.mjs'

const { markInternal } = createRequire(import.meta.url)('./lib/internalTraffic.cjs')
const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const option = name => { const at = process.argv.indexOf(name); return at < 0 ? null : process.argv[at + 1] }
const OUT = option('--out')
if (OUT) fs.mkdirSync(OUT, { recursive: true })
const { origin, close } = await serveDist(DIST).catch(error => { console.error(`check-new-reader-phone-standalone: ${error.message}`); process.exit(2) })
const ENGINES = { chromium, webkit }
const CLEAR = 24
const picked = (list, name) => list.filter(item => !option(name) || option(name).split(',').includes(item.name))
const PHONES = picked([
  { name: 'home-393', size: [393, 852], insets: { top: 59, bottom: 34 }, standalone: true },
  { name: 'home-430', size: [430, 932], insets: { top: 59, bottom: 34 }, standalone: true },
  { name: 'home-375', size: [375, 667], insets: { top: 20, bottom: 0 }, standalone: true },
  { name: 'safari-393', size: [393, 659], insets: { top: 0, bottom: 0 }, standalone: false },
], '--only')

// A made-up text in the shape a PDF is converted to (tinct-user-edition-v1): long paragraphs of ordinary and long
// words, so lines break with hyphens as a real book's do. Nothing here comes from a real book.
const WORDS = ['the', 'harbourmaster', 'counted', 'every', 'lantern', 'along', 'the', 'breakwater', 'before', 'evening,',
  'and', 'nobody', 'remembered', 'whether', 'the', 'unaccountable', 'ferry', 'had', 'ever', 'arrived', 'on', 'time;',
  'it', 'is', 'better', 'to', 'be', 'a', 'living', 'cartographer', 'than', 'an', 'imaginary', 'one,', 'said', 'the',
  'lighthouse', 'keeper', 'to', 'his', 'considerably', 'patient', 'neighbours.']
const prose = (length, seed) => Array.from({ length }, (_, i) => WORDS[(i * 7 + seed * 3) % WORDS.length]).join(' ').replace(/^./, c => c.toUpperCase()) + '.'
const PDF_EDITION = { format: 'tinct-user-edition-v1', source: 'pdf', converter: 10, title: 'The Harbour Ledger', author: 'Gale Example', language: 'en',
  chapters: ['The Breakwater', 'The Ferry', 'The Lamp'].map((title, c) => {
    const paragraphs = Array.from({ length: 14 }, (_, p) => prose(70 + ((p * 13 + c * 5) % 50), p + c))
    return { number: c + 1, title, paragraphs, kinds: paragraphs.map(() => null), links: [], figures: [], pages: paragraphs.map((_, p) => 1 + c * 5 + Math.floor(p / 3)) }
  }) }
const BOOKS = picked([
  { name: 'moby-dick', handoff: handoffAt('moby-dick', 1), turns: 7 },
  { name: 'bible', handoff: handoffAt('bible', 1), turns: 5 },
  { name: 'converted-pdf', pdf: PDF_EDITION, turns: 7 },
], '--book')

// Signed in from the first paint for the own book: the built client's session keys (as check-new-reader-own-title-line).
const USER = '00000000-0000-4000-8000-0000000000c9'
const keys = new Set(['sb-qa-auth-token'])
for (const name of fs.readdirSync(path.join(DIST, 'assets'))) if (name.endsWith('.js')) for (const match of fs.readFileSync(path.join(DIST, 'assets', name), 'utf8').matchAll(/https:\/\/([a-z0-9]+)\.supabase\.co/g)) keys.add(`sb-${match[1]}-auth-token`)
const person = { id: USER, aud: 'authenticated', email: 'qa-standalone@test.tinct.app', user_metadata: {} }
const session = JSON.stringify({ access_token: 'qa-standalone', refresh_token: 'qa-refresh', token_type: 'bearer', expires_in: 360000, expires_at: Math.floor(Date.now() / 1000) + 360000, user: person })

let failed = 0
const ok = (label, pass, detail) => { if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${!pass && detail ? ' ' + JSON.stringify(detail).slice(0, 1500) : ''}`) }
const ENV = /env\(\s*safe-area-inset-(top|bottom|left|right)\s*(?:,[^()]*(?:\([^()]*\))?[^()]*)?\)/g

async function phoneContext(browser, engineName, phone, book, hex) {
  const { defaultBrowserType: _ignored, ...iphone } = devices['iPhone 13']
  const context = await browser.newContext({ ...iphone, viewport: { width: phone.size[0], height: phone.size[1] }, serviceWorkers: 'block' })
  const inset = side => phone.insets[side] ?? 0
  context.rewritten = {}
  await context.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.origin === origin && url.pathname.startsWith('/api/')) {
      const kept = url.pathname === '/api/edition-patches' ? [] : url.pathname === '/api/user-books' ? { books: [] } : url.pathname === '/api/user-books/places' ? { places: {} } : /^\/api\/user-books\/(marks|cards)\//.test(url.pathname) ? { marks: [], cards: [], rev: 0 } : null
      return route.fulfill(kept ? { json: kept } : { status: 404, json: {} })
    }
    if (url.origin === origin) {
      // WebKit: env(safe-area-inset-*) written as the Home Screen app's insets, in every stylesheet and script.
      if (engineName === 'webkit' && phone.standalone && /\.(css|js)$/.test(url.pathname)) {
        // A connection reset between the check and its own server is tried again (Playwright retries ECONNRESET only).
        const response = await route.fetch({ maxRetries: 2 })
        return route.fulfill({ response, body: (await response.text()).replace(ENV, (_, side) => { context.rewritten[side] = (context.rewritten[side] ?? 0) + 1; return `${inset(side)}px` }) })
      }
      return route.continue()
    }
    if (url.hostname.endsWith('.supabase.co')) {
      if (hex) return route.fulfill({ json: url.pathname === '/auth/v1/user' ? person : url.pathname.startsWith('/rest/v1/') && !url.pathname.startsWith('/rest/v1/rpc/') ? [] : {} })
      return route.fulfill(url.pathname === '/auth/v1/user' ? { status: 401, json: {} } : { json: url.pathname.startsWith('/rest/v1/') ? [] : {} })
    }
    return route.fulfill({ status: 404, body: '' })
  })
  const local = { 'tinct:selection-actions-used': '1', 'tinct:wipe-v1-done': '1',
    ...(hex ? { ...Object.fromEntries([...keys].map(key => [key, session])), 'tinct-lab-prefs': JSON.stringify({ theme: 'light', seenOnce: { 'intro:device': true, ['intro:account:' + USER]: true } }), ['tinct-addbook:edition:' + hex]: JSON.stringify('text') } : {}) }
  await context.addInitScript(({ handoff, local, standalone }) => {
    for (const [key, value] of Object.entries(local)) localStorage.setItem(key, value)
    if (handoff && !sessionStorage.getItem('qa:handoff-set')) { sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify(handoff)); sessionStorage.setItem('qa:handoff-set', '1') }
    HTMLMediaElement.prototype.play = async function () { this.muted = true }
    if (standalone) {
      // Opened from the Home Screen: Safari's own flag and the display mode say so.
      Object.defineProperty(Navigator.prototype, 'standalone', { configurable: true, get: () => true })
      const match = window.matchMedia.bind(window)
      window.matchMedia = query => /display-mode\s*:\s*standalone/.test(query) ? match('all') : /display-mode\s*:\s*browser/.test(query) ? match('not all') : match(query)
    }
    // Every slide is held at its start the moment its copies are in (NrPageSlide), and counted.
    window.__nrSlides = 0
    const slideAnimations = () => document.getAnimations().filter(animation => animation.effect?.target?.classList?.contains('nr-slide-page'))
    const holdSlides = () => {
      const layer = (document.querySelector('.nr-slide-layer.is-lifted') ?? document.querySelector('.nr-slide-layer'))
      if (!layer) { requestAnimationFrame(holdSlides); return }
      new MutationObserver(() => {
        const running = slideAnimations()
        if (running.length < 2 || running.every(animation => animation.playState === 'paused')) return
        running.forEach(animation => animation.pause())
        window.__nrSlides += 1
      }).observe(layer, { childList: true })
    }
    requestAnimationFrame(holdSlides)
    window.__nrVerseNumber = word => !word.textContent.trim() || (!!word.querySelector('.lab-verse-mark') && !word.textContent.replace(word.querySelector('.lab-verse-mark').textContent, '').trim())
    // The lines of a page (book text), by their bottom edge, those inside `clip` marked shown.
    window.__nrLines = (root, clip) => {
      const rows = new Map()
      for (const word of root.querySelectorAll('.lab-hearing-word, [data-word-index]')) {
        if (word.querySelector('[data-word-index]')) continue
        const box = [...word.getClientRects()].find(rect => rect.width > 0 && rect.height > 0)
        if (!box) continue
        const key = Math.round(box.bottom)
        if (!rows.has(key)) rows.set(key, [])
        rows.get(key).push(word.textContent)
      }
      return [...rows.entries()].sort((a, b) => a[0] - b[0]).map(([bottom, words]) => ({ bottom, text: words.join(' '), shown: bottom <= clip + 0.5 }))
    }
    window.__nrState = () => {
      const wrap = document.querySelector('.lab-page-wrap[data-nr-surface]')
      const passage = wrap && [...wrap.children].find(child => child.classList.contains('lab-passage'))
      const bar = document.querySelector('[data-testid="lab-bottom-chrome"]')?.getBoundingClientRect().top ?? 0
      const folio = document.querySelector('.nr-foot.is-phone .nr-progress')?.getBoundingClientRect().top ?? 0
      const layer = (document.querySelector('.nr-slide-layer.is-lifted') ?? document.querySelector('.nr-slide-layer'))
      const copies = layer ? [...layer.querySelectorAll(':scope > .nr-slide-page')] : []
      const layerClip = copies.length ? Math.min(layer.getBoundingClientRect().bottom, bar) : 0
      const shown = lines => lines.filter(line => line.shown).map(line => line.text)
      const wrapBottom = wrap?.getBoundingClientRect().bottom ?? 0
      const page = passage ? window.__nrLines(passage, Math.min(wrapBottom, bar)) : []
      // The page's words as (paragraph, word) in reading order, hyphenated halves once.
      const ids = [], texts = []
      // A page-edge fragment (the tail of a word hyphenated across the turn) counts as its word.
      for (const word of passage?.querySelectorAll('[data-paragraph-index][data-word-index], [data-fragment-paragraph][data-fragment-word]') ?? []) {
        // Verse numbers are not counted (a bare one is laid out empty; the first page's first may stand in the initial).
        // Drawn: its text has a box (a word split into planned syllables has none of its own).
        const range = document.createRange()
        range.selectNodeContents(word)
        if (window.__nrVerseNumber(word) || ![...range.getClientRects()].some(rect => rect.width > 0 && rect.height > 0)) continue
        const id = `${word.dataset.paragraphIndex ?? word.dataset.fragmentParagraph}:${word.dataset.wordIndex ?? word.dataset.fragmentWord}`
        if (ids[ids.length - 1] !== id) { ids.push(id); texts.push(word.textContent) }
      }
      const chapter = passage?.querySelector('[data-chapter]')?.getAttribute('data-chapter') ?? null
      const top = document.querySelector('.nr-header.is-phone')?.getBoundingClientRect().height ?? null
      return {
        bar: Math.round(bar), folio: Math.round(folio), wrapBottom: Math.round(wrapBottom), chapter, top,
        page: shown(page), lastBottom: page.length ? page[page.length - 1].bottom : 0, hidden: page.filter(l => !l.shown).map(l => l.text), ids, texts,
        incoming: copies[1] ? shown(window.__nrLines(copies[1], layerClip)) : null,
      }
    }
    // The chapter's words in order, from the hidden layout the page map is taken from (the next chapter's may stand
    // beside it, with the same paragraph and word numbers: only the shown chapter's).
    window.__nrChapterWords = chapter => {
      const ids = []
      const host = [...document.querySelectorAll('.lab-native-page-measure')].find(measure => measure.querySelector('[data-chapter]')?.getAttribute('data-chapter') === chapter)
      for (const word of host?.querySelectorAll('[data-paragraph-index][data-word-index]') ?? []) {
        if (window.__nrVerseNumber(word)) continue
        const id = `${word.dataset.paragraphIndex}:${word.dataset.wordIndex}`
        if (ids[ids.length - 1] !== id) ids.push(id)
      }
      return ids
    }
  }, { handoff: book.handoff ?? null, local, standalone: phone.standalone })
  return context
}

async function seedPdf(page, hex) {
  await page.goto(origin + '/privacy.html')
  await page.evaluate(async ({ edition, hex, user }) => {
    const db = await new Promise((resolve, reject) => { const request = indexedDB.open('tinct-addbook', 1)
      request.onupgradeneeded = () => request.result.createObjectStore('books', { keyPath: 'key' }); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error) })
    const record = { key: 'pdf:' + hex, kind: 'pdf', owner: user, cloudId: hex + '0000c9c9', name: 'ledger.pdf', title: edition.title, author: edition.author, pages: 15, edition, layout: { default: 'text' }, scan: { v: 1, pages: 15, textPages: 15, layout: { default: 'text' } } }
    await new Promise((resolve, reject) => { const tx = db.transaction('books', 'readwrite'); tx.objectStore('books').put(record); tx.oncomplete = resolve; tx.onerror = () => reject(tx.error) })
    db.close()
  }, { edition: PDF_EDITION, hex, user: USER })
}

const trace = page => page.evaluate(() => { try { return JSON.parse(sessionStorage.getItem('tinct-layout-trace') || '{}').e || [] } catch { return [] } })

// The engines run side by side, each its phones and books in turn.
await Promise.all((process.env.READER_ENGINES || 'chromium,webkit').split(',').map(async engineName => {
  const browser = await markInternal(await ENGINES[engineName].launch({ headless: true, args: engineName === 'chromium' ? ['--mute-audio'] : [] }))
  for (const phone of PHONES) for (const book of BOOKS) {
    const label = `${engineName} ${phone.name} ${book.name}`
    const hex = book.pdf ? createHash('sha256').update('standalone-' + book.name).digest('hex').slice(0, 24) : null
    const context = await phoneContext(browser, engineName, phone, book, hex)
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    if (engineName === 'chromium') {
      // The insets the Home Screen app has, given to env() itself.
      const cdp = await context.newCDPSession(page)
      const { top = 0, bottom = 0 } = phone.insets
      await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top, topMax: top, bottom, bottomMax: bottom, left: 0, leftMax: 0, right: 0, rightMax: 0 } })
    }
    try {
      if (hex) await seedPdf(page, hex)
      await page.goto(`${origin}/reader?${hex ? `userBook=${hex}&` : ''}layout=phone&sharedReader=1&newReader=1&layoutTrace=1`, { waitUntil: 'domcontentloaded' })
      await readerReady(page)
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(2500)
      const open = await page.evaluate(() => window.__nrState())
      const geometry = await page.evaluate(() => ({ inner: innerHeight, env: (() => { const probe = document.createElement('div'); probe.style.cssText = 'position:fixed;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)'; document.body.append(probe); const style = getComputedStyle(probe); const env = { top: parseFloat(style.paddingTop), bottom: parseFloat(style.paddingBottom) }; probe.remove(); return env })(),
        standalone: matchMedia('(display-mode: standalone)').matches && navigator.standalone === true }))
      ok(`${label}: opened as a ${phone.standalone ? 'Home Screen app' : 'page in Safari'} at ${phone.size.join(' × ')}`, geometry.inner === phone.size[1] && geometry.standalone === phone.standalone, geometry)
      // Chromium: env() itself answers the insets. WebKit: every env(safe-area-inset-*) of the built CSS and JS was
      // written as its inset (the bottom one included), and the top bar is the top inset + 42 px tall.
      const reached = engineName === 'chromium' ? geometry.env.top === phone.insets.top && geometry.env.bottom === phone.insets.bottom
        : !phone.standalone || ((context.rewritten.top ?? 0) > 0 && (context.rewritten.bottom ?? 0) > 0)
      ok(`${label}: the insets (${phone.insets.top} / ${phone.insets.bottom} px) reached the layout; the top bar is ${phone.insets.top} + 42 px`,
        reached && open.top != null && Math.abs(open.top - (phone.insets.top + 42)) <= 1, { top: open.top, env: geometry.env, rewritten: context.rewritten, insets: phone.insets })
      const chapterWords = await page.evaluate(chapter => window.__nrChapterWords(chapter), open.chapter)
      ok(`${label}: the chapter's words are laid out (${chapterWords.length})`, chapterWords.length > 300, { words: chapterWords.length })
      const at = new Map(chapterWords.map((id, i) => [id, i]))
      let previous = open
      ok(`${label}: the first page starts at the chapter's first word`, open.ids[0] === chapterWords[0], { first: open.ids[0], chapter: chapterWords[0] })
      if (OUT) await page.screenshot({ path: path.join(OUT, `${engineName}-${phone.name}-${book.name}-0.png`) })
      for (let turn = 1; turn <= book.turns; turn++) {
        const before = await page.evaluate(() => window.__nrSlides)
        await page.keyboard.press('ArrowRight')
        const held = await page.waitForFunction(count => window.__nrSlides > count, before, { timeout: 5000 }).then(() => true, () => false)
        const slides = held ? await page.evaluate(() => document.getAnimations().filter(animation => animation.effect?.target?.classList?.contains('nr-slide-page')).length) : 0
        const frames = []
        for (const time of [160, 319]) {
          await page.evaluate(time => document.getAnimations().forEach(animation => { if (animation.effect?.target?.classList?.contains('nr-slide-page')) { animation.pause(); animation.currentTime = time } }), time)
          await page.waitForTimeout(40)
          frames.push(await page.evaluate(() => window.__nrState()))
          if (OUT && time === 160) await page.screenshot({ path: path.join(OUT, `${engineName}-${phone.name}-${book.name}-${turn}-slide.png`) })
        }
        await page.evaluate(() => document.getAnimations().forEach(animation => { try { animation.finish() } catch { /* done */ } }))
        await page.waitForTimeout(900)
        const settled = await page.evaluate(() => window.__nrState())
        if (OUT) await page.screenshot({ path: path.join(OUT, `${engineName}-${phone.name}-${book.name}-${turn}-settled.png`) })
        const name = `${label} turn ${turn}`
        if (settled.chapter !== previous.chapter) { console.log(`     ${name}: into chapter ${settled.chapter}; the stretch ends`); break }
        ok(`${name}: the slide ran`, slides === 2, { slides })
        for (const [time, frame] of [[160, frames[0]], [319, frames[1]]]) {
          ok(`${name}: the turning leaf at ${time} ms shows the lines of the page that stays`, JSON.stringify(frame.incoming) === JSON.stringify(settled.page),
            { leaf: frame.incoming?.slice(-3), settled: settled.page.slice(-3), leafLines: frame.incoming?.length, settledLines: settled.page.length })
        }
        ok(`${name}: the last line clears the foot and the page number, and no line lies under the page`,
          settled.lastBottom <= settled.bar - CLEAR && settled.lastBottom <= settled.wrapBottom && (!settled.folio || settled.lastBottom <= settled.folio) && settled.hidden.length === 0,
          { lastBottom: settled.lastBottom, bar: settled.bar, folio: settled.folio, wrapBottom: settled.wrapBottom, hidden: settled.hidden, last: settled.page.slice(-1) })
        // A word hyphenated across the turn ends one page with its head and starts the next with its tail (two
        // different texts of one word): counted on the page it starts. The same text on both pages is a word twice.
        const split = settled.ids[0] === previous.ids[previous.ids.length - 1] && settled.texts[0] !== previous.texts[previous.texts.length - 1]
        const ids = split ? settled.ids.slice(1) : settled.ids
        const last = at.get(previous.ids[previous.ids.length - 1]), first = at.get(ids[0])
        const runs = ids.every((id, i) => at.get(id) === first + i)
        // Where words went missing: how the page holds them, if at all.
        const missing = last != null && first > last + 1 ? await page.evaluate(ids => ids.map(id => {
          const [p, w] = id.split(':')
          const wrap = document.querySelector('.lab-page-wrap[data-nr-surface]')
          const nodes = [...(wrap?.querySelectorAll(`[data-paragraph-index="${p}"][data-word-index="${w}"], [data-fragment-paragraph="${p}"][data-fragment-word="${w}"]`) ?? [])]
          return { id, nodes: nodes.map(node => { const range = document.createRange(); range.selectNodeContents(node); const rect = node.getBoundingClientRect(); return { html: node.outerHTML.slice(0, 160), inPassage: !!node.closest('.lab-page-wrap > .lab-passage'), rects: range.getClientRects().length, box: [Math.round(rect.left), Math.round(rect.top), Math.round(rect.width), Math.round(rect.height)] } }) }
        }), chapterWords.slice(last + 1, Math.min(first, last + 6))) : null
        ok(`${name}: the page's words follow the page before's, none missing and none twice`, last != null && first === last + 1 && runs,
          { previousLast: previous.ids[previous.ids.length - 1], first: ids[0], expected: chapterWords[last + 1], words: ids.length, missing, firstTexts: settled.texts.slice(0, 4), previousLastText: previous.texts.at(-1), inOrder: runs, outOfOrder: (i => i < 0 ? null : { at: i, id: ids[i], expected: chapterWords[first + i], before: ids.slice(Math.max(0, i - 2), i) })(ids.findIndex((id, i) => at.get(id) !== first + i)) })
        previous = settled
      }
      const cuts = (await trace(page)).filter(entry => entry.k === 'paint-shrink' && entry.changed)
      ok(`${label}: no page is cut after it lands (the map's pages fit the page)`, cuts.length === 0, { cuts: cuts.length, first: cuts[0] && { page: cuts[0].page, shrunk: cuts[0].shrunk, inkBottom: cuts[0].inkBottom, chromeTop: cuts[0].chromeTop } })
      ok(`${label}: no page error`, errors.length === 0, errors.slice(0, 3))
    } catch (error) {
      ok(`${label}: ran`, false, String(error?.message ?? error).slice(0, 400))
    }
    await context.close()
  }
  await browser.close()
}))
close()
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
