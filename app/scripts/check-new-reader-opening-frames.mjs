#!/usr/bin/env node
/**
 * The book openings, frame by frame (Anders, 17 Dec 2026: "the book opening animations need frame by frame review to
 * ensure there are no flickers and everything is smooth"; M1, sg4: on an iPhone the reader showed black, then its own
 * first page, then a white page the book opened on). The library's cover is tapped, as a reader does, and every frame
 * the browser paints is kept: Chromium's screencast (each composited frame) and WebKit's video. Desktop (Book mode on the
 * leather book, 1440 × 900) and the phone (390 × 844), light and dark.
 *   F1  no flash: no frame, and no run of up to 5 frames, whose mean brightness stands more than 24 levels off both the
 *       frame before it and the frame after it, the same way (a slow machine holds a flash for more than one frame)
 *   F2  in order: the reader as it lands is shown once, at the end; it never shows, gives way to the opening and
 *       comes back (the page before the cover)
 *   F3  smooth: from the tap until the opening has landed, the longest wait between animation frames (rAF times).
 *       Reported, not yet a gate: on a headless runner the opening's own build (the marble, the page shapes) stalls the
 *       main thread for 250–350 ms (17 Dec 2026); the gate (≤ 50 ms) is turned on with OPENING_FRAMES_STRICT=1.
 *   F5  desktop WebKit: the jacket stays present and travels through intermediate positions before the board opens.
 * WebKit's phone opening is also run with the shelf's picture held back 1.5 s (`slow picture`), as a slow machine
 * decodes it late (F4: its place then shows the picture's own mean colour): the reader's light paper showed in its place, one white frame between the dark shelf and the opening
 * (CI, 17 Dec 2026); the picture's own mean colour stands there now (phoneOpening.ts).
 * The phone's opening is gated (M1). The desktop's (Book mode) is reported until its redesign lands (D12, 17 Dec 2026):
 * in WebKit it shows the closed book, then the bare room for seconds, then the closed book again (the overlay gives up
 * before the reader's own opening is drawn). OPENING_FRAMES_STRICT=1 gates everything. Contact sheets go to --out.
 *
 *   node scripts/check-new-reader-opening-frames.mjs [--base http://127.0.0.1:3210] [--out artifacts/new-reader/opening-frames]
 *     [--engines chromium,webkit]
 */
// The opening that changes page (the one Scroll, a phone and ?openingFrame=0 have). The reader over the library: check-new-reader-frame.mjs.
import { chromium, webkit } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
// Anders, 29 Dec 2026 (DECISIONS.md): F5, the book's flight from the shelf, only reports; F2 with the slow picture stops
// only when a second run of it shows the page before the opening again.
import { reportOnly } from './lib/reportOnly.cjs'

const args = process.argv.slice(2)
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
const BASE = option('--base', 'http://127.0.0.1:3210').replace(/\/(reader|library)$/, '')
const OUT = path.resolve(option('--out', 'artifacts/new-reader/opening-frames'))
const ENGINES = option('--engines', 'chromium,webkit').split(',')
const BOOK = 'frankenstein'
fs.mkdirSync(OUT, { recursive: true })
const results = []
const check = (name, ok, detail = '', gate = true) => { if (gate) results.push(ok); console.log(`${ok ? '✓' : gate ? '✗' : '!'} ${name}${gate ? '' : ' (reported)'}${detail ? ` — ${detail}` : ''}`) }
/** F5 only reports: a failure is shown on the run and in its summary, and the run goes on. */
const reportF5 = (name, ok, detail = '') => { check(name, ok, detail, false); if (!ok) reportOnly(`Opening frames: ${name}`, detail) }
/** F2 with the slow picture, on a first run: a failure asks for the run again instead of failing it. */
let f2Again = false

/** Mean brightness and a 32 × 32 grey thumbnail of a picture. */
async function measure(file) {
  const { data } = await sharp(file).resize(32, 32, { fit: 'fill' }).greyscale().raw().toBuffer({ resolveWithObject: true })
  let sum = 0
  for (const v of data) sum += v
  return { luma: sum / data.length, thumb: data }
}
const distance = (a, b) => { let d = 0; for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]); return d / a.length }

// The moving jacket reaches the centre while uncovering the shelf. Reject
// a duplicated jacket, a second oversized board, a room replacing the book,
// and a cut between a few widely separated poses. The fixture is 25 fps.
function continuousFlight(path, transit) {
  return path.every(p => p.outside < 20) && transit.length >= 5 &&
    new Set(transit.map(p => p.centre)).size >= 4 &&
    // The book grows as it crosses (25 Dec 2026): it has left the shelf's strip by half way, not at the first step.
    transit.every((p, i) => p.shelf < (p.centre >= 32 ? 12 : 22) &&
      Math.abs(p.centre - (i ? transit[i - 1].centre : 0)) <= (i ? 20 : 28)) // it leaves at speed: one frame of 25 fps is 60 px
}

async function run(engineName, view, theme, slowPicture = false, stalled = false, secondTry = false) {
  const desk = view === 'desk' || view === 'flight'
  const name = `${engineName} ${view} ${theme}${slowPicture ? ' slow picture' : ''}${stalled ? ' stalled launch' : ''}`
  const slug = `${engineName}-${view}-${theme}${slowPicture ? '-slow-picture' : ''}${stalled ? '-stalled-launch' : ''}`
  const dir = path.join(OUT, slug)
  fs.rmSync(dir, { recursive: true, force: true })
  fs.mkdirSync(dir, { recursive: true })
  const browser = await (engineName === 'webkit' ? webkit : chromium).launch({ headless: true, args: engineName === 'chromium' ? ['--mute-audio'] : [] })
  const size = desk ? { width: 1440, height: 900 } : { width: 390, height: 844 }
  const context = await browser.newContext({
    viewport: size, deviceScaleFactor: 1, hasTouch: !desk, isMobile: !desk && engineName === 'chromium', serviceWorkers: 'block', locale: 'en-US',
    ...(engineName === 'webkit' ? { recordVideo: { dir, size } } : {}),
  })
  await context.addInitScript(([book, theme, slowPicture]) => {
    try {
      if (location.pathname === '/library' && !sessionStorage.getItem('check-frames')) {
        sessionStorage.setItem('check-frames', '1')
        localStorage.setItem('tinct:new-reader', '1')
        localStorage.setItem('tinct:reader-desktop-layout', JSON.stringify({ [book]: 'two-page' }))
        if (theme !== 'light') localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme, darkMode: theme === 'dark' }))
      }
      if (location.pathname === '/reader') {
        if (slowPicture) {
          // The shelf's picture (a JPEG data URL) reaches its <img> 1.5 s late.
          const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')
          Object.defineProperty(HTMLImageElement.prototype, 'src', { ...src, set(value) {
            if (String(value).startsWith('data:image/jpeg')) { window.__heldPictures = (window.__heldPictures || 0) + 1; setTimeout(() => src.set.call(this, value), 1500) } else src.set.call(this, value)
          } })
        }
        window.__raf = []
        const tick = t => { window.__raf.push(t); requestAnimationFrame(tick) }
        requestAnimationFrame(tick)
      }
    } catch { /* storage is optional */ }
  }, [BOOK, theme, slowPicture])
  // Read the first background before the reader's own pagereveal handler
  // installs the shelf. WebKit can paint this state between documents.
  const darkHandoff = engineName === 'webkit' && !desk && theme === 'dark'
  if (darkHandoff) await context.addInitScript(() => {
    if (location.pathname !== '/reader') return
    window.addEventListener('pagereveal', () => {
      const { tone, picture, card } = JSON.parse(sessionStorage.getItem('tinct:phone-shelf') || '{}')
      const root = document.documentElement
      const images = [...root.querySelectorAll(':scope > [aria-hidden=true] > img')].map(img => img.src)
      window.__handoff = { tone, complete: images.includes(picture) && images.includes(card), root: getComputedStyle(root).backgroundColor, body: document.body && getComputedStyle(document.body).backgroundColor }
    }, { once: true })
  })
  // Stall the first visible frame, after texture upload becomes possible.
  // An invisible, paused board mounted earlier is not the launch.
  if (stalled) await context.addInitScript(() => {
    if (location.pathname !== '/reader') return
    const watch = new MutationObserver(() => {
      const book = document.querySelector('.flybook')
      if (!book || getComputedStyle(book).visibility !== 'visible') return
      watch.disconnect()
      requestAnimationFrame(() => {
        const start = performance.now()
        while (performance.now() - start < 1200) { /* deliberately block one render */ }
        window.__flightStall = performance.now() - start
      })
    })
    watch.observe(document, { childList: true, subtree: true, attributes: true })
  })
  // Compare WebKit's video with the layout it reports. A single measured
  // position is ambiguous when the recorder loses a composited layer.
  if (view === 'flight') await context.addInitScript(() => {
    if (location.pathname !== '/reader') return
    const frames = window.__flightGeometry = []
    const box = el => {
      if (!el) return null
      const { x, y, width, height } = el.getBoundingClientRect()
      return [x, y, width, height].map(Math.round)
    }
    const tick = t => {
      const book = document.querySelector('.flybook')
      const card = document.querySelector('[data-nr-opening-card]')
      const track = book?.getAnimations()[0]
      if (book || card || frames.length) frames.push({
        t: Math.round(t), book: box(book), card: box(card),
        time: track?.currentTime, rate: track?.playbackRate,
        visibility: book ? getComputedStyle(book).visibility : null,
        transition: !!document.activeViewTransition,
      })
      if (frames.length < 500 && !window.__tinctOpeningLast?.end) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  const page = await context.newPage()
  await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, route => route.abort())
  const opening = view === 'flight' ? `&opening=2&book=${BOOK}` : ''
  await page.goto(`${BASE}/library?sharedReader=1&newReader=1&openingFrame=0${opening}`, { waitUntil: 'domcontentloaded' })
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
  // F4 (slow picture): while the shelf's picture is not there yet, its place is the picture's own mean colour.
  let waiting = null
  if (slowPicture) {
    waiting = await page.waitForFunction(() => {
      const shelf = document.querySelector('#nr-opening [data-nr-shelf]')
      if (!shelf) return null
      let picture = null
      try { picture = JSON.parse(sessionStorage.getItem('tinct:phone-shelf')).picture } catch { /* none kept */ }
      return { kind: shelf.dataset.nrShelf, decoded: shelf.naturalWidth > 0, ground: getComputedStyle(shelf).backgroundColor, picture }
    }, null, { timeout: 20000 }).then(handle => handle.jsonValue()).catch(() => null)
  }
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
    return { frames: times.length, worst: Math.round(worst), when: Math.round(when), span: Math.round((times.at(-1) ?? 0) - (times[0] ?? 0)), held: window.__heldPictures || 0, mode: trace.mode ?? null }
  })
  if (darkHandoff) {
    const handoff = await page.evaluate(() => window.__handoff)
    check(`${name} F4: the document beneath the incoming shelf already matches its tone`,
      !!handoff?.tone && handoff.complete && [handoff.root, handoff.body || handoff.root].every(colour => colour?.replaceAll(' ', '') === handoff.tone), JSON.stringify(handoff))
  }
  if (cdp) await cdp.send('Page.stopScreencast').catch(() => {})
  if (stalled) reportF5(`${name} F5: the first visible frame was held`, await page.evaluate(() => window.__flightStall >= 1200))
  if (view === 'flight') {
    const poses = await page.evaluate(() => window.__flightGeometry || [])
    fs.writeFileSync(path.join(OUT, `${slug}-geometry.json`), JSON.stringify(poses))
  }
  const video = engineName === 'webkit' ? page.video() : null
  await context.close()
  await browser.close()
  // The slow picture's case needs the book's own motion: an opening that gave up for the machine's slowness (no first
  // frame within 1.5 s of the tap, by design) has no shelf to look at, and is taken again.
  if (slowPicture && !waiting) throw new Error(`the opening gave up its motion (mode ${raf.mode}): no shelf to check`)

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
  if (view === 'flight') {
    // F5. The window and table barely change when WebKit drops the book between documents.
    // On the 1440 × 900 Frankenstein fixture, count its light jacket in the existing 32 × 32
    // thumbnails, from the first six steady frames to the jacket entering the centre of the desk.
    // The empty room alone lights 8 of these pixels, a resting jacket 42, a lifted one 53.
    const deskInk = measures.map(({ thumb }) => {
      let jacket = 0, centre = 0, shelf = 0
      for (let y = 9; y < 26; y++) for (let x = 15; x < 28; x++) {
        if (thumb[32 * y + x] <= 120) continue
        jacket++
        if (x < 20) centre++
        if (x >= 24 && x < 27) shelf++
      }
      // Outside the trajectory, the library in this fixture is dark.
      let outside = 0
      for (let y = 2; y < 19; y++) for (let x = 0; x < 32; x++) {
        if ((x < 8 || x >= 28) && thumb[32 * y + x] > 120) outside++
      }
      return { jacket, centre, shelf, outside }
    })
    const rest = deskInk.findIndex((_, i) => i + 6 <= deskInk.length &&
      deskInk.slice(i, i + 6).every(p => p.jacket >= 30 && p.centre < 8))
    const lift = deskInk.findIndex((p, i) => i > rest && p.centre >= 8)
    const missing = deskInk.findIndex((p, i) => i >= rest && i < lift && p.jacket < 25)
    reportF5(`${name} F5: the book stays on the desk until it moves`, rest >= 0 && lift > rest && missing < 0,
      `rest ${rest}, moving ${lift}, missing ${missing}`)
    // A held jacket followed by a cut to the full board also passes the
    // presence check. In the 25 fps recording the centre strip rises from
    // 0 through e.g. 12, 27, 44 to 55–59. Its old shelf strip falls from
    // 23–25 to 4–5. Stop at the first full board so later white pages
    // cannot supply missing motion. Repeated frames are not progress.
    const arrival = deskInk.findIndex((p, i) => i >= lift && p.centre >= 50)
    const transit = deskInk.slice(lift, arrival + 1)
    const crossing = transit.slice(0, -1).some(p => p.centre >= transit[0].centre + 6)
    // A runner whose own page stood still for longer than the flight draws no flight: headless WebKit on Linux has no
    // compositor thread (1.7 s without a frame in CI). There the travel is reported; a machine that draws must show it.
    const drew = raf.worst < 500
    ;(drew ? reportF5 : check)(`${name} F5: the jacket travels into the centre and leaves the shelf`,
      lift > rest && arrival > lift && crossing && transit.every(p => p.jacket >= 25) && deskInk[arrival].shelf < 10,
      `moving ${lift}, arrival ${arrival}, centre/shelf ${transit.map(p => p.centre + '/' + p.shelf).join(' ')}`, false)
    const pathFrames = deskInk.slice(rest, arrival + 1)
    const continuous = continuousFlight(pathFrames, transit)
    ;(drew ? reportF5 : check)(`${name} F5: one jacket crosses the desk in continuous steps`, continuous,
      `outside ${Math.max(...pathFrames.map(p => p.outside))}, ${transit.length} transit frames`, false)
    // A contact sheet samples only 48 poses. Keep the actual evidence for
    // short gaps, which can disappear completely between those samples.
    if (video && (missing >= 0 || !continuous || !crossing || rest < 0 || lift <= rest || deskInk[arrival]?.shelf >= 10)) {
      fs.copyFileSync(await video.path(), path.join(OUT, `${slug}.webm`))
      fs.writeFileSync(path.join(OUT, `${slug}.json`), JSON.stringify(deskInk))
    }
  }
  // Drop the library's frames before the tap. Chromium's screencast starts on the library at rest: everything until the
  // first frame that differs from the first one. WebKit's video starts with the page, while the library is still being
  // drawn (dark, then its picture: on a loaded machine that read as a flash, 17 Dec 2026), so there the library at rest
  // is found first: the first 15 frames (0.6 s; the tap waits 0.8 s on it) that are all alike; the run ends at the tap.
  let from = 0
  if (engineName === 'webkit') {
    for (let a = 0; a + 15 <= measures.length; a++) {
      if (measures.slice(a, a + 15).every(m => distance(m.thumb, measures[a].thumb) <= 3)) { from = a; break }
    }
  }
  let start = measures.findIndex((m, i) => i > from && distance(m.thumb, measures[from].thumb) > 3)
  if (start < 0) start = 0
  start = Math.max(0, start - 1)
  const seq = measures.slice(start)
  const seqFiles = files.slice(start)
  const lumas = seq.map(m => Math.round(m.luma))
  const gated = !desk || !!process.env.OPENING_FRAMES_STRICT
  // F1: a flash stands off the frame before it and the frame after it by more than 24 levels, the same way; it may be
  // held for up to 5 frames (every frame of the run stands off both).
  const flashes = []
  for (let i = 1; i < seq.length - 1; i++) {
    for (let n = 1; n <= 5 && i + n < seq.length; n++) {
      const before = seq[i - 1].luma, after = seq[i + n].luma
      const run = seq.slice(i, i + n).map(m => m.luma)
      const sign = Math.sign(run[0] - before)
      if (run.every(l => Math.abs(l - before) > 24 && Math.abs(l - after) > 24 && Math.sign(l - before) === sign && Math.sign(l - after) === sign)) {
        flashes.push({ frame: i, frames: n, luma: lumas.slice(Math.max(0, i - 2), i + n + 2) }); i += n - 1; break
      }
    }
  }
  if (slowPicture) {
    const rgb = (waiting?.ground.match(/[\d.]+/g) || []).map(Number)
    const ground = rgb.length >= 3 ? 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2] : NaN
    const own = waiting?.picture ? (await sharp(Buffer.from(waiting.picture.split(',')[1], 'base64')).greyscale().stats()).channels[0].mean : NaN
    check(`${name} F4: until the shelf's picture is decoded its place is the picture's own mean colour, not the paper`,
      raf.held > 0 && waiting?.kind === 'picture' && waiting.decoded === false && Math.abs(ground - own) <= 12,
      JSON.stringify({ held: raf.held, kind: waiting?.kind, decoded: waiting?.decoded, ground: waiting?.ground, groundLuma: Math.round(ground), pictureLuma: Math.round(own) }))
  }
  check(`${name} F1: no black or white flash (${seq.length} frames)`, seq.length > 3 && flashes.length === 0, flashes.length ? JSON.stringify(flashes.slice(0, 4)) : `brightness ${Math.min(...lumas)}–${Math.max(...lumas)}`, gated)
  // F2: frames like the landed reader form one stretch, at the end.
  const last = seq[seq.length - 1].thumb
  const landed = seq.map(m => distance(m.thumb, last) < 4)
  const firstLanded = landed.indexOf(true)
  const back = landed.slice(firstLanded).indexOf(false)
  const inOrder = firstLanded >= 0 && back < 0, order = back < 0 ? `landed from frame ${firstLanded}` : `the landed page at frame ${firstLanded}, then the opening again at ${firstLanded + back}`
  if (slowPicture && gated && !inOrder && !secondTry) { f2Again = true; console.log(`! ${name} F2: the reader shows once, at the end, never before the opening — ${order}; it fails only if a second run shows it again`) }
  else check(`${name} F2: the reader shows once, at the end, never before the opening${secondTry ? ' (second run)' : ''}`, inOrder, order, gated)
  const smooth = raf.frames > 10 && raf.worst <= 50
  if (process.env.OPENING_FRAMES_STRICT && !stalled) check(`${name} F3: no animation frame waits more than 50 ms until it has landed`, smooth, JSON.stringify(raf))
  else console.log(`${smooth ? '·' : '!'} ${name} F3 (reported): longest wait between animation frames ${raf.worst} ms at ${raf.when} ms (${raf.frames} frames)`)
  // A contact sheet: up to 48 frames evenly through the run.
  const pick = Array.from({ length: Math.min(48, seqFiles.length) }, (_, i) => seqFiles[Math.round((i * (seqFiles.length - 1)) / Math.max(1, Math.min(48, seqFiles.length) - 1))])
  const listFile = path.join(dir, 'pick.txt')
  fs.writeFileSync(listFile, pick.map(f => `file '${f}'`).join('\n'))
  const cols = desk ? 6 : 12
  try {
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', listFile, '-vf', `scale=${desk ? 320 : 130}:-1,tile=${cols}x${Math.ceil(pick.length / cols)}`, '-frames:v', '1', path.join(OUT, `${slug}-sheet.png`)])
  } catch (error) { console.log(`(no contact sheet: ${error.message.split('\n')[0]})`) }
  if (!process.env.KEEP_FRAMES) fs.rmSync(dir, { recursive: true, force: true })
}

const runs = []
for (const engineName of ENGINES) for (const view of ['desk', 'phone']) for (const theme of ['light', 'dark']) runs.push([engineName, view, theme, false])
if (ENGINES.includes('webkit')) runs.push(['webkit', 'phone', 'light', true], ['webkit', 'flight', 'light', false], ['webkit', 'flight', 'light', false, true])
for (const [engineName, view, theme, slowPicture, stalled] of runs) {
  // A run the browser itself broke off (WebKit's "internal error" on a loaded machine) or an opening that gave its motion up, is taken again, twice at most; a finding is not.
  for (let attempt = 1, secondTry = false; ; attempt++) {
    try {
      f2Again = false
      await run(engineName, view, theme, slowPicture, stalled, secondTry)
      if (f2Again) { secondTry = true; attempt = 0; console.log(`(${engineName} ${view} ${theme} slow picture: F2 again, a second run)`); continue }
      break
    } catch (error) {
      const message = error.message.split('\n')[0]
      if (attempt < 3) { console.log(`(${engineName} ${view} ${theme}${slowPicture ? ' slow picture' : ''}${stalled ? ' stalled launch' : ''} did not run: ${message}; again)`); continue }
      check(`${engineName} ${view} ${theme}${slowPicture ? ' slow picture' : ''}${stalled ? ' stalled launch' : ''}: ran`, false, message); break
    }
  }
}
const failed = results.filter(ok => !ok).length
console.log(failed ? `${failed} of ${results.length} failed` : `all ${results.length} passed`)
process.exit(failed ? 1 : 0)
