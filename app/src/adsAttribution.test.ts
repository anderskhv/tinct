// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildAnalyticsRows, FUNNEL_EVENT_NAMES } from './worker/routes/events'

// Google Ads brief (Anders, 10 Dec 2026): the campaign "nofear-shakespeare" lands on /read/{play}/act-X-scene-Y,
// /read/{play} and /shakespeare with this suffix, plus Google's gclid. Its results are read from Tinct's own
// analytics_events: a landing's row must carry payload.attribution.last_touch.utm_term.
;(globalThis as { __tinctSceneNoStart?: boolean }).__tinctSceneNoStart = true
;(globalThis as { __tinctLandingNoStart?: boolean }).__tinctLandingNoStart = true
const { startScenePage } = await import('./seo/scenePageClient')
const { renderScenePage } = await import('./seo/scenePages')
const { startLandingPage } = await import('./seo/landingPageClient')

const SUFFIX = '?utm_source=google&utm_medium=cpc&utm_campaign=nofear-shakespeare&utm_term=no+fear+shakespeare+hamlet&utm_content=1234-5678&gclid=EAIaIQobChMI'

/** The ad's landing at `path`: location as the browser has it, and every /api/events body the page sends. */
function land(path: string): string[] {
  const sent: string[] = []
  window.history.replaceState(null, '', path + SUFFIX)
  vi.stubGlobal('location', { ...window.location, pathname: path, search: SUFFIX, hostname: 'tinct.app', origin: 'https://tinct.app', assign: vi.fn() })
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init: { body: string }) => { sent.push(init.body); return new Response(null, { status: 204 }) }))
  Object.defineProperty(navigator, 'sendBeacon', { value: undefined, configurable: true })
  return sent
}

/** What the Worker would insert for those bodies. */
function rows(sent: string[]) {
  return sent.flatMap(body => buildAnalyticsRows(JSON.parse(body), 'test-agent', null) ?? [])
}

beforeEach(() => { localStorage.clear(); sessionStorage.clear() })
afterEach(() => { vi.unstubAllGlobals() })

describe('a Google Ads landing is recorded with its keyword (item 1)', () => {
  it('on a static scene page (/read/hamlet/act-1-scene-5)', () => {
    const hamlet = JSON.parse(readFileSync('public/data/editions/hamlet-modern-en.json', 'utf8'))
    const page = renderScenePage({ book: { id: 'hamlet', title: 'Hamlet', author: 'William Shakespeare' }, chapters: hamlet.chapters, chapterNumber: 5, original: null })
    document.documentElement.innerHTML = page.html.replace(/^<!doctype html>\s*<html[^>]*>/i, '').replace(/<\/html>\s*$/, '')
    const sent = land('/read/hamlet/act-1-scene-5')
    startScenePage()
    const pageview = rows(sent).find(row => row.event_type === 'pageview')!
    expect(pageview.path).toBe('/read/hamlet/act-1-scene-5')
    expect(pageview.payload).toMatchObject({ surface: 'scene', book: 'hamlet', chapter: 5 })
    const touch = (pageview.payload.attribution as { last_touch: Record<string, string> }).last_touch
    expect(touch).toMatchObject({ utm_campaign: 'nofear-shakespeare', utm_term: 'no fear shakespeare hamlet', utm_content: '1234-5678', gclid: 'EAIaIQobChMI' })
  })

  it('on /shakespeare, which sent nothing before (landingPageClient.ts), and its play links keep the tags', () => {
    document.documentElement.innerHTML = '<body><a class="shk-title" href="/read/hamlet">Hamlet</a><a href="/about">About</a></body>'
    const sent = land('/shakespeare')
    startLandingPage(document)
    const pageview = rows(sent).find(row => row.event_type === 'pageview')!
    expect(pageview.path).toBe('/shakespeare')
    expect(pageview.payload.surface).toBe('page')
    expect((pageview.payload.attribution as { last_touch: Record<string, string> }).last_touch).toMatchObject({ utm_campaign: 'nofear-shakespeare', utm_term: 'no fear shakespeare hamlet', gclid: 'EAIaIQobChMI' })
    // The touch is kept on the device, so the play page and the reader after it carry it too.
    expect(JSON.parse(localStorage.getItem('tinct:last-touch')!)).toMatchObject({ utm_term: 'no fear shakespeare hamlet' })
    expect(document.querySelector('a.shk-title')!.getAttribute('href')).toContain('utm_campaign=nofear-shakespeare')
    expect(document.querySelector('a[href^="/about"]')!.getAttribute('href')).toBe('/about')
  })

  it('/shakespeare loads that script; the page\'s own script still calls nothing', () => {
    const build = readFileSync('scripts/seo/build-shakespeare.mjs', 'utf8')
    expect(build).toContain("analytics: versioned('/read/landing.js')")
    expect(readFileSync('scripts/seo/build-scene-pages.mjs', 'utf8')).toContain("'landing.js': await browserScript('src/seo/landingPageClient.ts', 'esm')")
  })
})

describe('the events behind the report (item 2)', () => {
  it('the Worker accepts ai_action, scene_view and the page surface', () => {
    expect(FUNNEL_EVENT_NAMES.has('ai_action')).toBe(true)
    expect(FUNNEL_EVENT_NAMES.has('scene_view')).toBe(true)
    const [row] = buildAnalyticsRows({ deviceId: 'device-1234', sessionId: 'session-1234', surface: 'page', events: [{ name: 'ai_action', props: { guest: true, feature: 'chat' } }] }, 'ua', null)!
    expect(row.payload).toMatchObject({ type: 'ai_action', guest: true, feature: 'chat', surface: 'page' })
  })
})

// 11 Dec 2026: a second campaign's touch replaced utm_campaign but kept the first campaign's keyword, ad and gclid.
describe('a new campaign touch does not inherit the older campaign\'s tags', () => {
  it('drops the older tags when the new touch has its own; a referrer-only visit keeps them', async () => {
    const { withoutOlderCampaign } = await import('./utils/attribution')
    const older = { utm_campaign: 'adult-classics', utm_term: 'odyssey', gclid: 'G-1', landing_path: '/library?book=odyssey', first_seen_at: 'x' }
    expect(withoutOlderCampaign(older, { utm_campaign: 'nofear-shakespeare' })).toEqual({ landing_path: '/library?book=odyssey', first_seen_at: 'x' })
    expect(withoutOlderCampaign(older, { landing_referrer: 'https://www.google.com/' })).toBe(older)
    expect(withoutOlderCampaign(null, { utm_campaign: 'nofear-shakespeare' })).toBeNull()
  })
})
