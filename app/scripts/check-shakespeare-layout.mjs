// Shakespeare reader layout coverage. The public library is checked by check-library-public.mjs.
import { chromium, webkit, devices } from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { markInternal } from './lib/internalTraffic.cjs'
import readerMode from './lib/readerMode.cjs'
import nrUi from './lib/newReaderUi.cjs'

// Old or new reader (lib/readerMode.cjs): the same scenarios, each reader through its own settings.
const NEW_READER = readerMode.newReaderChecks()
const live = process.env.SHAKESPEARE_LIVE === '1'
const origin = (process.env.TINCT_ORIGIN || 'https://tinct.app').replace(/\/+$/, ''), output = 'artifacts/shakespeare-layout'
await fs.mkdir(output, { recursive: true })
const results = []
// Diagnostics only (a WebKit scenario once hung after reader-ready in CI):
// nothing below changes what passes or fails. Each helper bounds its wait and
// never throws.
function settle(promise, ms) {
  let timer
  const outcome = promise.then(value => ({ value }), error => ({ error: String(error?.message || error).split('\n')[0] }))
  return Promise.race([outcome, new Promise(resolve => { timer = setTimeout(() => resolve({ timedOut: true }), ms) })]).finally(() => clearTimeout(timer))
}
async function prepare(context) {
  await context.addInitScript(() => {
    HTMLMediaElement.prototype.play = async function () { this.muted = true }
    if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = async () => { throw Error('Disabled for silent acceptance') }
  })
  // Long tasks (Chromium), paginator user timing (LabNativePaginator) and, for
  // engines without longtask entries, main-thread stalls seen by a timer.
  await context.addInitScript(() => {
    const diag = window.__shakespeareDiag = { longTasks: 'unsupported', measures: [], stalls: [] }
    const keep = (list, item) => { list.push(item); if (list.length > 40) list.shift() }
    const observe = (type, onEntry) => { try { if (!PerformanceObserver.supportedEntryTypes?.includes(type)) return false; new PerformanceObserver(list => list.getEntries().forEach(onEntry)).observe({ type, buffered: true }); return true } catch { return false } }
    if (observe('longtask', entry => keep(diag.longTasks, { start: Math.round(entry.startTime), ms: Math.round(entry.duration) }))) diag.longTasks = []
    observe('measure', entry => { if (entry.name.startsWith('tinct:')) keep(diag.measures, { name: entry.name, start: Math.round(entry.startTime), ms: Math.round(entry.duration) }) })
    let last = performance.now()
    setInterval(() => { const now = performance.now(); if (now - last > 500) keep(diag.stalls, { start: Math.round(last), ms: Math.round(now - last) }); last = now }, 250)
  })
  // Live, the site's own pages and assets load untouched: passing every request
  // through route.continue() once left a script pending past the 30 s goto
  // timeout with the page idle (21 Oct 2026, deploy run 39673147646). Only what
  // the check changes is intercepted: other origins, and /api (answered 404).
  const intercept = url => !live || url.origin !== origin || url.pathname.startsWith('/api/')
  await context.route(intercept, async route => {
    const url = new URL(route.request().url())
    if (url.origin !== origin || route.request().method() !== 'GET') return route.abort()
    if (url.pathname.startsWith('/api/')) return route.fulfill({ status: 404, json: {} })
    const file = path.resolve('dist', '.' + (url.pathname === '/reader' ? '/app.html' : url.pathname))
    if (file.startsWith(path.resolve('dist') + '/')) try { if ((await fs.stat(file)).isFile()) return route.fulfill({ path: file }) } catch {}
    return route.abort()
  })
}
async function boot(page, scenario) {
  await page.addInitScript(s => {
    if (sessionStorage.getItem('qa:shakespeare')) return
    sessionStorage.setItem('qa:shakespeare', '1')
    const appearance = { alignment: s.alignment, alignmentExplicit: s.explicit, fontSize: s.size, fontSizeExplicit: true, shakespeareLayout: s.layout }
    localStorage.setItem('tinct-lab-prefs', JSON.stringify({ version: 2, shared: { primaryEdition: 'original-en', compareEdition: 'modern-en' }, phone: appearance, desktop: appearance }))
    sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify({ kind: 'open-reader', bookId: s.book, primaryEditionKey: 'original-en', savedPlace: { bookId: s.book, chapterNumber: s.chapter, paragraphIndex: s.paragraph, wordIndex: 0, page: 0 } }))
  }, scenario)
  // A transport error before any page loads (the runner's connection reset,
  // 21 Oct 2026 deploy run 39683857823) is retried once; nothing of the
  // reader ran, so nothing it is checked for is excused. A timeout or any
  // later failure is not retried.
  try { await page.goto(origin + '/reader', { waitUntil: 'domcontentloaded' }) } catch (error) {
    if (!/net::ERR_(CONNECTION_RESET|CONNECTION_CLOSED|CONNECTION_REFUSED|NETWORK_CHANGED|EMPTY_RESPONSE|HTTP2_PROTOCOL_ERROR)|Could not connect|Connection reset|The network connection was lost/.test(String(error?.message))) throw error
    console.log('RETRY goto after transport error:', String(error.message).split('\n')[0])
    await page.waitForTimeout(2000)
    await page.goto(origin + '/reader', { waitUntil: 'domcontentloaded' })
  }
  await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true', null, { timeout: 45000 })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(800)
}
async function inspect(page, scenario) {
  const state = await page.getByTestId('lab-root').evaluate((root, measure) => {
    const visible = node => node.getBoundingClientRect().width > 0 && !node.closest(measure)
    const words = [...root.querySelectorAll('[data-testid="lab-word"]')].filter(visible)
    const lines = [...root.querySelectorAll('.lab-verse-line')].filter(visible)
    const speakers = [...root.querySelectorAll('.lab-verse-speaker')].filter(node => !node.closest('.lab-page-measure'))
    const markers = [...root.querySelectorAll('.lab-verse-break')].filter(visible)
    return { desktop: root.classList.contains('is-desktop'), layout: root.dataset.shakespeareLayout, align: root.style.getPropertyValue('--lab-text-align'), place: root.dataset.place,
      words: words.map(n => ({ key: `${n.dataset.paragraphIndex}:${n.dataset.wordIndex}`, text: n.textContent })),
      openingOffsets: [...root.querySelectorAll('.lab-verse-line')].filter(n => visible(n) && n.querySelector('.lab-verse-speaker')).map(n => {
        const speaker = n.querySelector('.lab-verse-speaker [data-testid="lab-word"]')
        const dialogue = n.querySelector('.lab-verse-dialogue [data-testid="lab-word"]')
        return speaker && dialogue ? Math.abs(speaker.getBoundingClientRect().left - dialogue.getBoundingClientRect().left) : 0
      }),
      lineDisplays: lines.map(n => getComputedStyle(n).display),
      speakers: speakers.map(n => ({ display: getComputedStyle(n).display, font: parseFloat(getComputedStyle(n).fontSize), parentFont: parseFloat(getComputedStyle(n.parentElement).fontSize) })),
      markers: markers.map(n => { const previous = [...n.parentElement.querySelectorAll('[data-testid="lab-word"]')].at(-1); const r = n.getBoundingClientRect(), p = previous?.getClientRects(); const last = p?.[p.length - 1]; return { attached: !last || (r.top < last.bottom && r.bottom > last.top), content: getComputedStyle(n, '::after').content, text: n.textContent } }),
      overflow: document.documentElement.scrollWidth > innerWidth + 1,
    }
  // The new reader also lays text out in hidden measure layers of its own (not on screen).
  }, NEW_READER ? '.lab-page-measure, .lab-native-page-measure, .lab-desktop-measure' : '.lab-page-measure')
  // The old reader keeps a play's layout a phone setting; the new reader offers it on the desktop too (S7, F177), so a
  // stored layout applies on every device.
  assert.equal(state.layout, (scenario.phone || NEW_READER) && scenario.layout === 'flowing' ? 'flowing' : 'verse')
  // A reader who never chose an alignment: the old reader sets a play flush left; the new reader justifies every
  // layout on every device (DESIGN-RULES.md 2.4).
  assert.equal(state.align, scenario.explicit ? scenario.alignment : NEW_READER ? 'justify' : 'left')
  assert(state.words.length > 0, 'reader paints indexed words')
  assert.equal(new Set(state.words.map(w => w.key)).size, state.words.length, 'word indices are unique')
  assert(!state.overflow, 'no horizontal overflow')
  if (state.desktop) for (const offset of state.openingOffsets) assert(offset < 2, 'speaker and first dialogue line share the verse margin')
  for (const display of state.lineDisplays) assert.equal(display, state.layout === 'flowing' ? 'inline' : 'block')
  for (const speaker of state.speakers) { assert.equal(speaker.display, 'block'); assert(speaker.font >= 14 && Math.abs(speaker.font - Math.max(14, speaker.parentFont * .63)) < 1) }
  for (const marker of state.markers) { assert(marker.attached, 'verse marker stays with preceding word'); assert.equal(marker.text, '', 'marker is not added to source text'); assert(marker.content.includes('·')) }
  if (state.layout === 'verse') assert.equal(state.markers.length, 0)
  return state
}
for (const [engine, browserType] of Object.entries({ chromium, webkit })) {
  // Capture bounded transport evidence without changing acceptance behavior.
  // Default NetLog privacy mode excludes cookies and raw response bytes.
  const args = engine === 'chromium' ? ['--mute-audio'] : []
  if (engine === 'chromium' && process.env.SHAKESPEARE_NETLOG === '1') {
    args.push(`--log-net-log=${path.resolve(output, 'chromium-netlog.json')}`, '--net-log-max-size-mb=50')
  }
  const browser = await markInternal(await browserType.launch({ headless: true, args }))
  try {
    const scenarios = []
    for (const width of [320, 390]) for (const layout of ['verse', 'flowing']) for (const size of [1.3, 2.2]) for (const alignment of ['left', 'justify']) scenarios.push({ width, layout, size, alignment, explicit: true, phone: true, book: 'macbeth', chapter: 1, paragraph: 0 })
    for (const layout of ['verse', 'flowing']) for (const size of [1.3, 2.2]) for (const alignment of ['left', 'justify']) scenarios.push({ width: 320, layout, size, alignment, explicit: true, phone: true, book: 'hamlet', chapter: 8, paragraph: 23 })
    scenarios.push({ width: 390, layout: 'flowing', size: 1.3, alignment: 'justify', explicit: false, phone: true, book: 'hamlet', chapter: 7, paragraph: 121 })
    for (const size of [1.3, 2.2]) for (const alignment of ['left', 'justify']) scenarios.push({ width: 1440, layout: 'verse', size, alignment, explicit: true, phone: false, book: 'hamlet', chapter: 20, paragraph: 169 })
    for (const width of [820, 1180, 1440]) scenarios.push({ width, layout: 'flowing', size: 1.3, alignment: 'justify', explicit: false, phone: false, book: 'macbeth', chapter: 1, paragraph: 0 })
    for (const [index, scenario] of scenarios.entries()) {
      const tablet = !scenario.phone && scenario.width < 1400
      const device = scenario.phone ? devices['iPhone 13'] : tablet ? devices['iPad Pro 11'] : {}
      const context = await browser.newContext({ ...device, viewport: { width: scenario.width, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce' })
      await prepare(context)
      const page = await context.newPage()
      const events = [], startedAt = Date.now(), note = (...parts) => events.push(`+${Date.now() - startedAt}ms ${parts.join(' ')}`)
      page.on('pageerror', error => note('pageerror', String(error.stack || error.message).slice(0, 600)))
      page.on('console', message => { if (message.type() === 'error') note('console.error', message.text().slice(0, 300), message.location()?.url || '') })
      page.on('framenavigated', frame => { if (frame === page.mainFrame()) note('navigated', frame.url()) })
      page.on('crash', () => note('crash'))
      const pending = new Map()
      page.on('request', request => pending.set(request, { url: request.url(), type: request.resourceType(), started: Date.now() }))
      page.on('response', response => {
        const entry = pending.get(response.request())
        if (entry) Object.assign(entry, { responseAt: Date.now(), status: response.status(), contentType: response.headers()['content-type'], cacheStatus: response.headers()['cf-cache-status'] })
      })
      page.on('requestfinished', request => pending.delete(request))
      page.on('requestfailed', request => { note('requestfailed', request.url(), request.failure()?.errorText); pending.delete(request) })
      try {
        await boot(page, scenario)
        // Liveness: a page that cannot answer a trivial evaluate after ready
        // is reported, then given up to 60 s more before the checks run.
        const probedAt = Date.now(), probe = settle(page.evaluate(() => 1), 65000)
        if ((await settle(probe, 5000)).timedOut) {
          console.log('HUNG after ready', engine, index, JSON.stringify(scenario))
          const answer = await settle(probe, 60000)
          console.log('HUNG answer', engine, index, answer.timedOut ? 'none after 65 s' : answer.error ? `error after ${Date.now() - probedAt} ms: ${answer.error}` : `after ${Date.now() - probedAt} ms`)
          const diag = await settle(page.evaluate(() => window.__shakespeareDiag), 5000)
          if (diag.value) console.log('HUNG diag', engine, index, JSON.stringify(diag.value))
        }
        const state = await inspect(page, scenario)
        if (index === 0 || index === 7 || index === 15 || index >= 24) {
          await page.screenshot({ path: `${output}/${engine}-${index}.png` })
          if (scenario.width === 1440 && scenario.size === 1.3 && scenario.explicit && scenario.alignment === 'left') {
            const shot = await page.screenshot({ type: 'jpeg', quality: 65 })
            console.log('REVIEW_BEGIN', engine + '-desktop-speakers')
            const encoded = shot.toString('base64')
            for (let offset = 0; offset < encoded.length; offset += 4000) console.log('REVIEW_CHUNK', encoded.slice(offset, offset + 4000))
            console.log('REVIEW_END', engine + '-desktop-speakers')
          }
        }
        // Use actual settings once to verify persistence and no font-triggered switching.
        if ((index === 0 || tablet || scenario.width === 1440) && NEW_READER) {
          // New reader: a play's layout is in Aa › Advanced settings (t › Appearance on the phone), on the phone and,
          // since S7 (F177, LabApp `plays`), on the desktop too. The same choice persists over a reload.
          await nrUi.closePanels(page)
          if (scenario.phone) await nrUi.openTMenuRow(page, 'appearance')
          else { await page.mouse.move(1300, 20); await page.getByTestId('nr-header-aa').first().click() }
          await page.locator('[data-testid="nr-aa-row"][data-row="advanced"]').first().click()
          const choice = page.locator('[data-testid="nr-setting-option"][data-option="flowing"]')
          assert.equal(await choice.count(), 1, `a play's layout is offered (${scenario.phone ? 'phone' : 'desktop'})`)
          if (scenario.phone) {
            await choice.click()
            if (['macbeth', 'as-you-like-it'].includes(scenario.book)) {
              await page.evaluate(s => sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify({
                kind: 'open-reader', bookId: s.book, primaryEditionKey: 'original-en',
                savedPlace: { bookId: s.book, chapterNumber: s.chapter, paragraphIndex: s.paragraph, wordIndex: 0, page: 0 },
              })), scenario)
            }
            await page.reload()
            await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true')
            assert.equal(await page.getByTestId('lab-root').getAttribute('data-shakespeare-layout'), 'flowing')
            const prefs = await page.evaluate(() => JSON.parse(localStorage.getItem('tinct-lab-prefs')))
            assert.equal(prefs.phone.shakespeareLayout, 'flowing')
          } else await nrUi.closePanels(page)
        } else if (index === 0 || tablet || scenario.width === 1440) {
          await page.getByTestId('lab-super').click({ force: true })
          await page.getByTestId('lab-super-menu').waitFor()
          // A play's layout is Book settings' (22 Oct 2026), on the phone only.
          await page.getByTestId('lab-super-row-editions').click()
          const choice = page.getByLabel('Shakespeare layout')
          assert.equal(await choice.count(), scenario.phone ? 1 : 0)
          if (scenario.phone) {
            await choice.selectOption('flowing')
            // Re-open the explicit fixture after reload while checking that
            // appearance preferences persist.
            if (['macbeth', 'as-you-like-it'].includes(scenario.book)) {
              await page.evaluate(s => sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify({
                kind: 'open-reader', bookId: s.book, primaryEditionKey: 'original-en',
                savedPlace: { bookId: s.book, chapterNumber: s.chapter, paragraphIndex: s.paragraph, wordIndex: 0, page: 0 },
              })), scenario)
            }
            await page.reload()
            await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true')
            assert.equal(await page.getByTestId('lab-root').getAttribute('data-shakespeare-layout'), 'flowing')
            const prefs = await page.evaluate(() => JSON.parse(localStorage.getItem('tinct-lab-prefs')))
            assert.equal(prefs.phone.shakespeareLayout, 'flowing')
          }
        }
        results.push({ engine, scenario, state })
        console.log('PASS', engine, index, scenario.book, scenario.width, scenario.layout, scenario.size, scenario.alignment)
      } catch (error) {
        try {
          console.log('FAIL pending requests', JSON.stringify([...pending.entries()].map(([handle, request]) => ({ ...request, elapsedMs: Date.now() - request.started, timing: handle.timing() }))))
          console.log('FAIL', engine, index, JSON.stringify(scenario), String(error?.message).split('\n')[0])
          const state = await settle(page.evaluate(() => { const root = document.querySelector('[data-testid="lab-root"]'); return { readyState: document.readyState, labRoot: !!root, readerReady: root?.dataset.readerReady ?? null, href: location.href, diag: window.__shakespeareDiag ?? null } }), 5000)
          console.log('FAIL page', state.timedOut ? 'no answer in 5 s (main thread busy?)' : JSON.stringify(state.value ?? state.error))
          console.log('FAIL events', events.length ? '\n' + events.join('\n') : 'none')
          await page.screenshot({ path: `${output}/${engine}-${index}-failure.png`, timeout: 5000 }).catch(shot => console.log('FAIL screenshot skipped:', String(shot?.message).split('\n')[0]))
        } catch {}
        throw error
      } finally { await context.close() }
    }
  } finally { await browser.close(); await fs.writeFile(`${output}/results.json`, JSON.stringify(results, null, 2)) }
}
