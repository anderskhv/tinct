// Reading lists, mocked into the real production library (tinct.app/library) with the library's own parts:
// a shelf row ("Reading lists") after Featured, and a list page. Lists and their order are the real data in
// app/src/data/libraryTaxonomy.ts (LIBRARY_READING_LISTS, copied to lists.json). "In Tinct" is computed from the
// books live on the page. The follower's progress (Yale list, 3 read) is illustrative.
// Run: node lists-mock.cjs <outdir>
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || __dirname;
const LISTS = JSON.parse(fs.readFileSync(path.join(__dirname, 'lists.json'), 'utf8'));
const ORDER = ['yale-ds', 'universal', 'columbia-core', 'st-johns', 'bloom-canon', 'wem'];
const FOLLOW = { list: 'yale-ds', done: ['iliad', 'odyssey'], now: ['the-histories', 34] };

async function setup(p) {
  await p.goto('https://tinct.app/library', { waitUntil: 'networkidle', timeout: 60000 });
  await p.waitForTimeout(1500);
  // scroll through the page; copy each cover's pixels while it is on screen and drawn
  await p.evaluate(() => { window.__cov = {}; });
  const grab = () => p.evaluate(() => {
    document.querySelectorAll('canvas.cover[data-book]').forEach(c => {
      const id = c.dataset.book; if (window.__cov[id] || c.width < 20) return;
      const r = c.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
      try { const g = c.getContext('2d'); const pts = [[.5, .5], [.2, .8], [.8, .2], [.5, .9]].map(([x, y]) => g.getImageData(Math.floor(c.width * x), Math.floor(c.height * y), 1, 1).data[3]);
        if (pts.every(a => a > 200)) window.__cov[id] = c.toDataURL('image/jpeg', .9); } catch (e) {}
    });
    return Object.keys(window.__cov).length;
  });
  const H = await p.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < H; y += 300) {
    await p.evaluate(y => window.scrollTo(0, y), y); await p.waitForTimeout(450); await grab();
    // each shelf row scrolls sideways: step through it too
    await p.evaluate(() => document.querySelectorAll('.book-row').forEach(r => { const b = r.getBoundingClientRect(); if (b.top < innerHeight && b.bottom > 0) r.dataset.vis = 1; else delete r.dataset.vis; }));
    for (let k = 1; k < 8; k++) { await p.evaluate(k => document.querySelectorAll('.book-row[data-vis]').forEach(r => r.scrollLeft = k * r.clientWidth * .8), k); await p.waitForTimeout(250); await grab(); }
    await p.evaluate(() => document.querySelectorAll('.book-row').forEach(r => r.scrollLeft = 0));
  }
  console.log('covers copied:', await grab());
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(600);
  return p.evaluate(() => {
    const books = {};
    document.querySelectorAll('.card-wrap').forEach(c => {
      const id = c.querySelector('[data-book]')?.dataset.book; if (!id || books[id]) return;
      const d = [...c.querySelectorAll('.metadata-details span')].map(s => s.textContent);
      books[id] = { t: c.querySelector('.metadata-title')?.textContent, a: c.querySelector('.metadata-author')?.textContent, y: d[0], h: d[1], cov: window.__cov[id] || null };
    });
    return books;
  });
}

const CSS = `
.lst-card{flex:0 0 auto;width:calc(var(--cw) * 2 + 18px);display:flex;flex-direction:column;gap:0;text-decoration:none;color:inherit}
.lst-stack{position:relative;height:var(--ch);margin-bottom:10px}
.lst-stack img,.lst-stack i{position:absolute;top:0;height:var(--ch);width:var(--cw);border-radius:2px;object-fit:cover;box-shadow:0 10px 22px rgba(0,0,0,.45),0 0 0 1px rgba(0,0,0,.25)}
.lst-stack img:nth-child(1){left:0;z-index:3}
.lst-stack img:nth-child(2){left:calc((var(--cw) + 18px) / 2);z-index:2;filter:brightness(.78)}
.lst-stack img:nth-child(3){left:calc(var(--cw) + 18px);z-index:1;filter:brightness(.6)}
.lst-stack .bar{position:absolute;left:0;right:0;bottom:-7px;height:2px;background:rgba(238,231,208,.16);border-radius:2px;z-index:4}
.lst-stack .bar b{display:block;height:100%;background:#eee7d0;border-radius:2px}
.lst-follow{font:600 11px system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#d6bd7d;margin:4px 0 2px}
.lst-page{padding:118px 36px 80px;max-width:1240px;color:#eee7d0}
.lst-top{display:grid;grid-template-columns:minmax(0,1fr) 380px;gap:56px;align-items:end}
.lst-kick{font:600 12px system-ui,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#b9b0a2;margin:0 0 12px}
.lst-page h1{font:56px/1.04 Georgia,'Times New Roman',serif;margin:0 0 10px;color:#eee7d0;letter-spacing:-.005em}
.lst-src{font:17px 'Tinct Shelf Garamond','EB Garamond',Georgia,serif;color:#b9b0a2;margin:0 0 16px}
.lst-desc{font:19px/1.5 'Tinct Shelf Garamond','EB Garamond',Georgia,serif;color:#e2dccb;max-width:620px;margin:0 0 18px}
.lst-page .book-meta{margin:0 0 24px}
.lst-acts{display:flex;gap:12px;align-items:center;flex-wrap:wrap}
.lst-prog{display:flex;align-items:center;gap:14px;margin:26px 0 0;font:italic 15px Georgia,serif;color:#dedbc9}
.lst-prog .bar{width:220px;height:2px;background:rgba(238,231,208,.16);border-radius:2px}
.lst-prog .bar b{display:block;height:100%;background:#eee7d0;border-radius:2px}
.lst-big{position:relative;height:300px}
.lst-big img{position:absolute;bottom:0;width:190px;height:285px;object-fit:cover;border-radius:2px;box-shadow:0 18px 40px rgba(0,0,0,.55),0 0 0 1px rgba(0,0,0,.3)}
.lst-big img:nth-child(1){left:0;z-index:3}.lst-big img:nth-child(2){left:95px;z-index:2;filter:brightness(.75);bottom:8px}.lst-big img:nth-child(3){left:190px;z-index:1;filter:brightness(.55);bottom:16px}
.lst-rows{margin:52px 0 0;border-top:1px solid rgba(238,231,208,.12)}
.lst-row{display:grid;grid-template-columns:44px 40px minmax(0,1fr) 150px 70px 170px;gap:18px;align-items:center;padding:10px 0;border-bottom:1px solid rgba(238,231,208,.08);color:inherit;text-decoration:none}
.lst-row .n{font:15px Georgia,serif;color:#8f897a;font-variant-numeric:tabular-nums;text-align:right}
.lst-row img,.lst-row .ph{width:40px;height:60px;border-radius:2px;object-fit:cover;box-shadow:0 4px 10px rgba(0,0,0,.4)}
.lst-row .ph{background:rgba(238,231,208,.05);box-shadow:inset 0 0 0 1px rgba(238,231,208,.14)}
.lst-row .t{font:500 18px 'Tinct Shelf Garamond','EB Garamond',Georgia,serif;color:#efe8db;line-height:1.2}
.lst-row .a{font:15px 'Tinct Shelf Garamond','EB Garamond',Georgia,serif;color:#b9b0a2}
.lst-row .nt{font:italic 14px Georgia,serif;color:#b9b0a2}
.lst-row .h{font:italic 13px Georgia,serif;color:#dedbc9;text-align:right}
.lst-row .st{font:13px system-ui,sans-serif;color:#b9b0a2;text-align:right}
.lst-row .st.ok{color:#cfc8b6}
.lst-row .st.now{color:#eee7d0}
.lst-row .st.next span{display:inline-block;border:1px solid rgba(238,231,208,.4);border-radius:999px;padding:4px 12px;color:#eee7d0}
.lst-row.cur{background:linear-gradient(90deg,rgba(238,231,208,.06),rgba(238,231,208,0) 70%)}
.lst-row.miss .t,.lst-row.miss .a{color:#7d7869}
.lst-row.miss .n{color:#5f5b50}
@media (max-width:700px){
 .lst-page{padding:92px 18px 60px}
 .lst-top{grid-template-columns:1fr;gap:26px}
 .lst-big{order:-1;height:220px}.lst-big img{width:132px;height:198px}.lst-big img:nth-child(2){left:66px}.lst-big img:nth-child(3){left:132px}
 .lst-page h1{font-size:40px}
 .lst-desc{font-size:17px}
 .lst-prog .bar{width:120px}
 .lst-row{grid-template-columns:26px 34px minmax(0,1fr) auto;gap:12px}
 .lst-row img,.lst-row .ph{width:34px;height:51px}
 .lst-row .nt,.lst-row .h{display:none}
 .lst-row .t{font-size:17px}.lst-row .a{font-size:14px}
 .lst-row .st{font-size:12px}
}`;

function model(books) {
  const cov = id => books[id]?.cov || `https://tinct.app/covers/v2/${id}@2x.webp?v=20261201`;
  const hrs = s => { if (!s) return 0; const m = s.match(/~?([\d.]+)\s*(h|min)/); return m ? (m[2] === 'h' ? +m[1] : +m[1] / 60) : 0; };
  const usedFront = new Set();
  return ORDER.map(id => {
    const L = LISTS.find(l => l.id === id);
    const seq = L.sequence.map((e, i) => {
      const b = e.id && books[e.id];
      return { n: i + 1, id: e.id, in: !!b, t: b ? b.t : (e.title || e.id), a: b ? b.a : (e.author || ''), note: e.note || '', h: b ? b.h : '', hours: b ? hrs(b.h) : 0, cov: b ? cov(e.id) : null };
    });
    // the stack shows the list's span: an early, a middle and a late book; fronts differ between lists
    const c = seq.filter(s => s.in && s.cov && !s.cov.startsWith('https://'));
    let pick = [0, Math.floor((c.length - 1) / 2), c.length - 1];
    if (id === FOLLOW.list) pick[0] = c.findIndex(s => s.id === FOLLOW.now[0]);
    while (usedFront.has(c[pick[0]].id) && pick[0] < pick[1] - 1) pick[0]++;
    usedFront.add(c[pick[0]].id);
    return { id, title: L.title, source: L.source, description: L.description, seq, inT: seq.filter(s => s.in).length, hours: Math.round(seq.reduce((s, x) => s + x.hours, 0)), covers: pick.map(i => c[i].cov) };
  });
}

async function home(p, M, F) {
  await p.evaluate(({ M, F, CSS }) => {
    document.head.insertAdjacentHTML('beforeend', `<style>${CSS}</style>`);
    const feat = [...document.querySelectorAll('section.shelf')].find(s => s.querySelector('h2')?.textContent.trim() === 'Featured');
    const cw = feat.querySelector('.card-wrap').getBoundingClientRect().width, ch = feat.querySelector('canvas.cover').getBoundingClientRect().height;
    const cards = M.map(l => {
      const f = l.id === F.list;
      const done = F.done.length;
      const nextIdx = l.seq.findIndex(s => s.id === F.now[0]);
      const pct = f ? (done / l.seq.length) * 100 : 0;
      return `<a class="lst-card card-wrap" href="#list-${l.id}"><span class="lst-stack">${l.covers.map(c => `<img src="${c}" alt="">`).join('')}${f ? `<span class="bar"><b style="width:${Math.max(pct, 3)}%"></b></span>` : ''}</span>
        <span class="cover-metadata">${f ? '<span class="lst-follow">Following</span>' : ''}<span class="metadata-title">${l.title}</span><span class="metadata-author">${l.source}</span>
        <span class="metadata-details">${f ? `<span>${done} of ${l.seq.length} read · now: ${l.seq[nextIdx].t}</span>` : `<span>${l.seq.length} books · ${l.inT} in Tinct</span><span>~${l.hours}h</span>`}</span></span></a>`;
    }).join('');
    feat.insertAdjacentHTML('afterend', `<section class="shelf" id="lists-row" style="--cw:${cw}px;--ch:${ch}px"><h2>Reading lists</h2><div class="book-row" aria-label="Reading lists">${cards}</div></section>`);
  }, { M, F, CSS });
  await p.waitForTimeout(2500);
}

async function listPage(p, M, F) {
  await p.evaluate(({ M, F, CSS }) => {
    document.head.insertAdjacentHTML('beforeend', `<style>${CSS}</style>`);
    const l = M.find(x => x.id === F.list);
    const done = new Set(F.done);
    const rows = l.seq.map(s => {
      let st = '', cls = '';
      if (!s.in) { st = '<span class="st">not in Tinct yet</span>'; cls = 'miss'; }
      else if (done.has(s.id)) st = '<span class="st ok">✓ read</span>';
      else if (s.id === F.now[0]) { st = `<span class="st now">reading · ${F.now[1]}%</span>`; cls = 'cur'; }
      else if (s.n === l.seq.findIndex(x => x.id === F.now[0]) + 2) st = '<span class="st next"><span>next</span></span>';
      else st = '<span class="st"></span>';
      return `<a class="lst-row ${cls}" href="/read/${s.id || ''}"><span class="n">${s.n}</span>${s.cov ? `<img src="${s.cov}" alt="">` : '<span class="ph"></span>'}<span><div class="t">${s.t}</div><div class="a">${s.a}</div></span><span class="nt">${s.note}</span><span class="h">${s.h || ''}</span>${st}</a>`;
    }).join('');
    const nowT = l.seq.find(s => s.id === F.now[0]).t;
    const page = `<section class="lst-page"><div class="lst-top"><div>
      <p class="lst-kick">Reading list</p><h1>${l.title}</h1><p class="lst-src">${l.source}</p>
      <p class="lst-desc">${l.description}</p>
      <div class="book-meta"><span>${l.seq.length} books</span><span>~${l.hours} hours</span><span>${l.inT} in Tinct</span></div>
      <div class="lst-acts"><button class="read-button">Continue · ${nowT}<span data-icon="readArrow"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12h20m-6-6 6 6-6 6"></path></svg></span></button><a class="hero-own" href="#">✓ Following</a></div>
      <div class="lst-prog"><span class="bar"><b style="width:${(F.done.length / l.seq.length) * 100}%"></b></span>${F.done.length} of ${l.seq.length} read · you set the pace</div>
    </div><div class="lst-big">${l.covers.map(c => `<img src="${c}" alt="">`).join('')}</div></div>
    <div class="lst-rows">${rows}</div></section>`;
    const shelf = document.querySelector('section.bookshelf') || document.querySelector('main');
    document.querySelectorAll('section.hero, section.shelf, .bookshelf-loading, footer').forEach(e => e.style.display = 'none');
    (document.querySelector('section.hero')).insertAdjacentHTML('beforebegin', page);
    window.scrollTo(0, 0);
  }, { M, F, CSS });
  await p.waitForTimeout(3000);
}

const CACHE = {}; // covers copied on desktop fill any the phone pass missed
module.exports = { setup, CSS, model, CACHE };
if (require.main === module) (async () => {
  const b = await chromium.launch();
  for (const [dev, vp, mobile] of [['desk', { width: 1440, height: 900 }, false], ['phone', { width: 390, height: 844 }, true]]) {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile });
    let p = await ctx.newPage();
    const books = await setup(p); for (const id in books) { if (books[id].cov) CACHE[id] = CACHE[id] || books[id].cov; else books[id].cov = CACHE[id] || null; } const M = model(books);
    if (dev === 'desk') console.log(M.map(l => `${l.id}: ${l.seq.length} books, ${l.inT} in Tinct, ~${l.hours}h`).join('\n'));
    await home(p, M, FOLLOW);
    const top = await p.evaluate(dev => { const f = [...document.querySelectorAll('section.shelf')].find(s => s.querySelector('h2')?.textContent.trim() === 'Featured'); const l = document.querySelector('#lists-row'); return dev === 'desk' ? f.getBoundingClientRect().top + scrollY - 84 : l.getBoundingClientRect().top + scrollY - 330; }, dev);
    await p.evaluate(y => window.scrollTo(0, y), top); await p.waitForTimeout(1200);
    await p.screenshot({ path: `${out}/${dev}-library-lists.png` });
    await p.close(); p = await ctx.newPage(); await setup(p);
    await listPage(p, M, FOLLOW);
    await p.screenshot({ path: `${out}/${dev}-list-page.png`, fullPage: dev === 'phone' ? false : true });
    if (dev === 'phone') { await p.evaluate(() => window.scrollTo(0, document.querySelector('.lst-rows').getBoundingClientRect().top + scrollY - 120)); await p.waitForTimeout(800); await p.screenshot({ path: `${out}/${dev}-list-rows.png` }); }
    await ctx.close();
  }
  await b.close();
})();
