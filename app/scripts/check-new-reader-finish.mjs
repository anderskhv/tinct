#!/usr/bin/env node
/** Built reader, synthetic device only. Run locally with node scripts/check-new-reader-finish.mjs [--webkit]. */
import assert from 'node:assert/strict'
import path from 'node:path'
import { chromium, webkit } from '@playwright/test'
import { handoffAt, readerContext, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'

if (REMOTE_ORIGIN) throw new Error('The finish regression only runs against a local dist.')
const { origin, close } = await serveDist(path.resolve('dist'))
const safari = process.argv.includes('--webkit')
const browser = await (safari ? webkit : chromium).launch({ headless: true, args: safari ? [] : ['--mute-audio'] })
try {
  for (const phone of [false, true]) {
    const local = {
      'tinct:reading-time-pending:guest': JSON.stringify({
        '2026-12-17': { frankenstein: { read: 3600, listen: 0 } },
        '2026-12-20': { frankenstein: { read: 420, listen: 0 } },
      }),
      'tinct:chat-history:frankenstein': JSON.stringify([{
        id: 'one', bookId: 'frankenstein', chapterNumber: 1, startTimestamp: 100, endTimestamp: 200, preview: 'Never use preview text.',
        messages: [
          { id: 'q', role: 'user', bookId: 'frankenstein', content: 'Why does Walton write to his sister?', timestamp: 100 },
          { id: 'a', role: 'assistant', bookId: 'frankenstein', content: 'Do not copy the reply.', timestamp: 200 },
        ],
      }]),
      'tinct:library-2-saved:guest': JSON.stringify({ items: { 'notes-from-underground': { saved: true, at: 1 } }, pending: {} }),
    }
    const context = await readerContext(browser, origin, { phone, init: { handoff: handoffAt('frankenstein', 28, 81), local } })
    try {
      const page = await context.newPage()
      const errors = []
      // Leaving a page cuts off what it still loads, and WebKit reports each as "… due to access control checks." (the
      // library's pictures the reader fetches ahead; as check-new-reader-desktop-book.mjs has it). Not an error on the page.
      page.on('pageerror', err => { if (!/^\S*127\.0\.0\.1:\d+\/\S* due to access control checks\.$/.test(err.message)) errors.push(err.message) })
      await page.goto(origin + '/reader?newReader=1&sharedReader=1&view=two-page&layout=' + (phone ? 'phone' : 'desktop'))
      await readerReady(page)
      const closeBook = page.locator('.nr-end-close')
      for (let turn = 0; turn < 6 && !await closeBook.isVisible(); turn++) {
        await page.keyboard.press('ArrowRight')
        await closeBook.waitFor({ timeout: 1000 }).catch(() => {})
      }
      const saved = () => page.evaluate(() => {
        const { chapterNumber, paragraphIndex, wordIndex, primaryEditionKey } =
          JSON.parse(localStorage.getItem('tinct-lab-position') || '{}').books.frankenstein
        return { chapterNumber, paragraphIndex, wordIndex, primaryEditionKey }
      })
      const lastPlace = await saved()
      assert.equal(lastPlace.chapterNumber, 28)
      await closeBook.click()
      const dialog = page.locator('dialog.nr-finished[open]')
      await dialog.waitFor()
      // Reading time, days and the one question asked, each a figure over its name; no separate count line.
      assert.deepEqual(await dialog.locator('dd').allTextContents(), ['1h 7m', '2', '1'])
      assert.deepEqual(await dialog.locator('dt').allTextContents(), ['reading', 'days of reading', 'question'])
      assert.equal(await dialog.locator('.nr-finish-total').count(), 0)
      // A focus ring only once the keyboard is used: not for the focus placed on open.
      const ring = () => page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle)
      assert.equal(await ring(), 'none', 'no ring on the focus placed on open')
      await page.keyboard.press('Tab')
      assert.equal(await ring(), 'solid', 'a ring for keyboard focus')
      assert.doesNotMatch(await dialog.innerText(), /Walton|reply|preview/)
      await dialog.getByRole('button', { name: 'Revisit my reading' }).click()
      await dialog.locator('.nr-finish-recap').waitFor()
      assert.match(await dialog.innerText(), /Why does Walton write to his sister/)
      assert.doesNotMatch(await dialog.innerText(), /reply|preview/)
      await dialog.locator('.nr-finish-return').click()
      await dialog.getByRole('button', { name: 'Write a final note' }).click()
      const field = page.locator('.tn-editor:visible').first()
      await field.click()
      await page.keyboard.type('A journey back.')
      assert.equal((await field.innerText()).trim(), 'A journey back.')
      assert.ok(await closeBook.isVisible(), 'A typed k must not turn back a page')
      await page.keyboard.press('Escape')
      await closeBook.click()
      await dialog.locator('.nr-finish-suggest').click()
      assert.equal(await dialog.getAttribute('aria-label'), 'Notes from Underground')
      assert.doesNotMatch(await dialog.innerText(), /Walton|reply|preview|A journey back/)
      assert.deepEqual(await dialog.locator('.nr-finish-copy button').allTextContents(), ['Read', 'Back to library'])
      await page.keyboard.press('ArrowLeft')
      await dialog.locator('.nr-finish-suggest').waitFor()
      await page.keyboard.press('Escape')
      await dialog.waitFor({ state: 'detached' })
      await closeBook.click()
      await dialog.locator('.nr-finish-suggest').click()
      await dialog.locator('.nr-finish-read').click()
      await page.waitForURL(url => url.searchParams.get('book') === 'notes-from-underground')
      await readerReady(page)
      assert.equal(await page.locator('[data-testid="lab-root"]').getAttribute('data-new-reader'), '1')
      // The library handoff had no book query. Back must not fall through
      // to the recommendation now that it is the most recently opened book.
      await page.waitForTimeout(1800) // Allow deferred edition prefetch to finish before unloading WebKit.
      await page.waitForLoadState('networkidle')
      await page.goBack()
      await readerReady(page)
      await page.locator('[data-testid="lab-root"][data-book-id="frankenstein"][data-chapter="28"]').waitFor({ timeout: 8000 })
      assert.equal(new URL(page.url()).searchParams.get('layout'), phone ? 'phone' : 'desktop')
      await page.locator('[data-testid="lab-word"]:visible').filter({ hasText: /distance/ }).last().waitFor({ timeout: 8000 })
      assert.deepEqual(await saved(), lastPlace)
      await page.waitForTimeout(1800) // Allow deferred edition prefetch to finish before unloading WebKit.
      await page.waitForLoadState('networkidle')
      await page.reload()
      await readerReady(page)
      await page.locator('[data-testid="lab-root"][data-book-id="frankenstein"][data-chapter="28"]').waitFor({ timeout: 8000 })
      await page.locator('[data-testid="lab-word"]:visible').filter({ hasText: /distance/ }).last().waitFor({ timeout: 8000 })
      assert.deepEqual(await saved(), lastPlace)
      assert.deepEqual(errors, [])
      console.log('✓', phone ? 'Phone' : 'Desktop', 'recorded figures, final note, reader’s shelf, Back and Read')
    } finally { await context.close() }
  }
  // The actual continuous reader can be much taller than WebKit's scrolling
  // layer. Exercise both cold and cached closes, including physical motion.
  for (const reduced of [false, true]) {
    const context = await readerContext(browser, origin, { viewport: { width: 1440, height: 900 },
      reducedMotion: reduced ? 'reduce' : 'no-preference', init: { handoff: handoffAt('frankenstein', 28, 81),
        local: { 'tinct-lab-prefs': JSON.stringify(reduced ? { theme: 'book' } : { theme: 'dark', darkMode: true }) } } })
    try {
      const page = await context.newPage()
      const errors = []
      page.on('pageerror', err => errors.push(err.message))
      await page.goto(origin + '/reader?newReader=1&sharedReader=1&view=margin&layout=desktop')
      await readerReady(page)
      const closeScroll = page.locator('.continuous-reader .nr-end-close')
      await closeScroll.scrollIntoViewIfNeeded()
      await page.waitForTimeout(600)
      const metric = () => closeScroll.evaluate(button => {
        const host = button.closest('.continuous-reader')
        return [host.scrollTop, host.scrollHeight, button.getBoundingClientRect().top, getComputedStyle(host).overflowY]
      })
      const before = await metric()
      assert(before[0] > 0 && before[1] > 65536 && before[3] === 'auto', 'long scroll with the last lines visible')
      const dialog = page.locator('dialog.nr-finished[open]')
      for (let pass = 0; pass < 2; pass++) {
        // The two rollers stand about half a second (finishMotion.ts: they go when the roll has landed), so a
        // query sent after the dialog is seen can come too late on a busy runner. The page records them as they
        // are added, from before the click.
        await page.evaluate(() => {
          window.__nrRods = 0
          const seen = new MutationObserver(records => {
            for (const r of records) for (const n of r.addedNodes) if (n instanceof Element && n.matches('.nr-finish-rod')) window.__nrRods++
          })
          seen.observe(document.documentElement, { subtree: true, childList: true })
          window.__nrRodsStop = () => seen.disconnect()
        })
        await closeScroll.click()
        await dialog.waitFor()
        if (!reduced) await page.waitForFunction(() => window.__nrRods >= 2, null, { timeout: 30000 })
        await page.evaluate(() => window.__nrRodsStop())
        if (reduced) assert.equal(await page.evaluate(() => window.__nrRods), 0, 'no rollers with reduced motion')
        await dialog.locator('.nr-finish-aperture').waitFor({ state: 'detached' })
        assert.equal(await dialog.locator('.nr-finish-roll').count(), 1)
        if (reduced) assert.equal(await dialog.evaluate(el => el.getAnimations({ subtree: true }).length), 0)
        assert.equal((await metric())[0], before[0])
        if (pass) await page.keyboard.press('Escape')
        else await page.goBack()
        await dialog.waitFor({ state: 'detached' })
        await page.waitForTimeout(250)
        assert.deepEqual(await metric(), before, 'restored the exact final lines and scroll behavior')
      }
      assert.deepEqual(errors, [])
      console.log('✓ Scroll closes twice and returns to the same last lines', reduced ? '(reduced motion)' : '(dark)')
    } finally { await context.close() }
  }
  // On WebKit a pointer movement could crash a long scroll once the upper
  // roller's drop-shadow and the CSS scroll timeline were both active.
  if (safari) {
    const context = await readerContext(browser, origin, { viewport: { width: 1440, height: 900 },
      init: { handoff: handoffAt('bible', 629, 0, 0, 'bsb-en') } })
    try {
      const page = await context.newPage()
      await page.goto(origin + '/reader?newReader=1&sharedReader=1&view=margin')
      await readerReady(page)
      await page.locator('[data-nr-scroll-tl="1"] .nr-scroll-layer .nr-roller.is-top').waitFor()
      const roller = page.locator('.nr-scroll-layer .nr-roller.is-top')
      const top = await roller.evaluate(el => el.getBoundingClientRect().top)
      assert(top > 0 && await roller.evaluate(el => getComputedStyle(el).filter.includes('drop-shadow')))
      await page.mouse.move(605, 567)
      for (const delta of [56, 240, -340]) {
        await page.mouse.wheel(0, delta)
        await page.waitForFunction(({ top, delta }) => {
          const y = document.querySelector('.continuous-reader').scrollTop
          const moved = delta < 0 ? y === 0 : delta < 160 ? y > 0 && y < 160 : y >= 160
          const now = document.querySelector('.nr-scroll-layer .nr-roller.is-top').getBoundingClientRect().top
          return moved && Math.abs(now - (top - Math.min(y, 160))) < 1
        }, { top, delta }, { timeout: 5000 })
      }
      console.log('✓ WebKit keeps the shaded roller aligned through pointer movement and scrolling in Proverbs')
    } finally { await context.close() }
  }
  // Wheel input retires the header and activates WebKit's scrolling layer.
  // Centering Close scroll with scrollIntoView doesn't exercise the bottom.
  {
    const context = await readerContext(browser, origin, { viewport: { width: 1440, height: 900 },
      init: { handoff: handoffAt('frankenstein', 28, 81),
        local: { 'tinct-lab-prefs': JSON.stringify({ theme: 'dark', darkMode: true }) } } })
    try {
      const page = await context.newPage()
      await page.goto(origin + '/reader?newReader=1&sharedReader=1&view=margin&layout=desktop')
      await readerReady(page)
      const host = page.locator('.continuous-reader')
      const end = host.locator('.nr-end-close')
      const dialog = page.locator('dialog.nr-finished[open]')
      await end.waitFor()
      await page.mouse.move(710, 405)
      // Setup only: a busy machine's WebKit can drop a wheel event sent before its scrolling layer is up.
      const away = () => host.evaluate(node => node.scrollHeight - node.clientHeight - node.scrollTop)
      for (let i = 0; i < 6 && await away() <= 1450; i++) {
        await page.mouse.wheel(0, i ? -540 : -1620)
        await page.waitForFunction(() => {
          const node = document.querySelector('.continuous-reader')
          return node.scrollHeight - node.clientHeight - node.scrollTop > 1450
        }, null, { timeout: 3000 }).catch(() => {})
      }
      assert(await away() > 1450, 'the wheel scrolls up from the end')
      for (let i = 0; i < 6; i++) {
        await page.mouse.wheel(0, 420)
        await page.waitForTimeout(300)
      }
      await page.waitForFunction(() => {
        const node = document.querySelector('.continuous-reader')
        return node && node.scrollHeight > 65536 && Math.abs(node.scrollHeight - node.clientHeight - node.scrollTop) <= 1
      })
      const before = await host.evaluate(node => node.scrollTop)
      for (let pass = 0; pass < 2; pass++) {
        await end.click()
        await dialog.waitFor()
        await dialog.locator('.nr-finish-aperture').waitFor({ state: 'detached' })
        await dialog.locator('.nr-finish-suggest').click()
        await dialog.locator('.nr-finish-read').waitFor()
        await dialog.locator('.nr-finish-return').click()
        await dialog.locator('.nr-finish-suggest').waitFor()
        await dialog.locator('.nr-finish-return').click()
        await dialog.waitFor({ state: 'detached' })
        await page.waitForTimeout(300)
        assert.equal(await host.evaluate(node => node.scrollTop), before)
      }
      await page.mouse.move(710, 405)
      await page.mouse.wheel(0, -510)
      await page.waitForFunction(y => document.querySelector('.continuous-reader').scrollTop < y - 100, before)
      console.log('✓ Wheel to the very bottom, close, return twice and scroll again')
    } finally { await context.close() }
  }
  // The last paragraph of this book ends on the right, with no free leaf.
  const context = await readerContext(browser, origin, { init: { handoff: handoffAt('jekyll-and-hyde', 10, 27) } })
  try {
    const page = await context.newPage()
    await page.goto(origin + '/reader?newReader=1&sharedReader=1&view=two-page&layout=desktop')
    await readerReady(page)
    const last = page.locator('.lab-book-col-next').filter({ hasText: 'Henry Jekyll to an end' }).first()
    await last.waitFor()
    const pair = await last.innerText()
    await page.keyboard.press('ArrowRight')
    await page.locator('[data-nr-end="spread"] .nr-end-close').waitFor()
    assert.equal(await last.isVisible(), false)
    await page.locator('.nr-end-previous').click()
    await last.waitFor()
    assert.equal(await last.innerText(), pair)
    await page.keyboard.press('ArrowRight')
    await page.locator('.nr-end-close').click()
    await page.locator('.nr-finish-suggest').click()
    assert.match(await page.locator('.nr-finished').getAttribute('aria-label'), /Frankenstein/)
    console.log('✓ A book ending on the right closes and returns to the same last words')
  } finally { await context.close() }
} finally { await browser.close(); close() }
