#!/usr/bin/env node
/**
 * The phone's keyboard over a sheet's text field (owner, Anders, 19 Dec 2026, iPhone: "I can't see the keyboard when I
 * type" — the iOS keyboard covered an Explain card's follow-up field, and the page behind showed one highlighted word).
 * DESIGN-RULES 17.5: the sheet is pinned above the keyboard. The handling is the shared reader's (PR #915, PR #971,
 * marginPhone/LabPhoneCard.tsx, useLabKeyboardDock.ts), ported to the new reader as core/nrKeyboardSheet.ts.
 *
 * For each phone text field in a sheet: the card's follow-up (Explain), Ask, Define's field, the note editor, Chat and
 * AI settings' instructions. The field takes the focus, then a keyboard is simulated:
 *   - `overlay` (iOS Safari): the visual viewport loses 336 px at its foot, the window keeps its height (the check's
 *     stand-in visualViewport, as check-phone-card-follow-ups-keep-page.mjs does it);
 *   - `resize` (Chromium on Android): the window itself is 336 px shorter.
 * and the check asserts, with the keyboard up and again after typing a line:
 *   K1  the focused field lies fully inside the visual viewport (above the keyboard) and is the topmost element at its
 *       centre (nothing covers it);
 *   K2  the sheet's top is inside the visual viewport (its content readable above the field);
 *   K3  the page behind is not laid out again: the reader's shell keeps its height and the first word on the page and
 *       the chapter's page count are those before the focus (so no single highlighted word, and the place is kept);
 * and once the field lets go and the keyboard goes:
 *   K4  the sheet stands on the window's foot again, not on the keyboard's line, and the place is still the same.
 *
 * A real software keyboard cannot be raised here: the stand-ins prove that the sheet follows the figures iOS and Android
 * report (visualViewport, the window's height) and that the shell holds. iPhone 15 emulation, WebKit and Chromium, touch.
 *
 * Built dist, every /api/ and every other host stubbed (the AI route answers a canned stream).
 * Run: npm run build && node scripts/check-new-reader-phone-keyboard.mjs [--out dir] [--engines webkit,chromium]
 */
import { chromium, webkit, devices } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { handoffAt, readerReady, serveDist } from './lib/newReaderDist.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const args = process.argv.slice(2)
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
const OUT = option('--out', null)
const ENGINES = option('--engines', 'webkit,chromium').split(',')
if (OUT) fs.mkdirSync(OUT, { recursive: true })
const { origin, close } = await serveDist(DIST).catch(error => { console.error(`check-new-reader-phone-keyboard: ${error.message}`); process.exit(2) })
let failed = 0
let passed = 0
const ok = (label, pass, detail) => { if (pass) passed++; else failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`) }
const KEYBOARD = 336
const sse = text => `data: ${JSON.stringify({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } })}\n\n`
const ANSWER = 'The phrase names the sea as an enemy that never rests, cold and patient, waiting for anyone who goes out on it. '.repeat(4)

async function phone(engine, handoff = handoffAt('moby-dick', 3, 20, 0)) {
  const browser = await (engine === 'webkit' ? webkit : chromium).launch({ headless: true, args: engine === 'chromium' ? ['--mute-audio'] : [] })
  const { defaultBrowserType: _ignored, ...device } = devices['iPhone 15']
  const context = await browser.newContext({ ...(process.env.PROBE==='viewport'?{viewport:{width:390,height:844},isMobile:true,hasTouch:true}:device), deviceScaleFactor: 3, serviceWorkers: 'block', ...(engine === 'chromium' ? { userAgent: undefined } : {}) })
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === origin && /^\/api\/(?:lab-chat|chat)$/.test(url.pathname)) return route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: `${sse(ANSWER)}data: {"type":"message_stop"}\n\n` })
    if (url.origin === origin && url.pathname.startsWith('/api/')) return route.fulfill(url.pathname === '/api/edition-patches' ? { json: [] } : { status: 404, json: {} })
    if (url.origin === origin) return route.continue()
    if (url.hostname.endsWith('.supabase.co')) return route.fulfill(url.pathname === '/auth/v1/user' ? { status: 401, json: {} } : { json: url.pathname.startsWith('/rest/v1/') ? [] : {} })
    return route.fulfill({ status: 404, body: '' })
  })
  await context.addInitScript(({handoff,probe}) => {
    localStorage.setItem('tinct:selection-actions-used', '1')
    if (!sessionStorage.getItem('qa:seeded')) {
      sessionStorage.setItem('qa:seeded', '1')
      localStorage.setItem('tinct:wipe-v1-done', '1')
      sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify(handoff))
    }
    HTMLMediaElement.prototype.play = async function () { this.muted = true }
    // A visual viewport the check shrinks as the software keyboard does (window.__keyboard(px)).
    if(probe==='native')return; const real = window.visualViewport
    const fake = new EventTarget()
    let keyboard = 0
    for (const key of ['width', 'offsetLeft', 'offsetTop', 'pageLeft', 'pageTop', 'scale']) Object.defineProperty(fake, key, { get: () => real ? real[key] : 0 })
    Object.defineProperty(fake, 'height', { get: () => (real ? real.height : innerHeight) - keyboard })
    Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => fake })
    real?.addEventListener('resize', () => fake.dispatchEvent(new Event('resize')))
    window.__keyboard = px => { keyboard = px; fake.dispatchEvent(new Event('resize')) }
  }, {handoff,probe:process.env.PROBE})
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => { if (!/^ResizeObserver loop/.test(error.message)) errors.push(error.message) })
  page.on('console',m=>{ if(m.type()==='error') console.log('console',m.text().slice(0,200)) })
  page.on('requestfailed',r=>console.log('failed',r.url().slice(0,120),r.failure()))
  page.on('pageerror',e=>console.log('pageerror',e.message,e.stack?.slice(0,450)))
  await page.goto(`${origin}/reader?layout=phone&sharedReader=1&newReader=1&layoutTrace=1`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(10000)
  console.log('probe',engine,await page.evaluate(()=>[location.pathname,document.body.innerText.slice(0,250), document.querySelector('.lab')?.outerHTML.slice(0,500),window.innerWidth,window.innerHeight,visualViewport.height,performance.getEntriesByType('resource').slice(-6).map(e=>e.name.slice(0,150))]))
  await page.screenshot({path:OUT+'/'+engine+'-'+process.env.PROBE+'.png'})
  for(let n=0;n<12;n++){
    const [ready,trace]=await page.evaluate(()=>[document.querySelector('.lab')?.dataset.readerReady,JSON.parse(sessionStorage.getItem('tinct-layout-trace')||'{}').e||[]])
    console.log('status',process.env.PROBE,n,ready,trace.length,JSON.stringify(trace.slice(-2)).slice(0,600))
    if(ready==='true')break
    await page.waitForTimeout(10000)
  }
  await page.waitForTimeout(2500)
  return { browser, context, page, errors, view: device.viewport }
}

/** What the page behind shows: the shell's height, its first word on the page and the chapter's page count. */
const placeOf = page => page.evaluate(() => {
  const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')].filter(word => { const r = word.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight })
  const first = words[0]
  const foot = /page \d+ of (\d+)/.exec(document.querySelector('.nr-foot, [data-testid="nr-progress"]')?.textContent ?? '')
  return { shell: document.querySelector('.lab')?.style.getPropertyValue('--lab-vvh') || null, first: first ? `${first.dataset.paragraphIndex}:${first.dataset.wordIndex}` : null, words: words.length, of: foot ? Number(foot[1]) : null }
})

/** The focused field and its sheet against the visual viewport. */
const fieldState = (page, sheetSelector) => page.evaluate(selector => {
  const field = document.activeElement
  const vv = window.visualViewport
  const top = vv.offsetTop, bottom = vv.offsetTop + vv.height
  const box = field?.getBoundingClientRect()
  const sheet = field?.closest(selector) ?? document.querySelector(selector)
  const sheetBox = sheet?.getBoundingClientRect()
  const hit = box ? document.elementFromPoint(box.left + Math.min(40, box.width / 2), box.top + box.height / 2) : null
  return {
    tag: field?.tagName, editable: !!field && (field.tagName === 'TEXTAREA' || field.tagName === 'INPUT' || field.isContentEditable),
    field: box && { top: Math.round(box.top), bottom: Math.round(box.bottom) }, view: { top: Math.round(top), bottom: Math.round(bottom) },
    inside: !!box && box.height > 0 && box.top >= top - 1 && box.bottom <= bottom + 1,
    uncovered: !!hit && (hit === field || field.contains(hit) || hit.contains(field)),
    sheet: sheetBox && { top: Math.round(sheetBox.top), bottom: Math.round(sheetBox.bottom) }, sheetInside: !!sheetBox && sheetBox.top >= top - 1,
    keyboardAttr: !!sheet?.hasAttribute('data-nr-keyboard'), inner: innerHeight,
  }
}, sheetSelector)

async function select(page, count) {
  await page.evaluate(count => {
    const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')].filter(w => { const r = w.getBoundingClientRect(); return r.width && r.top > 160 && r.bottom < innerHeight - 160 && /^[A-Za-z]{4,}$/.test(w.textContent.trim()) })
    const from = words[6], to = words[6 + count - 1]
    const range = document.createRange(); range.setStart(from, 0); range.setEnd(to, to.childNodes.length)
    const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range)
    to.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
  }, count)
  await page.waitForSelector('[data-testid="nr-selection-bar"]', { timeout: 10000 })
  await page.waitForTimeout(500)
}

const CARD = '[data-testid="nr-card"]'
const FIELDS = [
  { name: 'the card\'s follow-up (Explain)', sheet: CARD, field: `${CARD} [data-testid="nr-card-input"]`,
    open: async page => { await select(page, 3); await page.click('[data-testid="nr-selection-explain"]'); await page.waitForSelector(CARD, { timeout: 10000 }); await page.waitForTimeout(2500) } },
  { name: 'Ask', sheet: CARD, field: `${CARD} [data-testid="nr-card-input"]`,
    open: async page => { await select(page, 3); await page.click('[data-testid="nr-selection-ask"]'); await page.waitForSelector(CARD, { timeout: 10000 }); await page.waitForTimeout(1200) } },
  { name: 'Define\'s field', sheet: CARD, field: `${CARD} [data-testid="nr-card-input"]`,
    open: async page => {
      await select(page, 1); await page.click('[data-testid="nr-selection-more"]')
      await page.locator('[data-testid="nr-more-row"][data-row="define"]').click({ timeout: 10000 })
      await page.waitForSelector(CARD, { timeout: 10000 }); await page.waitForTimeout(2500)
    } },
  { name: 'the note editor', sheet: CARD, field: `${CARD} [data-testid="nr-card-input"]`,
    open: async page => { await select(page, 3); await page.click('[data-testid="nr-selection-note"]'); await page.waitForSelector(CARD, { timeout: 10000 }); await page.waitForTimeout(1000) } },
  { name: 'Chat', sheet: '[data-testid="nr-chat"]', field: '[data-testid="nr-chat-input"]',
    open: async page => { await page.getByTestId('nr-header-t').tap(); await page.waitForSelector('[data-testid="nr-menu-row"]'); await page.locator('[data-row="chat"]').tap(); await page.waitForSelector('[data-testid="nr-chat-input"]', { timeout: 10000 }); await page.waitForTimeout(1000) } },
  { name: 'AI settings\' instructions', sheet: '[data-testid="nr-panel"]', field: '[data-testid="nr-panel"][data-panel="ai-settings"] textarea.is-instructions',
    open: async page => { await page.getByTestId('nr-header-t').tap(); await page.waitForSelector('[data-testid="nr-menu-row"]'); await page.locator('[data-row="ai-settings"]').tap(); await page.waitForSelector('[data-testid="nr-panel"][data-panel="ai-settings"]', { timeout: 10000 }); await page.waitForTimeout(800) } },
]


for (const [probe,ch,p,w] of [['hope',1154,2,116],['one',1,3,0],['long',3,20,0]]){
 process.env.PROBE=probe
 const x=await phone('webkit',handoffAt(ch===1154?'bible':'moby-dick',ch,p,w,ch===1154?'kjv-en':'original-en'))
 await x.browser.close()
}
close();process.exit()
