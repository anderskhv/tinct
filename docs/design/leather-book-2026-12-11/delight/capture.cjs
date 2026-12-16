// Records the delight studies frame by frame (each study is a pure function of time, so the video is smooth whatever
// the machine) and takes the stills. Serve docs/design/leather-book-2026-12-11/ on :8765 first.
// node capture.cjs <outdir> '<json: [[name, study, variant, query, w, h, dpr, fps | 0 (a still at t), t?, a?]]>'
// (a: the study's own position, 0…1, for studies that take one: the ribbon at rest is a = 1)
const { chromium } = require('playwright')
const { execFileSync } = require('child_process')
const fs = require('fs')
;(async () => {
  const out = process.argv[2], jobs = JSON.parse(process.argv[3])
  const b = await chromium.launch()
  for (const [name, study, v, qs, w, h, dpr, fps, at, a] of jobs) {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr })
    p.on('pageerror', (e) => console.log(name, 'ERR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log(name, m.text()))
    await p.goto(`http://localhost:8765/delight/index.html?clean=1&${qs}`)
    await p.waitForSelector('body[data-delight="1"]', { timeout: 20000 })
    const dur = await p.evaluate(([s, v]) => window.study.setup(s, v), [study, v])
    if (!fps) {
      await p.evaluate(([t, a]) => window.study.frame(t, a ?? undefined), [at ?? dur, a ?? null])
      await p.waitForTimeout(150); await p.screenshot({ path: `${out}/${name}.png` }); await p.close(); continue
    }
    const dir = `${out}/${name}-frames`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true })
    const n = Math.round(dur / 1000 * fps) + 1
    for (let i = 0; i < n; i++) {
      await p.evaluate((t) => window.study.frame(t), i * 1000 / fps)
      await p.screenshot({ path: `${dir}/${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92 })
    }
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', `${dir}/%04d.jpg`, '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', `${out}/${name}.mp4`])
    console.log(name, n, 'frames'); await p.close()
  }
  await b.close()
})()
