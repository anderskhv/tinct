// Sign-up page and the plan notes in a book (Anders, 24 Dec 2026), on the built site.
//   cd app && VITE_SUPABASE_URL=https://qa.supabase.co VITE_SUPABASE_ANON_KEY=qa VITE_AUDIO_BASE_URL=https://tinct.app npm run build
//   node scripts/check-plan-notes.mjs [--engine chromium|webkit] [--out <dir>]
// dist/ is served as https://tinct.app by interception; the account is mocked and nothing leaves the machine.
// Every note must appear, fit the screen, leave the page's words where they were, and not come back.
import playwright from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'

const arg = (name, fallback) => { const i = process.argv.indexOf(name); return i < 0 ? fallback : process.argv[i + 1] }
const engine = arg('--engine', 'chromium'), out = path.resolve(arg('--out', 'artifacts/plan-notes'))
await fs.mkdir(out, { recursive: true })
const origin = 'https://tinct.app', dist = path.resolve('dist'), DAY = 86_400_000, USER = '11111111-1111-4111-8111-111111111111'
const pages = { '/reader': 'app.html', '/library': 'lab/library_2/index.html', '/sign-in': 'lab/sign-in/index.html', '/about': 'about.html' }
const browser = await markInternal(await playwright[engine].launch({ headless: true, ...(engine === 'chromium' ? { args: ['--mute-audio'] } : {}) }))
const iso = ms => new Date(ms).toISOString()
const plans = {
  welcome: { created: 60_000, info: { premium: true, first_month_free_until: iso(Date.now() + 30 * DAY) } },
  ending: { created: 27 * DAY, info: { premium: true, first_month_free_until: iso(Date.now() + 3 * DAY) } },
  ended: { created: 33 * DAY, info: { premium: false, first_month_free_until: null, first_month_ended_at: iso(Date.now() - 3 * DAY) } },
  ask: { created: 90 * DAY, info: { premium: false, first_month_free_until: null, first_month_ended_at: iso(Date.now() - 60 * DAY) } },
  listen: { created: 90 * DAY, info: { premium: false, first_month_free_until: null, first_month_ended_at: iso(Date.now() - 60 * DAY) } },
}

async function open(size, plan) {
  const phone = size.width < 600
  const context = await browser.newContext({ viewport: size, serviceWorkers: 'block', deviceScaleFactor: 2, ...(phone ? { hasTouch: true, ...(engine === 'webkit' ? {} : { isMobile: true }) } : {}) })
  const prefs = { value: {}, rev: 1 }, errors = []
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url())
    const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: JSON.stringify(body) })
    if (url.hostname.endsWith('.supabase.co')) {
      if (request.method() === 'OPTIONS') return json({})
      if (url.pathname.endsWith('/user_data') && url.search.includes('preferences')) return json(request.headers().accept?.includes('object') ? prefs : [prefs])
      if (url.pathname.endsWith('/rpc/commit_user_data')) { const body = request.postDataJSON(); if (body.p_key === 'preferences') { prefs.value = body.p_value; prefs.rev += 1 } return json([{ applied: true, value: body.p_value, rev: prefs.rev }]) }
      return json([])
    }
    if (url.origin !== origin) return route.abort()
    if (url.pathname === '/qa-seed') return route.fulfill({ contentType: 'text/html', body: '<!doctype html>' })
    if (url.pathname === '/api/subscription-info') return json({ lifetime: false, subscription_status: null, intervals: ['month', 'year'], ...plan?.info })
    if (url.pathname === '/api/ai-allowance') return json({ enabled: true, usedFraction: plan?.info.premium ? 0 : 1, state: plan?.info.premium ? 'ok' : 'used_up', resetsAt: null, hasTopUp: false, hasAllowance: !!plan?.info.premium, topUps: [] })
    if (url.pathname === '/api/chat') return json({ error: 'allowance_used' }, 402)
    if (url.pathname.startsWith('/api/')) return json({}, 404)
    const file = path.resolve(dist, pages[url.pathname] ?? `.${url.pathname}`)
    if (file.startsWith(dist + '/')) try { if ((await fs.stat(file)).isFile()) return route.fulfill({ path: file, ...(pages[url.pathname] ? { contentType: 'text/html' } : {}) }) } catch { /* 404 */ }
    return route.fulfill({ status: 404, body: '' })
  })
  await context.addInitScript(() => { HTMLMediaElement.prototype.play = async function () { this.muted = true } })
  const page = await context.newPage()
  page.on('pageerror', error => errors.push(error.message))
  return { context, page, prefs, errors }
}

async function signIn(page, plan, reader) {
  await page.goto(origin + '/qa-seed')
  await page.evaluate(({ user, created, reader }) => {
    const now = Math.floor(Date.now() / 1000)
    for (const name of ['qa', 'fixture', 'yazjyiqsxjystvpkyouk']) localStorage.setItem(`sb-${name}-auth-token`, JSON.stringify({ access_token: 'qa', refresh_token: 'qa', token_type: 'bearer', expires_in: 360000, expires_at: now + 360000, user: { id: user, email: 'reader@example.com', aud: 'authenticated', created_at: new Date(Date.now() - created).toISOString(), user_metadata: {} } }))
    document.cookie = 'tinct_auth=1; path=/'
    if (reader === 'new') localStorage.setItem('tinct:new-reader', '1')
    localStorage.setItem('tinct-lab-position', JSON.stringify({ books: { frankenstein: { bookId: 'frankenstein', headerBook: 'Frankenstein', chapterNumber: 5, sequentialChapter: 5, paragraphIndex: 3, wordIndex: 0, updatedAt: Date.now() - 60000, deviceId: 'qa', rev: 1 } }, owner: user, deviceId: 'qa', lastSettledBookId: 'frankenstein', lastSettledAt: Date.now() - 60000, updatedAt: Date.now() - 60000 }))
  }, { user: USER, created: plan.created, reader })
}
const ready = page => page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true', null, { timeout: 30_000 })
/** The first words on screen and where they are. */
const words = page => page.evaluate(() => [...document.querySelectorAll('.lab-page-wrap [data-word-index]')].map(node => [node, node.getBoundingClientRect()])
  .filter(([, r]) => r.width && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth).slice(0, 60).map(([node, r]) => `${node.textContent}@${Math.round(r.left)},${Math.round(r.top)}`))

const failures = [], only = arg('--only', '')
async function noteCase(kind, reader, size, name, view = '') {
  const plan = plans[kind], label = `${engine}-${kind}-${reader}-${name}`
  if (only && !label.includes(only)) return
  const { context, page, prefs, errors } = await open(size, plan)
  try {
    await signIn(page, plan, reader)
    await page.goto(origin + '/reader?book=frankenstein' + (reader === 'new' ? '&sharedReader=1' : '') + view, { waitUntil: 'domcontentloaded' })
    await ready(page); await page.waitForTimeout(700)
    assert.equal(await page.evaluate(() => document.querySelectorAll('[data-new-reader="1"]').length > 0), reader === 'new', 'which reader')
    const before = await words(page)
    if (kind === 'listen') await page.getByTestId('lab-v2-play').or(page.getByTestId('lab-listen')).or(page.getByRole('button', { name: /^(Listen|Play)/ })).first().click()
    if (kind === 'ask') {
      await page.locator('[data-testid="lab-super"], [data-testid="nr-menu"], button[aria-label*="menu" i]').locator('visible=true').last().click({ timeout: 5000 })
      await page.getByText('Chat', { exact: true }).locator('visible=true').first().click({ timeout: 5000 })
      const field = page.locator('[data-testid="lab-ask-input"]:visible, [data-testid="nr-chat-input"]:visible').last()
      await field.fill('Why does he fear his work?', { timeout: 5000 }); await page.locator('[data-testid="lab-ask-send"]:visible, [data-testid="nr-chat-send"]:visible').last().click({ timeout: 5000 })
    }
    const note = page.getByTestId('plan-note')
    await note.waitFor({ timeout: 8000 }); await page.waitForTimeout(400)
    if (view) assert.match(await note.getAttribute('class'), /is-margin/, 'in the margin')
    const fit = await note.evaluate(node => { const r = node.getBoundingClientRect(); return { left: r.left, right: innerWidth - r.right, bottom: innerHeight - r.bottom, wide: node.scrollWidth - node.clientWidth, place: node.className } })
    await page.screenshot({ path: `${out}/${label}.png` })
    assert(fit.left >= 0 && fit.right >= 0 && fit.bottom >= 0 && fit.wide <= 0, 'fits: ' + JSON.stringify(fit))
    assert(before.length > 10, 'words were on screen')
    // Nothing of the page shows through the note.
    if (!view) assert(await note.evaluate(node => { const r = node.getBoundingClientRect(); return [.1, .5, .9].every(x => [.1, .5, .97].every(y => node.contains(document.elementFromPoint(r.left + r.width * x, r.top + r.height * y)))) }), 'on top')
    if (kind === 'ask') assert.match(await note.innerText(), /Why does he fear his work\?[\s\S]*Asking is part of Premium/)
    else assert.deepEqual(await words(page), before, 'no word moved')
    await page.waitForTimeout(1900)
    await note.getByTestId('plan-note-close').click()
    await note.waitFor({ state: 'detached' })
    if (kind !== 'ask') assert.deepEqual(await words(page), before, 'no word moved after closing')
    else { await page.waitForTimeout(300); await page.screenshot({ path: `${out}/${label}-after.png` }); assert(!/top up|AI credits|interrupted/i.test(await page.locator('body').innerText()), 'no top-up line on Free') }
    if (kind !== 'listen' && kind !== 'ask') {
      await page.waitForFunction(() => true); assert.deepEqual(prefs.value.planNotesSeen, [kind], 'the account knows')
      await page.reload({ waitUntil: 'domcontentloaded' }); await ready(page); await page.waitForTimeout(3000)
      assert.equal(await note.count(), 0, 'shown once')
    }
    assert.deepEqual(errors, [])
    console.log('PASS', label, fit.place)
  } catch (error) { failures.push(label); console.error('FAIL', label, String(error.message).slice(0, 600), errors); await page.screenshot({ path: `${out}/${label}-fail.png` }).catch(() => {}) }
  await context.close()
}
async function signUpCase(size, name) {
  if (only) return
  const { context, page, errors } = await open(size, null)
  try {
    for (const [id, query] of [['general', '?returnTo=%2Flibrary'], ['place', '?returnTo=%2Freader&from=save_place'], ['eink', '?returnTo=%2Flibrary&eink=1']]) {
      await page.goto(origin + '/sign-in' + query); await page.waitForFunction(() => document.querySelector('#tinct-lab-sign-in')?.dataset.ready === 'true'); await page.waitForTimeout(500)
      await page.screenshot({ path: `${out}/${engine}-signup-${id}-${name}.png` })
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, 'no sideways scroll')
      const submit = await page.getByRole('button', { name: 'Continue with email' }).boundingBox()
      if (id !== 'eink') assert(submit.y + submit.height <= size.height, 'the button is on the first screen')
      if (id === 'general') { await page.getByText('Use a password').click(); await page.waitForTimeout(150); await page.screenshot({ path: `${out}/${engine}-signup-password-${name}.png` }) }
    }
    await page.evaluate(() => localStorage.clear()); await page.goto(origin + '/about#pricing'); await page.waitForTimeout(500)
    await page.locator('#pricing').screenshot({ path: `${out}/${engine}-pricing-${name}.png` })
    assert.deepEqual(errors, [])
    console.log('PASS', engine, 'sign-up', name)
  } catch (error) { failures.push('signup-' + name); console.error('FAIL sign-up', name, error.message) }
  await context.close()
}
const phone = { width: 390, height: 760 }, desk = { width: 1440, height: 900 }
const jobs = [() => signUpCase(phone, 'phone'), () => signUpCase(desk, 'desk'), () => signUpCase({ width: 375, height: 620 }, 'small')]
for (const reader of ['old', 'new']) for (const kind of Object.keys(plans)) for (const [size, name] of [[phone, 'phone'], [desk, 'desk']]) jobs.push(() => noteCase(kind, reader, size, name))
for (const reader of ['old', 'new']) for (const kind of ['ending', 'listen']) jobs.push(() => noteCase(kind, reader, desk, 'margin', '&view=margin&sharedReader=1'))
await Promise.all([0, 1, 2].map(async () => { for (let job = jobs.shift(); job; job = jobs.shift()) await job() }))
await browser.close()
if (failures.length) { console.error('PLAN_NOTES_FAIL', failures.join(', ')); process.exit(1) }
