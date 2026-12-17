/**
 * The reader's side of the book opening (openingRun.ts draws it before the app runs and waits for this): once the
 * landing is laid out (the title page facing chapter 1 on the spread, chapter 1's first page on the phone), its fonts
 * are in and its finest drawings are settled, the reader says so and the board swings open onto it. When the landing
 * goes away first (a later place from the account, another book), the reader says that instead and the overlay leaves.
 * With no opening running (a direct link, a return, the switch off) these do nothing.
 */
import type { OpeningBridge } from './openingRun'
import type { OpeningView } from './openingScene'

function bridge(): OpeningBridge | null {
  if (typeof window === 'undefined') return null
  return (window as unknown as { __tinctOpening?: OpeningBridge }).__tinctOpening ?? null
}

/** Whether a book opening is drawn over this page right now. */
export function openingRunning(): boolean {
  return !!bridge()
}

export function openingReady(surface: OpeningView): void {
  const api = bridge()
  if (!api) return
  const fonts = typeof document !== 'undefined' ? document.fonts : undefined
  // The title page and chapter 1 are set in the book face, roman, medium and italic: all in before the board shows them.
  const family = typeof document !== 'undefined'
    ? getComputedStyle(document.querySelector('.lab[data-new-reader="1"]') ?? document.documentElement).getPropertyValue('--nr-font-book').trim() || '"EB Garamond"'
    : '"EB Garamond"'
  const faces = fonts
    ? Promise.all([`400 16px ${family}`, `500 58px ${family}`, `italic 400 20px ${family}`].map(face => fonts.load(face).catch(() => [])))
    : Promise.resolve([])
  void faces.then(() => fonts?.ready).catch(() => undefined).then(() => api.ready({ surface }))
}

/** Book mode's flight drawn by the opening (D12): resolves once the book lies closed where the reader draws it. */
export function openingLanded(): Promise<void> {
  return bridge()?.landed?.() ?? Promise.resolve()
}

export function openingAbort(): void {
  const api = bridge()
  if (api) { api.abort(); return }
  // The opening may not have set up its bridge yet (Book mode's fade waits for its pictures): it reads this when it does,
  // so the reader that will not land (the Bible) is never left behind the picture for the 6 s give-up (release 3).
  if (typeof window !== 'undefined') (window as unknown as { __tinctOpeningAbortWanted?: boolean }).__tinctOpeningAbortWanted = true
}
