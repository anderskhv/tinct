// Records the redesign's margin reader (F018) and the leather version scrolling together, frame for frame.
// Same content, same flicks; only the materials differ. Usage: node dual.cjs <outdir>
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const out = process.argv[2]; fs.mkdirSync(out + '/a', { recursive: true }); fs.mkdirSync(out + '/b', { recursive: true });
  const f = 'file:///home/user/tinct/docs/design/reader-redesign/reference/F018-mr-read.html', here = 'file://' + path.resolve('.') + '/';
  const css = fs.readFileSync('leather.css', 'utf8').replace(/url\((paper|leather|cloth)\.jpg\)/g, (m, n) => `url(${here}${n}.jpg)`);
  const b = await chromium.launch(); const pages = [];
  for (const skin of [false, true]) { const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    await p.goto(f, { waitUntil: 'networkidle' }); if (skin) await p.addStyleTag({ content: css });
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300); pages.push(p); }
  const FPS = 60, T = 10, tau = .32, y0 = 820, flicks = [[1.0, 1.1, 320], [3.2, 1.3, 620], [5.6, 1.3, 760], [7.9, 1.3, 520]];
  const pos = t => { let y = y0; for (const [t0, d, D] of flicks) { if (t <= t0) break; const u = Math.min(t - t0, d);
    y += D * (1 - Math.exp(-u / tau)) / (1 - Math.exp(-d / tau)); } return y; };
  for (let i = 0; i < T * FPS; i++) { const y = Math.round(pos(i / FPS));
    for (const [k, p] of pages.entries()) { await p.evaluate(y => { document.querySelector('.mrc').style.transform = `translateY(${-y}px)`; }, y);
      await p.screenshot({ path: `${out}/${'ab'[k]}/${String(i).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 93 }); } }
  await b.close();
})();
