// The reader in a frame over the library (Book mode, desktop and an iPad lying flat). There is no page change, so the book's
// flight has nothing to stand still at (Anders, 25 Dec 2026: "option d is best"). The reader's half is src/lab/readerFrame.ts.
//
//   - This page owns the address and Back: the reader's address is its own history entry, and Back takes the frame away.
//   - A reload, a shared link or Forward opens /reader by itself, as ever: the frame exists only between a tap and Back.
//   - The reader is the only writer of the reading place. It saves on `pagehide`, which it is told before it goes, while it
//     is still whole: a frame that is only removed gets no time to in Safari.
//   - Where the reader shows the 3D book (`book3d`; src/lab/newReader/book3d/attach.ts), nothing is flown here: the cover
//     stays up on its shelf, the reader lays its shut book exactly under it, the frame comes up over the library and the
//     reader then leans in to the book and opens it. Back goes straight to the library, as from any book: no closing
//     motion (Anders, 30 Dec 2026 and 2 Jan 2027).

/** The reader is there: its flight is drawn over this page's, or (no opening) its page is. */
const arrived = view => {
  const doc = view?.document, shelf = doc?.querySelector('[data-nr-opening-shelf]');
  return Boolean(shelf?.complete && shelf.naturalWidth && doc.querySelector('.flybook') || doc?.querySelector('.lab[data-reader-ready="true"]'));
};

/** The library gives way to the book's table in so long: the book lies still under its cover meanwhile. */
export const BOOK3D_FADE_MS = 160;

/**
 * For the 3D book the library's light goes down at the press, at once and whatever is still to be fetched: the book's
 * table then comes up out of that dark as the book is leant in to (attach.ts LAMP_FAR), one change of scene with no
 * jump of brightness. How dark, and in how long.
 */
export const BOOK3D_DIM = .58, BOOK3D_DIM_MS = 520;

export function hostReader(href, { shown, closed, book3d = null }) {
  const root = document.documentElement, title = document.title;
  const frame = document.createElement('iframe');
  frame.title = 'Reader';
  frame.allow = 'autoplay; fullscreen; microphone; clipboard-read; clipboard-write; screen-wake-lock; web-share';
  frame.dataset.tinctReader = '';
  frame.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100%;border:0;z-index:2147483600;opacity:.001;pointer-events:none;';
  // A nearly transparent frame must still be composited during startup. Keep
  // a layer for the canvas and release the hint as soon as the fade finishes.
  if (book3d) {
    frame.style.willChange = 'opacity';
    // A nonzero alpha after 8-bit quantization keeps the child drawing.
    frame.style.opacity = String(1 / 255);
  }
  const style = document.createElement('style');
  // Nothing of the library is painted under the open book; it keeps its layout, so Back finds it as it was. The room it
  // keeps for its scrollbar is given up meanwhile: the book was cut off there, a dark strip at the window's right.
  style.textContent = 'html.reader-open{overflow:hidden;scrollbar-gutter:auto}html.reader-open body>*:not([data-tinct-reader]){visibility:hidden!important}';
  document.head.append(style);
  let state = 'loading', gone = false, lies = false, flat = false, seen = () => {};
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let veil = null;
  if (book3d && !still()) {
    veil = document.createElement('div');
    veil.setAttribute('data-tinct-reader-dim', '');
    veil.style.cssText = 'position:fixed;inset:0;z-index:2147483599;background:#000;opacity:0;pointer-events:none;';
    document.body.append(veil);
    veil.animate([{ opacity: 0 }, { opacity: BOOK3D_DIM }], { duration: BOOK3D_DIM_MS, easing: 'ease-out', fill: 'forwards' });
  }
  const undim = () => { veil?.remove(); veil = null; };
  const playing = [];
  const view = () => { try { return frame.contentWindow; } catch { return null; } };
  // Keep the exact one-shot instruction in memory only. Navigating to a bare /reader after
  // the iframe consumed it would resume another book. Never reconstruct a position here.
  const key = 'tinct:lab-reader-handoff';
  let handoff;
  try {
    const raw = sessionStorage.getItem(key), intent = JSON.parse(raw);
    if (intent?.kind === 'open-reader' && (!book3d || intent.bookId === book3d.bookId)) handoff = raw;
  } catch { /* storage unavailable */ }
  const remove = () => {
    try { const reader = view(); reader?.dispatchEvent(new reader.Event('nr-book3d-dispose')); } catch { /* navigated away */ }
    frame.remove(); style.remove();
  };
  const leave = () => {
    if (state !== 'loading' || gone) return;
    gone = true;
    clearTimeout(deadline);
    remove(); undim(); seen();
    delete window.__tinctReaderFrame;
    let target = href;
    try { if (handoff) sessionStorage.setItem(key, handoff); } catch { handoff = null; }
    if (!handoff && book3d) {
      const url = new URL(href, location.href);
      url.searchParams.set('book', book3d.bookId);
      target = url.href;
    }
    location.assign(target);
  };
  // The reader reads this before it draws anything (readerFrame.ts).
  window.__tinctReaderFrame = {
    frame,
    /** The reader's own address and title are this window's. */
    address(url, own) { if (state === 'open') history.replaceState({ ...own, tinctReader: true }, '', url); },
    title(text) { if (state === 'open') document.title = text; },
    /** Back to this library, as it was left. An open panel has an entry of its own (useBackCloses.ts): on past those. */
    back() {
      if (state !== 'open') return false;
      const reader = view();
      reader.dispatchEvent(new reader.Event('beforeunload'));
      reader.addEventListener('popstate', () => { if (state === 'open') history.back(); });
      history.back(); return true;
    },
    ...(book3d ? { book3d: {
      bookId: book3d.bookId,
      rect: () => { try { return book3d.rect(); } catch { return null; } },
      preloadStage: book3d.preloadStage, art: book3d.art, leather: book3d.leather, takeStage: book3d.takeStage,
      lies() { lies = true; }, gone() { flat = true; },
      seen: (told => () => told)(new Promise(done => { seen = done; })),
    } } : {}),
  };
  const show = () => {
    if (state !== 'loading' || gone) return;
    state = 'open';
    clearTimeout(deadline); handoff = null;
    const reader = view();
    history.pushState({ ...reader.history.state, tinctReader: true }, '', reader.location.pathname + reader.location.search + reader.location.hash);
    frame.style.pointerEvents = '';
    frame.focus(); reader.focus();
    if (reader.document.title) document.title = reader.document.title;
    if (book3d) {
      // The book lies under its cover: the library fades to the book's table round it, and only then is it leant in to.
      const up = () => {
        frame.style.opacity = '';
        frame.style.willChange = '';
        undim();
        if (state !== 'open') return;
        shown(); root.classList.add('reader-open');
        for (const video of document.querySelectorAll('video')) if (!video.paused) { playing.push(video); video.pause(); }
        seen();
      };
      if (still()) { up(); return; }
      // A compositor animation can finish while the GPU is uploading the
      // first spread. Only advance on actual host paints. Keep the final
      // painting on its cover until the table is completely visible.
      let elapsed = 0, last = performance.now();
      const fade = now => {
        if (state !== 'open') return;
        elapsed += Math.max(0, Math.min(20, now - last));
        last = now;
        if (elapsed >= BOOK3D_FADE_MS) { up(); return; }
        frame.style.opacity = String((1 + 254 * elapsed / BOOK3D_FADE_MS) / 255);
        requestAnimationFrame(fade);
      };
      requestAnimationFrame(fade);
      return;
    }
    frame.style.opacity = '';
    // One more frame under it: the reader's first is sure to be on screen before this page's book goes.
    setTimeout(() => {
      if (state !== 'open') return;
      shown(); root.classList.add('reader-open');
      for (const video of document.querySelectorAll('video')) if (!video.paused) { playing.push(video); video.pause(); }
    }, 120);
  };
  // The host owns both clocks. A callback requested from a loading or replaced
  // child can disappear, and must never take the timeout with it.
  const ready = () => {
    const doc = view()?.document;
    if (!book3d) return arrived(view());
    const lab = doc?.querySelector('.lab');
    if (!lab || lab.dataset.bookId !== book3d.bookId) return false;
    if (flat || doc.documentElement.dataset.book3d === undefined)
      return lab.dataset.readerReady === 'true' && doc.documentElement.dataset.book3dWait === undefined;
    return lies && lab.dataset.nrB3 !== undefined;
  };
  const deadline = setTimeout(() => {
    if (state !== 'loading' || gone) return;
    try {
      if (book3d) {
        const reader = view();
        // Cancel a stuck import/compile in place. A late chunk cannot take the page back.
        if (!ready()) reader?.dispatchEvent(new reader.Event('nr-book3d-cancel'));
        if (ready()) { show(); return; }
      }
    } catch { /* the reader left its origin */ }
    leave();
  }, 8000);
  const look = () => {
    if (state !== 'loading' || gone) return;
    try {
      if (ready()) {
        // The 3D reader has already drawn the aligned board. The ordinary flat
        // flight keeps its two paint opportunities before the hand-over.
        if (book3d) show();
        else view().requestAnimationFrame(() => view()?.requestAnimationFrame(() => requestAnimationFrame(show)));
        return;
      }
    } catch { leave(); return; }
    requestAnimationFrame(look);
  };
  // A page the frame went to by itself belongs in the window.
  frame.addEventListener('load', () => {
    let at = null;
    try { at = frame.contentWindow.location; if (at.href === 'about:blank' || at.pathname === '/reader') return; } catch { return; }
    gone = true; clearTimeout(deadline); location.replace(at.href);
  });
  const close = () => {
    if (state === 'closed') return;
    state = 'closed';
    seen();
    undim();
    const reader = view();
    try { reader.dispatchEvent(new reader.PageTransitionEvent('pagehide', { persisted: false })); } catch { /* removal still says so */ }
    try { for (const media of reader.document.querySelectorAll('audio, video')) media.pause(); } catch { /* none */ }
    root.classList.remove('reader-open');
    document.title = title;
    delete window.__tinctReaderFrame;
    for (const video of playing) void video.play().catch(() => {});
    frame.style.pointerEvents = 'none';
    closed();
    const end = remove;
    frame.animate([{ opacity: 1 }, { opacity: 0 }], { duration: still() ? 0 : 180, easing: 'ease-out', fill: 'forwards' }).finished.then(end, end);
  };
  frame.src = href;
  document.body.append(frame);
  requestAnimationFrame(look);
  return {
    /** A history step in this window: true when it was the reader's. */
    pop(event) {
      if (state !== 'open') return false;
      // A step between the reader's own entries (a panel it closed): it hears of it itself.
      if (event.state?.tinctReader) return true;
      close(); return true;
    },
  };
}
