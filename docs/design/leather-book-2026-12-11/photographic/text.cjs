// Screenshots a text page (transparent background) at device scale 1. Usage: node text.cjs <in.html> <out.png> <width> <height>
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const [, , inp, out, w, h] = process.argv;
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
  await p.goto('file://' + path.resolve(inp), { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  // shrink the type until the passage fits the page (both columns end before the text block does)
  await p.evaluate(() => { const g = document.querySelector('.grid'); let fs = parseFloat(getComputedStyle(g).fontSize);
    const lh = parseFloat(getComputedStyle(g).lineHeight) / fs;
    for (let i = 0; i < 40 && g.scrollHeight > g.clientHeight; i++) { fs *= .985; g.style.fontSize = fs + 'px'; g.style.lineHeight = (fs * lh) + 'px'; } });
  await p.screenshot({ path: out, omitBackground: true }); await b.close();
})();
