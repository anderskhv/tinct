#!/usr/bin/env node
/**
 * The wait for the voice shows on the phone (Anders, 18 Dec 2026, iPhone: "You can't see the load icon for audio
 * loading when you wait just looks empty"). The ribbon's loading disc drew its ring in the paper's colour on the phone's
 * paper ribbon: an empty circle. On a built app at 390 × 844 with touch, the narration answered here only after
 * several seconds, in Light and Dark:
 *
 *   1. While the narration's voices are still being asked for, the bar's ▶ says it waits: a ring turns round the glyph
 *      (aria-busy), drawn in ink, clear of the t beside it.
 *   2. From the tap on ▶ until the narration answers (here 4 s): the ribbon is up within 300 ms, its disc holds the
 *      turning ring in the ribbon's ink (contrast ≥ 3:1 against the ribbon, and ink in the disc's pixels), "Cancel"
 *      stands beside it, and it is still so 2 s later. The bar's control is ■ meanwhile.
 *   3. When the narration answers, the ring goes.
 * Chromium, and WebKit where it is installed. Every /api/ is answered here; nothing leaves the machine, no sound plays.
 *
 *   node scripts/check-new-reader-audio-wait.mjs [--out artifacts/new-reader/audio-wait] [--engines chromium,webkit]
 */
import { chromium, webkit } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { serveDist } from './lib/newReaderDist.mjs'
// Report only (Anders, 29 Dec 2026; DECISIONS.md): see the softCheck below; every other check still fails.
import { softCheck } from './lib/reportOnly.cjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
const OUT = path.resolve(option('--out', 'artifacts/new-reader/audio-wait'))
const ENGINES = option('--engines', 'chromium,webkit').split(',').filter(Boolean)
fs.mkdirSync(OUT, { recursive: true })
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(dist)
const results = []
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` ${detail}` : ''}`) }

const BOOK = 'poetics'
/** How long the voices' answer and the narration's answer take here. */
const VOICES_MS = 2500
const NARRATION_MS = 8000
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

/** WCAG contrast of two `rgb()` colours. */
const luminance = rgb => { const [r, g, b] = rgb.map(v => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05) }
const rgbOf = text => (/rgba?\(([^)]+)\)/.exec(text || '')?.[1] ?? '').split(',').slice(0, 3).map(part => Number(part.trim()))

/** In a picture of the page, how many pixels of `box` differ clearly from the colour `ground`. */
async function inkIn(page, shot, box, ground) {
  return page.evaluate(async ([data, box, ground]) => {
    const image = new Image()
    await new Promise((ok, no) => { image.onload = ok; image.onerror = no; image.src = `data:image/png;base64,${data}` })
    const scale = image.width / window.innerWidth
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(box.width * scale); canvas.height = Math.round(box.height * scale)
    const context = canvas.getContext('2d')
    context.drawImage(image, -Math.round(box.x * scale), -Math.round(box.y * scale))
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
    let ink = 0
    for (let i = 0; i < pixels.length; i += 4) if (Math.abs(pixels[i] - ground[0]) + Math.abs(pixels[i + 1] - ground[1]) + Math.abs(pixels[i + 2] - ground[2]) > 180) ink++
    return { ink, of: pixels.length / 4 }
  }, [shot.toString('base64'), box, ground])
}

for (const engine of ENGINES) {
  let browser
  try {
    browser = await markInternal(engine === 'webkit' ? await webkit.launch({ headless: true }) : await chromium.launch({ headless: true, executablePath: process.env.PW_CHROMIUM || undefined, args: ['--mute-audio'] }))
  } catch (error) {
    // A machine without this engine: said, not passed over in silence (CI installs both).
    console.log(`note ${engine} is not installed here: ${String(error).split('\n')[0].slice(0, 160)}`)
    if (process.env.CI) check(`${engine}: the browser starts`, false)
    continue
  }
  try {
    for (const theme of ['light', 'dark']) {
      const tag = `${engine} ${theme}`
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' })
      await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.fulfill({ status: 404, body: '' }))
      // Every /api/ is answered here. The voices and the narration answer late; the narration then has nothing to play.
      let narrationAsked = 0
      await context.route('**/api/**', async route => {
        const pathname = new URL(route.request().url()).pathname
        if (pathname === '/api/narration/voices') {
          await wait(VOICES_MS)
          return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ enabled: true, provider: 'grok', model: 'mock', voices: [{ key: 'f', label: 'Ara', persona: 'female' }, { key: 'm', label: 'Helios', persona: 'male' }] }) }).catch(() => {})
        }
        if (pathname === '/api/narration/ensure') {
          // The words said before a chapter (kind 'chapter-announcement') are their own request; the chapter's text counts.
          if (JSON.parse(route.request().postData() || '{}').kind !== 'chapter-announcement') narrationAsked++
          await wait(NARRATION_MS)
          return route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }).catch(() => {})
        }
        return route.fulfill({ status: pathname === '/api/edition-patches' ? 200 : 404, contentType: 'application/json', body: pathname === '/api/edition-patches' ? '[]' : '{}' }).catch(() => {})
      })
      await context.addInitScript(([book, theme]) => {
        try {
          HTMLMediaElement.prototype.play = async function () { this.muted = true }
          if (sessionStorage.getItem('check-audio-wait')) return
          sessionStorage.setItem('check-audio-wait', '1')
          const now = Date.now() - 60000
          localStorage.setItem('tinct:wipe-v1-done', '1')
          localStorage.setItem('tinct:selection-actions-used', '1')
          localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme, compareOpen: false, primaryEdition: 'original-en', voicePersona: 'female', voicePersonaChosen: true, audioSpeed: 1 }))
          localStorage.setItem('tinct-lab-position', JSON.stringify({ books: { [book]: { bookId: book, headerBook: book, sequentialChapter: 2, chapterNumber: 2, paragraphIndex: 0, wordIndex: 0, primaryEditionKey: 'original-en', readerMode: 'read', updatedAt: now, deviceId: 'qa', rev: 1 } }, finished: {}, hidden: {}, lastSettledBookId: book, lastSettledAt: now, updatedAt: now }))
        } catch { /* storage is optional */ }
      }, [BOOK, theme])
      const page = await context.newPage()
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      try {
        await page.goto(`${origin}/reader?book=${BOOK}&sharedReader=1&newReader=1&layout=phone`, { waitUntil: 'domcontentloaded' })
        await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true', null, { timeout: 60000 })
        const play = page.locator('[data-testid="nr-header-play"]')
        await play.waitFor({ state: 'visible', timeout: 15000 })

        // 1. The voices are still being asked for.
        const waiting = await play.evaluate(node => {
          const ring = getComputedStyle(node, '::before'), own = node.getBoundingClientRect(), t = document.querySelector('[data-testid="nr-header-t"] .nr-header-t-mark')?.getBoundingClientRect()
          const size = parseFloat(ring.width) || 0, cx = own.left + own.width / 2
          let ground = 'rgba(0, 0, 0, 0)'
          for (let at = node; at && (ground === 'rgba(0, 0, 0, 0)' || ground === 'transparent'); at = at.parentElement) ground = getComputedStyle(at).backgroundColor
          return { busy: node.getAttribute('aria-busy'), label: node.getAttribute('aria-label'), content: ring.content, border: ring.borderTopStyle, borderWidth: parseFloat(ring.borderTopWidth) || 0,
            colour: ring.borderTopColor, ground, animation: ring.animationName, size, ringRight: cx + size / 2, tLeft: t ? t.left : null, glyph: getComputedStyle(node.querySelector('svg')).opacity }
        })
        await page.screenshot({ path: path.join(OUT, `${engine}-${theme}-1-voices-asked.png`) })
        check(`${tag}: while the voices are asked for, ▶ says it waits`, waiting.busy === 'true' && waiting.content !== 'none' && waiting.border === 'solid' && waiting.borderWidth >= 1 && waiting.animation === 'nr-ribbon-spin' && waiting.size >= 20, JSON.stringify(waiting))
        check(`${tag}: its ring is drawn in ink (contrast ≥ 3:1 on the bar)`, contrast(rgbOf(waiting.colour), rgbOf(waiting.ground)) >= 3, `${waiting.colour} on ${waiting.ground}`)
        check(`${tag}: the ring keeps clear of the t`, waiting.tLeft !== null && waiting.ringRight <= waiting.tLeft, `${waiting.ringRight} ≤ ${waiting.tLeft}`)

        await page.waitForFunction(() => !document.querySelector('[data-testid="nr-header-play"]')?.hasAttribute('aria-busy'), null, { timeout: VOICES_MS + 15000 })
        const rested = await play.evaluate(node => getComputedStyle(node, '::before').borderTopStyle)
        check(`${tag}: the ring goes when the voices have answered`, rested !== 'solid', rested)

        // 2. The tap, and the wait for the narration.
        // Timed by the page's own clock, from the finger's touch to the ribbon in the page: the test tool looks in steps, up
        // to half a second apart, and read 40 ms as 299, 493 and 532 (25 Dec 2026).
        await page.evaluate(() => {
          window.__up = null
          let touched = null
          addEventListener('touchstart', () => { touched ??= performance.now() }, true)
          const seen = new MutationObserver(() => {
            if (touched === null || !document.querySelector('[data-testid="nr-ribbon"]')) return
            seen.disconnect(); requestAnimationFrame(() => { window.__up = Math.round(performance.now() - touched) })
          })
          seen.observe(document.documentElement, { subtree: true, childList: true })
        })
        await play.tap()
        const ribbon = page.locator('[data-testid="nr-ribbon"]')
        await ribbon.waitFor({ state: 'visible', timeout: 2000 }).catch(() => {})
        const up = await page.waitForFunction(() => window.__up, null, { timeout: 2000 }).then(handle => handle.jsonValue(), () => null)
        const look = () => page.evaluate(() => {
          const ribbon = document.querySelector('[data-testid="nr-ribbon"]'), disc = ribbon?.querySelector('[data-testid="nr-ribbon-play"]'), spin = disc?.querySelector('.nr-ribbon-spin svg')
          const cancel = ribbon?.querySelector('[data-testid="nr-ribbon-cancel"]'), box = disc?.getBoundingClientRect(), arc = spin?.getBoundingClientRect()
          return {
            ribbon: !!ribbon, loading: !!disc?.classList.contains('is-loading'), busy: disc?.getAttribute('aria-busy') ?? null,
            spin: !!spin, arc: arc ? { w: arc.width, h: arc.height } : null, colour: spin ? getComputedStyle(spin).color : null, animation: spin ? getComputedStyle(spin).animationName : null,
            ground: ribbon ? getComputedStyle(ribbon).backgroundColor : null, box: box ? { x: box.x, y: box.y, width: box.width, height: box.height } : null,
            cancel: cancel ? cancel.textContent.trim() : null, bar: document.querySelector('[data-testid="nr-header-play"]')?.dataset.state ?? null,
          }
        })
        const first = await look()
        const shot = await page.screenshot({ path: path.join(OUT, `${engine}-${theme}-2-narration-asked.png`) })
        check(`${tag}: the ribbon comes up after the tap (within 2 s)`, first.ribbon && up !== null, `${up} ms`)
        softCheck(up === null || up <= 300, `Audio wait ${tag}: the ribbon is up within 300 ms of the tap`, `${up} ms`)
        check(`${tag}: its disc holds the turning ring`, first.loading && first.busy === 'true' && first.spin && first.animation === 'nr-ribbon-spin' && !!first.arc && first.arc.w >= 12, JSON.stringify(first))
        const seen = first.colour && first.ground ? contrast(rgbOf(first.colour), rgbOf(first.ground)) : 0
        check(`${tag}: the ring is in the ribbon's ink (contrast ≥ 3:1 against the ribbon)`, seen >= 3, `${first.colour} on ${first.ground}: ${seen.toFixed(2)}`)
        if (first.box && first.ground) {
          const ink = await inkIn(page, shot, first.box, rgbOf(first.ground))
          // The ring alone: the arc's stroke is about 40 px² of the 34 px disc (CSS px); a disc with nothing in it has only its hairline.
          check(`${tag}: there is ink in the disc's pixels`, ink.ink / ink.of >= 0.02, JSON.stringify(ink))
        } else check(`${tag}: there is ink in the disc's pixels`, false, 'no disc')
        check(`${tag}: "Cancel" stands beside it and the bar shows ■`, first.cancel === 'Cancel' && first.bar === 'stop', JSON.stringify({ cancel: first.cancel, bar: first.bar }))
        await page.waitForTimeout(2000)
        const later = await look()
        await page.screenshot({ path: path.join(OUT, `${engine}-${theme}-3-two-seconds-on.png`) })
        check(`${tag}: two seconds on it still says it waits`, later.loading && later.spin && later.cancel === 'Cancel', JSON.stringify(later))
        check(`${tag}: the narration was asked for once`, narrationAsked === 1, String(narrationAsked))

        // 3. The answer.
        await page.waitForFunction(() => !document.querySelector('[data-testid="nr-ribbon-play"]')?.classList.contains('is-loading'), null, { timeout: NARRATION_MS + 15000 }).catch(() => {})
        const after = await look()
        await page.screenshot({ path: path.join(OUT, `${engine}-${theme}-4-answered.png`) })
        check(`${tag}: the ring goes when the narration has answered`, !after.loading && !after.spin, JSON.stringify(after))
        check(`${tag}: no page error`, errors.length === 0, JSON.stringify(errors))
      } catch (error) {
        check(`${tag}: the reader was reached`, false, String(error).slice(0, 300))
      } finally {
        await context.close()
      }
    }
  } finally {
    await browser.close()
  }
}
close()
const failed = results.filter(ok => !ok).length
console.log(`\n${results.length - failed}/${results.length} passed`)
process.exit(failed || !results.length ? 1 : 0)
