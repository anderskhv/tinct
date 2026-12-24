#!/usr/bin/env node
/**
 * After `vite build`: every page in dist links the fonts' stylesheet as `/fonts/tinct-fonts.css?v=<first 10 hex of
 * the file's sha256>`, so the Worker keeps it a year, immutable (src/worker/lib/staticCache.ts). It is render-blocking
 * in the reader's head: untagged, it was revalidated on every load, a round trip before the first frame, the book
 * opening's included (10 Dec 2026 measurement). A new file always has a new address. References the Worker writes
 * into pages it composes itself stay untagged and keep revalidating. Pure functions are exported for the unit test;
 * the stamp runs only when this file is the entry.
 */
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const FONT_CSS = '/fonts/tinct-fonts.css'
// A quoted reference to the stylesheet, with or without an earlier tag.
const REFERENCE = /(["'])\/fonts\/tinct-fonts\.css(?:\?v=[\w.-]*)?\1/g

function fontCssTag(source) {
  return crypto.createHash('sha256').update(source).digest('hex').slice(0, 10)
}

function stampFontCss(html, tag) {
  return html.replace(REFERENCE, (_match, quote) => `${quote}${FONT_CSS}?v=${tag}${quote}`)
}

function htmlFiles(dir) {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...htmlFiles(full))
    else if (entry.name.endsWith('.html')) out.push(full)
  }
  return out
}

function main() {
  const dist = path.resolve(__dirname, '..', 'dist')
  const css = path.join(dist, 'fonts', 'tinct-fonts.css')
  if (!fs.existsSync(css)) throw new Error(`Missing ${css}`)
  const tag = fontCssTag(fs.readFileSync(css))
  let pages = 0
  for (const file of htmlFiles(dist)) {
    const html = fs.readFileSync(file, 'utf8')
    if (!html.includes(FONT_CSS)) continue
    const stamped = stampFontCss(html, tag)
    if (stamped !== html) { fs.writeFileSync(file, stamped); pages++ }
  }
  // The library's warm list of the reader's files (scripts/readerWarmList.ts) names the same stylesheet.
  const warm = path.join(dist, 'lab', 'reader-warm.json')
  if (fs.existsSync(warm)) fs.writeFileSync(warm, stampFontCss(fs.readFileSync(warm, 'utf8'), tag))
  if (!fs.readFileSync(path.join(dist, 'app.html'), 'utf8').includes(`${FONT_CSS}?v=${tag}`)) throw new Error('app.html does not link the tagged fonts stylesheet')
  console.log(`[font css] ${FONT_CSS}?v=${tag} in ${pages} pages`)
}

module.exports = { FONT_CSS, fontCssTag, stampFontCss }

if (require.main === module) main()
