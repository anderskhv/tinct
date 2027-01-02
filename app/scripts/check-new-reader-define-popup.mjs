#!/usr/bin/env node
/**
 * Define as a pop-up in Scroll (Anders, 1 Jan 2027, approved mockup "Define as a pop-up in Scroll").
 *
 * Built dist on 127.0.0.1, every other host stubbed, the AI route answered here with a canned definition and a canned
 * answer (nothing reaches a model). Genesis 2 in the King James; a word is clicked.
 *
 *   D1  In Scroll on a desktop a click on a word opens a small pop-up under that word, in the text column: 380 wide,
 *       the word at 21px, its part of speech beside it ("noun": smaller, italic, grey, not the definition's first
 *       word), the meaning at 17px in EB Garamond, a field "Ask about this word", the label "Define". No scroll area
 *       inside it, nothing in capitals or mono, readable in the theme.
 *   D2  Escape, ×, and a click elsewhere each close it and leave nothing: no card, no line in the margin, nothing kept.
 *   D3  A question sent from it makes one request and turns it into a card in the margin beside the word's line: the
 *       word, its part of speech, the meaning, the question with a rule at its left, the answer, "Ask a follow-up" and
 *       the bin. The definition is not asked for again.
 *   D4  That card is kept: closed, its line stays in the margin; after a reload the line is still there and opens the
 *       card again with the word, the meaning, the question and the answer.
 *   D5  The bin removes it, and its line.
 *   D6  The reader's place (first word on screen, every word's box, the scroll offset) is the same throughout.
 *   Elsewhere Define is as it was: a card at the word on a page (Book, the 3D book, the iPad upright), never kept.
 *
 * Scroll at 1280, 1440 and 1920, Scroll on the 3D design, the iPad sideways; Book, the 3D book and the iPad upright
 * for what must not change; Light and Dark; Chromium and WebKit. BROWSERS=chromium,webkit (default both),
 * ONLY=<case names>, THEMES=light,dark, SHOTS=<dir> saves a picture of each step. Exit 1 on any failure.
 */
import { chromium, webkit } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { readerContext, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only (it answers the AI route itself).'); process.exit(2) }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(dist)
const results = []
const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined && !pass ? ' ' + JSON.stringify(detail).slice(0, 1200) : ''}`) }
const SHOTS = process.env.SHOTS
const BROWSERS = (process.env.BROWSERS || 'chromium,webkit').split(',').filter(Boolean)
const THEMES = (process.env.THEMES || 'light,dark').split(',').filter(Boolean)
const CASES = [
  { name: 'scroll-1280', query: 'layout=desktop&view=margin&book3d=0', viewport: { width: 1280, height: 800 }, pop: true },
  { name: 'scroll-1440', query: 'layout=desktop&view=margin&book3d=0', viewport: { width: 1440, height: 900 }, pop: true },
  { name: 'scroll-1920', query: 'layout=desktop&view=margin&book3d=0', viewport: { width: 1920, height: 1080 }, pop: true },
  { name: 'scroll-3d-1440', query: 'layout=desktop&view=margin&book3d=1', viewport: { width: 1440, height: 900 }, pop: true },
  { name: 'ipad-sideways-scroll', query: 'view=margin&book3d=0', viewport: { width: 1180, height: 820 }, pop: true },
  { name: 'book-1440', query: 'layout=desktop&view=two-page&book3d=0', viewport: { width: 1440, height: 900 } },
  { name: '3d-1440', query: 'layout=desktop&view=two-page&book3d=1', viewport: { width: 1440, height: 900 } },
  { name: 'ipad-upright', query: 'book3d=0', viewport: { width: 820, height: 1180 } },
].filter(c => !process.env.ONLY || process.env.ONLY.split(',').includes(c.name))

const MEANING = 'An aromatic resin or gum, prized in the ancient Near East.'
const DEFINITION = JSON.stringify({ kind: 'definition', definition: `Noun. ${MEANING}` })
const QUESTION = 'Is it the same as myrrh?'
const ANSWER = 'Not quite: both are resins, but they come from different trees.\n\nThe last line of the answer.'
const sse = text => 'data: {"type":"message_start","message":{"id":"m","role":"assistant","content":[]}}\n\n'
  + `data: ${JSON.stringify({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } })}\n\n`
  + 'data: {"type":"message_delta","delta":{"stop_reason":"end_turn"}}\n\ndata: {"type":"message_stop"}\n\n'
const appearance = theme => ({ theme, fontSize: 1, fontSizeExplicit: false, alignment: 'justify', alignmentExplicit: false, lineSpacing: 'comfortable', margins: 'medium', paragraphSpacing: 'standard', progressDisplay: {} })
const squash = text => (text ?? '').replace(/\s+/g, ' ').trim()

/** The reader's place: the first word on screen, every word's box, the scroll offset, the stored position. */
const place = page => page.evaluate(() => {
  const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"][data-paragraph-index][data-word-index]')]
    .filter(word => !word.closest('[aria-hidden="true"], [inert]'))
    .map(word => ({ word, box: word.getBoundingClientRect() }))
    .filter(({ box }) => box.width > 0 && box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth)
  const name = ({ word }) => `${word.closest('[data-chapter]')?.getAttribute('data-chapter') ?? ''}:${word.dataset.paragraphIndex}:${word.dataset.wordIndex}`
  const scroller = document.querySelector('.continuous-reader')
  // The stored place (localStorage): each book's chapter, paragraph and word.
  const position = (() => { try { const all = JSON.parse(localStorage.getItem('tinct-lab-position') || 'null'); return JSON.stringify(Object.entries(all?.books ?? {}).map(([id, at]) => `${id}:${at.chapterNumber}:${at.paragraphIndex}:${at.wordIndex}`)) } catch { return 'unreadable' } })()
  return {
    position,
    first: words.length ? name(words[0]) : null, count: words.length,
    boxes: words.map(item => `${name(item)}@${Math.round(item.box.left)},${Math.round(item.box.top)}`).join(' '),
    scrollTop: scroller ? Math.round(scroller.scrollTop) : null,
  }
})
const samePlace = (a, b) => a.first !== null && a.first === b.first && a.count === b.count && a.boxes === b.boxes && a.scrollTop === b.scrollTop && a.position === b.position
const placeDiff = (a, b) => ({ first: [a.first, b.first], count: [a.count, b.count], scrollTop: [a.scrollTop, b.scrollTop], boxes: a.boxes === b.boxes, position: [a.position, b.position] })


/** A plain word of five letters or more in the upper part of the text, with room under it, marked for the check. */
const aWord = page => page.evaluate(() => {
  document.querySelector('[data-qa-word]')?.removeAttribute('data-qa-word')
  const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')]
    .filter(word => { const r = word.getBoundingClientRect(); return r.width > 30 && r.top > 230 && r.bottom < innerHeight - 420 && r.left > 0 && r.right < innerWidth && /^[a-z]{5,}$/.test(word.textContent.trim()) && !word.closest('[aria-hidden="true"], [inert]') })
  const word = words[Math.floor(words.length / 2)]
  if (!word) return null
  word.setAttribute('data-qa-word', '1')
  const r = word.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, text: word.textContent.trim() }
})
/** The Define card on screen: where it stands against its word and the text column, and what it is set in. */
const defineCard = page => page.evaluate(() => {
  const seen = node => { if (!node) return false; const b = node.getBoundingClientRect(), s = getComputedStyle(node); return b.width > 0 && b.height > 0 && s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity) > 0 }
  const el = [...document.querySelectorAll('[data-testid="nr-card"][data-kind="define"]')].find(seen)
  if (!el) return null
  const r = el.getBoundingClientRect(), w = document.querySelector('[data-qa-word]')?.getBoundingClientRect() ?? null
  const text = document.querySelector('[data-testid="nr-text"]')?.getBoundingClientRect() ?? null
  const head = el.querySelector('.nr-define-word'), pos = el.querySelector('[data-testid="nr-define-pos"]'), answer = el.querySelector('[data-testid="nr-card-answer"], .nr-card-answer')
  const sense = el.querySelector('.nr-define-sense') ?? answer
  const input = el.querySelector('[data-testid="nr-card-input"]'), label = el.querySelector('[data-testid="nr-card-label"]')
  const q = el.querySelector('[data-testid="nr-card-question"]'), qs = q ? getComputedStyle(q) : null
  const hs = head ? getComputedStyle(head) : null, ps = pos ? getComputedStyle(pos) : null, ss = sense ? getComputedStyle(sense) : null
  const can = node => { const o = getComputedStyle(node).overflowY; return (o === 'auto' || o === 'scroll') && node.scrollHeight > node.clientHeight + 1 }
  const lum = color => { let m = color.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0]; if (/^color\(/.test(color)) m = m.map(v => v * 255); const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }; return .2126 * f(m[0]) + .7152 * f(m[1]) + .0722 * f(m[2]) }
  const paper = (() => { let node = el; while (node) { const c = getComputedStyle(node).backgroundColor; if (c && !/rgba\(0, 0, 0, 0\)|transparent/.test(c)) return c; node = node.parentElement } return 'rgb(255, 255, 255)' })()
  const ratio = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05)
  const pr = pos?.getBoundingClientRect(), hr = head?.getBoundingClientRect()
  // The headword's own text, without the part of speech set beside it.
  const headword = head ? [...head.childNodes].filter(node => node !== pos).map(node => node.textContent).join('').trim() : null
  return {
    pop: el.classList.contains('is-pop'), column: el.classList.contains('is-column'), page: el.classList.contains('is-page'), sheet: el.classList.contains('is-sheet'),
    left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, word: w ? { left: w.left, right: w.right, top: w.top, bottom: w.bottom } : null,
    text: text ? { left: text.left, right: text.right } : null,
    headword, headSize: hs ? parseFloat(hs.fontSize) : null, headWeight: hs?.fontWeight ?? null, headFace: hs?.fontFamily ?? null,
    pos: pos && seen(pos) ? [...pos.childNodes].filter(node => !(node.nodeType === 1 && getComputedStyle(node).display === 'none')).map(node => node.textContent).join('').trim() : null,
    posCase: ps?.textTransform ?? null, posStyle: ps?.fontStyle ?? null, posSize: ps ? parseFloat(ps.fontSize) : null, posGrey: ps && hs ? ps.color !== hs.color : false,
    posBeside: !!pr && !!hr && pr.left > hr.left + 20 && pr.top < hr.bottom && pr.bottom > hr.top,
    sense: sense?.textContent ?? null, senseSize: ss ? parseFloat(ss.fontSize) : null, senseLine: ss ? parseFloat(ss.lineHeight) : null, senseFace: ss?.fontFamily ?? null,
    contrast: ss ? ratio(lum(ss.color), lum(paper)) : 0,
    placeholder: input?.getAttribute('placeholder') ?? null, inputFace: input ? getComputedStyle(input).fontFamily : null,
    label: label && seen(label) ? label.textContent.replace(/[⁂\s]+/g, ' ').trim() : null,
    x: seen(el.querySelector('[data-testid="nr-card-close"]')), bin: seen(el.querySelector('[data-testid="nr-card-remove"]')),
    question: q?.textContent ?? null, rule: qs ? parseFloat(qs.borderLeftWidth) : 0,
    answer: squash([...el.querySelectorAll('[data-testid="nr-card-answer"]')].map(node => node.textContent).join(' ')),
    whole: squash(el.textContent),
    areas: [...el.querySelectorAll('*')].filter(node => node.tagName !== 'TEXTAREA' && can(node)).length,
    caps: [...el.querySelectorAll('*')].filter(node => seen(node) && getComputedStyle(node).textTransform === 'uppercase').length,
    mono: [...el.querySelectorAll('*')].filter(node => seen(node) && /mono|courier/i.test(getComputedStyle(node).fontFamily)).length,
    window: [innerWidth, innerHeight],
  }
  function squash(text) { return (text ?? '').replace(/\s+/g, ' ').trim() }
})
const noCard = page => page.waitForFunction(() => ![...document.querySelectorAll('[data-testid="nr-card"][data-kind="define"]')].some(el => el.getBoundingClientRect().width > 0 && !el.classList.contains('is-leaving')), null, { timeout: 6000 }).then(() => true, () => false)
/** The margin's lines for kept AI cards. */
const lines = page => page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-margin-note"][data-kind="ai"]')].map(el => el.textContent.replace(/\s+/g, ' ').trim()))
const near = (a, b, by = 1.5) => Math.abs(a - b) <= by
const BOOK_FACE = /^"?EB Garamond/

for (const browserName of BROWSERS) {
  const browser = await markInternal(await (browserName === 'webkit' ? webkit : chromium).launch({ headless: true, ...(browserName === 'chromium' ? { args: ['--mute-audio'] } : {}) }))
  for (const c of CASES) for (const theme of THEMES) {
    const label = `${browserName} ${c.name} ${theme}`
    // Every step in the first theme; in the others the pop-up and the kept card are looked at (D1, D3, D6).
    const full = theme === THEMES[0]
    const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${browserName}-${c.name}-${theme}-${name}.png`) }).catch(() => {}) }
    const context = await readerContext(browser, origin, {
      viewport: c.viewport,
      init: { handoff: { kind: 'open-reader', bookId: 'bible', primaryEditionKey: 'kjv-en', savedPlace: { bookId: 'bible', chapterNumber: 2, paragraphIndex: 0, wordIndex: 0, page: 0 } } },
    })
    await context.addInitScript(({ prefs }) => {
      if (sessionStorage.getItem('qa:prefs-set')) return
      localStorage.setItem('tinct-lab-prefs', JSON.stringify(prefs))
      sessionStorage.setItem('qa:prefs-set', '1')
    }, { prefs: { version: 2, shared: { primaryEdition: 'kjv-en' }, desktop: appearance(theme), phone: appearance(theme) } })
    const requests = []
    let slowLookup = 0
    await context.route('**/api/**', async route => {
      const url = new URL(route.request().url())
      if (/^\/api\/(?:lab-chat|chat)$/.test(url.pathname) && route.request().method() === 'POST') {
        const body = route.request().postData() || ''
        requests.push(body)
        if (slowLookup && !body.includes(QUESTION)) await new Promise(resolve => setTimeout(resolve, slowLookup))
        // The question is answered in words; every other request here is the word's lookup.
        return route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: sse(body.includes(QUESTION) ? ANSWER : DEFINITION) })
      }
      return route.fulfill(url.pathname === '/api/edition-patches' ? { json: [] } : { status: 404, json: {} })
    })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    const ready = async () => {
      await readerReady(page)
      await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 90000 })
      // While the book still opens, a press only ends the opening motion (MOTION.md 0.6): the selection waits for it.
      await page.waitForFunction(() => !window.__tinctOpening, null, { timeout: 40000 })
      await page.waitForTimeout(1500)
    }
    // A press where the thing stands, once it stands still. Never Playwright's own click on a card's part: while a
    // card is still finding its place that click scrolls the reader to reach it, which moved the reader's place in
    // this check (seen as one native scroll with no call from the page, 2 Jan 2027).
    const press = async locator => {
      await locator.waitFor({ timeout: 15000 })
      let box = null
      for (let same = 0, end = Date.now() + 10000; same < 3 && Date.now() < end; await page.waitForTimeout(120)) {
        const now = await locator.boundingBox()
        same = box && now && Math.abs(now.x - box.x) < .5 && Math.abs(now.y - box.y) < .5 ? same + 1 : 0
        box = now
      }
      const view = page.viewportSize()
      if (!box || box.x < 0 || box.y < 0 || box.x + box.width > view.width || box.y + box.height > view.height) throw new Error(`not in view to be pressed: ${JSON.stringify(box)}`)
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    }
    const define = async () => {
      const at = await aWord(page)
      if (!at) return null
      await page.mouse.click(at.x, at.y)
      // The card with its meaning, come to rest: its opening has played out.
      await page.waitForFunction(() => [...document.querySelectorAll('[data-testid="nr-card"][data-kind="define"]')].some(el => el.getBoundingClientRect().width > 0 && el.querySelector('.nr-define-sense, [data-testid="nr-card-answer"]')?.textContent.trim()
        && getComputedStyle(el).opacity === '1' && el.getAnimations().every(animation => animation.playState !== 'running' && animation.playState !== 'pending')), null, { timeout: 20000 }).catch(() => {})
      await page.waitForTimeout(500)
      return at
    }
    try {
      await page.goto(`${origin}/reader?${c.query}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
      await ready()
      const state = await page.evaluate(() => ({ theme: document.documentElement.getAttribute('data-theme'), layout: document.querySelector('.lab[data-new-reader="1"]')?.getAttribute('data-nr-layout'), b3: document.querySelector('.lab[data-new-reader="1"]')?.hasAttribute('data-nr-b3') }))
      ok(`${label}: the reader is in the ${theme} theme${c.pop ? ' and Scroll' : ''}`, (theme === 'dark') === (state.theme === 'dark') && (!c.pop || state.layout === 'margin'), state)
      const before = await place(page)
      const linesBefore = await lines(page)

      const at = await define()
      const pop = await defineCard(page)
      await shot(page, '1-define')
      if (!c.pop) {
        // What must not change: the card at the word on a page, and nothing kept when it closes.
        ok(`${label}: Define is a card at the word, as it was (no pop-up measure)`, !!pop && !pop.pop && !pop.column && !!pop.sense?.includes('aromatic'), pop)
        ok(`${label}: the part of speech stands beside the word`, !!pop && !!pop.pos && /noun/i.test(pop.pos) && !/^noun/i.test(squash(pop.sense)), pop && { pos: pop.pos, sense: pop.sense })
        await page.keyboard.press('Escape')
        ok(`${label}: Escape closes it`, await noCard(page))
        ok(`${label}: nothing is kept`, (await lines(page)).length === linesBefore.length && requests.length >= 1)
        ok(`${label} D6: the reader's place is the same`, samePlace(before, await place(page)), placeDiff(before, await place(page)))
        ok(`${label}: no page error`, errors.length === 0, errors)
        await context.close()
        continue
      }

      // D1: the pop-up under the word.
      ok(`${label} D1: a click on a word opens Define as a pop-up`, !!pop && pop.pop && !pop.column, pop)
      if (!pop) throw new Error('no Define card')
      const lookups = requests.length
      ok(`${label} D1: it is 380 wide`, near(pop.width, 380, 1), { width: pop.width })
      ok(`${label} D1: it hangs just under its word, over the text column`, !!pop.word && pop.top >= pop.word.bottom + 2 && pop.top <= pop.word.bottom + 30 && pop.left <= pop.word.left + 1 && pop.right >= pop.word.right - 1 && !!pop.text && pop.left >= pop.text.left - 60 && pop.left < pop.text.right, { card: [pop.left, pop.top, pop.right], word: pop.word, text: pop.text })
      ok(`${label} D1: it stands inside the window`, pop.left >= 0 && pop.right <= pop.window[0] && pop.top >= 0 && pop.bottom <= pop.window[1], { card: [pop.left, pop.top, pop.right, pop.bottom], window: pop.window })
      ok(`${label} D1: the word heads it at 21px, in EB Garamond`, pop.headword === at.text && near(pop.headSize, 21, .1) && BOOK_FACE.test(pop.headFace), { headword: pop.headword, clicked: at.text, size: pop.headSize, face: pop.headFace })
      ok(`${label} D1: "noun" stands beside the word: smaller, italic, grey, in lower case`, pop.pos === 'Noun' && pop.posCase === 'lowercase' && pop.posStyle === 'italic' && near(pop.posSize, 15, .1) && pop.posGrey && pop.posBeside, { pos: pop.pos, case: pop.posCase, style: pop.posStyle, size: pop.posSize, grey: pop.posGrey, beside: pop.posBeside })
      ok(`${label} D1: the meaning does not open with the part of speech, and is set at 17px over 1.45 in EB Garamond`, squash(pop.sense) === MEANING && near(pop.senseSize, 17, .1) && near(pop.senseLine, 24.65, .6) && BOOK_FACE.test(pop.senseFace), { sense: pop.sense, size: pop.senseSize, line: pop.senseLine, face: pop.senseFace })
      ok(`${label} D1: its field says "Ask about this word", its label "Define", and it has a ×`, pop.placeholder === 'Ask about this word' && pop.label === 'Define' && pop.x && !pop.bin, { placeholder: pop.placeholder, label: pop.label, x: pop.x, bin: pop.bin })
      ok(`${label} D1: no scroll area inside it, nothing in capitals or mono`, pop.areas === 0 && pop.caps === 0 && pop.mono === 0, { areas: pop.areas, caps: pop.caps, mono: pop.mono })
      ok(`${label} D1: the meaning is readable on the card in the ${theme} theme (WCAG AA)`, pop.contrast >= 4.5, { contrast: pop.contrast })
      ok(`${label} D6: the reader's place is the same under the pop-up`, samePlace(before, await place(page)), placeDiff(before, await place(page)))

      if (full) {
        // D2: each way of closing leaves nothing.
        await page.keyboard.press('Escape')
        ok(`${label} D2: Escape closes it`, await noCard(page))
        ok(`${label} D2: and leaves nothing in the margin`, (await lines(page)).length === linesBefore.length, await lines(page))
        await page.waitForTimeout(700)
        await define()
        await press(page.locator('[data-testid="nr-card"][data-kind="define"] [data-testid="nr-card-close"]').first())
        ok(`${label} D2: × closes it`, await noCard(page))
        await page.waitForTimeout(700)
        await define()
        // A click on the paper beside the text: elsewhere, and on no word.
        const away = await page.evaluate(() => { const r = document.querySelector('[data-testid="nr-text"]').getBoundingClientRect(); return { x: Math.max(8, r.left - 40), y: 200 } })
        await page.mouse.click(away.x, away.y)
        ok(`${label} D2: a click elsewhere closes it`, await noCard(page))
        ok(`${label} D2: and nothing is kept`, (await lines(page)).length === linesBefore.length, await lines(page))
        ok(`${label} D6: the reader's place is the same after it closes`, samePlace(before, await place(page)), placeDiff(before, await place(page)))
        await page.waitForTimeout(700)
        await define()
      }

      // D3: asked, it becomes a card in the margin.
      const asked = requests.length
      const input = page.locator('[data-testid="nr-card"][data-kind="define"] [data-testid="nr-card-input"]').first()
      await press(input)
      await page.keyboard.type(QUESTION)
      await shot(page, '2-typing')
      await page.keyboard.press('Enter')
      await page.waitForFunction(text => [...document.querySelectorAll('[data-testid="nr-card"][data-kind="define"]')].some(el => el.getBoundingClientRect().width > 0 && el.textContent.includes(text)), 'The last line of the answer.', { timeout: 20000 }).catch(() => {})
      await page.waitForTimeout(900)
      const card = await defineCard(page)
      await shot(page, '3-card')
      ok(`${label} D3: the question makes one request, and the definition is not asked for again`, requests.length === asked + 1 && requests[requests.length - 1].includes(QUESTION), { before: asked, after: requests.length })
      ok(`${label} D3: the pop-up has become a card in the margin, beside the text`, !!card && card.column && !card.pop && !!card.text && card.left >= card.text.right - 1 && card.right <= card.window[0], card && { column: card.column, pop: card.pop, left: card.left, right: card.right, text: card.text })
      if (!card) throw new Error('no margin card')
      ok(`${label} D3: it stands at the word's line`, !!card.word && card.top <= card.word.bottom && card.bottom >= card.word.top, { card: [card.top, card.bottom], word: card.word })
      ok(`${label} D3: it has the word, "noun" beside it, and the meaning`, card.headword === at.text && card.pos === 'Noun' && card.posCase === 'lowercase' && card.posStyle === 'italic' && card.whole.includes(MEANING), { headword: card.headword, pos: card.pos, whole: card.whole.slice(0, 200) })
      ok(`${label} D3: the question stands under it with a rule at its left`, card.question === QUESTION && near(card.rule, 2, .1), { question: card.question, rule: card.rule })
      ok(`${label} D3: the answer follows, then "Ask a follow-up", and the card has its bin`, card.whole.includes('The last line of the answer.') && card.whole.indexOf(QUESTION) < card.whole.indexOf('The last line of the answer.') && card.whole.indexOf(MEANING) < card.whole.indexOf(QUESTION) && card.placeholder === 'Ask a follow-up' && card.bin, { placeholder: card.placeholder, bin: card.bin, whole: card.whole.slice(0, 300) })
      ok(`${label} D3: the caret is in the card's follow-up field, ready for the next question`, await page.evaluate(() => { const at = document.activeElement; return at?.tagName === 'TEXTAREA' && !!at.closest('[data-testid="nr-card"][data-kind="define"]') && at.closest('[data-testid="nr-card"]').getBoundingClientRect().width > 0 }), await page.evaluate(() => document.activeElement?.dataset?.testid || document.activeElement?.tagName))
      ok(`${label} D3: nothing in capitals or mono`, card.caps === 0 && card.mono === 0, { caps: card.caps, mono: card.mono })
      ok(`${label} D6: the reader's place is the same beside the card`, samePlace(before, await place(page)), placeDiff(before, await place(page)))

      // D4: kept.
      await press(page.locator('[data-testid="nr-card"][data-kind="define"] [data-testid="nr-card-close"]').first())
      await noCard(page)
      await page.waitForTimeout(600)
      const kept = await lines(page)
      await shot(page, '4-closed')
      ok(`${label} D4: closed, its line stays in the margin`, kept.length === linesBefore.length + 1 && kept.some(line => /Define/.test(line)), kept)
      if (full) {
        await page.reload({ waitUntil: 'domcontentloaded' })
        await ready()
        const again = await lines(page)
        ok(`${label} D4: after a reload the line is still there`, again.some(line => /Define/.test(line)), again)
        const lookupsThen = requests.length
        await press(page.locator('[data-testid="nr-margin-note"][data-kind="ai"]', { hasText: 'Define' }).first())
        await page.waitForFunction(text => [...document.querySelectorAll('[data-testid="nr-card"][data-kind="define"]')].some(el => el.getBoundingClientRect().width > 0 && el.textContent.includes(text)), 'The last line of the answer.', { timeout: 15000 }).catch(() => {})
        await page.waitForTimeout(700)
        const reopened = await defineCard(page)
        await shot(page, '5-reopened')
        ok(`${label} D4: it opens again with the word, the meaning, the question and the answer`, !!reopened && reopened.column && reopened.headword === at.text && reopened.pos === 'Noun' && reopened.whole.includes(MEANING) && reopened.question === QUESTION && reopened.whole.includes('The last line of the answer.'), reopened && { headword: reopened.headword, pos: reopened.pos, question: reopened.question, whole: reopened.whole.slice(0, 300) })
        ok(`${label} D4: without asking anything again`, requests.length === lookupsThen, { before: lookupsThen, after: requests.length })
        // D5: the bin.
        await press(page.locator('[data-testid="nr-card"][data-kind="define"] [data-testid="nr-card-remove"]').first())
        await noCard(page)
        await page.waitForTimeout(600)
        const gone = await lines(page)
        ok(`${label} D5: the bin removes the card and its line`, !gone.some(line => /Define/.test(line)), gone)
        ok(`${label} D6: the reader's place is the same after the reload and the bin`, samePlace(before, await place(page)), placeDiff(before, await place(page)))
      }
      if (full) {
        const count = list => list.filter(line => /Define/.test(line)).length
        // D4, the other order: the question's answer comes before the word's meaning does. The card is kept all the same.
        slowLookup = 5000
        const word = await aWord(page)
        await page.mouse.click(word.x, word.y)
        const early = page.locator('[data-testid="nr-card"][data-kind="define"] [data-testid="nr-card-input"]').first()
        const fieldUp = await early.waitFor({ timeout: 4000 }).then(() => true, () => false)
        if (fieldUp) {
          await press(early); await page.keyboard.type(`${QUESTION} `); await page.keyboard.press('Enter')
          await page.waitForFunction(text => [...document.querySelectorAll('[data-testid="nr-card"][data-kind="define"]')].some(el => el.getBoundingClientRect().width > 0 && el.textContent.includes(text)), 'The last line of the answer.', { timeout: 20000 }).catch(() => {})
          await page.waitForFunction(text => [...document.querySelectorAll('[data-testid="nr-card"][data-kind="define"]')].some(el => el.getBoundingClientRect().width > 0 && el.textContent.includes(text)), MEANING, { timeout: 20000 }).catch(() => {})
          await page.waitForTimeout(1200)
          const late = await defineCard(page)
          await press(page.locator('[data-testid="nr-card"][data-kind="define"] [data-testid="nr-card-close"]').first())
          await noCard(page)
          await page.waitForTimeout(700)
          ok(`${label} D4: asked before its meaning arrived, the Define is kept once the meaning is there`, count(await lines(page)) === 1 && !!late?.whole.includes(MEANING), { lines: await lines(page), card: late?.whole.slice(0, 260), column: late?.column })
        } else ok(`${label} D4: a Define still looking its word up has its field (asked before the meaning arrives)`, false, 'no field while the lookup runs')
        slowLookup = 0
        ok(`${label} D6: the reader's place is the same after a Define asked before its meaning`, samePlace(before, await place(page)), placeDiff(before, await place(page)))
        await press(page.locator('[data-testid="nr-margin-note"][data-kind="ai"]', { hasText: 'Define' }).first())
        await press(page.locator('[data-testid="nr-card"][data-kind="define"] [data-testid="nr-card-remove"]').first())
        await noCard(page)
        await page.waitForTimeout(700)
        // D5, in one visit: a Define asked, binned, stays binned when a second Define is asked something.
        const ask = async text => {
          const field = page.locator('[data-testid="nr-card"][data-kind="define"] [data-testid="nr-card-input"]').first()
          await press(field); await page.keyboard.type(text); await page.keyboard.press('Enter')
          await page.waitForFunction(text => [...document.querySelectorAll('[data-testid="nr-card"][data-kind="define"]')].some(el => el.getBoundingClientRect().width > 0 && el.classList.contains('is-column') && el.textContent.includes(text)), 'The last line of the answer.', { timeout: 20000 }).catch(() => {})
          await page.waitForTimeout(900)
        }
        await page.waitForTimeout(700)
        await define(); await ask(QUESTION)
        const first = await lines(page)
        await press(page.locator('[data-testid="nr-card"][data-kind="define"] [data-testid="nr-card-remove"]').first())
        await noCard(page)
        await page.waitForTimeout(700)
        const binned = await lines(page)
        await define(); await ask('And in this sentence?')
        await press(page.locator('[data-testid="nr-card"][data-kind="define"] [data-testid="nr-card-close"]').first())
        await noCard(page)
        await page.waitForTimeout(700)
        const second = await lines(page)
        ok(`${label} D5: a Define binned in this visit stays binned when a second one is asked: one Define line`, count(first) === 1 && count(binned) === 0 && count(second) === 1, { first, binned, second })
        ok(`${label} D6: the reader's place is the same after two Defines in one visit`, samePlace(before, await place(page)), placeDiff(before, await place(page)))
        await page.reload({ waitUntil: 'domcontentloaded' })
        await ready()
        ok(`${label} D5: and after a reload there is still one`, count(await lines(page)) === 1, await lines(page))
      }
      ok(`${label} D6: the reader's place is the same at the end`, samePlace(before, await place(page)), placeDiff(before, await place(page)))
      ok(`${label}: no page error`, errors.length === 0, errors)
      void lookups
    } catch (error) {
      await shot(page, 'error')
      ok(`${label}: ran to the end`, false, String(error?.message ?? error).slice(0, 1200))
    }
    await context.close()
  }
  await browser.close()
}

close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} Define pop-up checks passed`)
process.exit(failed ? 1 : 0)
