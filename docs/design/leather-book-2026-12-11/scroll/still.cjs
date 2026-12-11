// Screenshots scroll.html at a given scroll position. Usage: node still.cjs <out.png> <scrollTop|anchor text> <quiet 0..1> [scale]
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const [, , out, pos, q, sc] = process.argv;
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: +(sc || 2) });
  await p.goto('file://' + path.resolve('scroll.html'), { waitUntil: 'networkidle' }); await p.waitForFunction(() => window.READY);
  await p.evaluate(([pos, q]) => { const m = document.getElementById('mrs');
    if (isNaN(+pos)) { const [txt, off] = pos.split('@'); const el = [...document.querySelectorAll('p,.cn,.cl')].find(e => e.textContent.includes(txt));
      m.scrollTop = el.getBoundingClientRect().top - m.getBoundingClientRect().top + m.scrollTop - (+off || 0); } else m.scrollTop = +pos;
    setQuiet(+q); }, [pos, q]);
  await p.waitForTimeout(200); await p.screenshot({ path: out }); await b.close();
})();
