import type { ReaderHandoffIntent } from '../preReader/catalogue'
import type { prepare } from './newReader/book3d/prepare'
import type { OpeningEntry } from './firstVisitHistory'

/**
 * The reader inside the library's frame (public/lab/library_2/reader-frame.js, which owns the address and Back).
 *
 * Opened from a shelf in Book mode the reader has no page of its own: the library stays under it, so the book's flight has
 * no page change to stand still at (Anders, 25 Dec 2026). Everything that leaves the reader (sign-in, a purchase, another
 * book, a reload) leaves with the whole window; the address and the title are the window's. Any other frame (a preview, the
 * margin reader's) is not this one.
 */
export interface ReaderFrameHost {
  frame: HTMLIFrameElement
  address(url: string, state: unknown): void
  title(text: string): void
  back(): boolean
  /**
   * The library opened this book for the 3D book (newReader/book3d/attach.ts): its cover stays up on the shelf and the
   * frame unseen until the book lies under it. `rect`: where that cover stands now, in the window; `lies`: the book lies
   * there, or the reader has its page without one (`gone`: no 3D book after all), so the frame may be shown; `seen`:
   * settles once it is.
   */
  book3d?: {
    preloadStage?(doc: Document): void
    art?: HTMLImageElement | ImageBitmap
    leather?: CanvasImageSource
    takeStage?: ReturnType<typeof prepare>['take']
    bookId: string
    rect(): { left: number; top: number; width: number; height: number } | null
    lies(): void
    gone(): void
    seen(): Promise<void>
  }
  /** The book the frame was opened with, for a frame that loads again (firstVisitHistory.ts). */
  opening?: OpeningEntry & { intent?: ReaderHandoffIntent }
}

/** The library this reader stands in, or null: a page of its own. */
export function libraryHost(win: Window = window): ReaderFrameHost | null {
  try {
    if (win.parent === win) return null
    const host = (win.parent as Window & { __tinctReaderFrame?: ReaderFrameHost }).__tinctReaderFrame
    return host && host.frame === win.frameElement ? host : null
  } catch { return null }
}

/**
 * Whether this reader's page is the one on screen: always for a page of its own; in the library's frame, once the library
 * has shown the frame (reader-frame.js `show` clears the frame's near-zero opacity). Until then the library's own copy of
 * the book's flight is what is seen, and this page's copy must keep its time (openingRun.ts `arrive`).
 */
export function readerFrameShown(win: Window = window): boolean {
  const host = libraryHost(win)
  if (!host) return true
  try { return Number(host.frame.style.opacity || 1) >= 1 } catch { return true }
}

/** The location a navigation belongs to. */
export function pageLocation(): Location {
  return libraryHost() ? window.parent.location : window.location
}

/** Back to the library under this reader, without loading it again. Only for the library itself, not a card or a book in it. */
export function backToHostedLibrary(url: string): boolean {
  const host = libraryHost()
  if (!host) return false
  try {
    const at = new URL(url, window.location.href)
    const plain = [...at.searchParams.keys()].every(key => key === 'sharedReader' || key === 'newReader')
    return at.pathname === '/library' && !at.hash && plain && host.back()
  } catch { return false }
}

/** Once, before the reader starts. */
export function installReaderFrame(win: Window = window): void {
  const host = libraryHost(win)
  if (!host) {
    // A reader opened in the frame and then reloaded has the library's entry behind it in the same page: load it.
    if (win.parent === win && win.location.pathname === '/reader') {
      win.addEventListener('popstate', () => { if (win.location.pathname !== '/reader') win.location.reload() })
    }
    return
  }
  // Links without a target of their own.
  const base = win.document.createElement('base')
  base.target = '_top'
  win.document.head.prepend(base)
  const replace = win.history.replaceState.bind(win.history)
  win.history.replaceState = (state: unknown, unused: string, url?: string | URL | null) => {
    replace(state, unused, url)
    host.address(win.location.pathname + win.location.search + win.location.hash, state)
  }
  const title = win.document.querySelector('title')
  if (title) new MutationObserver(() => host.title(win.document.title)).observe(title, { childList: true, characterData: true, subtree: true })
  // The keyboard's room on an iPad: a frame's own visual viewport never changes.
  try { Object.defineProperty(win, 'visualViewport', { configurable: true, get: () => win.parent.visualViewport }) } catch { /* its own */ }
}
