/**
 * The Google Ads campaign report (`ads_nofear`; Google Ads brief, 10 Dec 2026; any campaign since 11 Dec, so
 * `nofear-shakespeare` and the January `adult-classics` compare side by side), read from Tinct's own
 * analytics_events: no Google tag, no cookies. Every row carries the device's stored attribution touch
 * (payload.attribution.last_touch, utils/attribution.ts), so a row belongs to the campaign when that touch
 * names it, whatever page or session the row came from.
 *
 *  - Landing: a tab session (session_id) with a campaign pageview. Its keyword and ad are the utm_term and
 *    utm_content of the session's first campaign row.
 *  - Second scene: the session showed two or more distinct scenes or chapters: static scene, chapter and book
 *    pageviews (payload.book, payload.chapter) and the reader's scene_view (book_id, chapter).
 *  - AI actions: ai_action rows in landing sessions (each Explain, chat or Talk turn that went through).
 *  - Guest limit: landing sessions with anon_limit_reached (the eleventh signed-out AI attempt).
 *  - Signups: devices with a campaign signup_completed row, any session; a new account starts its 30-day Premium
 *    trial at sign-up, so signups are also trials.
 */
export const ADS_NOFEAR_CAMPAIGN = 'nofear-shakespeare'

/** Targets from the brief: at least 40% of landings open a second scene; at least 2 signups per 100 clicks. */
export const ADS_TARGETS = { secondScenePct: 40, signupsPer100: 2 }

export interface AdsRow {
  event_type: string
  session_id: string
  payload: Record<string, unknown> | null
  created_at: string
}

export interface AdsReportLine {
  key: string
  landings: number
  secondScenePct: number
  aiActionsPerLanding: number
  guestLimitPct: number
  signups: number
  signupsPer100: number
}

export interface AdsReport {
  total: AdsReportLine
  byTerm: AdsReportLine[]
  byContent: AdsReportLine[]
  /** By the landing page of the session's touch (its path and book; the tags and the rest of the query left out). */
  byLanding: AdsReportLine[]
}

type Touch = Record<string, unknown>

function lastTouch(row: AdsRow): Touch | null {
  const attribution = row.payload?.attribution as { last_touch?: unknown } | undefined
  const touch = attribution?.last_touch
  return touch && typeof touch === 'object' ? touch as Touch : null
}

function eventName(row: AdsRow): string {
  return row.event_type === 'event' ? String(row.payload?.type || '') : row.event_type
}

function sceneKey(row: AdsRow): string | null {
  const name = eventName(row)
  const book = name === 'pageview' ? row.payload?.book : name === 'scene_view' ? row.payload?.book_id : null
  const chapter = row.payload?.chapter
  return typeof book === 'string' && book && (typeof chapter === 'number' || typeof chapter === 'string') ? `${book}:${chapter}` : null
}

function deviceKey(row: AdsRow): string {
  const device = row.payload?.device_id
  return typeof device === 'string' && device ? device : row.session_id
}

/** The campaign a row belongs to: its stored touch's utm_campaign, or null. */
export function campaignOf(row: AdsRow): string | null {
  const campaign = lastTouch(row)?.utm_campaign
  return typeof campaign === 'string' && campaign ? campaign : null
}

/** A touch's landing page: `/library?book=odyssey`, `/read/shelf/stoics`, `/modern-english`. */
export function landingPage(touch: Touch): string {
  const raw = typeof touch.landing_path === 'string' ? touch.landing_path : ''
  if (!raw.startsWith('/')) return '(none)'
  const url = new URL(raw, 'https://tinct.app')
  const book = url.searchParams.get('book')
  return url.pathname + (book ? `?book=${book}` : '')
}

const round1 = (value: number) => Math.round(value * 10) / 10
const label = (value: unknown) => typeof value === 'string' && value ? value : '(none)'

/** Pure: the campaign's report from analytics rows (any order). Internal (Tinct's own testing) rows are left out. */
export function adsReport(rows: AdsRow[], campaign = ADS_NOFEAR_CAMPAIGN): AdsReport {
  const sorted = rows
    .filter(row => row.payload?.internal !== true && lastTouch(row)?.utm_campaign === campaign)
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
  type Keys = { term: string; content: string; landing: string }
  type Session = Keys & { landed: boolean; scenes: Set<string>; ai: number; limit: boolean }
  const sessions = new Map<string, Session>()
  const signups = new Map<string, Keys>()
  for (const row of sorted) {
    const touch = lastTouch(row)!
    let session = sessions.get(row.session_id)
    if (!session) {
      session = { term: label(touch.utm_term), content: label(touch.utm_content), landing: landingPage(touch), landed: false, scenes: new Set(), ai: 0, limit: false }
      sessions.set(row.session_id, session)
    }
    const name = eventName(row)
    if (name === 'pageview') session.landed = true
    const scene = sceneKey(row)
    if (scene) session.scenes.add(scene)
    if (name === 'ai_action') session.ai += 1
    if (name === 'anon_limit_reached') session.limit = true
    if (name === 'signup_completed' && !signups.has(deviceKey(row))) signups.set(deviceKey(row), { term: label(touch.utm_term), content: label(touch.utm_content), landing: landingPage(touch) })
  }
  const landed = [...sessions.values()].filter(session => session.landed)
  const line = (key: string, pick: (s: Keys) => boolean): AdsReportLine => {
    const mine = landed.filter(pick)
    const landings = mine.length
    const signupCount = [...signups.values()].filter(pick).length
    return {
      key,
      landings,
      secondScenePct: landings ? round1(100 * mine.filter(s => s.scenes.size >= 2).length / landings) : 0,
      aiActionsPerLanding: landings ? round1(mine.reduce((sum, s) => sum + s.ai, 0) / landings) : 0,
      guestLimitPct: landings ? round1(100 * mine.filter(s => s.limit).length / landings) : 0,
      signups: signupCount,
      signupsPer100: landings ? round1(100 * signupCount / landings) : 0,
    }
  }
  const keys = (field: keyof Keys) => [...new Set([...landed.map(s => s[field]), ...[...signups.values()].map(s => s[field])])]
  const byField = (field: keyof Keys) => keys(field)
    .map(key => line(key, s => s[field] === key))
    .sort((a, b) => b.landings - a.landings || a.key.localeCompare(b.key))
  return { total: line('All', () => true), byTerm: byField('term'), byContent: byField('content'), byLanding: byField('landing') }
}

/** Every campaign in `rows`, one line each (its total, keyed by the campaign), most landings first. */
export function adsCampaigns(rows: AdsRow[]): AdsReportLine[] {
  const names = [...new Set(rows.map(campaignOf).filter((name): name is string => !!name))]
  return names
    .map(name => ({ ...adsReport(rows, name).total, key: name }))
    .sort((a, b) => b.landings - a.landings || a.key.localeCompare(b.key))
}
