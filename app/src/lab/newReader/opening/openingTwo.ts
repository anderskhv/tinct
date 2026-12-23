/**
 * The new reader's book opening (D12, Anders 17 Dec 2026; the standard one since 23 Dec 2026, when his recording showed
 * the first opening resizing the book after it had landed). `?opening=1` on the library or the reader puts the first
 * opening back for this device (`localStorage['tinct:opening-version'] = '1'`), `?opening=2` returns to this one. The library reads the same key
 * (public/lab/library_2/app.js `openingTwo`). Asked once per page load.
 * It covers Book mode (openingRun.ts `startFlight`) and Scroll mode (scrollFlight.ts; the design's S.fromlib 'scroll').
 */
export const OPENING_TWO_KEY = 'tinct:opening-version'
let once: boolean | null = null

export function openingTwo(): boolean {
  if (once === null) {
    try {
      const asked = new URLSearchParams(window.location.search).get('opening')
      if (asked === '1' || asked === '0') window.localStorage.setItem(OPENING_TWO_KEY, '1')
      else if (asked === '2') window.localStorage.removeItem(OPENING_TWO_KEY)
      once = window.localStorage.getItem(OPENING_TWO_KEY) !== '1'
    } catch {
      once = true
    }
  }
  return once
}
