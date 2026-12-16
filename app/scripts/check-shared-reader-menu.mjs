// Private shared-reader selection controls, run against a local Vite server.
// All API/provider traffic is mocked; the browser is isolated and muted.
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'
import readerMode from './lib/readerMode.cjs'

// Old or new reader (lib/readerMode.cjs). The new reader's selection bar (nr-selection-bar), More (nr-more,
// DESIGN-RULES.md 11.2) and cards (nr-card) carry the same contract; "Quiz me" in a book is removed (§ 14).
const NEW_READER = readerMode.newReaderChecks()

const origin = process.env.TINCT_ORIGIN || 'http://127.0.0.1:3001'
const expectedBundle = process.env.TINCT_EXPECTED_BUNDLE || ''
const output = 'artifacts/shared-reader-menu'
await fs.mkdir(output, { recursive: true })
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio', '--autoplay-policy=user-gesture-required'] }))

async function open(theme, phone = false) {
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, hasTouch: phone, serviceWorkers: 'block', reducedMotion: 'reduce' })
  const page = await context.newPage()
  const chats = [], errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.origin !== origin) return route.abort()
    if (expectedBundle && url.pathname === '/reader') {
      const response = await route.fetch()
      const html = await response.text()
      const actual = [...html.matchAll(/\/assets\/index-[\w-]+\.js/g)].map(match => match[0])
      if (response.status() !== 200 || actual.length !== 1 || actual[0] !== expectedBundle) {
        console.error(`Menu reader document serves ${JSON.stringify(actual)}, expected ${expectedBundle}`)
        return route.abort('failed')
      }
      return route.fulfill({ response })
    }
    if (expectedBundle && /^\/assets\/index-[\w-]+\.js$/.test(url.pathname) && url.pathname !== expectedBundle) return route.abort('failed')
    if (url.pathname === '/api/lab-chat' || url.pathname === '/api/chat') {
      const request = route.request().postDataJSON()
      chats.push(request)
      const answer = request.companion?.intent === 'quiz'
        ? JSON.stringify({ ideas: ['one'], thesis: 'a local fixture', questions: [1, 2, 3, 4].map(n => ({ idea: 0, q: `Local passage question ${n}?`, answer: 'A local answer', why: '', cite: '' })) })
        : 'A local fixture answer.'
      return route.fulfill({ contentType: 'text/event-stream', body: `data: ${JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text: answer } })}\n\ndata: {"type":"message_stop"}\n\n` })
    }
    if (url.pathname.startsWith('/api/')) return route.fulfill({ status: 404, json: {} })
    return route.continue()
  })
  await page.addInitScript(value => {
    localStorage.setItem('tinct-lab-prefs', JSON.stringify({ fontFamily: 'garamond', fontSize: 1.0, fontSizeExplicit: true, theme: value, compareOpen: false }))
  }, theme)
  await page.goto(`${origin}/reader?book=frankenstein&sharedReader=1${phone ? '&layout=phone' : '&view=two-page'}`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.querySelector('.lab')?.dataset.readerReady === 'true', null, { timeout: 45000 })
  await page.evaluate(() => document.fonts.ready)
  if (await page.getByTestId('lab-chapter-cover').isVisible().catch(() => false)) await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(400)
  assert.equal(await page.locator('.lab').getAttribute('data-shared-reader'), 'true')
  return { context, page, chats, errors }
}

async function select(page) {
  const words = page.locator('[data-testid="lab-word"]:visible')
  await words.nth(18).waitFor()
  const first = await words.nth(5).boundingBox(), last = await words.nth(18).boundingBox()
  assert(first && last)
  await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2)
  await page.mouse.down()
  await page.mouse.move(last.x + last.width / 2, last.y + last.height / 2, { steps: 12 })
  await page.mouse.up()
  await page.locator(NEW_READER ? '[data-testid="nr-selection-bar"]' : '.selection-popup, [data-testid="lab-phone-bar"]').first().waitFor()
}

// WCAG contrast of the bar's text on its own surface (the new bar's colours are the theme's tokens, compared frame by
// frame in verify's new-reader job; here: legible in every theme).
const contrast = (a, b) => {
  const lum = rgb => { const [r, g, b] = rgb.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map(v => v / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}
const barColours = bar => bar.evaluate(node => {
  const button = node.querySelector('[data-testid="nr-selection-ask"]') || node
  let surface = node, background = getComputedStyle(node).backgroundColor
  while (surface && /rgba\(0, 0, 0, 0\)|transparent/.test(background)) { surface = surface.parentElement; background = surface ? getComputedStyle(surface).backgroundColor : 'rgb(255, 255, 255)' }
  return [background, getComputedStyle(button).color]
})

async function newReaderMenu() {
  for (const theme of ['light', 'book', 'dark']) {
    const { context, page, chats, errors } = await open(theme)
    try {
      const passage = (await page.locator('[data-testid="lab-word"]:visible').evaluateAll(nodes => nodes.slice(5, 19).map(node => node.textContent.trim()))).filter(Boolean)
      await select(page)
      const bar = page.locator('[data-testid="nr-selection-bar"]:visible').first()
      const [background, ink] = await barColours(bar)
      assert(contrast(background, ink) >= 4.5, `${theme}: the bar's text is legible (${ink} on ${background})`)
      await page.waitForTimeout(200)
      await page.screenshot({ path: `${output}/nr-desktop-${theme}.png` })
      // More by keyboard: its first row takes focus, the arrows move, Escape closes More and leaves the bar.
      await page.getByTestId('nr-selection-more').click()
      await page.getByTestId('nr-more').first().waitFor()
      // More takes focus on its first row, as the old reader's did (NrMoreList.tsx means to; on 16 Dec 2026 it did not,
      // by pointer or keyboard: an R1 blocker, SWITCH-OVER-PLAN-2026-12-16.md § 2).
      await page.waitForFunction(() => document.activeElement?.getAttribute('role') === 'menuitem', null, { timeout: 5000 }).catch(async error => {
        console.log('MORE_FOCUS', JSON.stringify(await page.evaluate(() => ({ active: document.activeElement?.outerHTML.slice(0, 200) }))))
        throw new Error('More does not take focus on its first row', { cause: error })
      })
      await page.keyboard.press('ArrowDown')
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('role')), 'menuitem')
      assert.equal(await page.locator('[data-testid="nr-more-row"][data-row="quiz"]').count(), 0, 'no Quiz me in a book (DESIGN-RULES.md § 14)')
      await page.keyboard.press('Escape')
      assert.equal(await page.locator('[data-testid="nr-more"]:visible').count(), 0)
      await page.waitForTimeout(200)
      assert.equal(await page.locator('[data-testid="nr-selection-bar"]:visible').count(), 1, 'Escape in More keeps the selection bar')
      // Ask composes in place: immediate typing keeps every character; Escape closes it; a sent question is one request
      // carrying the passage, and it lands beside the passage (F103), never as a duplicate passage card.
      await page.getByTestId('nr-selection-ask').click()
      const field = page.locator('textarea[data-testid="nr-card-input"]:visible').first()
      await field.waitFor()
      await page.keyboard.type('Why does this happen?')
      assert.equal(await field.inputValue(), 'Why does this happen?', 'immediate typing retains every character')
      await page.screenshot({ path: `${output}/nr-desktop-${theme}-ask.png` })
      await page.keyboard.press('Escape')
      await field.waitFor({ state: 'hidden' })
      await page.keyboard.press('Escape')
      await select(page)
      await page.getByTestId('nr-selection-ask').click()
      await field.fill('Why does this happen?')
      const questionResponse = page.waitForResponse(response => /\/api\/(?:lab-chat|chat)$/.test(new URL(response.url()).pathname) && (response.request().postData() || '').includes('Why does this happen?'))
      await field.press('Enter')
      await questionResponse
      await page.waitForTimeout(500)
      const questionRequests = chats.filter(body => JSON.stringify(body).includes('Why does this happen?'))
      assert.equal(questionRequests.length, 1, 'Ask sends one question request')
      const sent = JSON.stringify(questionRequests[0])
      for (const word of passage.slice(0, 4)) assert(sent.includes(word.replace(/[^\p{L}\p{N}'’-]/gu, '')), `Ask carries selected word ${word}`)
      assert.equal(await page.locator('[data-testid="nr-card"][data-kind="ask"]:visible').count() <= 1, true, 'one Ask card')
      assert.deepEqual(errors, [])
    } finally { await context.close() }
  }
  // The route's initial desktop hint must not freeze phone selection routing.
  {
    const { context, page, errors } = await open('light')
    try {
      await page.setViewportSize({ width: 390, height: 844 })
      await page.waitForFunction(() => document.querySelector('.lab')?.getAttribute('data-nr-layout') === 'phone', null, { timeout: 15000 })
      await select(page)
      await page.keyboard.press('Escape')
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.waitForFunction(() => document.querySelector('.lab')?.getAttribute('data-nr-layout') !== 'phone', null, { timeout: 15000 })
      await page.waitForTimeout(600)
      await select(page)
      assert.deepEqual(errors, [])
    } finally { await context.close() }
  }
  for (const theme of ['light', 'book', 'dark', 'eink']) {
    const { context, page, errors } = await open(theme === 'eink' ? 'light' : theme, true)
    try {
      if (theme === 'eink') await page.evaluate(() => { document.documentElement.dataset.eink = 'true' })
      await select(page)
      const bar = page.locator('[data-testid="nr-selection-bar"]:visible').first()
      const [background, ink] = await barColours(bar)
      assert(contrast(background, ink) >= 4.5, `phone ${theme}: the bar's text is legible (${ink} on ${background})`)
      for (const id of ['ask', 'explain', 'simplify', 'more', 'highlight', 'note']) assert.equal(await bar.getByTestId(`nr-selection-${id}`).count(), 1, `phone ${theme}: ${id}`)
      const barBox = await bar.boundingBox()
      assert(barBox && barBox.x >= 0 && barBox.x + barBox.width <= 390, 'phone selection controls fit the viewport')
      await page.getByTestId('nr-selection-more').click()
      await page.getByTestId('nr-more').first().waitFor()
      const rows = await page.locator('[data-testid="nr-more-row"]:visible').evaluateAll(nodes => nodes.map(node => node.dataset.row))
      // Rule 11.2: one fixed list; Define is left out for more than one word, Show page for anything but an own PDF;
      // "Quiz me" is not in it (§ 14).
      assert.deepEqual(rows, ['evaluate', 'counterpoint', 'copy', 'share-image'], `phone ${theme}: More rows ${JSON.stringify(rows)}`)
      await page.waitForTimeout(200)
      await page.screenshot({ path: `${output}/nr-phone-${theme}.png` })
      await page.keyboard.press('Escape')
      await page.getByTestId('nr-selection-explain').click()
      const answer = page.locator('[data-testid="nr-card"] [data-testid="nr-card-answer"]').first()
      await answer.waitFor()
      await page.waitForFunction(() => /local fixture answer/i.test(document.querySelector('[data-testid="nr-card"] [data-testid="nr-card-answer"]')?.textContent || ''), null, { timeout: 15000 })
      assert.equal(await page.locator('[data-testid="nr-card"]:visible').count(), 1, 'Explain opens one card')
      const cardBox = await page.locator('[data-testid="nr-card"]:visible').first().boundingBox()
      assert(cardBox && cardBox.x >= 0 && cardBox.x + cardBox.width <= 391 && cardBox.y + cardBox.height <= 845, 'answer card stays on screen')
      await page.screenshot({ path: `${output}/nr-phone-${theme}-explain.png` })
      assert.deepEqual(errors, [])
    } finally { await context.close() }
  }
  console.log(`Shared reader menu browser check passed (new reader): three desktop themes, More keyboard, Ask typing and one request, phone bar and More in four looks, Explain card. Screenshots: ${output}`)
}

try {
  if (NEW_READER) await newReaderMenu()
  else {
  for (const [theme, colors] of Object.entries({ light: ['rgb(37, 37, 37)', 'rgb(244, 242, 237)'], book: ['rgb(56, 42, 32)', 'rgb(242, 229, 206)'], dark: ['rgb(54, 52, 49)', 'rgb(243, 238, 229)'] })) {
    const { context, page, chats, errors } = await open(theme)
    try {
      await select(page)
      const bar = page.getByTestId('lab-desk-bar')
      await bar.waitFor()
      const selectedWords = await page.locator('.lab-hearing-word.is-selecting').allTextContents()
      assert(selectedWords.length >= 4)
      const actual = await bar.evaluate(node => { const style = getComputedStyle(node); return [style.backgroundColor, style.color, style.borderWidth] })
      assert.deepEqual(actual.slice(0, 2), colors, theme)
      assert.equal(actual[2], '1px')
      await page.waitForTimeout(200)
      await page.screenshot({ path: `${output}/desktop-${theme}.png` })
      await page.getByTestId('lab-dbar-more').click()
      await page.getByRole('menuitem', { name: /Quiz me/ }).waitFor()
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('role')), 'menuitem')
      await page.keyboard.press('ArrowDown')
      await page.keyboard.press('Escape')
      assert.equal(await page.getByTestId('lab-desk-more').count(), 0)
      assert.equal(await bar.count(), 1)
      await page.getByTestId('lab-dbar-more').click()
      await page.getByRole('menuitem', { name: /Quiz me/ }).click()
      const card = page.locator('.lab-desktop-card .lab-pcard-body')
      await card.waitFor()
      await page.getByTestId('lab-phone-quiz-question').waitFor()
      assert.match(await page.getByTestId('lab-phone-quiz-question').textContent(), /Local passage question 1/)
      const cardBox = await page.locator('.lab-pcard').boundingBox()
      assert(cardBox && cardBox.width <= 442 && cardBox.x >= 0 && cardBox.x + cardBox.width <= 1441, `desktop Quiz card stays contained: ${JSON.stringify(cardBox)}`)
      await page.screenshot({ path: `${output}/desktop-${theme}-quiz.png` })
      await page.keyboard.press('Escape')
      await page.locator('.lab-pcard').waitFor({ state: 'hidden' })
      await select(page)
      await page.getByTestId('lab-dbar-ask').click()
      const askCard = page.locator('.lab-desktop-card[data-kind="ask"]')
      const field = page.getByTestId('lab-dbar-ask-field')
      await field.waitFor()
      assert.equal(await askCard.count(), 0, 'desktop Ask composes in place before sending')
      await page.keyboard.type('Why does this happen?')
      assert.equal(await field.inputValue(), 'Why does this happen?', 'immediate typing retains every character')
      await page.screenshot({ path: `${output}/desktop-${theme}-ask.png` })
      await page.keyboard.press('Escape')
      await field.waitFor({state:'hidden'})
      await page.getByTestId('lab-dbar-ask').click()
      await field.fill('Why does this happen?')
      const questionResponse = page.waitForResponse(response => /\/api\/(?:lab-chat|chat)$/.test(new URL(response.url()).pathname) && (response.request().postData() || '').includes('Why does this happen?'))
      if (theme === 'light') await field.press('Enter')
      else await page.getByRole('button', {name:'Send question',exact:true}).click()
      await questionResponse
      await page.getByTestId('lab-ask-pane').waitFor()
      const questionRequests = chats.filter(body => JSON.stringify(body).includes('Why does this happen?'))
      assert.equal(questionRequests.length, 1, 'Ask sends one question request alongside the earlier Quiz request')
      const sent = JSON.stringify(questionRequests[0])
      assert(sent.includes('[The reader highlighted this passage:'), 'Ask includes a quoted selected passage')
      for (const word of selectedWords.slice(0, 4)) assert(sent.includes(word.trim()), `Ask carries selected word ${word}`)
      assert.equal(await page.locator('.lab-desktop-card[data-kind="ask"]').count(), 0, 'Ask opens Chat without a duplicate passage card')
      assert.equal(await page.getByTestId('lab-ask-turn-user').filter({hasText:'Why does this happen?'}).count(), 1, 'the submitted question appears once in Chat')
      assert.deepEqual(errors, [])
    } finally { await context.close() }
  }
  // The route's initial desktop hint must not freeze phone selection routing.
  {
    const { context, page, errors } = await open('light')
    try {
      await page.setViewportSize({ width: 390, height: 844 })
      await page.waitForFunction(() => document.querySelector('.lab')?.classList.contains('is-margin-phone'))
      await select(page)
      await page.getByTestId('lab-phone-bar').waitFor()
      assert.equal(await page.locator('.selection-popup').count(), 0)
      await page.keyboard.press('Escape')
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.waitForFunction(() => !document.querySelector('.lab')?.classList.contains('is-margin-phone'))
      await select(page)
      await page.getByTestId('lab-desk-bar').waitFor()
      assert.equal(await page.getByTestId('lab-phone-bar').count(), 0)
      assert.deepEqual(errors, [])
    } finally { await context.close() }
  }
  for (const theme of ['light', 'book', 'dark', 'eink']) {
    const { context, page, errors } = await open(theme === 'eink' ? 'light' : theme, true)
    try {
      if (theme === 'eink') await page.evaluate(() => { document.documentElement.dataset.eink = 'true' })
      await select(page)
      const popup = page.getByTestId('lab-phone-bar')
      await popup.waitFor()
      const styles = await popup.evaluate(node => { const s = getComputedStyle(node); return [s.backgroundColor, s.color, s.boxShadow] })
      const colors = theme === 'eink' ? ['rgb(17, 17, 17)', 'rgb(255, 255, 255)']
        : { light: ['rgb(37, 37, 37)', 'rgb(244, 242, 237)'], book: ['rgb(56, 42, 32)', 'rgb(242, 229, 206)'], dark: ['rgb(54, 52, 49)', 'rgb(243, 238, 229)'] }[theme]
      assert.deepEqual(styles.slice(0, 2), colors)
      if (theme === 'eink') assert.equal(styles[2], 'none')
      for (const name of ['Ask', 'Explain', 'Simplify', 'More', 'Add note']) assert.equal(await popup.getByRole('button', { name, exact: true }).count(), 1)
      assert.equal(await page.locator('.selection-popup').count(), 0, 'phone uses the original compact Margin bar')
      const barBox = await popup.boundingBox()
      assert(barBox && barBox.x >= 0 && barBox.x + barBox.width <= 390, 'phone selection controls fit the viewport')
      await popup.getByRole('button', { name: 'More', exact: true }).click()
      for (const name of ['Evaluate', 'Counterpoint', 'Quiz me', 'Copy']) assert.equal(await page.getByRole('menuitem', { name, exact: true }).count(), 1)
      assert.equal(await page.getByRole('menuitem', { name: 'Define', exact: true }).count(), 0, 'no Define in •••: a tap defines a word')
      await page.waitForTimeout(200)
      await page.screenshot({ path: `${output}/phone-${theme}.png` })
      await popup.getByRole('button', { name: 'More', exact: true }).click()
      await popup.getByRole('button', { name: 'Explain', exact: true }).click()
      await page.getByTestId('lab-phone-card-answer').waitFor()
      assert.match(await page.getByTestId('lab-phone-card-answer').innerText(), /local fixture answer/i)
      assert.equal(await page.locator('.lab-pcard').count(), 1, 'Explain opens one shared bottom card')
      const cardBox = await page.locator('.lab-pcard').boundingBox()
      assert(cardBox && cardBox.x >= 0 && cardBox.x + cardBox.width <= 391 && cardBox.y + cardBox.height <= 845, 'answer card stays on screen')
      await page.screenshot({ path: `${output}/phone-${theme}-explain.png` })
      assert.deepEqual(errors, [])
    } finally { await context.close() }
  }
  console.log(`Shared reader menu browser check passed: three desktop themes, Ask/Escape/submit/context, More keyboard, contained Quiz cards, four phone looks. Screenshots: ${output}`)
  }
} finally { await browser.close() }
