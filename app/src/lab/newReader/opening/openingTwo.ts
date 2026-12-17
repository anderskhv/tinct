/**
 * The second desktop book opening (D12, Anders 17 Dec 2026), an opt-in on top of the new reader's switch: `?opening=2`
 * on the library or the reader turns it on for this device (`localStorage['tinct:opening-version']`), `?opening=1`
 * turns it off. Without it the opening is the one every reader has. The library reads the same key
 * (public/lab/library_2/app.js `openingTwo`). Asked once per page load.
 * It covers Book mode (openingRun.ts `startFlight`) and Scroll mode (scrollFlight.ts; the design's S.fromlib 'scroll').
 */
export const OPENING_TWO_KEY = 'tinct:opening-version'
let once: boolean | null = null

export function openingTwo(): boolean {
  if (once === null) {
    try {
      const asked = new URLSearchParams(window.location.search).get('opening')
      if (asked === '2') window.localStorage.setItem(OPENING_TWO_KEY, '2')
      else if (asked === '1' || asked === '0') window.localStorage.removeItem(OPENING_TWO_KEY)
      once = window.localStorage.getItem(OPENING_TWO_KEY) === '2'
    } catch {
      once = false
    }
  }
  return once
}
