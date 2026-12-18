#!/usr/bin/env node
/**
 * Every real panel of the new reader is the paper strip from its control, in exactly the bar's colour, with its
 * curved joins (docs/design/reader-redesign/build/TESTS.md § 6, row S2; DESIGN-RULES.md 9.2b, 9.2c). With the switch
 * on, in the Book and the Dark theme, on the spread, the margin reader and the phone page, each panel is opened from
 * its own control in the top bar and read off the screen at device scale 1:
 *   - under a bar: the pixels 2, 8 and 20px above the panel's top edge and 2 and 8px below it, at three x positions
 *     over the panel that hold no text or icon, are identical (difference 0 in every channel)
 *   - the computed background colours of the bar, the panel and each nr-panel-join are equal
 *   - desktop: one 16 x 16 nr-panel-join against each side that is not the window's edge, its top at the bar's
 *     bottom edge, none on a side that is the window's edge; the pixel 2px outside the side and 2px below the bar's
 *     hairline has the panel's colour, the pixel 14px outside and 14px below does not
 * Owner ruling 9 Dec 2026 (owner round 1, scenario 5): bar and panel are --nr-bar, the bar has a 1px hairline under it,
 * and a panel starts 1px up, over that hairline (its top edge is the bar's bottom edge less 1px); the hairline runs
 * along the joins' curve, so a join's inner pixel is read 2px out.
 *   - it closes on Escape, on a click outside it and on its own control, and focus returns to the control
 * Built dist, every /api/ and every other host stubbed; headless. Run: npm run build && node scripts/check-new-reader-panels.mjs
 * With TINCT_ORIGIN=https://tinct.app it runs against the site (RELEASE.md § 4, R6): AI, Talk and narration stubbed.
 */
import { chromium } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'

// The built dist, or with TINCT_ORIGIN the site itself (production, RELEASE.md § 4 R6), the paid routes stubbed.
const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const PAID = /\/api\/(?:lab-chat|chat|lab-chapter-notes|lab-catch-up|lab-recap|lab-voice-[^/]+|voice-session|narration\/.*|dictation|audio-file|audio-manifest)(?:$|\?)/
const { origin, close } = await serveDist(DIST).catch(error => { console.error(`check-new-reader-panels: ${error.message}`); process.exit(2) })
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
const results = []
const ok = (label, pass, detail) => { results.push(pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined && !pass ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`) }

const LAYOUTS = [
  { name: 'spread', phone: false, query: 'layout=desktop&view=two-page' },
  { name: 'margin', phone: false, query: 'layout=desktop&view=margin' },
  { name: 'phone', phone: true, query: 'layout=phone' },
]
// The panels under the bar, and the control that opens each (DESIGN-RULES.md 9.1, 9.2).
const DESKTOP_PANELS = [
  { name: 'contents', control: 'nr-header-chapter' },
  { name: 'reading now', control: 'nr-header-title' },
  { name: 'edition', control: 'nr-header-edition' },
  { name: 'Aa', control: 'nr-header-aa' },
  { name: 't menu', control: 'nr-header-t' },
]
const PHONE_PANELS = [
  { name: 'contents', control: 'nr-header-chapter' },
  { name: 't menu', control: 'nr-header-t' },
  { name: 'reading now', control: 'nr-header-title', sheet: true },
]

async function openReader(layout, theme) {
  const context = await browser.newContext({
    viewport: layout.phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    hasTouch: layout.phone, isMobile: layout.phone, deviceScaleFactor: 1, serviceWorkers: 'block',
  })
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === origin && REMOTE_ORIGIN && PAID.test(url.pathname)) return route.fulfill({ status: 503, json: { error: 'stubbed by the new reader checks' } })
    if (url.origin === origin) return route.continue()
    if (url.hostname.endsWith('.supabase.co')) return route.fulfill(url.pathname === '/auth/v1/user' ? { status: 401, json: {} } : { json: url.pathname.startsWith('/rest/v1/') ? [] : {} })
    return route.fulfill({ status: 404, body: '' })
  })
  await context.addInitScript(prefsTheme => {
    localStorage.setItem('tinct:selection-actions-used', '1')
    if (!sessionStorage.getItem('qa:prefs-set')) {
      localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme: prefsTheme }))
      sessionStorage.setItem('qa:prefs-set', '1')
    }
    HTMLMediaElement.prototype.play = async function () { this.muted = true }
  }, theme)
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?${layout.query}&sharedReader=1&newReader=1&book=moby-dick`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true', null, { timeout: 45000 })
  await page.waitForTimeout(1500)
  return { context, page, errors }
}

const panelOpen = page => page.locator('[data-testid="nr-panel"]').count().then(n => n > 0)
async function waitPanel(page, open, ms = 3000) {
  const end = Date.now() + ms
  while (Date.now() < end) { if (await panelOpen(page) === open) return true; await page.waitForTimeout(100) }
  return false
}
async function openPanel(page, control) {
  const button = page.locator(`[data-testid="${control}"]`).first()
  if (!await button.count()) return false
  // A phone page shows its bar on a tap; a first tap that only shows the bar is followed by a second.
  for (let i = 0; i < 2; i++) {
    if (await button.isVisible()) await button.click()
    else await page.mouse.click(195, 420)
    if (await waitPanel(page, true, 2500)) return true
  }
  return false
}

// The geometry, colours and clean probe columns of the open panel, read from the page.
const measure = page => page.evaluate(() => {
  const panel = document.querySelector('[data-testid="nr-panel"]')
  const bar = document.querySelector('[data-testid="nr-header"]')
  if (!panel || !bar) return null
  const p = panel.getBoundingClientRect()
  const b = bar.getBoundingClientRect()
  const bg = el => getComputedStyle(el).backgroundColor
  const joins = [...document.querySelectorAll('[data-testid="nr-panel-join"]')].map(join => {
    const r = join.getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height, side: join.classList.contains('is-left') ? 'left' : join.classList.contains('is-right') ? 'right' : '?', bg: bg(join) }
  })
  // Every drawn thing in the bar and in the panel's first 12px (text, icons, a ring, a rule, a filled box): a probe
  // column keeps 3px clear of each.
  const busy = []
  // The parts of an element that draw: all of it for text, icons, a shadow or a filled box; only its edges for a border.
  const drawn = (node, r, ground) => {
    const whole = [[r.left - 3, r.right + 3, r.top, r.bottom]]
    if (['svg', 'img', 'canvas', 'i', 'b', 'input'].includes(node.tagName.toLowerCase())) return whole
    if (!node.childElementCount && node.textContent.trim()) return whole
    // A ring drawn by a pseudo-element (the phone's t, its pill): the element and 10px round it.
    // A pseudo-element that only enlarges the hit area on a touch screen (access/styles.css, --nr-hit: 1) draws nothing.
    if ([':before', ':after'].some(pseudo => { const s = getComputedStyle(node, pseudo); return s.content !== 'none' && s.content !== 'normal' && s.getPropertyValue('--nr-hit').trim() !== '1' })) {
      return [[r.left - 10, r.right + 10, r.top - 10, r.bottom + 10]]
    }
    const style = getComputedStyle(node)
    if (style.boxShadow !== 'none' || (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0)) return whole
    const bg = style.backgroundColor
    if (bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent' && bg !== ground) return whole
    const edge = side => parseFloat(style[`border${side}Width`]) > 0 && style[`border${side}Style`] !== 'none'
    const parts = []
    if (edge('Top')) parts.push([r.left - 3, r.right + 3, r.top, r.top + 2])
    if (edge('Bottom')) parts.push([r.left - 3, r.right + 3, r.bottom - 2, r.bottom])
    if (edge('Left')) parts.push([r.left - 3, r.left + 3, r.top, r.bottom])
    if (edge('Right')) parts.push([r.right - 3, r.right + 3, r.top, r.bottom])
    return parts
  }
  const take = el => {
    const ground = getComputedStyle(el).backgroundColor
    for (const node of el.querySelectorAll('*')) {
      const r = node.getBoundingClientRect()
      if (!r.width || !r.height || r.width > window.innerWidth * 0.6) continue
      busy.push(...drawn(node, r, ground))
    }
  }
  take(bar)
  take(panel)
  const top = Math.round(p.top)
  const freeFrom = above => {
    const free = []
    for (let x = Math.ceil(p.left) + 24; x <= Math.floor(p.right) - 24; x++) {
      if (!busy.some(([l, r, t, bt]) => x >= l && x <= r && bt >= top - above - 1 && t <= top + 9)) free.push(x)
    }
    return free.length >= 3 ? [free[0], free[Math.floor(free.length / 2)], free[free.length - 1]] : []
  }
  // 20px above the edge stands in the bar's line of text; under a control whose words fill the panel's width (the
  // edition panel under "original · 1851 ∨") the columns are taken at 8 and 2px above only, and the check says so.
  let columns = freeFrom(20)
  let reach = 20
  if (!columns.length) { columns = freeFrom(8); reach = 8 }
  return {
    panel: { x: p.left, y: p.top, w: p.width, h: p.height, bg: bg(panel) }, bar: { bottom: b.bottom, bg: bg(bar) },
    joins, columns, reach, windowWidth: window.innerWidth, phone: panel.classList.contains('is-phone'), sheet: panel.classList.contains('is-sheet'),
  }
})

async function pixels(page, probes) {
  const shot = await page.screenshot()
  return page.evaluate(async ({ png, probes }) => {
    const image = new Image()
    image.src = `data:image/png;base64,${png}`
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width; canvas.height = image.height
    const g = canvas.getContext('2d')
    g.drawImage(image, 0, 0)
    return probes.map(([px, py]) => [...g.getImageData(Math.round(px), Math.round(py), 1, 1).data.slice(0, 3)])
  }, { png: shot.toString('base64'), probes })
}
const same = (a, b) => a.every((value, index) => value === b[index])
// Owner feedback, Anders, 18 Dec 2026 (Scroll with the t menu and Appearance open: "the top bar in this layout is wrong,
// should be same color as background and you can't see the icons … you also see some weirdness here … in all themes"):
// and of the first build of it, "shouldn't the menu be the same color as the top bar?"): on the margin reader the open bar
// and the panel are one surface in the desk's own colour (--nr-room-margin, not --nr-bar), and no join fills the corner
// beside the panel. Rule 9.2c stands on the spread and in Compare. ERRATA.md, the row of 18 Dec 2026.
const deskBar = layout => layout.name === 'margin'
const roomOf = page => page.evaluate(() => getComputedStyle(document.querySelector('.lab[data-new-reader="1"]')).backgroundColor)
/** The margin reader's bar and panel: one colour across the panel's top edge (within 2 levels above it: in Scroll the top roller's soft shadow reaches the bar's last pixels, open or closed). */
const oneSurface = (seen, perColumn) => {
  const near = (a, b) => a.every((value, index) => Math.abs(value - b[index]) <= 2)
  const below = seen.filter((_, i) => (i % perColumn) >= perColumn - 2)
  return below.every(px => same(px, below[0])) && seen.every(px => near(px, below[0]))
}

for (const layout of LAYOUTS) {
  for (const theme of ['book', 'dark']) {
    const { context, page, errors } = await openReader(layout, theme)
    for (const panel of layout.phone ? PHONE_PANELS : DESKTOP_PANELS) {
      const label = `${layout.name} ${theme} ${panel.name}`
      const opened = await openPanel(page, panel.control)
      ok(`${label}: opens from its control`, opened)
      if (!opened) continue
      await page.waitForTimeout(500)
      const m = await measure(page)
      if (!panel.sheet) {
        ok(`${label}: the panel's top edge is the bar's bottom edge, over its 1px hairline`, Math.abs(m.panel.y - (m.bar.bottom - 1)) < 0.5, { panel: m.panel.y, bar: m.bar.bottom })
        ok(`${label}: three clear columns over the panel`, m.columns.length === 3, m.columns)
        const top = Math.round(m.panel.y)
        const probes = m.columns.flatMap(x => (m.reach === 20 ? [-20, -8, -2, 2, 8] : [-8, -2, 2, 8]).map(dy => [x, top + dy]))
        const seen = probes.length ? await pixels(page, probes) : [[-1, -1, -1], [0, 0, 0]]
        if (deskBar(layout)) {
          const room = await roomOf(page)
          ok(`${label}: across the panel's top edge bar and panel are one colour (owner feedback 18 Dec 2026)`, seen.length > 0 && oneSurface(seen, m.reach === 20 ? 5 : 4), seen)
          ok(`${label}: bar and panel compute the desk's own colour and no join is drawn (owner feedback 18 Dec 2026)`, m.bar.bg === room && m.panel.bg === room && m.joins.every(join => join.w === 0 && join.h === 0), { room, bar: m.bar.bg, panel: m.panel.bg, joins: m.joins })
          // Where a scrim dims the desk the corner beside the panel is the dimmed desk, not the panel's colour.
          const out = m.panel.x > 0.5 && await page.locator('[data-testid="nr-scrim"]').count() ? await pixels(page, [[m.columns[1] ?? m.panel.x + m.panel.w / 2, top + 2], [m.panel.x - 2, m.panel.y + 3]]) : null
          if (out) ok(`${label}: beside the panel's top corner there is no shape in the panel's colour (owner feedback 18 Dec 2026)`, !same(out[0], out[1]), out)
        } else {
        ok(`${label}: ${m.reach === 20 ? "20, " : ""}8 and 2px above the top edge and 2 and 8px below are one colour (rule 9.2c)`, seen.every(px => same(px, seen[0])), seen)
        ok(`${label}: the bar, the panel and every join compute one background (rule 9.2c)`,
          m.bar.bg === m.panel.bg && m.joins.every(join => join.bg === m.panel.bg), { bar: m.bar.bg, panel: m.panel.bg, joins: m.joins.map(join => join.bg) })
        }
        if (!m.phone && !deskBar(layout)) {
          const leftEdge = m.panel.x <= 0.5
          const rightEdge = m.panel.x + m.panel.w >= m.windowWidth - 0.5
          const want = (leftEdge ? 0 : 1) + (rightEdge ? 0 : 1)
          ok(`${label}: one join on each side that is not the window's edge, none on an edge`, m.joins.length === want
            && (leftEdge || m.joins.some(join => join.side === 'left')) && (rightEdge || m.joins.some(join => join.side === 'right')), m.joins)
          ok(`${label}: each join is 16 x 16 with its top at the panel's top edge`, m.joins.every(join => join.w === 16 && join.h === 16 && Math.abs(join.y - m.panel.y) < 0.5), m.joins)
          const sides = []
          if (!leftEdge) sides.push([m.panel.x - 2, m.panel.x - 14])
          if (!rightEdge) sides.push([m.panel.x + m.panel.w + 2, m.panel.x + m.panel.w + 14])
          // The panel's paper, read 2px under its top edge in a clear column (the same pixel the 9.2c probes above read).
          // It was read 20px down, where the t menu's first row may stand once the edition part moved 14px right to sit
          // 30px from ▶ (owner ruling 11 Dec 2026), and the sample landed on the row's ink.
          const paperAt = [m.columns[1] ?? m.panel.x + m.panel.w / 2, top + 2]
          const curve = await pixels(page, [paperAt, ...sides.flatMap(([inX, outX]) => [[inX, m.panel.y + 3], [outX, m.panel.y + 15]])])
          const paper = curve[0]
          for (let i = 0; i < sides.length; i++) {
            ok(`${label}: join ${i + 1} is the panel's colour 2px out and 3px down, and not 14px out and 15px down (rule 9.2b)`,
              same(curve[1 + i * 2], paper) && !same(curve[2 + i * 2], paper), { inside: curve[1 + i * 2], outside: curve[2 + i * 2], paper })
          }
        }
      }
      // Closing: Escape, a click outside, its own control; focus back on the control each time.
      await page.keyboard.press('Escape')
      const closedByEscape = await waitPanel(page, false)
      const focusBack = await page.evaluate(control => document.activeElement?.closest?.(`[data-testid="${control}"]`) !== null
        || document.activeElement?.getAttribute?.('data-testid') === control, panel.control)
      ok(`${label}: Escape closes it`, closedByEscape)
      ok(`${label}: focus returns to its control`, focusBack, await page.evaluate(() => document.activeElement?.outerHTML?.slice(0, 120)))
      if (await openPanel(page, panel.control)) {
        const box = await page.locator('[data-testid="nr-panel"]').boundingBox()
        const viewport = page.viewportSize()
        // A point outside the panel and below the bar: the page under the scrim or the clear catcher.
        const outside = panel.sheet ? [viewport.width / 2, 60] : box.x > 120 ? [60, viewport.height - 80] : [viewport.width - 40, viewport.height - 80]
        await page.mouse.click(outside[0], outside[1])
        ok(`${label}: a click outside closes it`, await waitPanel(page, false), outside)
      } else ok(`${label}: opens again`, false)
      if (await openPanel(page, panel.control)) {
        if (panel.sheet) {
          // A bottom card covers the bar under its scrim; its own × stands for the control (rule 7.7).
          await page.locator('[data-testid="nr-panel"] [data-testid="nr-panel-close"]').first().click()
          ok(`${label}: its close closes it`, await waitPanel(page, false))
        } else {
          await page.locator(`[data-testid="${panel.control}"]`).first().click()
          ok(`${label}: its own control closes it`, await waitPanel(page, false))
        }
      } else ok(`${label}: opens a third time`, false)
      await page.waitForTimeout(300)
    }
    ok(`${layout.name} ${theme}: no page error`, errors.length === 0, errors)
    await context.close()
  }
}

// Dark, the panels that leave the page undimmed (rule 9.3): Aa, Advanced and Font on the desktop layouts take --nr-bar-docked
// for bar, panel and joins, so the panel stands out from the page (owner approval, Anders, 11 Dec 2026: "go"; rule 9.2c).
const lightness = colour => {
  const [r, g, b] = colour.match(/[\d.]+/g).slice(0, 3).map(value => {
    const c = Number(value) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y
}
for (const layout of LAYOUTS.filter(entry => !entry.phone)) {
  const { context, page, errors } = await openReader(layout, 'dark')
  const label0 = `${layout.name} dark`
  const read = async name => {
    const label = `${label0} ${name}`
    ok(`${label}: panel is open`, await waitPanel(page, true))
    await page.waitForTimeout(500)
    const m = await measure(page)
    const tokens = await page.evaluate(() => {
      const root = document.querySelector('.lab[data-new-reader="1"]')
      const resolve = value => { const probe = document.createElement('div'); probe.style.background = value; root.append(probe); const out = getComputedStyle(probe).backgroundColor; probe.remove(); return out }
      const style = getComputedStyle(root)
      return { docked: resolve(style.getPropertyValue('--nr-bar-docked').trim()), paper: resolve(style.getPropertyValue('--nr-paper').trim()), panel: document.querySelector('[data-testid="nr-panel"]').dataset.panel }
    })
    ok(`${label}: the panel is ${name}`, tokens.panel === name.toLowerCase(), tokens)
    const room = deskBar(layout) ? await roomOf(page) : null
    if (deskBar(layout)) ok(`${label}: bar and panel are the desk's own colour, no join drawn (owner feedback 18 Dec 2026)`, m.bar.bg === room && m.panel.bg === room && m.joins.every(join => join.w === 0), { bar: m.bar.bg, panel: m.panel.bg, joins: m.joins, room })
    else ok(`${label}: bar, panel and every join are --nr-bar-docked, one colour`, m.bar.bg === tokens.docked && m.panel.bg === tokens.docked && m.joins.every(join => join.bg === tokens.docked), { bar: m.bar.bg, panel: m.panel.bg, joins: m.joins.map(join => join.bg), docked: tokens.docked })
    const top = Math.round(m.panel.y)
    const probes = m.columns.flatMap(x => (m.reach === 20 ? [-20, -8, -2, 2, 8] : [-8, -2, 2, 8]).map(dy => [x, top + dy]))
    const seen = probes.length ? await pixels(page, probes) : []
    if (deskBar(layout)) ok(`${label}: no seam: bar and panel are one colour across the panel's top edge`, m.columns.length === 3 && oneSurface(seen, m.reach === 20 ? 5 : 4), seen)
    else ok(`${label}: no seam: the pixels above and below the panel's top edge are the same`, m.columns.length === 3 && seen.every(px => same(px, seen[0])), seen)
    const difference = Math.round((lightness(tokens.paper) - lightness(m.bar.bg)) * 100) / 100
    // On the margin reader bar and panel are the desk itself (owner feedback 18 Dec 2026), 4.55 L* under Dark's page:
    // the 5 L* of the 11 Dec approval was --nr-bar-docked's, which the margin reader no longer takes.
    if (deskBar(layout)) ok(`${label}: the page is lighter than bar and panel, the desk's own colour`, difference > 0, { paper: tokens.paper, bar: m.bar.bg, difference })
    else ok(`${label}: the page is at least 5 L* lighter than bar and panel`, difference >= 5, { paper: tokens.paper, bar: m.bar.bg, difference })
  }
  ok(`${label0}: Aa opens`, await openPanel(page, 'nr-header-aa'))
  await read('aa')
  await page.locator('[data-testid="nr-panel"] [data-row="advanced"]').click()
  await read('advanced')
  await page.locator('[data-testid="nr-panel"] .nr-s-row:has-text("Font")').first().click()
  await read('font')
  await page.keyboard.press('Escape')
  ok(`${label0}: closed again`, await waitPanel(page, false))
  // Closed, and with the t menu (which dims the page), Dark's own --nr-bar is unchanged.
  ok(`${label0}: the t menu keeps Dark's --nr-bar (#222327), not --nr-bar-docked`, await openPanel(page, 'nr-header-t') && await page.waitForTimeout(500).then(() => true) && await page.evaluate(desk => {
    // On the margin reader bar and panel are the desk's own colour (owner feedback 18 Dec 2026), Dark's #151618.
    const bar = getComputedStyle(document.querySelector('[data-testid="nr-header"]')).backgroundColor
    return desk ? bar === 'rgb(21, 22, 24)' && getComputedStyle(document.querySelector('[data-testid="nr-panel"]')).backgroundColor === bar : bar === 'rgb(34, 35, 39)'
  }, deskBar(layout)))
  ok(`${label0}: no page error`, errors.length === 0, errors)
  await context.close()
}

await browser.close()
close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} checks passed${REMOTE_ORIGIN ? ` on ${REMOTE_ORIGIN}` : ''}`)
process.exit(failed ? 1 : 0)
