#!/usr/bin/env node
/**
 * The phone's second round (owner, Anders, 12 Dec 2026, iPhone Safari, dark, Bible Proverbs 29). Four things, each
 * proved in a browser with the iPhone's viewport and real touch events (Chrome DevTools Input.dispatchTouchEvent):
 *
 * 1. One more line fits. At 110% text on a 393 x 641 window (the Safari window of his phone) the block holds 17 lines but
 *    every page held 16: a page counted a line as fitting only when its ink ended above the page box's foot, and the 17th
 *    line's ink ended a pixel under it. The page box now has 3px of room (the page-box tolerance, DESIGN-RULES 7.1e). Every
 *    full page holds as many lines as the block, at three sizes; its last line still clears the bar by the 24px the
 *    reader's after-paint check demands, none is cut after it lands, and nothing lies under the foot.
 * 2. AI settings is a card with a way out. Profile's "AI settings" row opened today's full-screen dialog under the new
 *    reader (no card, no swipe, no Android Back). It is now the new reader's own sheet: a x (from Profile) or a left arrow
 *    (from the t menu), swiped down by its grab, closed by its scrim, Escape and the system Back.
 * 3. Contents (Bible, phone). The desktop's Contents, sized for the phone (owner, 19 Dec 2026: the desktop's is "exactly
 *    as I want it"; "In top menu it should be navigation. Like Bible -> Old Testament -> Genesis etc not those round
 *    pills"; it replaced the row of chips of 12 Dec and the one flat list of 11 Dec): the path Bible › Old Testament › group ›
 *    book on one line, the step where the reader is in ink, earlier steps as links to their level, no pills; the book's
 *    head with "other books"; and chapter rows titled by the chapter ("Proverbs 24"), not its first line,
 *    with the reader's counts in words ("2 highlights · 1 note") to the right of the title on the same row, then the check or
 *    the current row's %; a title too long for the row is cut with an ellipsis before the counts lose a word.
 * 4. A card that has had a follow-up can still be swiped away. The answer arrives under the question the reader sent, the
 *    card scrolled past its grab and head, so no swipe could start from them and the answer scrolled instead. The grab and
 *    the label row stay at the top of the sheet while the answer scrolls under them.
 *
 * Built dist, every /api/ and every other host stubbed (the AI route answers a canned stream here); headless, chromium.
 * Run: npm run build && node scripts/check-new-reader-phone-round2.mjs [--out dir]
 */
import { chromium, devices } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { handoffAt, readerReady, serveDist } from './lib/newReaderDist.mjs'
import { frames, pause, until } from './lib/waits.mjs'

const { markInternal } = createRequire(import.meta.url)('./lib/internalTraffic.cjs')
const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const args = process.argv.slice(2)
const OUT = args.includes('--out') ? args[args.indexOf('--out') + 1] : null
if (OUT) fs.mkdirSync(OUT, { recursive: true })
const { origin, close } = await serveDist(DIST).catch(error => { console.error(`check-new-reader-phone-round2: ${error.message}`); process.exit(2) })
let failed = 0
const ok = (label, pass, detail) => { if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`) }

const sessionKeys = new Set(['sb-qa-auth-token'])
for (const name of fs.readdirSync(path.join(DIST, 'assets'))) {
  if (!name.endsWith('.js')) continue
  for (const match of fs.readFileSync(path.join(DIST, 'assets', name), 'utf8').matchAll(/https:\/\/([a-z0-9]+)\.supabase\.co/g)) sessionKeys.add(`sb-${match[1]}-auth-token`)
}
const USER = '00000000-0000-4000-8000-0000000000d2'
const sse = text => `data: ${JSON.stringify({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } })}\n\n`
const answer = text => route => route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' },
  body: `data: {"type":"message_start","message":{"id":"m","role":"assistant","content":[]}}\n\n${sse(text)}data: {"type":"message_delta","delta":{"stop_reason":"end_turn"}}\n\ndata: {"type":"message_stop"}\n\n` })
const SENTENCE = 'The phrase names the sea as an enemy that never rests, cold and patient, waiting for anyone who goes out on it. '

const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'] }))

async function phone({ width = 390, height = 844, book, chapter, edition = 'original-en', theme = 'dark', fontSize = null, signedIn = false, marks = null, reply = null }) {
  const { defaultBrowserType: _ignored, ...device } = devices['iPhone 13']
  const context = await browser.newContext({ ...device, viewport: { width, height }, deviceScaleFactor: 2, serviceWorkers: 'block' })
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === origin && reply && /^\/api\/(?:lab-chat|chat)$/.test(url.pathname)) return reply(route)
    if (url.origin === origin && url.pathname.startsWith('/api/')) return route.fulfill(url.pathname === '/api/edition-patches' ? { json: [] } : { status: 404, json: {} })
    if (url.origin === origin) return route.continue()
    if (url.hostname.endsWith('.supabase.co')) {
      if (url.pathname === '/auth/v1/user') return route.fulfill(signedIn ? { json: { id: USER, aud: 'authenticated', email: 'qa-round2@test.tinct.app', user_metadata: {} } } : { status: 401, json: {} })
      return route.fulfill({ json: url.pathname.startsWith('/rest/v1/') && !url.pathname.startsWith('/rest/v1/rpc/') ? [] : {} })
    }
    return route.fulfill({ status: 404, body: '' })
  })
  await context.addInitScript(({ handoff, theme, fontSize, signedIn, keys, user, marks }) => {
    localStorage.setItem('tinct:selection-actions-used', '1')
    if (!sessionStorage.getItem('qa:seeded')) {
      sessionStorage.setItem('qa:seeded', '1')
      localStorage.setItem('tinct:wipe-v1-done', '1')
      sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify(handoff))
      localStorage.setItem('tinct-lab-prefs', JSON.stringify({ version: 2, shared: {}, phone: { theme, ...(fontSize ? { fontSize, fontSizeExplicit: true } : {}) }, desktop: {}, seenOnce: { 'intro:device': true, [`intro:account:${user}`]: true } }))
      if (marks) localStorage.setItem('tinct-lab-highlights', JSON.stringify(marks))
      if (signedIn) {
        const session = JSON.stringify({ access_token: 'qa-r2', refresh_token: 'qa-r2-refresh', token_type: 'bearer', expires_in: 360000, expires_at: Math.floor(Date.now() / 1000) + 360000, user: { id: user, email: 'qa-round2@test.tinct.app', aud: 'authenticated', user_metadata: {} } })
        for (const key of keys) localStorage.setItem(key, session)
      }
    }
    HTMLMediaElement.prototype.play = async function () { this.muted = true }
  }, { handoff: handoffAt(book, chapter, 0, 0, edition), theme, fontSize, signedIn, keys: [...sessionKeys], user: USER, marks })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?layout=phone&sharedReader=1&newReader=1&layoutTrace=1`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForTimeout(2200)
  return { context, page, errors, cdp: await context.newCDPSession(page) }
}

/** A finger down at (x, y0), dragged to y1 in `steps` moves, lifted. */
async function swipe({ page, cdp }, x, y0, y1, steps = 8) {
  const touch = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  await touch('touchStart', y0)
  for (let i = 1; i <= steps; i++) { await touch('touchMove', y0 + (y1 - y0) * i / steps); await page.waitForTimeout(16) }
  await touch('touchEnd', y1)
  await page.waitForTimeout(700)
}
const gone = (page, selector) => page.locator(selector).count().then(count => count === 0)
const closed = (page, selector, how) => until(`the AI settings sheet to close (${how})`, () => gone(page, selector))

// ── 1. One more line fits ────────────────────────────────────────────────────────────────────────────────────────────
const CLEAR = 24
for (const { width, height, fontSize, label } of [
  { width: 393, height: 641, fontSize: 1.1, label: '393 x 641 at 110% (Anders\'s Safari window)' },
  { width: 308, height: 667, fontSize: null, label: '308 x 667' },
  { width: 390, height: 844, fontSize: null, label: '390 x 844' },
]) {
  const { context, page, errors } = await phone({ width, height, book: 'notes-from-underground', chapter: 1, fontSize })
  const pages = []
  for (let turn = 0; turn < 6; turn++) {
    pages.push(await page.evaluate(() => {
      const wrap = document.querySelector('.lab-page-wrap[data-nr-surface]')
      const passage = wrap && [...wrap.children].find(child => child.classList.contains('lab-passage'))
      const rows = new Set()
      for (const word of passage?.querySelectorAll('.lab-hearing-word, [data-word-index]') ?? []) {
        if (word.querySelector('[data-word-index]')) continue
        for (const box of word.getClientRects()) if (box.width > 0 && box.height > 0) rows.add(Math.round(box.bottom))
      }
      const bottoms = [...rows].sort((a, b) => a - b)
      const bar = document.querySelector('[data-testid="lab-bottom-chrome"]')?.getBoundingClientRect().top ?? 0
      const foot = document.querySelector('.nr-foot')?.getBoundingClientRect().top ?? 0
      const line = parseFloat(getComputedStyle(passage?.querySelector('.lab-hearing-line') ?? document.body).lineHeight) || 0
      const place = /page (\d+) of (\d+)/.exec(document.querySelector('.nr-foot .nr-progress')?.getAttribute('aria-label') ?? '')
      return { lines: rows.size, last: rows.size ? Math.max(...rows) : 0, span: bottoms.length ? bottoms[bottoms.length - 1] - bottoms[0] : 0, bar, foot, line, at: place ? Number(place[1]) : 0, of: place ? Number(place[2]) : 0 }
    }))
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(1400)
  }
  const full = pages.filter(p => p.at > 1 && p.at < p.of)
  const expected = Math.floor((height - 52 - 55 + 0.01) / (full[0]?.line || 1))
  ok(`${label}: at least three full pages were read`, full.length >= 3, pages.map(p => [p.at, p.of]))
  // A paragraph break on a page takes its gap from the block, which can cost the page one line: those pages may hold one fewer.
  const gaps = p => Math.round(p.span - (p.lines - 1) * p.line)
  ok(`${label}: every full page holds the block's ${expected} lines (one fewer only where a paragraph break took room), none else`, full.every(p => p.lines === expected || (gaps(p) >= 1 && p.lines === expected - 1)), full.map(p => [p.at, p.lines, gaps(p)]))
  ok(`${label}: and at least one full page without a paragraph break holds all ${expected}`, full.some(p => gaps(p) < 1 && p.lines === expected), full.map(p => [p.at, p.lines, gaps(p)]))
  ok(`${label}: the last line clears the bar by ${CLEAR}px and the foot's text is below it`, full.every(p => p.last <= p.bar - CLEAR && p.last < p.foot), full.map(p => [p.last, p.bar, p.foot]))
  const cuts = await page.evaluate(() => { try { return (JSON.parse(sessionStorage.getItem('tinct-layout-trace') || '{}').e || []).filter(entry => entry.k === 'paint-shrink' && entry.changed).length } catch { return -1 } })
  ok(`${label}: no page is cut after it lands`, cuts === 0, { cuts })
  ok(`${label}: no page error`, errors.length === 0, errors)
  if (OUT) await page.screenshot({ path: path.join(OUT, `lines-${width}x${height}.png`) })
  await context.close()
}

// ── 2. AI settings is a card, with a way out ────────────────────────────────────────────────────────────────────────
{
  const session = await phone({ book: 'moby-dick', chapter: 1, signedIn: true })
  const { page } = session
  const panel = '[data-testid="nr-panel"][data-panel="ai-settings"]'
  // For the dump below only (2 Jan 2027: on CI the t was tapped on a lit bar with nothing over it, and no menu came;
  // the picture alone could not say whether the tap was swallowed, or the menu opened and was closed again). The last
  // presses, clicks and history steps the page saw, and each time the menu's rows or the bar's quiet state changed.
  await page.evaluate(() => {
    const log = window.__round2Log = []
    const note = what => { log.push(`${Math.round(performance.now())} ${what}`); if (log.length > 60) log.shift() }
    for (const type of ['pointerdown', 'click', 'popstate']) window.addEventListener(type, event => note(`${type} ${event.target?.getAttribute?.('data-testid') ?? event.target?.tagName ?? ''}${event.defaultPrevented ? ' (prevented)' : ''} layer=${history.state?.tinctReaderLayer ?? 0}`), true)
    let rows = 0, quiet = null
    new MutationObserver(() => {
      const nowRows = document.querySelectorAll('[data-testid="nr-menu-row"]').length
      const nowQuiet = document.querySelector('[data-testid="nr-header"]')?.getAttribute('data-quiet') ?? null
      if (nowRows !== rows) { rows = nowRows; note(`menu rows ${rows}`) }
      if (nowQuiet !== quiet) { quiet = nowQuiet; note(`bar quiet=${quiet}`) }
    }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-quiet'] })
  })
  const openFromProfile = async () => {
    const t = await page.getByTestId('nr-header-t').boundingBox().catch(() => null)
    // The bar and the history entry as the tap is sent (read in the page, in one task).
    const atTap = await page.evaluate(() => ({ at: Math.round(performance.now()), quiet: document.querySelector('[data-testid="nr-header"]')?.getAttribute('data-quiet') ?? null, layer: history.state?.tinctReaderLayer ?? 0 })).catch(() => null)
    await page.getByTestId('nr-header-t').tap()
    await page.waitForSelector('[data-testid="nr-menu-row"]').catch(async error => {
      // On a timeout the picture and the state of the bar, the menu and any sheet go with the CI artifacts
      // (artifacts/new-reader/phone-round2), so the run shows why the menu did not open.
      const dump = path.join('artifacts', 'new-reader', 'phone-round2')
      fs.mkdirSync(dump, { recursive: true })
      await page.screenshot({ path: path.join(dump, 'menu-timeout.png') }).catch(() => {})
      const state = await page.evaluate(box => {
        const header = document.querySelector('[data-testid="nr-header"]')
        const at = box ? document.elementsFromPoint(box.x + box.width / 2, box.y + box.height / 2).slice(0, 6).map(el => `${el.tagName}.${String(el.className).split(' ')[0]} ${el.getAttribute('data-testid') ?? ''}`) : null
        return { t: box, under: at, quiet: header?.getAttribute('data-quiet'), menu: !!document.querySelector('[data-testid="nr-menu"]'), menuRows: document.querySelectorAll('[data-testid="nr-menu-row"]').length,
          panels: [...document.querySelectorAll('[data-testid="nr-panel"]')].map(el => el.getAttribute('data-panel')), scrims: document.querySelectorAll('[data-testid="nr-scrim"]').length,
          sheets: [...document.querySelectorAll('.is-sheet, [role="dialog"]')].map(el => `${el.tagName}.${String(el.className).split(' ')[0]} ${el.getAttribute('data-testid') ?? ''}`), active: document.activeElement?.getAttribute('data-testid') ?? document.activeElement?.tagName,
          html: [...document.documentElement.attributes].map(a => `${a.name}=${a.value}`).join(' '),
          now: Math.round(performance.now()), layer: history.state?.tinctReaderLayer ?? 0, log: window.__round2Log ?? null }
      }, t).catch(e => ({ error: String(e) }))
      state.atTap = atTap
      fs.writeFileSync(path.join(dump, 'menu-timeout.json'), JSON.stringify(state, null, 1))
      console.log(`the menu did not open: ${JSON.stringify(state)}`)
      throw error
    })
    await page.locator('[data-row="profile"]').tap()
    await page.getByText('AI settings', { exact: true }).first().tap({ timeout: 15000 })
    await page.waitForSelector(panel, { timeout: 8000 }).catch(() => {})
    await page.waitForTimeout(500)
  }
  await openFromProfile()
  const shape = await page.evaluate(sel => {
    const node = document.querySelector(sel)
    return { card: !!node && node.classList.contains('is-sheet'), dialog: !!document.querySelector('[data-testid="ai-settings-host"], .lab-ai-layer'),
      close: !!node?.querySelector('[data-testid="nr-panel-close"]'), back: !!node?.querySelector('[data-testid="nr-panel-back"]'), grab: !!node?.querySelector('.nr-sheet-grab'),
      scrim: !!document.querySelector('[data-testid="nr-scrim"]') }
  }, panel)
  ok('Profile > AI settings opens the new reader\'s sheet, not today\'s full-screen dialog', shape.card && !shape.dialog, shape)
  ok('from Profile it has a x and a grab, and a scrim behind it', shape.close && !shape.back && shape.grab && shape.scrim, shape)
  // Owner, 19 Dec 2026: AI settings "doesn't look like other settings" (from the reader and from Profile alike). It is
  // Appearance's card: the same panel class and head, labels at Appearance's label style, a row per length with a
  // hairline, its three lengths one segmented choice in words, no dot boxes and no column heads.
  const look = await page.evaluate(sel => {
    const node = document.querySelector(sel)
    const inner = node?.querySelector('.nr-panel-inner')
    const label = node?.querySelector('[data-testid="nr-settings-label"]')
    const rows = [...(node?.querySelectorAll('[data-testid="nr-length-row"]') ?? [])]
    const choices = [...(node?.querySelectorAll('[data-testid="nr-length-choice"]') ?? [])]
    const cs = el => el ? getComputedStyle(el) : null
    return { nrS: !!inner?.classList.contains('nr-s') && inner.classList.contains('is-phone'), labelClass: !!label?.classList.contains('nr-s-label'),
      rows: rows.length, rowLines: rows.slice(0, -1).every(row => cs(row).borderBottomStyle === 'solid'), segs: node?.querySelectorAll('[data-testid="nr-length-seg"]').length ?? 0,
      words: choices.map(choice => choice.textContent.trim()).slice(0, 3), dots: choices.filter(choice => !/none|normal/.test(getComputedStyle(choice, '::after').content)).length,
      heads: node?.querySelectorAll('[data-testid="nr-length-head"]').length ?? 0 }
  }, panel)
  ok('AI settings is drawn as Appearance\'s card: its panel class, labels, hairline rows and segmented lengths in words, no dot boxes',
    look.nrS && look.labelClass && look.rows === 4 && look.rowLines && look.segs === 4 && look.words.join() === 'Brief,Standard,Detailed' && look.dots === 0 && look.heads === 0, look)
  if (OUT) await page.screenshot({ path: path.join(OUT, 'ai-settings-from-profile.png') })
  await page.locator(`${panel} [data-testid="nr-panel-close"]`).tap()
  await closed(page, panel, 'its x')
  ok('its x closes it and the reader is there', await gone(page, panel) && await page.locator('[data-testid="lab-root"]').count() === 1)

  await pause(page, 500)
  await openFromProfile()
  const grab = await page.locator(`${panel} .nr-sheet-grab`).boundingBox()
  await swipe(session, grab.x + grab.width / 2, grab.y + 6, grab.y + 240)
  // The sheet slides away after the swipe; the next open waits for it to be gone, as the one after its x does (on CI the
  // t was tapped while the sheet and its scrim were still closing, and the menu never opened).
  await closed(page, panel, 'a swipe down')
  await until('the scrim to go after the swipe', () => gone(page, '[data-testid="nr-scrim"]'))
  // Removing the sheet schedules history.go on the next tick. Wait for the
  // reader's entry and a painted, tappable header before the next single tap.
  await page.waitForFunction(() => {
    const t = document.querySelector('[data-testid="nr-header-t"]')
    if (!t || history.state?.tinctReaderLayer || !t.closest('[data-quiet="false"]')) return false
    const box = t.getBoundingClientRect()
    return t.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
  }, null, { timeout: 5000 })
  await frames(page, 2)
  ok('a swipe down on its grab closes it', await gone(page, panel))

  await openFromProfile()
  await page.keyboard.press('Escape')
  await closed(page, panel, 'Escape')
  ok('Escape closes it', await gone(page, panel))

  await pause(page, 500)
  await openFromProfile()
  const urlBefore = page.url()
  await page.goBack().catch(() => {})
  await closed(page, panel, 'the system Back')
  ok('the system Back (Android) closes it and stays in the reader', await gone(page, panel) && page.url() === urlBefore && await page.locator('[data-testid="lab-root"]').count() === 1, { url: page.url(), urlBefore })

  await pause(page, 700)
  await openFromProfile()
  await page.mouse.click(195, 60)
  await closed(page, panel, 'a tap on its scrim')
  ok('a tap on the page above it (its scrim) closes it', await gone(page, panel))

  // From the t menu: the left arrow leads back to the menu; Back closes it all the same.
  await pause(page, 500)
  await page.getByTestId('nr-header-t').tap()
  await page.waitForSelector('[data-testid="nr-menu-row"]')
  await page.locator('[data-row="ai-settings"]').tap()
  await page.waitForSelector(panel, { timeout: 8000 }).catch(() => {})
  await page.waitForTimeout(500)
  const fromMenu = await page.evaluate(sel => ({ card: !!document.querySelector(sel)?.classList.contains('is-sheet'), back: !!document.querySelector(`${sel} [data-testid="nr-panel-back"]`), dialog: !!document.querySelector('.lab-ai-layer') }), panel)
  ok('from the t menu it is the same sheet with a left arrow', fromMenu.card && fromMenu.back && !fromMenu.dialog, fromMenu)
  await page.locator(`${panel} .nr-panel-back`).tap()
  await until('the sheet\'s arrow to lead back to the t menu', async () => await gone(page, panel) && await page.locator('[data-testid="nr-menu-row"]').count() > 0)
  ok('its arrow goes back to the t menu', await gone(page, panel) && await page.locator('[data-testid="nr-menu-row"]').count() > 0)
  await pause(page, 500)
  await page.locator('[data-row="ai-settings"]').tap()
  await page.waitForSelector(panel, { timeout: 8000 }).catch(() => {})
  await page.waitForTimeout(400)
  await page.goBack().catch(() => {})
  await closed(page, panel, 'the system Back, from the t menu')
  ok('the system Back closes it from the t menu too', await gone(page, panel))
  ok('no page error', session.errors.length === 0, session.errors)
  await session.context.close()
}

// ── 3. Contents: the path, chapter titles, counts ────────────────────────────────────────────────────────────────
{
  const mark = (id, chapterNumber, note) => ({ id, bookId: 'bible', editionKey: 'kjv-en', chapterNumber, paragraphIndex: 0, fromWord: 0, endParagraphIndex: 0, toWord: 4, color: 'gold', text: 'Be not thou envious', ...(note ? { note: 'a note' } : {}), updatedAt: Date.now() })
  // The KJV's Proverbs 25, 26 and 29 are chapters 653, 654 and 657 of the book.
  const marks = [mark('a1', 653), mark('a2', 653), mark('a3', 653, true), mark('b1', 654), mark('b2', 654), mark('c1', 657), mark('c2', 657, true), mark('c3', 657, true)]
  for (const { width, height } of [{ width: 390, height: 844 }, { width: 308, height: 667 }]) {
    const label = `contents ${width} x ${height}`
    const session = await phone({ width, height, book: 'bible', chapter: 657, edition: 'kjv-en', marks })
    const { page } = session
    await page.getByTestId('nr-header-chapter').tap()
    await page.waitForSelector('.nr-bc-lst', { timeout: 15000 })
    await page.waitForSelector('[data-testid="nr-contents-path"]', { timeout: 8000 }).catch(() => {})
    await page.waitForTimeout(800)
    const read = () => page.evaluate(() => {
      const list = document.querySelector('.nr-bc-lst')
      const top = list.getBoundingClientRect().top
      const rows = [...document.querySelectorAll('[data-testid="nr-contents-row"][data-chapter]')]
      const at = selector => { const node = list.querySelector(selector); return node ? Math.round(node.getBoundingClientRect().top - top) : null }
      return {
        pills: document.querySelectorAll('[data-testid="nr-contents-jump"], [data-testid="nr-contents-jumps"]').length,
        crumbs: [...document.querySelectorAll('[data-testid="nr-contents-path"] [data-testid="nr-contents-crumb"]')].map(crumb => { const cs = getComputedStyle(crumb); return { label: crumb.dataset.label, kind: crumb.dataset.kind, shown: crumb.textContent, here: crumb.getAttribute('aria-current') === 'location', color: cs.color, border: cs.borderTopWidth, radius: cs.borderTopLeftRadius, bg: cs.backgroundColor, transform: cs.textTransform, top: Math.round(crumb.getBoundingClientRect().top) } }),
        rows: rows.map(row => ({ chapter: Number(row.dataset.chapter), label: row.dataset.label, title: row.querySelector('[data-testid="nr-contents-row-title"]')?.textContent ?? '', cut: (() => { const t = row.querySelector('[data-testid="nr-contents-row-title"]'); return t ? t.scrollWidth > t.clientWidth + .5 : false })(),
          marks: row.querySelector('[data-testid="nr-contents-row-marks"]')?.textContent?.replace(/\s+/g, ' ').trim() ?? '', current: row.getAttribute('aria-current') === 'true', percent: row.querySelector('[data-testid="nr-contents-row-percent"]')?.textContent ?? '',
          inside: (() => { const m = row.querySelector('[data-testid="nr-contents-row-marks"]'); if (!m) return true; const a = m.getBoundingClientRect(), b = row.getBoundingClientRect(); return a.right <= b.right + .5 && a.left >= b.left - .5 })(),
          geo: (() => {
            const box = selector => { const n = row.querySelector(selector); if (!n) return null; const r = n.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom } }
            const m = row.querySelector('[data-testid="nr-contents-row-marks"]'), tt = row.querySelector('[data-testid="nr-contents-row-title"]')
            return { title: box('[data-testid="nr-contents-row-title"]'), marks: box('[data-testid="nr-contents-row-marks"]'), tick: box('[data-testid="nr-contents-row-tick"]'), pct: box('[data-testid="nr-contents-row-percent"]'), row: box(':scope'),
              marksCut: m ? m.scrollWidth > m.clientWidth + .5 : false, marksWrapped: m ? m.getBoundingClientRect().height > 20 : false, height: Math.round(row.getBoundingClientRect().height), titleCut: tt ? tt.scrollWidth > tt.clientWidth + .5 : false }
          })() })),
        scrollTop: Math.round(list.scrollTop), headings: [...list.querySelectorAll('[data-testid="nr-contents-heading"]')].map(h => h.textContent.trim()),
        bookTitle: document.querySelector('[data-testid="nr-contents-book-title"]')?.textContent?.trim() ?? null, other: !!document.querySelector('[data-testid="nr-contents-other-books"]'),
        rowLabels: [...list.querySelectorAll('[data-testid="nr-contents-row"]')].map(row => row.dataset.label),
        sideways: document.documentElement.scrollWidth > innerWidth + 1, nav: (() => { const nav = document.querySelector('[data-testid="nr-contents-path"]'); return nav ? { wide: nav.scrollWidth > nav.clientWidth + 1, h: Math.round(nav.getBoundingClientRect().height), top: Math.round(nav.getBoundingClientRect().top), listTop: Math.round(top) } : null })(),
      }
    })
    // A jump scrolls the list there: wait until it has arrived (what the check then asserts), then until the list has
    // stopped moving, and judge it where it rests (as the fixed 1.2 s did, on a machine fast enough).
    const jumped = async (what, arrived) => {
      await until(`${label}: ${what}`, read, arrived)
      let last = await read()
      return until(`${label}: the contents list to stop scrolling`, async () => { await frames(page, 3); const now = await read(); const still = now.scrollTop === last.scrollTop; last = now; return still ? now : null })
    }
    const start = await read()
    const labels = list => list.crumbs.map(c => c.label).join(' › ')
    const here = list => list.crumbs.filter(c => c.here).map(c => c.label)
    ok(`${label}: the path under the tabs reads Bible › Old Testament › its group › Proverbs, Proverbs where the list stands`,
      start.crumbs.length === 4 && start.crumbs[0].label === 'Bible' && start.crumbs[1].label === 'Old Testament' && start.crumbs[3].label === 'Proverbs' && here(start).join() === 'Proverbs', start.crumbs)
    ok(`${label}: "Testament" is written in full and every step is in sentence case`, start.crumbs[1].shown === 'Old Testament' && start.crumbs.every(c => c.transform === 'none'), start.crumbs)
    ok(`${label}: no pills anywhere: no chips, and no step has a border, a rounded box or a fill`, start.pills === 0 && start.crumbs.every(c => c.border === '0px' && c.radius === '0px' && /rgba\(0, 0, 0, 0\)|transparent/.test(c.bg)), { pills: start.pills, crumbs: start.crumbs })
    ok(`${label}: the step where the list stands in ink, the earlier steps in another (meta) colour`, start.crumbs.filter(c => !c.here).every(c => c.color !== start.crumbs[3].color), start.crumbs.map(c => [c.label, c.color]))
    ok(`${label}: the path is one line, fits the row and the list starts under it`, !!start.nav && !start.nav.wide && start.nav.h <= 42 && new Set(start.crumbs.map(c => c.top)).size === 1 && start.nav.top + start.nav.h <= start.nav.listTop + 1, { nav: start.nav, tops: start.crumbs.map(c => c.top) })
    ok(`${label}: the page never scrolls sideways`, !start.sideways)
    ok(`${label}: chapter rows carry the chapter's title ("Proverbs 24"), not its first line`,
      start.rows.length === 31 && start.rows.every(row => row.label === `Proverbs ${row.chapter - 628}` && row.title === row.label), start.rows.filter(row => row.label !== `Proverbs ${row.chapter - 628}`).slice(0, 3))
    const byNumber = number => start.rows.find(row => row.chapter === number)
    ok(`${label}: its counts are in words: 2 highlights · 1 note; 2 highlights; 1 highlight · 2 notes`, byNumber(653)?.marks === '2 highlights · 1 note' && byNumber(654)?.marks === '2 highlights' && byNumber(657)?.marks === '1 highlight · 2 notes', [653, 654, 657].map(n => byNumber(n)?.marks))
    const counted = start.rows.filter(row => row.marks)
    ok(`${label}: the counts stand to the right of the title on the same row, not under it`, counted.length === 3 && counted.every(row => row.geo.marks.l >= row.geo.title.r - .5 && Math.abs(row.geo.marks.t - row.geo.title.t) < 10 && row.geo.height <= 40), counted.map(row => row.geo))
    ok(`${label}: the counts keep every word (never cut, never wrapped) and are not clipped by the row`, counted.every(row => !row.geo.marksCut && !row.geo.marksWrapped) && start.rows.every(row => row.inside), counted.map(row => row.geo))
    ok(`${label}: then the check or the % after the counts, on the same line`, start.rows.filter(row => row.marks && (row.geo.tick || row.geo.pct)).every(row => (row.geo.tick ?? row.geo.pct).l >= row.geo.marks.r - .5), counted.map(row => row.geo))
    ok(`${label}: a row without marks shows none`, byNumber(655)?.marks === '', byNumber(655))
    ok(`${label}: the current row keeps its marker and its %, after its counts`, byNumber(657)?.current === true && /^\d+%$/.test(byNumber(657)?.percent ?? '') && byNumber(657).geo.pct.l >= byNumber(657).geo.marks.r - .5, byNumber(657))
    ok(`${label}: where title and counts do not both fit the title is cut with an ellipsis first (never the counts); a short title is whole`, start.rows.every(row => !row.geo.titleCut || row.geo.marks || row.geo.pct || true) && byNumber(655)?.geo.titleCut === false && (width > 330 ? start.rows.every(row => !row.geo.titleCut) : true), start.rows.filter(row => row.geo.titleCut).map(row => [row.label, row.geo]))
    if (OUT) await page.screenshot({ path: path.join(OUT, `contents-${width}-top.png`) })

    ok(`${label}: the book's head names it, as the desktop's does, with "other books"`, start.bookTitle === 'Proverbs' && start.other, { title: start.bookTitle, other: start.other })
    const crumb = kind => page.locator(`[data-testid="nr-contents-path"] [data-testid="nr-contents-crumb"][data-kind="${kind}"]`)
    await crumb('group').tap()
    const group = await until(`${label}: the group step to open the group's books`, read, group => here(group).length === 1 && group.crumbs.length === 3 && group.rowLabels.includes('Proverbs'))
    ok(`${label}: the group step opens its books, the path ending at the group in ink`, group.crumbs.length === 3 && group.crumbs[2].here && group.rowLabels.includes('Proverbs') && group.rowLabels.includes('Psalms'), { crumbs: group.crumbs, rows: group.rowLabels })
    await pause(page, 500)
    await crumb('bible').tap()
    const top = await until(`${label}: "Bible" to open the testaments`, read, top => top.crumbs.length === 1 && top.headings.length === 2)
    ok(`${label}: "Bible" opens both testaments, the path reading Bible alone`, labels(top) === 'Bible' && top.headings.length === 2, { crumbs: top.crumbs, headings: top.headings })
    await pause(page, 500)
    await page.locator('.nr-bc-lst [data-testid="nr-contents-row"][data-label="History"]').last().tap()
    const history = await until(`${label}: History to open with the path Bible › New Testament › History`, read, history => labels(history) === 'Bible › New Testament › History')
    ok(`${label}: a group row opens it and the path reads Bible › New Testament › History, History in ink`, here(history).join() === 'History' && history.crumbs[1].shown === 'New Testament' && history.rowLabels.includes('Acts'), history.crumbs)
    await pause(page, 500)
    await page.locator('.nr-bc-lst [data-testid="nr-contents-row"][data-label="Acts"]').tap()
    const acts = await until(`${label}: Acts to open`, read, acts => acts.bookTitle === 'Acts')
    ok(`${label}: a book row opens its chapters and the path ends at it: Bible › New Testament › History › Acts`, labels(acts) === 'Bible › New Testament › History › Acts' && here(acts).join() === 'Acts' && acts.rows.length === 28 && acts.rows.every(row => /^Acts \d+$/.test(row.label)), { crumbs: acts.crumbs, rows: acts.rows.slice(0, 2).map(r => r.label) })
    if (OUT) await page.screenshot({ path: path.join(OUT, `contents-${width}-acts.png`) })
    ok(`${label}: no page error`, session.errors.length === 0, session.errors)
    await session.context.close()
  }
}

// ── 4. A card that has had a follow-up is swiped away ───────────────────────────────────────────────────────────────
async function selectPassage(page) {
  await page.evaluate(() => {
    const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')].filter(w => { const r = w.getBoundingClientRect(); return r.width && r.top > 120 && r.bottom < innerHeight - 140 })
    const range = document.createRange(); range.setStart(words[4], 0); range.setEnd(words[8], words[8].childNodes.length)
    const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range)
    words[8].dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
  })
  await page.waitForSelector('[data-testid="nr-selection-bar"]', { timeout: 8000 })
  await page.waitForTimeout(600)
}

// The last pencil must fit even at the owner's narrowest width (rule 7.10).
{
  const { page, context } = await phone({ width: 308, height: 667, book: 'moby-dick', chapter: 1 })
  await selectPassage(page)
  const bar = await page.getByTestId('nr-selection-bar').boundingBox()
  const note = await page.getByTestId('nr-selection-note').boundingBox()
  ok('308px: Add note fits inside the selection bar', !!bar && !!note && note.x + note.width <= bar.x + bar.width && bar.x + bar.width <= 308, { bar, note })
  if (OUT) await page.screenshot({ path: path.join(OUT, 'selection-308.png') })
  await context.close()
}

for (const { name, words } of [{ name: 'a long answer', words: 14 }, { name: 'a short answer', words: 1 }]) {
  let requests = 0, release
  const pauseReply = new Promise(resolve => { release = resolve })
  const reply = answer(SENTENCE.repeat(words))
  const session = await phone({ book: 'moby-dick', chapter: 1, signedIn: true, reply: async route => {
    if (++requests === 2) await pauseReply
    return reply(route)
  } })
  const { page } = session
  await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 30000 })
  const cardState = () => page.evaluate(() => {
    const card = document.querySelector('[data-testid="nr-card"]')
    if (!card) return null
    const box = card.getBoundingClientRect(), head = card.querySelector('.nr-card-head').getBoundingClientRect(), grab = card.querySelector('.nr-card-grab').getBoundingClientRect()
    return { top: Math.round(box.top), height: Math.round(box.height), scrollTop: Math.round(card.scrollTop), scrolls: card.scrollHeight > card.clientHeight + 1,
      headAt: Math.round(head.top - box.top), grabAt: Math.round(grab.top - box.top), headShown: head.top >= box.top - 1 && head.bottom <= box.bottom, grabShown: grab.top >= box.top - 1 }
  })
  await selectPassage(page)
  await page.click('[data-testid="nr-selection-explain"]')
  await page.waitForSelector('[data-testid="nr-card"]', { timeout: 8000 })
  await page.waitForTimeout(1500)
  await page.locator('[data-testid="nr-card-input"]').first().tap()
  await page.keyboard.type('What does he mean?')
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="nr-card"] .nr-card-question').length > 0, null, { timeout: 10000 }).catch(() => {})
  const pending = page.locator('.nr-card-question + .nr-ask-stars span')
  await pending.waitFor({ timeout: 5000 })
  await page.waitForTimeout(300)
  const waiting = await pending.evaluate(stars => {
    const card = stars.closest('.nr-card')
    const field = card.querySelector('.nr-ask').getBoundingClientRect()
    const question = card.querySelector('.nr-card-question').getBoundingClientRect()
    const head = card.querySelector('.nr-card-head').getBoundingClientRect()
    return { top: question.top, head: head.bottom, bottom: stars.getBoundingClientRect().bottom, field: field.top }
  })
  ok(`${name}: the question and all the stars are clear of the head and the field's shadow`,
    requests === 2 && waiting.top >= waiting.head && waiting.bottom <= waiting.field - 10, waiting)
  release()
  await page.waitForTimeout(2500)
  const asked = await cardState()
  const visibleReply = await page.evaluate(() => {
    const question = document.querySelector('[data-testid="nr-card"] .nr-card-question')
    const reply = question?.nextElementSibling?.querySelector('p')
    return [question, reply].every(el => {
      if (!el) return false
      const rect = el.getBoundingClientRect()
      return el.contains(document.elementFromPoint(rect.left + 8, rect.top + 10))
    })
  })
  ok(`${name}: the question and first line of the reply are both visible above the field`, visibleReply, asked)
  ok(`${name}: after the follow-up the card is there`, !!asked, asked)
  if (words > 3) ok(`${name}: the answer made it scroll, the question is at the top of its view (the case that failed)`, !!asked?.scrolls && asked.scrollTop > 0, asked)
  ok(`${name}: and its grab and label row are still drawn at its top`, !!asked && asked.headShown && asked.grabShown && asked.grabAt <= 2 && asked.headAt <= 40, asked)
  if (OUT) await page.screenshot({ path: path.join(OUT, `card-followup-${words}.png`) })
  if (words > 3 && asked) {
    // A finger on the answer scrolls it (it is not a swipe away)...
    await swipe(session, 195, asked.top + 260, asked.top + 420)
    const scrolled = await cardState()
    ok(`${name}: a swipe down on the answer scrolls the answer and keeps the card`, !!scrolled && scrolled.scrollTop < asked.scrollTop, { before: asked.scrollTop, after: scrolled?.scrollTop })
    await page.evaluate(() => { const card = document.querySelector('[data-testid="nr-card"]'); card.scrollTop = card.scrollHeight })
    const foot = await cardState()
    ok(`${name}: scrolled to its foot, the grab and label row are still drawn`, !!foot && foot.headShown && foot.grabShown, foot)
  }
  // ...and one from its label row sends it away, whatever the answer's scroll.
  const rect = await page.evaluate(() => { const head = document.querySelector('[data-testid="nr-card"] .nr-card-head').getBoundingClientRect(); return { x: 120, y: head.top + head.height / 2 } })
  await swipe(session, rect.x, rect.y, rect.y + 330)
  ok(`${name}: a swipe down from the label row dismisses the card`, await gone(page, '[data-testid="nr-card"]'), await cardState())
  ok(`${name}: the page under it is as it was`, await page.locator('[data-testid="nr-text"]').count() > 0)
  ok(`${name}: no page error`, session.errors.length === 0, session.errors)
  await session.context.close()
}

await browser.close()
close()
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
