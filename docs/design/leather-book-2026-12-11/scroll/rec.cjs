// Records the scroll video frames: a reader flicks down through the end of Act 1 Scene 4 onto the Scene 5 sheet.
// Native-style momentum (each flick decays exponentially), the header going quiet after 24px down (240 ms) and
// returning at the chapter-end line (140 ms), as MOTION M-08 / M-09 describe. Usage: node rec.cjs <outdir>
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
(async () => {
  const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 4 / 3 });
  await p.goto('file://' + path.resolve('scroll.html'), { waitUntil: 'networkidle' }); await p.waitForFunction(() => window.READY);
  const A = await p.evaluate(() => { const m = document.getElementById('mrs'), mt = m.getBoundingClientRect().top;
    const at = (txt) => [...document.querySelectorAll('p,.cn,.cl')].find(e => e.textContent.includes(txt)).getBoundingClientRect().top - mt + m.scrollTop;
    return { start: at('Tut, dun’s') - 60, end: at('summary · next chapter') - 420, endline: at('summary · next chapter') }; });
  const FPS = 60, total = A.end - A.start;
  // [start time s, duration s, distance fraction]
  const flicks = [[1.2, 1.1, .12], [3.6, 1.3, .26], [6.2, 1.3, .30], [8.4, 1.5, .32]];
  const T = 11.6, tau = .32;
  const pos = t => { let y = A.start; for (const [t0, d, f] of flicks) { if (t <= t0) break; const u = Math.min(t - t0, d);
    y += total * f * (1 - Math.exp(-u / tau)) / (1 - Math.exp(-d / tau)); } return y; };
  let quiet = 0, lastY = A.start, mode = 'lit', since = 0, fromQ = 0, topY = A.start;
  for (let i = 0; i < T * FPS; i++) {
    const t = i / FPS, y = pos(t);
    const endVisible = A.endline - y < 830 - 60;
    if (mode !== 'quiet' && y - topY >= 24 && !endVisible) { mode = 'quiet'; since = t; fromQ = quiet; }
    if (mode === 'quiet' && endVisible) { mode = 'lit'; since = t; fromQ = quiet; }
    const dur = mode === 'quiet' ? .24 : .14, k = Math.min(1, (t - since) / dur), e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
    quiet = mode === 'quiet' ? fromQ + (1 - fromQ) * e : fromQ * (1 - e);
    if (mode === 'lit' && t - since > dur) topY = y;
    await p.evaluate(([y, q]) => { document.getElementById('mrs').scrollTop = y; setQuiet(q); }, [Math.round(y * 4 / 3) / (4 / 3), quiet]);
    await p.screenshot({ path: path.join(out, String(i).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 93 });
  }
  console.log('frames', T * FPS, A); await b.close();
})();
