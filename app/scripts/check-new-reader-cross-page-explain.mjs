#!/usr/bin/env node
/**
 * A selection carried across a page turn on the phone stays where the finger let go, whole, and Explain takes all of
 * it (owner, 30 Dec 2026, iPhone Safari, The Bible, Revelation 19, page 1 → 2: "When you do an explain across page the
 * pop up takes you back to the previous page"). Long-press a word on page 1's last line, drag into the page's foot and
 * hold until the page turns, run the selection on to the end of page 2's first line, rest there a moment and lift (the
 * head of a phone page lay in the selection's turn-back zone: resting on it turned the page back, and the selection was
 * cut to page 1's part):
 *   - the reader stays on page 2 after the lift, while the selection bar is up and after Explain opens its card;
 *   - the bar's selection is the whole range, from page 1's word to page 2's;
 *   - Explain asks about the whole range (the request's selection runs from page 1's word to page 2's).
 * And the deliberate way back still works: a selection begun on page 2, drawn up above its first line and held there,
 * turns back to page 1.
 * Touch is sent as the page's own pointer events (pointerType "touch"), as check-new-reader-cross-page-highlight.mjs
 * does. Built dist, the AI route answered with a canned stream, every other host stubbed; headless; 393×852 phone.
 * Engines: chromium and webkit. Run: npm run build && node scripts/check-new-reader-cross-page-explain.mjs
 */
import { chromium, webkit } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { handoffAt, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only (it answers the AI route itself).'); process.exit(2) }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(DIST).catch(error => { console.error(`check-new-reader-cross-page-explain: ${error.message}`); process.exit(2) })
const only = process.env.ENGINES ? process.env.ENGINES.split(',') : ['chromium', 'webkit']
const engines = [['chromium', chromium], ['webkit', webkit]].filter(([name]) => only.includes(name))
let failed = 0
const ok = (label, pass, detail) => { if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`) }

const REVELATION_19 = 1186
const ANSWER = 'The heavenly court answers the call to praise.'
const sse = text => `data: ${JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text } })}\n\ndata: {"type":"message_stop"}\n\n`

/** In the page: the words on the page now, with their places and centres. */
const pageWords = () => {
  const wrap = document.querySelector('.lab-page-wrap[data-nr-surface]')
  const passage = wrap && [...wrap.children].find(child => child.classList.contains('lab-passage'))
  return passage ? [...passage.querySelectorAll('[data-testid="lab-word"]')].map(word => {
    const box = word.getBoundingClientRect()
    return { p: Number(word.dataset.paragraphIndex), w: Number(word.dataset.wordIndex), text: word.textContent, x: box.left + box.width / 2, y: box.top + box.height / 2, h: box.height }
  }).filter(word => word.h > 0) : []
}
/** In the page: a pointer event of the reader's finger at (x, y), sent where the finger is (as pointer capture does). */
const touch = ([type, x, y]) => {
  const target = type === 'pointerdown' ? document.elementFromPoint(x, y) : (window.__captured ?? document.elementFromPoint(x, y))
  if (type === 'pointerdown') window.__captured = target?.closest('.lab-passage') ?? null
  target?.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y }))
}
const words = page => page.evaluate(pageWords)
const plain = word => /^[a-z]{3,}[,;.!]?$/i.test(word.text)
const head = list => list[0] ? `${list[0].p}:${list[0].w}` : null
const order = word => word.p * 1e4 + word.w

async function open(browser) {
  const context = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, hasTouch: true, isMobile: browser.browserType().name() === 'chromium', serviceWorkers: 'block' })
  const asked = []
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === origin && /^\/api\/(?:lab-chat|chat)$/.test(url.pathname)) {
      if (route.request().method() !== 'POST') return route.fulfill({ status: 404, body: '' })
      asked.push(route.request().postData() || '')
      return route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: sse(ANSWER) })
    }
    if (url.origin === origin) return route.continue()
    if (url.hostname.endsWith('.supabase.co')) return route.fulfill(url.pathname === '/auth/v1/user' ? { status: 401, json: {} } : { json: url.pathname.startsWith('/rest/v1/') ? [] : {} })
    return route.fulfill({ status: 404, body: '' })
  })
  await context.addInitScript(handoff => {
    localStorage.setItem('tinct:selection-actions-used', '1')
    localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme: 'dark', darkMode: true }))
    if (!sessionStorage.getItem('qa:handoff-set')) { sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify(handoff)); sessionStorage.setItem('qa:handoff-set', '1') }
    HTMLMediaElement.prototype.play = async function () { this.muted = true }
  }, handoffAt('bible', REVELATION_19, 0, 0, 'bsb-en'))
  const page = await context.newPage()
  await page.goto(`${origin}/reader?layout=phone&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForTimeout(2500)
  return { context, page, asked }
}
const send = async (page, steps) => { for (const step of steps) { if (typeof step === 'number') await page.waitForTimeout(step); else await page.evaluate(touch, step) } }

for (const [name, engine] of engines) {
  const browser = await engine.launch({ headless: true, args: name === 'chromium' ? ['--mute-audio'] : [] })
  const { context, page, asked } = await open(browser)
  const first = await words(page)
  const bottom = Math.max(...first.map(word => word.y))
  // The page's last line, as the owner pressed it.
  const start = first.filter(word => plain(word) && Math.abs(word.y - bottom) < 4)[0] ?? first.filter(plain).at(-1)
  const foot = await page.evaluate(() => { const wrap = document.querySelector('.lab-page-wrap[data-nr-surface]'); const passage = [...wrap.children].find(c => c.classList.contains('lab-passage')); return passage.getBoundingClientRect().bottom })
  await send(page, [['pointerdown', start.x, start.y], 450, ['pointermove', start.x + 3, start.y + 2], 80, ['pointermove', 190, foot - 12], 60, ['pointermove', 192, foot - 11], 900, ['pointermove', 193, foot - 10], 700])
  const second = await words(page)
  const turned = !!second[0] && head(second) !== head(first)
  ok(`${name}: holding the selection at page 1's foot turns to page 2`, turned, { before: head(first), after: head(second) })
  // A word on page 2's first line, where the finger rests a moment before it lets go, as a finger does.
  const end = second.filter(word => plain(word) && Math.abs(word.y - second[0].y) < 4).at(-1)
  if (!turned || !end) { ok(`${name}: a word on page 2 to end on`, false); await context.close(); await browser.close(); continue }
  await send(page, [['pointermove', 200, end.y + 120], 120, ['pointermove', end.x, end.y + 40], 120, ['pointermove', end.x, end.y], 120, ['pointermove', end.x + 1, end.y], 900, ['pointerup', end.x + 1, end.y]])
  const bar = await page.getByTestId('nr-selection-bar').waitFor({ timeout: 5000 }).then(() => true, () => false)
  await page.waitForTimeout(1200)
  const lifted = await words(page)
  ok(`${name}: after the lift the reader stays on page 2`, head(lifted) === head(second), { page2: head(second), now: head(lifted), page1: head(first) })
  ok(`${name}: the selection bar is up`, bar)
  const painted = await page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-text"] .lab-hearing-word.is-selecting')].map(word => `${word.dataset.paragraphIndex}:${word.dataset.wordIndex}`))
  const onPage2 = painted.filter(place => second.some(word => `${word.p}:${word.w}` === place))
  ok(`${name}: page 2's part of the selection is painted`, onPage2.length > 0 && painted.includes(`${end.p}:${end.w}`), { painted: painted.slice(0, 6), end: `${end.p}:${end.w}` })
  if (bar) {
    await page.getByTestId('nr-selection-explain').click()
    await page.waitForTimeout(2000)
    const explained = await words(page)
    ok(`${name}: with Explain's card open the reader is still on page 2`, head(explained) === head(second), { page2: head(second), now: head(explained) })
    let selection = ''
    try { selection = JSON.parse(asked.at(-1) || '{}')?.companion?.selection ?? '' } catch { /* not JSON */ }
    const bare = word => word.text.replace(/[,;.!:”“’]+$/, '')
    ok(`${name}: Explain asks about the whole selection, "${start.text}" on page 1 to "${end.text}" on page 2`,
      asked.length > 0 && selection.includes(bare(start)) && selection.trimEnd().replace(/[,;.!:”“’]+$/, '').endsWith(bare(end)), { asked: asked.length, selection, start: start.text, end: end.text })
  }
  await context.close()
  // The way back: a selection drawn above the page's first line and held there turns back a page.
  {
    const { context, page } = await open(browser)
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(1800)
    const here = await words(page)
    const from = here.filter(plain).find(word => word.y > here[0].y + 150)
    const top = Math.min(...here.map(word => word.y - word.h / 2))
    await send(page, [['pointerdown', from.x, from.y], 450, ['pointermove', from.x + 3, from.y - 2], 80, ['pointermove', 190, here[0].y + 40], 80, ['pointermove', 190, top - 8], 60, ['pointermove', 191, top - 9], 900, ['pointermove', 192, top - 10], 700])
    const back = await words(page)
    ok(`${name}: a selection held above page 2's first line turns back to page 1`, !!back[0] && head(back) !== head(here) && order(back[0]) < order(here[0]), { page2: head(here), now: head(back) })
    await context.close()
  }
  await browser.close()
}
close()
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
