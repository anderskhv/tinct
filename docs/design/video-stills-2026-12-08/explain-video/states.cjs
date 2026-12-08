// Captures every state of the Explain → follow-up interaction on the iPad upright page (reference F033).
// Run: node states.cjs <outdir>   → <outdir>/sNNN.jpg + <outdir>/timeline.json (then compose.py makes the video).
// Only the design's own parts are used: selection + .sbar (F063), Explain card .xcard with waiting dots (F108),
// streaming caret (F194), typed text + caret in .askf (F102), the follow-up question .aq (F103).
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const ref = path.join(__dirname, '../../reader-redesign/reference/F033-tab-card.html');
const out = process.argv[2] || path.join(__dirname, 'states');
fs.mkdirSync(out, { recursive: true });
const FPS = 30;
const PHRASE = 'my substitute for pistol and ball';
const A1 = 'A joke about suicide. Cato, the Roman statesman, fell on his sword rather than live under Caesar; when the gloom gets that bad, Ishmael takes a ship instead.';
const Q = 'Why Cato, of all people?';
const A2 = 'Cato was the classic noble suicide. A Stoic, he killed himself at Utica in 46 BC rather than accept Caesar’s pardon, and Addison’s play made him a hero in early America. Ishmael sets that grand gesture beside his own: he just goes to sea.';

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1024, height: 1366 }, deviceScaleFactor: 2 });
  const pg = await ctx.newPage();
  await pg.goto('file://' + ref, { waitUntil: 'networkidle' });
  await pg.evaluate(() => document.fonts.ready);
  const geo = await pg.evaluate(({ PHRASE }) => {
    const frame = document.querySelector('.frame').getBoundingClientRect();
    const win = document.querySelector('.win').getBoundingClientRect();
    const old = document.querySelector('.anc'), mark = document.querySelector('.kmark'), card = document.querySelector('.xcard');
    const o = old.getBoundingClientRect();
    const dx = parseFloat(mark.style.left) - (o.left - win.left), dy = parseFloat(mark.style.top) - (o.top - win.top);
    const arrowInto = card.offsetLeft + parseFloat(card.style.getPropertyValue('--cx')) - (o.left - frame.left);
    const gap = card.offsetTop - (o.bottom - frame.top);
    const attrs = { cls: old.className, a: old.dataset.a, st: old.getAttribute('style') };
    old.replaceWith(document.createTextNode(old.textContent));
    const p = [...document.querySelectorAll('.flow p')].find(x => x.textContent.includes(PHRASE)); p.normalize();
    const tn = [...p.childNodes].find(n => n.nodeType === 3 && n.textContent.includes(PHRASE));
    const i = tn.textContent.indexOf(PHRASE), r = document.createRange(); r.setStart(tn, i); r.setEnd(tn, i + PHRASE.length);
    const span = document.createElement('span'); span.className = attrs.cls; span.dataset.a = attrs.a; span.setAttribute('style', attrs.st); span.id = 'ph';
    r.surroundContents(span);
    const n = span.getBoundingClientRect();
    mark.style.left = (n.left - win.left + dx) + 'px'; mark.style.top = (n.top - win.top + dy) + 'px';
    mark.style.transformOrigin = (-dx) + 'px 0'; mark.style.transform = `scaleX(${(n.width / o.width).toFixed(4)})`;
    mark.style.display = 'none';
    const W = 450; card.style.width = W + 'px';
    const want = (n.left - frame.left) + arrowInto, colL = win.left - frame.left, colR = win.right - frame.left;
    const left = Math.max(colL - 8, Math.min(colR + 8 - W, want - 108));
    card.style.left = left + 'px'; card.style.top = (n.bottom - frame.top + gap) + 'px'; card.style.setProperty('--cx', (want - left) + 'px');
    card.style.display = 'none';
    // selection toolbar, as in F063, above the selection
    const bar = document.createElement('div'); bar.className = 'sbar'; bar.dataset.where = 'above';
    bar.innerHTML = document.querySelector('#sbar-src')?.innerHTML || '';
    card.parentNode.appendChild(bar);
    const sel = getComputedStyle(document.documentElement).getPropertyValue('--sel').trim();
    return { phrase: [n.left - frame.left, n.top - frame.top, n.right - frame.left, n.bottom - frame.top], card: [left, n.bottom - frame.top + gap, W], sel };
  }, { PHRASE });
  console.log(JSON.stringify(geo));
  // the toolbar's contents, copied from F063
  const sbarHTML = fs.readFileSync(path.join(__dirname, '../../reader-redesign/reference/F063-sel-spread.html'), 'utf8')
    .match(/<div class="sbar"[^>]*>([\s\S]*?)<\/div><\/div><\/div><\/div>\s*<\/body>/)[1];
  await pg.evaluate(({ sbarHTML, geo, A1, A2, Q }) => {
    const $ = s => document.querySelector(s);
    const ph = $('#ph'), card = $('.xcard'), bar = $('.sbar'), mark = $('.kmark');
    bar.innerHTML = sbarHTML; bar.style.display = 'none';
    const words = ph.textContent.split(' ');
    const SEL = geo.sel || 'rgba(206,156,58,.24)';
    const caret = '<i class="caret" style="display:inline-block;width:1.5px;height:17px;background:var(--ink);vertical-align:-3px;margin-left:2px"></i>';
    const dots = k => `<div class="dots8" style="display:flex;gap:7px;align-items:center;font:22px var(--serif);padding:2px 0;color:var(--meta)">${[0, 1, 2].map(i => `<i style="font-style:normal;opacity:${[1, .6, .3][(i - k + 3) % 3]}">·</i>`).join('')}</div>`;
    const field = card.querySelector('.askf');
    const fieldPh = field.innerHTML;
    window.S = {
      sel(k) { ph.innerHTML = k ? `<span style="background:linear-gradient(transparent 6%,${SEL} 6%,${SEL} 96%,transparent 96%)">${words.slice(0, k).join(' ')}</span>${k < words.length ? ' ' + words.slice(k).join(' ') : ''}` : words.join(' '); },
      bar(show, pressed) {
        bar.style.display = show ? '' : 'none'; if (!show) return;
        const bw = bar.offsetWidth; bar.style.left = Math.round((geo.phrase[0] + geo.phrase[2]) / 2 - bw / 2) + 'px'; bar.style.top = Math.round(geo.phrase[1] - 52) + 'px';
        [...bar.querySelectorAll('.b')].forEach(x => x.classList.toggle('on', !!pressed && x.textContent.trim() === 'Explain'));
      },
      explain() { this.sel(0); this.bar(false); mark.style.display = ''; card.style.display = ''; },
      body(html) { card.querySelector('.cb').innerHTML = html; },
      dots, caret,
      words(t, k) { return t.split(' ').slice(0, k).join(' '); },
      typed(t, c) { field.innerHTML = fieldPh; const a = field.querySelector('.aph'); a.outerHTML = `<span class="typed">${t}${c ? '<i class="caret"></i>' : ''}</span>`; },
      typedNoCaret(t) { field.innerHTML = fieldPh; field.querySelector('.aph').outerHTML = `<span class="typed">${t}<i class="caret" style="opacity:0"></i></span>`; },
      placeholder() { field.innerHTML = fieldPh; },
    };
  }, { sbarHTML, geo, A1, A2, Q });

  const tl = []; let n = 0;
  const snap = async () => { const f = `s${String(n++).padStart(3, '0')}.jpg`; await pg.screenshot({ path: path.join(out, f), type: 'jpeg', quality: 95 }); return f; };
  const hold = (f, sec, fade = 0) => tl.push({ f, frames: Math.max(1, Math.round(sec * FPS)), fade });
  const ev = (fn, ...args) => pg.evaluate(({ fn, args }) => window.S[fn](...args), { fn, args });
  const body = html => pg.evaluate(h => window.S.body(h), html);
  const rnd = (i, a, b) => a + ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1 * (b - a);

  // 1. the page
  hold(await snap(), 1.1);
  // 2. drag-select the phrase, word by word
  const W = PHRASE.split(' ').length;
  for (let k = 1; k <= W; k++) { await ev('sel', k); hold(await snap(), 0.075); }
  hold(tl[tl.length - 1].f, 0.25);
  // 3. the toolbar, then Explain pressed
  await ev('bar', true, false); hold(await snap(), 0.75, 5);
  await ev('bar', true, true); hold(await snap(), 0.22);
  // 4. the card, waiting
  await ev('explain'); await ev('placeholder');
  const d = [];
  for (let k = 0; k < 3; k++) { await body(await pg.evaluate(k => window.S.dots(k), k)); d.push(await snap()); }
  hold(d[0], 0.22, 5); hold(d[1], 0.22); hold(d[2], 0.22); hold(d[0], 0.22);
  // 5. the answer streams in
  const a1 = A1.split(' ');
  for (let k = 1; k <= a1.length; k++) { await body(`<p>${a1.slice(0, k).join(' ')}${await pg.evaluate(() => window.S.caret)}</p>`); hold(await snap(), rnd(k, 0.045, 0.085)); }
  await body(`<p>${A1}</p>`); hold(await snap(), 1.3);
  // 6. typing the follow-up
  for (let k = 1; k <= Q.length; k++) { await ev('typed', Q.slice(0, k), true); hold(await snap(), Q[k - 1] === ' ' ? rnd(k, 0.09, 0.14) : rnd(k, 0.05, 0.1)); }
  const on = tl[tl.length - 1].f; await ev('typedNoCaret', Q); const off = await snap();
  hold(off, 0.45); hold(on, 0.45);
  // 7. sent: the question moves into the card, waiting
  await ev('placeholder');
  const qh = `<p>${A1}</p><div class="aq">${Q}</div>`;
  const d2 = [];
  for (let k = 0; k < 3; k++) { await body(qh + await pg.evaluate(k => window.S.dots(k), k)); d2.push(await snap()); }
  hold(d2[0], 0.22, 3); hold(d2[1], 0.22); hold(d2[2], 0.22); hold(d2[0], 0.22);
  // 8. the answer streams in
  const a2 = A2.split(' ');
  for (let k = 1; k <= a2.length; k++) { await body(`${qh}<p>${a2.slice(0, k).join(' ')}${await pg.evaluate(() => window.S.caret)}</p>`); hold(await snap(), rnd(k + 7, 0.045, 0.085)); }
  await body(`${qh}<p>${A2}</p>`); hold(await snap(), 3.2);
  const box = await pg.evaluate(() => { const c = document.querySelector('.xcard'); return [c.offsetLeft, c.offsetTop, c.offsetWidth, c.offsetHeight]; });
  fs.writeFileSync(path.join(out, 'timeline.json'), JSON.stringify({ fps: FPS, scale: 2, size: [1024, 1366], phrase: geo.phrase, finalCard: box, timeline: tl }, null, 1));
  console.log('states', n, 'seconds', (tl.reduce((s, x) => s + x.frames, 0) / FPS).toFixed(1), 'final card', box);
  await b.close();
})();
