// Run from anywhere: node docs/design/video-stills-2026-12-08/x-post/followup.cjs (writes F033-followup.png beside it; then pad to 7:8).
// iPad upright Explain, moved further down the page, with one follow-up turn.
// Built on reference page F033 using only the design's own card parts (.lb, .cb p, .aq, .askf).
const { chromium } = require('playwright');
const path = require('path');
const ref = '/home/user/tinct/docs/design/reader-redesign/reference/F033-tab-card.html';
const PHRASE = 'my substitute for pistol and ball';
const FIRST = 'A joke about suicide. Cato, the Roman statesman, fell on his sword rather than live under Caesar; when the gloom gets that bad, Ishmael takes a ship instead.';
const Q = 'Is he being serious?';
const SECOND = 'Half. The tone is light, but the mood is real: the “damp, drizzly November in my soul” a few lines up. Going to sea is how he keeps it at bay.';
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1024, height: 1366 }, deviceScaleFactor: 3 });
  const pg = await ctx.newPage();
  await pg.goto('file://' + ref, { waitUntil: 'networkidle' });
  await pg.evaluate(() => document.fonts.ready);
  const info = await pg.evaluate(({ PHRASE, FIRST, Q, SECOND }) => {
    const frame = document.querySelector('.frame').getBoundingClientRect();
    const win = document.querySelector('.win').getBoundingClientRect();
    const old = document.querySelector('.anc'), mark = document.querySelector('.kmark'), card = document.querySelector('.xcard');
    const o = old.getBoundingClientRect();
    const mk = { l: parseFloat(mark.style.left), t: parseFloat(mark.style.top) };
    const dx = mk.l - (o.left - win.left), dy = mk.t - (o.top - win.top);
    const arrowAbs = card.offsetLeft + parseFloat(card.style.getPropertyValue('--cx'));
    const arrowInto = arrowAbs - (o.left - frame.left), gap = card.offsetTop - (o.bottom - frame.top);
    // move the selection to the new phrase
    const attrs = { cls: old.className, a: old.dataset.a, st: old.getAttribute('style') };
    old.replaceWith(document.createTextNode(old.textContent));
    const p = [...document.querySelectorAll('.flow p')].find(x => x.textContent.includes(PHRASE));
    p.normalize();
    const tn = [...p.childNodes].find(n => n.nodeType === 3 && n.textContent.includes(PHRASE));
    const i = tn.textContent.indexOf(PHRASE), r = document.createRange();
    r.setStart(tn, i); r.setEnd(tn, i + PHRASE.length);
    const span = document.createElement('span'); span.className = attrs.cls; span.dataset.a = attrs.a; span.setAttribute('style', attrs.st);
    r.surroundContents(span);
    const n = span.getBoundingClientRect(), rects = span.getClientRects().length;
    mark.style.left = (n.left - win.left + dx) + 'px'; mark.style.top = (n.top - win.top + dy) + 'px';
    mark.style.transformOrigin = (-dx) + 'px 0'; mark.style.transform = `scaleX(${(n.width / o.width).toFixed(4)})`;
    // the card: same gap below the phrase, same arrow offset, kept inside the text column
    card.querySelector('.cb').innerHTML = `<p>${FIRST}</p><div class="aq">${Q}</div><p>${SECOND}</p>`;
    const W = 450; card.style.width = W + 'px';
    const want = (n.left - frame.left) + arrowInto, colL = win.left - frame.left, colR = win.right - frame.left;
    const left = Math.max(colL - 8, Math.min(colR + 8 - W, want - 108));
    card.style.left = left + 'px'; card.style.top = (n.bottom - frame.top + gap) + 'px'; card.style.setProperty('--cx', (want - left) + 'px');
    const c = card.getBoundingClientRect();
    return { rects, oldW: o.width, newW: n.width, card: [c.left, c.top, c.right, c.bottom], aqMargin: getComputedStyle(card.querySelector('.aq')).marginTop };
  }, { PHRASE, FIRST, Q, SECOND });
  console.log(JSON.stringify(info));
  await pg.waitForTimeout(300);
  await pg.screenshot({ path: path.join(__dirname, 'F033-followup.png') });
  await b.close();
})();
