// A book just finished lands among Finished on My shelf (Anders, 29 Dec 2026: "we then need a sequence in the
// 'my shelf' menu to see it land in finished books"; "really simple.. nothing too fancy"). The reader leaves its
// closing pages with a note in this tab's sessionStorage (src/lab/justFinished.ts); the library reads it once,
// opens My shelf and, when the account's own table lists the book under Finished, draws it for a moment where
// it stood among Currently reading, then lifts it from there, lets the other books close up (the shelf's own glide,
// shelf-motion.js) while the page scrolls, gently and only when it must, to its new place, and sets it down first
// in Finished; the day it was finished shows quietly under it. The book never travels across the page: on its way
// it would pass over the Finished heading and the other books' titles (Anders's recording, 30 Dec 2026). It moves
// only inside its own place, shrinking a little as it lifts and growing back as it lands. Nothing moves before
// the covers on screen are in (or COVER_WAIT_MS has passed): no book glides past grey placeholders.
//
// The data is the truth: the first picture is only a drawing, the account's table is never changed, and any
// redraw of My shelf (a refresh, a removal, a reload) shows the books where they are. The note is consumed as
// soon as the library has decided, so it plays once. Reduced motion and e-ink: no movement; My shelf opens with
// Finished in view, the book first with its date, briefly marked.
// A book that never stood among Currently reading on this device (finished long ago, or elsewhere) does not glide
// from there either: it is marked in Finished and its date fades in.

export const JUST_FINISHED_KEY = 'tinct:just-finished';
/** A note older than this was never read by a library (a closed tab, a failed load) and lapses. */
export const JUST_FINISHED_MAX_AGE_MS = 30 * 60 * 1000;
export const HOLD_MS = 350;
/** The book lifting from Currently reading, the others closing up (and the page scrolling), the book landing. */
export const LIFT_MS = 220;
export const MOVE_MS = 560;
export const LAND_MS = 380;
/** The longest the landing waits for the covers on screen. */
export const COVER_WAIT_MS = 1500;
/** How much a lifted or landing book shrinks, about its own centre: it stays inside its own place. */
export const LIFT_SCALE = 0.94;
export const MARK_MS = 2600;

/** The note, if there is a fresh one: `{bookId, at}`, else null. Reading does not consume it. */
export function readJustFinished(store, now = Date.now()) {
  try {
    const note = JSON.parse(store?.getItem(JUST_FINISHED_KEY) || 'null');
    if (!note || note.v !== 1 || typeof note.bookId !== 'string' || !note.bookId || !Number.isFinite(note.at)) return null;
    if (now - note.at > JUST_FINISHED_MAX_AGE_MS || note.at - now > 60000) return null;
    return { bookId: note.bookId, at: note.at };
  } catch { return null; }
}

export function forgetJustFinished(store) { try { store?.removeItem(JUST_FINISHED_KEY); } catch {} }

/** The first picture: the account's table with the finished book back among Currently reading at `index`. Null when it is not listed as finished. */
export function stagedTable(table, bookId, index = 0) {
  const row = table?.finished?.find(book => book.bookId === bookId);
  if (!row) return null;
  const reading = (table.reading || []).filter(book => book.bookId !== bookId);
  reading.splice(Math.max(0, Math.min(reading.length, Number.isInteger(index) ? index : 0)), 0, row);
  return { ...table, reading, shelfReading: reading, finished: table.finished.filter(book => book.bookId !== bookId) };
}

/** "Finished 29 December" (with the year when it is not this year's), or '' without a date. */
export function finishedLine(at, now = new Date()) {
  if (!Number.isFinite(at) || at <= 0) return '';
  const day = new Date(at);
  try { return 'Finished ' + day.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', ...(day.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}) }); } catch { return ''; }
}

/** The least scroll that brings the book into view (its group's head too, when the book was above), or null when it is in view. */
export function scrollFor(rect, head, { scrollY, innerHeight, maxScroll, top = 96, bottom = 24 }) {
  if (rect.top >= top && rect.bottom <= innerHeight - bottom) return null;
  const want = rect.top < top ? (head && head.top < rect.top ? head.top : rect.top) - top : rect.bottom - (innerHeight - bottom);
  return Math.max(0, Math.min(maxScroll, Math.round(scrollY + want)));
}

/**
 * "Finished <day>" under a Finished card (Anders, 29 Dec 2026: every Finished book shows its day). The day is the
 * account's own finish time as the table already carries it; without one, no line. Returns the line (an existing
 * one too), or null.
 */
export function addFinishedOn(card, at) {
  if (!card) return null;
  const existing = card.querySelector('.finished-on');
  if (existing) return existing;
  const text = finishedLine(at);
  if (!text) return null;
  const line = document.createElement('p');
  line.className = 'finished-on';
  line.textContent = text;
  card.append(line);
  return line;
}

function goal(card, head) {
  return scrollFor(card.getBoundingClientRect(), head?.getBoundingClientRect() || null,
    { scrollY, innerHeight, maxScroll: document.documentElement.scrollHeight - innerHeight, top: innerWidth < 700 ? 84 : 104 });
}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

/**
 * The covers of these cards that stand on screen and are not in yet: a Tinct cover is a canvas the library paints
 * when its picture has come (`data-painted`), an own book's an image (decoded, or broken: a broken one is no wait).
 */
export function coversPending(cards, view = { innerHeight, innerWidth }) {
  const pending = [];
  for (const card of cards) for (const cover of card.querySelectorAll?.('canvas.cover[data-book], img.cover') || []) {
    const box = cover.getBoundingClientRect();
    if (box.bottom <= 0 || box.top >= view.innerHeight || box.right <= 0 || box.left >= view.innerWidth) continue;
    if (cover.tagName === 'CANVAS' ? !cover.hasAttribute('data-painted') : !cover.complete) pending.push(cover);
  }
  return pending;
}

/**
 * Resolves once the covers on screen are in (looked at every frame), or after `ms`. `cards()` is asked every time: a
 * redraw meanwhile (the account's table read again) puts new cards, with their own covers, in place of the old.
 */
export function coversReady(cards, ms = COVER_WAIT_MS) {
  if (!coversPending(cards()).length) return Promise.resolve();
  return new Promise(resolve => {
    // The limit is a timer, not a frame count: a tab in the background draws no frames, and must not wait for ever.
    const limit = setTimeout(resolve, ms);
    const look = () => { if (!coversPending(cards()).length) { clearTimeout(limit); resolve(); } else requestAnimationFrame(look); };
    requestAnimationFrame(look);
  });
}

/** One animation of `el`, settled when it ends or is cancelled (or a little after its time, in a tab drawing no frames); never throws. */
function play(el, frames, options) {
  try { return Promise.race([el.animate(frames, options).finished.then(() => {}, () => {}), wait(options.duration + 100)]); } catch { return Promise.resolve(); }
}

/** The page's scroll from where it is to `target`, eased in and out over `ms`. */
function glideScroll(target, ms) {
  const start = scrollY, began = performance.now();
  if (target == null || Math.abs(target - start) < 1) return Promise.resolve();
  return new Promise(resolve => {
    let over = false;
    // The reader's own wheel or finger takes the page over: the scroll stops where it is.
    const mine = () => { over = true; clearTimeout(late); off(); resolve(); };
    const off = () => { removeEventListener('wheel', mine); removeEventListener('touchstart', mine); };
    const end = () => { if (over) return; over = true; off(); scrollTo({ top: target, behavior: 'instant' }); resolve(); };
    // A tab drawing no frames still arrives.
    const late = setTimeout(end, ms + 100);
    addEventListener('wheel', mine, { passive: true, once: true }); addEventListener('touchstart', mine, { passive: true, once: true });
    const step = now => {
      if (over) return;
      const t = Math.min(1, (now - began) / ms), e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      scrollTo({ top: start + (target - start) * e, behavior: 'instant' });
      if (t < 1) requestAnimationFrame(step); else { clearTimeout(late); end(); }
    };
    requestAnimationFrame(step);
  });
}

/**
 * With My shelf showing the first picture: once its covers are in and after a pause, the finished book lifts from its
 * old place (`from`) and fades; `draw()` draws the account's table and returns its nodes; the other books glide from
 * where they were (`flip`, shelf-motion.js playFlip) while the page scrolls, if it must, so the book's new place is in
 * view; then the book lands in its new place (`to`). Never throws; a missing card just leaves My shelf as drawn.
 *
 * My shelf may be redrawn at any moment (the account's table or own books read again), which puts new cards in place
 * of these. `hide(key)` tells the redraw which book to draw out of sight (null: none), and every phase looks its card
 * up again by its key, so a redraw neither shows the book half way nor leaves the landing playing on a lost card.
 */
export async function playLanding({ nodes, draw, keyOf, from, to, flip, finishedAt, head, hide = () => {} }) {
  const find = key => [...nodes()].find(node => keyOf(node) === key) || null;
  await coversReady(() => [...nodes()]);
  await wait(HOLD_MS);
  const old = find(from);
  if (!old) return false;
  hide(from);
  await play(old, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `scale(${LIFT_SCALE})` }], { duration: LIFT_MS, easing: 'ease-in', fill: 'forwards' });
  const before = new Map();
  for (const node of nodes()) if (keyOf(node) !== from) before.set(keyOf(node), node.getBoundingClientRect());
  // Out of sight while the others make room; it has no earlier place here, so the glide leaves it where it is.
  hide(to);
  const cards = draw(), card = [...cards].find(node => keyOf(node) === to);
  if (!card) { hide(null); return false; }
  card.style.opacity = '0';
  addFinishedOn(card, finishedAt);
  const target = goal(card, head());
  const { done } = flip(cards, before);
  await Promise.all([done, glideScroll(target, Math.max(MOVE_MS, Math.min(900, Math.abs((target ?? scrollY) - scrollY) * 2)))]);
  hide(null);
  const landed = find(to);
  if (!landed) return false;
  const line = addFinishedOn(landed, finishedAt);
  if (line) line.style.opacity = '0';
  landed.style.opacity = '';
  await play(landed, [{ opacity: 0, transform: `scale(${LIFT_SCALE})` }, { opacity: 1, transform: 'none' }], { duration: LAND_MS, easing: 'cubic-bezier(.2,.7,.2,1)' });
  if (line) { line.style.transition = 'opacity .3s ease-out'; line.style.opacity = ''; }
  return true;
}

/**
 * The still version: Finished in view, the book with its date, marked for a moment. `fade`: the date fades in (a book
 * that lands without a glide, motion allowed).
 */
export function markLanding({ card, finishedAt, head, fade = false }) {
  if (!card) return false;
  const line = addFinishedOn(card, finishedAt);
  if (fade && line) {
    line.style.opacity = '0';
    requestAnimationFrame(() => requestAnimationFrame(() => { line.style.transition = 'opacity .3s ease-out'; line.style.opacity = ''; }));
  }
  const target = goal(card, head);
  if (target != null) scrollTo({ top: target, behavior: 'instant' });
  card.classList.add('just-finished');
  setTimeout(() => card.classList.remove('just-finished'), MARK_MS);
  return true;
}
