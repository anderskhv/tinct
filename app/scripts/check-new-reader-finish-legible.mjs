#!/usr/bin/env node
/**
 * The closed book's words can be read (owner screenshot, 2 Jan 2027: with the 3D book on, the finished scene showed the
 * cover, the Finis laurel and the short rule, and nothing readable where the date, the figures and the buttons stand;
 * "the font is not always readable"). The 3D book paints The End's page itself and makes the DOM page's text fill
 * transparent; the finished dialog lives inside that page, and the fill is inherited.
 *
 * Desktop, The Manual closed from its last page, flat and with `?book3d=1`, Light and Dark (Sepia on request), Chromium and WebKit,
 * the first close and a second one (Back, then close again): once every animation has ended, each piece of text in the
 * finished scene is visible (not hidden, no transparent fill, opacity 1 down its ancestors) and its ink against the
 * paper behind it meets WCAG AA: 4.5:1, or 3:1 for large text (24px, or 18.66px bold). Figures' names keep their
 * softened ink (opacity .8 on the element itself is the design and is counted into the ink, not refused).
 *
 * Built dist served on 127.0.0.1; every other host stubbed. Headless Chromium draws WebGL in software (SwiftShader).
 *
 *   npm run build && node scripts/check-new-reader-finish-legible.mjs [--webkit|--chromium]
 *   FINISH_LEGIBLE_SHOTS=<dir> saves a screenshot of each scene at rest.
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, webkit } from '@playwright/test'
import { handoffAt, readerContext, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only.'); process.exit(2) }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const OUT = process.env.FINISH_LEGIBLE_SHOTS || ''
const BOOK = 'the-manual', LAST = 52
// Light and Dark in CI; FINISH_LEGIBLE_THEMES=light,book,dark adds Sepia (book) locally.
const THEMES = (process.env.FINISH_LEGIBLE_THEMES || 'light,dark').split(',')
const engines = process.argv.includes('--webkit') ? ['webkit'] : process.argv.includes('--chromium') ? ['chromium'] : ['chromium', 'webkit']
const { origin, close } = await serveDist(dist)
let failed = 0
const ok = (label, pass, detail) => { if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 900) : ''}`) }

/** In the page: every text of the finished dialog, its ink as painted over the paper behind it. */
function measure() {
  const parse = value => {
    const m = /rgba?\(([^)]+)\)/.exec(value || '')
    if (!m) return value === 'transparent' ? [0, 0, 0, 0] : null
    const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number)
    return [r, g, b, a]
  }
  const lum = ([r, g, b]) => { const c = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }; return .2126 * c(r) + .7152 * c(g) + .0722 * c(b) }
  const over = (top, under) => { const a = top[3]; return [0, 1, 2].map(i => top[i] * a + under[i] * (1 - a)).concat(1) }
  const ratio = (x, y) => { const [a, b] = [lum(x), lum(y)].sort((p, q) => q - p); return (a + .05) / (b + .05) }
  const dialog = document.querySelector('dialog.nr-finished[open]')
  if (!dialog) return { error: 'no open finished dialog' }
  /** The papers under an element: the nearest opaque background, the dialog's room paper at the end. A gradient
   * (the dark room's) counts as each of its stops, and the ink must read on every one. */
  const papers = el => {
    let bases = [[255, 255, 255, 1]]
    const layers = []
    for (let n = el; n; n = n.parentElement) {
      const s = getComputedStyle(n)
      const bg = parse(s.backgroundColor)
      const stops = [...(s.backgroundImage || '').matchAll(/rgba?\([^)]+\)/g)].map(m => parse(m[0]))
      if (stops.length && stops.every(c => c[3] >= 1)) { layers.push(stops); break }
      if (bg && bg[3] > 0) { layers.push([bg]); if (bg[3] >= 1) break }
      if (n === dialog) break
    }
    for (const layer of layers.reverse()) bases = layer.flatMap(top => bases.map(base => over(top, base)))
    return bases
  }
  const texts = []
  const walker = document.createTreeWalker(dialog, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent.trim()
    const el = node.parentElement
    if (!text || el.closest('.nr-finish-cover')) continue
    const style = getComputedStyle(el)
    const box = el.getBoundingClientRect()
    const svg = el instanceof SVGElement
    let ink = parse(svg ? style.fill : style.color)
    const fill = svg ? null : parse(style.webkitTextFillColor)
    // A text fill colour, when set, is what is painted; currentColor computes to the colour itself.
    if (fill) ink = fill
    let alpha = ink ? ink[3] : 0
    let hidden = style.visibility !== 'visible' || style.display === 'none' || !box.width || !box.height
    const opacities = []
    for (let n = el; n; n = n.parentElement) {
      const s = getComputedStyle(n)
      if (s.display === 'none') hidden = true
      const o = Number(s.opacity)
      // Design softening on the element itself (dt .8, the library link .85) stays part of the ink; an ancestor faded
      // to nothing, or one still mid-fade at rest, does not.
      if (n === el) alpha *= o
      else opacities.push(o)
      if (n === dialog) break
    }
    const worst = Math.min(...papers(el).map(under => ratio(ink ? over([ink[0], ink[1], ink[2], Math.max(0, Math.min(1, alpha))], under) : under, under)))
    const size = parseFloat(style.fontSize), bold = Number(style.fontWeight) >= 700
    const large = size >= 24 || (bold && size >= 18.66)
    texts.push({
      text: text.slice(0, 28), tag: el.tagName.toLowerCase(), hidden, color: svg ? style.fill : style.color, fill: svg ? 'svg' : style.webkitTextFillColor,
      ancestorsOpacity: Math.min(1, ...opacities), contrast: Math.round(worst * 100) / 100, need: large ? 3 : 4.5,
    })
  }
  return { texts, shutting: dialog.classList.contains('nr-shutting'), running: dialog.getAnimations({ subtree: true }).filter(a => a.playState === 'running').length }
}

/** At rest: the entrance over (no shutting aperture, no view transition) and no animation left in the dialog. */
const quiet = page => page.waitForFunction(() => {
  const d = document.querySelector('dialog.nr-finished[open]')
  return d && !d.classList.contains('nr-shutting') && !document.documentElement.hasAttribute('data-nr-finishing') &&
    d.getAnimations({ subtree: true }).every(a => a.playState !== 'running')
}, null, { timeout: 30000, polling: 100 })

async function closeAndRead(page, tag) {
  const closeBook = page.locator('.nr-end-close')
  await closeBook.click()
  await page.locator('dialog.nr-finished[open]').waitFor({ timeout: 15000 })
  const settled = await quiet(page).then(() => true, () => false)
  await page.waitForTimeout(300)
  if (OUT) await page.screenshot({ timeout: 180000, path: path.join(OUT, tag.replace(/[^a-z0-9]+/gi, '-') + '.png') }).catch(error => console.log('note no screenshot: ' + String(error).split('\n')[0]))
  const seen = await page.evaluate(measure)
  ok(`${tag}: the finished scene comes to rest`, settled && !seen.shutting, { shutting: seen.shutting, running: seen.running })
  if (seen.error) { ok(`${tag}: ${seen.error}`, false); return }
  const words = seen.texts.map(t => t.text)
  ok(`${tag}: the closing words are there (date, figures, actions, library)`, words.includes('Finis') && words.some(w => /library/i.test(w)) && seen.texts.length >= 5, words)
  const bad = seen.texts.filter(t => t.hidden || t.ancestorsOpacity < 1 || t.contrast < t.need)
  ok(`${tag}: every line is visible and reads at AA (${seen.texts.length} texts; lowest ${Math.min(...seen.texts.map(t => t.contrast))}:1)`, bad.length === 0, bad.length ? bad : seen.texts.map(t => `${t.text} ${t.contrast}`))
}

try {
  for (const engine of engines) {
    let browser
    try {
      browser = await (engine === 'webkit' ? webkit : chromium).launch({ headless: true, args: engine === 'chromium' ? ['--mute-audio', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] : [] })
    } catch (error) {
      console.log(`note ${engine} is not installed here: ${String(error).split('\n')[0].slice(0, 160)}`)
      if (process.env.CI) ok(`${engine}: the browser starts`, false)
      continue
    }
    try {
      for (const three of [false, true]) for (const theme of THEMES) {
        const tag = `${engine} ${three ? '3D' : 'flat'} ${theme}`
        const local = {
          'tinct-lab-prefs': JSON.stringify({ theme, compareOpen: false, primaryEdition: 'original-en' }),
          'tinct:reading-time-pending:guest': JSON.stringify({ '2026-12-28': { [BOOK]: { read: 1500, listen: 0 } }, '2027-01-01': { [BOOK]: { read: 900, listen: 0 } } }),
        }
        const context = await readerContext(browser, origin, { init: { handoff: handoffAt(BOOK, LAST, 0), local } })
        if (three) await context.addInitScript(book => sessionStorage.setItem('tinct:book3d-opened', book), BOOK)
        try {
          const page = await context.newPage()
          await page.goto(`${origin}/reader?book=${BOOK}&sharedReader=1&newReader=1&layout=desktop&view=two-page${three ? '&book3d=1' : ''}`)
          await readerReady(page)
          if (three) {
            const stands = await page.waitForFunction(() => window.__book3d?.on === true, null, { timeout: 45000 }).then(() => true, () => false)
            ok(`${tag}: the 3D book stands`, stands)
            if (!stands) continue
          }
          const closeBook = page.locator('.nr-end-close')
          for (let turn = 0; turn < 8 && !await closeBook.isVisible(); turn++) {
            await page.keyboard.press('ArrowRight')
            await closeBook.waitFor({ timeout: 2500 }).catch(() => {})
          }
          if (!await closeBook.isVisible()) { ok(`${tag}: The End's close is reached`, false); continue }
          await closeAndRead(page, tag + ' first close')
          // Back to the last page, and close it again: the second close skips the entrance (.nr-has-closed).
          await page.locator('dialog.nr-finished .nr-finish-return').click()
          await page.locator('dialog.nr-finished[open]').waitFor({ state: 'detached', timeout: 10000 }).catch(() => {})
          await closeBook.waitFor({ timeout: 10000 })
          await closeAndRead(page, tag + ' second close')
        } finally { await context.close() }
      }
    } finally { await browser.close() }
  }
} finally { close() }
console.log(failed ? `\n${failed} failed` : '\nall passed')
process.exit(failed ? 1 : 0)
