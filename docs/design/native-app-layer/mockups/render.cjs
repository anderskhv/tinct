// Renders a mock-up page to PNG at 2x after the fonts load. Run: node render.cjs <page.html> <out.png>
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const [src, out] = process.argv.slice(2);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 2216, height: 900 }, deviceScaleFactor: 2 });
  await p.goto('file://' + path.resolve(src), { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready);
  console.log('EB Garamond loaded:', await p.evaluate(() => document.fonts.check('16px "EB Garamond"')));
  await p.screenshot({ path: out, fullPage: true }); await b.close();
})();
