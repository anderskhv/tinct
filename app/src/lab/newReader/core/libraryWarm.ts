/**
 * The pictures of the library's first frame, fetched while the reader sits idle (owner feedback 18 Dec 2026, the
 * return to the library: "for someone going from reader to library we have plenty of time to dload images"). The
 * library's page and the files it names are already kept for the way back (labLeaveForLibrary.ts `warmLibrary`, the
 * service worker). What that does not reach are the pictures the library's boot chooses on the day
 * (public/lab/library_2/boot.js), which then came off the network after the page: the room's flat colour stood before
 * the room, and the desk's book stood as a bare board before its cover. The reader asks for them ahead:
 *
 *   - the room the library will show (boot.js: the reading table by the hour of the day, wide or phone);
 *   - the desk's first book as the last visit left it (boot.js reads `tinct:library-2-first-paint`): its cover and its
 *     spine's texture; and the cover of the book being read, at the shelf's size and at 2×.
 *
 * Installed by the chunk that loads after the first page (editions/later.ts), so the reader's first bundle carries
 * none of it. It runs once, in idle time, at the lowest priority, at least 4 s after it was installed, and never
 * while a book opening runs, a leaf turns or narration is starting; not with Save-Data, nor on a 2g connection.
 * Nothing is drawn or kept in memory: only the HTTP cache is filled. A file that is missing is skipped.
 */

const LIBRARY = '/lab/library_2/'
const FIRST_PAINT_KEY = 'tinct:library-2-first-paint'
const WAIT_MS = 4000
const RETRY_MS = 2500

/** The room boot.js picks for this hour and window (public/lab/library_2/boot.js `room`, `asset`). */
export function libraryRoomAsset(hour: number, wide: boolean): string {
  const room = hour >= 6 && hour < 12 ? 'morning' : hour >= 12 && hour < 17 ? 'afternoon' : hour >= 17 && hour < 21 ? 'evening' : 'night'
  return `${LIBRARY}assets/table-${room}-${wide ? 'wide' : 'phone'}.jpg`
}

const SAFE = /^(\/|assets\/)[\w\-./@]+(\?v=[\w.-]+)?$/

/** The pictures of the library's first frame for a reader of `bookId` (pure; tested). `firstPaint` is the stored record. */
export function libraryWarmPictures(bookId: string | null, hour: number, wide: boolean, firstPaint: unknown): string[] {
  const urls = [libraryRoomAsset(hour, wide)]
  const add = (href: unknown) => {
    if (typeof href !== 'string' || !SAFE.test(href) || href.includes('..')) return
    urls.push(href.startsWith('/') ? href : LIBRARY + href)
  }
  const record = firstPaint as { v?: number; cover?: unknown; spine?: unknown; current?: number; books?: Array<{ cover?: unknown; spine?: unknown }> } | null
  if (record && (record.v === 1 || record.v === 2)) {
    const shown = record.v === 2 && Array.isArray(record.books) ? record.books[record.current ?? 0] ?? record : record
    add(shown.cover)
    if (typeof shown.spine === 'string' && /^[a-z]+$/.test(shown.spine)) add(`assets/spines/spine-${shown.spine}.jpg`)
  }
  if (bookId && /^[a-z0-9-]{1,80}$/.test(bookId)) { add(`/covers/v2/${bookId}.webp`); add(`/covers/v2/${bookId}@2x.webp`) }
  return [...new Set(urls)]
}

function busy(): boolean {
  const html = document.documentElement
  if (html.hasAttribute('data-nr-book-opening') || html.hasAttribute('data-nr-delight-opening')) return true
  if (document.querySelector('.nr-leaf-layer > *')) return true
  // Narration asked for and not yet playing (audio/NrRibbon marks its wait), or an AI answer on its way.
  if (document.querySelector('.nr-ribbon.is-loading, .nr-header-play.is-loading, [data-testid="nr-wait-dots"]')) return true
  return document.visibilityState !== 'visible'
}

function allowed(): boolean {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  return !(connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType ?? ''))
}

const quiet = (url: string) => fetch(url, { priority: 'low', credentials: 'same-origin' } as RequestInit).then(response => response, () => null)

function warm(): void {
  const root = document.querySelector<HTMLElement>('.lab[data-new-reader="1"]')
  let firstPaint: unknown = null
  try { firstPaint = JSON.parse(localStorage.getItem(FIRST_PAINT_KEY) || 'null') } catch { /* no record */ }
  const wide = window.innerWidth / window.innerHeight > 1.2
  for (const url of libraryWarmPictures(root?.dataset.bookId ?? null, new Date().getHours(), wide, firstPaint)) void quiet(url)
}

let installed = false
/** Once per page load: the first idle moment, 4 s on, in which the reader is not busy. */
export function installLibraryWarm(): void {
  if (installed || typeof window === 'undefined' || typeof document === 'undefined' || !allowed()) return
  installed = true
  const idle = (run: () => void) => typeof window.requestIdleCallback === 'function' ? window.requestIdleCallback(run, { timeout: 4000 }) : window.setTimeout(run, 200)
  let tries = 0
  const attempt = () => {
    if (busy()) { if (++tries < 40) window.setTimeout(() => idle(attempt), RETRY_MS); return }
    try { performance.mark('nr-library-warm') } catch { /* no marks */ }
    warm()
  }
  window.setTimeout(() => idle(attempt), WAIT_MS)
}

installLibraryWarm()
