// Usage (from app/): serve docs/design/leather-book-2026-12-11 on :8765 (python3 -m http.server 8765), bundle the port
// (npx esbuild src/lab/newReader/delight/cover.ts --bundle --format=iife --global-name=__mine --outfile=/tmp/mine-cover.js),
// then: node scripts/delight/cover-parity.cjs /tmp/mine-cover.js /tmp/cover-parity.json
// Pixel parity of the ported cover (drawCover 'inset') and marble against the reference's own functions, drawn in the
// same browser at the same sizes. Pass: mean |Δ| < 2/255 and no 32 × 32 block above 12/255 (CODER-PROMPT Proof 3).
const { chromium } = require('playwright')
const fs = require('fs')
const [mineJs, out] = process.argv.slice(2)
;(async () => {
  const b = await chromium.launch()
  const p = await b.newPage({ viewport: { width: 800, height: 600 }, deviceScaleFactor: 1 })
  await p.goto('http://localhost:8765/delight/study.html')
  await p.addScriptTag({ content: fs.readFileSync(mineJs, 'utf8') })
  const res = await p.evaluate(async () => {
    const src0 = await (await fetch('/delight/delight.js')).text()
    const src = src0.replace('export async function init', 'async function init').replace(/import\.meta\.url/g, '"http://localhost:8765/delight/delight.js"').replace(/document\.head\.append\(Object\.assign[\s\S]*$/, '')
      + '\n;return { drawCover, marble, set: (l, a, k) => { leatherImg = l; artImg = a; K = k } }'
    const R = new Function(src)()
    const img = (s) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = s })
    const leather = await img('/handoff/leather-grain.webp'), art = await img('/delight/library/romeo-and-juliet.png')
    await document.fonts.load('500 20px "EB Garamond"')
    const covers = (await (await fetch('/plate/covers.json')).json()).covers
    const cmp = (a, c) => {
      const w = a.width, h = a.height, da = a.getContext('2d').getImageData(0, 0, w, h).data, db = c.getContext('2d').getImageData(0, 0, w, h).data
      let sum = 0, worst = 0
      for (let i = 0; i < da.length; i += 4) sum += (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2])) / 3
      for (let by = 0; by < h; by += 32) for (let bx = 0; bx < w; bx += 32) {
        let s = 0, n = 0
        for (let y = by; y < Math.min(h, by + 32); y++) for (let x = bx; x < Math.min(w, bx + 32); x++) { const o = (y * w + x) * 4; s += (Math.abs(da[o] - db[o]) + Math.abs(da[o + 1] - db[o + 1]) + Math.abs(da[o + 2] - db[o + 2])) / 3; n++ }
        worst = Math.max(worst, s / n)
      }
      return { mean: +(sum / (w * h)).toFixed(4), worstBlock: +worst.toFixed(4) }
    }
    const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })
    const out = []
    for (const c of covers) {
      R.set(leather, art, { cover: { value: c.top + ',' + c.bottom } })
      for (const [w, h] of [[155.25, 232.9], [672, 808]]) {
        const a = canvas(Math.round(w * 2), Math.round(h * 2)), m = canvas(a.width, a.height)
        const xa = a.getContext('2d'); xa.scale(2, 2); R.drawCover(xa, w, h, { style: 'inset', art, colours: c, unit: h })
        const xm = m.getContext('2d'); xm.scale(2, 2); window.__mine.drawCover(xm, w, h, { art, colours: c, leather, unit: h })
        out.push({ what: `cover ${c.id} ${w}x${h}`, ...cmp(a, m) })
      }
      const ra = R.marble(656, 792), rm = window.__mine.marble(656, 792, c.top)
      out.push({ what: `marble ${c.id} 656x792`, ...cmp(ra, rm) })
    }
    return out
  })
  for (const r of res) console.log(`${r.what.padEnd(28)} mean ${(r.mean).toFixed(4)}/255  worst 32x32 ${r.worstBlock.toFixed(4)}/255  ${r.mean < 2 && r.worstBlock <= 12 ? 'PASS' : 'FAIL'}`)
  fs.writeFileSync(out, JSON.stringify(res, null, 1))
  await b.close()
})()
