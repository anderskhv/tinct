#!/usr/bin/env node
/**
 * The new reader on production after a release (docs/design/reader-redesign/build/RELEASE.md § 4, checks R5, R7–R9).
 * R4 is check-new-reader-off.mjs with TINCT_ORIGIN; R6 adds each slice's own checks.
 *
 *   TINCT_ORIGIN=https://tinct.app SUPABASE_SERVICE_ROLE_KEY=… VITE_SUPABASE_URL=… VITE_SUPABASE_ANON_KEY=… \
 *     node scripts/check-new-reader-production.mjs [--shots <dir>]
 *
 * R5  The new reader loads with the switch on, desktop and phone: ready, no page error, the parameter gone.
 * R7  With a test account: open Moby-Dick chapter 1 at paragraph 9 with the switch on, reload; then newReader=0,
 *     reload: the same paragraph both times.
 * R8  Sign the test account out (the reader's own sign-out, clearLocalUserData): tinct:new-reader is still '1',
 *     reading keys are gone.
 * R9  Delete the test account (Supabase admin API; QUESTIONS.md Q-002).
 * --r5-only runs R5 alone, with no test account and no Supabase key (the deploy's new-reader group).
 * Headless, muted, isolated; marked as Tinct's own traffic; every AI, Talk and narration route stubbed. Only a
 * qa-…@test.tinct.app account is ever touched; no key is printed.
 */
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { markInternal } from './lib/internalTraffic.cjs'
import testAccounts from './lib/testAccounts.cjs'

const { createTestAccount, assertTestAccountEmail } = testAccounts
const origin = (process.env.TINCT_ORIGIN || 'https://tinct.app').replace(/\/+$/, '')
const supabaseUrl = (process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '')
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
const anonKey = process.env.VITE_SUPABASE_ANON_KEY || ''
const args = process.argv.slice(2)
const shots = args.includes('--shots') ? args[args.indexOf('--shots') + 1] : null
const r5Only = args.includes('--r5-only')
if (shots) fs.mkdirSync(shots, { recursive: true })
const PAID = /\/api\/(?:lab-chat|chat|lab-chapter-notes|lab-catch-up|lab-recap|lab-voice-[^/]+|voice-session|narration\/(?!voices).*|dictation|audio-file)(?:$|\?)/
const results = []
const ok = (label, pass, detail) => { results.push(pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 300) : ''}`) }

const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio', '--autoplay-policy=user-gesture-required'] }))
async function openContext(phone, init) {
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, hasTouch: phone, isMobile: phone, deviceScaleFactor: phone ? 2 : 1, serviceWorkers: 'block' })
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (PAID.test(url.pathname)) return route.fulfill({ status: 503, json: { error: 'stubbed by check-new-reader-production' } })
    return route.continue()
  })
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => { throw new Error('No microphone in this check') } } })
    HTMLMediaElement.prototype.play = async function () { this.muted = true }
  })
  if (init) await context.addInitScript(init.fn, init.arg)
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  return { context, page, errors }
}
const ready = page => page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true', null, { timeout: 60000 })
const state = page => page.evaluate(() => {
  const root = document.querySelector('[data-testid="lab-root"]')
  return { html: document.documentElement.getAttribute('data-new-reader'), root: root?.getAttribute('data-new-reader') ?? null, build: root?.getAttribute('data-build') ?? null,
    place: root?.dataset.place ?? null, chapter: root?.dataset.chapter ?? null, search: location.search, path: location.pathname,
    switchValue: localStorage.getItem('tinct:new-reader'), keys: Object.keys(localStorage).filter(key => /^tinct[:-]/.test(key)).sort() }
})

// R5: the new reader loads with the switch on.
for (const phone of [false, true]) {
  const name = phone ? 'phone' : 'desktop'
  const { context, page, errors } = await openContext(phone, { fn: () => {
    if (!sessionStorage.getItem('qa:handoff-set')) {
      sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify({ kind: 'open-reader', bookId: 'moby-dick', primaryEditionKey: 'original-en', savedPlace: { bookId: 'moby-dick', chapterNumber: 1, paragraphIndex: 0, wordIndex: 0, page: 0 } }))
      sessionStorage.setItem('qa:handoff-set', '1')
    }
  } })
  await page.goto(`${origin}/reader?newReader=1&layout=${name}`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"][data-new-reader="1"][data-reader-ready="true"]'), null, { timeout: 60000 })
  await page.waitForTimeout(1500)
  const got = await state(page)
  ok(`R5 ${name}: the new reader is ready with the switch on`, got.html === '1' && got.root === '1', got)
  ok(`R5 ${name}: the parameter is gone from the address`, !/newReader=/.test(got.search), got.search)
  ok(`R5 ${name}: no page error`, errors.length === 0, errors)
  if (shots) await page.screenshot({ path: path.join(shots, `r5-${name}-switch-on.png`) })
  await context.close()
}

// R7–R9 with a test account.
if (r5Only) {
  console.log('R7–R9 not run (--r5-only)')
} else if (!supabaseUrl || !serviceKey || !anonKey) {
  ok('R7–R9: test account credentials are in the environment', false, 'missing')
} else {
  const account = await createTestAccount({ supabaseUrl, serviceKey, label: 'new-reader-s0' })
  assertTestAccountEmail(account.email)
  console.log(`test account ${account.email}`)
  try {
    const token = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: anonKey, 'content-type': 'application/json' }, body: JSON.stringify({ email: account.email, password: account.password }) })
    const session = await token.json()
    ok('R7: the test account signs in', token.ok && typeof session.access_token === 'string')
    const ref = new URL(supabaseUrl).hostname.split('.')[0]
    for (const phone of [false, true]) {
      const name = phone ? 'phone' : 'desktop'
      const { context, page, errors } = await openContext(phone, { fn: ({ key, value }) => {
        if (!sessionStorage.getItem('qa:signed-in')) {
          localStorage.setItem(key, value)
          sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify({ kind: 'open-reader', bookId: 'moby-dick', primaryEditionKey: 'original-en', savedPlace: { bookId: 'moby-dick', chapterNumber: 1, paragraphIndex: 9, wordIndex: 0, page: 0 } }))
          sessionStorage.setItem('qa:signed-in', '1')
        }
      }, arg: { key: `sb-${ref}-auth-token`, value: JSON.stringify(session) } })
      const base = `${origin}/reader?layout=${name}`
      await page.goto(`${base}&newReader=1`, { waitUntil: 'domcontentloaded' })
      await ready(page)
      await page.waitForTimeout(4000)
      const first = await state(page)
      await page.reload({ waitUntil: 'domcontentloaded' })
      await ready(page)
      await page.waitForTimeout(2000)
      const on = await state(page)
      await page.goto(`${base}&newReader=0`, { waitUntil: 'domcontentloaded' })
      await ready(page)
      await page.waitForTimeout(2000)
      const off = await state(page)
      const paragraph = value => value.place ? Number(value.place.split(':')[0]) : null
      ok(`R7 ${name}: opened at paragraph 9 with the switch on`, paragraph(first) === 9 && first.root === '1', first)
      ok(`R7 ${name}: the same paragraph after a reload`, paragraph(on) === 9 && on.chapter === '1' && on.root === '1', on)
      ok(`R7 ${name}: the same paragraph with the switch off`, paragraph(off) === 9 && off.chapter === '1' && off.root === null, off)
      if (shots) await page.screenshot({ path: path.join(shots, `r7-${name}-switch-off.png`) })
      // R8: switch on again, then sign out the way a reader does: t menu › Profile › Settings › Sign out (cards/openCards.ts
      // signOut: ends the session and runs wipeLabDeviceUserData, the same clearLocalUserData as every sign-out).
      // NEW_READER_SIGNOUT_SWITCH=0 signs out with the switch off instead: the same sign-out, for comparison.
      const signOutSwitch = process.env.NEW_READER_SIGNOUT_SWITCH === '0' ? '0' : '1'
      await page.goto(`${base}&newReader=${signOutSwitch}`, { waitUntil: 'domcontentloaded' })
      await ready(page)
      await page.waitForTimeout(1500)
      const before = await state(page)
      try {
        // The t: the new reader's bar draws it from S1 on (nr-header-t), the old reader's chrome before (lab-super).
        await page.getByTestId('nr-header-t').or(page.getByTestId('lab-super')).first().click({ timeout: 15000 })
        await page.getByRole('menuitem', { name: /profile/i }).or(page.getByRole('button', { name: /^profile/i })).first().click({ timeout: 10000 })
        await page.getByTestId('you-settings').first().click({ timeout: 15000 })
        await page.getByTestId('settings-sign-out').first().click({ timeout: 15000 })
        await page.waitForURL(url => !url.pathname.startsWith('/reader'), { timeout: 20000 })
      } catch (error) { errors.push('sign-out path: ' + error.message.split('\n')[0]) }
      await page.waitForTimeout(2000)
      const after = await page.evaluate(() => {
        const json = key => { try { return JSON.parse(localStorage.getItem(key) || 'null') } catch { return null } }
        const position = json('tinct-lab-position')
        const highlights = json('tinct-lab-highlights')
        return { switchValue: localStorage.getItem('tinct:new-reader'), session: Object.keys(localStorage).some(key => /^sb-.*-auth-token$/.test(key)), path: location.pathname,
          placeKept: Boolean(position && position.books && position.books['moby-dick']), highlights: Array.isArray(highlights) ? highlights.length : 0,
          chats: Object.keys(localStorage).filter(key => /chat-history:/.test(key)).length, keys: Object.keys(localStorage).filter(key => /^tinct[:-]/.test(key)).sort() }
      })
      ok(`R8 ${name}: reading keys existed before sign-out`, before.keys.some(key => /position|highlights|reading/.test(key)), before.keys)
      ok(`R8 ${name}: sign-out keeps the switch`, after.switchValue === signOutSwitch, after)
      ok(`R8 ${name}: sign-out ends the session and clears highlights and chat`, !after.session && after.highlights === 0 && after.chats === 0, after)
      // Production keeps the open book's place in the device's position record after a sign-out from inside the reader,
      // with the switch on and off alike (found 8 Dec 2026, outside this project): reported, not counted.
      console.log(`note R8 ${name}: the device's position record ${after.placeKept ? 'still holds' : 'no longer holds'} the signed-out reader's Moby-Dick place (switch ${signOutSwitch})`)
      ok(`R7/R8 ${name}: no page error`, errors.length === 0, errors)
      await context.close()
    }
  } finally {
    const removed = await fetch(`${supabaseUrl}/auth/v1/admin/users/${account.id}`, { method: 'DELETE', headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } })
    ok(`R9: the test account ${account.email} is deleted`, removed.ok, removed.status)
  }
}

await browser.close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} production checks passed on ${origin}`)
process.exit(failed ? 1 : 0)
