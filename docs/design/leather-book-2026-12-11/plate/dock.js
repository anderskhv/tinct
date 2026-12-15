// The book beside the chat panel, as production does it (core/nrBookDock.ts, DESIGN-RULES 10.4a, owner 11 Dec 2026,
// confirmed 15 Dec with a screenshot): chat slides in at the window's right, 280 px wide, and in the same 500 ms the
// book keeps its full height and narrows into the room that is left, its left page edge 28 px from the window.
//
// The text does what production's does: the text layer is squeezed sideways by s and every block is squeezed upright
// by the same s about its own middle, so the letters keep their shape and nothing is laid out again. (Production does
// this per line with stand-in lines; this reference does it per block, which is close enough to show the motion.)
//
// The photographed book must NOT be squeezed with the text: its leather edges would thin, its stacks narrow and its
// grain stretch. It is narrowed the way drawBook itself narrows it, in five strips: the left edge (board, stack,
// margin), the left page middle, the gutter, the right page middle and the right edge. During the motion the strips
// are copies of the resting plate, moved and stretched by transforms only (the two page middles stretch, the other
// three only move), so the motion runs on the compositor. When the book has stopped, the plate is redrawn once, in
// idle time, at its new width, and replaces the strips in the same task. Nothing about the book's look changes at
// the swap: the redraw stretches exactly the same runs.

import { plateStrips } from './book-plate.js'

export const DOCK = { panel: 280, gap: 28, ms: 500, ease: 'cubic-bezier(.22,.8,.24,1)' }

// Pure, same as production's nrDockGeometry: the scale of the page block's width and its slide.
export function dockGeometry(left, width, windowW, o = DOCK) {
  const room = windowW - o.panel - 2 * o.gap
  return { s: Math.max(.4, Math.min(1, room / width)), dx: o.gap - left }
}

// Pure: where the five strips of the plate stand, from one page box to another (CSS px from the canvas's left).
// Returns [x0, x1, y0, y1] per strip: the strip [x0, x1] of the resting canvas is drawn at [y0, y1].
export function stripMoves(plate, fromBox, toBox, canvasWidth, opts = {}, overlap = 2) {
  const a = [0, ...plateStrips(plate, fromBox, opts), canvasWidth]
  const m = plateStrips(plate, toBox, opts)
  const b = [m[0] - (a[1] - a[0]), ...m, m[3] + (a[5] - a[4])]      // the outer strips only move
  return [0, 1, 2, 3, 4].map((i) => {
    const k = (b[i + 1] - b[i]) / (a[i + 1] - a[i])
    const o = i % 2 ? overlap : 0                                    // page middles overlap their neighbours: no seam
    const x0 = Math.max(0, a[i] - o), x1 = Math.min(canvasWidth, a[i + 1] + o)
    return [x0, x1, b[i] + (x0 - a[i]) * k, b[i] + (x1 - a[i]) * k]
  })
}

// state: { s, dx } where the book is going, { drawn } what the canvas shows (both updated). book: the page block (its box is the resting page box). text: the layer holding both
// pages' text. blocks: text blocks squeezed upright (paragraphs, speaker names, running heads, folios).
// canvas: the plate canvas; pageBoxAt(s, dx): the page box drawBook takes for that state (canvas px).
// draw(s, dx): redraws the plate for that state; progress: the same progress the plate is drawn with. followers: elements kept centred under the book (the foot line).
export function setDock(state, open, { book, text, blocks, canvas, plate, pageBoxAt, draw, progress, followers = [], reduced = matchMedia('(prefers-reduced-motion: reduce)').matches }) {
  const from = state.drawn || { s: 1, dx: 0 }                        // what the canvas shows now
  const to = open ? dockGeometry(book.offsetLeft, book.offsetWidth, innerWidth) : { s: 1, dx: 0 }
  Object.assign(state, to)
  const t = reduced ? 'none' : `transform ${DOCK.ms}ms ${DOCK.ease}`
  const w = book.offsetWidth
  const resting = to.s === 1 && to.dx === 0

  // the text: squeezed sideways, every block upright again (letters keep their shape)
  text.style.transformOrigin = '0 0'
  for (const el of [text, ...blocks, ...followers]) { el.style.transition = t; el.style.willChange = 'transform' }
  text.style.transform = resting ? '' : `translateX(${to.dx}px) scaleX(${to.s})`
  for (const el of blocks) el.style.transform = resting ? '' : `scaleY(${to.s})`
  for (const el of followers) el.style.transform = resting ? '' : `translateX(${to.dx + w * (to.s - 1) / 2}px)`

  // the plate: five strips cut from the resting canvas, moved and stretched to where the new drawing will put them
  document.querySelectorAll('.plate-strip').forEach((el) => el.remove())
  const strips = []
  if (!reduced) {
    const ratio = canvas.width / canvas.clientWidth
    const moves = stripMoves(plate, pageBoxAt(from.s, from.dx), pageBoxAt(to.s, to.dx), canvas.clientWidth, { progress, dpr: ratio })
    moves.forEach(([x0, x1], i) => {
      const strip = document.createElement('canvas')
      strip.className = canvas.className + ' plate-strip'
      strip.width = Math.max(1, Math.round((x1 - x0) * ratio)); strip.height = canvas.height
      const sx = strip.getContext('2d')
      sx.drawImage(canvas, Math.round(x0 * ratio), 0, strip.width, canvas.height, 0, 0, strip.width, canvas.height)
      if (i % 2) {
        // keep the overlap only where the book is opaque (board and pages): in the shadow above and below it the two
        // strips would lay the see-through shadow twice and draw a dark tick, so there they only meet
        const [, gy0, , gy1] = plate.geo.pages, box = pageBoxAt(from.s, from.dx), k = box.h / (gy1 - gy0)
        const y0 = Math.ceil((box.y - gy0 * k) * ratio) + 1, y1 = Math.floor((box.y + box.h + (plate.geo.size[1] - gy1) * k) * ratio) - 1
        const ov = Math.round(2 * ratio)
        for (const x of [0, strip.width - ov]) { sx.clearRect(x, 0, ov, y0); sx.clearRect(x, y1, ov, canvas.height - y1) }
      }
      Object.assign(strip.style, { left: `calc(${getComputedStyle(canvas).left} + ${x0}px)`, width: `${x1 - x0}px`, transformOrigin: '0 0', zIndex: i % 2 ? '-2' : '-1' })
      canvas.after(strip); strips.push(strip)
    })
    canvas.style.visibility = 'hidden'
    strips[0].getBoundingClientRect()                                // commit the start before the transition
    moves.forEach(([x0, x1, y0, y1], i) => {
      strips[i].style.transition = t
      strips[i].style.transform = `translateX(${y0 - x0}px) scaleX(${(y1 - y0) / (x1 - x0)})`
    })
  }

  const settle = () => {
    for (const el of [text, ...blocks, ...followers]) { el.style.willChange = ''; el.style.transition = '' }
    // the one heavy step (~100 ms in software Chromium): in idle time, never in a frame of the motion
    const later = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 300 }) : (f) => setTimeout(f, 120)
    const run = () => {
      if (state.s !== to.s || state.dx !== to.dx) return             // a newer dock took over
      draw(to.s, to.dx); state.drawn = { ...to }
      canvas.style.visibility = ''
      for (const strip of strips) strip.remove()                     // same task as the redraw: no frame between
    }
    if (reduced) run(); else later(run)
  }
  if (reduced) { settle(); return to }
  let done = false
  const end = (e) => { if (e && (e.target !== text || e.propertyName !== 'transform')) return; if (done) return; done = true; text.removeEventListener('transitionend', end); settle() }
  text.addEventListener('transitionend', end)
  setTimeout(end, DOCK.ms + 80)
  return to
}
