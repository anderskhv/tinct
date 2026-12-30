#!/usr/bin/env node
/**
 * The phone's AI card holds its gestures, and the page behind holds still (Anders, 30 Dec 2026, iPhone Safari in the
 * browser, Hebrews 11, dark: "Sometimes when you scroll the ai card by accident the page behind changes", and on his
 * recording "it goes a bit erratic at the top or bottom"). In Safari on an iPhone the document can scroll (the paper
 * behind Safari's bars, realism/NrPaperBleed.tsx): a swipe the answer could not take, at its top or its foot, went on to
 * the document, Safari folded its bars away and back, the window changed height, and the page and the card jumped.
 *
 * On the phone (393×852, `paper=1`, as in Safari), a passage is selected and Explained (a long canned answer, so the
 * answer scrolls), and then:
 *   A. In the page itself, the cancellable touch moves an iPhone sends: one the answer cannot take (finger up with the
 *      answer at its foot, from the middle of the answer) is cancelled, so Safari scrolls nothing; one it can take (up
 *      from its top, down from its foot, either way in its middle) is not, so the answer scrolls. The dimmed layer
 *      pans nothing (touch-action). The answer's box has overscroll-behavior: contain.
 *   B. Swipes inside the answer, up and down, past its top and its foot, slant, a quick flick, sideways: the document's
 *      scroll never moves (every scroll event is recorded, as the reader's own rest at 120 px would hide a moved one a
 *      frame later), the page behind (its first word) and the saved place are unchanged, the card stays open; and in
 *      Chromium, whose fingers really scroll, the answer itself did scroll.
 *   C. The window's height changing as Safari's bars do (852 → 760 → 940 → 852): no page turn, the same place, the card
 *      still standing on the window's foot.
 *   D. The card dragged down by its grab closes, and the page does not turn (watched for 1.5 s), the place unchanged.
 *   E. A short answer that cannot scroll: a move up in it is cancelled; pulled down from the answer itself, the card
 *      closes, and neither the document nor the page moves.
 * Fingers: in Chromium, real touches through the DevTools protocol; in WebKit, the page's own touch and pointer events.
 *
 * What headless cannot prove: neither engine here scrolls a document under a finger the way iOS Safari does (Chromium
 * honours overscroll-behavior; WebKit's synthetic touches scroll nothing), and none has Safari's folding bars. So A
 * asserts the mechanism itself, the cancelled move, which is what stops iOS from scrolling the document.
 *
 * Built dist, every other host stubbed; headless. Run: npm run build && node scripts/check-new-reader-phone-sheet-holds-page.mjs
 */
import { chromium, webkit } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { handoffAt, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only (it answers the AI route itself).'); process.exit(2) }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(DIST).catch(error => { console.error(`check-new-reader-phone-sheet-holds-page: ${error.message}`); process.exit(2) })
const only = process.env.ENGINES ? process.env.ENGINES.split(',') : ['chromium', 'webkit']
const engines = [['chromium', chromium], ['webkit', webkit]].filter(([name]) => only.includes(name))
let failed = 0
const ok = (label, pass, detail) => { if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`) }

const ANSWER = Array.from({ length: 14 }, (_, i) => `Part ${i + 1}. The elders and the living creatures answer the voice from the throne with the old liturgical word, and the scene widens from the court of heaven to every servant of God, small and great alike.`).join('\n\n')
const SHORT = 'Faith here is the ground of what is hoped for.'
let answer = ANSWER
const sse = text => `data: ${JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text } })}\n\ndata: {"type":"message_stop"}\n\n`

/** In the page: the reader's page now, as its first word. */
const pageHead = () => {
  const wrap = document.querySelector('.lab-page-wrap[data-nr-surface]')
  const passage = wrap && [...wrap.children].find(child => child.classList.contains('lab-passage'))
  const word = passage && [...passage.querySelectorAll('[data-testid="lab-word"]')].find(w => w.getBoundingClientRect().height > 0)
  return word ? `${word.dataset.paragraphIndex}:${word.dataset.wordIndex}` : null
}
const pageWords = () => {
  const wrap = document.querySelector('.lab-page-wrap[data-nr-surface]')
  const passage = wrap && [...wrap.children].find(child => child.classList.contains('lab-passage'))
  return passage ? [...passage.querySelectorAll('[data-testid="lab-word"]')].map(word => {
    const box = word.getBoundingClientRect()
    return { x: box.left + box.width / 2, y: box.top + box.height / 2, h: box.height }
  }).filter(word => word.h > 0) : []
}
/** In the page: one step of a synthetic finger, as touch and pointer events at the element under it. */
const synthetic = ([type, x, y]) => {
  const target = type === 'down' ? document.elementFromPoint(x, y) : (window.__finger ?? document.elementFromPoint(x, y))
  if (type === 'down') window.__finger = target
  if (!target) return
  const pointer = { down: 'pointerdown', move: 'pointermove', up: 'pointerup' }[type]
  target.dispatchEvent(new PointerEvent(pointer, { pointerId: 9, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, composed: true, button: 0, buttons: type === 'up' ? 0 : 1, clientX: x, clientY: y }))
  const kind = { down: 'touchstart', move: 'touchmove', up: 'touchend' }[type]
  target.dispatchEvent(window.__touchEvent(kind, target, x, y, type === 'up'))
  if (type === 'up') window.__finger = null
}
/** In the page, before anything: a touch event as an iPhone sends it. Desktop WebKit has no Touch constructor, so there
 *  it is an Event of the same type that carries the same touches (what the reader's listeners read). */
const touchEventMaker = () => {
  window.__touchEvent = (kind, target, x, y, lifted, id = 9) => {
    const init = { bubbles: true, cancelable: kind !== 'touchend', composed: true }
    try {
      const touch = new Touch({ identifier: id, target, clientX: x, clientY: y, pageX: x, pageY: y, screenX: x, screenY: y })
      return new TouchEvent(kind, { ...init, touches: lifted ? [] : [touch], targetTouches: lifted ? [] : [touch], changedTouches: [touch] })
    } catch {
      const touch = { identifier: id, target, clientX: x, clientY: y, pageX: x, pageY: y, screenX: x, screenY: y }
      const event = new Event(kind, init)
      for (const [key, value] of Object.entries({ touches: lifted ? [] : [touch], targetTouches: lifted ? [] : [touch], changedTouches: [touch] })) Object.defineProperty(event, key, { value })
      return event
    }
  }
}
/** In the page: a cancellable touchstart and one touchmove `dy` px, as an iPhone sends them; was the move cancelled? */
const probe = ({ x, y, dy }) => {
  const target = document.elementFromPoint(x, y)
  if (!target) return { error: 'nothing under the finger' }
  const send = (kind, py) => { const event = window.__touchEvent(kind, target, x, py, kind === 'touchend', 11); target.dispatchEvent(event); return event.defaultPrevented }
  send('touchstart', y)
  const cancelled = send('touchmove', y + dy)
  send('touchend', y + dy)
  // The probe moved nothing itself: a cancelled downward pull may have started the sheet's own drag; put it back.
  const card = document.querySelector('[data-testid="nr-card"]')
  if (card) { card.style.transition = 'none'; card.style.transform = '' }
  return { cancelled, on: target.className?.toString?.().slice(0, 60) }
}
/** The reader's own finger, for the selection (as check-new-reader-cross-page-explain.mjs). */
const press = ([type, x, y]) => {
  const target = type === 'pointerdown' ? document.elementFromPoint(x, y) : (window.__captured ?? document.elementFromPoint(x, y))
  if (type === 'pointerdown') window.__captured = target?.closest('.lab-passage') ?? null
  target?.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y }))
}

async function open(browser, name) {
  const context = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, hasTouch: true, isMobile: name === 'chromium', serviceWorkers: 'block' })
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === origin && /^\/api\/(?:lab-chat|chat)$/.test(url.pathname)) {
      return route.request().method() === 'POST' ? route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: sse(answer) }) : route.fulfill({ status: 404, body: '' })
    }
    if (url.origin === origin) return route.continue()
    if (url.hostname.endsWith('.supabase.co')) return route.fulfill(url.pathname === '/auth/v1/user' ? { status: 401, json: {} } : { json: url.pathname.startsWith('/rest/v1/') ? [] : {} })
    return route.fulfill({ status: 404, body: '' })
  })
  await context.addInitScript(touchEventMaker)
  await context.addInitScript(handoff => {
    localStorage.setItem('tinct:selection-actions-used', '1')
    localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme: 'dark', darkMode: true }))
    if (!sessionStorage.getItem('qa:handoff-set')) { sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify(handoff)); sessionStorage.setItem('qa:handoff-set', '1') }
    HTMLMediaElement.prototype.play = async function () { this.muted = true }
  }, handoffAt('bible', 1186, 0, 0, 'bsb-en'))
  const page = await context.newPage()
  await page.goto(`${origin}/reader?layout=phone&sharedReader=1&newReader=1&paper=1`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForTimeout(2500)
  return { context, page }
}

const place = page => page.evaluate(() => {
  const out = {}
  for (let i = 0; i < localStorage.length; i++) { const key = localStorage.key(i); if (/position|place/i.test(key)) out[key] = localStorage.getItem(key) }
  return JSON.stringify(out)
})
const cardBox = page => page.evaluate(() => {
  const card = [...document.querySelectorAll('[data-testid="nr-card"]')].find(el => el.getBoundingClientRect().height > 0)
  if (!card) return null
  const answer = card.querySelector('.nr-card-answer, .lab-pcard-answer') ?? card
  const a = answer.getBoundingClientRect(), c = card.getBoundingClientRect()
  return { top: Math.max(a.top, c.top) + 30, bottom: Math.min(a.bottom, c.bottom, innerHeight) - 30, left: c.left + 40, right: c.right - 40, cardTop: c.top, cardBottom: c.bottom, innerHeight, scrollTop: card.scrollTop, scrollMax: card.scrollHeight - card.clientHeight, overscroll: getComputedStyle(card).overscrollBehaviorY }
})
const scrollCard = (page, to) => page.evaluate(to => {
  const card = [...document.querySelectorAll('[data-testid="nr-card"]')].find(el => el.getBoundingClientRect().height > 0)
  if (card) card.scrollTop = to === 'top' ? 0 : to === 'bottom' ? card.scrollHeight : (card.scrollHeight - card.clientHeight) / 2
}, to)
/** The document's scroll, every move of it recorded since the last read. */
const watchDocument = page => page.evaluate(() => {
  const rest = { y: window.scrollY, top: document.scrollingElement.scrollTop }
  window.__docMoves = []
  window.addEventListener('scroll', () => { if (Math.abs(window.scrollY - rest.y) > .5 || Math.abs(document.scrollingElement.scrollTop - rest.top) > .5) window.__docMoves.push(Math.round(window.scrollY)) }, { passive: true })
  return rest
})
const documentMoves = page => page.evaluate(() => { const moves = window.__docMoves.splice(0); return { moves, y: window.scrollY, top: document.scrollingElement.scrollTop } })

for (const [name, engine] of engines) {
  const browser = await engine.launch({ headless: true, args: name === 'chromium' ? ['--mute-audio'] : [] })
  const { context, page } = await open(browser, name)
  const cdp = name === 'chromium' ? await context.newCDPSession(page) : null
  const finger = async steps => {
    for (const step of steps) {
      if (typeof step === 'number') { await page.waitForTimeout(step); continue }
      if (cdp) {
        const [type, x, y] = step
        await cdp.send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[type], touchPoints: type === 'up' ? [] : [{ x, y, id: 1 }] })
      } else await page.evaluate(synthetic, step)
    }
  }
  const swipe = (x0, y0, x1, y1, n = 8, gap = 16) => {
    const steps = [['down', x0, y0], 30]
    for (let i = 1; i <= n; i++) steps.push(['move', x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n], gap)
    return [...steps, ['up', x1, y1], 60]
  }
  /** Select a few lines in the middle of the page and Explain them; the card answers with `text`. */
  const explain = async (text, last, [from, to] = [.3, .45]) => {
    answer = text
    const words = await page.evaluate(pageWords)
    const a = words[Math.floor(words.length * from)], b = words[Math.floor(words.length * to)]
    for (const step of [['pointerdown', a.x, a.y], 450, ['pointermove', a.x + 3, a.y + 1], 80, ['pointermove', b.x, b.y], 80, ['pointermove', b.x + 1, b.y], 120, ['pointerup', b.x + 1, b.y]]) {
      if (typeof step === 'number') await page.waitForTimeout(step); else await page.evaluate(press, step)
    }
    const bar = await page.getByTestId('nr-selection-bar').waitFor({ timeout: 5000 }).then(() => true, () => false)
    ok(`${name}: a selection opens the bar`, bar)
    if (!bar) return false
    await page.getByTestId('nr-selection-explain').click()
    const answered = await page.waitForFunction(last => [...document.querySelectorAll('[data-testid="nr-card"]')].some(el => el.textContent.includes(last)), last, { timeout: 15000 }).then(() => true, () => false)
    await page.waitForTimeout(1200)
    return answered
  }
  const answered = await explain(ANSWER, 'Part 14')
  if (!answered) { ok(`${name}: Explain answers`, false); await context.close(); await browser.close(); continue }
  const box0 = await cardBox(page)
  ok(`${name}: Explain answers in a card whose answer scrolls`, answered && !!box0 && box0.scrollMax > 40, box0)
  if (!box0) { await context.close(); await browser.close(); continue }
  const before = await page.evaluate(pageHead)
  const saved = await place(page)
  const rest = await watchDocument(page)
  ok(`${name}: the document rests as Safari's paper has it (scrolled by the paper above the window)`, rest.y >= 0, rest)
  const cx = (box0.left + box0.right) / 2, mid = (box0.top + box0.bottom) / 2

  // A. The moves an iPhone sends, and which of them are cancelled.
  ok(`${name}: A the answer's box keeps its scroll (overscroll-behavior: contain)`, box0.overscroll === 'contain', box0.overscroll)
  const PROBES = [
    ['finger up, answer at its foot: nothing in the card can take it, so it is cancelled', 'bottom', -24, true],
    ['finger up, answer at its foot, a tiny move', 'bottom', -3, true],
    ['finger up, answer at its top: the answer scrolls', 'top', -24, false],
    ['finger down, answer at its foot: the answer scrolls', 'bottom', 24, false],
    ['finger up, answer in its middle: the answer scrolls', 'middle', -24, false],
    ['finger down, answer in its middle: the answer scrolls', 'middle', 24, false],
  ]
  for (const [label, at, dy, cancelled] of PROBES) {
    await scrollCard(page, at)
    await page.waitForTimeout(80)
    const result = await page.evaluate(probe, { x: cx, y: mid, dy })
    ok(`${name}: A ${label}`, result.cancelled === cancelled, result)
  }
  const scrim = await page.evaluate(() => { const el = document.querySelector('[data-testid="nr-card-scrim"]'); return el ? getComputedStyle(el).touchAction : null })
  ok(`${name}: A the dimmed layer pans nothing (touch-action ${scrim})`, scrim === 'none' || scrim === 'pinch-zoom', scrim)
  await documentMoves(page)

  // B. Swipes inside the answer.
  const CASES = [
    ['up, answer at its top', 'top', [cx, box0.bottom - 10, cx, box0.top + 10], true],
    ['down, answer at its foot', 'bottom', [cx, box0.top + 10, cx, box0.bottom - 10], true],
    ['up, answer at its foot (past its foot)', 'bottom', [cx, box0.bottom - 10, cx, box0.top + 10], false],
    ['up and a little left, answer in its middle', 'middle', [cx + 40, box0.bottom - 10, cx - 30, box0.top + 10], true],
    ['down and a little right, answer in its middle', 'middle', [cx - 40, box0.top + 10, cx + 30, box0.bottom - 10], true],
    ['quick flick up, answer in its middle', 'middle', [cx, box0.top + 160, cx + 12, box0.top + 20], true, 3, 8],
    ['quick flick up, answer at its foot', 'bottom', [cx, box0.top + 160, cx + 12, box0.top + 20], false, 3, 8],
    ['left, across the answer', 'middle', [box0.right - 5, mid, box0.left + 5, mid + 8], false],
    ['right, across the answer', 'middle', [box0.left + 5, mid, box0.right - 5, mid - 8], false],
  ]
  for (const [label, at, [x0, y0, x1, y1], scrolls, n, gap] of CASES) {
    if (!(await cardBox(page))) { ok(`${name}: B the card is open for "${label}"`, false); break }
    await scrollCard(page, at)
    await page.waitForTimeout(150)
    const from = (await cardBox(page)).scrollTop
    await documentMoves(page)
    await finger(swipe(x0, y0, x1, y1, n, gap))
    await page.waitForTimeout(900)
    const doc = await documentMoves(page)
    const now = await page.evaluate(pageHead)
    const after = await cardBox(page)
    ok(`${name}: B a swipe ${label}: the document never scrolls`, doc.moves.length === 0 && Math.abs(doc.y - rest.y) < .5 && Math.abs(doc.top - rest.top) < .5, { rest, doc })
    ok(`${name}: B … the page behind stays where it was`, now === before, { before, now })
    ok(`${name}: B … and the card stays open`, !!after)
    if (cdp && scrolls && after) ok(`${name}: B … and the answer itself scrolled`, Math.abs(after.scrollTop - from) > 20, { from, to: after.scrollTop })
  }

  // C. The window's height changing as Safari's bars fold and unfold.
  for (const height of [760, 940, 852]) {
    await page.setViewportSize({ width: 393, height })
    await page.evaluate(() => window.visualViewport?.dispatchEvent(new Event('resize')))
    await page.waitForTimeout(800)
    const box = await cardBox(page)
    const now = await page.evaluate(pageHead)
    ok(`${name}: C window ${height} px tall: no page turn`, now === before, { before, now })
    ok(`${name}: C … the card still stands on the window's foot`, !!box && Math.abs(box.cardBottom - box.innerHeight) <= 1 && box.cardTop > 0, box)
  }
  ok(`${name}: C the saved place is unchanged`, (await place(page)) === saved)

  // D. Dragged down by its grab, the card goes; the page does not turn. (Moves of the document while C changed the
  // window are not counted: headless changes Safari's fixed large viewport with it, which an iPhone never does.)
  await scrollCard(page, 'top')
  await page.waitForTimeout(300)
  await documentMoves(page)
  const grab = await page.evaluate(() => { const g = document.querySelector('[data-testid="nr-card-grab"]'); const r = g?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null })
  ok(`${name}: D the card has its grab`, !!grab)
  if (grab) {
    await finger(swipe(grab.x, grab.y, grab.x + 4, grab.y + 320, 10, 16))
    await page.waitForTimeout(1500)
    const now = await page.evaluate(pageHead)
    ok(`${name}: D dragged down by its grab, the card closes`, !(await cardBox(page)))
    ok(`${name}: D … and the page behind does not turn`, now === before, { before, now })
    const doc = await documentMoves(page)
    ok(`${name}: D … nor does the document scroll`, doc.moves.length === 0, doc)
  }
  ok(`${name}: D the saved place is unchanged`, (await place(page)) === saved)

  // E. A short answer, which cannot scroll: nothing in the card can take a move up, so it is cancelled; pulled down
  // from the answer itself (not the grab) the card closes, and neither the document nor the page moves.
  // Another passage: the first one's answer is kept and would come back.
  const shortAnswered = await explain(SHORT, SHORT.slice(0, 24), [.6, .7])
  ok(`${name}: E Explain answers another passage with a short answer`, shortAnswered)
  if (shortAnswered) {
    const box = await cardBox(page)
    ok(`${name}: E the short answer does not scroll`, !!box && box.scrollMax <= 1, box)
    if (box) {
      const x = (box.left + box.right) / 2, y = Math.max(box.cardTop + 60, (box.top + box.bottom) / 2)
      const up = await page.evaluate(probe, { x, y, dy: -24 })
      ok(`${name}: E finger up on an answer that cannot scroll: cancelled`, up.cancelled === true, up)
      await documentMoves(page)
      await finger(swipe(x, y, x + 4, y + 300, 10, 16))
      await page.waitForTimeout(1500)
      ok(`${name}: E pulled down from the answer itself, the card closes`, !(await cardBox(page)))
      ok(`${name}: E … the page behind does not turn`, (await page.evaluate(pageHead)) === before)
      const doc = await documentMoves(page)
      ok(`${name}: E … nor does the document scroll`, doc.moves.length === 0, doc)
    }
  }
  ok(`${name}: the saved place is unchanged`, (await place(page)) === saved)
  await context.close()
  await browser.close()
}
close()
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
