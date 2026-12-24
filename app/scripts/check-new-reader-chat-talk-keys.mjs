#!/usr/bin/env node
/**
 * C opens Chat and T starts Talk, in the new reader on desktop and tablet, never on the phone (Anders, 16 Dec 2026).
 * On the state page (scripts/reader-states/serve.mjs) with every route canned: the microphone is the harness's stub
 * (counted here), the voice session and its socket are the harness's Talk stub, the AI routes answer nothing, and
 * service workers are blocked. No AI, Talk or microphone call leaves the page.
 *   K1  C opens Chat and, with focus off the chat field, closes it; T starts Talk (asks for the microphone, as the Talk
 *       button does) and ends it;
 *   K2  the t menu's Chat and Talk rows name their keys: title "Chat  C" / "Talk  T" and aria-keyshortcuts;
 *   K3  C and T typed in the chat field, a selection's Ask field and the note editor type the letter and start nothing;
 *   K4  nothing fires with text selected, with a panel open (the t menu), or with Ctrl, Cmd or Alt held;
 *   K5  with the opt-in command palette on (tinct:desktop-commands:v1), one C is one open and one T is one start: the
 *       palette handles the key, the reader's own handler backs off;
 *   K6  on the phone C and T do nothing.
 *
 *   node scripts/check-new-reader-chat-talk-keys.mjs [--base http://127.0.0.1:3210/reader]
 */
import { chromium } from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'

const args = process.argv.slice(2)
const at = args.indexOf('--base')
const BASE = at >= 0 ? args[at + 1] : 'http://127.0.0.1:3210/reader'
// Moby-Dick chapter 1, Talk answering "listening": F185 on the spread, F190 on the phone.
const STATES = { desktop: 'F185', phone: 'F190' }
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
const results = []
const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`) }

/** The state with no scripted steps: the fixture presses C or T and opens Chat or Talk by itself, and any key step also switches the palette on (below). */
async function open({ phone = false, palette = false } = {}) {
  const STATE = phone ? STATES.phone : STATES.desktop
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, serviceWorkers: 'block' })
  const page = await context.newPage()
  const errors = []
  const ai = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('request', request => { if (/\/api\/(lab-chat|chat|lab-explain|dictation)\b/.test(new URL(request.url()).pathname)) ai.push(request.url()) })
  await page.route(`**/reader?state=${STATE}`, async route => {
    const response = await route.fetch()
    const body = (await response.text()).replace(/window\.__tinctFixture = (\{.*?\})<\/script>/s, (_, json) => {
      const fixture = JSON.parse(json)
      // A step that presses a letter is what switches the palette on in the harness (harness.d/s1-core.js); Z is no command.
      if (palette) fixture.state.steps = [{ do: 'key', key: 'z' }]
      else delete fixture.state.steps
      delete fixture.state.open
      return `window.__tinctFixture = ${JSON.stringify(fixture).replace(/</g, '\\u003c')}</script>`
    })
    await route.fulfill({ response, body })
  })
  await page.goto(`${BASE}?state=${STATE}`)
  await page.waitForSelector('html[data-state-ready="true"]', { timeout: 60000 })
  await page.waitForTimeout(800)
  // Count the microphone requests (the harness's stub answers them).
  await page.evaluate(() => {
    window.__mic = 0
    const media = navigator.mediaDevices
    const real = media.getUserMedia.bind(media)
    Object.defineProperty(media, 'getUserMedia', { configurable: true, value: function () { window.__mic++; return real.apply(this, arguments) } })
  })
  return { context, page, errors, ai }
}
const count = (page, id) => page.locator(`[data-testid="${id}"]`).count()
const settle = page => page.waitForTimeout(1200)
const mics = page => page.evaluate(() => window.__mic)
const blurField = page => page.evaluate(() => { const el = document.activeElement; if (el && el !== document.body) el.blur() })

/** Words `from`..`to` of the book text on screen, dragged with the mouse: the selection bar opens. */
async function select(page, from = 4, to = 8) {
  const at = await page.evaluate(({ from, to }) => {
    const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')]
      .filter(word => { const r = word.getBoundingClientRect(); return r.width && r.top > 120 && r.bottom < innerHeight - 140 && r.left > 0 && r.right < innerWidth })
    const a = words[from], b = words[to]
    if (!a || !b) return null
    const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect()
    return { x0: ra.left + 2, y0: ra.top + ra.height / 2, x1: rb.right - 2, y1: rb.top + rb.height / 2 }
  }, { from, to })
  if (!at) return false
  await page.mouse.move(at.x0, at.y0); await page.mouse.down()
  await page.mouse.move((at.x0 + at.x1) / 2, at.y1, { steps: 4 }); await page.mouse.move(at.x1, at.y1, { steps: 4 }); await page.mouse.up()
  return page.waitForSelector('[data-testid="nr-selection-bar"]', { timeout: 8000 }).then(() => true, () => false)
}
const closeSelection = async page => {
  await page.keyboard.press('Escape'); await page.waitForTimeout(400)
  await page.keyboard.press('Escape'); await page.waitForTimeout(400)
  await page.evaluate(() => getSelection()?.removeAllRanges())
  await page.waitForTimeout(300)
}

// K1, K2
{
  const { context, page, errors, ai } = await open()
  ok('K1: nothing is open at first', await count(page, 'nr-chat') === 0 && await count(page, 'nr-talk-status') === 0)
  await page.keyboard.press('c'); await settle(page)
  ok('K1: C opens Chat', await count(page, 'nr-chat') === 1)
  ok('K1: Chat takes the typing focus, so C typed there is a letter (K3 below)', await page.evaluate(() => document.activeElement?.getAttribute('data-testid') === 'nr-chat-input'))
  await blurField(page)
  await page.keyboard.press('c'); await settle(page)
  ok('K1: C closes Chat', await count(page, 'nr-chat') === 0)
  const before = await mics(page)
  await page.keyboard.press('t'); await settle(page)
  ok('K1: T starts Talk', await count(page, 'nr-talk-status') === 1)
  ok('K1: T asks for the microphone, as the Talk button does', await mics(page) === before + 1, { before, after: await mics(page) })
  await page.keyboard.press('t'); await settle(page)
  ok('K1: T ends the call', await count(page, 'nr-talk-status') === 0)
  ok('K1: T again starts a new call', (await page.keyboard.press('t'), await settle(page), await count(page, 'nr-talk-status')) === 1)
  await page.keyboard.press('t'); await settle(page)
  ok('K1: and ends it', await count(page, 'nr-talk-status') === 0)
  ok('K1: no AI request', ai.length === 0, ai)

  await page.click('[data-testid="nr-header-t"]')
  await page.waitForSelector('[data-testid="nr-panel"][data-panel="t"]', { timeout: 30000 })
  const rows = await page.evaluate(() => ['chat', 'talk'].map(id => {
    const row = document.querySelector(`[data-testid="nr-menu-row"][data-row="${id}"]`)
    return { id, title: row?.getAttribute('title'), keys: row?.getAttribute('aria-keyshortcuts') }
  }))
  ok('K2: the t menu names the keys: "Chat  C" and "Talk  T", with aria-keyshortcuts', rows[0].title === 'Chat  C' && rows[0].keys === 'C' && rows[1].title === 'Talk  T' && rows[1].keys === 'T', rows)

  // K4 with the menu open: a panel is open, so the keys keep to themselves.
  await blurField(page)
  await page.keyboard.press('c'); await page.keyboard.press('t'); await settle(page)
  ok('K4: with the t menu open, C and T start nothing', await count(page, 'nr-chat') === 0 && await count(page, 'nr-talk-status') === 0)
  await page.keyboard.press('Escape'); await settle(page)
  await page.waitForSelector('[data-testid="nr-panel"][data-panel="t"]', { state: 'detached', timeout: 10000 }).catch(() => {})

  // K4 with Ctrl, Cmd or Alt held.
  await blurField(page)
  for (const modifier of ['Control', 'Meta', 'Alt']) {
    await page.keyboard.down(modifier); await page.keyboard.press('c'); await page.keyboard.press('t'); await page.keyboard.up(modifier)
  }
  await settle(page)
  ok('K4: with Ctrl, Cmd or Alt held, C and T start nothing', await count(page, 'nr-chat') === 0 && await count(page, 'nr-talk-status') === 0)

  // K4 with text selected (no bar: the selection is set without a pointer, as a screen reader or a script would).
  await page.evaluate(() => {
    const word = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')].find(w => { const r = w.getBoundingClientRect(); return r.width && r.top > 120 && r.bottom < innerHeight - 140 })
    const range = document.createRange(); range.selectNodeContents(word)
    const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range)
  })
  const selected = await page.evaluate(() => String(getSelection()))
  await blurField(page)
  await page.keyboard.press('c'); await page.keyboard.press('t'); await settle(page)
  ok('K4: with text selected, C and T start nothing', selected.length > 0 && await count(page, 'nr-chat') === 0 && await count(page, 'nr-talk-status') === 0, { selected })
  await page.evaluate(() => getSelection()?.removeAllRanges())
  ok('K4: no page error', errors.length === 0, errors)
  await context.close()
}

// K3: the letters are typed where the reader is typing.
{
  const { context, page, errors } = await open()
  await page.keyboard.press('c'); await settle(page)
  await page.locator('[data-testid="nr-chat-input"]').focus()
  await page.keyboard.type('ct')
  ok('K3: C and T typed in the chat field are letters', await page.locator('[data-testid="nr-chat-input"]').inputValue() === 'ct' && await count(page, 'nr-chat') === 1 && await count(page, 'nr-talk-status') === 0)
  await context.close()

  const asked = await open()
  ok('K3: a selection opens the bar', await select(asked.page))
  await asked.page.click('[data-testid="nr-selection-ask"]')
  await asked.page.waitForSelector('[data-testid="nr-card-input"]', { timeout: 8000 })
  await asked.page.locator('[data-testid="nr-card-input"]').first().focus()
  await asked.page.keyboard.type('ct')
  ok('K3: C and T typed in the Ask field are letters', await asked.page.locator('[data-testid="nr-card-input"]').first().inputValue() === 'ct' && await count(asked.page, 'nr-chat') === 0 && await count(asked.page, 'nr-talk-status') === 0)
  await asked.context.close()

  const noted = await open()
  ok('K3: a selection opens the bar for a note', await select(noted.page))
  await noted.page.click('[data-testid="nr-selection-note"]')
  await noted.page.waitForSelector('[data-testid="nr-card-input"][contenteditable="true"]', { timeout: 8000 })
  await noted.page.locator('[data-testid="nr-card-input"][contenteditable="true"]').first().focus()
  await noted.page.keyboard.type('ct')
  ok('K3: C and T typed in the note editor are letters', (await noted.page.locator('[data-testid="nr-card-input"][contenteditable="true"]').first().textContent()) === 'ct' && await count(noted.page, 'nr-chat') === 0 && await count(noted.page, 'nr-talk-status') === 0)
  ok('K3: no page error', errors.length === 0 && asked.errors.length === 0 && noted.errors.length === 0, [...errors, ...asked.errors, ...noted.errors])
  await noted.context.close()
}

// K5: the palette on, one key is one action.
{
  const { context, page, errors } = await open({ palette: true })
  ok('K5: the palette is on', await page.evaluate(() => localStorage.getItem('tinct:desktop-commands:v1')) === 'on')
  await blurField(page)
  await page.keyboard.press('c'); await settle(page)
  ok('K5: C opens Chat once (a second handler would have closed it again)', await count(page, 'nr-chat') === 1)
  await blurField(page)
  await page.keyboard.press('c'); await settle(page)
  ok('K5: C closes it once', await count(page, 'nr-chat') === 0)
  const before = await mics(page)
  await page.keyboard.press('t'); await settle(page)
  ok('K5: T starts Talk once, asking for the microphone once', await count(page, 'nr-talk-status') === 1 && await mics(page) === before + 1, { before, after: await mics(page) })
  await page.keyboard.press('t'); await settle(page)
  ok('K5: T ends it once', await count(page, 'nr-talk-status') === 0)
  ok('K5: no page error', errors.length === 0, errors)
  await context.close()
}

// K6: not on the phone.
{
  const { context, page, errors } = await open({ phone: true })
  await page.keyboard.press('c'); await page.keyboard.press('t'); await settle(page)
  ok('K6: on the phone C and T start nothing', await count(page, 'nr-chat') === 0 && await count(page, 'nr-talk-status') === 0 && await mics(page) === 0, { chat: await count(page, 'nr-chat'), talk: await count(page, 'nr-talk-status'), mic: await mics(page) })
  ok('K6: no page error', errors.length === 0, errors)
  await context.close()
}

await browser.close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed}/${results.length} checks passed`)
process.exit(failed ? 1 : 0)
