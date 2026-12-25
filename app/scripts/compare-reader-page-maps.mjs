#!/usr/bin/env node
/**
 * Whether two builds of the reader break a chapter into the same pages: the proof a change to how pages are measured
 * must bring (docs/reviews/reader-speed-2026-12-25.md). Exits 1 if any finished page map differs.
 *
 *   node scripts/compare-reader-page-maps.mjs --dist <old dist> --compare <new dist>
 *     [--engines webkit,chromium] [--size 390x844] [--places moby-dick:54:0,hamlet:3:4:modern-en]
 *
 * The phone's page maps are read from React's own state once the reader's layout trace (?layoutTrace=1) says the last
 * map is whole: a chapter opened from its start first carries a stand-in map, which must not be compared.
 * A place is book:chapter:paragraph[:edition]. WebKit is the one that matters: two changes that kept every page in
 * Chromium moved pages there (25 Dec 2026).
 * WebKit can break a few chapters in two ways from one opening to the next, in the same build (the-republic:2:0,
 * crime-and-punishment:3:0, bold-conjectures-volume-1:23:4): run a place that differs again, on both builds, before blaming the change.
 * Built dists on 127.0.0.1, headless and muted; every other host and every /api/ route is stubbed.
 */
import { chromium, webkit } from '@playwright/test'
import path from 'node:path'
import { markInternal } from './lib/internalTraffic.cjs'
import { shapedServer } from './lib/shapedServer.mjs'
import { handoffAt, readerContext } from './lib/newReaderDist.mjs'

const args = process.argv.slice(2)
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
const PLACES = option('--places', [
  'moby-dick:1:0', 'moby-dick:1:6', 'moby-dick:54:0', 'moby-dick:54:10', 'pride-and-prejudice:18:20', 'hamlet:3:4', 'king-lear:1:0',
  'bible:1:0:kjv-en', 'crime-and-punishment:3:0', 'the-republic:2:0', 'jane-eyre:5:0', 'sonnets:1:0', 'middlemarch:64:7',
  'on-liberty:4:17', 'bold-conjectures-volume-1:23:4', 'werther:76:0',
].join()).split(',')
const [width, height] = option('--size', '390x844').split('x').map(Number)
const builds = [option('--dist', 'dist'), option('--compare', '')]
if (!builds[1]) { console.error('Name the second build: --compare <dist>'); process.exit(2) }

async function maps(dist, engine) {
  const server = await shapedServer(path.resolve(dist), { rtt: 0, mbps: 0, api: url => url.pathname === '/api/edition-patches' ? { json: [] } : null })
  const browser = await markInternal(await (engine === 'webkit' ? webkit : chromium).launch({ headless: true, args: engine === 'chromium' ? ['--mute-audio', `--ignore-certificate-errors-spki-list=${server.spki}`] : [] }))
  const found = {}
  for (const place of PLACES) {
    const [book, chapter, paragraph, edition] = place.split(':')
    const context = await readerContext(browser, server.origin, { phone: true, viewport: { width, height }, ignoreHTTPSErrors: engine === 'webkit', init: { handoff: handoffAt(book, Number(chapter), Number(paragraph), 0, edition || 'original-en') } })
    const page = await context.newPage()
    try {
      await page.goto(`${server.origin}/reader?layout=phone&sharedReader=1&newReader=1&layoutTrace=1`, { waitUntil: 'commit' })
      // The first map can come before the hyphenation patterns do: a few seconds, then the last map must be whole.
      await page.waitForTimeout(3000)
      await page.waitForFunction(() => {
        const trace = JSON.parse(sessionStorage.getItem('tinct-layout-trace') || 'null')
        const events = Array.isArray(trace) ? trace : Object.values(trace || {}).find(Array.isArray) || []
        const last = events.filter(event => event.k === 'native-map').at(-1)
        return last && !last.partial
      }, null, { timeout: 60000, polling: 300 })
      await page.waitForTimeout(700)
      found[place] = await page.evaluate(() => {
        const root = document.querySelector('[data-testid="lab-root"]')
        let fiber = root[Object.keys(root).find(key => key.startsWith('__reactFiber'))]
        while (fiber.return) fiber = fiber.return
        const seen = new Set(), stack = [fiber]
        const look = value => { if (Array.isArray(value) && Array.isArray(value[0]?.segments)) seen.add(JSON.stringify(value)) }
        while (stack.length) {
          const at = stack.pop()
          if (at.sibling) stack.push(at.sibling)
          if (at.child) stack.push(at.child)
          Object.values(at.memoizedProps || {}).forEach(look)
          if (typeof at.type === 'function' || at.type?.type) for (let hook = at.memoizedState, n = 0; hook && n < 600; hook = hook.next, n++) { look(hook.memoizedState); look(hook.memoizedState?.current) }
        }
        return { at: `${root.dataset.bookId}:${root.dataset.chapter}`, maps: [...seen].sort() }
      })
    } catch (error) { found[place] = { error: String(error).slice(0, 160) } }
    await context.close()
  }
  await browser.close(); server.close()
  return found
}

// Failed until every place has been compared: a run cut short must not pass.
process.exitCode = 1
let bad = 0
for (const engine of option('--engines', 'webkit,chromium').split(',')) {
  const [old, now] = await Promise.all(builds.map(dist => maps(dist, engine)))
  let pages = 0, alike = 0
  for (const place of PLACES) {
    const a = old[place], b = now[place]
    if (a.error || b.error || !a.maps.length) { bad++; console.log(`FAIL ${engine} ${place}: not read (${a.error || b.error || 'no page map'})`); continue }
    if (JSON.stringify(a) !== JSON.stringify(b)) { bad++; console.log(`FAIL ${engine} ${place}: the pages differ (${a.maps.map(map => JSON.parse(map).length)} and ${b.maps.map(map => JSON.parse(map).length)})`); continue }
    alike++
    pages += Math.max(...a.maps.map(map => JSON.parse(map).length))
  }
  console.log(`${engine} ${width}x${height}: ${alike} of ${PLACES.length} places alike, ${pages} pages`)
}
process.exit(bad ? 1 : 0)
