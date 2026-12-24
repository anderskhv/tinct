#!/usr/bin/env node
/**
 * Typesetting of plays and set-apart lines in the new reader (owner round, 16 Dec 2026; books audit R1, R2, R4, R5, R8),
 * on the desktop spread and the phone, against the state page (scripts/reader-states/serve.mjs):
 *   node scripts/check-new-reader-typeset-plays.mjs [--base http://127.0.0.1:3210/reader]
 *  - R1: a play that is not the registry's Shakespeare (Faust, Part One) sets its speaker's label on its own line.
 *  - R2: a bracketed stage direction is italic with no first-line indent (Hamlet and Faust).
 *  - R4, R5, R8: a heading-like line is ragged; a byline stays in the book face (no mono); a line of kind "line" is
 *    ragged, with a hanging indent only on the spread. These kinds come only with added books, so each is tried on a paragraph the page
 *    paints, given the class the reader gives that kind.
 */
import { chromium } from '@playwright/test'
import { existsSync } from 'node:fs'

const args = process.argv.slice(2)
const at = args.indexOf('--base')
const base = at >= 0 && args[at + 1] ? args[at + 1] : 'http://127.0.0.1:3210/reader'
const executablePath = process.env.PW_CHROMIUM || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined)
const browser = await chromium.launch({ headless: true, args: ['--mute-audio'], executablePath })
let failed = 0, passed = 0
const check = (label, ok, detail = '') => { if (ok) { passed += 1; console.log(`ok   ${label}`) } else { failed += 1; console.log(`FAIL ${label} ${detail}`) } }

const sizes = [{ name: 'spread', layout: 'spread', w: 1440, h: 900 }, { name: 'phone', layout: 'phone', w: 390, h: 844 }]
const plays = [{ book: 'hamlet', edition: 'original-en', chapter: 1 }, { book: 'faust-part-1', edition: 'original-en', chapter: 2 }]

for (const size of sizes) for (const play of plays) {
  const context = await browser.newContext({ viewport: { width: size.w, height: size.h }, serviceWorkers: 'block', locale: 'en-US', timezoneId: 'UTC', hasTouch: size.layout === 'phone' })
  await context.route('**/api/**', route => route.fulfill({ status: 404, body: '{}' }))
  await context.route(/\/reader\?state=F345/, async route => {
    const response = await route.fetch()
    const body = (await response.text()).replace(/window\.__tinctFixture = (\{.*?\})<\/script>/, (match, json) => {
      const fixture = JSON.parse(json)
      Object.assign(fixture, { book: play.book, layout: size.layout, edition: play.edition, chapter: play.chapter, viewport: { width: size.w, height: size.h, scale: 1 } })
      Object.assign(fixture.resolved, { edition: play.edition, chapter: play.chapter })
      return `window.__tinctFixture = ${JSON.stringify(fixture)}</script>`
    })
    await route.fulfill({ response, body })
  })
  const page = await context.newPage()
  await page.goto(`${base}?state=F345`)
  await page.waitForFunction(() => document.documentElement.dataset.stateReady === 'true' || document.documentElement.dataset.stateError, null, { timeout: 60000 })
  await page.waitForTimeout(2500)
  const m = await page.evaluate(() => {
    const root = document.querySelector('.lab')
    const lines = [...document.querySelectorAll('.lab-hearing-line')].filter(el => !el.closest('[aria-hidden="true"]'))
    const stage = lines.find(el => el.classList.contains('is-stage-direction'))
    const speaker = [...document.querySelectorAll('.lab-verse-speaker')].find(el => !el.closest('[aria-hidden="true"]'))
    const style = el => el && getComputedStyle(el)
    // Paragraph kinds that only added books record: the class the reader gives each, on a painted line.
    const sample = lines.find(el => !el.classList.contains('is-stage-direction') && (el.textContent || '').length > 60)
    const tryClass = (name, extra) => {
      if (!sample) return null
      const copy = sample.cloneNode(true)
      copy.classList.add(...name.split(' '))
      sample.after(copy)
      const css = getComputedStyle(copy)
      const out = { align: css.textAlign, indent: css.textIndent, pad: css.paddingLeft, family: extra ? getComputedStyle(copy.querySelector('span') || copy).fontFamily : '' }
      copy.remove()
      return out
    }
    return {
      shakespeareAttr: root.getAttribute('data-shakespeare'),
      stage: stage ? { italic: style(stage).fontStyle, indent: style(stage).textIndent, text: stage.textContent.slice(0, 30) } : null,
      speaker: speaker ? { display: style(speaker).display } : null,
      loose: tryClass('is-loose-heading'),
      line: tryClass('is-kind-line'),
      byline: tryClass('is-kind-byline', true),
    }
  })
  await context.close()
  const label = `${size.name}, ${play.book}`
  check(`${label}: a stage direction is italic with no indent`, m.stage && m.stage.italic === 'italic' && parseFloat(m.stage.indent) === 0, JSON.stringify(m.stage))
  if (play.book === 'faust-part-1') check(`${label}: the speaker's label stands on its own line`, m.speaker && m.speaker.display === 'block', JSON.stringify([m.shakespeareAttr, m.speaker]))
  check(`${label}: a heading-like line is not justified`, m.loose && m.loose.align === 'left', JSON.stringify(m.loose))
  const flush = size.layout === 'phone'
  check(`${label}: ragged verse wraps ${flush ? 'flush' : 'with a hanging indent'}`, m.line && m.line.align === 'left' &&
    (flush ? parseFloat(m.line.indent) === 0 && parseFloat(m.line.pad) === 0
      : parseFloat(m.line.indent) < 0 && parseFloat(m.line.pad) > 0), JSON.stringify(m.line))
  check(`${label}: a byline is in the book face, not mono`, m.byline && !/mono|courier|plex/i.test(m.byline.family), JSON.stringify(m.byline))
}
await browser.close()
console.log(`${passed} of ${passed + failed} checks passed`)
process.exit(failed ? 1 : 0)
