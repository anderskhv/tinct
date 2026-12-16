// Draws the photographed book under the live text: the real board, page stacks, gutter, paper grain and the book's
// own cast shadow, from three layers cut from one photograph (build-plate.py). Colour is not in the images: the board
// takes the book's cover colour and the pages the theme's paper colour, so one set of images serves every book and
// every theme. The window decides the book's shape, so each half is drawn as a nine-slice: board edges, page stacks,
// the gutter and the head's dip into it keep their size; only the flat middle of the page stretches (plain grain).
// Text is never drawn here: the canvas lies under the pages' DOM text, which is untouched.

export async function loadPlate(base) {
  const url = (f) => new URL(f, base).href
  const img = (f) => new Promise((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = url(f) })
  const [geo, pages, board, shadow] = await Promise.all([
    fetch(url('plate.json')).then((r) => r.json()), img('pages-shade.webp'), img('board-shade.webp'), img('shadow-shade.webp'),
  ])
  return { geo, pages, board, shadow }
}

// The drawing's columns, in device px, exactly as drawBook places them (one function for both, so they agree to the
// pixel). Each half has one stretched run: the plain middle of the page; everything else keeps its size.
function layout(geo, pageBox, progress, dpr) {
  const [gx0, gy0, gx1, gy1] = geo.pages
  const [GW, GH] = geo.size
  const s = pageBox.h / (gy1 - gy0) * dpr                     // device px per image px
  const X = (v) => Math.round(v * dpr), S = (v) => Math.round(v * s)
  const top = X(pageBox.y) - S(gy0), bottom = X(pageBox.y + pageBox.h) + S(GH - gy1)
  const mid = X(pageBox.x + pageBox.w / 2)
  // leaves left out of each stack (image px): none without progress. The left stack is the pages already read, so on
  // the first page there is none (the board comes right up to the page); it grows as you read. The right stack is the
  // pages to come and thins the same way towards the end (Anders, 16 Dec 2026: "stack should only appear after some
  // pages have been turned"; was at most 70% of either stack left out).
  const [L0, L1] = geo.stacks.left, [R0, R1] = geo.stacks.right
  const p = progress == null ? null : Math.max(0, Math.min(1, progress))
  const cutL = p == null ? 0 : Math.round((L1 - L0) * (1 - p))
  const cutR = p == null ? 0 : Math.round((R1 - R0) * p)
  const left = X(pageBox.x) - S(gx0), right = X(pageBox.x + pageBox.w) + S(GW - gx1)
  const { outer, inner } = geo.insets, sp = geo.spine
  // Source columns → destination columns, per half. A cut drops leaves from inside the stack: the board moves in by
  // their width and the page edge stays where the app puts it. Only the third run of each half stretches.
  const Lx = left + S(cutL), Rx = right - S(cutR)
  const l2 = Lx + S(L0) + S(outer - L0 - cutL)
  const r3 = Rx - S(GW - R1) - S(R1 - cutR - (GW - outer))
  const columns = [
    [0, L0, Lx, Lx + S(L0)],                          // left board edge
    [L0 + cutL, outer, Lx + S(L0), l2],               // left stack (less the cut) and margin
    [outer, sp - inner, l2, mid - S(inner)],          // left page, stretched
    [sp - inner, sp, mid - S(inner), mid],            // left gutter
    [sp, sp + inner, mid, mid + S(inner)],            // right gutter
    [sp + inner, GW - outer, mid + S(inner), r3],     // right page, stretched
    [GW - outer, R1 - cutR, r3, Rx - S(GW - R1)],     // right margin and stack (less the cut)
    [R1, GW, Rx - S(GW - R1), Rx],                    // right board edge
  ]
  return { GW, GH, X, S, top, bottom, Lx, Rx, columns, strips: [l2, mid - S(inner), mid + S(inner), r3] }
}

// Where the drawn book may stretch, in CSS px from the canvas's left: [a, b, c, d]. Between a and b, and between c and
// d, lies the plain middle of each page (the only runs drawBook stretches); outside them the board edges, stacks, margin
// and gutter keep their size. Used to narrow or widen the book smoothly (dock.js) without redrawing it every frame.
// Pass the same progress and dpr the drawing was (or will be) made with.
export function plateStrips(plate, pageBox, { progress, dpr = window.devicePixelRatio || 1 } = {}) {
  return layout(plate.geo, pageBox, progress, dpr).strips.map((v) => v / dpr)
}

// canvas: covers the book with room to spare on every side: at least geo.shadowPad × scale (about 140 CSS px on a
//   755 px-high page), or the shadow is cut off. Its parent must not clip it (no overflow: hidden).
// pageBox: the app's page block, both pages, in CSS px relative to the canvas's top-left ({ x, y, w, h }).
// paper: the theme's paper colour. coverTop / coverBottom: the book's leather colour (covers.json or cloth.json).
// progress (optional, 0…1): how far into the book. Shows fewer leaves in the left stack at the start and fewer in the
//   right stack at the end, by leaving leaves out of the photo (cropping), never by squeezing it.
// board (default true): false draws no board (a boardless Dark). shadow (default 1): strength of the cast shadow.
// shadowReach (CSS px, optional): the app's case. Draws a soft shadow from the board's outline that ends within about
//   this distance under the foot (less at the head and sides). Without it, the photograph's full shadow is drawn.
// room (optional): the colour behind the book ('#e4ddcd' or 'rgb(…)'). The shadow is drawn in that colour, deepened
//   (each channel to the 6th power, halved), so it darkens the room without greying it. Without it the shadow is black.
//   Work shadowReach out from the foot line (STEPS.md step 5); the photo's own shadow runs ~140 px under the foot.
// The room's colour, deepened: each channel (0…1) to the 6th power, halved. #e4ddcd → rgb(55,44,30): a warm deep
// brown on a warm room, near black on a dark one. null when the colour can't be read (the shadow stays black).
export function shadowColour(room) {
  if (!room) return null
  let c = String(room).trim().match(/^#([0-9a-f]{6})$/i)?.[1]
  let v = c ? [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16)) : String(room).match(/rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/)?.slice(1, 4).map(Number)
  if (!v) return null
  v = v.map((x) => Math.round(255 * (x / 255) ** 6 * .5))
  return `rgb(${v.join(',')})`
}

export function drawBook(canvas, plate, { pageBox, paper, coverTop, coverBottom, progress, board = true, shadow = 1, shadowReach, room, dpr = window.devicePixelRatio || 1 }) {
  const { geo } = plate
  const PAD = geo.shadowPad || 0
  const W = Math.round(canvas.clientWidth * dpr), H = Math.round(canvas.clientHeight * dpr)
  canvas.width = W; canvas.height = H
  const { GW, GH, X, S, top, bottom, Lx, Rx, columns } = layout(geo, pageBox, progress, dpr)
  const { top: t, bottom: b } = geo.insets
  const paint = (ctx, img, pad = 0) => {
    const P = pad ? S(pad) : 0
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'   // without it the leather shimmers into a weave
    // rows (and, for the photo's shadow, an extra band on every side: the padding is its own slice)
    const sy = [0, t, GH - b, GH].map((v) => v + pad), dy = [top, top + S(t), bottom - S(b), bottom]
    const cols = columns.map(([a, z, d0, d1]) => [a + pad, z + pad, d0, d1])
    if (pad) {
      sy.unshift(0); dy.unshift(top - P); sy.push(GH + 2 * pad); dy.push(bottom + P)
      cols.unshift([0, pad, Lx - P, Lx]); cols.push([GW + pad, GW + 2 * pad, Rx, Rx + P])
    }
    for (const [sx0, sx1, dx0, dx1] of cols) for (let j = 0; j < sy.length - 1; j++) {
      if (sx1 <= sx0 || dx1 <= dx0 || dy[j + 1] <= dy[j]) continue
      ctx.drawImage(img, sx0, sy[j], sx1 - sx0, sy[j + 1] - sy[j], dx0, dy[j], dx1 - dx0, dy[j + 1] - dy[j])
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
  const tint = shadowColour(room) || 'rgb(0,0,0)'
  if (shadow > 0 && shadowReach != null) {
    // The app's short shadow is drawn from the board's own outline: three soft copies of it (a close contact shadow, a
    // wider one, and a faint wide shade on the room), each a little lower than the board. They follow its rounded
    // corners exactly and fade evenly, so there is no band along the sides and no square end at the corners (the
    // photo's shadow squeezed into a few px did both). The first two end within about shadowReach under the foot; the
    // third is faint enough (under 1% on the room behind the foot line) to run past it.
    const r = shadowReach * dpr
    const [shape, sx] = surface(); paint(sx, board ? plate.board : plate.pages)   // boardless: the pages cast it
    const [c, x] = surface(), OFF = W + 4 * r          // draw the shape off-canvas and keep only its shadow
    const rgb = tint.match(/\d+/g).join(',')
    for (const [blur, dy, a] of [[r * .45, r * .18, .5], [r * 1.1, r * .45, .28], [r * 4, r * .5, .16]]) {
      x.shadowColor = `rgba(${rgb},${a * shadow})`; x.shadowBlur = blur; x.shadowOffsetX = OFF; x.shadowOffsetY = dy
      x.drawImage(shape, -OFF, 0)
    }
    ctx.drawImage(c, 0, 0)
  } else if (shadow > 0 && plate.shadow) {
    // The photograph's full shadow (no reach given): deep under the foot, light at the sides.
    const [full, fx] = surface(); paint(fx, plate.shadow, PAD)
    fx.globalCompositeOperation = 'source-in'; fx.fillStyle = tint; fx.fillRect(0, 0, W, H)
    ctx.globalAlpha = shadow; ctx.drawImage(full, 0, 0); ctx.globalAlpha = 1
  }
  if (board) ctx.drawImage(layer(plate.board, (x) => { const g = x.createLinearGradient(0, top, 0, bottom); g.addColorStop(0, coverTop); g.addColorStop(1, coverBottom); return g }, 'overlay'), 0, 0)
  ctx.drawImage(layer(plate.pages, () => paper, 'multiply'), 0, 0)
}
