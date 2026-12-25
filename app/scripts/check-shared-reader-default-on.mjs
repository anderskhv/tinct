import './lib/oldReader.cjs'
// Built candidate acceptance: the unflagged public reader must use the same
// shared activation decision as the Library's emitted static module.
import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { chromium } from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'

const dist = path.resolve(process.env.SHARED_READER_DIST || 'dist')
const origin = 'http://127.0.0.1:3001'
const activation = await readFile(path.join(dist, 'lab/shared-reader-activation.js'), 'utf8')
const emitted = await import(`data:text/javascript;base64,${Buffer.from(activation).toString('base64')}`)
assert.equal(emitted.SHARED_READER_DEFAULT, true, 'candidate must bake in the default-ON activation module')
assert.equal(emitted.sharedReaderEnabled(''), true)
assert.equal(emitted.sharedReaderEnabled('?sharedReader=0'), false)
assert.equal(emitted.sharedReaderEnabled('?sharedReader=1'), true)

const browser = await markInternal(await chromium.launch({ headless: true,
  executablePath: process.env.TINCT_CHROMIUM_EXECUTABLE || undefined,
  args: ['--mute-audio', '--no-sandbox'] }))
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' })
const page = await context.newPage()
const mainPage = page
const errors = []
const fixture = async page => {
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.origin !== origin) return route.abort()
    if (url.pathname === '/qa-seed') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Reader preference fixture</title>' })
    if (url.pathname.startsWith('/api/')) return route.fulfill({ status: 404, json: {} })
    if (route.request().method() !== 'GET') return route.abort()
    const pathname = url.pathname === '/reader' ? '/app.html' : url.pathname
    const file = path.resolve(dist, '.' + pathname)
    if (!file.startsWith(dist + path.sep)) return route.abort()
    try { if ((await stat(file)).isFile()) return route.fulfill({ path: file }) } catch {}
    return route.fulfill({ status: 404, body: '' })
  })
  await page.addInitScript(() => {
    localStorage.setItem('tinct-lab-prefs', JSON.stringify({ primaryEdition: 'kjv-en', audioEdition: 'kjv-en', compareEdition: 'bsb-en', compareOpen: true }))
    localStorage.setItem('tinct-lab-position', JSON.stringify({
      books: { genesis: { bookId: 'genesis', headerBook: 'Genesis', chapterNumber: 1, sequentialChapter: 1,
        paragraphIndex: 4, wordIndex: 3, primaryEditionKey: 'kjv-en', updatedAt: Date.now() - 1000, deviceId: 'candidate', rev: 1 } },
      lastSettledBookId: 'genesis', lastSettledAt: Date.now() - 1000, finished: {},
    }))
  })
}
await fixture(page)
const visit = async (search, layout, shared = true, storedLayout = null, on = null) => {
  const page = on || mainPage
  // Each activation case starts with a deliberate device preference. Keep the
  // source position fixture; do not let an earlier view= link seed a later case.
  await page.goto(`${origin}/qa-seed`)
  await page.evaluate(stored => {
    localStorage.removeItem('tinct:reader-desktop-layout')
    localStorage.removeItem('tinct:reader-compare-view')
    if (stored) localStorage.setItem('tinct:reader-desktop-layout', JSON.stringify({ bible: stored }))
  }, storedLayout)
  await page.goto(`${origin}/reader?book=bible${search}`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.querySelector('.lab')?.dataset.readerReady === 'true', null, { timeout: 45000 })
  const root = page.getByTestId('lab-root')
  assert.equal(await root.getAttribute('data-shared-reader'), shared ? 'true' : null, `shared gate at ${search}`)
  assert.equal((await page.getByTestId('continuous-reader').count()) > 0, layout === 'margin', `layout at ${search} (stored ${storedLayout})`)
  // 'phone': the phone reader (a handheld whose reader chose Two-page or Compare keeps it).
  assert.equal(((await root.getAttribute('class')) || '').split(/\s+/).includes('is-phone'), layout === 'phone', `phone reader at ${search} (stored ${storedLayout})`)
  if (shared && layout !== 'phone') {
    assert.equal(await root.getAttribute('data-compare-active'), layout === 'compare' ? 'true' : 'false', `Compare at ${search} (stored ${storedLayout})`)
    if (layout !== 'margin') assert.equal(await root.getAttribute('data-desktop-paging'), 'true', `paged ${layout} at ${search}`)
  }
  assert.equal(await root.getAttribute('data-place'), '4:3', `nonzero source word at ${search}`)
  return root
}
try {
  // Activation and layout are separate decisions: the public shared reader is
  // ON, with the Margin default for a desktop without a choice (Anders,
  // 4 Nov 2026; Two-page before), opening at the reader's saved word.
  await visit('', 'margin')
  await visit('&sharedReader=0', 'fallback', false)
  await visit('&sharedReader=1', 'margin')
  await visit('&view=margin', 'margin')
  await visit('&view=compare', 'compare', true, 'margin')
  await visit('&view=two-page', 'two-page', true, 'compare')
  await visit('', 'margin', true, 'margin')
  await visit('', 'compare', true, 'compare')
  const classic = await visit('', 'two-page', true, 'two-page')
  const appearance = page.getByTestId('lab-header-aa')
  const aaBox = await appearance.boundingBox()
  assert(aaBox && aaBox.x >= 0 && aaBox.x + aaBox.width <= 1280 && aaBox.y >= 0 && aaBox.y + aaBox.height <= 800, 'Aa is visible without scrolling')
  await appearance.click()
  await page.getByTestId('lab-v2-layout-compare').waitFor({ timeout: 15000 })
  await page.getByTestId('lab-v2-layout-compare').click()
  await page.waitForFunction(() => document.querySelector('.lab')?.dataset.compareActive === 'true', null, { timeout: 15000 })
  assert.equal(await page.getByTestId('continuous-reader').count(), 0, 'paired Compare retains paged layout')
  assert.equal(await classic.getAttribute('data-place'), '4:3', 'Compare preserves semantic source word')
  await appearance.click()
  await page.getByTestId('lab-v2-layout-margin').click()
  await page.getByTestId('continuous-reader').waitFor()
  assert.equal(await classic.getAttribute('data-place'), '4:3', 'Aa returns to Margin at the same source word')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.querySelector('.lab')?.dataset.readerReady === 'true', null, { timeout: 45000 })
  await page.getByTestId('continuous-reader').waitFor()
  assert.equal(await page.getByTestId('lab-root').getAttribute('data-shared-reader'), 'true', 'stored Margin does not disable shared activation')
  assert.equal(await page.getByTestId('lab-root').getAttribute('data-place'), '4:3', 'reloaded preference preserves semantic source word')
  assert.deepEqual(errors, [], 'no public route errors')
  // An iPad in landscape (iPadOS reports a Mac user agent; touch tells it
  // apart) keeps Two-page by default, and a choice still wins there.
  const ipad = await browser.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true, serviceWorkers: 'block',
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15' })
  const ipadPage = await ipad.newPage()
  await ipadPage.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 }) })
  await fixture(ipadPage)
  await visit('', 'two-page', true, null, ipadPage)
  await visit('', 'margin', true, 'margin', ipadPage)
  await visit('&view=margin', 'margin', true, null, ipadPage)
  await ipad.close()
  assert.deepEqual(errors, [], 'no iPad route errors')
  // A phone held sideways and an iPad held upright read the Margin reader by
  // default (Anders, 4 Nov 2026); a book whose reader chose Two-page or
  // Compare keeps the phone reader there, and a phone upright is unchanged.
  const handheld = async (options, touchPoints, cases) => {
    const context = await browser.newContext({ serviceWorkers: 'block', hasTouch: true, ...options })
    const handheldPage = await context.newPage()
    await handheldPage.addInitScript(points => { Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => points }) }, touchPoints)
    await fixture(handheldPage)
    for (const [search, layout, stored] of cases) {
      const root = await visit(search, layout, true, stored, handheldPage)
      if (layout === 'margin') {
        assert.equal(await handheldPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `no sideways scroll at ${JSON.stringify(options.viewport)}`)
        assert.equal(await root.getAttribute('data-margin-room'), options.viewport.width < options.viewport.height ? 'tablet-portrait' : null, `margin room at ${JSON.stringify(options.viewport)}`)
        assert.equal(await handheldPage.locator('.source-minimap').evaluateAll(maps => maps.some(map => getComputedStyle(map).display !== 'none')), options.viewport.width > options.viewport.height, `chapter map at ${JSON.stringify(options.viewport)}`)
      }
    }
    await context.close()
  }
  const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
  const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'
  await handheld({ viewport: { width: 844, height: 390 }, userAgent: IPHONE }, 5, [['', 'margin', null], ['', 'margin', 'margin'], ['', 'phone', 'two-page'], ['', 'phone', 'compare'], ['&view=margin', 'margin', 'compare']])
  await handheld({ viewport: { width: 390, height: 844 }, userAgent: IPHONE }, 5, [['', 'phone', null]])
  await handheld({ viewport: { width: 820, height: 1180 }, userAgent: IPAD }, 5, [['', 'margin', null], ['', 'phone', 'two-page'], ['&view=margin', 'margin', 'two-page']])
  await handheld({ viewport: { width: 768, height: 1024 }, userAgent: IPAD }, 5, [['', 'margin', null]])
  assert.deepEqual(errors, [], 'no handheld route errors')
  console.log('Built default-ON Margin (iPad landscape Two-page; phone landscape and iPad portrait Margin), =0 fallback, =1 activation, explicit views and stored layout choices passed')
} finally { await browser.close() }
