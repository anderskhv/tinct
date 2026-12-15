#!/usr/bin/env node
// A new book's cover in the series system approved on 30 Nov 2026 (DECISIONS.md: cover variety, titles,
// layouts, children's shelves, library covers, approval). Every new book gets one before release.
//
//   XAI_API_KEY=… node scripts/make-book-cover.mjs --id treasure-island \
//     --title "Treasure|Island" --author "Robert Louis Stevenson" --layout panel --face AF \
//     --scene "Long John Silver with his parrot on his shoulder, on the deck of the Hispaniola…" \
//     [--neighbours kidnapped,the-jungle-book] [--n 3] [--out artifacts/covers]
//
//   node scripts/make-book-cover.mjs … --painting path/to/painting.jpg     (set type over a painting you have; no spend)
//
// 1. Paints --n candidates of --scene with xAI's image model (about $0.04 each, grok-imagine-image-2.0) under the
//    series style note (scripts/lib/cover-design.mjs PAINTING_STYLE): a painterly scene with its own colour and
//    light, quiet space at the top and bottom, no lettering. With --painting it paints nothing.
// 2. Sets the cover in one of the six layouts (--layout band | arch | round | full | panel | plate) with the book's
//    own title face (--face, a code from FACES in cover-design.mjs: Cinzel, IM Fell English, Abril Fatface…), the
//    title auto-fitted to its box (| forces a line break), the author in EB Garamond small capitals. Ground and ink
//    come from the palette (build_plan.py): the band, paper or cloth nearest the painting's accent hue, skipping the
//    grounds of --neighbours (books beside it on its shelf, read from scripts/cover-plan-2026-11-30.json), ink in the
//    ground's hue taken to 7:1; a full cover's shade is the painting's own dark. --ink / --ground override.
// 3. Measures the title: ink against the ground, or on a full cover against the brightest 2% of what is behind the
//    title. Below 4.5:1 the cover is refused (nothing written, exit 1): choose another layout, ground or ink.
// 4. Writes <out>/<id>/<id>-<k>@2x.webp (1080×1620, the cover) and <id>-<k>.webp (540×810, the same resized),
//    the painting, and <id>-<k>.json (the plan row). Copy the chosen pair to public/covers/v2/<id>@2x.webp and
//    <id>.webp, bump COVER_ART_TAG in public/lab/book-cover.js if it replaces a cover, and add the plan row to
//    scripts/cover-plan-2026-11-30.json. Nothing is published by this script.
//
// Fonts are bundled in scripts/cover-fonts (OFL, fonts.json); nothing is loaded from Google. Run from app/. Uses
// playwright (installed) to set the type and sharp for WebP.
import { chromium } from 'playwright'
import sharp from 'sharp'
import fs from 'node:fs/promises'
import path from 'node:path'
import { parseArgs } from 'node:util'
import {
  FACES, LAYOUTS, MIN_CONTRAST, PAINTING_STYLE,
  accentOf, approvedPlan, colours, darkTint, fontFaceCss, hexToRgb, layoutHtml, rgbToHex, titleContrast,
} from './lib/cover-design.mjs'

const { values: a } = parseArgs({ options: {
  id: { type: 'string' }, title: { type: 'string' }, author: { type: 'string' }, scene: { type: 'string' },
  layout: { type: 'string' }, face: { type: 'string' }, painting: { type: 'string' }, neighbours: { type: 'string', default: '' },
  ink: { type: 'string' }, ground: { type: 'string' }, 'round-ink': { type: 'string', default: 'gold' }, pos: { type: 'string', default: '50% 55%' },
  n: { type: 'string', default: '3' }, out: { type: 'string', default: 'artifacts/covers' }, model: { type: 'string', default: 'grok-imagine-image-2.0' },
} })
const fail = message => { console.error(message); process.exit(1) }
for (const k of ['id', 'title', 'author', 'layout', 'face']) if (!a[k]) fail(`--${k} is required`)
if (!a.painting && !a.scene) fail('--scene is required (or --painting to set type over an existing painting)')
if (!a.painting && !process.env.XAI_API_KEY) fail('XAI_API_KEY is not set')
if (!LAYOUTS.includes(a.layout)) fail(`--layout must be one of ${LAYOUTS.join(', ')}`)
const face = FACES[a.face]
if (!face) fail(`--face must be one of ${Object.keys(FACES).join(', ')}`)
const hex = /^#[0-9a-f]{6}$/i
for (const k of ['ink', 'ground']) if (a[k] && !hex.test(a[k])) fail(`--${k} must be a #rrggbb colour`)

// The shelf neighbours: their grounds are skipped, and sharing their layout or face is flagged.
const plan = new Map(approvedPlan().covers.map(row => [row.id, row]))
const neighbours = a.neighbours.split(',').map(s => s.trim()).filter(Boolean).map(id => plan.get(id) || fail(`--neighbours: no approved cover for ${id}`))
for (const row of neighbours) {
  if (row.layout === a.layout) console.warn(`warning: ${row.id} beside it is also a ${a.layout} cover`)
  if (row.face === a.face) console.warn(`warning: ${row.id} beside it is also set in ${face[0]}`)
}

const out = path.resolve(a.out, a.id)
await fs.mkdir(out, { recursive: true })
const FONT_CSS = fontFaceCss()
const page = body => `<!doctype html><meta charset="utf-8"><style>${FONT_CSS}
html,body{margin:0}.c{width:540px;height:810px;position:relative;overflow:hidden}</style>${body}`

/** The painting's colours: accent hue (64×96 sample) and, for a full cover, its dark tint. */
async function analyse(file) {
  const small = await sharp(file).removeAlpha().resize(64, 96, { fit: 'fill' }).raw().toBuffer()
  const { hue } = accentOf(small)
  const whole = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  return { hue, tint: darkTint(whole.data, whole.info.width, whole.info.height) }
}

/** Fit the title: the largest size from 50 px (capitals) or 66 px down whose lines stay inside the title box (render-all.cjs). */
const fitTitle = p => p.evaluate(() => {
  const box = document.getElementById('t'), t = document.getElementById('tt'), H = +box.dataset.h
  let s = t.style.textTransform === 'uppercase' ? 50 : 66
  for (; s >= 18; s -= 1) {
    t.style.fontSize = s + 'px'
    if (t.scrollHeight <= H && t.scrollWidth <= box.clientWidth + 1) {
      const r = document.createRange(); r.selectNodeContents(t)
      if ([...r.getClientRects()].every(x => x.right <= box.getBoundingClientRect().right + 1)) break
    }
  }
  return s
})

async function paint(k) {
  const response = await fetch('https://api.x.ai/v1/images/generations', { method: 'POST', headers: { Authorization: `Bearer ${process.env.XAI_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: a.model, prompt: `${a.scene} ${PAINTING_STYLE}`, n: 1, response_format: 'b64_json', aspect_ratio: '2:3' }) })
  if (!response.ok) { console.error(`painting ${k}: ${response.status} ${(await response.text()).slice(0, 300)}`); return null }
  const file = path.join(out, `${a.id}-${k}-painting.jpg`)
  await fs.writeFile(file, Buffer.from((await response.json()).data[0].b64_json, 'base64'))
  return file
}

const browser = await chromium.launch()
let refused = 0
try {
  const count = a.painting ? 1 : Number(a.n)
  for (let k = 1; k <= count; k++) {
    const art = a.painting ? path.resolve(a.painting) : await paint(k)
    if (!art) continue
    const { hue, tint } = await analyse(art)
    const chosen = colours(a.layout, { accentHue: hue, tint, avoid: neighbours.map(row => row.ground).filter(Boolean), roundInk: a['round-ink'] })
    if (a.ground && chosen.ground) { chosen.ground = hexToRgb(a.ground); if (chosen.ground2) chosen.ground2 = chosen.ground.map(c => Math.floor(c * 0.6)) }
    if (a.ink) chosen.ink = hexToRgb(a.ink)
    const b = { title: a.title, author: a.author, face, pos: a.pos, zoom: 1.1, ink: rgbToHex(chosen.ink), ground: chosen.ground && rgbToHex(chosen.ground), ground2: chosen.ground2 && rgbToHex(chosen.ground2), tint: chosen.tint }
    // A page loaded from a file, so the painting and the bundled fonts (file:// URLs) are allowed to load.
    const image = 'file://' + art
    const html = path.join(out, `${a.id}-${k}.html`)
    const p = await browser.newPage({ viewport: { width: 540, height: 810 }, deviceScaleFactor: 2 })
    const load = async body => {
      await fs.writeFile(html, page(body)); await p.goto('file://' + html); await p.evaluate(() => document.fonts.ready)
      const ok = await p.evaluate(([family, weight, style]) => document.fonts.check(`${style} ${weight} 20px '${family}'`) && [...document.images].every(img => img.naturalWidth > 0), face)
      if (!ok) throw new Error('the painting or the title face did not load')
    }
    // Contrast: the ground, or on a full cover the brightest 2% behind the title (the shaded painting, title hidden).
    let ratio
    if (a.layout === 'full') {
      await load(layoutHtml('full', b, image).replace('id="tt" style="', 'id="tt" style="visibility:hidden;'))
      await fitTitle(p)
      const r = await p.evaluate(() => { const e = document.getElementById('tt').getBoundingClientRect(); return { x: Math.max(0, Math.round(e.x)), y: Math.round(e.y), width: Math.round(e.width), height: Math.round(e.height) } })
      const behind = await sharp(await p.screenshot({ clip: r })).removeAlpha().raw().toBuffer()
      ratio = titleContrast(chosen.ink, { behind })
    } else {
      ratio = titleContrast(chosen.ink, { ground: chosen.ground })
    }
    await load(layoutHtml(a.layout, b, image))
    const size = await fitTitle(p)
    await p.waitForTimeout(120)
    const row = { id: a.id, layout: a.layout, face: a.face, ground: b.ground || null, ink: b.ink, titleSize: size, contrast: Math.round(ratio * 10) / 10, ...(b.tint ? { tint: b.tint } : {}) }
    if (ratio < MIN_CONTRAST) {
      console.error(`refused ${a.id}-${k}: title contrast ${ratio.toFixed(2)}:1 is below ${MIN_CONTRAST}:1 (${JSON.stringify(row)}); try another layout, --ground or --ink`)
      refused++
      await p.close(); await fs.rm(html)
      continue
    }
    const png = await p.locator('.c').screenshot(); await p.close(); await fs.rm(html)
    const twoX = path.join(out, `${a.id}-${k}@2x.webp`), oneX = path.join(out, `${a.id}-${k}.webp`)
    await sharp(png).webp({ quality: 86, effort: 6 }).toFile(twoX)
    await sharp(png).resize(540, 810, { kernel: 'lanczos3' }).webp({ quality: 86, effort: 6 }).toFile(oneX)
    await fs.writeFile(path.join(out, `${a.id}-${k}.json`), JSON.stringify(row, null, 1) + '\n')
    console.log('wrote', twoX, `(${a.layout}, ${face[0]} ${size}px, contrast ${ratio.toFixed(1)}:1)`)
  }
} finally {
  await browser.close()
}
if (refused) process.exit(1)
