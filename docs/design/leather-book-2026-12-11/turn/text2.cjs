// Screenshots a text page (transparent background) at device scale 1. Usage: node text.cjs <in.html> <out.png> <width> <height>
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const [, , inp, out, w, h, countf] = process.argv;
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
  await p.goto('file://' + path.resolve(inp), { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  // the type stays at reading size: paragraphs that do not fit go to the next spread (hidden here), both pages together
  await p.evaluate(() => { const g = document.querySelector('.grid'); const cells = [...g.children];
    for (let n = cells.length; n > 2 && g.scrollHeight > g.clientHeight; n -= 2) { cells[n - 1].style.display = 'none'; cells[n - 2].style.display = 'none'; } });
  const shown = await p.evaluate(() => [...document.querySelector('.grid').children].filter(c => c.style.display !== 'none').length / 2);
  if (countf) require('fs').writeFileSync(countf, String(shown));
  await p.screenshot({ path: out, omitBackground: true }); await b.close();
})();
