import { describe, expect, it, vi } from 'vitest'

const tracked: Array<[string, unknown]> = []
vi.mock('./utils/funnel', () => ({
  trackFunnel: (name: string, props?: unknown) => { tracked.push([name, props]) },
  trackFunnelOnce: (name: string, props?: unknown) => { tracked.push([name, props]) },
}))
const { gateLabAiAction, LAB_AI_ACTIONS_KEY, LAB_FREE_AI_ACTIONS } = await import('./lab/labAccountPrompt')
const { adsReport, adsCampaigns, landingPage, ADS_NOFEAR_CAMPAIGN } = await import('./utils/adsReport')
const { recordSignupAttribution, signupAttributionMetadata } = await import('./utils/signupAttribution')

function memory(seed: Record<string, string> = {}) {
  const map = new Map(Object.entries(seed))
  return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v) }, removeItem: (k: string) => { map.delete(k) } }
}

// Google Ads brief (Anders, 10 Dec 2026), item 2: every AI turn that goes through is an ai_action with the guest flag;
// the eleventh signed-out attempt is anon_limit_reached (the brief's guest_limit_hit).
describe('ai_action and the guest limit', () => {
  it('a guest turn, a member turn and the eleventh guest attempt', () => {
    tracked.length = 0
    const storage = memory()
    gateLabAiAction({ signedIn: false, storage, feature: 'chat' })
    gateLabAiAction({ signedIn: true, storage, feature: 'voice' })
    expect(tracked.filter(([name]) => name === 'ai_action')).toEqual([['ai_action', { guest: true, feature: 'chat' }], ['ai_action', { guest: false, feature: 'voice' }]])
    tracked.length = 0
    const used = memory({ [LAB_AI_ACTIONS_KEY]: String(LAB_FREE_AI_ACTIONS) })
    expect(gateLabAiAction({ signedIn: false, storage: used, feature: 'chat' }).allowed).toBe(false)
    expect(tracked).toEqual([['anon_limit_reached', { free_actions: 10 }]])
  })
})

describe('the account keeps the campaign that brought it (attr_* metadata)', () => {
  const touch = { utm_source: 'google', utm_medium: 'cpc', utm_campaign: 'nofear-shakespeare', utm_term: 'hamlet modern english', utm_content: '12-34', gclid: 'G1', landing_path: '/read/hamlet?utm_source=google', landing_referrer: 'https://www.google.com/', first_seen_at: '2026-12-10T10:00:00Z', last_seen_at: '2026-12-10T10:05:00Z' }

  it('the last touch, its tags, click id and landing only; nothing when the account has them already or there is no touch', () => {
    expect(signupAttributionMetadata({ first_touch: null, last_touch: touch }, {})).toEqual({
      attr_utm_source: 'google', attr_utm_medium: 'cpc', attr_utm_campaign: 'nofear-shakespeare', attr_utm_term: 'hamlet modern english',
      attr_utm_content: '12-34', attr_gclid: 'G1', attr_landing_path: '/read/hamlet?utm_source=google', attr_landing_referrer: 'https://www.google.com/',
    })
    expect(signupAttributionMetadata({ first_touch: touch, last_touch: null }, null)?.attr_utm_term).toBe('hamlet modern english')
    expect(signupAttributionMetadata({ first_touch: touch, last_touch: touch }, { attr_utm_source: 'newsletter' })).toBeNull()
    expect(signupAttributionMetadata({ first_touch: null, last_touch: null }, {})).toBeNull()
  })

  it('saves it with updateUser, and a failure or a slow answer never holds the sign-in', async () => {
    const update = vi.fn(async () => ({ error: null }))
    expect(await recordSignupAttribution(update, {}, { first_touch: null, last_touch: touch })).toBe(true)
    expect(update).toHaveBeenCalledWith({ data: expect.objectContaining({ attr_utm_term: 'hamlet modern english' }) })
    expect(await recordSignupAttribution(async () => { throw new Error('offline') }, {}, { first_touch: null, last_touch: touch })).toBe(false)
    expect(await recordSignupAttribution(() => new Promise(() => {}), {}, { first_touch: null, last_touch: touch }, 10)).toBe(false)
  })
})

// Item 3: ads_nofear, grouped by keyword and by ad.
describe('the ads_nofear report', () => {
  let at = 0
  const row = (session: string, name: string, payload: Record<string, unknown> = {}, term = 'hamlet modern english', content = 'a-1', campaign = ADS_NOFEAR_CAMPAIGN, landing = '/read/hamlet/act-1-scene-5?utm_source=google') => ({
    event_type: name === 'pageview' ? 'pageview' : 'event',
    session_id: session,
    created_at: new Date(Date.UTC(2026, 11, 10, 10, 0, at++)).toISOString(),
    payload: { ...(name === 'pageview' ? {} : { type: name }), device_id: `device-${session}`, ...payload, attribution: { last_touch: { utm_campaign: campaign, utm_term: term, utm_content: content, landing_path: landing } } },
  })

  it('landings, second scenes, AI actions, the guest limit and signups', () => {
    const rows = [
      // s1: lands on a scene, opens the next one in the reader, asks twice, signs up.
      row('s1', 'pageview', { book: 'hamlet', chapter: 5 }), row('s1', 'scene_view', { book_id: 'hamlet', chapter: 5 }), row('s1', 'scene_view', { book_id: 'hamlet', chapter: 6 }),
      row('s1', 'ai_action', { guest: true }), row('s1', 'ai_action', { guest: true }), row('s1', 'signup_completed'),
      // s2: lands on the same keyword, stays on one scene, uses up the guest allowance.
      row('s2', 'pageview', { book: 'hamlet', chapter: 5 }), row('s2', 'anon_limit_reached'),
      // s3: another keyword and ad, lands on /shakespeare and opens one play: one scene, not two.
      row('s3', 'pageview', {}, 'no fear shakespeare', 'b-2'), row('s3', 'pageview', { book: 'macbeth', chapter: 1 }, 'no fear shakespeare', 'b-2'),
      // Not the campaign, and Tinct's own testing: left out.
      row('s4', 'pageview', { book: 'hamlet', chapter: 5 }, 'x', 'x', 'other'),
      { ...row('s5', 'pageview'), payload: { ...row('s5', 'pageview').payload, internal: true } },
    ]
    const report = adsReport(rows.reverse())
    expect(report.total).toEqual({ key: 'All', landings: 3, secondScenePct: 33.3, aiActionsPerLanding: 0.7, guestLimitPct: 33.3, signups: 1, signupsPer100: 33.3 })
    expect(report.byTerm.map(line => [line.key, line.landings, line.secondScenePct, line.signups])).toEqual([['hamlet modern english', 2, 50, 1], ['no fear shakespeare', 1, 0, 0]])
    expect(report.byContent.map(line => [line.key, line.landings])).toEqual([['a-1', 2], ['b-2', 1]])
  })

  // 11 Dec 2026: the January campaign adult-classics lands on /library?book=…, /modern-english and a shelf hub; the
  // panel compares every campaign side by side, then one campaign by keyword, ad and landing page.
  it('compares campaigns side by side, and splits one by landing page', () => {
    const adult = (session: string, name: string, landing: string, payload: Record<string, unknown> = {}) => row(session, name, payload, 'classics in modern english', 'c-1', 'adult-classics', landing)
    const rows = [
      row('n1', 'pageview', { book: 'hamlet', chapter: 5 }), row('n1', 'scene_view', { book_id: 'hamlet', chapter: 6 }),
      adult('a1', 'pageview', '/library?book=odyssey&utm_source=google&gclid=G1'), adult('a1', 'scene_view', '/library?book=odyssey&utm_source=google&gclid=G1', { book_id: 'odyssey', chapter: 1 }), adult('a1', 'signup_completed', '/library?book=odyssey&utm_source=google&gclid=G1'),
      adult('a2', 'pageview', '/library?book=beowulf&utm_source=google'),
      adult('a3', 'pageview', '/modern-english?utm_source=google'), adult('a3', 'ai_action', '/modern-english?utm_source=google', { guest: true }),
      adult('a4', 'pageview', '/read/shelf/stoics?utm_source=google'),
      { ...row('x1', 'pageview'), payload: { attribution: { last_touch: { utm_source: 'newsletter' } } } },
    ]
    const campaigns = adsCampaigns(rows)
    expect(campaigns.map(line => [line.key, line.landings, line.signups, line.aiActionsPerLanding])).toEqual([['adult-classics', 4, 1, 0.3], [ADS_NOFEAR_CAMPAIGN, 1, 0, 0]])
    expect(campaigns[1].secondScenePct).toBe(100)
    const adultReport = adsReport(rows, 'adult-classics')
    expect(adultReport.byLanding.map(line => [line.key, line.landings, line.signups])).toEqual([
      ['/library?book=beowulf', 1, 0], ['/library?book=odyssey', 1, 1], ['/modern-english', 1, 0], ['/read/shelf/stoics', 1, 0],
    ])
    expect(adsReport(rows).byLanding.map(line => line.key)).toEqual(['/read/hamlet/act-1-scene-5'])
    expect(landingPage({})).toBe('(none)')
  })
})
