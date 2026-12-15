// Screenshots a reference page as the redesign draws it. Usage: node orig.cjs <ref.html> <w> <h> <scale> <out.png>
const { chromium } = require('playwright');
(async () => { const [, , f, w, h, s, out] = process.argv;
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +s });
  await p.goto('file://' + f, { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  await p.screenshot({ path: out }); await b.close(); })();
