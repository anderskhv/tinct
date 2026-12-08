// Renders reader-redesign reference pages as sharp stills for video.
// Run from the repository root:  node docs/design/video-stills-2026-12-08/render.cjs [scale] [id ...]
// Default scale 3 (4320 x 2700). Needs Playwright with Chromium and network access to Google Fonts.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const here = __dirname, ref = path.join(here, '../reader-redesign/reference');
const PICKS = [
  ['01-chapter-opens', 'F008'], ['02-reading', 'F028'], ['03-explain', 'F088'], ['04-chat', 'F184'],
  ['05-listening', 'F214'], ['06-psalm-23', 'F289'], ['07-dark', 'F319'],
];
const scale = Number(process.argv[2]) || 3, only = process.argv.slice(3);
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: scale });
  const pg = await ctx.newPage();
  for (const [name, id] of PICKS) {
    if (only.length && !only.includes(id)) continue;
    const file = fs.readdirSync(ref).find(f => f.startsWith(id + '-') && f.endsWith('.html'));
    await pg.goto('file://' + path.join(ref, file), { waitUntil: 'networkidle' });
    await pg.evaluate(() => document.fonts.ready);
    const ok = await pg.evaluate(() => [...document.fonts].some(f => f.family.includes('EB Garamond') && f.status === 'loaded'));
    if (!ok) throw new Error(id + ': EB Garamond did not load; the still would be set in a fallback font');
    await pg.waitForTimeout(300);
    const out = path.join(here, `${name}-${id}-${1440 * scale}x${900 * scale}.png`);
    await pg.screenshot({ path: out });
    console.log(out);
  }
  await b.close();
})();
