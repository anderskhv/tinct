// Screenshots a reference page with the leather materials. Usage:
//   node skin.cjs <ref.html> <w> <h> <scale> <out.png> [phone-scroll anchor text@offset]
//   node skin.cjs <ref.html> <w> <h> <scale> <outdir/> video <anchor@offset>   (phone scroll video frames)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const [, , f, w, h, s, out, a6, a7] = process.argv;
  const here = 'file://' + path.resolve('.') + '/';
  const css = fs.readFileSync('leather.css', 'utf8') + (a6 ? fs.readFileSync('phone-scroll.css', 'utf8') : '');
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +s });
  await p.goto('file://' + f, { waitUntil: 'networkidle' });
  await p.addStyleTag({ content: css.replace(/url\((paper|leather|cloth)\.jpg\)/g, (m, n) => `url(${here}${n}.jpg)`) });
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
  const anchor = a6 === 'video' ? a7 : a6;
  let y0 = 0;
  if (anchor) y0 = await p.evaluate((anchor) => { const [txt, off] = anchor.split('@'); const win = document.querySelector('.pflowwin');
      const w = document.createTreeWalker(win, NodeFilter.SHOW_TEXT); let n;
      while ((n = w.nextNode())) { const i = n.data.indexOf(txt); if (i >= 0) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1);
        const y = r.getBoundingClientRect().top - win.getBoundingClientRect().top + win.scrollTop - (+off || 0); win.scrollTop = y; return y; } } return 0; }, anchor);
  if (a6 !== 'video') { await p.waitForTimeout(150); await p.screenshot({ path: out }); await b.close(); return; }
  // video: hold, then four flicks with native-style momentum, then hold
  fs.mkdirSync(out, { recursive: true });
  const FPS = 60, T = 9.0, tau = .3, flicks = [[1.0, 1.0, 260], [2.9, 1.2, 520], [5.0, 1.2, 640], [6.9, 1.3, 420]];
  const pos = t => { let y = y0; for (const [t0, d, D] of flicks) { if (t <= t0) break; const u = Math.min(t - t0, d);
    y += D * (1 - Math.exp(-u / tau)) / (1 - Math.exp(-d / tau)); } return y; };
  for (let i = 0; i < T * FPS; i++) {
    await p.evaluate(y => { document.querySelector('.pflowwin').scrollTop = y; }, Math.round(pos(i / FPS) * s) / s);
    await p.screenshot({ path: path.join(out, String(i).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 93 });
  }
  await b.close();
})();
