/**
 * The 3D book's switch: `?book3d=1` turns it on for this device, `?book3d=0` off again. Off unless asked for, and then
 * nothing of it is fetched: the reader is exactly what it was.
 */
const KEY = 'tinct:book3d-on'
let page: boolean | null = null
/** Asked for in this address itself: then it is shown on any machine, however slow it draws. */
export const book3dForced = () => new URLSearchParams(window.location.search).get('book3d') === '1'
/** It cannot be drawn or fetched here, or the display is e-ink: the reader is what it was, for this visit, laid out for its own page again. */
export function book3dGivesUp() { page = false; book3dStands(); delete document.documentElement.dataset.book3d; window.dispatchEvent(new Event('resize')) }
/** The flat book is not shown first: unseen until the 3D one stands, or it is known that this page has none; never for long. */
const TONES = { linen: '#b9ab93', oak: '#b08d64', walnut: '#50301f', marble: '#d2d0cb', slate: '#3a3d40' }, NIGHT_TONE = '#141414' // Dark: the table is near black whatever was chosen (stage.ts, NIGHT_TABLE)
let waited = 0
export function book3dWaits() {
  const night = document.documentElement.dataset.theme === 'dark', plain = night ? 'slate' : 'oak'
  const table = (() => { try { return JSON.parse(window.localStorage.getItem('tinct:book3d') ?? '{}')[night ? 'darkTable' : 'table'] as keyof typeof TONES } catch { return undefined } })()
  document.documentElement.style.setProperty('--nr-b3-tone', night ? NIGHT_TONE : TONES[table ?? plain] ?? TONES[plain])
  document.documentElement.dataset.book3dWait = ''
  waited = window.setTimeout(book3dStands, 6000)
}
export function book3dStands() { window.clearTimeout(waited); delete document.documentElement.dataset.book3dWait }
/** A phone reads the flat reader, upright and sideways: nothing of the 3D book is fetched or changes there (its short side, as labDesktopLayout has it). */
const onPhone = () => { const short = Math.min(window.screen?.width ?? 0, window.screen?.height ?? 0); return short > 0 && short <= 500 && navigator.maxTouchPoints > 0 }
export function book3dOn(): boolean {
  if (page !== null) return page
  if (typeof window === 'undefined') return false
  const asked = new URLSearchParams(window.location.search).get('book3d')
  try {
    if (asked === '1' || asked === '0') window.localStorage.setItem(KEY, asked)
    page = (asked ?? window.localStorage.getItem(KEY)) === '1'
  } catch { page = asked === '1' }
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
