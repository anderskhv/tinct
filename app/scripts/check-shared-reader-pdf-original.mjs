import './lib/oldReader.cjs'
// Routed private PDF Original reader against a local built app. Every API and
// media response is synthetic; unexpected hosts and endpoints fail closed.
// PDF_ORIGINAL_DIST=dist node scripts/check-shared-reader-pdf-original.mjs
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import fs from 'node:fs/promises'
import path from 'node:path'
import { chromium, webkit } from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'
import { makePdf } from '../../addbooks/web/test/make-pdf.mjs'
import { assertBareDesktopHeader, assertNaturalCardBody, assertNoRepeatedQuote, assertRailScrollsWithSource, sourceRailGeometry, settlePaint, enforceReaderBundle, openFoldedCardInPlace } from './lib/readerParityAssertions.mjs'

const dist = path.resolve(process.env.PDF_ORIGINAL_DIST || 'dist')
const originalBytes = makePdf({ pages: [
  { lines: [{ x: 72, y: 740, size: 24, text: 'Chapter One' },{ x: 72, y: 700, size: 20, text: 'First original page with selectable source words.' }] },
  { lines: [{ x: 72, y: 700, size: 20, text: 'Second original page has its own spoken words.' }] },
  { images: [{ x: 55, y: 120, w: 300, h: 500 }] },
  { images: [{ x: 55, y: 120, w: 300, h: 500 }] },
], outline: [{ title: 'Chapter One', page: 1 }, { title: 'Scans', page: 3 }] })
// Imported source only: no embedded outline and no persisted scan metadata.
const freshDiscoveryBytes=makePdf({pages:Array.from({length:6},(_,index)=>{const n=index+1;return {lines:[
  ...(n===1?[{x:72,y:755,size:24,text:'An argument about knowledge'},...Array.from({length:3},(_,line)=>({x:72,y:700-line*24,size:12,text:'This opening paragraph introduces the argument and establishes its printed source context.'}))]:[]),
  ...(n===1||n===4?[{x:72,y:n===1?580:735,size:20,text:n===1?'1 Introduction':'2 Consequences'}]:[]),
  ...Array.from({length:n===1?20:28},(_,line)=>({x:72,y:(n===1?530:n===4?680:735)-line*20,size:12,text:`Source paragraph ${line+1} preserves the complete printed argument and its original supporting evidence for careful reading.`})),
]}})})
const denseBytes = makePdf({ pages: [
  { lines: Array.from({ length: 80 }, (_, index) => ({ x: 72, y: 750 - index * 9, size: 8,
    text: `Dense original page line ${index + 1}. ${'source '.repeat(9)}` })) },
  { lines: [{ x: 72, y: 700, size: 20, text: 'End of dense original chapter.' }] },
  { images: [{ x: 55, y: 120, w: 300, h: 500 }] },
  { images: [{ x: 55, y: 120, w: 300, h: 500 }] },
], outline: [{ title: 'Chapter One', page: 1 }, { title: 'Scans', page: 3 }] })
// Forty pages preserve real outline units, including a second unit with eligible Catch me up.
const parityBytes = makePdf({ pages: Array.from({ length: 40 }, (_, index) => ({ lines: [
  { x: 72, y: 735, size: 20, text: index === 0 ? '1 Introduction' : index === 20 ? '2 Consequences' : `Source page ${index + 1}` },
  ...Array.from({ length: index === 0 ? 16 : 22 }, (_, line) => ({ x: 72, y: 680 - line * 24, size: 13,
    text: `Passage ${line + 1} on page ${index + 1} preserves the original printed source words.` })),
  ...(index === 0 ? [{ x: 190, y: 125, size: 12, text: 'Figure 1. Fixture diagram' }] : []),
], ...(index === 0 ? { draw: 'q 0 G 1.5 w 190 150 180 110 re S 205 170 m 355 170 l 280 245 l h S 205 170 m 355 225 l S Q' } : {}) })), outline: [{ title: '1 Introduction', page: 1 }, { title: '2 Consequences', page: 21 }] })
const conversionBytes = makePdf({ pages: Array.from({length:3},(_,index)=>({lines:[
  {x:72,y:735,size:20,text:`Chapter ${index+1}: The conversion journey`},
  ...Array.from({length:22},(_,line)=>({x:72,y:690-line*24,size:12,text:`Page ${index+1}, passage ${line+1}: The reader follows these original words through a careful study of ideas and evidence.`})),
]})),outline:[{title:'The conversion journey',page:1}]})
const conversionScanBytes = makePdf({pages:[{images:[{x:55,y:120,w:300,h:500}]},{images:[{x:55,y:120,w:300,h:500}]}]})
const fileId = 'd'.repeat(32), owner = 'pdf-original-fixture-owner'
const bundle = (await fs.readdir(path.join(dist, 'assets'))).find(name => /^supabase-.*\.js$/.test(name))
const ref = bundle && /https:\/\/([a-z0-9]+)\.supabase\.co/.exec(await fs.readFile(path.join(dist, 'assets', bundle), 'utf8'))?.[1]
assert(ref, 'built reader must include a synthetic Supabase project reference')
const authKey = `sb-${ref}-auth-token`
const mime = file => ({ '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.wasm': 'application/wasm' }[path.extname(file)] || 'application/octet-stream')
const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1')
  if (url.pathname === '/qa-seed') { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end('<!doctype html><title>PDF owner fixture</title>'); return }
  const file = path.resolve(dist, '.' + (url.pathname === '/reader' ? '/app.html' : url.pathname))
  if (!file.startsWith(dist + path.sep)) { res.writeHead(403); res.end(); return }
  try { const body = await fs.readFile(file); res.writeHead(200, { 'Content-Type': mime(file) }); res.end(body) }
  catch { res.writeHead(404); res.end() }
})
server.on('connect', (_req, socket) => socket.end('HTTP/1.1 403 Forbidden\r\n\r\n'))
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const origin = process.env.TINCT_ORIGIN || `http://127.0.0.1:${server.address().port}`
const expectedBundle = process.env.TINCT_EXPECTED_BUNDLE || ''

// A viewport/font resize replaces pdf.js spans. Resolve and select the current
// connected span in one browser turn, only after fit-width rendering has settled.
async function selectPdfSource(page, text) {
  await page.waitForFunction(text => {
    const sheet = document.querySelector('.pdf-original__page[data-page="1"][data-ready="true"]')
    const column = document.querySelector('.pdf-original__pages'), layer = sheet?.querySelector('.pdf-original__text')
    const span = layer && [...layer.querySelectorAll('span')].find(node => node.textContent === text)
    const parent = span?.parentElement, box = sheet?.getBoundingClientRect(), ink = span?.getBoundingClientRect()
    const expected = column && Math.max(1, Math.min(1500, Math.floor(column.clientWidth - 32)))
    const ready = span?.isConnected && parent === layer && document.fonts.status === 'loaded' && box?.width > 0 && ink?.width > 0
      && Math.abs(box.width - expected) <= 1 && Math.abs(layer.getBoundingClientRect().width - box.width) <= 1
    const key = `${column?.clientWidth}:${box?.width}:${ink?.left}:${ink?.top}`
    const prior = window.__pdfSelectionReadiness
    window.__pdfSelectionReadiness = { span, key, ready: !!ready }
    if (!ready || prior?.span !== span || prior?.key !== key || !prior.ready) return false
    const range = document.createRange(), selection = window.getSelection()
    range.selectNodeContents(span); selection.removeAllRanges(); selection.addRange(range)
    // A synchronous selection handler may have invalidated the render too.
    if (!span.isConnected || span.parentElement !== parent) return false
    parent.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
    return true
  }, text, { polling: 'raf', timeout: 45000 })
}

// Saving intentionally replaces the draft rail row. Wait for the real answer,
// image decode and persisted identity before measuring or scrolling its body.
async function settledFigureCard(page, answer, id = null) {
  const result = await page.waitForFunction(({ answer, id }) => {
    const entries = [...document.querySelectorAll('[data-testid="source-margin-item"][data-open="true"]')]
    const entry = entries.find(node => id ? node.dataset.cardId === id : node.dataset.cardId?.startsWith('card:') && node.textContent.includes(answer))
    const body = entry?.querySelector('[data-testid="lab-phone-card-body"]')
    if (!body?.isConnected || !body.textContent.includes(answer)) return false
    return entry.dataset.cardId
  }, { answer, id }, { polling: 'raf', timeout: 45000 })
  const savedId = await result.jsonValue()
  await result.dispose()
  await page.waitForFunction(id => {
    const entry = [...document.querySelectorAll('[data-testid="source-margin-item"]')].find(node => node.dataset.cardId === id)
    const body = entry?.querySelector('[data-testid="lab-phone-card-body"]')
    if (!body?.isConnected || entry.dataset.open !== 'true') return false
    body.scrollIntoView({ block: 'nearest' })
    const box = body.getBoundingClientRect(), prior = window.__pdfFigureReadiness
    const key = `${id}:${box.x}:${box.y}:${box.width}:${box.height}`
    window.__pdfFigureReadiness = { body, key }
    return box.width > 0 && box.height > 0 && prior?.body === body && prior?.key === key
  }, savedId, { polling: 'raf', timeout: 45000 })
  return page.locator(`[data-testid="source-margin-item"][data-card-id="${savedId}"]`)
}

async function sourceParity(page, calls, output) {
  await fs.mkdir(output, { recursive: true })
  await page.setViewportSize({ width: Number(process.env.TINCT_CAPTURE_WIDTH || 1440), height: 900 })
  const host = page.locator('.pdf-original__scroll')
  const heading = page.locator('.pdf-original__text [data-pdf-heading]').filter({ hasText: '1 Introduction' }).first()
  await heading.waitFor({ timeout: 45000 })
  await assertBareDesktopHeader(page)
  const key = await heading.getAttribute('data-pdf-heading')
  assert(key)
  // A chapter's actions live in the margin beside its heading, always shown (Anders, 3 Nov 2026): no hover, the heading stays clear.
  const pills = page.locator(`[data-testid="pdf-heading-actions"][data-unit-key="${key}"]`)
  await pills.waitFor()
  // The library's pills, then Note; Summary is the section's own summary, the first section's too (Anders, 11 Nov 2026).
  for (const label of ['Primer', 'Summary', 'Quiz me', 'Note']) await pills.getByRole('button', { name: label, exact: true }).waitFor()
  assert.deepEqual(await pills.getByRole('button').allTextContents(), ['Primer', 'Summary', 'Quiz me', 'Note'], 'a section has Primer, Summary, Quiz me and Note, and no separate Recap')
  // The first heading's actions sit in its "Before you start" card (reading angle, the whole document, then the section).
  const startCard = page.locator('[data-testid="source-margin-item"]').filter({ has: pills })
  assert.equal(await startCard.locator('.source-margin-label').innerText(), 'Before you start', 'the first heading carries the Before you start card')
  await startCard.getByTestId('pdf-reading-angle').waitFor()
  await startCard.getByTestId('pdf-whole-summary').waitFor()
  const headingBox = await heading.boundingBox(), pillBox = await startCard.boundingBox()
  const pageRight = await host.locator('.pdf-original__page').evaluateAll(nodes => Math.max(...nodes.map(node => node.getBoundingClientRect().right)))
  assert(headingBox && pillBox && pillBox.x >= pageRight + 10 && Math.abs(pillBox.y - headingBox.y) < 70,
    `PDF chapter actions sit in the margin level with their heading: ${JSON.stringify({ headingBox, pillBox, pageRight })}`)
  assert.equal(await page.locator('.pdf-original__heading-actions').count(), 0, 'no action box is drawn over the page')
  await page.mouse.move(3, 3)
  assert(await pills.isVisible(), 'chapter actions stay shown without hovering the heading')
  await page.screenshot({ path: path.join(output, 'pdf-real-heading-hover.png') })
  await pills.getByRole('button', { name: 'Summary', exact: true }).click()
  const item = host.locator('[data-testid="source-margin-item"][data-open="true"]:not(.is-actions)')
  await item.waitFor()
  await item.getByText(/A grounded local fixture answer|These printed pages introduce/).first().waitFor()
  const id = await item.getAttribute('data-card-id')
  assert(id)
  await assertNaturalCardBody(item); await assertNoRepeatedQuote(item)
  const geometry = await sourceRailGeometry(page, host)
  const inkRight = await host.locator('.pdf-original__page').evaluateAll(nodes => Math.max(...nodes.map(node => node.getBoundingClientRect().right)))
  const cardBox = await item.boundingBox()
  assert(cardBox && cardBox.x >= inkRight + 10 && cardBox.width >= 220, 'original PDF source ink stays clear of a readable margin card')
  await item.getByTestId('source-margin-minimise').click()
  const folded = host.locator(`[data-testid="source-margin-item"][data-card-id="${id}"]`)
  assert.equal(await folded.getAttribute('data-open'), 'false')
  await page.screenshot({ path: path.join(output, 'pdf-source-rail-recap-folded.png') })
  // One place opens and minimises; opening keeps the folded line's type and place (tester, 9 Nov 2026).
  await openFoldedCardInPlace(page, folded)
  assert.equal(await folded.getAttribute('data-open'), 'true')
  await page.screenshot({ path: path.join(output, 'pdf-source-rail-recap.png') })
  const scrollBefore = await host.evaluate(node => node.scrollTop)
  await host.evaluate(node => { node.scrollTop += 64; node.dispatchEvent(new Event('scroll', { bubbles: true })) })
  await settlePaint(page)
  assert(await host.evaluate(node => node.scrollTop) > scrollBefore)
  await assertNaturalCardBody(folded)
  await folded.getByTestId('source-margin-minimise').click()
  const marginRoom = await host.locator('.source-margin-room').boundingBox()
  assert(marginRoom)
  await page.mouse.click(marginRoom.x + Math.min(100, marginRoom.width / 2), 650)
  const noteEditor = page.getByRole('textbox', { name: 'Your note on this section', exact: true })
  await noteEditor.fill('A free note beside the original printed page.')
  // PDF note autosave deliberately debounces a typing burst for 400 ms.
  await page.waitForTimeout(550)
  const noteItem = host.locator('[data-testid="source-margin-item"][data-open="true"]:not(.is-actions)')
  const noteId = await noteItem.getAttribute('data-card-id')
  assert(noteId)
  await noteItem.getByTestId('source-margin-minimise').click()
  const savedNote = host.locator(`[data-testid="source-margin-item"][data-card-id="${noteId}"]`)
  await openFoldedCardInPlace(page, savedNote)
  // A saved note reopens as the words written; a tap edits them (approved mockup, 2 Nov 2026).
  const savedText = page.getByTestId('pdf-note-saved')
  assert.equal(await savedText.textContent(), 'A free note beside the original printed page.', 'original-PDF free note autosaves and reopens as its words')
  await savedText.click()
  assert.equal((await noteEditor.textContent())?.trim(), 'A free note beside the original printed page.', 'a tap on a saved PDF note edits it')
  await savedNote.getByRole('button', { name: /^Delete / }).click()
  assert.equal(await savedNote.count(), 0)
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await savedNote.waitFor()
  assert.equal(await host.locator('[data-testid="source-margin-item"]:not(.is-actions)').count(), 2, 'PDF Undo restores the free note beside the saved source answer')
  await page.screenshot({ path: path.join(output, 'pdf-free-note-undo.png') })
  // The source marker is keyboard reachable even while its quiet toolbar is hidden.
  const diagram = host.getByRole('button', { name: 'Select Figure 1 on page 1', exact: true })
  await diagram.scrollIntoViewIfNeeded()
  await settlePaint(page)
  const figureScroll = await host.evaluate(node => node.scrollTop)
  await diagram.focus()
  const figureTools = page.getByRole('toolbar', { name: 'Figure 1 actions', exact: true })
  await figureTools.waitFor()
  for (const action of ['Ask', 'Explain', 'More', 'Highlight in Gold']) await figureTools.getByRole('button', { name: action, exact: true }).waitFor()
  assert.equal(await figureTools.getByRole('button', {name:'View',exact:true}).count(),0)
  await page.getByTestId('pdf-figure-hover').waitFor()
  assert.equal(await host.evaluate(node => node.scrollTop), figureScroll, 'selecting source figure never scrolls the reading page')
  await page.screenshot({ path: path.join(output, 'pdf-source-figure-view.png') })
  await figureTools.getByRole('button', { name: 'Explain', exact: true }).click()
  const figureCard = await settledFigureCard(page, 'A grounded local fixture answer.')
  await figureCard.getByText(/A grounded local fixture answer\./).waitFor({ timeout: 5000 })
  const hasImage = call => { const messages = JSON.parse(call.body || '{}').messages; return messages?.some(message => Array.isArray(message.content) && message.content.some(block => block.type === 'image' && block.source?.data)) }
  assert(hasImage(calls.filter(call => call.path === '/api/chat').at(-1)), 'rendered figure Explain sends the actual source image block')
  // The Worker refuses a passage picture over 1568 px on its long side (image_rejected, a 400): the capture stays within it.
  const sentImageSide = call => {
    const block = JSON.parse(call.body || '{}').messages.flatMap(message => Array.isArray(message.content) ? message.content : []).find(item => item.type === 'image')
    const bytes = Buffer.from(block.source.data, 'base64')
    if (block.source.media_type === 'image/png') return Math.max(bytes.readUInt32BE(16), bytes.readUInt32BE(20))
    for (let i = 2; i + 9 < bytes.length;) {
      if (bytes[i] !== 0xff) { i += 1; continue }
      const marker = bytes[i + 1]
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return Math.max(bytes.readUInt16BE(i + 5), bytes.readUInt16BE(i + 7))
      i += 2 + bytes.readUInt16BE(i + 2)
    }
    return NaN
  }
  const figureSide = sentImageSide(calls.filter(call => call.path === '/api/chat').at(-1))
  assert(figureSide > 0 && figureSide <= 1568, `the figure's picture is at most 1568 px on its long side (${figureSide})`)
  const figureCardId = await figureCard.getAttribute('data-card-id')
  assert(figureCardId)
  assert.equal(await figureCard.locator('.pdf-original__figure-thumb').count(), 0, 'figure answers do not quote the picture again')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.locator('.pdf-original__text [data-pdf-heading]').first().waitFor()
  const restoredFigure = host.locator(`[data-testid="source-margin-item"][data-card-id="${figureCardId}"]`)
  await restoredFigure.getByTestId('source-margin-open').click()
  await settledFigureCard(page, 'A grounded local fixture answer.', figureCardId)
  assert.equal(await restoredFigure.locator('.pdf-original__figure-thumb').count(), 0, 'reopened figure answers do not quote the picture again')
  await restoredFigure.getByTestId('lab-phone-card-input').fill('What does this figure add?')
  await restoredFigure.getByTestId('lab-phone-card-send').click()
  await restoredFigure.getByText(/The follow-up still sees the original source image\./).waitFor()
  assert(hasImage(calls.filter(call => call.path === '/api/chat').at(-1)), 'saved figure follow-up recaptures the source image after reload')
  await settledFigureCard(page, 'The follow-up still sees the original source image.', figureCardId)
  await settlePaint(page)
  await page.screenshot({ path: path.join(output, 'pdf-saved-figure-followup.png') })
  // Navigation is used only to bring the second original heading into the bounded render window.
  await page.getByRole('button', { name: 'Contents', exact: true }).click()
  await page.getByLabel('Go to page', { exact: true }).fill('21')
  await page.getByRole('button', { name: 'Go', exact: true }).click()
  const secondHeading = page.locator('.pdf-original__text [data-pdf-heading]').filter({ hasText: '2 Consequences' }).first()
  await secondHeading.waitFor()
  const secondKey = await secondHeading.getAttribute('data-pdf-heading')
  const secondPills = page.locator(`[data-testid="pdf-heading-actions"][data-unit-key="${secondKey}"]`)
  await secondPills.getByRole('button', { name: 'Summary', exact: true }).waitFor()
  assert.equal(await page.locator('canvas').count() <= 3, true, 'heading controls preserve bounded original-page canvases')
  await page.screenshot({ path: path.join(output, 'pdf-second-heading-catch-up.png') })
  // The start card: the reading angle is the document's one stored value, sent with its requests; the whole
  // document's Summary asks once for every page and opens as a margin card, the page unmoved (Anders, 9 Nov 2026).
  await host.evaluate(node => { node.scrollTop = 0; node.dispatchEvent(new Event('scroll')) })
  await startCard.waitFor({ timeout: 45000 })
  await startCard.getByTestId('pdf-reading-angle').click()
  await page.getByTestId('ai-settings-angle').waitFor()
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-testid')), 'ai-settings-angle', 'the start card opens AI settings on This book with the caret in the reading angle')
  await page.getByTestId('ai-settings-angle').fill('What the method assumes')
  await page.waitForTimeout(300)
  await page.getByTestId('ai-settings-close').click()
  await page.getByTestId('ai-settings-layer').waitFor({ state: 'detached' })
  assert.match(await startCard.getByTestId('pdf-reading-angle').textContent(), /Reading angle.*What the method assumes/, 'the start card shows the angle that was set')
  assert.equal(await page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('tinct:reading-angle:userbook-')).map(key => JSON.parse(localStorage.getItem(key))).join('|')), 'What the method assumes', 'the PDF reading angle is stored for its book')
  const beforeWhole = await host.evaluate(node => node.scrollTop), asked = calls.length
  await startCard.getByTestId('pdf-whole-summary').click()
  await page.locator('[data-testid="source-margin-item"][data-open="true"]').first().waitFor()
  // An earlier Summarize already saved the whole-document recap, so it reopens without asking again; the angle goes
  // with the next request, the section's Quiz me from the same card.
  assert(calls.slice(asked).every(call => !['/api/chat', '/api/lab-chat'].includes(call.path) || call.body.includes('What the method assumes')), 'any whole-document request carries the reading angle')
  const quizAsked = calls.length
  await startCard.locator('[data-testid="pdf-heading-actions"]').getByRole('button', { name: 'Quiz me', exact: true }).click()
  // The tap lands at once (the card shows its preparing state); the request follows once every page of the section
  // has its text. After the reload above only drawn pages are cached, so that took 5.0-5.7 s here: wait for it.
  for (const deadline = Date.now() + 45000; Date.now() < deadline && !calls.slice(quizAsked).some(call => call.path === '/api/chat');) await page.waitForTimeout(50)
  assert(calls.slice(quizAsked).some(call => call.path === '/api/chat' && call.body.includes('What the method assumes')), `the section's Quiz me carries the reading angle: ${JSON.stringify(calls.slice(quizAsked).map(call => call.path))}`)
  assert(Math.abs(await host.evaluate(node => node.scrollTop) - beforeWhole) < 2, 'the whole-document Summary leaves the page where it was')
  await page.screenshot({ path: path.join(output, 'pdf-start-card-whole-summary.png') })
  await fs.writeFile(path.join(output, 'pdf-source-parity.json'), JSON.stringify({ geometry, headingBox, pillBox, calls: calls.map(call => ({ path: call.path, method: call.method })) }, null, 2))
  console.log(`Original PDF source contracts passed: heading-hover/focus, real rail, natural cards, notes/Undo, figure image/follow-up, earlier-unit catch-up. ${output}`)
}

// The new design (Anders, 28 Dec 2026): no "Before you start" list beside a PDF's own pages. A section heading has one
// quiet "Primer · Summary" line, level with it in the margin; the reading angle is in AI settings, and a quiz already
// made still opens. The quiz is made here in today's reader first, as a reader who had one before the new design.
async function sourceParityNew(page, output, hex, savedQuiz) {
  await fs.mkdir(output, { recursive: true })
  const ready = page.locator('.pdf-original__text [data-pdf-heading]').first()
  await ready.waitFor({ timeout: 45000 })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.locator('[data-testid="pdf-heading-actions"]').first().getByRole('button', { name: 'Quiz me', exact: true }).click()
  await page.getByTestId('lab-phone-quiz-show').click({ timeout: 45000 })
  for (let i = 0; i < 100 && !savedQuiz(); i++) await page.waitForTimeout(100)
  assert(savedQuiz(), 'the quiz made in today’s reader is saved')
  await page.goto(`${origin}/reader?userBook=${hex}&sharedReader=1&pages=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await page.locator('[data-testid="lab-root"][data-new-reader="1"]').waitFor({ timeout: 45000 })
  const host = page.locator('.pdf-original__scroll')
  for (const size of [{ width: 1440, height: 900 }, { width: 820, height: 1106 }, { width: 1106, height: 820 }]) {
    const at = `${size.width}x${size.height}`
    await page.setViewportSize(size)
    const heading = page.locator('.pdf-original__text [data-pdf-heading]').filter({ hasText: '1 Introduction' }).first()
    await heading.waitFor({ timeout: 45000 })
    const line = page.locator(`[data-testid="pdf-heading-actions"][data-unit-key="${await heading.getAttribute('data-pdf-heading')}"]`)
    await line.waitFor()
    await settlePaint(page)
    // The margin is set again for the new size: its line may be out of the accessibility tree for a moment after a resize
    // (seen on CI at 1106x820; the page dumped just after held both buttons). Wait up to 10 s for it, then require both.
    let shown = []
    for (let i = 0; i < 100; i++) { shown = await line.getByRole('button').allTextContents(); if (shown.length) break; await page.waitForTimeout(100) }
    assert.deepEqual(shown, ['Primer', 'Summary'], `${at}: a section has Primer and Summary`)
    for (const id of ['pdf-start-card', 'pdf-reading-angle', 'pdf-whole-summary']) assert.equal(await page.getByTestId(id).count(), 0, `${at}: no ${id}`)
    assert.equal(await page.getByText('Before you start', { exact: true }).count(), 0, `${at}: no "Before you start"`)
    const headingBox = await heading.boundingBox(), box = await line.boundingBox()
    const pageRight = await host.locator('.pdf-original__page').evaluateAll(nodes => Math.max(...nodes.map(node => node.getBoundingClientRect().right)))
    assert(headingBox && box && box.x >= pageRight + 10 && box.x + box.width <= size.width && Math.abs(box.y - headingBox.y) < 40,
      `${at}: Primer · Summary stands in the margin, level with its heading: ${JSON.stringify({ headingBox, box, pageRight })}`)
    await page.screenshot({ path: path.join(output, `pdf-new-margin-${at}.png`) })
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  await settlePaint(page)
  const quiz = host.locator('[data-testid="source-margin-item"][data-open="false"]').filter({ hasText: 'Quiz me' })
  await quiz.waitFor({ timeout: 45000 })
  await quiz.getByTestId('source-margin-open').click()
  const open = host.locator('[data-testid="source-margin-item"][data-open="true"]')
  await open.getByText('Which page has its own spoken words?').first().waitFor()
  await page.screenshot({ path: path.join(output, 'pdf-new-saved-quiz.png') })
  await open.getByTestId('source-margin-minimise').click()
  await page.locator('[data-testid="pdf-heading-actions"]').first().getByRole('button', { name: 'Summary', exact: true }).click()
  await open.getByText(/A grounded local fixture answer|These printed pages introduce/).first().waitFor()
  await page.screenshot({ path: path.join(output, 'pdf-new-summary.png') })
  await open.getByTestId('source-margin-minimise').click()
  await page.getByTestId('nr-header-t').click()
  await page.locator('[data-testid="nr-menu-row"][data-row="ai-settings"]').click()
  await page.getByRole('tab', { name: 'This book', exact: true }).click()
  await page.locator('#nr-settings-angle').fill('What the method assumes')
  assert.equal(await page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('tinct:reading-angle:userbook-')).map(key => JSON.parse(localStorage.getItem(key))).join('|')), 'What the method assumes', 'the reading angle is set in AI settings, for this book')
  console.log(`Original PDF in the new design passed: Primer · Summary by the heading, no start list, saved quiz opens, reading angle in AI settings. ${output}`)
}

async function conversionParity(page,hex,success,output,documentUrls) {
  await fs.mkdir(output,{recursive:true})
  await page.setViewportSize({width:1440,height:900})
  await page.locator('[data-pdf-original="true"] .pdf-original__page[data-ready="true"]').first().waitFor({timeout:45000})
  await page.getByRole('button',{name:'Contents',exact:true}).click()
  await page.getByLabel('Go to page',{exact:true}).fill('2')
  await page.getByRole('button',{name:'Go',exact:true}).click()
  await page.locator('.pdf-original__page[data-page="2"][data-ready="true"]').waitFor()
  await page.locator('.pdf-original__scroll').evaluate(host=>{
    const slot=host.querySelector('.pdf-original__slot:nth-child(2)')
    host.scrollTop=slot.offsetTop+slot.clientHeight*.42
    host.dispatchEvent(new Event('scroll',{bubbles:true}))
  })
  await settlePaint(page)
  const readPlace=()=>page.evaluate(hex=>JSON.parse(localStorage.getItem(`tinct-addbook:pos:pdf:${hex}`)||'null'),hex)
  const before=await readPlace()
  assert.equal(before.page,2,'fixture enters conversion from the second original page')
  assert(before.frac>.1 && before.frac<.9,'fixture exercises a nonzero source fraction')
  await page.getByRole('button',{name:'Appearance',exact:true}).click()
  await page.getByRole('button',{name:'Convert to EPUB',exact:true}).waitFor()
  await page.screenshot({path:path.join(output,success?'conversion-before.png':'conversion-scan-before.png')})
  const documentsBefore=documentUrls.length
  await page.getByRole('button',{name:'Convert to EPUB',exact:true}).click()
  if (!success) {
    await page.getByRole('status').filter({hasText:'needs recognised text'}).waitFor({timeout:45000})
    assert.equal(await page.locator('[data-pdf-original="true"]').count(),1,'failed conversion retains the original reader')
    assert.equal(documentUrls.length,documentsBefore,'failed conversion does not navigate away')
    const after=await readPlace()
    assert.equal(after.page,before.page); assert(Math.abs(after.frac-before.frac)<.03,'failed conversion retains source fraction')
    assert.equal(await page.evaluate(hex=>JSON.parse(localStorage.getItem(`tinct-addbook:edition:${hex}`)||'null'),hex),'pages')
    await page.screenshot({path:path.join(output,'conversion-scan-error.png')})
    await fs.writeFile(path.join(output,'conversion-scan.json'),JSON.stringify({before,after,documentUrls},null,2))
    return
  }
  await page.locator('[data-shared-reader="true"]:not([data-pdf-original]) [data-testid="lab-word"]').first().waitFor({timeout:60000})
  await page.waitForFunction(()=>!document.querySelector('[data-pdf-original="true"]'))
  const converted=await page.evaluate(async hex=>{
    const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('tinct-addbook',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})
    const record=await new Promise((resolve,reject)=>{const r=db.transaction('books','readonly').objectStore('books').get(`pdf:${hex}`);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})
    db.close();return {converter:record.edition?.converter,source:record.edition?.source,chapters:record.edition?.chapters.length}
  },hex)
  assert(converted.converter && converted.source==='pdf' && converted.chapters>0,'the actual PDF converter stores a legitimate text edition')
  const intoText=new URL(documentUrls.at(-1))
  assert.equal(intoText.searchParams.get('sharedReader'),'1'); assert.equal(intoText.searchParams.get('pages'),null)
  assert.equal(Number(intoText.searchParams.get('page')),before.page)
  assert(Math.abs(Number(intoText.searchParams.get('frac'))-before.frac)<.03,'Original→text URL carries source fraction')
  await settlePaint(page)
  await page.getByTestId('lab-header-aa').click()
  const formats=page.getByRole('group',{name:'Book format'})
  await formats.getByText('Tinct book',{exact:true}).waitFor()
  const textPlace=await readPlace()
  assert.equal(textPlace.page,before.page,'converted text lands on the same original page')
  assert(Math.abs(textPlace.frac-before.frac)<.06,'converted text lands at the corresponding source words')
  await page.screenshot({path:path.join(output,'conversion-tinct-book.png')})
  await page.getByTestId('lab-v2-original-pages').click()
  await page.locator('[data-pdf-original="true"] .pdf-original__page[data-page="2"][data-ready="true"]').waitFor({timeout:45000})
  const backUrl=new URL(documentUrls.at(-1))
  assert.equal(backUrl.searchParams.get('sharedReader'),'1');assert.equal(backUrl.searchParams.get('pages'),'1')
  assert.equal(Number(backUrl.searchParams.get('page')),textPlace.page)
  assert(Math.abs(Number(backUrl.searchParams.get('frac'))-textPlace.frac)<.002,`text→Original URL preserves the mapped source word (page fraction is quantised to text words): ${JSON.stringify({textPlace,back:backUrl.href})}`)
  await settlePaint(page)
  const after=await readPlace()
  assert.equal(after.page,textPlace.page)
  assert(Math.abs(after.frac-textPlace.frac)<.06,'original source reopens near the same words')
  await page.getByRole('button',{name:'Appearance',exact:true}).click()
  await page.getByRole('button',{name:'Read as EPUB',exact:true}).waitFor()
  await page.screenshot({path:path.join(output,'conversion-original-return.png')})
  await fs.writeFile(path.join(output,'conversion-roundtrip.json'),JSON.stringify({before,textPlace,after,converted,documentUrls},null,2))
}

async function run(name, browserType, narrationSuccess = false, sourceBytes = originalBytes) {
  const bytes = sourceBytes, sha256 = createHash('sha256').update(bytes).digest('hex'), hex = sha256.slice(0, 24)
  const pendingUpload = name === 'chromium' && sourceBytes === originalBytes
  let accountUploaded = !pendingUpload
  const book = { id: fileId, type: 'pdf', sha256, name: 'Original source.pdf', title: 'The fixture original', author: 'Fixture', size: bytes.length,
    createdAt: '2026-10-23T00:00:00.000Z' }
  const browser = await markInternal(await browserType.launch({ headless: true,
    ...(name.startsWith('chromium') ? { args: ['--mute-audio', '--no-sandbox'] } : {}) }))
  const context = await browser.newContext({ viewport: { width: 1100, height: 820 }, serviceWorkers: 'block', reducedMotion: 'reduce' })
  const page = await context.newPage(), denied = [], errors = [], consoleErrors = [], calls = [], documentUrls=[]
  page.on('request',request=>{if(request.isNavigationRequest() && new URL(request.url()).pathname==='/reader') documentUrls.push(request.url())})
  if (name.startsWith('chromium') && process.env.PDF_CPU_RATE) {
    const session = await context.newCDPSession(page)
    await session.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.PDF_CPU_RATE) })
    if (process.env.PDF_NETWORK_LATENCY) {
      await session.send('Network.enable')
      await session.send('Network.emulateNetworkConditions', { offline: false, latency: Number(process.env.PDF_NETWORK_LATENCY), downloadThroughput: 1_000_000, uploadThroughput: 1_000_000 })
    }
    console.log(`${name}: readiness stress CPU ${process.env.PDF_CPU_RATE}x / network ${process.env.PDF_NETWORK_LATENCY || 0}ms`)
  }
  const finishOriginalPage = async number => page.locator('.pdf-original__scroll').evaluate((el, pageNumber) => {
    const sheet = el.querySelector(`.pdf-original__slot:nth-child(${pageNumber})`)
    if (!sheet) throw new Error(`original page ${pageNumber} has no continuous sheet`)
    el.scrollTop = Math.max(sheet.offsetTop, sheet.offsetTop + sheet.clientHeight - el.clientHeight + 2)
    el.dispatchEvent(new Event('scroll', { bubbles: true }))
  }, number)
  const openNotebook = async () => {
    if(await page.getByTestId('lab-header-notebook').isVisible())await page.getByTestId('lab-header-notebook').click()
    else {await page.getByTestId('lab-super').click();await page.getByTestId('lab-super-row-notebook').click()}
  }
  // While this script reloads the reader, the outgoing document may be
  // constructing a pdf.js worker: WebKit then fails that load and reports it on
  // the outgoing document as an uncaught "Cannot load …/pdf.worker.min.js due to
  // access control checks" (deploy run 43939499404, 16 Nov 2026; reproduced
  // locally against the pre-#838 Worker as well). That one message, during this
  // script's own reload, is the reload's doing, not the reader's; a worker that
  // cannot load at any other time still fails the check.
  let reloading = false
  // (Playwright's WebKit splits that text at "https:" into name and message; the stack's first line keeps it whole.)
  const cancelledWorker = error => reloading && /^Cannot load \S+\/vendor\/pdfjs\/pdf\.worker\.min\.js due to access control checks\.?$/.test(String(error.stack || '').split('\n')[0])
  // Let the synthetic account acknowledge the position before replacing its
  // document. WebKit reports intercepted keepalive fetches aborted by reload
  // as page errors even when the application's fetch rejection is caught.
  // This also verifies durable position sync instead of masking those errors.
  const reloadSavedPage = async () => {
    await page.waitForFunction(hex => {
      const kept = JSON.parse(localStorage.getItem(`tinct-addbook:pos:pdf:${hex}`) || 'null')
      return !kept?.at || kept.savedAt === kept.at
    }, hex, { timeout: 15000 }).catch(async error => {
      console.error('PDF position acknowledgement stalled', JSON.stringify({
        local: await page.evaluate(hex => JSON.parse(localStorage.getItem(`tinct-addbook:pos:pdf:${hex}`) || 'null'), hex),
        account: places[hex], writes: calls.filter(call => call.path === `/api/user-books/places/${hex}`).slice(-3).map(call => call.body),
      }))
      throw error
    })
    reloading = true
    try { await page.reload({ waitUntil: 'domcontentloaded' }) } finally { reloading = false }
  }
  const narrationReady = narrationSuccess
  const visual = process.env.PDF_VISUAL_OUTPUT && name === 'chromium' ? path.resolve(process.env.PDF_VISUAL_OUTPUT) : null
  if (visual) await fs.mkdir(visual, { recursive: true })
  const places = {}
  const sets = { marks: { list: [], rev: 0 }, cards: { list: [], rev: 0 } }
  page.on('pageerror', error => {
    if (cancelledWorker(error)) return console.log(`${name}: reload cancelled a pdf.js worker load: ${error.stack.split('\n')[0]}`)
    console.log(`${name}: page error at ${page.url()}: ${error.message}`); errors.push(error.stack || error.message)
  })
  page.on('requestfailed', request => console.log(`${name}: failed ${request.method()} ${request.url()}: ${request.failure()?.errorText}`))
  page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text().slice(0, 1200)) })
  // Position writes use keepalive on reload. Keep their synthetic API handler
  // on the context so it survives the outgoing document, including in WebKit.
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url()), p = url.pathname
    const json = (status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (url.hostname.endsWith('.supabase.co')) {
      if (p === '/auth/v1/user') return json(200, { id: owner, email: 'pdf@example.test', aud: 'authenticated' })
      if (p.startsWith('/rest/v1/')) return json(200, [])
      return json(404, {})
    }
    if (url.origin !== origin) { denied.push(url.origin); return route.abort() }
    if (p === '/qa-seed') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Synthetic private source fixture</title>' })
    if (await enforceReaderBundle(route, expectedBundle)) return
    if (!p.startsWith('/api/')) return route.continue()
    calls.push({ path: p, method: request.method(), body: request.postData() || '', bearer: request.headers().authorization?.startsWith('Bearer ') ?? false })
    if (p === '/api/public-books') return json(200, { books: [] })
    if (p === '/api/user-books') {
      if (request.method() === 'POST') {
        assert.equal(createHash('sha256').update(request.postDataBuffer()).digest('hex'), sha256, 'account copy preserves original PDF bytes')
        accountUploaded = true
        return json(201, {book})
      }
      return json(200, { books: accountUploaded ? [book] : [] })
    }
    if (p === '/api/user-books/places') return json(200, { places })
    if (p === `/api/user-books/places/${hex}` && request.method() === 'PUT') {
      const sent = request.postDataJSON(), current = places[hex]
      if ((current?.rev ?? 0) !== sent.rev) return json(409, { place: current ?? null })
      places[hex] = { ...sent.place, rev: sent.rev + 1 }
      return json(200, { place: places[hex] })
    }
    if (p === `/api/user-books/${fileId}`) return route.fulfill({ contentType: 'application/pdf', body: bytes })
    if (p === `/api/user-books/marks/${hex}` || p === `/api/user-books/cards/${hex}`) {
      const name = p.includes('/marks/') ? 'marks' : 'cards', set = sets[name]
      if (request.method() === 'GET') return json(200, { [name]: set.list, rev: set.rev, fileId })
      const sent = request.postDataJSON()
      if (sent.expectedFileId !== fileId || sent.rev !== set.rev) return json(409, { [name]: set.list, rev: set.rev, fileId })
      set.list = sent[name]; set.rev++
      return json(200, { rev: set.rev, fileId })
    }
    if (/^\/api\/user-books\/(?:places|covers|primers)\//.test(p)) return json(200, { place: null, cover: null, primer: null })
    if (p === '/api/narration/voices') return json(200, { enabled: true, provider: 'grok', ownBooks: true,
      voices: [{ key: 'f', label: 'Ara', persona: 'female' }, { key: 'm', label: 'Helios', persona: 'male' }] })
    if (p === '/api/narration/own/ensure') {
      if (!narrationReady) return json(503, { error: 'Synthetic unavailable' })
      const input = request.postDataJSON()
      assert.equal(input.book, hex, 'only the owned narration route receives the private hex')
      return json(200, { paragraphs: input.paragraphs.map(({ index, text }) => {
        const words = text.trim().split(/\s+/).map((word, position, all) => ({ text: word, start: position * 2 / all.length, end: (position + 1) * 2 / all.length }))
        return { paragraph: index, status: 'ready', textHash: createHash('sha256').update(text.replace(/\s+/g, ' ').trim()).digest('hex'),
          chunkCount: 1, readyChunks: 1, duration: 2, words,
          chunks: [{ index: 0, wordFrom: 0, wordTo: words.length, ready: true, url: '/api/narration/own/audio?fixture=1',
            duration: 2, words }] }
      }) })
    }
    if (p === '/api/narration/own/audio') return route.fulfill({ contentType: 'audio/mpeg', body: Buffer.alloc(128) })
    if (p === '/api/voice-session') return narrationSuccess
      ? json(200, { value: 'synthetic-ticket', model: 'grok-voice', relay: '/api/voice-relay' })
      : json(401, { error: 'Synthetic token expired' })
    if (p === '/api/voice-usage') return json(200, { ok: true })
    if (p === '/api/chat') {
      const { companion, messages } = request.postDataJSON()
      const text = companion?.intent === 'chapter'
        ? JSON.stringify({ gist: 'These printed pages introduce an original argument.', claims: ['The opening claim.', 'A second claim.', 'The source consequence.'],
          keepInMind: ['Watch the source wording.'], map: [{ title: 'Opening', pages: 'p. 1' }, { title: 'Development', pages: 'p. 2' }, { title: 'Scan', pages: 'p. 3' }] })
        : companion?.intent === 'quiz'
          ? JSON.stringify({ questions: [{ q: 'Which page has its own spoken words?', answer: 'Page 2' }] })
        : companion?.intent === 'define'
          ? JSON.stringify({ kind: 'place', name: 'source words', description: 'The terms printed on this original PDF page.' })
          : JSON.stringify(messages).includes('What does this figure add?')
            ? 'The follow-up still sees the original source image.'
          : messages?.at(-1)?.content === 'What links these two pages?'
            ? 'The first printed page leads into the second original page.'
          : 'A grounded local fixture answer.'
      return json(200, { content: [{ text }], stop_reason: 'end_turn' })
    }
    return json(404, { error: 'fixture endpoint unavailable' })
  })
  await page.addInitScript(({ authKey, owner, theme }) => {
    localStorage.setItem(authKey, JSON.stringify({ access_token: 'pdf-fixture', refresh_token: 'pdf-fixture', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 36000,
      token_type: 'bearer', user: { id: owner, email: 'pdf@example.test', aud: 'authenticated' } }))
    if (theme) localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme }))
    window.__speechCalls = 0
    if (window.speechSynthesis) for (const method of ['speak', 'getVoices']) {
      const original = window.speechSynthesis[method]?.bind(window.speechSynthesis)
      if (original) window.speechSynthesis[method] = (...args) => { window.__speechCalls++; return original(...args) }
    }
    window.__fakeAudio = []
    window.Audio = class extends EventTarget {
      constructor() { super(); this.src = ''; this.currentTime = 0; this.duration = 2; this.ended = false; this.paused = true;
        this.playbackRate = 1; this.preload = ''; this.error = null; window.__fakeAudio.push(this) }
      play() { this.paused = false; queueMicrotask(() => { this.dispatchEvent(new Event('play')); this.dispatchEvent(new Event('playing')) }); return Promise.resolve() }
      pause() { if (!this.paused) { this.paused = true; queueMicrotask(() => this.dispatchEvent(new Event('pause'))) } }
      load() {} setAttribute() {} removeAttribute(name) { if (name === 'src') this.src = '' }
    }
    const node = () => ({ connect() {}, disconnect() {} })
    window.AudioContext = class {
      constructor() { this.state = 'running'; this.sampleRate = 48000; this.destination = node() }
      resume() { this.state = 'running'; return Promise.resolve() }
      close() { this.state = 'closed'; return Promise.resolve() }
      createMediaStreamSource() { return node() }
      createGain() { return { ...node(), gain: { value: 1 } } }
      createScriptProcessor() { return { ...node(), onaudioprocess: null } }
    }
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => ({
      getTracks: () => [{ stop() {}, readyState: 'live' }], getAudioTracks: () => [{ stop() {}, readyState: 'live' }],
    }) } })
    window.__voiceSockets = []
    window.WebSocket = class extends EventTarget {
      static OPEN = 1
      constructor(url, protocols) { super(); this.url = url; this.protocols = protocols; this.readyState = 1; this.sent = []
        window.__voiceSockets.push(this)
        queueMicrotask(() => { this.dispatchEvent(new Event('open')); this.emit({ type: 'session.created' }); this.emit({ type: 'session.updated' }) }) }
      send(value) { this.sent.push(JSON.parse(value)) }
      emit(event) { this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(event) })) }
      close() { this.readyState = 3; this.dispatchEvent(new Event('close')) }
    }
  }, { authKey, owner, theme: process.env.TINCT_CAPTURE_THEME || '' })
  try {
    await page.goto(`${origin}/qa-seed`)
    await page.evaluate(async ({ hex, owner, fileId, book, bytes, scanFailure, pendingUpload }) => {
      const db = await new Promise((resolve, reject) => {
        const req = indexedDB.open('tinct-addbook', 1)
        req.onupgradeneeded = () => req.result.createObjectStore('books', { keyPath: 'key' })
        req.onerror = () => reject(req.error)
        req.onsuccess = () => resolve(req.result)
      })
      await new Promise((resolve, reject) => {
        const tx = db.transaction('books', 'readwrite')
        tx.objectStore('books').put({ key: `pdf:${hex}`, kind: 'pdf', owner, ...(pendingUpload ? {} : {cloudId: fileId}), name: book.name,
          title: book.title, author: book.author, bytes: new Uint8Array(bytes).buffer, ...(scanFailure ? {scan:{v:1,pages:2,textPages:0,layout:{default:'pages-only'}}} : {}) })
        tx.oncomplete = resolve; tx.onerror = () => reject(tx.error)
      })
      db.close()
    }, { hex, owner, fileId, book, bytes: [...bytes], scanFailure:sourceBytes===conversionScanBytes, pendingUpload })
    await page.goto(`${origin}/reader?userBook=${hex}&sharedReader=1&pages=1`, { waitUntil: 'domcontentloaded' })
    assert.equal(await page.title(),'Tinct','reader browser tab has the product name')
    if(sourceBytes===freshDiscoveryBytes){
      await page.locator('.pdf-original__page[data-page="1"] canvas').waitFor()
      const before=await page.locator('.pdf-original__scroll').evaluate(el=>el.scrollTop)
      await page.waitForFunction(()=>document.querySelector('.lab-header-chapter')?.textContent.includes('Introduction'),null,{timeout:45000}).catch(async error=>{console.error('FRESH_DISCOVERY_DIAGNOSTIC',JSON.stringify({errors,consoleErrors,ui:await page.locator('body').innerText(),stored:await page.evaluate(async hex=>{const db=await new Promise(resolve=>{const r=indexedDB.open('tinct-addbook',1);r.onsuccess=()=>resolve(r.result)});return new Promise(resolve=>{const r=db.transaction('books').objectStore('books').get(`pdf:${hex}`);r.onsuccess=()=>{const item=r.result;resolve({scan:item?.scan,scanOutline:item?.scanOutline});db.close()}})},hex)}));throw error})
      assert.equal(await page.locator('.pdf-original__scroll').evaluate(el=>el.scrollTop),before,'fresh local chapter discovery preserves the initial PDF place')
      await page.getByRole('button',{name:'Contents',exact:true}).click()
      await page.getByTestId('lab-toc').waitFor()
      assert.match(await page.getByTestId('lab-toc').innerText(),/Introduction/)
      assert.match(await page.getByTestId('lab-toc').innerText(),/Consequences/)
      assert.deepEqual(errors,[],'fresh heading discovery has no reader exceptions')
      assert.deepEqual(denied,[],'fresh heading discovery sends no external requests')
      console.log(`${name}: source-only PDF discovers chapters locally without changing its initial place`)
      return
    }
    if (process.env.PDF_CONVERSION_PARITY === '1') {
      await conversionParity(page,hex,sourceBytes!==conversionScanBytes,process.env.PDF_CONVERSION_OUTPUT || '/tmp/tinct-pdf-conversion',documentUrls)
      assert.deepEqual(errors,[],'conversion has no uncaught reader errors');assert.deepEqual(denied,[],'conversion fixture sends no external traffic')
      assert(!calls.some(call=>['/api/chat','/api/lab-chat'].includes(call.path)),'local conversion never calls an AI provider')
      console.log(`${name}: local conversion, source-place handoff and safe failure passed`)
      return
    }
    if (process.env.PDF_SOURCE_PARITY === '1') {
      const folder = process.env.TINCT_PARITY_OUTPUT || '/tmp/tinct-reader-restored-parity'
      try {
        if (name.endsWith('-new')) await sourceParityNew(page, folder, hex, () => sets.cards.list.some(item => item.data?.action === 'quiz'))
        else await sourceParity(page, calls, folder)
      }
      catch (error) {
        const folder = process.env.TINCT_PARITY_OUTPUT || '/tmp/tinct-reader-restored-parity'
        await page.screenshot({ path: path.join(folder, 'failure.png') }).catch(() => {})
        console.error('PDF request evidence', JSON.stringify(calls.filter(call => call.path === '/api/chat').map(call => { const body = JSON.parse(call.body); return { intent: body.companion?.intent, contentTypes: body.messages?.map(message => Array.isArray(message.content) ? message.content.map(block => block.type) : typeof message.content) } })))
        console.error('PDF browser errors', JSON.stringify({ errors, consoleErrors }))
        console.error('PDF source evidence', JSON.stringify(await page.evaluate(() => ({ active: document.activeElement?.outerHTML, cards: [...document.querySelectorAll('[data-testid="source-margin-item"]')].map(node => ({ id: node.dataset.cardId, open: node.dataset.open, text: node.textContent?.slice(0, 1500), html: node.querySelector('.source-margin-content')?.innerHTML.slice(0, 2500) })), figures: [...document.querySelectorAll('[data-testid="pdf-figure-source"]')].map(node => node.outerHTML), toolbars: [...document.querySelectorAll('[role="toolbar"]')].map(node => node.outerHTML) }))))
        throw error
      }
      assert.deepEqual(errors, [], 'no parity reader errors')
      assert.deepEqual(denied, [], 'no provider traffic')
      return
    }
    if (sourceBytes === denseBytes) {
      // Phone retains after-unit controls; desktop actions now belong to real source headings.
      await page.setViewportSize({ width: 390, height: 844 })
      await page.locator('.pdf-original__text').getByText(/Dense original page/).first().waitFor({ timeout: 45000 })
      await page.getByRole('button', { name: 'Next PDF page' }).click()
      await page.getByText('End of dense original chapter.').waitFor()
      await finishOriginalPage(2)
      const after = page.getByRole('complementary', { name: 'After Chapter One' })
      await after.waitFor()
      const chatBefore = calls.filter(call => call.path === '/api/chat').length
      await after.getByRole('button', { name: 'Summary' }).click()
      await page.getByText('A grounded local fixture answer.', {exact:false}).waitFor()
      assert.equal(calls.filter(call => call.path === '/api/chat').length, chatBefore + 1)
      const recap=JSON.parse(calls.filter(call => call.path === '/api/chat').at(-1).body)
      assert.deepEqual(recap.companion.document.units.map(page=>page.n),[1,2])
      assert(recap.companion.document.units[0].text.length>6000 && recap.companion.document.units[0].text.includes('line 80.'), 'dense recap includes the complete source beyond the former 6000-character ceiling')
      await page.keyboard.press('Escape')
      await after.getByRole('button', { name: 'Quiz me' }).click()
      await page.getByText('Which page has its own spoken words?', {exact:false}).waitFor()
      const quiz=JSON.parse(calls.filter(call => call.path === '/api/chat').at(-1).body)
      assert.equal(quiz.companion.intent,'quiz')
      assert.deepEqual(quiz.companion.document.units,recap.companion.document.units,'dense quiz receives the same complete chapter')
      assert.deepEqual(errors, [], 'no dense-unit reader errors')
      assert.deepEqual(denied, [], 'no dense-unit external requests')
      console.log(`${name}: dense multi-page unit Recap and Quiz retain every source page`)
      return
    }
    await page.locator('[data-pdf-original="true"] .pdf-original__text').getByText('First original page with selectable source words.').waitFor({ timeout: 45000 })
    assert.equal(await page.locator('[data-pdf-original="true"]').count(), 1)
    assert.equal(await page.locator('iframe[data-testid="margin-preview-frame"]').count(), 0)
    await page.getByTestId('lab-super').click()
    await page.getByTestId('lab-super-menu').waitFor()
    assert.equal(await page.getByRole('dialog',{name:'Reader menu',exact:true}).count(),0,'PDF reuses the normal reader menu')
    assert.equal(await page.getByTestId('lab-super-row-text').locator('.lab-super-row-label').innerText(),'Appearance')
    assert.equal(await page.getByTestId('lab-super-row-notebook').count(),0,'desktop Notebook is only in its toolbar')
    await fs.mkdir('/tmp/tinct-pdf-normal-menu',{recursive:true})
    await page.screenshot({path:`/tmp/tinct-pdf-normal-menu/${name}-menu.png`})
    await page.getByTestId('lab-super-row-text').click()
    await page.screenshot({path:`/tmp/tinct-pdf-normal-menu/${name}-appearance.png`})
    await page.getByRole('button',{name:'Close panel',exact:true}).click()
    await page.getByTestId('lab-super').click()
    await page.getByTestId('lab-super-row-chat').click()
    const menuChat=page.locator('[data-testid="source-margin-item"].is-open .lab-pcard-follow-input')
    await menuChat.waitFor()
    assert(await menuChat.evaluate(node=>document.activeElement===node),'PDF menu Chat is immediately ready to type')
    await page.keyboard.press('Escape')
    if (name === 'chromium') {
      const before = await page.locator('.pdf-original__scroll').evaluate(el => el.scrollTop)
      await page.getByTestId('lab-header-book').click()
      await page.getByRole('dialog', { name: 'Switch books', exact: true }).waitFor()
      await page.keyboard.press('Escape')
      assert.equal(await page.locator('.pdf-original__scroll').evaluate(el => el.scrollTop), before, 'opening and closing the normal book picker keeps the PDF place')
      await page.getByRole('button', { name: 'Contents', exact: true }).click()
      await page.getByTestId('lab-toc').waitFor()
      assert.equal(await page.getByRole('navigation', { name: 'Chapters', exact: true }).count(), 1, 'PDF uses the normal chapter tree')
      await page.keyboard.press('Escape')
      assert.equal(await page.locator('.pdf-original__scroll').evaluate(el => el.scrollTop), before, 'opening and closing normal contents keeps the PDF place')
      const notebook = page.getByTestId('lab-header-notebook')
      assert.equal((await notebook.textContent()).trim(), '', 'Notebook toolbar action is icon-only')
      assert.equal(await notebook.locator('svg').count(), 1)
    }
    if (!narrationSuccess) {
      await page.setViewportSize({ width: 2047, height: 1133 })
      const geometry = await page.evaluate(() => {
        const names = ['Contents', 'Appearance', 'Listen', 'Menu']
        const controls = names.map(name => {
          const button = [...document.querySelectorAll('.pdf-original-reader .lab-header button')]
            .find(item => item.getAttribute('aria-label') === name || item.textContent?.trim() === name)
          const rect = button?.getBoundingClientRect(), hit = rect && document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
          return { name, rect: rect && { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom },
            hit: !!button && (button === hit || button.contains(hit)) }
        })
        return { controls, width: document.querySelector('.pdf-original__page[data-page="1"]')?.getBoundingClientRect().width,
          canvases: document.querySelectorAll('.pdf-original__page canvas').length }
      })
      assert(geometry.controls.every(item => item.rect && item.rect.left >= 0 && item.rect.right <= 2047
        && item.rect.top >= 0 && item.rect.bottom <= 1133 && item.hit), `wide PDF header controls are direct targets: ${JSON.stringify(geometry)}`)
      assert(geometry.width > 0 && geometry.width <= 1500, `PDF sheet uses original capped width: ${JSON.stringify(geometry)}`)
      assert(geometry.canvases <= 3, `PDF source uses bounded canvases: ${JSON.stringify(geometry)}`)
      await page.locator('.pdf-original__scroll').evaluate(el => {
        const second = el.querySelector('.pdf-original__slot:nth-child(2)')
        el.scrollTop = second.offsetTop + second.clientHeight * .25
        el.dispatchEvent(new Event('scroll', { bubbles: true }))
      })
      await page.locator('[data-testid="pdf-source-progress"][aria-label="Page 2 of 4"]').waitFor()
      await page.locator('.pdf-original__scroll').evaluate(el => { el.scrollTop = 0; el.dispatchEvent(new Event('scroll', { bubbles: true })) })
      await page.locator('[data-testid="pdf-source-progress"][aria-label="Page 1 of 4"]').waitFor()
      await page.setViewportSize({ width: 1100, height: 820 })
    }
    await page.waitForFunction(hex => Object.keys(localStorage).some(key => key.includes(hex) && key.startsWith('tinct-addbook:text-cards-canonical:')), hex)
    const opening = await page.evaluate(hex => ({ keys: Object.keys(localStorage).filter(key => key.includes(hex)),
      status: document.querySelector('.pdf-original-reader__status')?.textContent, owner:window.TinctAI?.session?.()?.userId }), hex)
    assert(opening.keys.some(key => key.startsWith('tinct-addbook:text-cards-canonical:')),
      `owner geometry initialized: ${JSON.stringify({ opening, calls: calls.filter(call => call.path.includes('user-books')), errors })}`)
    await selectPdfSource(page, 'First original page with selectable source words.')
    await page.getByTestId('lab-dbar-highlight').click()
    await page.locator('.pdf-original__highlight').waitFor()
    for (let i = 0; i < 60 && !calls.some(call => call.path === `/api/user-books/marks/${hex}` && call.method === 'PUT'); i++)
      await page.waitForTimeout(100)
    const markPut = calls.find(call => call.path === `/api/user-books/marks/${hex}` && call.method === 'PUT')
    assert(markPut && JSON.parse(markPut.body).expectedFileId === fileId,
      `selection must sync to the owned PDF generation; set calls: ${JSON.stringify(calls.filter(call => /\/api\/user-books\/(marks|cards)\//.test(call.path)))}`)
    assert.equal(sets.marks.list.length, 1, 'the account copy holds the saved highlight')
    await page.evaluate(({ owner, fileId, hex }) => localStorage.removeItem(`tinct-addbook:pdf-original-marks:${owner}:${fileId}:${hex}`), { owner, fileId, hex })
    await reloadSavedPage()
    await page.locator('.pdf-original__highlight').waitFor({ timeout: 45000 })
    assert(calls.filter(call => call.path === `/api/user-books/marks/${hex}` && call.method === 'GET').length >= 2,
      'the reloaded reader fetched its cloud generation and repainted the highlight')
    if (name === 'chromium') {
      const sourceLine = () => page.locator('.pdf-original__page[data-page="1"] .pdf-original__text').getByText('First original page with selectable source words.')
      const selectSource = () => selectPdfSource(page, 'First original page with selectable source words.')
      const chooseAppearance = async theme => {
        await page.waitForFunction(() => document.querySelector('.pdf-original-reader')?.classList.contains('is-phone') === matchMedia('(max-width:700px)').matches)
        const direct = page.getByRole('button', { name: 'Appearance', exact: true })
        if (await direct.isVisible()) await direct.click()
        else { await page.getByTestId('lab-super').click(); await page.getByTestId('lab-super-row-text').click() }
        await page.getByTestId(`lab-v2-theme-${theme}`).click()
        if (visual) await page.screenshot({ path: path.join(visual, `pdf-appearance-${theme}.png`) })
        await page.getByRole('button', { name: 'Close panel' }).click()
      }
      for (const width of [1440, 1100]) for (const theme of ['light', 'white', 'book', 'dark']) {
        await page.setViewportSize({ width, height: 900 })
        await chooseAppearance(theme)
        await page.locator('.pdf-original__scroll').evaluate(el => { el.scrollTop = 0; el.dispatchEvent(new Event('scroll', { bubbles: true })) })
        await page.locator('.pdf-original__page[data-page="1"][data-ready="true"]').waitFor()
        await page.waitForTimeout(120)
        assert(await page.getByRole('slider', { name: 'Original PDF position' }).isVisible(), 'desktop PDF source minimap is visible')
        assert.equal(await page.locator('.pdf-original__controls').count(), 0, 'page turns belong in the reader footer')
        assert.equal(await page.locator('.lab-header-chapter').innerText(), 'Chapter One', 'header names the current source chapter')
        const paper = await page.evaluate(() => ({ reader: getComputedStyle(document.querySelector('.pdf-original-reader')).backgroundColor, page: getComputedStyle(document.querySelector('.pdf-original__page')).backgroundColor }))
        assert.equal(paper.page, paper.reader, `PDF paper matches reader theme: ${JSON.stringify(paper)}`)
        const furniture = await page.locator('.pdf-original-reader .lab-header').evaluate(header => [...header.querySelectorAll('.lab-v2-library-back,.lab-v2-play,.lab-super')].map(node => {
          const style = getComputedStyle(node)
          return { border: style.borderTopWidth, fill: style.backgroundColor, shadow: style.boxShadow }
        }))
        assert(furniture.every(style => style.border === '0px' && style.fill === 'rgba(0, 0, 0, 0)' && style.shadow === 'none'),
          `PDF desktop header uses unboxed marks on the paper: ${JSON.stringify(furniture)}`)
        if (visual) await page.screenshot({ path: path.join(visual, `pdf-original-${width}-${theme}-source.png`) })
        await selectSource()
        if (theme === 'dark') assert.equal(await sourceLine().evaluate(el => getComputedStyle(el, '::selection').color), 'rgba(0, 0, 0, 0)',
          'native selected text stays transparent so the recolored PDF canvas remains legible')
        const bar = page.getByTestId('lab-desk-bar')
        await bar.waitFor()
        const beforeBar = await bar.boundingBox()
        await page.locator('.pdf-original__scroll').evaluate(el => { el.scrollTop += 40; el.dispatchEvent(new Event('scroll', { bubbles: true })) })
        await page.waitForTimeout(100)
        const afterBar = await bar.boundingBox()
        const selectedBox = await sourceLine().boundingBox()
        // Near the header the bar must flip below the source, rather than keep
        // translating upward into the title. Both placements stay source-bound.
        const sourceGap = afterBar && selectedBox && Math.min(Math.abs(afterBar.y + afterBar.height - selectedBox.y),
          Math.abs(afterBar.y - selectedBox.y - selectedBox.height))
        assert(beforeBar && afterBar && selectedBox && Math.abs(afterBar.y - beforeBar.y) > 1 && sourceGap <= 18,
          `PDF selection toolbar follows source or flips clear of header at ${width}/${theme}: ${JSON.stringify({ beforeBar, afterBar, selectedBox, sourceGap })}`)
        const beforeCard = await page.locator('.pdf-original__scroll').evaluate(el => ({ scroll: el.scrollTop,
          width: el.querySelector('.pdf-original__page[data-page="1"]').getBoundingClientRect().width }))
        await page.getByTestId('lab-dbar-explain').click()
        const card = page.getByTestId('source-margin-item').filter({ has: page.locator('[data-testid="lab-phone-card-body"]') })
        await card.getByText('A grounded local fixture answer.').waitFor()
        await assertNoRepeatedQuote(card)
        await assertNaturalCardBody(card)
        const followHeight = await card.locator('.lab-pcard-follow-input').evaluate(el => el.getBoundingClientRect().height)
        assert(followHeight <= 48, `desktop follow-up starts as a compact field: ${followHeight}`)
        const followStyle = await card.locator('.lab-pcard-follow-box').evaluate(node => { const style = getComputedStyle(node); return { top: style.borderTopWidth, left: style.borderLeftWidth, right: style.borderRightWidth, radius: style.borderRadius, shadow: style.boxShadow } })
        assert(followStyle.top === '0px' && followStyle.left === '0px' && followStyle.right === '0px' && followStyle.radius === '0px' && followStyle.shadow === 'none',
          `PDF desktop follow-up uses the old simple underline: ${JSON.stringify(followStyle)}`)
        const cardBox = await card.boundingBox(), sheetBox = await page.locator('.pdf-original__page[data-page="1"]').boundingBox()
        const afterCard = await page.locator('.pdf-original__scroll').evaluate(el => ({ scroll: el.scrollTop,
          width: el.querySelector('.pdf-original__page[data-page="1"]').getBoundingClientRect().width }))
        assert.deepEqual(afterCard, beforeCard, 'opening a PDF card preserves source position and page breadth')
        assert(cardBox && sheetBox && cardBox.x >= sheetBox.x + sheetBox.width + 8 && cardBox.x + cardBox.width <= width - 15,
          `PDF desktop card owns the reserved right margin without source overlap: ${JSON.stringify({ width, theme, cardBox, sheetBox })}`)
        assert.equal(await page.locator('.lab-pcard-scrim').count(), 0, 'desktop PDF card has no phone scrim')
        if (visual) await page.screenshot({ path: path.join(visual, `pdf-original-${width}-${theme}-card.png`) })
        await page.keyboard.press('Escape')
        const map = page.getByRole('slider', { name: 'Original PDF position' })
        await map.focus(); await page.keyboard.press('ArrowDown')
        await page.locator('[data-testid="pdf-source-progress"][aria-label="Page 2 of 4"]').waitFor()
        await page.keyboard.press('Home')
        await page.locator('[data-testid="pdf-source-progress"][aria-label="Page 1 of 4"]').waitFor()
      }
      for (const theme of ['light', 'white', 'book', 'dark']) {
        await page.setViewportSize({ width: 390, height: 844 })
        await chooseAppearance(theme)
        await page.locator('.pdf-original__scroll').evaluate(el => { el.scrollTop = 0; el.dispatchEvent(new Event('scroll', { bubbles: true })) })
        await page.locator('.pdf-original__page[data-page="1"][data-ready="true"]').waitFor()
        assert.equal(await page.getByRole('slider', { name: 'Original PDF position' }).count(), 0, 'phone PDF has no desktop strip')
        const phoneHeader = await page.locator('.pdf-original-reader .lab-header').boundingBox()
        assert(phoneHeader && phoneHeader.height <= 60, `phone PDF header stays in one row: ${JSON.stringify(phoneHeader)}`)
        if (visual) await page.screenshot({ path: path.join(visual, `pdf-original-phone-${theme}-source.png`) })
        await selectSource()
        await page.getByTestId('lab-pbar-explain').click()
        await page.locator('.lab-pcard-dock').getByText('A grounded local fixture answer.').waitFor()
        assert.equal(await page.locator('.lab-desktop-card').count(), 0, 'phone keeps its bottom card')
        if (visual) await page.screenshot({ path: path.join(visual, `pdf-original-phone-${theme}-card.png`) })
        await page.keyboard.press('Escape')
      }
      await page.setViewportSize({ width: 1100, height: 820 })
      await chooseAppearance('light')
      console.log('chromium: PDF desktop 1440/1100 light/white/book/dark, source-anchored toolbar, stable page/card margin, minimap navigation and phone cards passed')
    }
    await page.locator('.pdf-original__scroll').evaluate(el=>{el.scrollTop=0;el.dispatchEvent(new Event('scroll',{bubbles:true}))})
    const primer=page.locator('[data-testid="pdf-heading-actions"]').first().getByRole('button',{name:'Primer',exact:true})
    await primer.focus();await primer.click()
    await page.getByText('These printed pages introduce an original argument.').waitFor()
    if (visual) await page.screenshot({ path: path.join(visual, 'pdf-original-primer.png') })
    assert.equal(await page.getByText('Key claims').count(), 1, 'structured Primer is rendered as sections')
    assert.equal(await page.getByText('"gist"').count(), 0, 'raw Primer JSON is not displayed')
    await page.keyboard.press('Escape')
    await selectPdfSource(page, 'First original page with selectable source words.')
    await page.getByTestId('lab-dbar-more').click()
    await page.getByRole('menuitem', { name: 'Define' }).click()
    await page.getByText('The terms printed on this original PDF page.').waitFor()
    if (visual) await page.screenshot({ path: path.join(visual, 'pdf-original-define.png') })
    assert.equal(await page.getByText('"description"').count(), 0, 'raw Define JSON is not displayed')
    const companionCalls = calls.filter(call => call.path === '/api/chat').map(call => JSON.parse(call.body).companion)
    assert(companionCalls.some(call => call.intent === 'chapter' && call.context.bookTitle === book.title && call.context.bookAuthor === book.author),
      'unit Primer uses owned display metadata and private page context')
    assert(companionCalls.some(call => call.intent === 'define' && call.context.bookTitle === book.title && call.context.bookAuthor === book.author),
      'selection Define uses owned display metadata')
    // Closing a selection's card ends the selection (Anders, 3 Nov 2026: the selection menu came back after closing an
    // Evaluate): the page's next pointer-up must not report the passage again.
    await page.locator('[data-testid="source-margin-item"][data-open="true"]').first().getByTestId('source-margin-minimise').click()
    await page.locator('.pdf-original__page[data-page="1"] .pdf-original__text').dispatchEvent('mouseup')
    await page.waitForTimeout(400)
    assert.equal(await page.getByTestId('lab-dbar-more').count(), 0, 'closing a selection card does not bring back the selection menu')
    await page.keyboard.press('Escape')
    // The passage stays painted while its question is typed (Anders, 3 Nov 2026), and only while its card is open.
    const sourceTints = () => page.locator('.pdf-original__page[data-page="1"] .pdf-original__highlight').evaluateAll(nodes => nodes.filter(node => getComputedStyle(node).backgroundColor === 'rgba(100, 150, 230, 0.3)').length)
    // Folded cards are taller since they take the open card's type (9 Nov 2026), so revealing the Define card
    // can scroll page 1's passage away; the selection bar only shows for a passage on screen.
    await page.locator('.pdf-original__scroll').evaluate(el=>{el.scrollTop=0;el.dispatchEvent(new Event('scroll',{bubbles:true}))})
    await selectPdfSource(page, 'First original page with selectable source words.')
    await page.getByTestId('lab-dbar-ask').click()
    await page.keyboard.type('What does this page claim?')
    await page.waitForTimeout(200)
    assert(await sourceTints() > 0, 'the asked-about passage stays highlighted while the question is typed')
    if (visual) await page.screenshot({ path: path.join(visual, 'pdf-original-ask-source.png') })
    await page.keyboard.press('Escape')
    await page.waitForTimeout(200)
    assert.equal(await sourceTints(), 0, 'the passage tint ends with its card')
    await page.getByRole('button', { name: 'Listen', exact: true }).click()
    for (let i = 0; i < 30 && !calls.some(call => call.path === '/api/narration/own/ensure'); i++) await page.waitForTimeout(100)
    assert(calls.some(call => call.path === '/api/narration/own/ensure'), 'Grok own-book narration path was requested')
    if (narrationSuccess) {
      await page.locator('.pdf-original__follow').waitFor({ timeout: 15000 })
      await page.evaluate(() => { const audio = window.__fakeAudio.find(item => !item.paused); if (audio) { audio.currentTime = .8; audio.dispatchEvent(new Event('timeupdate')) } })
      await page.locator('.pdf-original__follow').waitFor()
      // Continuous pages already mount page 2 and page 1's follow mark remains
      // until the next request resolves. Wait for the actual page-2 narration,
      // not the presence of either of those already-visible elements.
      const nextNarration = page.waitForRequest(request => new URL(request.url()).pathname === '/api/narration/own/ensure'
        && request.postDataJSON()?.paragraphs?.some(item => item.text.includes('Second original page has its own spoken words.')), { timeout: 15000 })
      await page.evaluate(() => { const audio = window.__fakeAudio.find(item => !item.paused); if (audio) {
        audio.currentTime = audio.duration; audio.ended = true; audio.paused = true
        audio.dispatchEvent(new Event('pause')); audio.dispatchEvent(new Event('ended'))
      } })
      await nextNarration
      await page.locator('.pdf-original__page[data-page="2"] .pdf-original__follow').waitFor({ timeout: 15000 })
      assert(calls.some(call => call.path === '/api/narration/own/ensure'
        && JSON.parse(call.body).paragraphs.some(item => item.text.includes('Second original page has its own spoken words.'))), 'next page requests its own grounded narration')
    } else assert.equal(await page.locator('.pdf-original__follow').count(), 0, 'failed narration does not paint invented word timing')
    await page.getByTestId('lab-super').click()
    await page.getByRole('button', { name: 'Audio settings' }).click()
    await page.getByLabel('Narration speed').selectOption('1.5')
    assert.equal(await page.getByLabel('Narration speed').inputValue(), '1.5')
    if (narrationSuccess) {
      // The header's Play is Pause while a page is heard; the Audio settings panel has its own Pause.
      assert.equal(await page.locator('.pdf-original-reader .lab-header .lab-v2-play').getAttribute('aria-label'), 'Pause', 'header Play is Pause while heard')
      await page.getByRole('dialog', { name: 'Audio settings' }).getByRole('button', { name: 'Pause', exact: true }).click()
      await page.locator('.pdf-original-reader .lab-header .lab-v2-play[aria-label="Listen"]').waitFor()
    }
    assert.equal(await page.evaluate(() => window.__speechCalls), 0, 'browser speech voice was not touched')
    await page.getByRole('button', { name: 'Close panel' }).click()
    await page.getByTestId('lab-super').click()
    await page.getByRole('button', { name: 'Talk', exact: true }).click()
    await page.getByTestId('pdf-original-talk').waitFor()
    await page.getByRole('button', { name: 'Start Talk' }).waitFor()
    assert.equal(calls.some(call => call.path === '/api/voice-session'), false, 'Talk does not start without a deliberate tap')
    await page.getByRole('button', { name: 'Start Talk' }).click()
    for (let i = 0; i < 40 && !calls.some(call => call.path === '/api/voice-session'); i++) await page.waitForTimeout(100)
    assert(calls.some(call => call.path === '/api/voice-session'), 'Talk starts only on the deliberate reader tap')
    if (narrationSuccess) {
      await page.waitForFunction(() => window.__voiceSockets[0]?.sent.some(item => item.type === 'session.update'))
      const session = await page.evaluate(() => ({ url: window.__voiceSockets[0].url,
        protocol: window.__voiceSockets[0].protocols[0], update: window.__voiceSockets[0].sent.find(item => item.type === 'session.update') }))
      assert(session.url.startsWith(origin.replace(/^http/, 'ws') + '/api/voice-relay'), 'synthetic Talk socket stays same-origin')
      assert.equal(session.protocol, 'tinct-ticket.synthetic-ticket')
      assert(session.update.session.instructions.includes(book.title) && session.update.session.instructions.includes(book.author), 'Talk uses owned display metadata')
      assert(session.update.session.instructions.includes('Second original page has its own spoken words.'), 'Talk receives only actual current page source text')
      assert(!session.update.session.instructions.includes(hex), 'private file hash is absent from the voice prompt')
      await page.evaluate(() => { const socket = window.__voiceSockets[0]
        socket.emit({ type: 'input_audio_buffer.speech_started' })
        socket.emit({ type: 'input_audio_buffer.speech_stopped' })
        socket.emit({ type: 'conversation.item.input_audio_transcription.completed', transcript: 'What is printed on this page?' })
        socket.emit({ type: 'response.created', response: { id: 'fixture-answer' } })
        socket.emit({ type: 'response.output_audio_transcript.delta', delta: 'The printed source has its own words.' })
        socket.emit({ type: 'response.done', response: { id: 'fixture-answer', status: 'completed' } })
      })
      await page.getByText('What is printed on this page?').waitFor()
      await page.getByText('The printed source has its own words.').waitFor()
    } else await page.getByText('Sign in to use Talk.').waitFor()
    await page.getByRole('button', { name: 'End Talk' }).click()
    if (narrationSuccess) {
      await reloadSavedPage()
      await page.getByText('Second original page has its own spoken words.').waitFor()
      await openNotebook()
      await page.getByText('What is printed on this page?').waitFor()
      await page.getByText('The printed source has its own words.').waitFor()
      await page.getByText('Saved on this device').waitFor()
      await page.getByRole('button', { name: 'Close panel' }).click()
    }
    if (visual) {
      await openNotebook()
      await page.locator('.pdf-original-reader__notebook').getByText('These printed pages introduce an original argument.', { exact: true }).waitFor()
      await page.screenshot({ path: path.join(visual, 'pdf-original-notebook.png') })
      await page.getByRole('button', { name: 'Close panel' }).click()
    }
    if (!narrationSuccess) {
      await page.getByRole('button', { name: 'Contents', exact: true }).click()
      await page.getByLabel('Go to page', { exact: true }).fill('2')
      await page.getByRole('button', { name: 'Go', exact: true }).click()
    }
    // Preserve the approved phone after-unit Recap/Quiz/Note contract; source-heading desktop actions are covered separately.
    await page.setViewportSize({ width: 390, height: 844 })
    await page.getByText('Second original page has its own spoken words.').waitFor()
    await finishOriginalPage(2)
    const after = page.getByRole('complementary', { name: 'After Chapter One' })
    await after.waitFor()
    await after.getByRole('button', { name: 'Summary' }).click()
    await page.locator('[data-testid="lab-phone-card-body"]:visible').getByText('A grounded local fixture answer.', { exact: false }).waitFor()
    // An AI card shows only its answer (30 Oct 2026): no source-range line, no You/Tinct labels.
    assert.equal(await page.locator('[data-testid="lab-phone-card-body"]:visible').getByText('Source · Original PDF pages', { exact: false }).count(), 0)
    const recapCall = calls.filter(call => call.path === '/api/chat').map(call => JSON.parse(call.body))
      .find(call => call.messages?.[0]?.content === 'Summarize Chapter One.')
    assert(recapCall, 'finished unit sends an actual Recap request')
    assert.deepEqual(recapCall.companion.context.pages, [
      { n: 1, text: 'Chapter One  First original page with selectable source words.' },
      { n: 2, text: 'Second original page has its own spoken words.' },
    ], 'Recap carries complete cited source pages 1 and 2, not only the current page')
    assert.equal(recapCall.companion.context.pageNumber, 2)
    for (let i = 0; i < 60 && !sets.cards.list.some(item => item.data?.action === 'recap' && item.data?.source?.to === 2); i++) await page.waitForTimeout(100)
    assert(sets.cards.list.some(item => item.data?.action === 'recap' && item.data?.source?.from === 1 && item.data?.source?.to === 2),
      'the account copy saves a multi-page source range')
    await reloadSavedPage()
    await page.getByText('Second original page has its own spoken words.').waitFor()
    await openNotebook()
    const recapEntry = page.locator('.pdf-original-reader__saved').filter({ hasText: 'Summarize Chapter One.' }).first()
    await recapEntry.getByText('Source · Original PDF pages 1–2').waitFor()
    await recapEntry.getByRole('button', { name: 'Original PDF page 2 · recap' }).click()
    await page.getByLabel('Follow up').fill('What links these two pages?')
    const followBefore = calls.filter(call => call.path === '/api/chat').length
    await page.getByTestId('lab-phone-card-send').click()
    await page.getByText('The first printed page leads into the second original page.').waitFor()
    const followCalls = calls.filter(call => call.path === '/api/chat').slice(followBefore).map(call => JSON.parse(call.body))
    assert.equal(followCalls.length, 1, 'one saved-card follow-up request')
    assert.deepEqual(followCalls[0].companion.context.pages, recapCall.companion.context.pages,
      'saved multi-page follow-up rehydrates the full exact cited source')
    assert.deepEqual(followCalls[0].messages.map(turn => turn.content), [
      'Summarize Chapter One.', 'A grounded local fixture answer.', 'What links these two pages?',
    ], 'follow-up retains ordered saved context without dropping the original answer')
    await page.keyboard.press('Escape')
    await finishOriginalPage(2)
    await after.getByRole('button', { name: 'Quiz me' }).click()
    await page.getByTestId('lab-phone-quiz-question').getByText('Which page has its own spoken words?').waitFor()
    const quizCall = calls.filter(call => call.path === '/api/chat').map(call => JSON.parse(call.body)).find(call => call.companion?.intent === 'quiz')
    assert.deepEqual(quizCall?.companion.context.pages, recapCall.companion.context.pages, 'unit Quiz uses both exact pages')
    // Its only question shown: the score at once, saved then (13 Nov 2026: no "See your score").
    await page.getByTestId('lab-phone-quiz-show').click()
    await page.getByTestId('lab-phone-quiz-score').waitFor()
    for (let i = 0; i < 60 && !sets.cards.list.some(item => item.data?.action === 'quiz' && item.data?.source?.to === 2); i++) await page.waitForTimeout(100)
    assert(sets.cards.list.some(item => item.data?.action === 'quiz' && item.data?.source?.from === 1 && item.data?.source?.to === 2),
      'completed Quiz saves one complete-unit card')
    await page.keyboard.press('Escape')
    await after.getByRole('button', { name: 'Note' }).click()
    await page.getByLabel('Your note on this section').fill('A thought about both printed pages.')
    await page.getByRole('button', { name: 'Save note' }).click()
    // Save closes the phone editor; verify the durable note below and its visible Notebook round trip after reload.
    for (let i = 0; i < 60 && !sets.cards.list.some(item => item.data?.action === 'note' && item.data?.source?.to === 2); i++) await page.waitForTimeout(100)
    assert(sets.cards.list.some(item => item.data?.action === 'note' && item.data?.source?.from === 1 && item.data?.source?.to === 2),
      'after-unit Note saves the complete source range')
    await reloadSavedPage()
    await page.getByText('Second original page has its own spoken words.').waitFor()
    await openNotebook()
    for (const fragment of ['What links these two pages?', 'The first printed page leads into the second original page.',
      'Which page has its own spoken words?', 'A thought about both printed pages.'])
      await page.locator('.pdf-original-reader__notebook').getByText(fragment, { exact: false }).first().waitFor()
    assert((await page.locator('.pdf-original-reader__saved').filter({ hasText: 'Source · Original PDF pages 1–2' }).count()) >= 3,
      'Recap, Quiz and Note retain their complete page range after reload')
    await page.getByRole('button', { name: 'Close panel' }).click()
    // A saved card can predate a scan/recovery failure. The follow-up must
    // re-read every cited page before contacting a provider, never silently
    // treat the two surviving text pages as a complete three-page answer.
    const recap = sets.cards.list.find(item => item.data?.action === 'recap' && item.data?.source?.to === 2)
    assert(recap, 'a real saved Recap supplies the owned card shape')
    // Rich inline answers used to inherit the header's flex layout and become narrow columns.
    const notebookAnswer = structuredClone(recap)
    notebookAnswer.id = 'notebooklayoutregression'
    notebookAnswer.kind = 'factcheck'
    delete notebookAnswer.data
    delete notebookAnswer.pageOnly
    notebookAnswer.rects = [[notebookAnswer.page, .1, .2, .3, .04]]
    notebookAnswer.text = 'A longer quoted passage should remain secondary to the saved response. '.repeat(5)
    notebookAnswer.turns = [{ role: 'assistant', content: '**Partly holds.** A readable answer flows across the full Notebook width, including [a source](https://example.com/source) and the explanation that follows. '.repeat(5) }]
    notebookAnswer.u = Date.now() + 20
    assert.match(notebookAnswer.id, /^[0-9a-z]{4,32}$/, 'fixture uses the persisted card ID contract')
    sets.cards.list.push(notebookAnswer); sets.cards.rev++
    await reloadSavedPage()
    await page.getByText('Second original page has its own spoken words.').waitFor()
    for (const width of [1100, 390]) {
      await page.setViewportSize({ width, height: 844 })
      await page.locator(`.pdf-original-reader.${width < 700 ? 'is-phone' : 'is-desktop'}`).waitFor()
      const appearance = page.getByRole('button', { name: 'Appearance', exact: true })
      if (await appearance.isVisible()) await appearance.click()
      else { await page.getByTestId('lab-super').click(); await page.getByTestId('lab-super-row-text').click() }
      await page.getByTestId('lab-v2-theme-dark').click()
      await page.getByRole('button', { name: 'Close panel' }).click()
      await openNotebook()
      const entry = page.locator('.pdf-original-reader__saved').filter({ hasText: 'A readable answer flows' })
      await entry.waitFor()
      await entry.locator('.pdf-original-reader__saved-head').scrollIntoViewIfNeeded()
      const geometry = await entry.evaluate(el => {
        const turn = el.querySelector('.pdf-original-reader__saved-turn'), quote = el.querySelector('blockquote')
        return { display: getComputedStyle(turn).display, width: turn.getBoundingClientRect().width,
          available: el.clientWidth, overflow: turn.scrollWidth > turn.clientWidth + 1,
          answerFont: parseFloat(getComputedStyle(turn).fontSize), quoteFont: parseFloat(getComputedStyle(quote).fontSize),
          boldDisplay: getComputedStyle(turn.querySelector('strong')).display }
      })
      assert.equal(geometry.display, 'block', 'Notebook answers must use continuous text flow')
      assert(geometry.width >= geometry.available * .95 && !geometry.overflow, JSON.stringify(geometry))
      assert.equal(geometry.boldDisplay, 'inline', 'bold text must stay inside the answer line')
      assert(geometry.quoteFont < geometry.answerFont, 'source quotation is secondary to answer')
      const output = path.resolve('artifacts/pdf-notebook')
      await fs.mkdir(output, { recursive: true })
      await page.screenshot({ path: path.join(output, `${name}-${width}.png`) })
      await page.getByRole('button', { name: 'Close panel' }).click()
    }
    const missing = structuredClone(recap)
    missing.id = 'missingpagecard'
    missing.u = Date.now() + 10
    missing.data.unit.to = 3
    missing.data.source.to = 3
    missing.turns = [{ role: 'user', content: 'Summarize every page.' }, { role: 'assistant', content: 'Saved answer with missing page.' }]
    sets.cards.list.push(missing); sets.cards.rev++
    await reloadSavedPage()
    await page.getByText('Second original page has its own spoken words.').waitFor()
    await openNotebook()
    const missingEntry = page.locator('.pdf-original-reader__saved').filter({ hasText: 'Saved answer with missing page.' })
    await missingEntry.waitFor()
    console.log('missing-page notebook entry', await missingEntry.innerText())
    const missingLink = missingEntry.locator('.pdf-original-reader__saved-head > button').first()
    assert.match(await missingLink.innerText(), /^Original PDF page \d+ · recap$/i)
    await missingLink.click()
    await page.getByLabel('Follow up').fill('What about the scanned page?')
    const missingBefore = calls.filter(call => call.path === '/api/chat').length
    await page.getByTestId('lab-phone-card-send').click()
    await page.getByText('The full source for this saved answer is unavailable. This follow-up was not sent.').waitFor()
    assert.equal(calls.filter(call => call.path === '/api/chat').length, missingBefore, 'missing cited page blocks provider call')
    assert.equal(missing.turns.length, 2, 'failed follow-up does not append an invented saved answer')
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Next PDF page' }).click()
    await page.getByText('Page 3 of 4', { exact: true }).waitFor()
    assert.equal(await page.locator('.pdf-original__page[data-page="3"] .pdf-original__text span').count(), 0, 'scan remains viewable without invented prose')
    assert.deepEqual(errors, [], 'no uncaught reader error')
    assert.deepEqual(denied, [], 'no external request escaped the fixture')
    if (visual) await fs.rm(path.join(visual, 'pdf-original-failure.png'), { force: true })
    console.log(`${name}: routed PDF, full-page Recap/Quiz/Note, saved cited follow-up/Notebook, ${narrationSuccess ? 'page-follow and saved Talk turn' : 'audio and Talk token failures'}, speed and scan passed`)
  } catch (error) {
    if (visual) await page.screenshot({ path: path.join(visual, 'pdf-original-failure.png') }).catch(() => {})
    throw error
  } finally { await context.close(); await browser.close() }
}
try {
  if(process.env.PDF_FRESH_DISCOVERY==='1') {
    await run('chromium-fresh-discovery',chromium,false,freshDiscoveryBytes)
    if(process.env.PDF_ORIGINAL_WEBKIT==='1')await run('webkit-fresh-discovery',webkit,false,freshDiscoveryBytes)
  }
  else if (process.env.PDF_CONVERSION_PARITY === '1') { await run('chromium-conversion',chromium,false,conversionBytes); await run('chromium-conversion-scan',chromium,false,conversionScanBytes) }
  else if (process.env.PDF_SOURCE_PARITY === '1') { await run('chromium-parity', chromium, false, parityBytes); await run('chromium-parity-new', chromium, false, parityBytes) }
  else {
  await run('chromium', chromium)
  await run('chromium-success', chromium, true)
  await run('chromium-dense', chromium, false, denseBytes)
  if (process.env.PDF_ORIGINAL_WEBKIT === '1') {
    await run('webkit', webkit); await run('webkit-success', webkit, true)
    await run('webkit-dense', webkit, false, denseBytes)
  }
  }
} finally { await new Promise(resolve => server.close(resolve)) }
