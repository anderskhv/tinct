import { useEffect, useRef } from 'react'
import { funnel, setFunnelDeviceId, setFunnelToken, trackFunnel } from '../utils/funnel'
import { readLabDeviceId } from './labPositionStore'
import { readSupabaseAccessToken } from './labAuth'

/**
 * Reader funnel wiring: the pageview and visible-time durations for /reader,
 * the signed-in account for the Worker, and one `book_opened` per book per
 * page load once its text is on screen. All fire-and-forget (see utils/funnel).
 */
export function useLabFunnel(input: { bookId: string; ready: boolean; signedIn: boolean; authToken?: string | null; chapter?: number }): void {
  const { bookId, ready, signedIn, authToken, chapter } = input
  const opened = useRef(new Set<string>())
  const shown = useRef(new Set<string>())

  useEffect(() => {
    setFunnelDeviceId(readLabDeviceId)
    funnel().start()
    return () => funnel().stop()
  }, [])

  useEffect(() => {
    let cancelled = false
    if (authToken !== undefined) { setFunnelToken(authToken); return }
    void readSupabaseAccessToken().then(token => { if (!cancelled) setFunnelToken(token) }).catch(() => {})
    return () => { cancelled = true }
  }, [authToken, signedIn])

  useEffect(() => {
    if (!ready || !bookId || opened.current.has(bookId)) return
    opened.current.add(bookId)
    trackFunnel('book_opened', { book_id: bookId, signed_in: signedIn })
  }, [bookId, ready, signedIn])

  // One `scene_view` per scene or chapter shown per page load (Google Ads brief, 10 Dec 2026): with the static scene
  // pages' pageviews, it tells whether a visitor who landed on one scene went on to a second.
  useEffect(() => {
    if (!ready || !bookId || chapter === undefined || !Number.isFinite(chapter)) return
    const key = `${bookId}:${chapter}`
    if (shown.current.has(key)) return
    shown.current.add(key)
    trackFunnel('scene_view', { book_id: bookId, chapter })
  }, [bookId, chapter, ready])
}

/**
 * The visible-time beats alone (pageview and page_duration, as /reader sends them), for the own-book readers that do
 * not mount LabApp: the Original PDF pages and the Margin frame. No book id goes with them.
 */
export function useLabFunnelVisibleTime(enabled = true): void {
  useEffect(() => {
    if (!enabled) return
    setFunnelDeviceId(readLabDeviceId)
    funnel().start()
    return () => funnel().stop()
  }, [enabled])
}
