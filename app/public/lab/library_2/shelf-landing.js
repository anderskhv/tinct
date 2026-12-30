// A book just finished lands among Finished on My shelf (Anders, 29 Dec 2026: "we then need a sequence in the
// 'my shelf' menu to see it land in finished books"; "really simple.. nothing too fancy"). The reader leaves its
// closing pages with a note in this tab's sessionStorage (src/lab/justFinished.ts); the library reads it once,
// opens My shelf and, when the account's own table lists the book under Finished, draws it for a moment where
// it stood among Currently reading, then lets it glide to the first place in Finished (the shelf's own glide,
// shelf-motion.js) while the page follows it there; the day it was finished shows quietly under it.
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
export const MOVE_MS = 700;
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

/**
 * With My shelf showing the first picture: after a pause, `draw()` draws the account's table and returns its
 * nodes; every book glides from where it was (`flip`, shelf-motion.js playFlip), the finished book from its old
 * place (`from`) to its new one (`to`). Never throws; a missing card just leaves My shelf as drawn.
 */
export async function playLanding({ nodes, draw, keyOf, from, to, flip, finishedAt, head }) {
  await new Promise(resolve => setTimeout(resolve, HOLD_MS));
  const before = new Map();
  for (const node of nodes()) before.set(keyOf(node) === from ? to : keyOf(node), node.getBoundingClientRect());
  const cards = draw(), card = [...cards].find(node => keyOf(node) === to);
  if (!card || !before.has(to)) return false;
  const line = addFinishedOn(card, finishedAt);
  if (line) line.style.opacity = '0';
  card.style.position = 'relative'; card.style.zIndex = '1';
  const target = goal(card, head()), start = scrollY, began = performance.now();
  const { done } = flip(cards, before);
  // The page follows the book, on the glide's own clock.
  if (target != null) await new Promise(resolve => {
    const step = now => { const t = Math.min(1, (now - began) / MOVE_MS), e = 1 - Math.pow(1 - t, 3);
      scrollTo({ top: start + (target - start) * e, behavior: 'instant' }); if (t < 1) requestAnimationFrame(step); else resolve(); };
    requestAnimationFrame(step);
  });
  await done;
  card.style.position = ''; card.style.zIndex = '';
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
