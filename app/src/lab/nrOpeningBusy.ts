/**
 * The new reader's book opening (not the first one, ?opening=1) on this page, read without React (useNrOpeningBusy.ts is LabApp's hook on it; the
 * library's warm-up in utils/libraryPreviewWarmup.ts waits on it too). The key and the attribute are openingTwo.ts's
 * and openingRun.ts's; nothing of newReader/ is imported (readerInitialGraph.test.ts).
 */
const OPENING_ATTRIBUTE = 'data-nr-book-opening'
/** The overlay leaves by itself well within this (openingScene.ts OPENING_GIVE_UP_MS and the motions' lengths). */
export const NR_OPENING_BUSY_MAX_MS = 14_000
/**
 * After the overlay has gone the reader finishes the opening itself on the desktop: Book mode's board swings open
 * (delight/bookOpening.ts OPEN_REST, 1800 ms), Scroll mode's sheet unrolls (scrollHandOver.ts SCROLL_OPEN, tip 1250 to
 * end 3600). The phone's overlay is the whole motion.
 */
export const NR_OPENING_TAIL_MS: Readonly<Record<string, number>> = { spread: 2000, sheet: 2500 }

/** The opening's attribute as openingRun.ts sets it ('' before its scene is built, then the view it draws), unless the device keeps the first opening. */
export function openingTwoRuns(attribute: string | null, version: string | null): boolean {
  return version !== '1' && attribute !== null
}

/** The opening's attribute while the standard opening runs on this page, else null. */
export function openingTwoAttribute(): string | null {
  try {
    return window.localStorage.getItem('tinct:opening-version') !== '1' ? document.documentElement.getAttribute(OPENING_ATTRIBUTE) : null
  } catch {
    return null
  }
}

// The opening seen from this module's first evaluation (the reader's entry, before the app): which view it draws and
// when its overlay went, so a caller that asks later (the library's warm-up, three seconds after the reader is ready)
// still knows the desktop's opening is finishing in the reader.
let seenView: string | null = null
let goneAt = -1
if (typeof document !== 'undefined' && typeof MutationObserver === 'function' && openingTwoAttribute() !== null) {
  seenView = openingTwoAttribute()
  const observer = new MutationObserver(() => {
    const now = openingTwoAttribute()
    if (now !== null) { seenView = now || seenView; return }
    goneAt = performance.now()
    observer.disconnect()
  })
  observer.observe(document.documentElement, { attributes: true, attributeFilter: [OPENING_ATTRIBUTE] })
}

/** Whether the standard opening is still playing on this page: its overlay is up, or the reader is finishing it. */
export function openingTwoPlaying(): boolean {
  if (openingTwoAttribute() !== null) return true
  return seenView !== null && goneAt >= 0 && performance.now() - goneAt < (NR_OPENING_TAIL_MS[seenView] ?? 0)
}
