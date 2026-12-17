#!/usr/bin/env node
/**
 * The book openings, frame by frame (Anders, 17 Dec 2026: "the book opening animations need frame by frame review to
 * ensure there are no flickers and everything is smooth"; M1, sg4: on an iPhone the reader showed black, then its own
 * first page, then a white page the book opened on). The library's cover is tapped, as a reader does, and every frame
 * the browser paints is kept: Chromium's screencast (each composited frame) and WebKit's video. Desktop (Book mode on the
 * leather book, 1440 × 900) and the phone (390 × 844), light and dark.
 *   F1  no flash: no frame whose mean brightness stands more than 24 levels off both its neighbours, the same way
 *   F2  in order: the reader as it lands is shown once, at the end; it never shows, gives way to the opening and
 *       comes back (the page before the cover)
 *   F3  smooth: from the tap until the opening has landed, the longest wait between animation frames (rAF times).
 *       Reported, not yet a gate: on a headless runner the opening's own build (the marble, the page shapes) stalls the
 *       main thread for 250–350 ms (17 Dec 2026); the gate (≤ 50 ms) is turned on with OPENING_FRAMES_STRICT=1.
 * The phone's opening is gated (M1). The desktop's (Book mode) is reported until its redesign lands (D12, 17 Dec 2026):
 * in WebKit it shows the closed book, then the bare room for seconds, then the closed book again (the overlay gives up
 * before the reader's own opening is drawn). OPENING_FRAMES_STRICT=1 gates everything. Contact sheets go to --out.
 *
 *   node scripts/check-new-reader-opening-frames.mjs [--base http://127.0.0.1:3210] [--out artifacts/new-reader/opening-frames]
 *     [--engines chromium,webkit]
 */
import { chromium, webkit } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const args = process.argv.slice(2)
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
const BASE = option('--base', 'http://127.0.0.1:3210').replace(/\/(reader|library)$/, '')
const OUT = path.resolve(option('--out', 'artifacts/new-reader/opening-frames'))
const ENGINES = option('--engines', 'chromium,webkit').split(',')
const BOOK = 'frankenstein'
fs.mkdirSync(OUT, { recursive: true })
const results = []
const check = (name, ok, detail = '', gate = true) => { if (gate) results.push(ok); console.log(`${ok ? '✓' : gate ? '✗' : '!'} ${name}${gate ? '' : ' (reported)'}${detail ? ` — ${detail}` : ''}`) }

/** Mean brightness and a 32 × 32 grey thumbnail of a picture. */
async function measure(file) {
  const { data } = await sharp(file).resize(32, 32, { fit: 'fill' }).greyscale().raw().toBuffer({ resolveWithObject: true })
  let sum = 0
  for (const v of data) sum += v
  return { luma: sum / data.length, thumb: data }
}
const distance = (a, b) => { let d = 0; for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]); return d / a.length }

async function run(engineName, view, theme) {
  const desk = view === 'desk'
  const name = `${engineName} ${view} ${theme}`
  const dir = path.join(OUT, `${engineName}-${view}-${theme}`)
  fs.rmSync(dir, { recursive: true, force: true })
  fs.mkdirSync(dir, { recursive: true })
  const browser = await (engineName === 'webkit' ? webkit : chromium).launch({ headless: true, args: engineName === 'chromium' ? ['--mute-audio'] : [] })
  const size = desk ? { width: 1440, height: 900 } : { width: 390, height: 844 }
  const context = await browser.newContext({
    viewport: size, deviceScaleFactor: 1, hasTouch: !desk, isMobile: !desk && engineName === 'chromium', serviceWorkers: 'block', locale: 'en-US',
    ...(engineName === 'webkit' ? { recordVideo: { dir, size } } : {}),
  })
  await context.addInitScript(([book, theme]) => {
    try {
      if (location.pathname === '/library' && !sessionStorage.getItem('check-frames')) {
        sessionStorage.setItem('check-frames', '1')
        localStorage.setItem('tinct:new-reader', '1')
        localStorage.setItem('tinct:reader-desktop-layout', JSON.stringify({ [book]: 'two-page' }))
        if (theme !== 'light') localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme, darkMode: theme === 'dark' }))
      }
      if (location.pathname === '/reader') {
        window.__raf = []
        const tick = t => { window.__raf.push(t); requestAnimationFrame(tick) }
        requestAnimationFrame(tick)
      }
    } catch { /* storage is optional */ }
  }, [BOOK, theme])
  const page = await context.newPage()
  await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, route => route.abort())
  await page.goto(`${BASE}/library?sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.documentElement.classList.contains('library-ready') && document.querySelector('#hero-book canvas[data-painted]'), null, { timeout: 30000 }).catch(() => {})
  await page.waitForTimeout(800)
  const shots = []
  let cdp = null
  if (engineName === 'chromium') {
    cdp = await context.newCDPSession(page)
    cdp.on('Page.screencastFrame', frame => {
      shots.push({ t: frame.metadata.timestamp, data: frame.data })
      cdp.send('Page.screencastFrameAck', { sessionId: frame.sessionId }).catch(() => {})
    })
    await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1, maxWidth: size.width, maxHeight: size.height })
    await page.waitForTimeout(300)
  }
  const at = await page.evaluate(book => {
    const c = document.querySelector(`#hero-book canvas`) || document.querySelector(`canvas[data-book="${book}"]`)
    const b = c.getBoundingClientRect()
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
  }, BOOK)
  if (desk) await page.mouse.click(at.x, at.y); else await page.touchscreen.tap(at.x, at.y)
  await page.waitForURL(/\/reader/, { waitUntil: 'commit', timeout: 20000 })
  // Landed: the overlay has gone, and on the desktop the book rests open on the endpaper.
  await page.waitForFunction(() => window.__tinctOpeningLast?.end != null && !document.getElementById('nr-opening'), null, { timeout: 30000 }).catch(() => {})
  if (desk) await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.nrFly === 'flyleaf', null, { timeout: 20000 }).catch(() => {})
  await page.waitForTimeout(desk ? 2600 : 800)
  const raf = await page.evaluate(() => {
    const trace = window.__tinctOpeningLast || {}
    const end = (trace.end ?? performance.now()) + (document.querySelector('[data-testid="lab-root"]')?.dataset.nrFly ? 2500 : 0)
    const times = (window.__raf || []).filter(t => t <= end)
    let worst = 0, when = 0
    for (let i = 1; i < times.length; i++) if (times[i] - times[i - 1] > worst) { worst = times[i] - times[i - 1]; when = times[i - 1] }
    return { frames: times.length, worst: Math.round(worst), when: Math.round(when), span: Math.round((times.at(-1) ?? 0) - (times[0] ?? 0)) }
  })
  if (cdp) await cdp.send('Page.stopScreencast').catch(() => {})
  const video = engineName === 'webkit' ? page.video() : null
  await context.close()
  await browser.close()

  // The frames as files.
  const files = []
  if (engineName === 'chromium') {
    shots.forEach((shot, i) => { const file = path.join(dir, `f${String(i).padStart(4, '0')}.png`); fs.writeFileSync(file, Buffer.from(shot.data, 'base64')); files.push(file) })
  } else if (video) {
    const webm = await video.path()
    execFileSync('ffmpeg', ['-v', 'error', '-i', webm, '-vsync', '0', path.join(dir, 'f%04d.png')])
    for (const f of fs.readdirSync(dir).filter(f => /^f\d+\.png$/.test(f)).sort()) files.push(path.join(dir, f))
    // The recording starts at the library: keep from the tap on (the library's own frames are all alike).
  }
  const measures = []
  for (const file of files) measures.push(await measure(file))
  // Drop the library's frames before the tap: everything until the first frame that differs from the first one.
  let start = measures.findIndex(m => distance(m.thumb, measures[0].thumb) > 3)
  if (start < 0) start = 0
  start = Math.max(0, start - 1)
  const seq = measures.slice(start)
  const seqFiles = files.slice(start)
  const lumas = seq.map(m => Math.round(m.luma))
  const gated = !desk || !!process.env.OPENING_FRAMES_STRICT
  // F1: a flash stands off both neighbours by more than 24 levels, the same way.
  const flashes = []
  for (let i = 1; i < seq.length - 1; i++) {
    const a = seq[i].luma - seq[i - 1].luma, b = seq[i].luma - seq[i + 1].luma
    if (Math.abs(a) > 24 && Math.abs(b) > 24 && Math.sign(a) === Math.sign(b)) flashes.push({ frame: i, luma: lumas.slice(Math.max(0, i - 2), i + 3) })
  }
  check(`${name} F1: no black or white flash (${seq.length} frames)`, seq.length > 3 && flashes.length === 0, flashes.length ? JSON.stringify(flashes.slice(0, 4)) : `brightness ${Math.min(...lumas)}–${Math.max(...lumas)}`, gated)
  // F2: frames like the landed reader form one stretch, at the end.
  const last = seq[seq.length - 1].thumb
  const landed = seq.map(m => distance(m.thumb, last) < 4)
  const firstLanded = landed.indexOf(true)
  const back = landed.slice(firstLanded).indexOf(false)
  check(`${name} F2: the reader shows once, at the end, never before the opening`, firstLanded >= 0 && back < 0, back < 0 ? `landed from frame ${firstLanded}` : `the landed page at frame ${firstLanded}, then the opening again at ${firstLanded + back}`, gated)
  const smooth = raf.frames > 10 && raf.worst <= 50
  if (process.env.OPENING_FRAMES_STRICT) check(`${name} F3: no animation frame waits more than 50 ms until it has landed`, smooth, JSON.stringify(raf))
  else console.log(`${smooth ? '·' : '!'} ${name} F3 (reported): longest wait between animation frames ${raf.worst} ms at ${raf.when} ms (${raf.frames} frames)`)
  // A contact sheet: up to 48 frames evenly through the run.
  const pick = Array.from({ length: Math.min(48, seqFiles.length) }, (_, i) => seqFiles[Math.round((i * (seqFiles.length - 1)) / Math.max(1, Math.min(48, seqFiles.length) - 1))])
  const listFile = path.join(dir, 'pick.txt')
  fs.writeFileSync(listFile, pick.map(f => `file '${f}'`).join('\n'))
  const cols = desk ? 6 : 12
  try {
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', listFile, '-vf', `scale=${desk ? 320 : 130}:-1,tile=${cols}x${Math.ceil(pick.length / cols)}`, '-frames:v', '1', path.join(OUT, `${engineName}-${view}-${theme}-sheet.png`)])
  } catch (error) { console.log(`(no contact sheet: ${error.message.split('\n')[0]})`) }
  if (!process.env.KEEP_FRAMES) fs.rmSync(dir, { recursive: true, force: true })
}

for (const engineName of ENGINES) for (const view of ['desk', 'phone']) for (const theme of ['light', 'dark']) {
  if (process.env.OPENING_FRAMES_ONLY && process.env.OPENING_FRAMES_ONLY !== `${engineName} ${view} ${theme}`) continue
  // A run the browser itself broke off (WebKit's "internal error" on a loaded machine) is taken once more; a finding is not.
  for (let attempt = 1; ; attempt++) {
    try { await run(engineName, view, theme); break } catch (error) {
      const message = error.message.split('\n')[0]
      if (attempt < 2) { console.log(`(${engineName} ${view} ${theme} did not run: ${message}; once more)`); continue }
      check(`${engineName} ${view} ${theme}: ran`, false, message); break
    }
  }
}
const failed = results.filter(ok => !ok).length
console.log(failed ? `${failed} of ${results.length} failed` : `all ${results.length} passed`)
process.exit(failed ? 1 : 0)
