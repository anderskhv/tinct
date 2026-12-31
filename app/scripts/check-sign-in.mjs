import { chromium, webkit } from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { markInternal } from './lib/internalTraffic.cjs'
import { trackPending, probeStalled } from './lib/bootStallProbe.mjs'

const live = process.env.AUTH_LIVE === '1'
// Live: the deployed Worker at TINCT_ORIGIN (production, or the staging rehearsal before it).
const origin = live ? (process.env.TINCT_ORIGIN || 'https://tinct.app').replace(/\/+$/, '') : 'https://tinct.app'
const output = 'artifacts/sign-in'
await fs.mkdir(output, { recursive: true })
const results = []
const user = { id: '00000000-0000-4000-8000-000000000001', email: 'fixture@example.com',
  aud: 'authenticated', role: 'authenticated', created_at: '2026-09-29T17:00:00Z',
  last_sign_in_at: '2026-09-29T17:00:01Z', email_confirmed_at: '2026-09-29T17:00:01Z', app_metadata: { provider: 'google', providers: ['google'] }, user_metadata: {}, identities: [] }
const sessionFor = reader => {
  const exp = Math.floor(Date.now() / 1000) + 3600
  const token = [Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url'), Buffer.from(JSON.stringify({ sub: reader.id, exp, role: 'authenticated' })).toString('base64url'), 'fixture-only'].join('.')
  return { access_token: token, refresh_token: 'fixture-refresh', token_type: 'bearer', expires_in: 3600, expires_at: exp, user: reader }
}
for (const [engine, type] of Object.entries({ chromium, webkit })) {
  const browser = await markInternal(await type.launch({ headless: true, ...(engine === 'chromium' ? { args: ['--mute-audio'] } : {}) }))
  try {
    for (const [size, width, height] of [['phone', 390, 844], ['desktop', 1440, 900]]) {
      for (const test of ['signed-out', 'new-google', 'returning-google', 'email-confirmed', 'password-reset', 'email-code']) {
        const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block' })
        try {
          const page = await context.newPage()
          const boot = trackPending(page)
          const errors = [], assets = [], pending = new Map()
          page.on('request', request => pending.set(request, { path: new URL(request.url()).pathname, type: request.resourceType(), started: Date.now() }))
          page.on('response', response => {
            const record = pending.get(response.request())
            if (record) Object.assign(record, { status: response.status(), responseAtMs: Date.now() - record.started,
              contentType: response.headers()['content-type'], ray: response.headers()['cf-ray'] })
          })
          page.on('requestfinished', request => pending.delete(request))
          page.on('requestfailed', request => pending.delete(request))
          page.on('pageerror', error => errors.push(error.message))
          const otpBodies = []
          const fixtureUser = test === 'returning-google' || test === 'email-confirmed' ? { ...user, created_at: '2026-01-01T00:00:00Z' } : user
          const session = test === 'signed-out' || test === 'email-code' ? null : sessionFor(fixtureUser)
          // A new reader by email code (onboarding v3): the code is entered three minutes after it was sent.
          const codeUser = { ...user, app_metadata: { provider: 'email', providers: ['email'] }, last_sign_in_at: '2026-09-29T17:03:00Z' }
          await page.addInitScript(session => {
            if (session) localStorage.setItem('sb-yazjyiqsxjystvpkyouk-auth-token', JSON.stringify(session))
            HTMLMediaElement.prototype.play = async function () { this.muted = true }
            if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = async () => { throw Error('Microphone disabled in auth acceptance') }
          }, session)
          await page.route('**/*', async route => {
            const request = route.request(), url = new URL(request.url())
            // No real accounts, emails, API writes or providers are contacted.
            if (url.hostname.endsWith('.supabase.co') && url.pathname.endsWith('/auth/v1/otp')) { otpBodies.push(request.postDataJSON()); return route.fulfill({ json: {} }) }
            if (url.hostname.endsWith('.supabase.co') && url.pathname.endsWith('/auth/v1/verify')) return route.fulfill({ json: sessionFor(codeUser) })
            if (url.hostname.endsWith('.supabase.co')) return route.fulfill({ json: test === 'email-code' ? null : fixtureUser })
            if (request.method() !== 'GET' || url.origin !== origin || url.pathname.startsWith('/api/')) return route.abort()
            if (url.pathname === '/reader') return route.fulfill({ contentType: 'text/html', body: '<p data-auth-destination>Book preserved</p>' })
            if (url.pathname.startsWith('/assets/')) assets.push(url.pathname)
            if (live) return route.continue()
            const relative = url.pathname === '/sign-in' || url.pathname === '/sign-in/' ? '/lab/sign-in/index.html' : url.pathname
            const file = path.resolve('dist', '.' + relative)
            if (!file.startsWith(path.resolve('dist') + '/')) return route.abort()
            try { return await route.fulfill({ path: file }) } catch { return route.abort() }
          })
          const reportNavigationFailure = async error => {
            // Navigation failures used to escape before any evidence was saved.
            // Only fixture state and paths are recorded; never request headers/tokens.
            const state = await page.evaluate(() => ({ url: location.href, title: document.title, readyState: document.readyState,
              authReady: document.querySelector('#tinct-lab-sign-in')?.getAttribute('data-ready') })).catch(() => null)
            const failure = { engine, size, test, errors, state,
              pending: [...pending.values()].map(({ started, ...request }) => ({ ...request, elapsedMs: Date.now() - started })) }
            console.log('AUTH_NAV_FAILURE ' + JSON.stringify(failure))
            await fs.writeFile(output + '/' + engine + '-' + size + '-' + test + '-navigation.json', JSON.stringify(failure, null, 2))
            await page.screenshot({ path: output + '/' + engine + '-' + size + '-' + test + '-navigation.png', timeout: 5000 }).catch(() => {})
            throw error
          }
          const callback = test === 'email-confirmed' ? 'signup' : 'oauth'
          const query = test === 'signed-out' || test === 'email-code' ? '' : test === 'password-reset' ? '&mode=reset' : '&callback=' + callback
          await page.goto(origin + '/sign-in?returnTo=%2Freader%3Fbook%3Dbible%23p12' + query, { waitUntil: 'domcontentloaded' }).catch(reportNavigationFailure)
          // One step (Anders, 24 Nov 2026): a new reader goes straight back to the book as a returning one does,
          // with no profile step and no welcome card.
          if (test === 'returning-google' || test === 'new-google' || test === 'email-confirmed') {
            await page.waitForURL('**/reader?book=bible#p12')
            assert.equal(await page.locator('[data-auth-destination]').count(), 1)
          } else {
            try {
              await page.waitForFunction(() => document.querySelector('#tinct-lab-sign-in')?.dataset.ready === 'true')
            } catch (error) {
              console.error('BOOT_STALL ' + JSON.stringify({ engine, size, test, url: page.url(), probes: await probeStalled(boot.pending) }))
              throw error
            }
            const root = page.locator('#tinct-lab-sign-in')
            // Live before a release (navigation-diagnostic on a PR): production may not have the code screen yet.
            if (test === 'email-code' && live && await page.locator('[data-code-input]').count() === 0) {
              console.log('AUTH_SKIP ' + JSON.stringify({ engine, size, test, reason: 'live page has no email code yet' }))
              continue
            }
            // The reading-email line above Continue with email (Anders, 24 Dec 2026; above Google before): unticked, one line, its words toggle it.
            // Live before a release, production may not have it yet.
            const consentBox = page.getByRole('checkbox', { name: 'Email me about my reading and next books' })
            const consentShown = (test === 'signed-out' || test === 'email-code') && await consentBox.count() === 1
            if ((test === 'signed-out' || test === 'email-code') && !consentShown) {
              assert(live, 'the sign-up consent line is missing')
              console.log('AUTH_SKIP ' + JSON.stringify({ engine, size, test, reason: 'live page has no sign-up consent line yet' }))
            }
            if (test === 'signed-out' && consentShown) {
              assert.equal(await consentBox.isChecked(), false)
              const line = await page.locator('[data-email-optin-field]').evaluate(node => {
                const range = document.createRange(); range.selectNodeContents(node.querySelector('span'))
                const submit = document.querySelector('[data-auth-submit]').getBoundingClientRect()
                return { lines: new Set([...range.getClientRects()].map(rect => Math.round(rect.top))).size, above: node.getBoundingClientRect().bottom <= submit.top }
              })
              assert.deepEqual(line, { lines: 1, above: true })
              await page.getByText('Email me about my reading and next books').click()
              assert.equal(await consentBox.isChecked(), true)
              await page.getByText('Email me about my reading and next books').click()
              assert.equal(await consentBox.isChecked(), false)
            }
            if (test === 'email-code') {
              // Keep your place: the Terms line for every way in, then one email field and the code.
              assert.equal(await page.locator('[data-auth-legal]:visible').count(), 1)
              // Ticked: the new account's metadata carries the consent (supabase/migrations/20261002_privacy_consent.sql).
              if (consentShown) await consentBox.check()
              await page.getByLabel('Email address').fill('new@example.com')
              await page.getByRole('button', { name: 'Continue with email' }).click()
              await page.waitForFunction(() => document.querySelector('#tinct-lab-sign-in')?.dataset.mode === 'code')
              assert.equal(await page.locator('[data-code-email]').innerText(), 'new@example.com')
              if (consentShown) assert.deepEqual([otpBodies[0]?.data?.email_opt_in, otpBodies[0]?.data?.email_consent_version], [true, '2026-10-07'])
              assert.equal(await page.locator('[data-code-input]').getAttribute('autocomplete'), 'one-time-code')
              const boxes = await page.locator('.auth-code-box').evaluateAll(nodes => nodes.map(node => { const r = node.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)] }))
              assert.equal(boxes.length, 6)
              assert(boxes.every(([w, h]) => w >= 36 && h >= 44), JSON.stringify(boxes))
              await page.screenshot({ path: output + '/' + engine + '-' + size + '-code.png' })
              await page.locator('[data-code-input]').pressSequentially('123456')
              await page.waitForURL('**/reader?book=bible#p12')
              assert.equal(await page.locator('[data-auth-destination]').count(), 1)
            }
            const expected = test === 'signed-out' ? 'signin' : test === 'password-reset' ? 'reset' : null
            if (expected === 'signin') await page.screenshot({ path: output + '/' + engine + '-' + size + '-sheet.png' })
            if (expected) {
              assert.equal(await root.getAttribute('data-mode'), expected)
              assert.equal(await page.locator('[data-oauth="apple"]:visible').count(), 0)
              assert.equal(await page.locator('[data-oauth="github"]:visible').count(), 0)
            }
            if (expected === 'signin') assert.equal(await page.getByRole('button', { name: 'Continue with Google' }).count(), 1)
          }
          assert.deepEqual(errors, [])
          const result = { engine, size, test, live, passed: true, assets: [...new Set(assets)] }
          results.push(result)
          console.log('AUTH_ACCEPTANCE ' + JSON.stringify(result))
        } finally { await context.close() }
      }
    }
  } finally { await browser.close() }
}
await fs.writeFile(output + '/results.json', JSON.stringify(results, null, 2))
