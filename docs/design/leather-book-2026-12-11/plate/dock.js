// The book beside the chat panel. When chat opens on the right, the whole book (plate canvas, pages, text, running
// heads, folios) shrinks UNIFORMLY and slides into the room left of the panel; the line under the book follows.
//
// Why uniform and not sideways (scaleX): the book is a photograph. Squeezed sideways, its leather edges get thinner,
// the grain stretches, the stacks narrow and the letters go thin, and every fix for that (stand-in lines, redraws per
// frame) costs work and frames. A uniform scale is one compositor transform: nothing is laid out again (no page, line
// or reading place can move), clicks, selection and highlights keep working, and it runs at full frame rate.
//
// Only transforms change during the 500 ms. The plate is redrawn ONCE, after the book has stopped, at the size it is
// now shown (devicePixelRatio × scale), so the leather is pixel-sharp at rest; it is never redrawn during the motion.

// gap: room between the PAGE BOX and the window edge / the panel. The board, stacks and shadow stand ~15 px outside the
// page box, so production's 28 leaves the leather almost touching the panel; 44 leaves ~29 px of room either side.
export const DOCK = { panel: 280, gap: 44, ms: 500, ease: 'cubic-bezier(.22,.8,.24,1)', min: .6 }

// Pure: where the book stands beside an open panel. box = the book's resting box in window px { left, top, w, h }.
// Returns the uniform scale s and the slide (dx, dy) for `transform: translate(dx, dy) scale(s)` with origin 0 0:
// the book is centred in the room left of the panel and keeps its middle line, so the room above and below it
// stays equal. s never goes above 1 (a wide window keeps the book as it is) or below `min`.
export function dockGeometry(box, windowW, o = DOCK) {
  const room = windowW - o.panel - 2 * o.gap
  const s = Math.max(o.min, Math.min(1, room / box.w))
  const left = (windowW - o.panel - box.w * s) / 2
  const top = box.top + (box.h - box.h * s) / 2
  return { s, dx: left - box.left, dy: top - box.top }
}

// Opens or closes the dock. book: the element holding the plate canvas and the pages (it must not be the element
// whose size the plate drawer reads from, or that size must be read untransformed: clientWidth/clientHeight are).
// followers: elements that move with the book's foot (the progress line), each { el, at: 'foot' }.
// redraw(scale): called once when the book has come to rest, to redraw the plate for that scale.
export function setDock(book, open, { followers = [], redraw, reduced = matchMedia('(prefers-reduced-motion: reduce)').matches } = {}) {
  const box = { left: book.offsetLeft, top: book.offsetTop, w: book.offsetWidth, h: book.offsetHeight }
  const { s, dx, dy } = open ? dockGeometry(box, innerWidth) : { s: 1, dx: 0, dy: 0 }
  const moving = [book, ...followers.map((f) => f.el)]
  const t = reduced ? 'none' : `transform ${DOCK.ms}ms ${DOCK.ease}`
  for (const el of moving) { el.style.transition = t; el.style.willChange = 'transform' }
  book.style.transformOrigin = '0 0'
  book.style.transform = open ? `translate(${dx}px, ${dy}px) scale(${s})` : ''
  // the foot line: keeps its own size, stays centred under the book and the same distance under its foot
  const footShift = (box.h * s + dy) - box.h
  const centreShift = dx + box.w * s / 2 - box.w / 2
  for (const f of followers) f.el.style.transform = open ? `translate(${centreShift}px, ${footShift}px)` : ''
  const settle = () => {
    for (const el of moving) { el.style.willChange = ''; el.style.transition = '' }  // text re-rasterises sharp
    // The redraw is the one heavy step (~100 ms in software Chromium): give it an idle moment so it never shares a
    // frame with the last of the motion (the book's or the panel's).
    const later = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 300 }) : (f) => setTimeout(f, 120)
    if (redraw) later(() => redraw(s))
  }
  if (reduced) { settle(); return s }
  let done = false
  const end = (e) => { if (e && (e.target !== book || e.propertyName !== 'transform')) return; if (done) return; done = true; book.removeEventListener('transitionend', end); settle() }
  book.addEventListener('transitionend', end)
  setTimeout(end, DOCK.ms + 80)   // a transition that never ran (same value) sends no transitionend
  return s
}
