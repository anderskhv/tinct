/**
 * The 3D book's switch. On by default where it is supported (`book3dSupported`); `?book3d=0` turns it off for this
 * device and `?book3d=1` on again (both kept). The remote off switch (book3dSwitch.ts) turns it off for everyone and
 * beats the default and anything this device kept; only `?book3d=1` in the address itself beats it, so that a fix can
 * be tried, and Tinct's own 3D checks run, while it is off. Where it is off nothing of it is fetched: the reader is
 * exactly what it was.
 */
import { book3dRemoteOff } from './book3dSwitch'
const KEY = 'tinct:book3d-on'
let page: boolean | null = null
/** Asked for in this address itself: then it is shown on any machine, however slow it draws. */
export const book3dForced = () => new URLSearchParams(window.location.search).get('book3d') === '1'
/** It cannot be drawn or fetched here, or the display is e-ink: the reader is what it was, for this visit, laid out for its own page again. */
export function book3dGivesUp() { page = false; book3dStands(); delete document.documentElement.dataset.book3d; window.dispatchEvent(new Event('resize')) }
/** The flat book is not shown first: unseen until the 3D one stands, or it is known that this page has none; never for long. */
const TONES = { linen: '#b9ab93', oak: '#b08d64', walnut: '#50301f', marble: '#d2d0cb', slate: '#3a3d40' }
let waited = 0
export function book3dWaits() {
  const night = document.documentElement.dataset.theme === 'dark', plain = night ? 'slate' : 'oak'
  const table = (() => { try { return JSON.parse(window.localStorage.getItem('tinct:book3d') ?? '{}')[night ? 'darkTable' : 'table'] as keyof typeof TONES } catch { return undefined } })()
  document.documentElement.style.setProperty('--nr-b3-tone', TONES[table ?? plain] ?? TONES[plain])
  document.documentElement.dataset.book3dWait = ''
  waited = window.setTimeout(book3dStands, 6000)
}
export function book3dStands() { window.clearTimeout(waited); delete document.documentElement.dataset.book3dWait }
/** A phone reads the flat reader, upright and sideways: nothing of the 3D book is fetched or changes there (its short side, as labDesktopLayout has it). */
const onPhone = () => { const short = Math.min(window.screen?.width ?? 0, window.screen?.height ?? 0); return short > 0 && short <= 500 && navigator.maxTouchPoints > 0 }
/**
 * Where it is on without being asked for: not a phone (above), not reduced motion (the leaf's turn is motion; `?book3d=1`
 * still shows it, calmed), WebGL 2 is there at all, and the browser is not driven by automation. Tinct's own checks
 * draw in software, and Playwright's WebKit names its renderer "Apple GPU" whatever draws, so no probe can tell; a check
 * that tests the 3D book asks for it in the address, as before. Whether a reader's machine draws it well enough is found
 * out cheaply before any of it is fetched (book3dDrawsWell.ts): a software renderer has the flat book.
 */
export function book3dSupported(): boolean {
  try {
    if (typeof WebGL2RenderingContext === 'undefined' || navigator.webdriver) return false
    return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  } catch { return false }
}
export function book3dOn(): boolean {
  if (page !== null) return page
  if (typeof window === 'undefined') return false
  const asked = new URLSearchParams(window.location.search).get('book3d')
  let kept: string | null = null
  try {
    if (asked === '1' || asked === '0') window.localStorage.setItem(KEY, asked)
    kept = window.localStorage.getItem(KEY)
  } catch { /* the address alone */ }
  const chosen = asked === '1' || asked === '0' ? asked : kept
  page = asked === '1' ? true
    : chosen === '0' || book3dRemoteOff() ? false
      : chosen === '1' || book3dSupported()
  if (onPhone()) page = false
  return page
}
/** It is on the screen now. `book3dOn` only says that this device asked for it: a narrow window or a phone's layout has none. */
export const book3dUp = () => typeof document !== 'undefined' && !!document.querySelector('.lab[data-nr-b3]')
/**
 * With the 3D book, the page's words stand where the leaning page is seen (attach.ts), so that cards, notes and the
 * voice find them. What is laid out *in* the page (a highlight's stroke, a title's size, the leaf's copies) must be
 * measured on the page lying flat: `onFlatPage` measures it so. Without the 3D book it only calls `measure`.
 */
let flatten: (<T>(measure: () => T) => T) | null = null
export const setFlatPage = (run: typeof flatten) => { flatten = run }
export const onFlatPage = <T>(measure: () => T): T => flatten ? flatten(measure) : measure()
/**
 * A turn the reader asks for (LabApp `turnPage`). Where the 3D book has both pages it leads to printed already, its leaf
 * goes first and the reader turns its own page as the leaf lies (attach.ts `takeTurn`): while the leaf is in the air the
 * main thread does nothing but draw it. `turnNow` is the same turn, made and committed before it returns, for when it is
 * made later than it was asked for. Without the 3D book, or where it does not take the turn, the turn is made at once.
 */
/**
 * The 3D book rests and the graphics card has drawn all it was given (stage.ts `caughtUp`). A canvas read back before
 * that (the show-through's toBlob) waits for those frames on the main thread: seconds, where drawing is slow. False
 * when it has not caught up in half a minute: what can wait, waits on (the show-through asks again).
 */
let caughtUp: (() => Promise<boolean>) | null = null
export const setBook3dCaughtUp = (wait: typeof caughtUp) => { caughtUp = wait }
export const book3dCaughtUp = (): Promise<boolean> => caughtUp?.() ?? Promise.resolve(true)
let leafGoesFirst: ((direction: number, turnNow: () => void) => boolean) | null = null
export const setLeafFirst = (take: typeof leafGoesFirst) => { leafGoesFirst = take }
export const leafFirst = (direction: number, turn: () => void, turnNow: () => void) => { if (!leafGoesFirst?.(direction, turnNow)) turn() }
