/**
 * Reader -> library. The library paints its dark room (#141c15, its
 * browser.css background) before the scene; leaving straight from the light
 * reader page flashed between the two. The reader first fades to the
 * library's colour, as the library does to the reader's paper on the way in.
 */
import { backToHostedLibrary, libraryHost, pageLocation } from './readerFrame'
import { LIBRARY_ROOM_COLOURS, libraryOpensReturning, libraryRoomForHour } from './libraryRoom'

export const LIBRARY_BACKGROUND = '#141c15'
export const LEAVE_FADE_MS = 180

/**
 * The colour the library will show first: the returning reader's room (its
 * painting's own colour, by the hour) or the discovery library's green. A
 * green veil before a brown room read as a flash (Anders, 10 Oct 2026).
 */
export function libraryArrivalColour(url: string, win: Window, now: Date = new Date()): string {
  let local: Storage | null = null, session: Storage | null = null
  try { local = win.localStorage } catch { /* blocked */ }
  try { session = win.sessionStorage } catch { /* blocked */ }
  return libraryOpensReturning(url, { document: win.document, localStorage: local, sessionStorage: session })
    ? LIBRARY_ROOM_COLOURS[libraryRoomForHour(now.getHours())]
    : LIBRARY_BACKGROUND
}

export function leaveForLibrary(url: string, win: Window = window): void {
  // Opened over the library: it is still there, as it was left.
  if (win === window && libraryHost()) { if (!backToHostedLibrary(url)) pageLocation().assign(url); return }
  const doc = win.document
  const reduce = typeof win.matchMedia === 'function' && win.matchMedia('(prefers-reduced-motion: reduce)').matches
  // Where both pages share their painted frames, a solid veil would replace the book in the outgoing frame.
  const shareScene = doc?.documentElement?.dataset.newReader === '1' && doc.documentElement.dataset.eink !== 'true' && 'onpagereveal' in win
  if (reduce || shareScene || !doc?.body) { win.location.assign(url); return }
  const veil = doc.createElement('div')
  veil.setAttribute('aria-hidden', 'true')
  veil.dataset.testid = 'lab-leave-veil'
  veil.style.cssText = `position:fixed;inset:0;z-index:2147483647;background:${libraryArrivalColour(url, win)};opacity:0;transition:opacity ${LEAVE_FADE_MS}ms ease;pointer-events:none`
  doc.body.appendChild(veil)
  // Back from the library can restore this page from the back/forward cache.
  win.addEventListener('pageshow', () => veil.remove(), { once: true })
  win.requestAnimationFrame(() => { veil.style.opacity = '1' })
  win.setTimeout(() => win.location.assign(url), LEAVE_FADE_MS)
}

/** After the first page: the reader's own requests (neighbour chapters, the book saved offline) go first. */
export const LIBRARY_WARM_DELAY_MS = 6000

/**
 * Back to the library opens at once, and offline: the service worker keeps
 * the exact library address this reader goes back to, with the files the page
 * names (public/sw.js WARM_LIBRARY), asked for once the browser is idle. The
 * kept page is refreshed on every visit (stale-while-revalidate), and a new
 * deploy's worker starts a new copy. The page is the same for every visitor:
 * the shelves come from this device's storage and the account, never from it.
 * Returns the cancel.
 */
export function warmLibrary(url: string, win: Window = window, delayMs = LIBRARY_WARM_DELAY_MS): () => void {
  let timer: number | undefined
  let idle: number | undefined
  let cancelled = false
  try {
    const nav = win.navigator as Navigator & { connection?: { saveData?: boolean } }
    const container = nav?.serviceWorker
    if (!container || nav.connection?.saveData || nav.onLine === false) return () => {}
    // A page shown inside another (a preview) warms nothing.
    if (win.top !== win && !libraryHost(win)) return () => {}
    const href = new URL(url, win.location.href).href
    const send = () => {
      if (cancelled) return
      container.ready.then(registration => {
        if (!cancelled) registration.active?.postMessage({ type: 'WARM_LIBRARY', url: href })
      }).catch(() => { /* no worker: the library loads from the network as before */ })
    }
    timer = win.setTimeout(() => {
      if (typeof win.requestIdleCallback === 'function') idle = win.requestIdleCallback(send, { timeout: 5000 })
      else send()
    }, delayMs)
  } catch {
    return () => {}
  }
  return () => {
    cancelled = true
    win.clearTimeout(timer)
    if (idle !== undefined && typeof win.cancelIdleCallback === 'function') win.cancelIdleCallback(idle)
  }
}

