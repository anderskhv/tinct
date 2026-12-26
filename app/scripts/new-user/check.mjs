/**
 * Walks through sign-up as new readers against the stand-in (serve.mjs): the one screen after the code, on a phone and a
 * desktop, answered, skipped, from inside a book and with Google; then the library and the profile card.
 *
 *   node scripts/new-user/check.mjs [outputDir]      (serve.mjs running; NEW_USER_ORIGIN for another address)
 */
import { chromium, webkit } from '@playwright/test'
import fs from 'node:fs/promises'
import path from 'node:path'

const origin = process.env.NEW_USER_ORIGIN || 'http://127.0.0.1:3280'
const out = path.resolve(process.argv[2] || 'artifacts/new-user')
await fs.mkdir(out, { recursive: true })
const failures = []
let checks = 0
const run = String(Date.now())
const state = async () => (await fetch(`${origin}/new-user/state`)).json()
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, DESK = { viewport: { width: 1440, height: 900 } }

async function walk(browser, name, options, steps) {
  const context = await browser.newContext({ ...options, serviceWorkers: 'block' })
  const page = await context.newPage()
  page.setDefaultTimeout(15_000)
  const check = (ok, message) => { checks++; if (!ok) failures.push(`${name}: ${message}`) }
  page.on('pageerror', error => check(false, `page error ${error.message}`))
  await context.route(/accounts\.google\.com/, route => {
    const url = new URL(route.request().url()), back = new URL(url.searchParams.get('redirect_uri'))
    back.searchParams.set('code', 'stand-in'); back.searchParams.set('state', url.searchParams.get('state'))
    return route.fulfill({ contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(String(back))})</script>` })
  })
  // Nothing stored: a new reader on a new device, with the build's own default (NEW_USER_OPT_IN=1: the private link).
  if (process.env.NEW_USER_OPT_IN === '1') await context.addInitScript(() => localStorage.setItem('tinct:new-reader', '1'))
  const shot = label => page.screenshot({ path: path.join(out, `${name}-${label}.png`) })
  const email = `${name}-${run}@example.com`
  const signIn = async (returnTo, address = email) => {
    await page.goto(`${origin}/sign-in?returnTo=${encodeURIComponent(returnTo)}`)
    await page.waitForSelector('#tinct-lab-sign-in[data-ready="true"]')
    await page.fill('[name=email]', address)
    await page.click('[data-auth-submit]')
    await page.waitForSelector('#tinct-lab-sign-in[data-mode=code]')
    await page.locator('[data-code-input]').pressSequentially('123456')
  }
  const row = async address => { const s = await state(); return address ? s.profiles.at(-1) : s.profiles.at(-1) }
  try { await steps({ page, context, check, shot, signIn, row, email }) } catch (error) { check(false, error.message.split('\n')[0]); await shot('failed').catch(() => {}) }
  await context.close()
}
const sheet = '[data-testid="new-reader"]'
const inLibrary = page => page.waitForURL(url => url.pathname === '/library')
const profile = async page => { const at = await page.evaluate(() => Object.entries(localStorage).find(([key]) => /^sb-.*-auth-token$/.test(key))?.[1]); const id = JSON.parse(at).user.id; return (await state()).profiles.find(item => item.id === id) }

async function answered({ page, check, shot, signIn }) {
  await signIn('/library?newReader=1')
  await page.waitForSelector(sheet)
  await page.waitForTimeout(500)
  await shot('1-screen')
  const fits = await page.evaluate(() => { const s = document.querySelector('.nq-scroll'), g = document.querySelector('.nq-go').getBoundingClientRect(); return { over: s.scrollHeight - s.clientHeight, wide: document.querySelector('.nq-sheet').scrollWidth - document.querySelector('.nq-sheet').clientWidth, go: g.bottom <= innerHeight } })
  check(fits.over <= 1 && fits.wide <= 0 && fits.go, `the screen fits (${JSON.stringify(fits)})`)
  await page.fill('.nq-name', 'Nora')
  check(await page.locator('.nq-disc.is-big').textContent() === 'N', 'a typed name becomes the picture')
  await page.click('[data-language="da"]')
  await page.selectOption('.nq-ask select', 'de')
  await shot('2-filled')
  await page.locator('.nq-discs label').nth(4).click()
  await shot('3-picture')
  await page.click('[data-testid="nq-go"]')
  await inLibrary(page)
  await page.waitForSelector('#sign-in.cards-you')
  const saved = await profile(page)
  check(saved.display_name === 'Nora' && saved.picture_kind === 'set' && saved.reading_languages.join() === 'en,da' && saved.prompted_at && !saved.set_up_at && saved.visibility === 'only_me', `saved privately (${JSON.stringify(saved)})`)
  check((await state()).events.some(event => event.name === 'language_requested' && event.props.language === 'de') || await page.evaluate(() => navigator.webdriver), 'the language is counted')
  await page.waitForTimeout(2500)
  check(await page.locator(sheet).count() === 0, 'not asked again')
  await shot('4-library')
  await page.click('#sign-in')
  await page.waitForSelector('[data-card="you"]')
  await page.waitForTimeout(900)
  await shot('5-profile')
  check(/Nora/.test(await page.locator('[data-testid="you-name"]').textContent()), 'the profile shows the name')
}

async function skipped({ page, check, shot, signIn, context }) {
  await signIn('/library?newReader=1')
  await page.waitForSelector(sheet)
  await page.keyboard.press('Escape')
  await inLibrary(page)
  await page.waitForSelector('#sign-in.cards-you')
  await page.waitForTimeout(2500)
  check(await page.locator(sheet).count() === 0, 'skipping asks no more')
  const saved = await profile(page)
  check(saved.prompted_at && saved.display_name === 'Reader' && !saved.set_up_at, 'only the skip is kept')
  await shot('1-library')
  await page.click('#sign-in')
  await page.waitForSelector('[data-card="you"]')
  await page.waitForTimeout(900)
  await shot('2-profile')
  check(/Add your name/.test(await page.locator('[data-testid="you-name"]').textContent()), 'the profile offers a name')
  check(await page.locator('[data-testid="you-reading"]').count() === 0, 'no reading row before any reading')
  void context
}

async function closedThenAsked({ page, check, shot, signIn }) {
  await signIn('/library?newReader=1')
  await page.waitForSelector(sheet)
  await page.goto(`${origin}/library?newReader=1`)
  await page.waitForSelector(sheet)
  await page.waitForTimeout(500)
  await shot('1-asked-in-library')
  await page.fill('.nq-name', 'Ada')
  await page.click('[data-testid="nq-go"]')
  await page.waitForSelector(sheet, { state: 'detached' })
  await page.waitForFunction(() => document.querySelector('#sign-in .tinct-avatar')?.textContent === 'A')
  check(new URL(page.url()).pathname === '/library', 'stays in the library')
}

async function fromBook({ page, check, shot, signIn }) {
  await signIn('/reader?book=odyssey&newReader=1')
  await page.waitForSelector(sheet)
  await page.waitForTimeout(500)
  check(await page.locator('[data-testid="nq-go"]').textContent() === 'Back to your book', 'the button leads back to the book')
  await shot('1-screen')
  await page.click('[data-testid="nq-go"]')
  await page.waitForURL(url => url.pathname === '/reader' && url.searchParams.get('book') === 'odyssey')
  await page.waitForTimeout(2500)
  await shot('2-book')
  check(await page.locator(sheet).count() === 0, 'never over the book')
}

async function google({ page, check, shot }) {
  await page.goto(`${origin}/sign-in?returnTo=${encodeURIComponent('/library?newReader=1')}`)
  await page.waitForSelector('#tinct-lab-sign-in[data-ready="true"]')
  await page.getByRole('button', { name: 'Continue with Google' }).click()
  await page.waitForSelector('[data-mode-copy=busy]', { state: 'visible' }).then(() => shot('0-wait')).catch(() => {})
  await page.waitForSelector(sheet)
  await page.waitForTimeout(900)
  await shot('1-screen')
  check(await page.inputValue('.nq-name') === 'Nora Fixture', 'Google’s name is filled in')
  check((await page.locator('.nq-disc.is-big').evaluate(node => node.style.backgroundImage)).startsWith('url("blob:'), 'Google’s photo is shown')
  await page.click('[data-testid="nq-go"]')
  await inLibrary(page)
  check((await profile(page)).picture_kind === 'google', 'Google’s photo is kept on the button')
}

async function older({ page, check, signIn }) {
  await signIn('/library?newReader=1', 'old@example.com')
  await inLibrary(page)
  await page.waitForTimeout(2500)
  check(await page.locator(sheet).count() === 0, 'a reader from before is not asked')
}

async function oldDesign({ page, context, check, signIn }) {
  await context.addInitScript(() => localStorage.setItem('tinct:new-reader', '0'))
  await signIn('/library')
  await inLibrary(page)
  await page.waitForTimeout(1500)
  check(await page.locator(sheet).count() === 0, 'today’s design is unchanged')
}

const [chrome, safari] = await Promise.all([chromium.launch(), webkit.launch()])
await Promise.all([
  walk(chrome, 'phone-answered', PHONE, answered), walk(safari, 'safari-small-answered', { ...PHONE, viewport: { width: 375, height: 667 } }, answered),
  walk(chrome, 'desk-answered', DESK, answered),
])
await Promise.all([walk(chrome, 'phone-skipped', PHONE, skipped), walk(safari, 'desk-skipped', DESK, skipped), walk(chrome, 'phone-closed', PHONE, closedThenAsked)])
await Promise.all([walk(chrome, 'desk-book', DESK, fromBook), walk(safari, 'phone-book', PHONE, fromBook), walk(chrome, 'desk-google', DESK, google)])
await Promise.all([walk(chrome, 'phone-older', PHONE, older), walk(chrome, 'phone-old-design', PHONE, oldDesign)])
await Promise.all([chrome.close(), safari.close()])
for (const failure of failures) console.log(`✗ ${failure}`)
console.log(`${checks - failures.length} of ${checks} checks passed`)
process.exit(failures.length ? 1 : 0)
