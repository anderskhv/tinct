#!/usr/bin/env node
/**
 * Chat's web search in the new reader (1 Jan 2027; worker routes/chat.ts, companion/webSources.ts). With the AI routes
 * answered here (a canned stream, the Worker's own shape: a "tinct_status" event, then the answer and its closing
 * line), on the spread (1440 × 900) and the phone (390 × 844, touch), in Chromium, and in WebKit with `--webkit`:
 *
 * As the search-state mockup Anders approved (1 Jan 2027) draws them:
 *   WS1  while the search runs, Chat shows one quiet line "⁂ Searching the web…" in place of its stars
 *   WS2  the answer then ends in one "Sources · britannica.com · nytimes.com" line over a hairline, in the book's face,
 *        sentence case, each site a link to the page the search returned (new tab, noopener), and the line's markdown
 *        never shows
 *   WS3  a failed search ends in "The web search failed. Search again"; Search again asks the same question again
 *   WS4  an Ask card on a selected passage shows the same search line while it waits, and the same Sources line
 *
 * No AI call leaves the machine; every other host is stubbed; service workers blocked; headless and muted.
 *
 *   node scripts/check-new-reader-web-sources.mjs [--webkit] [--out <dir>]
 */
import { chromium, webkit } from '@playwright/test'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only (it answers the AI routes itself).'); process.exit(2) }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const outAt = process.argv.indexOf('--out')
const OUT = outAt > 0 ? path.resolve(process.argv[outAt + 1]) : null
if (OUT) fs.mkdirSync(OUT, { recursive: true })
const engine = process.argv.includes('--webkit') ? webkit : chromium
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await engine.launch({ headless: true, ...(engine === chromium ? { args: ['--mute-audio'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) } : {}) }))
const results = []
const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 600) : ''}`) }
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

const SEARCH_MS = 2500
const ANSWER = 'Keller read the sea here as the restlessness Augustine named: a heart that finds no rest until it rests in God. He used Ishmael as his example of a man who keeps going to sea to quiet it.'
const FOUND = '\n\nSources: [britannica.com](https://www.britannica.com/biography/Timothy-Keller "Timothy Keller | Britannica") · [nytimes.com](https://www.nytimes.com/2023/05/19/keller.html "Tim Keller, pastor")'
const FAILED = '\n\nSource search: failed'
const event = (name, data) => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`
const delta = text => event('content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } })
/** The Worker's stream for a searched answer: the status first, the answer after the search, its closing line last. */
const stream = tail => event('message_start', { type: 'message_start', message: {} })
  + event('tinct_status', { type: 'tinct_status', text: 'Searching the web\u2026' })

/**
 * The stand-in Worker: a real stream, so the status line is on screen while the "search" runs. Playwright's fulfil
 * sends a body whole, so the chat route is passed on (route.continue) to this server, which writes the status, waits,
 * then writes the answer and its closing line.
 */
const shared = { fail: false, asked: [] }
// WebKit treats the rerouted request as cross-origin, so the stand-in answers CORS too.
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' }
const stand = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, CORS); res.end(); return }
  let raw = ''
  req.on('data', chunk => { raw += chunk })
  req.on('end', async () => {
    let body = {}
    try { body = JSON.parse(raw || '{}') } catch { /* empty */ }
    const last = body.messages?.at(-1)?.content
    shared.asked.push(typeof last === 'string' ? last : JSON.stringify(last ?? ''))
    const fail = shared.fail
    res.writeHead(200, { ...CORS, 'content-type': 'text/event-stream', 'cache-control': 'no-store' })
    res.write(stream())
    await wait(SEARCH_MS)
    res.write(delta(fail ? 'The web search failed just now, so I cannot quote him exactly.' : ANSWER))
    res.write(delta(fail ? FAILED : FOUND))
    res.write(event('message_delta', { type: 'message_delta', delta: { stop_reason: 'end_turn' } }))
    res.end(event('message_stop', { type: 'message_stop' }))
  })
})
await new Promise(resolve => stand.listen(0, '127.0.0.1', resolve))
const STAND = `http://127.0.0.1:${stand.address().port}`

const LAYOUTS = [
  { name: 'spread', query: 'layout=desktop&view=two-page', phone: false },
  { name: 'phone', query: 'layout=phone', phone: true },
]

async function open(layout) {
  const context = await readerContext(browser, origin, { phone: layout.phone, init: { handoff: handoffAt('moby-dick', 1, 2) } })
  const state = shared
  state.fail = false
  await context.route('**/api/**', async route => {
    const request = route.request(), url = new URL(request.url())
    if (/^\/api\/(?:lab-chat|chat)$/.test(url.pathname) && request.method() === 'POST') return route.continue({ url: `${STAND}${url.pathname}` })
    if (url.pathname === '/api/edition-patches') return route.fulfill({ status: 200, json: [] })
    return route.fulfill({ status: 404, json: {} })
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => {
    // Every status line drawn while an answer waits (the chat's and a card's).
    window.__lines = new Set()
    const watch = () => {
      for (const line of document.querySelectorAll('[data-testid="nr-wait-line"]')) window.__lines.add(line.textContent.replace('⁂', '').trim() + (line.closest('[data-testid="nr-card"], [data-testid="nr-chat"]')?.querySelector('.nr-stars') ? ' +stars' : ''))
      requestAnimationFrame(watch)
    }
    requestAnimationFrame(watch)
  })
  await page.goto(`${origin}/reader?${layout.query}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForTimeout(1500)
  return { context, page, state, errors }
}

async function openChat(page, layout) {
  if (layout.phone) {
    await page.getByTestId('nr-header-t').tap()
    await page.waitForSelector('[data-testid="nr-menu-row"]')
    await page.locator('[data-row="chat"]').tap()
  } else {
    await page.keyboard.press('c')
  }
  await page.waitForSelector('[data-testid="nr-chat-input"]', { timeout: 15000 })
  await page.waitForTimeout(600)
}

async function askInChat(page, question) {
  await page.fill('[data-testid="nr-chat-input"]', question)
  await page.keyboard.press('Enter')
}

/** The Sources line as drawn: its text, font, links and whether any markdown shows. */
const sourcesLine = (page, scope) => page.evaluate(scope => {
  const lines = [...document.querySelectorAll(`${scope} [data-testid="nr-web-sources"]`)]
  const line = lines.at(-1)
  if (!line) return null
  const answer = line.closest('[data-testid="nr-chat-answer"], [data-testid="nr-card"]')
  return {
    count: lines.length,
    text: line.innerText.replace(/\s+/g, ' ').trim(),
    border: getComputedStyle(line).borderTopWidth,
    font: getComputedStyle(line).fontFamily,
    bookFont: answer ? getComputedStyle(answer.querySelector('p:not([data-testid="nr-web-sources"])') ?? answer).fontFamily : '',
    transform: getComputedStyle(line).textTransform,
    links: [...line.querySelectorAll('a')].map(a => ({ text: a.textContent, href: a.getAttribute('href'), target: a.target, rel: a.rel })),
    markdownShown: (answer?.textContent ?? '').includes(']('),
    search: line.dataset.search ?? null,
  }
}, scope)

for (const layout of LAYOUTS) {
  // WS1, WS2: Chat.
  {
    const { context, page, state, errors } = await open(layout)
    await openChat(page, layout)
    await askInChat(page, 'What has Tim Keller said about this passage?')
    const seen = await page.waitForFunction(() => window.__lines.has('Searching the web\u2026') || document.querySelector('[data-testid="nr-web-sources"]'), null, { timeout: 15000 }).then(() => true, () => false)
    ok(`WS1 ${layout.name}: "⁂ Searching the web…" shows while the search runs, with no stars`, seen && await page.evaluate(() => window.__lines.has('Searching the web\u2026')), await page.evaluate(() => [...window.__lines]))
    if (OUT) await page.screenshot({ path: path.join(OUT, `${engine.name()}-${layout.name}-chat-searching.png`) }).catch(() => {})
    await page.waitForSelector('[data-testid="nr-chat"] [data-testid="nr-web-sources"]', { timeout: 15000 }).catch(() => {})
    await page.waitForTimeout(800)
    const line = await sourcesLine(page, '[data-testid="nr-chat"]')
    ok(`WS2 ${layout.name}: one Sources line of linked site names under the answer`, line?.count === 1 && line.text.replace(/\s/g, '') === 'Sources·britannica.com·nytimes.com', line)
    ok(`WS2 ${layout.name}: over a hairline, in the book's face, sentence case`, !!line && /EB Garamond/.test(line.font) && line.border === '1px' && line.transform === 'none', line && { font: line.font, border: line.border })
    ok(`WS2 ${layout.name}: each site links to the page the search returned, in a new tab, noopener`, line?.links.length === 2
      && line.links[0].href === 'https://www.britannica.com/biography/Timothy-Keller' && line.links.every(link => link.target === '_blank' && /noopener/.test(link.rel)), line?.links)
    ok(`WS2 ${layout.name}: no markdown shows`, line && !line.markdownShown)
    if (OUT) await page.screenshot({ path: path.join(OUT, `${engine.name()}-${layout.name}-chat-sources.png`) })

    // WS3: a failed search, and Search again.
    state.fail = true
    await askInChat(page, 'Give me his exact words on it.')
    await page.waitForSelector('[data-testid="nr-web-sources"][data-search="failed"]', { timeout: 15000 }).catch(() => {})
    await page.waitForTimeout(600)
    const failed = await sourcesLine(page, '[data-testid="nr-chat"]')
    ok(`WS3 ${layout.name}: a failed search says so plainly, with Search again`, failed?.search === 'failed' && failed.text === 'The web search failed. Search again', failed)
    if (OUT) await page.screenshot({ path: path.join(OUT, `${engine.name()}-${layout.name}-chat-failed.png`) })
    const before = state.asked.length
    state.fail = false
    await page.locator('[data-testid="nr-web-search-again"]').last().click()
    await page.waitForFunction(n => document.querySelectorAll('[data-testid="nr-chat-question"]').length > n, before, { timeout: 15000 }).catch(() => {})
    await page.waitForTimeout(800)
    ok(`WS3 ${layout.name}: Search again asks the same question again`, state.asked.length === before + 1 && state.asked.at(-1).includes('Give me his exact words on it.'), state.asked.slice(-2).map(text => text.slice(-60)))
    ok(`WS1–3 ${layout.name}: no page errors`, errors.length === 0, errors)
    await context.close()
  }

  // WS4: an Ask card on a passage.
  {
    const { context, page, state, errors } = await open(layout)
    // The selection as the phone checks make it (check-new-reader-phone-keyboard.mjs select): a range and a pointerup.
    await page.evaluate(() => {
      const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')].filter(w => { const r = w.getBoundingClientRect(); return r.width && r.top > 160 && r.bottom < innerHeight - 160 && /^[A-Za-z]{4,}$/.test(w.textContent.trim()) })
      const from = words[6], to = words[8]
      const range = document.createRange(); range.setStart(from, 0); range.setEnd(to, to.childNodes.length)
      const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range)
      to.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
    })
    const carded = await page.waitForSelector('[data-testid="nr-selection-bar"]', { timeout: 10000 }).then(() => true, () => false)
    await page.waitForTimeout(500)
    if (carded) {
      await page.click('[data-testid="nr-selection-ask"]')
      await page.waitForSelector('[data-testid="nr-card-input"]', { timeout: 10000 })
        await page.fill('[data-testid="nr-card-input"]', 'What has Keller said about this?')
      await page.keyboard.press('Enter')
      const seen = await page.waitForFunction(() => window.__lines.has('Searching the web\u2026'), null, { timeout: 15000 }).then(() => true, () => false)
      ok(`WS4 ${layout.name}: the Ask card shows "⁂ Searching the web…" while it waits, with no stars`, seen, await page.evaluate(() => [...window.__lines]))
      await page.waitForSelector('[data-testid="nr-card"] [data-testid="nr-web-sources"]', { timeout: 15000 }).catch(() => {})
      await page.waitForTimeout(800)
      const line = await sourcesLine(page, '[data-testid="nr-card"]')
      ok(`WS4 ${layout.name}: the card's answer ends in the same Sources line`, line?.text.replace(/\s/g, '') === 'Sources·britannica.com·nytimes.com' && !line.markdownShown && /EB Garamond/.test(line.font), line)
      if (OUT) await page.screenshot({ path: path.join(OUT, `${engine.name()}-${layout.name}-card-sources.png`) })
    } else {
      ok(`WS4 ${layout.name}: a passage could be selected for an Ask card`, false)
    }
    ok(`WS4 ${layout.name}: no page errors`, errors.length === 0, errors)
    await context.close()
  }
}

await browser.close()
close()
stand.close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed}/${results.length} passed (${engine.name()})`)
process.exit(failed ? 1 : 0)
