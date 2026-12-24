const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch();
  for (const k of process.argv.slice(2)) { const p = await b.newPage({ viewport: { width: 1440, height: 780 }, deviceScaleFactor: 2 });
    await p.goto('file://' + path.join(__dirname, k + '.html'), { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
    await p.screenshot({ path: path.join(__dirname, 'shots', k + '.png') }); await p.close(); console.log('shot', k); }
  await b.close(); })();
