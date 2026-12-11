/**
 * First-party analytics for a static landing page that is not a reading page (built to
 * /lab/shakespeare/landing.js for /shakespeare; Google Ads brief, 10 Dec 2026). It records the visitor's
 * attribution touch (utm tags and click ids, utils/attribution.ts) on this device, sends one pageview and the
 * visible time to /api/events in the scene pages' wire format, and keeps the campaign tags on the page's
 * links into the library, as the scene pages do. No cookies, no third-party script; nothing about the
 * visitor beyond what the scene pages already send.
 */
import { isInternal } from '../../public/lab/internal-traffic.js'
import { captureAttribution, readAttributionPayload, TRACKED_PARAMS } from '../utils/attribution'

const DEVICE_KEY = 'tinct-lab-device-id'
const SESSION_KEY = 'tinct-funnel-session'

/** Visible time goes up every 5 minutes and in full on hide/pagehide, as the scene pages send it. */
export const LANDING_BEAT_MS = 5 * 60_000

/** `href` with the campaign parameters of `search` added to its query (before any hash), never twice. */
export function withAttribution(href: string, search: string, origin = 'https://tinct.app'): string {
  const params = new URLSearchParams(search)
  const kept = TRACKED_PARAMS.flatMap(key => { const value = params.get(key); return value ? [[key, value.slice(0, 250)] as const] : [] })
  if (!kept.length) return href
  const url = new URL(href, origin)
  for (const [key, value] of kept) if (!url.searchParams.has(key)) url.searchParams.set(key, value)
  return url.pathname + url.search + url.hash
}

function newId(): string {
  try { if (crypto.randomUUID) return crypto.randomUUID() } catch { /* older browsers */ }
  return `${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`.padEnd(16, '0')
}
function stored(storage: () => Storage, key: string): string {
  try {
    const store = storage()
    let value = store.getItem(key)
    if (!value) { value = newId(); store.setItem(key, value) }
    return value
  } catch { return newId() }
}

export function analyticsOn(loc: { hostname: string } = location, nav: { webdriver?: boolean } = navigator): boolean {
  return !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(loc.hostname) && !nav.webdriver
}

/** The /api/events body for `events` on this page (surface `page`). */
export function landingBatch(events: Array<{ name: string; props?: Record<string, string | number | boolean> }>, internal: boolean): string {
  return JSON.stringify({
    deviceId: stored(() => localStorage, DEVICE_KEY).replace(/[^A-Za-z0-9_-]/g, ''),
    sessionId: stored(() => sessionStorage, SESSION_KEY).replace(/-/g, ''),
    surface: 'page', path: location.pathname, referrer: document.referrer,
    attribution: readAttributionPayload(),
    events: events.map(event => internal ? { ...event, props: { ...event.props, internal: true } } : event),
  })
}

function send(events: Array<{ name: string; props?: Record<string, string | number | boolean> }>): void {
  try {
    if (!analyticsOn()) return
    const internal = (() => { try { return isInternal() } catch { return false } })()
    const body = landingBatch(events, internal)
    if (typeof navigator.sendBeacon === 'function' && navigator.sendBeacon('/api/events', new Blob([body], { type: 'text/plain;charset=UTF-8' }))) return
    void fetch('/api/events', { method: 'POST', keepalive: true, body, headers: { 'Content-Type': 'text/plain;charset=UTF-8' } }).catch(() => {})
  } catch { /* analytics never blocks the page */ }
}

export function startLandingPage(doc: Document = document): void {
  // The visitor's first touch may be this page (an ad, a search result, a shared link).
  try { captureAttribution() } catch { /* storage is optional */ }
  try {
    for (const link of doc.querySelectorAll<HTMLAnchorElement>('a[href^="/read/"]')) {
      link.setAttribute('href', withAttribution(link.getAttribute('href') || '/', location.search, location.origin))
    }
  } catch { /* the links stay as served */ }
  send([{ name: 'pageview' }])
  if (!analyticsOn()) return
  // Only visible time counts; a beat under a second is dropped; each report starts the clock again.
  let since: number | null = doc.visibilityState !== 'hidden' ? Date.now() : null
  const take = () => {
    if (since === null) return
    const now = Date.now(), ms = now - since
    since = now
    if (ms >= 1000) send([{ name: 'page_duration', props: { duration_ms: Math.round(ms) } }])
  }
  window.setInterval(take, LANDING_BEAT_MS)
  const visibility = (visible: boolean) => {
    if (visible) { if (since === null) since = Date.now(); return }
    take()
    since = null
  }
  doc.addEventListener('visibilitychange', () => visibility(doc.visibilityState !== 'hidden'))
  window.addEventListener('pagehide', () => visibility(false))
}

if (typeof document !== 'undefined' && !(globalThis as { __tinctLandingNoStart?: boolean }).__tinctLandingNoStart) {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => startLandingPage())
  else startLandingPage()
}
