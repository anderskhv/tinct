#!/usr/bin/env node
/*
 * What this file is: the generator of the assertion skeletons in ../compare/skeletons/.
 * When to run it: never, unless a reference page changes. The skeletons are shipped already generated.
 * Run: node docs/design/reader-redesign/build/check/make-skeletons.cjs [--only F021,F024] [--check]
 *
 * It opens every page of ../../reference/ at the frame's own window and writes ../compare/skeletons/Fnnn.json:
 *   checks   one check per main element the page shows (top bar, pages, running heads, folios, progress line, sheet,
 *            text regions, chapter head, margin numbers, margin notes, cards, panels, ribbon, selection bar), with the
 *            element's box and, where it carries its own short text, that text. The selector is the data-testid the
 *            new reader must give that element (../STATE-PAGE.md § 6)
 *   copy     every string the page shows outside the book text, in reading order, with its box
 *   errata   the rulings of ../../ERRATA.md for the frame. A skeleton is read off the picture, so it repeats the
 *            picture's mistakes: where a ruling changes a box or a string, the ruling wins
 * How a skeleton becomes the frame's assertion file is in ../COMPARE.md § 6. compare.cjs never reads this folder.
 * --check writes nothing and exits 1 when a skeleton on disk differs from what the reference page gives.
 * A box number that differs by 0.5px or less is not a difference: the browser measures the width of a run of text
 * a quarter pixel apart from one run to the next. For the same reason a run that would change a file by such
 * numbers only leaves the file as it is.
 * It needs Playwright (the same one compare.cjs uses). It reads the package only.
 */
'use strict'
const fs = require('fs')
const path = require('path')
const { pathToFileURL } = require('url')

const HERE = __dirname
const PKG = path.resolve(HERE, '..', '..')
const OUT = path.join(PKG, 'build', 'compare', 'skeletons')

function loadPlaywright() {
  const roots = [undefined]
  let dir = HERE
  for (let i = 0; i < 8; i++) { const c = path.join(dir, 'app', 'node_modules'); if (fs.existsSync(c)) roots.push(c); dir = path.dirname(dir) }
  for (const root of roots) for (const name of ['playwright', '@playwright/test', 'playwright-core']) {
    try { return require(root ? require.resolve(name, { paths: [root] }) : name) } catch { /* next */ }
  }
  throw new Error('Playwright not found. Run from app/ after `npm ci`, or `npm i -D @playwright/test`.')
}
function chromiumPath() {
  if (process.env.PW_CHROMIUM) return process.env.PW_CHROMIUM
  return fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined
}

// Reference-page selector → the new reader's selector. `text`: assert the element's own text. `place`: "box" asserts
// x, y, width and height; "size" asserts width and height only (the element sits in running text or is placed by
// production's own rule); "anchored" holds the element's top by its distance from the top of a line of its passage
// (the first line; the last line for a card that hangs below its passage) and its left side by the window, and falls
// back to "box" when the page shows no passage for it. A phone sheet is never anchored.
const MAP = [
  { ref: '.hdr, .ptop', id: 'nr-header', name: 'top bar', place: 'box' },
  { ref: '.hdr .back', id: 'nr-header-back', name: 'back arrow', place: 'box', text: true },
  { ref: '.hdr .trig .bk, .ptop > b', id: 'nr-header-title', name: 'book title in the top bar', place: 'box', text: true },
  { ref: '.hdr .trig > i, .ptop .pill', id: 'nr-header-chapter', name: 'chapter in the top bar', place: 'box', text: true },
  { ref: '.hdr .ed', id: 'nr-header-edition', name: 'edition in the top bar', place: 'box', text: true },
  { ref: '.book', id: 'nr-book', name: 'the book', place: 'box' },
  { ref: '.pg.L', id: 'nr-page-left', name: 'left page', place: 'box' },
  { ref: '.pg.R', id: 'nr-page-right', name: 'right page', place: 'box' },
  { ref: '.pg.L > .rh', id: 'nr-running-head-left', name: 'left running head', place: 'box', text: true },
  { ref: '.pg.R > .rh', id: 'nr-running-head-right', name: 'right running head', place: 'box', text: true },
  { ref: '.pg.L > .fol', id: 'nr-folio-left', name: 'left folio', place: 'box', text: true, numbers: true },
  { ref: '.pg.R > .fol', id: 'nr-folio-right', name: 'right folio', place: 'box', text: true, numbers: true },
  { ref: '.foot, .pfoot', id: 'nr-progress', name: 'progress line', place: 'box', text: true, numbers: true },
  { ref: '.mpage', id: 'nr-sheet', name: 'the sheet', place: 'box' },
  { ref: '.mnotes', id: 'nr-margin-right', name: 'notes column', place: 'box' },
  { ref: '.win, .pflowwin, .pbody, .mpage > div:first-child', id: 'nr-text', name: 'text region', place: 'box', many: true, outermost: true },
  { ref: '.op', id: 'nr-chapter-head', name: 'chapter head', place: 'box' },
  { ref: '.dc', id: 'nr-initial', name: 'drawn initial', place: 'box' },
  { ref: '.ai', id: 'nr-primer-line', name: 'primer line', place: 'size', text: true },
  { ref: '.tail', id: 'nr-chapter-end', name: 'chapter-end line', place: 'size', text: true },
  { ref: '.mk', id: 'nr-margin-number', name: 'margin number', place: 'anchored', numbered: true },
  { ref: '.mn', id: 'nr-margin-note', name: 'margin note', place: 'anchored', numbered: '.k' },
  { ref: '.xcard, .mc7, .mcard, .psheet', id: 'nr-card', name: 'card', place: 'anchored', many: true },
  { ref: '.pan, .hang, .phang, .pdrop, .psh', id: 'nr-panel', name: 'panel', place: 'box', many: true },
  { ref: '.rib', id: 'nr-ribbon', name: 'audio ribbon', place: 'box' },
  { ref: '.sbar', id: 'nr-selection-bar', name: 'selection bar', place: 'selection' },
  { ref: '.smore', id: 'nr-more', name: 'the More list', place: 'size' },
  { ref: '.tpflow', id: 'nr-title-page', name: 'title page', place: 'box' },
  { ref: '.theend8', id: 'nr-end-page', name: 'The End', place: 'box' },
]

/** Runs in the reference page. */
function inPage({ MAP }) {
  const W = window.innerWidth, H = window.innerHeight
  const frame = document.querySelector('.frame') || document.body
  // To the quarter pixel. The small addition keeps a width that sits on a rounding boundary (84.625) on the same side in every run.
  const round = v => Math.round(v * 4 + 0.01) / 4
  const norm = s => String(s || '').replace(/\s+/g, ' ').trim()
  const opacity = el => { let op = 1; for (let p = el; p && p.nodeType === 1; p = p.parentElement) { const cs = getComputedStyle(p); if (cs.display === 'none' || cs.visibility === 'hidden') return 0; op *= Number(cs.opacity) } return op }
  // The part of el that is inside the window and inside every ancestor that clips.
  const clip = el => {
    const r = el.getBoundingClientRect(); let x0 = Math.max(r.left, 0), y0 = Math.max(r.top, 0), x1 = Math.min(r.right, W), y1 = Math.min(r.bottom, H)
    for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) {
      const cs = getComputedStyle(p), pr = p.getBoundingClientRect()
      if (cs.overflowX !== 'visible' || cs.clipPath !== 'none') { x0 = Math.max(x0, pr.left); x1 = Math.min(x1, pr.right) }
      if (cs.overflowY !== 'visible' || cs.clipPath !== 'none') { y0 = Math.max(y0, pr.top); y1 = Math.min(y1, pr.bottom) }
    }
    return x1 - x0 > 0.5 && y1 - y0 > 0.5 ? { whole: Math.abs((x1 - x0) - r.width) < 0.5 && Math.abs((y1 - y0) - r.height) < 0.5, rect: r } : null
  }
  const shown = el => opacity(el) > 0.05 && clip(el)
  const lines = el => [...el.getClientRects()].filter(q => q.width > 0 && q.height > 0)
  const firstLine = el => lines(el)[0] || null
  // A card names its passage (data-for, data-at). On the spread a card "below" hangs under the passage's last line.
  const passageOf = el => {
    const key = el.getAttribute('data-for') ?? el.getAttribute('data-at')
    if (key === null) return null
    const target = [...frame.querySelectorAll('[data-a], [data-s]')].find(a => (a.getAttribute('data-a') === key || a.getAttribute('data-s') === key) && a.closest('p') && lines(a).length && shown(a))
    if (!target) return null
    const last = el.getAttribute('data-where') === 'below'
    return { line: last ? lines(target)[lines(target).length - 1] : lines(target)[0], last }
  }
  const anchors = [...frame.querySelectorAll('.anc')].filter(el => firstLine(el))
  const anchorFor = (el, number) => {
    const key = el.getAttribute('data-a') ?? el.getAttribute('data-at') ?? el.getAttribute('data-for')
    const r = el.getBoundingClientRect()
    const near = a => { const l = firstLine(a); return l && Math.abs(l.top - r.top) <= l.height }
    const byKey = key !== null ? anchors.filter(a => a.getAttribute('data-a') === key && near(a)) : []
    const byNumber = number ? anchors.filter(a => a.getAttribute('data-a') === String(number - 1) && near(a)) : []
    const pick = (byKey.length ? byKey : byNumber).sort((a, b) => Math.abs(firstLine(a).left - r.left) - Math.abs(firstLine(b).left - r.left))[0]
    return pick ? firstLine(pick) : null
  }
  const checks = []
  const taken = new Set()
  for (const m of MAP) {
    let list = [...frame.querySelectorAll(m.ref)].filter(shown)
    if (m.outermost) list = list.filter(el => !list.some(o => o !== el && o.contains(el)))
    if (!list.length) continue
    if (!m.many && !m.numbered) list = list.slice(0, 1)
    list.forEach((el, index) => {
      const c = clip(el), r = c.rect
      const check = { name: m.name + (m.many && list.length > 1 ? ` ${index + 1}` : ''), selector: `[data-testid="${m.id}"]` }
      if (m.many && index) check.index = index
      let number = null
      if (m.numbered) {
        number = parseInt(norm(m.numbered === true ? el.textContent : (el.querySelector(m.numbered) || {}).textContent), 10)
        if (Number.isFinite(number)) { check.name = `${m.name} ${number}`; check.selector = `[data-testid="${m.id}"][data-number="${number}"]` }
        else { number = null; if (index) check.index = index }
      }
      if (m.text) {
        const text = norm(el.innerText)
        if (text && text.length <= 160) {
          if (m.numbers && /\d/.test(text)) check.numbers = text  // settled below: text when the fixture pins the pages, else a pattern
          else check.text = text
        }
      }
      const box = { x: round(r.left), y: round(r.top), width: round(r.width), height: round(r.height) }
      if (m.place === 'box') {
        // A box cut by the window or by a scrolling container keeps only the sides that are whole.
        check.box = c.whole ? box : { x: box.x, width: box.width }
      } else if (m.place === 'size') check.box = { width: box.width, height: box.height }
      else if (m.place === 'selection') { check.attrs = { 'data-compare': 'anchored', 'data-anchor': 'selection' }; check.anchored = {}; check.box = { width: box.width, height: box.height } }
      else if (m.place === 'anchored') {
        const passage = m.id === 'nr-card' ? (el.matches('.psheet') ? null : passageOf(el)) : null
        const line = passage ? passage.line : m.id === 'nr-card' ? null : anchorFor(el, number)
        if (line) { check.attrs = passage && passage.last ? { 'data-compare': 'anchored', 'data-anchor-line': 'last' } : { 'data-compare': 'anchored' }; check.anchored = { dy: round(r.top - line.top) }; check.box = box }
        else check.box = c.whole ? box : { x: box.x, width: box.width }
      }
      checks.push(check)
      taken.add(el)
    })
  }
  // Every string outside the book text, in reading order.
  const flow = '.flow, .pflow, .mtxt, .stx, .cwin, .pwin, .pdx, .txt'
  const inBookText = el => { const p = el.closest('p'); return Boolean(p && p.closest(flow) && !p.closest('.xcard, .mc7, .mcard, .psheet, .hang, .pan, .mn, .thread, .psh, .phang, .pdrop')) || Boolean(el.closest('.mpage > div > p')) }
  const copy = []
  const walker = document.createTreeWalker(frame, NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = norm(n.textContent), el = n.parentElement
    if (!text || !el || el.closest('script, style, svg') || inBookText(el) || !shown(el)) continue
    const range = document.createRange(); range.selectNodeContents(n)
    const rects = [...range.getClientRects()].filter(q => q.width > 0 && q.height > 0 && q.right > 0 && q.bottom > 0 && q.left < W && q.top < H)
    if (!rects.length) continue
    const x0 = Math.min(...rects.map(q => q.left)), y0 = Math.min(...rects.map(q => q.top)), x1 = Math.max(...rects.map(q => q.right)), y1 = Math.max(...rects.map(q => q.bottom))
    copy.push({ text, box: [round(x0), round(y0), round(x1 - x0), round(y1 - y0)] })
  }
  return { checks, copy }
}

function build(frame, state, got) {
  const fixture = state.fixture || {}
  const pinned = Boolean(fixture.state && fixture.state.pagination)
  const checks = got.checks.map(c => {
    const out = { name: c.name, selector: c.selector }
    if (c.index) out.index = c.index
    if (c.numbers !== undefined) {
      // Page counts and percentages depend on the font files. With a `pagination` pin in the fixture the string is
      // exact; without one only its form is held (COMPARE.md § 6).
      if (pinned) out.text = c.numbers
      else out.pattern = c.numbers.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\d+/g, '\\d+')
    }
    for (const key of ['text', 'attrs', 'anchored', 'box']) if (c[key] !== undefined) out[key] = c[key]
    return out
  })
  return {
    frame: frame.id,
    skeleton: true,
    what: 'Generated by build/check/make-skeletons.cjs from reference/' + frame.file + '. It is a starting point, not the frame\'s assertion file: build/COMPARE.md § 6.',
    errata: (state.errata || []).map(e => `${e.build} (${e.rule})`),
    checks,
    copy: got.copy,
    accept: [],
  }
}

/** One check, one string, one erratum per line: the files stay short and a change shows as one line in a diff. */
function print(skeleton) {
  const rows = list => list.length ? '[\n' + list.map(item => '  ' + JSON.stringify(item)).join(',\n') + '\n ]' : '[]'
  return '{\n' + [
    ` "frame": ${JSON.stringify(skeleton.frame)}`, ' "skeleton": true', ` "what": ${JSON.stringify(skeleton.what)}`,
    ` "errata": ${rows(skeleton.errata)}`, ` "checks": ${rows(skeleton.checks)}`, ` "copy": ${rows(skeleton.copy)}`, ' "accept": []',
  ].join(',\n') + '\n}\n'
}

/** Deep equality in which two numbers 0.5 or less apart are equal. */
function same(a, b) {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 0.5
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return a === b
  if (Array.isArray(a) !== Array.isArray(b)) return false
  const ka = Object.keys(a), kb = Object.keys(b)
  return ka.length === kb.length && ka.every(k => k in b && same(a[k], b[k]))
}

async function main() {
  const argv = process.argv.slice(2)
  const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',').map(s => s.trim().toUpperCase()) : null
  const check = argv.includes('--check')
  const manifest = JSON.parse(fs.readFileSync(path.join(PKG, 'reference', 'manifest.json'), 'utf8'))
  const states = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(PKG, 'states', 'states.json'), 'utf8')).frames.map(f => [f.id, f]))
  const list = manifest.filter(f => !only || only.includes(f.id))
  const { chromium } = loadPlaywright()
  const browser = await chromium.launch({ executablePath: chromiumPath() })
  if (!check) fs.mkdirSync(OUT, { recursive: true })
  let next = 0, differ = 0, written = 0
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (;;) {
      const frame = list[next++]
      if (!frame) return
      const context = await browser.newContext({ viewport: { width: frame.vw, height: frame.vh }, deviceScaleFactor: 1, locale: 'en-US', timezoneId: 'UTC' })
      const page = await context.newPage()
      await page.goto(pathToFileURL(path.join(PKG, 'reference', frame.file)).href, { waitUntil: 'load' })
      await page.evaluate(async () => {
        const ready = window.__ready || window.__r7Ready || window.__kitReady
        if (ready && typeof ready.then === 'function') await ready
        if (document.fonts && document.fonts.ready) await document.fonts.ready
      })
      await page.waitForTimeout(150)
      const text = print(build(frame, states[frame.id] || {}, await page.evaluate(inPage, { MAP })))
      await context.close()
      const file = path.join(OUT, `${frame.id}.json`)
      const onDisk = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null
      const equal = onDisk !== null && (onDisk === text || same(JSON.parse(onDisk), JSON.parse(text)))
      if (check) { if (!equal) { differ++; console.log(`${frame.id}: the skeleton on disk differs`) } }
      else { if (!equal) fs.writeFileSync(file, text); written++ }
    }
  }))
  await browser.close()
  if (check) { console.log(`${list.length} skeleton(s) checked; ${differ} differ`); return differ ? 1 : 0 }
  console.log(`wrote ${written} skeleton(s) to ${path.relative(PKG, OUT)}`)
  return 0
}

main().then(code => process.exit(code), error => { console.error(`make-skeletons: ${error.message}`); process.exit(2) })
