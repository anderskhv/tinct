// Adler's ten-year reading plan (plan.json, from make-plan.py), mocked into the real production library:
// the plan leads the "Reading lists" row as the list being followed, and has its own page with the ten years.
// The follower's progress is illustrative: year 1, reading 1 read, reading 2 not in Tinct, reading 3 at 60%.
// Run: node plan-mock.cjs <outdir>
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const { setup, CSS, model, CACHE } = require('./lists-mock.cjs');
const out = process.argv[2] || __dirname;
const PLAN = JSON.parse(fs.readFileSync(path.join(__dirname, 'plan.json'), 'utf8'));
const F = { done: [1], now: [3, 60], next: 4 };
const STACK = ['the-republic', 'moby-dick', 'divine-comedy'];

const CSS2 = `
.pl-yr{margin:56px 0 6px;display:flex;align-items:baseline;gap:18px;flex-wrap:wrap}
.pl-yr .k{font:600 12px system-ui,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#d6bd7d}
.pl-yr h2{font:30px Georgia,'Times New Roman',serif;color:#eee7d0;margin:0}
.pl-yr .m{font:italic 15px Georgia,serif;color:#b9b0a2}
.lst-rows.pl{margin-top:14px}
.lst-row.pl{grid-template-columns:44px 52px minmax(0,1fr) minmax(0,300px) 70px 150px}
.pl .cv{position:relative;width:52px;height:60px}
.pl .cv img,.pl .cv .ph{position:absolute;top:0;left:0;width:40px;height:60px}
.pl .cv img+img{left:10px;top:0;z-index:-1;filter:brightness(.7)}
.pl .pt{font:italic 15px Georgia,serif;color:#dedbc9;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lst-row.miss .pt{color:#6f6a5d}
.pl-years{margin-top:40px;border-top:1px solid rgba(238,231,208,.12)}
.pl-year{color:inherit;text-decoration:none;display:grid;grid-template-columns:120px minmax(0,1fr) 260px 210px 20px;gap:18px;align-items:center;padding:16px 0;border-bottom:1px solid rgba(238,231,208,.08)}
.pl-year .y{font:22px Georgia,serif;color:#eee7d0}
.pl-year .r{font:18px 'Tinct Shelf Garamond','EB Garamond',Georgia,serif;color:#dedbc9}
.pl-year .c{font:italic 14px Georgia,serif;color:#b9b0a2}
.pl-year .s{position:relative;height:48px}
.pl-year .s img{position:absolute;top:0;width:32px;height:48px;border-radius:2px;object-fit:cover;box-shadow:0 3px 8px rgba(0,0,0,.45)}
.pl-year .ch{font:20px system-ui,sans-serif;color:#8f897a}
@media (max-width:700px){
 .lst-row.pl{grid-template-columns:24px 44px minmax(0,1fr) auto}
 .pl .cv{width:44px;height:51px}.pl .cv img,.pl .cv .ph{width:34px;height:51px}.pl .cv img+img{left:8px}
 .pl .pt{font-size:14px;white-space:normal;display:block;grid-column:3;margin-top:2px}
 .lst-row.pl>.pt{display:none}
 .pl-yr h2{font-size:25px}.pl-yr{margin-top:40px;gap:4px 12px}
 .pl-year{grid-template-columns:70px minmax(0,1fr) 16px;gap:10px}
 .pl-year .s,.pl-year .c{display:none}
 .pl-year .y{font-size:19px}.pl-year .r{font-size:16px}
}`;

const span = y => { const r = PLAN.filter(p => p.year === y); const nm = p => p.author || p.title.replace(/^The /, ''); return `${nm(r[0])} to ${nm(r[r.length - 1])}`; };

async function home(p, M, cov) {
  await p.evaluate(({ M, CSS, cov, STACK, card }) => {
    document.head.insertAdjacentHTML('beforeend', `<style>${CSS}</style>`);
    const feat = [...document.querySelectorAll('section.shelf')].find(s => s.querySelector('h2')?.textContent.trim() === 'Featured');
    const cw = feat.querySelector('.card-wrap').getBoundingClientRect().width, ch = feat.querySelector('canvas.cover').getBoundingClientRect().height;
    const planCard = `<a class="lst-card card-wrap" href="#plan"><span class="lst-stack">${STACK.map(i => `<img src="${cov[i]}" alt="">`).join('')}<span class="bar"><b style="width:3%"></b></span></span>
      <span class="cover-metadata"><span class="lst-follow">Following</span><span class="metadata-title">The Ten-Year Reading Plan</span><span class="metadata-author">Mortimer Adler</span>
      <span class="metadata-details"><span>${card}</span></span></span></a>`;
    const cards = M.map(l => `<a class="lst-card card-wrap" href="#list-${l.id}"><span class="lst-stack">${l.covers.map(c => `<img src="${c}" alt="">`).join('')}</span>
        <span class="cover-metadata"><span class="metadata-title">${l.title}</span><span class="metadata-author">${l.source}</span>
        <span class="metadata-details"><span>${l.seq.length} books · ${l.inT} in Tinct</span><span>~${l.hours}h</span></span></span></a>`).join('');
    feat.insertAdjacentHTML('afterend', `<section class="shelf" id="lists-row" style="--cw:${cw}px;--ch:${ch}px"><h2>Reading lists</h2><div class="book-row" aria-label="Reading lists">${planCard}${cards}</div></section>`);
  }, { M, CSS, cov, STACK, card: 'Year 1 · now: The Republic, Books I–II' });
  await p.waitForTimeout(2500);
}

async function page(p, cov) {
  const y1 = PLAN.filter(r => r.year === 1);
  const rows = y1.map(r => {
    let st = '<span class="st"></span>', cls = '';
    if (!r.ids.length) { st = `<span class="st">${r.copyright ? 'in copyright' : 'not in Tinct yet'}</span>`; cls = 'miss'; }
    else if (F.done.includes(r.n)) st = '<span class="st ok">✓ read</span>';
    else if (r.n === F.now[0]) { st = `<span class="st now">reading · ${F.now[1]}%</span>`; cls = 'cur'; }
    else if (r.n === F.next) st = '<span class="st next"><span>next</span></span>';
    const c = r.ids.length ? r.ids.slice(0, 2).map(i => `<img src="${cov[i] || ''}" alt="">`).join('') : '<span class="ph"></span>';
    return `<a class="lst-row pl ${cls}" href="#"><span class="n">${r.n}</span><span class="cv">${c}</span><span><div class="t">${r.title}</div><div class="a">${r.author || '&nbsp;'}</div><span class="pt" style="display:none">${r.part}</span></span><span class="pt">${r.part}</span><span class="h">${r.time}</span>${st}</a>`;
  }).join('');
  const years = [2, 3, 4, 5, 6, 7, 8, 9, 10].map(y => {
    const r = PLAN.filter(x => x.year === y), inT = r.filter(x => x.ids.length);
    const strip = [...new Set(inT.flatMap(x => x.ids))].slice(0, 6).map((i, k) => `<img src="${cov[i] || ''}" style="left:${k * 22}px;z-index:${10 - k}" alt="">`).join('');
    return `<a class="pl-year" href="#"><span class="y">Year ${y}</span><span class="r">${span(y)}</span><span class="s">${strip}</span><span class="c">${r.length} readings · ${inT.length} in Tinct</span><span class="ch">›</span></a>`;
  }).join('');
  const inAll = PLAN.filter(r => r.ids.length).length;
  await p.evaluate(({ CSS, html }) => {
    document.head.insertAdjacentHTML('beforeend', `<style>${CSS}</style>`);
    document.querySelectorAll('section.hero, section.shelf, .bookshelf-loading, footer').forEach(e => e.style.display = 'none');
    document.querySelector('section.hero').insertAdjacentHTML('beforebegin', html);
    // on a phone the part moves under the author
    if (innerWidth < 700) document.querySelectorAll('.lst-row.pl > span:nth-child(3) .pt').forEach(e => { e.style.display = e.textContent ? 'block' : 'none'; });
    window.scrollTo(0, 0);
  }, { CSS: CSS + CSS2, html: `<section class="lst-page"><div class="lst-top"><div>
      <p class="lst-kick">Reading plan</p><h1>The Ten-Year Reading Plan</h1><p class="lst-src">Mortimer Adler · from <i>Great Books of the Western World</i>, second edition (1990)</p>
      <p class="lst-desc">Adler's plan for reading the great books over ten years: about twenty readings a year, most of them parts of books. Every year runs from the Greeks to the twentieth century.</p>
      <div class="book-meta"><span>10 years</span><span>${PLAN.length} readings</span><span>${inAll} in Tinct</span></div>
      <div class="lst-acts"><button class="read-button">Continue · The Republic, Books I–II<span data-icon="readArrow"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12h20m-6-6 6 6-6 6"></path></svg></span></button><a class="hero-own" href="#">✓ Following</a></div>
      <div class="lst-prog"><span class="bar"><b style="width:${100 / 21}%"></b></span>year 1 · 1 of 21 read · about one reading every two and a half weeks</div>
    </div><div class="lst-big">${STACK.map(i => `<img src="${cov[i]}" alt="">`).join('')}</div></div>
    <div class="pl-yr"><span class="k">Year 1</span><h2>${span(1)}</h2><span class="m">21 readings · ${y1.filter(r => r.ids.length).length} in Tinct</span></div>
    <div class="lst-rows pl">${rows}</div>
    <div class="pl-years">${years}</div></section>` });
  await p.waitForTimeout(2500);
}

(async () => {
  const b = await chromium.launch();
  for (const [dev, vp, mobile] of [['desk', { width: 1440, height: 900 }, false], ['phone', { width: 390, height: 844 }, true]]) {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile });
    let p = await ctx.newPage();
    const books = await setup(p);
    for (const id in books) { if (books[id].cov) CACHE[id] = CACHE[id] || books[id].cov; else books[id].cov = CACHE[id] || null; }
    const cov = Object.fromEntries(Object.entries(books).map(([k, v]) => [k, v.cov]));
    // books the page scrape missed: use the repo's cover file
    for (const id of new Set(PLAN.flatMap(r => r.ids))) if (!cov[id]) { const f = path.join(__dirname, '../../../app/public/covers/v2', id + '.webp'); if (fs.existsSync(f)) cov[id] = 'data:image/webp;base64,' + fs.readFileSync(f).toString('base64'); else console.log('no cover', id); }
    const M = model(books);
    await home(p, M, cov);
    const top = await p.evaluate(dev => { const f = [...document.querySelectorAll('section.shelf')].find(s => s.querySelector('h2')?.textContent.trim() === 'Featured'); const l = document.querySelector('#lists-row'); return dev === 'desk' ? l.getBoundingClientRect().bottom + scrollY - 870 : l.getBoundingClientRect().top + scrollY - 330; }, dev);
    await p.evaluate(y => window.scrollTo(0, y), top); await p.waitForTimeout(1200);
    await p.screenshot({ path: `${out}/plan-${dev}-library.png` });
    await p.close(); p = await ctx.newPage(); await p.goto('https://tinct.app/library', { waitUntil: 'networkidle', timeout: 60000 }); await p.waitForTimeout(1500);
    await page(p, cov);
    if (dev === 'desk') await p.screenshot({ path: `${out}/plan-desk-page.png`, fullPage: true });
    else {
      await p.screenshot({ path: `${out}/plan-phone-page.png` });
      await p.evaluate(() => window.scrollTo(0, document.querySelector('.pl-yr').getBoundingClientRect().top + scrollY - 90)); await p.waitForTimeout(600);
      await p.screenshot({ path: `${out}/plan-phone-rows.png` });
      await p.evaluate(() => window.scrollTo(0, document.querySelector('.pl-years').getBoundingClientRect().top + scrollY - 420)); await p.waitForTimeout(600);
      await p.screenshot({ path: `${out}/plan-phone-years.png` });
    }
    await ctx.close();
  }
  await b.close();
})();
