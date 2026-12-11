// Puts the redesign's frame and the leather version side by side with a caption over each.
// Usage: node compose.cjs <left.png> <right.png> <css width of each> <css height of each> <left caption> <right caption> <out.png> [scale]
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const [, , l, r, w, h, lc, rc, out, sc] = process.argv; const W = +w, H = +h, G = 40, T = 64;
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 2 * W + 3 * G, height: H + T + G }, deviceScaleFactor: +(sc || 1) });
  const img = f => 'file://' + path.resolve(f);
  require('fs').writeFileSync('_c.html', `<html><body style="margin:0;background:#161617;font:500 22px/1.2 system-ui,sans-serif;color:#e8e4dc">
    <div style="position:absolute;left:${G}px;top:22px">${lc}</div><div style="position:absolute;left:${2 * G + W}px;top:22px">${rc}</div>
    <img src="${img(l)}" style="position:absolute;left:${G}px;top:${T}px;width:${W}px;height:${H}px;border-radius:${W < 900 ? 18 : 6}px">
    <img src="${img(r)}" style="position:absolute;left:${2 * G + W}px;top:${T}px;width:${W}px;height:${H}px;border-radius:${W < 900 ? 18 : 6}px"></body></html>`); await p.goto('file://' + path.resolve('_c.html'), { waitUntil: 'load' });
  await p.waitForTimeout(300); await p.screenshot({ path: out }); await b.close();
})();
