/** Start the existing audio cache for direct reader entries; never reload a reading page. */
export async function registerReaderOffline(native: boolean): Promise<boolean> {
  if (native || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return false
  try {
    const registration = await navigator.serviceWorker.register('/sw.js')
    void registration.update().catch(() => {})
    registration.waiting?.postMessage({type:'SKIP_WAITING'})
    return true
  } catch { return false }
}

/** LabApp's signal that the reader's first page is on screen. */
export const READER_FIRST_PAGE_EVENT = 'tinct:reader-first-page'
/** The latest the worker waits for that signal (a reader that never shows a page still gets it). */
export const READER_OFFLINE_FIRST_PAGE_WAIT_MS = 8000
/** The latest it then waits for an idle moment. */
export const READER_OFFLINE_IDLE_TIMEOUT_MS = 2000

/**
 * The same registration, once the first page is up and the page is idle: installing a new worker downloads the whole
 * reader shell, which must not compete with the first page for the connection or the main thread (10 Dec 2026).
 */
export function registerReaderOfflineAfterFirstPage(native: boolean, win: Window = window): Promise<boolean> {
  if (native || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return Promise.resolve(false)
  return new Promise<void>(resolve => {
    let timer = 0
    const shown = () => { win.clearTimeout(timer); win.removeEventListener(READER_FIRST_PAGE_EVENT, shown); resolve() }
    timer = win.setTimeout(shown, READER_OFFLINE_FIRST_PAGE_WAIT_MS)
    win.addEventListener(READER_FIRST_PAGE_EVENT, shown)
  }).then(() => new Promise<void>(resolve => {
    if (typeof win.requestIdleCallback === 'function') win.requestIdleCallback(() => resolve(), { timeout: READER_OFFLINE_IDLE_TIMEOUT_MS })
    else win.setTimeout(resolve, 0)
  })).then(() => registerReaderOffline(native))
}
