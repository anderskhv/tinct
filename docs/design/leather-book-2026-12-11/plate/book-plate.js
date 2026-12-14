// Draws the photographed book under the live text: the real board, page stacks, gutter and paper grain, from two
// greyscale layers cut from one photograph (build-plate.py). Colour is not in the images: the board takes the book's
// cover colour and the pages the theme's paper colour, so one pair of images serves every book and every theme.
// The window decides the book's shape, so each half is drawn as a nine-slice: board edges, page stacks, the gutter
// and the head's dip into it keep their size; only the flat middle of the page stretches (it is plain grain there).
// Text is never drawn here: the canvas lies under the pages' DOM text, which is untouched.

export async function loadPlate(base) {
  const url = (f) => new URL(f, base).href
  const img = (f) => new Promise((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = url(f) })
  const [geo, pages, board] = await Promise.all([fetch(url('plate.json')).then((r) => r.json()), img('pages-shade.webp'), img('board-shade.webp')])
  return { geo, pages, board }
}

// canvas: covers the book with room to spare (for the board, which stands outside the pages).
// pageBox: the app's page block, both pages, in CSS px relative to the canvas's top-left ({ x, y, w, h }).
// paper: the theme's paper colour. coverTop / coverBottom: the book's cover colour (cloth.json top / bottom).
export function drawBook(canvas, plate, { pageBox, paper, coverTop, coverBottom, dpr = window.devicePixelRatio || 1 }) {
  const { geo, pages, board } = plate
  const [gx0, gy0, gx1, gy1] = geo.pages
  const [GW, GH] = geo.size
  const s = pageBox.h / (gy1 - gy0) * dpr                     // device px per image px
  const W = Math.round(canvas.clientWidth * dpr), H = Math.round(canvas.clientHeight * dpr)
  canvas.width = W; canvas.height = H
  const X = (v) => Math.round(v * dpr)
  const top = X(pageBox.y) - Math.round(gy0 * s), bottom = X(pageBox.y + pageBox.h) + Math.round((GH - gy1) * s)
  const mid = X(pageBox.x + pageBox.w / 2)
  const halves = [
    { sx: [0, geo.spine], dx: [X(pageBox.x) - Math.round(gx0 * s), mid], l: geo.insets.outer, r: geo.insets.inner },
    { sx: [geo.spine, GW], dx: [mid, X(pageBox.x + pageBox.w) + Math.round((GW - gx1) * s)], l: geo.insets.inner, r: geo.insets.outer },
  ]
  const { top: t, bottom: b } = geo.insets
  const paint = (ctx, img) => {
    for (const h of halves) {
      const sxs = [h.sx[0], h.sx[0] + h.l, h.sx[1] - h.r, h.sx[1]]
      const dxs = [h.dx[0], h.dx[0] + Math.round(h.l * s), h.dx[1] - Math.round(h.r * s), h.dx[1]]
      const sys = [0, t, GH - b, GH]
      const dys = [top, top + Math.round(t * s), bottom - Math.round(b * s), bottom]
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++)
        ctx.drawImage(img, sxs[i], sys[j], sxs[i + 1] - sxs[i], sys[j + 1] - sys[j], dxs[i], dys[j], dxs[i + 1] - dxs[i], dys[j + 1] - dys[j])
    }
  }
  const surface = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d')] }
  // one layer: the image's shape, filled with a colour, then the photograph's light laid over it
  const layer = (img, fill, blend) => {
    const [shape, sx] = surface(); paint(sx, img)
    const [c, x] = surface()
    x.drawImage(shape, 0, 0)
    x.globalCompositeOperation = 'source-in'; x.fillStyle = fill(x); x.fillRect(0, 0, W, H)
    x.globalCompositeOperation = blend; paint(x, img)
    x.globalCompositeOperation = 'destination-in'; x.drawImage(shape, 0, 0)
    return c
  }
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, W, H)
  ctx.drawImage(layer(board, (x) => { const g = x.createLinearGradient(0, top, 0, bottom); g.addColorStop(0, coverTop); g.addColorStop(1, coverBottom); return g }, 'overlay'), 0, 0)
  ctx.drawImage(layer(pages, () => paper, 'multiply'), 0, 0)
}
