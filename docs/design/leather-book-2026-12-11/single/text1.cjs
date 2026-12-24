// Screenshots one flat text page (transparent background). Paragraphs that do not fit are hidden (they go to the
// next page), so the type stays at reading size. Usage: node text1.cjs <in.html> <out.png> <width> <height> [countfile]
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const [, , inp, out, w, h, countf] = process.argv;
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
  await p.goto('file://' + path.resolve(inp), { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  const shown = await p.evaluate(() => { const c = document.querySelector('.col'); const k = [...c.children]; let n = k.length;
    while (n > 1 && c.scrollHeight > c.clientHeight) { k[--n].style.display = 'none'; } return n; });
  if (countf) require('fs').writeFileSync(countf, String(shown));
  await p.screenshot({ path: out, omitBackground: true }); await b.close();
})();
