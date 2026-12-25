// The book's flight from the shelf to the reader's desk (Book mode), begun by the library at the tap and carried on by the
// reader's page on the same clock (newReader/opening/openingRun.ts `kept.fly`). It used to begin in the reader's page: the
// tapped card crept upwards for the 450 ms the page took to load, then shot off (Anders, 25 Dec 2026, on a recording:
// "still not one fast continuous journey ... it's still the beginning"). The compositor flies it here, so neither the
// library's picture nor the page load holds it back.
//
// `ms` carries the book to within `rest` of its place; it goes on growing over `tail` while the reader arrives.
export const FLIGHT = { ms: 780, tail: 440, rest: .02, rise: .3, fall: .34 };

/** How far along the flight is at `t` ms: it gathers speed from the tap, keeps it, and slows only as it lands. */
export function flightProgress(t) {
  const { ms, tail, rest } = FLIGHT, a = FLIGHT.rise * ms, d = FLIGHT.fall * ms;
  const slow = 2 * rest / tail, v = (1 - rest - slow * d / 2) / (ms - a / 2 - d / 2);
  t = Math.max(0, Math.min(ms + tail, t));
  if (t < a) return v * t * t / (2 * a);
  if (t < ms - d) return v * (t - a / 2);
  if (t < ms) { const left = ms - t; return 1 - rest - slow * left - (v - slow) * left * left / (2 * d); }
  const left = ms + tail - t;
  return 1 - slow * left * left / (2 * tail);
}

/** The reader's open book, as its page lays it out: a tablet lying flat has its own (editions/edges.css "Tablet flat"). */
export function bookGeom(L, W, H, flat) {
  if (!flat) return L.readerBookGeom(W, H);
  const w = W - 40, h = H - 94;
  return { W: w, H: h, mid: w / 2, L: 20, T: 58, phone: false, ov: { l: .0224 * h, r: .0247 * h, t: .0067 * h, b: .0135 * h } };
}

const n = x => +x.toFixed(4);
/** The whole flight as keyframes for the board (B, scaled about its centre), its print, its shadow and its shade. */
export function flightFrames(L, art, A, B, inset, { W, flat, steps = 56 }) {
  const total = FLIGHT.ms + FLIGHT.tail, moves = [], shadow = [], prints = [], shade = [];
  const lower = Math.max(0, Math.min(1, (1100 - W) / 30)) * 30;
  for (let i = 0; i <= steps; i++) {
    // Closer together where it moves fast; the tail needs few.
    const offset = i < steps - 8 ? i / (steps - 8) * FLIGHT.ms / total : (FLIGHT.ms + (i - steps + 8) / 8 * FLIGHT.tail) / total;
    const e = flightProgress(offset * total), arc = Math.sin(Math.PI * e), rot = -11 * arc, mix = (a, b) => a + (b - a) * e;
    const w = mix(A.w, B.w), h = mix(A.h, B.h), x = mix(A.x, B.x), y = mix(A.y, B.y) - 22 * arc + lower * arc;
    const to = `translate(${n(x + w / 2 - B.x - B.w / 2)}px, ${n(y + h / 2 - B.y - B.h / 2)}px)`, sx = w / B.w, sy = h / B.h;
    const r = L.coverInset(w, h, art), ax = B.w / w, ay = B.h / h, o = n(offset);
    prints.push({ offset: o, transform: `translate(${n((r.px * ax - inset.px) / B.w * 100)}%, ${n((r.py * ay - inset.py) / B.h * 100)}%) scale(${n(r.pw * ax / inset.pw)}, ${n(r.ph * ay / inset.ph)})` });
    // WebKit draws the turn flat (openingRun.ts `flatPickup`): the yaw is its width.
    const turn = flat ? `${to} scale(${n(sx * Math.cos(rot * Math.PI / 180))}, ${n(sy)})` : `${to} perspective(1700px) scale3d(${n(sx)}, ${n(sy)}, ${n(sx)}) rotateY(${n(rot)}deg)`;
    moves.push({ offset: o, transform: turn });
    shadow.push({ offset: o, transform: flat ? turn : `${to} scale(${n(sx)}, ${n(sy)})`, opacity: n(Math.min(1, .3 + .7 * (.25 + .75 * arc))) });
    shade.push({ offset: o, opacity: n(.3 * Math.sin(Math.abs(rot) * Math.PI / 180)) });
  }
  for (const track of [moves, shadow, prints, shade]) track[track.length - 1].offset = 1;
  return { moves, shadow, prints, shade };
}

const node = (tag, css, parent) => { const e = document.createElement(tag); e.style.cssText = css; parent?.append(e); return e; };
const canvas = (w, h, options) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return [c, c.getContext('2d', options)]; };

/**
 * Lift the tapped `card` (a canvas or an image at `A`) and fly it. Resolves once the flight is on screen, with what the
 * reader needs to carry it on, or null when it cannot be drawn. `remove` puts the shelf back (a cancelled navigation).
 */
export async function flyFromShelf({ L, grain, art, colours, card, bound, A, W, H, flatDesk, apple }) {
  const B = L.closedBookRect(bookGeom(L, W, H, flatDesk));
  const [front, x] = canvas(B.w, B.h), [print, p] = canvas(B.w, B.h);
  if (!x || !p) return null;
  const inset = L.drawCover(x, B.w, B.h, { art, colours, leather: grain, unit: B.h, printContext: p });
  const frames = flightFrames(L, art, A, B, inset, { W, flat: apple });
  const layer = node('div', 'position:fixed;inset:0;z-index:2147483000;pointer-events:none;overflow:hidden;');
  layer.className = 'nr-opening'; layer.setAttribute('aria-hidden', 'true');
  const full = 'position:absolute;inset:0;width:100%;height:100%;', pad = 60;
  const [cast, s] = canvas(B.w + 2 * pad, B.h + 2 * pad);
  s.shadowColor = 'rgba(10,8,4,.5)'; s.shadowBlur = 26; s.shadowOffsetY = 21; s.fillStyle = 'rgba(10,8,4,1)'; s.fillRect(pad, pad, B.w, B.h);
  s.globalCompositeOperation = 'destination-out'; s.fillRect(pad, pad, B.w, B.h);
  cast.style.cssText = `position:absolute;left:${B.x - pad}px;top:${B.y - pad}px;width:${B.w + 2 * pad}px;height:${B.h + 2 * pad}px;will-change:transform,opacity;`;
  layer.append(cast);
  const book = node('div', `position:absolute;left:${B.x}px;top:${B.y}px;width:${B.w}px;height:${B.h}px;will-change:transform;${apple ? '' : 'transform-style:preserve-3d;'}`, layer);
  front.style.cssText = full; print.style.cssText = full + `transform-origin:${inset.px / B.w * 100}% ${inset.py / B.h * 100}%;`;
  // The card itself lies over the board and gives way to it as it lifts: a painting that filled its card slides into the
  // recess the board has for it.
  const [face, f] = canvas(card.naturalWidth || card.width, card.naturalHeight || card.height);
  f.drawImage(card, 0, 0, face.width, face.height);
  face.style.cssText = full + 'transform-origin:0 0;';
  const shade = node('div', 'position:absolute;inset:0;background:#000;opacity:0;');
  book.append(front, print, face, shade);
  document.body.append(layer);
  const timing = { duration: FLIGHT.ms + FLIGHT.tail, easing: 'linear', fill: 'both' };
  const flown = [book.animate(frames.moves, timing), cast.animate(frames.shadow, timing), print.animate(frames.prints, timing), shade.animate(frames.shade, timing)];
  const r = L.coverInset(A.w, A.h, art), into = `translate(${r.px / A.w * 100}%, ${r.py / A.h * 100}%) scale(${r.pw / A.w}, ${r.ph / A.h})`;
  face.animate(bound ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'none' }, { transform: into, opacity: 1, offset: .75 }, { transform: into, opacity: 0 }], { duration: bound ? 90 : 200, easing: 'ease-out', fill: 'both' });
  card.style.visibility = 'hidden';
  await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  const at = Date.now() - Number(flown[0].currentTime || 0);
  // Small copies for the reader's first frames: it draws its own, sharp, while they fly.
  const small = Math.min(1, 440 / B.w), k = Math.max(.35, B.h / 808) * 8;
  const cut = { x: Math.max(0, inset.px - k), y: Math.max(0, inset.py - k), w: inset.pw + 2 * k, h: inset.ph + 2 * k };
  const code = (from, box, scale) => { const [c, y] = canvas(box.w * scale, box.h * scale, { willReadFrequently: true }); y.drawImage(from, box.x, box.y, box.w, box.h, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .8); };
  const fly = { at, B, inset, cut, front: code(front, { x: 0, y: 0, w: B.w, h: B.h }, small), print: code(print, cut, small), ...frames };
  // Safari shows a still picture of this page while the next one loads (app.js). It is drawn from the page's own clock and
  // seen some 50 ms after it is taken, so it showed the book further back than it had come: it is drawn where the book will
  // be by then, as plain styles (a held animation is left out of it), and the reader is told where that is.
  const swap = event => {
    if (!event.viewTransition) return;
    const t = Math.min(timing.duration - 1, Date.now() - at + 50);
    for (const track of flown) {
      track.pause(); track.currentTime = t;
      const target = track.effect.target, now = getComputedStyle(target), transform = now.transform, opacity = now.opacity;
      target.style.transform = transform; target.style.opacity = opacity; track.cancel();
    }
    try { sessionStorage.setItem('tinct:flight-held', JSON.stringify({ at, t })); } catch { /* the reader goes by the clock */ }
  };
  if (apple) addEventListener('pageswap', swap, { once: true });
  return { fly, remove() { removeEventListener('pageswap', swap); layer.remove(); card.style.visibility = ''; } };
}
