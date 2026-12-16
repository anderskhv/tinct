// The cover system approved on 30 Nov 2026 (DECISIONS.md; plans, briefs and renderers on the
// claude/happy-brown-0x2zcz branch under docs/design/covers-*-2026-11-30): a painting set in one of
// six layouts, the title in the book's own typeface and auto-fitted, ground and ink from a fixed
// palette, and a title that is always readable (at least 4.5:1 against its ground). Pure helpers,
// shared by scripts/make-book-cover.mjs and its test (src/makeBookCover.test.ts). No network.
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
export const FONT_DIR = resolve(here, '../cover-fonts')

/** The six layouts. Neighbours on a shelf never share one. */
export const LAYOUTS = Object.freeze(['band', 'arch', 'round', 'full', 'panel', 'plate'])

/**
 * The title faces (code: family, weight, style, case, tracking), from the library plan (briefs.py FONTS)
 * plus the two the children's shelves added (AL, RO). Chosen per book by its era and voice; neighbours
 * never share one. Every face is bundled in scripts/cover-fonts (OFL, see fonts.json).
 */
export const FACES = Object.freeze({
  CZ: ['Cinzel', 600, 'normal', 'uppercase', '.06em'],
  MC: ['Marcellus', 400, 'normal', 'none', '.02em'],
  F: ['IM Fell English', 400, 'normal', 'none', '0'],
  FS: ['IM Fell English SC', 400, 'normal', 'none', '.03em'],
  CG: ['Cormorant Garamond', 600, 'italic', 'none', '0'],
  EB: ['EB Garamond', 500, 'normal', 'uppercase', '.14em'],
  PD: ['Playfair Display', 800, 'normal', 'none', '0'],
  UA: ['Uncial Antiqua', 400, 'normal', 'none', '0'],
  FR: ['Fraunces', 900, 'normal', 'none', '0'],
  BD: ['Bodoni Moda', 700, 'normal', 'none', '0'],
  AF: ['Abril Fatface', 400, 'normal', 'none', '.01em'],
  LC: ['Libre Caslon Display', 400, 'normal', 'none', '0'],
  OS: ['Old Standard TT', 700, 'normal', 'none', '0'],
  DM: ['DM Serif Display', 400, 'normal', 'none', '0'],
  SM: ['Sorts Mill Goudy', 400, 'italic', 'none', '0'],
  UF: ['UnifrakturCook', 700, 'normal', 'none', '0'],
  CSC: ['Cormorant SC', 600, 'normal', 'none', '.04em'],
  PO: ['Poiret One', 400, 'normal', 'uppercase', '.08em'],
  JS: ['Josefin Sans', 400, 'normal', 'uppercase', '.12em'],
  IT: ['Italiana', 400, 'normal', 'none', '.02em'],
  GL: ['Gloock', 400, 'normal', 'none', '0'],
  YS: ['Young Serif', 400, 'normal', 'none', '0'],
  AL: ['Alice', 400, 'normal', 'none', '0'],
  RO: ['Rozha One', 400, 'normal', 'none', '0'],
})

/** Grounds (build_plan.py PAL): bright bands, papers for arch/plate/panel, cloths for round. A full cover's ground is the painting's own dark. */
export const PALETTE = Object.freeze({
  band: Object.freeze(['#e6c14e', '#4fb7c0', '#d9714f', '#8fb36a', '#c98bb0', '#6f8fc9', '#e09a3c', '#b5a1d9', '#5fae8f']),
  paper: Object.freeze(['#f1e9d4', '#e9def2', '#dfeae0', '#f3e1d6', '#dde6ef', '#efe7c4', '#f0dfe4', '#e2ecea']),
  cloth: Object.freeze(['#4d1b33', '#1d2d4d', '#1f3d2e', '#3a1f4d', '#123b40', '#5a1e1e', '#2b2f5c']),
})
export const GROUND_KIND = Object.freeze({ band: 'band', arch: 'paper', plate: 'paper', panel: 'paper', round: 'cloth', full: null })
/** The floor every title must clear against its ground (WCAG large-text AA is 3:1; the series asks 4.5:1). */
export const MIN_CONTRAST = 4.5
/** What a chosen ink aims for before the floor applies (build_plan.py fix). */
export const TARGET_CONTRAST = 7
/** The painting prompt's style note (the cover-variety briefs of 30 Nov 2026). */
export const PAINTING_STYLE = 'A painterly book-cover illustration in oils with visible brushwork and fine canvas texture, rich natural colour, '
  + 'clear readable shapes that work at thumbnail size. Portrait 2:3 composition, full bleed: the scene itself continues to all four edges. '
  + 'The top quarter of the picture is quiet open sky, foliage or wall with no important detail, and the bottom eighth is quiet ground '
  + '(a title and author name are added later). No bands, panels, frames, borders or blank strips. '
  + 'Absolutely no text, letters, words, signatures or logos anywhere.'

// ---- Colour ----
export const hexToRgb = hex => { const h = hex.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) }
export const rgbToHex = rgb => '#' + rgb.map(c => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0')).join('')
const lin = c => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
/** WCAG relative luminance of an [r, g, b] colour (0-255). */
export const luminance = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
/** WCAG contrast ratio of two luminances. */
export const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
export const contrast = (a, b) => ratio(luminance(a), luminance(b))

export function rgbToHsv([r, g, b]) {
  const R = r / 255, G = g / 255, B = b / 255, max = Math.max(R, G, B), min = Math.min(R, G, B), d = max - min
  let h = 0
  if (d) h = max === R ? ((G - B) / d) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4
  return [((h / 6) + 1) % 1, max ? d / max : 0, max]
}
export function hsvToRgb(h, s, v) {
  h = ((h % 1) + 1) % 1; s = Math.max(0, Math.min(1, s)); v = Math.max(0, Math.min(1, v))
  const i = Math.floor(h * 6), f = h * 6 - i, p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s)
  const [r, g, b] = [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][i % 6]
  return [r, g, b].map(c => roundHalfEven(c * 255))
}
/** Python's round(): halves go to the even neighbour, so inks come out exactly as build_plan.py made them. */
function roundHalfEven(x) {
  const r = Math.round(x)
  return Math.abs(x - Math.trunc(x)) === 0.5 && r % 2 !== 0 ? r - 1 : r
}
const hueDistance = (a, b) => { const d = Math.abs(a - b) % 1; return Math.min(d, 1 - d) }

/** Darken (step < 0) or lighten (step > 0) an ink in its own hue until it reaches `target` against the ground (build_plan.py fix). */
export function fixInk(ink, ground, step, target = TARGET_CONTRAST) {
  let [h, s, v] = rgbToHsv(ink), c = ink
  for (let i = 0; i < 40; i++) {
    c = hsvToRgb(h, s, v)
    if (contrast(c, ground) >= target) return c
    v = Math.max(0, Math.min(1, v + step))
  }
  return c
}

/** The palette colour of `kind` nearest the painting's accent hue, skipping `avoid` (the shelf neighbours' grounds). */
export function pickGround(kind, accentHue, avoid = []) {
  const skip = new Set(avoid.map(c => c.toLowerCase()))
  const options = PALETTE[kind].filter(c => !skip.has(c))
  const list = options.length ? options : PALETTE[kind]
  return hexToRgb(list.reduce((best, c) => hueDistance(rgbToHsv(hexToRgb(c))[0], accentHue) < hueDistance(rgbToHsv(hexToRgb(best))[0], accentHue) ? c : best))
}

/**
 * The painting's accent: the hue that carries most saturated, mid-bright colour (weighted by s × v, 24
 * bins), and its median saturation (build_plan.py accent). `pixels` is RGB data of the painting at 64×96.
 */
export function accentOf(pixels) {
  const hsv = []
  for (let i = 0; i + 2 < pixels.length; i += 3) {
    const [h, s, v] = rgbToHsv([pixels[i], pixels[i + 1], pixels[i + 2]])
    if (s > 0.28 && v > 0.25 && v < 0.95) hsv.push([h, s, v])
  }
  if (hsv.length < 30) return { hue: 0.1, saturation: 0.3 }
  const bins = new Array(24).fill(0)
  for (const [h, s, v] of hsv) bins[Math.min(23, Math.floor(h * 24))] += s * v
  const k = bins.indexOf(Math.max(...bins))
  const sats = hsv.map(x => x[1]).sort((a, b) => a - b)
  const mid = sats.length / 2
  return { hue: (k + 0.5) / 24, saturation: sats.length % 2 ? sats[Math.floor(mid)] : (sats[mid - 1] + sats[mid]) / 2 }
}

/** A full cover's shade: the darkest quarter of the painting's top 30%, brought to a deep tone (build_plan.py tint_dark). `rows` are RGB rows of the whole painting. */
export function darkTint(pixels, width, height) {
  const top = Math.floor(height * 0.3), values = []
  for (let y = 0; y < top; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 3
    values.push([pixels[i], pixels[i + 1], pixels[i + 2]])
  }
  const lum = c => c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114
  const sorted = values.map(lum).sort((a, b) => a - b)
  // numpy percentile (linear) at 25.
  const pos = 0.25 * (sorted.length - 1), lo = Math.floor(pos), cut = sorted[lo] + (sorted[Math.min(lo + 1, sorted.length - 1)] - sorted[lo]) * (pos - lo)
  const dark = values.filter(c => lum(c) <= cut)
  const mean = [0, 1, 2].map(i => dark.reduce((sum, c) => sum + c[i], 0) / dark.length)
  const scale = 26 / Math.max(1, lum(mean))
  return mean.map(c => Math.round(Math.min(90, Math.max(4, c * scale))))
}

/**
 * Ground and ink for a layout (build_plan.py): a band or paper or cloth from the palette nearest the
 * painting's accent, ink in the ground's own hue taken to 7:1; on a full cover the ground is the shade
 * cut from the painting's dark and the ink a pale tone of its accent. A round cover's ink is gold, or
 * with roundInk 'tint' a pale tone of the cloth.
 */
export function colours(layout, { accentHue, tint = null, avoid = [], roundInk = 'gold' }) {
  if (!LAYOUTS.includes(layout)) throw new Error(`unknown layout ${layout}`)
  if (layout === 'full') {
    if (!tint) throw new Error('a full cover needs the painting\'s tint')
    return { tint, ink: fixInk(hsvToRgb(accentHue, 0.38, 0.97), tint, +0.03) }
  }
  const ground = pickGround(GROUND_KIND[layout], accentHue, avoid)
  const gh = rgbToHsv(ground)[0]
  if (layout === 'band') return { ground, ink: fixInk(hsvToRgb(gh, 0.8, 0.3), ground, -0.04) }
  if (layout === 'round') return { ground, ground2: ground.map(c => Math.floor(c * 0.6)), ink: fixInk(roundInk === 'tint' ? hsvToRgb(gh, 0.3, 0.95) : [220, 185, 104], ground, +0.03) }
  return { ground, ink: fixInk(hsvToRgb(gh, 0.75, 0.4), ground, -0.04) }
}

/**
 * A title's contrast against what is behind it: the ground's colour, or on a full cover the brightest 2%
 * (98th percentile luminance) of the painting and shade behind the title box. `behind` is RGB data.
 */
export function titleContrast(ink, { ground = null, behind = null }) {
  if (ground) return contrast(ink, ground)
  const lums = []
  for (let i = 0; i + 2 < behind.length; i += 3) lums.push(luminance([behind[i], behind[i + 1], behind[i + 2]]))
  lums.sort((a, b) => a - b)
  const pos = 0.98 * (lums.length - 1), lo = Math.floor(pos)
  const bright = lums[lo] + (lums[Math.min(lo + 1, lums.length - 1)] - lums[lo]) * (pos - lo)
  return ratio(luminance(ink), bright)
}

// ---- Layout (540×810 CSS px; the cover is rendered at 2×, 1080×1620) ----
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const AUTHOR = `font-family:'EB Garamond',Georgia,serif;font-size:16px;letter-spacing:.14em;text-transform:uppercase`
/** The title's text: `|` breaks the line; numerals and regnal names keep to their word. */
export function titleHtml(title) {
  return title.split('|').map(part => esc(part).replace(/ (I{1,3}|IV|V|VI{0,3}|\d+)\b/g, ' $1').replace(/Part /g, 'Part ').replace(/^(Henry|Richard) /, '$1 ')).join('<br>')
}
const titleBox = (b, box, extra = '') => `<div id="t" data-h="${box.h}" style="position:absolute;left:${box.x}px;width:${box.w}px;top:${box.y}px;height:${box.h}px;display:flex;align-items:center;justify-content:center;text-align:center;${extra}">
  <div id="tt" style="font-family:'${b.face[0]}',Georgia,serif;font-weight:${b.face[1]};font-style:${b.face[2]};text-transform:${b.face[3]};letter-spacing:${b.face[4]};color:${b.ink};line-height:1.04;text-wrap:balance;max-width:${box.w}px">${titleHtml(b.title)}</div></div>`

/** The cover's markup for one layout (render-all.cjs, the renderer of the 114 library covers). `b`: { title, author, face, ink, ground, ground2, tint, pos, zoom }. */
export function layoutHtml(layout, b, image) {
  const pos = b.pos || '50% 55%'
  switch (layout) {
    case 'band': return `<div class="c" style="background:${b.ground}">${titleBox(b, { x: 30, y: 30, w: 480, h: 160 })}
   <div style="position:absolute;top:200px;left:0;right:0;text-align:center"><div style="width:58px;height:2px;background:${b.ink};margin:0 auto 10px"></div><div style="${AUTHOR};color:${b.ink}">${esc(b.author)}</div></div>
   <img src="${image}" style="position:absolute;left:0;top:262px;width:540px;height:548px;object-fit:cover;object-position:${pos}"><div style="position:absolute;left:0;right:0;top:262px;height:5px;background:${b.ink}"></div></div>`
    case 'arch': return `<div class="c" style="background:${b.ground}"><div style="position:absolute;inset:14px;border:1.5px solid ${b.ink};opacity:.55"></div>${titleBox(b, { x: 34, y: 40, w: 472, h: 160 })}
   <div style="position:absolute;left:92px;top:214px;width:356px;height:482px;border-radius:178px 178px 4px 4px;overflow:hidden;box-shadow:0 0 0 3px ${b.ground},0 0 0 5px ${b.ink}"><img src="${image}" style="width:100%;height:100%;object-fit:cover;object-position:${pos}"></div>
   <div style="position:absolute;bottom:46px;left:0;right:0;text-align:center;color:${b.ink};${AUTHOR}">${esc(b.author)}</div></div>`
    case 'round': return `<div class="c" style="background:radial-gradient(120% 90% at 50% 40%,${b.ground},${b.ground2})">${titleBox(b, { x: 34, y: 44, w: 472, h: 160 })}
   <div style="position:absolute;left:70px;top:226px;width:400px;height:400px;border-radius:50%;overflow:hidden;box-shadow:0 0 0 4px ${b.ground2},0 0 0 6px ${b.ink},0 0 0 14px ${b.ground2},0 0 0 15px ${b.ink}80">
     <img src="${image}" style="width:100%;height:100%;object-fit:cover;object-position:${pos};transform:scale(${b.zoom || 1.1});transform-origin:${pos}"></div>
   <div style="position:absolute;bottom:68px;left:0;right:0;text-align:center;color:${b.ink}"><div style="width:22px;height:1.5px;background:${b.ink};margin:0 auto 14px"></div><span style="${AUTHOR}">${esc(b.author)}</span></div></div>`
    case 'full': { const c = b.tint.join(','); return `<div class="c"><img src="${image}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">
   <div style="position:absolute;inset:0;background:linear-gradient(to bottom,rgba(${c},.94) 0%,rgba(${c},.88) 20%,rgba(${c},.5) 33%,rgba(${c},0) 46%,rgba(${c},0) 76%,rgba(${c},.8) 92%,rgba(${c},.9) 100%)"></div>
   ${titleBox(b, { x: 34, y: 40, w: 472, h: 170 }, `text-shadow:0 2px 10px rgba(${c},.9)`)}
   <div style="position:absolute;bottom:44px;left:0;right:0;text-align:center;color:${b.ink};${AUTHOR}">${esc(b.author)}</div></div>` }
    case 'panel': return `<div class="c" style="background:${b.ground}"><img src="${image}" style="position:absolute;left:0;top:0;width:540px;height:556px;object-fit:cover;object-position:${pos}">
   <div style="position:absolute;left:0;right:0;top:556px;height:4px;background:${b.ink}"></div><div style="position:absolute;left:0;right:0;top:564px;height:1.5px;background:${b.ink}"></div>
   ${titleBox(b, { x: 30, y: 578, w: 480, h: 136 })}<div style="position:absolute;bottom:36px;left:0;right:0;text-align:center;color:${b.ink};${AUTHOR}">${esc(b.author)}</div></div>`
    case 'plate': return `<div class="c" style="background:${b.ground}">${titleBox(b, { x: 34, y: 40, w: 472, h: 150 })}
   <div style="width:58px;height:2px;background:${b.ink};position:absolute;left:241px;top:204px"></div>
   <div style="position:absolute;left:50px;top:236px;width:440px;height:390px;padding:9px;border:1.5px solid ${b.ink};background:${b.ground}"><img src="${image}" style="width:100%;height:100%;object-fit:cover;object-position:${pos};display:block"></div>
   <div style="position:absolute;bottom:56px;left:0;right:0;text-align:center;color:${b.ink};${AUTHOR}">${esc(b.author)}</div></div>`
    default: throw new Error(`unknown layout ${layout}`)
  }
}

/** @font-face rules for every bundled face (file:// URLs: the page is loaded from a file, never from Google). */
export function fontFaceCss() {
  const { faces } = JSON.parse(readFileSync(resolve(FONT_DIR, 'fonts.json'), 'utf8'))
  return faces.map(f => `@font-face{font-family:'${f.family}';font-style:${f.style};font-weight:${f.weight};font-display:block;src:url("file://${resolve(FONT_DIR, f.file)}") format('truetype')}`).join('\n')
}

/** The approved covers' plan (layout, face, ground, ink per book), for keeping a new book unlike its shelf neighbours. */
export function approvedPlan() {
  return JSON.parse(readFileSync(resolve(here, '../cover-plan-2026-11-30.json'), 'utf8'))
}
