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
  // leaves left out of each stack (image px): none without progress; at most 70% of the stack
  const [L0, L1] = geo.stacks.left, [R0, R1] = geo.stacks.right
  const p = progress == null ? null : Math.max(0, Math.min(1, progress))
  const cutL = p == null ? 0 : Math.round((L1 - L0) * .7 * (1 - p))
  const cutR = p == null ? 0 : Math.round((R1 - R0) * .7 * p)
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
// shadowReach (CSS px, optional): squeezes the shadow into this distance from the board, same depth at the edge.
// room (optional): the colour behind the book ('#e4ddcd' or 'rgb(…)'). The shadow is drawn in that colour, deepened
//   (each channel to the 6th power, halved), so it darkens the room without greying it. Without it the shadow is black.
//   The photo's shadow runs ~140 px under the foot; the app's foot line stands 26 px under the book, so use ~22.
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
    const P = pad ? (shadowReach == null ? S(pad) : Math.min(S(pad), X(shadowReach))) : 0
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'   // without it the leather shimmers into a weave
    // rows (and, for the shadow, an extra band on every side: the padding is its own slice, so squeezing it with
    // shadowReach never moves the shadow's edge away from the board's)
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
  if (shadow > 0 && plate.shadow) {
    const [full, fx] = surface(); paint(fx, plate.shadow, PAD)
    // A black shadow on a warm room reads grey. A real one is the room's own colour, deeper: tint it.
    const tint = shadowColour(room)
    if (tint) { fx.globalCompositeOperation = 'source-in'; fx.fillStyle = tint; fx.fillRect(0, 0, W, H) }
    ctx.globalAlpha = shadow
    if (shadowReach == null) ctx.drawImage(full, 0, 0)
    else {
      // Squeezed into a few px, the shadow would stop in a hard edge (a faint box round the book). Soften it by about
      // its own reach: shrink it k times, draw it back up (bilinear). Works in every browser (no ctx.filter).
      const k = Math.max(2, Math.round(Math.min(S(PAD), X(shadowReach)) * .75))
      const small = document.createElement('canvas'); small.width = Math.ceil(W / k); small.height = Math.ceil(H / k)
      const sx = small.getContext('2d'); sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = 'high'
      sx.drawImage(full, 0, 0, small.width, small.height)
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(small, 0, 0, small.width * k, small.height * k)
    }
    ctx.globalAlpha = 1
  }
  if (board) ctx.drawImage(layer(plate.board, (x) => { const g = x.createLinearGradient(0, top, 0, bottom); g.addColorStop(0, coverTop); g.addColorStop(1, coverBottom); return g }, 'overlay'), 0, 0)
  ctx.drawImage(layer(plate.pages, () => paper, 'multiply'), 0, 0)
}
