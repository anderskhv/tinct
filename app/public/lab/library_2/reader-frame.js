// The reader in a frame over the library (Book mode, desktop and an iPad lying flat). There is no page change, so the book's
// flight has nothing to stand still at (Anders, 25 Dec 2026: "option d is best"). The reader's half is src/lab/readerFrame.ts.
//
//   - This page owns the address and Back: the reader's address is its own history entry, and Back takes the frame away.
//   - A reload, a shared link or Forward opens /reader by itself, as ever: the frame exists only between a tap and Back.
//   - The reader is the only writer of the reading place. It saves on `pagehide`, which it is told before it goes, while it
//     is still whole: a frame that is only removed gets no time to in Safari.

/** The reader is there: its flight is drawn over this page's, or (no opening) its page is. */
const arrived = view => {
  const doc = view?.document, shelf = doc?.querySelector('[data-nr-opening-shelf]');
  return Boolean(shelf?.complete && shelf.naturalWidth && doc.querySelector('.flybook') || doc?.querySelector('.lab[data-reader-ready="true"]'));
};

export function hostReader(href, { shown, closed }) {
  const root = document.documentElement, title = document.title;
  const frame = document.createElement('iframe');
  frame.title = 'Reader';
  frame.allow = 'autoplay; fullscreen; microphone; clipboard-read; clipboard-write; screen-wake-lock; web-share';
  frame.dataset.tinctReader = '';
  frame.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100%;border:0;z-index:2147483600;opacity:.001;pointer-events:none;';
  const style = document.createElement('style');
  // Nothing of the library is painted under the open book; it keeps its layout, so Back finds it as it was. The room it
  // keeps for its scrollbar is given up meanwhile: the book was cut off there, a dark strip at the window's right.
  style.textContent = 'html.reader-open{overflow:hidden;scrollbar-gutter:auto}html.reader-open body>*:not([data-tinct-reader]){visibility:hidden!important}';
  document.head.append(style);
  let state = 'loading', gone = false;
  const playing = [];
  const view = () => { try { return frame.contentWindow; } catch { return null; } };
  const leave = () => { gone = true; location.assign(href); };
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
  };
  const show = () => {
    if (state !== 'loading' || gone) return;
    state = 'open';
    const reader = view();
    history.pushState({ ...reader.history.state, tinctReader: true }, '', reader.location.pathname + reader.location.search + reader.location.hash);
    frame.style.opacity = ''; frame.style.pointerEvents = '';
    frame.focus(); reader.focus();
    if (reader.document.title) document.title = reader.document.title;
    // One more frame under it: the reader's first is sure to be on screen before this page's book goes.
    setTimeout(() => {
      if (state !== 'open') return;
      shown(); root.classList.add('reader-open');
      for (const video of document.querySelectorAll('video')) if (!video.paused) { playing.push(video); video.pause(); }
    }, 120);
  };
  const started = performance.now();
  const look = () => {
    if (state !== 'loading' || gone) return;
    let there = false;
    try { there = arrived(view()); } catch { leave(); return; }
    if (there) { view().requestAnimationFrame(() => view()?.requestAnimationFrame(() => requestAnimationFrame(show))); return; }
    // A reader that does not come opens as a page of its own.
    if (performance.now() - started > 8000) { leave(); return; }
    requestAnimationFrame(look);
  };
  // A page the frame went to by itself belongs in the window.
  frame.addEventListener('load', () => {
    let at = null;
    try { at = frame.contentWindow.location; if (at.href === 'about:blank' || at.pathname === '/reader') return; } catch { return; }
    gone = true; location.replace(at.href);
  });
  const close = () => {
    if (state === 'closed') return;
    state = 'closed';
    const reader = view();
    try { reader.dispatchEvent(new reader.PageTransitionEvent('pagehide', { persisted: false })); } catch { /* removal still says so */ }
    try { for (const media of reader.document.querySelectorAll('audio, video')) media.pause(); } catch { /* none */ }
    root.classList.remove('reader-open');
    document.title = title;
    delete window.__tinctReaderFrame;
    for (const video of playing) void video.play().catch(() => {});
    frame.style.pointerEvents = 'none';
    closed();
    const end = () => { frame.remove(); style.remove(); };
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    frame.animate([{ opacity: 1 }, { opacity: 0 }], { duration: still ? 0 : 180, easing: 'ease-out', fill: 'forwards' }).finished.then(end, end);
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
