/**
 * The book opening, drawn by the reader page itself (owner ruling 9 Dec 2026, item 11 option A, round 2;
 * DESIGN-RULES.md 15.1, 15.1a; MOTION.md M-01, M-02).
 *
 * The library writes a hand-off record at the tap and navigates at once (app/public/lab/library_2/app.js). This script
 * runs in the reader's <head>, before the first paint, only when that record is there (readerBootEntry.ts loads it):
 *
 *   - Frame 0 is the shelf's cover, the same picture at the same place. With a cross-document view transition the
 *     library's own picture stays on top and fades into the reader's room (0 → 820 ms on the spread); without one the
 *     library has already dimmed to the room before it left.
 *   - The cover lifts and becomes the closed hardback (0 → 460 ms; uniform scale only): the cover on its own ground
 *     widened to the board, the cloth spine coming round at the hinge, the thickness at the fore-edge and tail.
 *   - When the reader says its landing is laid out (openingBridge.ts), the front board swings open on the spine
 *     (400 → 1080 ms when the reader is ready in time; otherwise from the closed book, the same motion later). Its back
 *     carries the reader's own left half, so the last frame is the reader; the overlay leaves the frame after.
 *   - The phone and an upright iPad (leather book step 6, Anders 16 Dec 2026): the book lifts to the middle at its own
 *     shape, its board swings open on the marbled endpaper, and you go into the page, the reader's own title page
 *     (phoneOpening.ts, the reference's S.phonemorph; it replaces the 10 Dec full-screen cover).
 *   - The margin reader and Compare (owner, 10 Dec 2026): a bound stack of sheets lands on the table over the title
 *     page's sheet, rests, and its front sheet turns over the spine with a curl, onto the reader's own front matter.
 *   - (c) settle when the cover motion cannot start within 1.5 s of the tap, when the reader is still not ready 4 s
 *     after the tap (once started, the motion carries on and the closed book waits until then: a change to rule
 *     15.1a, 10 Dec 2026), or when the cover cannot open truly; a 200 ms cross-fade with reduced motion. E-ink never
 *     gets here.
 *
 * Only transform and opacity animate, every moving layer is its own composited layer, and nothing here writes a place
 * or a preference: the reader underneath holds its place while this is up (LabApp `nrHoldsPlace`).
 */
import { clothFor } from '../core/cloth'
import { manualClock } from '../delight/clock'
import { phoneScene, primePhoneShelf, type PhoneScene } from './phoneOpening'
import { LEATHER_QUERY, uprightTablet } from '../realism/leatherQuery'
import { openingTwo } from './openingTwo'
import { readerFrameShown } from '../../readerFrame'
import { scrollFlight, type ScrollFlight, type CoverInset } from './scrollFlight'
import { SCROLL_OPEN, SCROLL_OPEN_READY, startAfterTip, type ScrollOpen } from './scrollHandOver'
import {
  BOARD_SWING_MS, OPENING_LIFT, OPENING_EASE, OPENING_FADE_MS, OPENING_ROOM_MS, OPENING_FLIGHT_CAP_MS, OPENING_GIVE_UP_MS, OPENING_HIDDEN_CAP_MS, OPENING_LANDED_GRACE_MS, OPENING_PAGE, OPENING_ROOM, OPENING_SETTLE_MS, OPENING_LATE_MS,
  OPENING_SPREAD, OPENING_STACK, OPENING_BOOK, OPENING_FLIGHT, flightPose, openingDesktopLayout, openingTooLate, openingFitsWindow, pageGroundStart, pageStart, roomBackground, sheetOpening,
  spreadOpening, spreadStart, spreadSwing, stackAngles, stackSwing, type OpeningRecord, type OpeningRect, type OpeningTheme, type OpeningView, type PageOpening, type SpreadOpening,
} from './openingScene'

/** The parts of library_2/leather-book.js the flight uses (D12). */
interface LeatherBookModule {
  coverInset(w: number, h: number, art: HTMLImageElement): CoverInset
  leatherOf(id: string): { top: string; bottom: string }
  leatherGrain(): Promise<HTMLImageElement>
  flightStyles(): void
  flyingBook(parent: HTMLElement, draw: (x: CanvasRenderingContext2D, w: number, h: number) => void, bottom: string): { place(R: OpeningRect, rot: number, sc: number, shadow: number, brightness: number): void; remove(): void }
  drawCover(x: CanvasRenderingContext2D, w: number, h: number, o: { art: HTMLImageElement; colours: { top: string; bottom: string }; leather: HTMLImageElement; unit: number; printContext?: CanvasRenderingContext2D | null }): CoverInset
  closedBookRect(G: unknown): OpeningRect
  readerBookGeom(W: number, H: number): unknown
}

export interface OpeningReadyInfo {
  /**
   * 'spread': the title page faces chapter 1 on the two-page book; 'page': chapter 1's first page alone; 'sheet': the
   * margin reader's (or Compare's) front matter, the title page's sheet over the next (owner ruling 10 Dec 2026).
   */
  surface: OpeningView
}

/** What the reader page calls (openingBridge.ts reads it from `window.__tinctOpening`). */
export interface OpeningBridge {
  bookId: string
  view: OpeningView
  ready(info: OpeningReadyInfo): void
  abort(): void
  /** Book mode's flight drawn here (the standard opening): resolves once the book lies closed where the reader draws it. */
  landed(): Promise<void>
  /**
   * The flown book is settling or lies still, waiting for the reader (no flight's motion left to go on in): the board
   * then opens from rest, not at the speed of a book still coming in (delight/readerOpening.ts `throughSwing`).
   */
  resting?(): boolean
}

/**
 * What happened, kept on `window.__tinctOpeningLast` after the overlay has gone, for the browser checks
 * (scripts/check-new-reader-opening.mjs): times in ms from the page's time origin.
 */
export interface OpeningTrace {
  view: OpeningView
  mode: string
  viewTransition: boolean
  /** The first frame of the motion. */
  t0: number | null
  /** When the reader said it was ready, and when the board started to swing. */
  ready: number | null
  swing: number | null
  /** When the overlay left. */
  end: number | null
  /** Why the cover motion became (c), if it did. */
  settled: string | null
  /** Book mode's flight drawn here (D12): when it started and when the book lay closed. */
  flight?: number
  landed?: number
  /** The book landed before the reader was ready and lay still for it; when the library's picture went under the reader's book. */
  waited?: boolean
  /** When the book started to move, the first frame having stood until the reader was laid out and quiet (or the cap). */
  moved?: number
  /** Scroll mode's flight (scrollFlight.ts): the tip's start, and whether the reader was in time for the reference's. */
  scroll?: { tip: number; inTime: boolean }
  boxes?: { from: OpeningRect; to: OpeningRect }
  handover?: number
  /** Test hold only: where the board lands (ms from the first frame), and a way to show any moment. */
  landsAt?: number
  control?: { seek(ms: number): void; land(): void }
}

/**
 * A browser check may set `window.__tinctOpeningHold = { readyAt }` before the page loads (scripts/check-new-reader-
 * opening.mjs). The motion then stands still on its first frame, the reader's readiness is taken as `readyAt` ms from
 * it, and `__tinctOpeningLast.control.seek(ms)` shows any moment, so a video can be made frame by frame at 60 fps.
 * Nothing sets it in the product.
 */
interface OpeningHold { readyAt?: number }

/** The flight the library began at the tap (public/lab/library_2/book-flight.js), for this page to carry on. */
interface LibraryFlight {
  /** Date.now() at the flight's first frame. */
  at: number
  /** Its length, and the slow end while the reader arrives (book-flight.js FLIGHT). */
  ms: number; tail: number
  /** The closed book it lands on; the painting's place on its board, and the piece of the board `print` was cut from. */
  B: OpeningRect; inset: CoverInset; cut: OpeningRect
  front: string; print: string
  moves: Keyframe[]; shadow: Keyframe[]; prints: Keyframe[]; shade: Keyframe[]
}

type Mode = 'cover' | 'settle' | 'fade'

const STAGE_ID = 'nr-opening'
/** The library's leather book (library_2/leather-book.js), as scrollFlight.ts names it too. */
const LEATHER_BOOK_URL = '/lab/library_2/leather-book.js?v=20261223size'
/** The desktop's stacks are cooler grey than the cloth book's (realism/styles.css). */
const LEATHER_LEAVES = ['#e9e6dd', '#c2beb2', '#d3cfc4'] as const
const PAGE_LEAVES = {
  light: ['#ebe4d5', '#d3c8b1', '#ddd4c2'],
  book: ['#e4dac6', '#cbbfa6', '#d6ccb6'],
  white: ['#f1f1ee', '#d6d6d1', '#e3e3df'],
  dark: ['#1b1c1f', '#121315', '#17181b'],
} as const

function el(css: string, parent: HTMLElement | null, tag = 'div'): HTMLElement {
  const node = document.createElement(tag)
  node.style.cssText = css
  parent?.append(node)
  return node
}

const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()))

/** The desktop layout the reader will open the book in (openingScene.ts `openingDesktopLayout`), read without the app. */
function desktopLayout(bookId: string): ReturnType<typeof openingDesktopLayout> {
  const stored = (key: string, entry: string): unknown => {
    try { return (JSON.parse(localStorage.getItem(key) || '{}') as Record<string, unknown>)?.[entry] ?? null } catch { return null }
  }
  // The stored layout (labDesktopLayout.ts), then the older Compare toggle (labPrefs.ts readStoredCompareView); an iPad
  // held upright reads Scroll where nothing is chosen.
  const older = stored('tinct:reader-compare-view', `desktop:${bookId}`)
  return openingDesktopLayout(stored('tinct:reader-desktop-layout', bookId) ?? (typeof older !== 'boolean' && uprightTablet() ? 'margin' : null), location.search, older)
}

/**
 * The covering of a board, as realism/styles.css draws it before the reader is ready (its photo waits for the reader).
 * On the desktop the book is bound in leather (owner, Anders, 11 Dec 2026: realism/styles.css "The leather book"):
 * the cover colour under the lamp's sheen, with no weave. So is a tablet's held sideways; upright it keeps the weave.
 */
function clothBackground(top: string, bottom: string, leather: boolean): string {
  return `background:linear-gradient(100deg, rgba(255,240,210,.08), rgba(255,240,210,0) 45%),`
    + (leather ? '' : `repeating-linear-gradient(0deg, rgba(255,255,255,.025) 0 .5px, rgba(0,0,0,0) .5px 1.5px),`
      + `repeating-linear-gradient(90deg, rgba(0,0,0,.05) 0 .5px, rgba(0,0,0,0) .5px 1.5px),`)
    + `linear-gradient(180deg, ${top}, ${bottom});`
}

/** Safari's engine (every iPhone and iPad browser too). */
const APPLE = typeof navigator !== 'undefined' && navigator.vendor === 'Apple Computer, Inc.'
/**
 * A reader not ready as the book comes in to land: the last of the flight (its slow tail) plays at this rate, so the book
 * settles onto the table instead of stopping and waiting (Anders, 31 Dec 2026: the breathing book read as "a jump at the
 * end ... whilst it's doing that you're sorta just left waiting"). Ready during the tail, the rest plays at once.
 */
const LATE_TAIL_RATE = .4
/** The longest the book stands on the shelf for its own board to be drawn. */
const DESK_BOARD_CAP_MS = 700

/** The pages' edges seen from the fore-edge or the tail: leaves, lit side lighter (realism/styles.css stacks). */
function leavesBackground(theme: OpeningTheme, vertical: boolean, leather = false): string {
  const [edge, edge2, edge3] = leather && theme !== 'dark' ? LEATHER_LEAVES : PAGE_LEAVES[theme]
  const along = vertical ? 90 : 180
  return `background:repeating-linear-gradient(${along}deg, rgba(255,255,255,${theme === 'dark' ? '.04' : '.22'}) 0 .75px, rgba(0,0,0,${theme === 'dark' ? '.18' : '.07'}) .75px 1.5px),`
    + `linear-gradient(${vertical ? 180 : 90}deg, ${edge3}, ${edge2});background-color:${edge};`
}

/**
 * What the flight is drawn from, fetched and decoded while the page's first frame is still being made: 60 ms of the
 * book's rest on the shelf (25 Dec 2026). Reads the library's pictures only; `runOpening` consumes them.
 */
function primeFlight(record: OpeningRecord) {
  let src: string | null = null, shelf: HTMLImageElement | null = null, card: HTMLImageElement | null = null
  try {
    src = window.sessionStorage.getItem('tinct:desk-shelf')
    const desk = src ? JSON.parse(src) as { at?: unknown; picture?: unknown; card?: unknown } | null : null
    if (desk && desk.at === record.at && typeof desk.picture === 'string' && typeof desk.card === 'string') {
      const picture = (data: string) => { const i = document.createElement('img'); i.alt = ''; i.decoding = 'sync'; i.src = data; void i.decode().catch(() => undefined); return i }
      shelf = picture(desk.picture); card = picture(desk.card)
    }
  } catch { /* no pictures: the opening goes without */ }
  const parts = (async () => {
    const L = await (import(/* @vite-ignore */ LEATHER_BOOK_URL) as Promise<LeatherBookModule>)
    const art = new Image(); art.src = record.cover
    const [grain] = await Promise.all([L.leatherGrain(), art.decode()])
    return { L, art, grain }
  })()
  parts.catch(() => undefined)
  return { src, shelf, card, parts }
}

/**
 * Run in the reader's <head>, before anything is drawn. The page's opt-in to the library's view transition and the
 * opening's own styles go in now; the scene is built at the first render (`pagereveal`, or the first frame where the
 * browser has none), when the window's size is known: in the head of a phone's page the viewport is still the
 * browser's default (980 px) until its meta tag is read. A window that is not the one the library measured the cover in
 * gets no opening (the view transition, if any, is skipped).
 */
export function startOpening(record: OpeningRecord, options: { reduced: boolean; phone: () => boolean }): void {
  const doc = document
  const html = doc.documentElement
  html.setAttribute('data-nr-book-opening', '')
  // The library flew the leather book here (delight S.fromlib): the reader knows from its first render (LabApp).
  if (record.delight) html.setAttribute('data-nr-delight-opening', record.delight === 'return' ? 'flight-return' : 'flight')
  // The view transition (where the library started one): the library's picture is the page's old image and stays on
  // top, held, until the opening fades it into the new one, the reader with the room drawn over it; the book has a layer
  // of its own above both. Nothing else animates.
  const style = doc.createElement('style')
  style.textContent = (record.vt ? '@view-transition { navigation: auto; }\n' : '')
    + '::view-transition-group(root), ::view-transition-group(nr-opening-book), ::view-transition-new(root),'
    + ' ::view-transition-old(nr-opening-book), ::view-transition-new(nr-opening-book) { animation: none; mix-blend-mode: normal; }\n'
    + '::view-transition-image-pair(root) { isolation: auto; }\n'
    + '::view-transition-old(root) { animation: nr-opening-hold 8s linear both; z-index: 1; mix-blend-mode: normal; }\n'
    + '@keyframes nr-opening-hold { from { opacity: 1; } to { opacity: 1; } }\n'
    // The shelf's cover, taken apart from the library's picture (the library names it when this page moves it). It shows
    // until the motion's first frame, when the book layer takes over in the same place with the cover decoded.
    + '::view-transition-group(nr-opening-cover), ::view-transition-old(nr-opening-cover) { animation: none; }\n'
    + `#${STAGE_ID}, #${STAGE_ID} * { box-sizing: border-box; }\n`
    + `#${STAGE_ID} .nr-op-face { position: absolute; inset: 0; backface-visibility: hidden; -webkit-backface-visibility: hidden; overflow: hidden; }\n`
    // The reader's left half copied onto the board's inside is one flat picture: none of its parts is a layer of its own.
    + `#${STAGE_ID} .nr-op-face .lab, #${STAGE_ID} .nr-op-face .lab *, #${STAGE_ID} .nr-op-face .lab *::before, #${STAGE_ID} .nr-op-face .lab *::after { will-change: auto !important; }\n`
  // WebKit can paint the new document before pagereveal builds the stage.
  // Until then use the same shelf tone as the waiting phone picture. The
  // selector expires as soon as the stage is built or the opening aborts.
  const preview = !record.vt && !record.delight && !options.reduced ? primePhoneShelf(record) : null
  if (preview?.tone) style.textContent += `html[data-nr-book-opening=""],html[data-nr-book-opening=""] body { background-color:${preview.tone} !important; }\n`
  ;(doc.head || html).append(style)
  const primed = record.delight && !options.reduced ? primeFlight(record) : null
  const go = (given: ViewTransition | null) => {
    // Only a transition the library asked for. WebKit keeps the library's picture in front and never draws the book over
    // it (Anders's iPhone, 26 Dec 2026: the shelf dimmed, no book, then the title page), and both pages opt in for
    // Continue's sake: a page whose `pageshow` came before its first paint got one here.
    if (given && !record.vt) { try { given.ready.catch(() => {}); given.skipTransition() } catch { /* already over */ } }
    const vt = record.vt ? given : null
    preview?.root.remove()
    if (!openingFitsWindow(record, window.innerWidth, window.innerHeight)) {
      try { window.sessionStorage.removeItem('tinct:desk-shelf') } catch { /* unavailable */ }
      try { vt?.skipTransition() } catch { /* already over */ }
      style.remove()
      html.removeAttribute('data-nr-book-opening')
      html.removeAttribute('data-nr-delight-opening')
      return
    }
    runOpening(record, options, { vt, style, preview, primed })
  }
  if ('onpagereveal' in window) window.addEventListener('pagereveal', event => go((event as Event & { viewTransition?: ViewTransition | null }).viewTransition ?? null), { once: true })
  else requestAnimationFrame(() => go(null))
}

function runOpening(record: OpeningRecord, options: { reduced: boolean; phone: () => boolean }, reveal: { vt: ViewTransition | null; style: HTMLStyleElement; preview: ReturnType<typeof primePhoneShelf>; primed: ReturnType<typeof primeFlight> | null }): void {
  const doc = document
  const html = doc.documentElement
  const style = reveal.style
  const W = window.innerWidth
  const H = window.innerHeight
  const leather = window.matchMedia(LEATHER_QUERY).matches
  const view: OpeningView = !options.phone() || (uprightTablet() && desktopLayout(record.bookId) === 'margin') ? (desktopLayout(record.bookId) === 'two-page' ? 'spread' : 'sheet') : 'page'
  // Too slow to start: the motion's first frame could not be drawn within 1.5 s of the tap.
  const slow = () => openingTooLate(Date.now() - record.at, false)
  // Too late to open onto: once the motion has started, the closed book waits for the reader until 4 s after the tap.
  // The animation clock's manual mode (delight/clock.ts, `?animClock=manual`): the frames are a test's to show, so nothing gives up.
  const manual = manualClock()
  const late = () => !manual && openingTooLate(Date.now() - record.at, true)
  // Book mode on the desktop's leather book (Anders, 16 Dec 2026; delight/bookOpening.ts): the reader opens the book
  // itself, on its own plate, from the closed book. Here the library's picture only fades into the room once the
  // reader is laid out. The phone (leather book step 6): the book lifts from the shelf whatever the cover's ground (it
  // is drawn in leather).
  const delight = view === 'spread' && leather
  let mode: Mode = options.reduced || delight ? 'fade' : (record.motion === 'cover' || view === 'page') && (manual || !slow()) ? 'cover' : 'settle'
  // Scroll mode on the leather book (step 5, Anders 16 Dec 2026): the reader unrolls the scroll itself
  // (delight/scrollMode.ts); the stack of sheets is not drawn, the shelf gives way to the room.
  // Scroll is the margin reader only: Compare keeps its stack of sheets (it has no scroll to unroll).
  if (view === 'sheet' && leather && mode === 'cover' && desktopLayout(record.bookId) === 'margin') mode = 'settle'
  const theme = record.theme
  const room = OPENING_ROOM[theme]
  const spreadPaper = room.paper
  html.setAttribute('data-nr-book-opening', view)
  // The reader draws its plate under this overlay (the opening is cut from it) and opens the book from S.open's t = 450,
  // where the library's flight left it (record.delight; library_2/leather-book.js).
  if (delight) html.setAttribute('data-nr-delight-opening', record.delight === 'return' ? 'flight-return' : record.delight ? 'flight' : '')
  else html.removeAttribute('data-nr-delight-opening')
  const trace: OpeningTrace = { view, mode, viewTransition: false, t0: null, ready: null, swing: null, end: null, settled: null }
  ;(window as unknown as { __tinctOpeningLast?: OpeningTrace }).__tinctOpeningLast = trace

  const stage = el(`position:fixed;left:0;top:0;width:${W}px;height:${H}px;z-index:2147483000;overflow:hidden;contain:strict;pointer-events:auto;`, null)
  stage.id = STAGE_ID
  stage.setAttribute('aria-hidden', 'true')
  stage.dataset.motion = view === 'spread' ? 'M-01' : view === 'sheet' ? 'M-02a' : 'M-02'
  html.append(stage)
  const roomLayer = el(`position:absolute;left:0;top:0;width:${W}px;height:${H}px;`, stage)
  // Hidden until the motion's first frame (the cover decoded): until then the library's picture shows the cover.
  const bookLayer = el(`position:absolute;left:0;top:0;width:${W}px;height:${H}px;view-transition-name:nr-opening-book;${mode === 'cover' ? 'visibility:hidden;' : ''}`, stage)

  const hold = (window as unknown as { __tinctOpeningHold?: OpeningHold }).__tinctOpeningHold ?? null
  let heldAt = 0
  /** ms since the first frame (in a test hold: the moment the motion is taken to stand at). */
  const clock = () => hold ? heldAt : t0 < 0 ? 0 : performance.now() - t0
  const anims: Animation[] = []
  const madeAt = new Map<Animation, number>()
  const run = (node: Element, frames: Keyframe[], timing: KeyframeAnimationOptions): Animation => {
    const animation = node.animate(frames, { fill: 'both', ...timing })
    anims.push(animation)
    madeAt.set(animation, clock())
    if (hold) animation.pause()
    return animation
  }
  /** The lift's animations, made at once and paused on their first frame, so the first paint is the shelf's cover. */
  const lift: Animation[] = []
  const held = (node: Element, frames: Keyframe[], timing: KeyframeAnimationOptions): Animation => {
    const animation = run(node, frames, timing)
    animation.pause()
    lift.push(animation)
    return animation
  }
  /** A value that changes in one frame at `at` ms (from now). */
  const step = (node: Element, property: string, from: string, to: string, at: number) =>
    run(node, [{ [property]: from }, { [property]: to }], { delay: Math.max(0, at), duration: 1, easing: 'steps(1, jump-start)' })

  let vt: ViewTransition | null = reveal.vt
  let vtFade: Animation | null = null
  let t0 = -1
  let readyInfo: OpeningReadyInfo | null = null
  let readyHandled = false
  let hurry = false
  let done = false
  const listeners: Array<() => void> = []

  // ── The view transition's library picture ──────────────────────────────────────────────────────────────────────
  const fadeLibrary = (duration: number, easing: string) => {
    if (!vt || vtFade) return
    try {
      vtFade = html.animate([{ opacity: 1 }, { opacity: 0 }], { duration, easing, fill: 'forwards', pseudoElement: '::view-transition-old(root)' })
      madeAt.set(vtFade, clock())
      if (hold) vtFade.pause()
      // No cover motion: the shelf's cover (when the library took it apart) goes with the library's picture.
      if (mode !== 'cover') run(html, [{ opacity: 1 }, { opacity: 0 }], { duration, easing, pseudoElement: '::view-transition-old(nr-opening-cover)' })
      vtFade.finished.then(() => { try { vt?.skipTransition() } catch { /* already over */ } }).catch(() => {})
    } catch {
      try { vt.skipTransition() } catch { /* already over */ }
    }
  }
  const endTransition = () => { try { vtFade?.finish() } catch { /* gone */ } try { vt?.skipTransition() } catch { /* over */ } }

  // ── Leaving ────────────────────────────────────────────────────────────────────────────────────────────────────
  const finish = () => {
    if (done) return
    done = true
    trace.end = performance.now()
    const moved = phone?.movedAt()
    if (moved != null) trace.moved = moved
    phone?.stop()
    trace.mode = mode
    endTransition()
    atRestDone()
    for (const off of listeners) off()
    stage.remove()
    style.remove()
    html.removeAttribute('data-nr-book-opening')
    html.removeAttribute('data-nr-delight-opening')
    html.removeAttribute('data-nr-scroll-flight')
    if ((window as unknown as { __tinctOpening?: OpeningBridge }).__tinctOpening === bridge) delete (window as unknown as { __tinctOpening?: OpeningBridge }).__tinctOpening
  }
  /** The overlay goes over `ms`; the reader underneath is what remains. */
  const leave = (ms: number) => {
    if (done) return
    if (ms <= 0) { finish(); return }
    run(stage, [{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'linear' }).finished.then(finish, finish)
  }
  /** (c) settle: the reader's open book fades in and rises; the room and any closed book here go. */
  const settle = () => {
    html.setAttribute('data-nr-arrive', 'settle')
    window.setTimeout(() => html.removeAttribute('data-nr-arrive'), OPENING_SETTLE_MS + 80)
    roomLayer.style.visibility = 'hidden'
    // The library's picture finishes its own fade (it started with the first frame); one never started just goes.
    if (!vtFade) endTransition()
    if (bookLayer.childElementCount) run(bookLayer, [{ opacity: 1 }, { opacity: 0 }], { duration: OPENING_SETTLE_MS, easing: 'ease-out' }).finished.then(finish, finish)
    else window.setTimeout(finish, OPENING_SETTLE_MS)
  }
  const fade = () => {
    if (vt && !vtFade) {
      roomLayer.style.visibility = 'hidden'
      fadeLibrary(OPENING_FADE_MS, 'linear')
      const fading = vtFade as Animation | null
      if (fading) fading.finished.then(finish, finish)
      else finish()
      return
    }
    leave(OPENING_FADE_MS)
  }

  // ── The scene ──────────────────────────────────────────────────────────────────────────────────────────────────
  const cover = doc.createElement('img')
  cover.alt = ''
  cover.decoding = 'sync'
  cover.src = record.cover
  const coverImg = (css: string, parent: HTMLElement) => {
    const img = cover.parentNode ? cover.cloneNode() as HTMLImageElement : cover
    img.style.cssText = css
    parent.append(img)
    return img
  }

  let startScene: () => void = () => {}
  /** Scroll mode's flight from the shelf (the standard opening; below): the library's picture is kept, not faded at the first frame. */
  let scrolling = false
  let phone: PhoneScene | null = null
  let swing: (readyAt: number) => void = () => { settle() }

  if (mode !== 'cover') {
    el(`position:absolute;left:0;top:0;width:${W}px;height:${H}px;${view === 'spread' ? roomBackground(theme, W, H) : `background:${view === 'sheet' ? room.margin : room.paper};`}`, roomLayer)
    startScene = () => { if (mode === 'settle' && !scrolling) fadeLibrary(OPENING_SETTLE_MS, 'ease-out') }
  } else if (view === 'spread') {
    // The cloth book is a tablet's (`leather` is the pointer that hovers), and a tablet's spread is the flat one.
    const geo = spreadOpening(W, H, theme, leather, !leather && W > H)
    ;({ startScene, swing } = spreadScene(geo))
  } else {
    if (view === 'sheet') ({ startScene, swing } = stackScene(sheetOpening(W, H)))
    else {
      // The phone and an upright iPad (its title page is one page, then Scroll): S.phonemorph (phoneOpening.ts).
      phone = phoneScene({ preview: reveal.preview, record, W, H, bookLayer, roomLayer, style, paper: spreadPaper, vt: () => vt, held: !!hold, finish: () => finish() })
      const scene = phone
      startScene = scene.startScene
      swing = () => {
        trace.landsAt = scene.landsAt
        if (hurry) { finish(); return }
        scene.swing(clock())
        trace.swing = performance.now()
      }
    }
  }

  function frontBoard(parent: HTMLElement, geo: SpreadOpening, cloth: { top: string; bottom: string }) {
    const { front, art } = geo
    const ground = el(`position:absolute;left:0;top:0;width:${front.w}px;height:${front.h}px;background:${record.ground};border-radius:0 2px 2px 0;`
      + `box-shadow:inset -1px 0 0 rgba(0,0,0,.10),inset 0 -1px 0 rgba(0,0,0,.12),inset 0 1px 0 rgba(255,255,255,.5);transform-origin:${art.x + art.w / 2}px 50%;will-change:transform;`, parent)
    coverImg(`position:absolute;left:${art.x}px;top:0;width:${art.w}px;height:${art.h}px;display:block;`, parent)
    // The spine's cloth comes round onto the front board (quarter binding): light themes only.
    const hinge = geo.board ? el(`position:absolute;left:0;top:0;width:11px;height:${front.h}px;${clothBackground(cloth.top, cloth.bottom, leather)}`
      + 'box-shadow:inset -1px 0 0 rgba(0,0,0,.28),inset 1px 0 0 rgba(255,255,255,.08);will-change:transform,opacity;', parent) : null
    return { ground, hinge }
  }

  function spreadScene(geo: SpreadOpening) {
    const { closed, front, art, leaf, spine } = geo
    const cloth = clothFor(record.bookId)
    const fx = closed.x, fy = closed.y
    // The room: its left half stays until the board lands; its right half has the closed book's place cut out, filled
    // by a plug until the reader's own page may show there, and goes as the reader's right half (its shadows) comes in.
    // Left of the spine the room has the open board's place cut out and filled by a plug: the room around it opens onto
    // the reader's own table (the open book's shadow on it) just before the board lands; the plug goes with the overlay.
    const lx0 = leaf.x, ly0 = leaf.y, lx1 = spine, ly1 = leaf.y + leaf.h
    const roomL = el(`position:absolute;left:0;top:0;width:${spine}px;height:${H}px;${roomBackground(theme, W, H, 0, 0)}`
      + `clip-path:polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${lx0}px ${ly0}px, ${lx1}px ${ly0}px, ${lx1}px ${ly1}px, ${lx0}px ${ly1}px, ${lx0}px ${ly0}px);will-change:opacity;`, roomLayer)
    el(`position:absolute;left:${lx0}px;top:${ly0}px;width:${lx1 - lx0}px;height:${ly1 - ly0}px;${roomBackground(theme, W, H, lx0, ly0)}`, roomLayer)
    const rx0 = fx - spine, ry0 = fy, rx1 = rx0 + closed.w, ry1 = fy + closed.h
    const roomR = el(`position:absolute;left:${spine}px;top:0;width:${W - spine}px;height:${H}px;${roomBackground(theme, W, H, spine, 0)}`
      + `clip-path:polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${rx0}px ${ry0}px, ${rx1}px ${ry0}px, ${rx1}px ${ry1}px, ${rx0}px ${ry1}px, ${rx0}px ${ry0}px);will-change:opacity;`, roomLayer)
    const plug = el(`position:absolute;left:${fx}px;top:${fy}px;width:${closed.w}px;height:${closed.h}px;${roomBackground(theme, W, H, fx, fy)}`, roomLayer)
    const shade = el(`position:absolute;left:${spine}px;top:${fy}px;width:${front.w}px;height:${front.h}px;opacity:0;will-change:opacity;`
      + 'background:linear-gradient(90deg,rgba(20,14,6,.32),rgba(20,14,6,.12) 55%,rgba(20,14,6,.05));', roomLayer)

    const persp = el(`position:absolute;left:0;top:0;width:${W}px;height:${H}px;perspective:2400px;perspective-origin:${spine}px ${fy + closed.h / 2}px;`, bookLayer)
    const book = el(`position:absolute;left:${fx}px;top:${fy}px;width:${closed.w}px;height:${closed.h}px;transform-origin:0 0;transform-style:preserve-3d;will-change:transform;`, persp)
    const lifted = el(`position:absolute;left:${art.x}px;top:0;width:${art.w}px;height:${closed.h}px;border-radius:3px;opacity:0;will-change:transform,opacity;`
      + `box-shadow:0 12px 28px rgba(8,4,2,.26),0 34px 70px -12px rgba(8,4,2,.32);transform-origin:${art.w / 2}px 50%;`, book)
    // The thickness: the page block's leaves, then the board (Dark: the block alone). The reader's own edges replace
    // these copies under the closed book once it is ready.
    const edgeW = closed.w - front.w, tailH = closed.h - front.h
    const thickness: HTMLElement[] = []
    const foreEdge = el(`position:absolute;left:${front.w}px;top:0;width:${edgeW}px;height:${closed.h}px;will-change:transform,opacity;`
      + (geo.board ? `${clothBackground(cloth.top, cloth.bottom, leather)}border-radius:0 4px 4px 0;` : ''), book)
    el(`position:absolute;left:0;top:${geo.board ? OPENING_BOOK.square : 0}px;width:${OPENING_BOOK.toCome}px;height:${front.h - (geo.board ? OPENING_BOOK.square : 0) + OPENING_BOOK.tail}px;${leavesBackground(theme, true, leather)}`, foreEdge)
    const tail = el(`position:absolute;left:0;top:${front.h}px;width:${closed.w}px;height:${tailH}px;transform-origin:${art.x + art.w / 2}px 0;will-change:transform,opacity;`
      + (geo.board ? `${clothBackground(cloth.top, cloth.bottom, leather)}border-radius:0 0 4px 0;` : ''), book)
    el(`position:absolute;left:0;top:0;width:${front.w + OPENING_BOOK.toCome}px;height:${OPENING_BOOK.tail}px;${leavesBackground(theme, false, leather)}`, tail)
    thickness.push(foreEdge, tail)
    // A still copy of the closed front board under the turning one: it stands for it while the turning board draws its
    // inside once, unseen (the warm-up), and goes when the swing starts.
    const under = el(`position:absolute;left:0;top:0;width:${front.w}px;height:${front.h}px;`, book)
    const underFront = frontBoard(under, geo, cloth)
    const turning = el(`position:absolute;left:0;top:0;width:${leaf.w}px;height:${leaf.h}px;transform-style:preserve-3d;transform-origin:0 50%;will-change:transform;`, book)
    const faceFront = el('', turning)
    faceFront.className = 'nr-op-face'
    const leafFront = frontBoard(faceFront, geo, cloth)
    const faceDark = el(`position:absolute;left:0;top:0;width:${front.w}px;height:${front.h}px;background:#000;opacity:0;will-change:opacity;`, faceFront)
    const faceBack = el('transform:rotateY(180deg);', turning)
    faceBack.className = 'nr-op-face'
    const backLight = el(`position:absolute;left:0;top:0;width:${leaf.w}px;height:${leaf.h}px;background:#fff;opacity:.12;will-change:opacity;`, faceBack)

    const k = art.w / front.w
    {
      held(book, [{ transform: spreadStart(geo, record.rect) }, { transform: 'none' }], { duration: OPENING_SPREAD.lift, easing: OPENING_EASE.grow })
      for (const part of [underFront, leafFront]) {
        held(part.ground, [{ transform: `scaleX(${k})` }, { transform: 'none' }], { duration: OPENING_SPREAD.lift, easing: OPENING_EASE.grow })
        if (part.hinge) held(part.hinge, [{ transform: `translateX(${art.x}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: OPENING_SPREAD.lift, easing: OPENING_EASE.grow })
      }
      held(foreEdge, [{ transform: `translateX(${-art.x}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: OPENING_SPREAD.lift, easing: OPENING_EASE.grow })
      held(tail, [{ transform: `scaleX(${art.w / closed.w})`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: OPENING_SPREAD.lift, easing: OPENING_EASE.grow })
      held(lifted, [{ opacity: 0, transform: 'none' }, { opacity: 1, transform: `scaleX(${front.w / art.w})`, offset: 0.45 }, { opacity: 0, transform: `scaleX(${front.w / art.w})` }],
        { duration: OPENING_SPREAD.liftShadow, easing: 'ease-in-out' })
    }
    const start = () => {
      if (!hold) for (const animation of lift) animation.play()
      // The library fades into the reader's room from the lift until after the board stands upright (owner, 9 Dec 2026).
      fadeLibrary(OPENING_SPREAD.roomEnd, OPENING_EASE.room)
    }

    const swingNow = (readyAt: number) => {
      const now = clock()
      const times = spreadSwing(readyAt)
      trace.swing = t0 + times.start
      trace.landsAt = times.land
      const at = (ms: number) => ms - now
      for (const part of [plug, ...thickness]) step(part, 'opacity', '1', '0', at(times.reveal))
      run(shade, [{ opacity: 0 }, { opacity: 1, offset: 10 / (times.start + OPENING_SPREAD.shadeOff - times.reveal), easing: OPENING_EASE.shade }, { opacity: 0 }],
        { delay: Math.max(0, at(times.reveal)), duration: times.start + OPENING_SPREAD.shadeOff - times.reveal, easing: 'linear' })
      step(under, 'opacity', '1', '0', at(times.start))
      run(faceDark, [{ opacity: 0 }, { opacity: 0.26 }], { delay: Math.max(0, at(times.start)), duration: OPENING_SPREAD.faceDark, easing: 'ease-in' })
      run(backLight, [{ opacity: 0.12 }, { opacity: 0 }], { delay: Math.max(0, at(times.start + OPENING_SPREAD.faceDark)), duration: OPENING_SPREAD.swing - OPENING_SPREAD.faceDark, easing: 'ease-out' })
      run(roomR, [{ opacity: 1 }, { opacity: 0 }], { delay: Math.max(0, at(times.right)), duration: OPENING_SPREAD.rightFade, easing: 'ease-out' })
      run(roomL, [{ opacity: 1 }, { opacity: 0 }], { delay: Math.max(0, at(times.left)), duration: OPENING_SPREAD.leftFade, easing: 'ease-out' })
      const turn = run(turning, [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(-180deg)' }], { delay: Math.max(0, at(times.start)), duration: OPENING_SPREAD.swing, easing: OPENING_EASE.swing })
      // Landing: the board's inside is the reader's own left half; the overlay leaves in the frame after.
      turn.finished.then(() => requestAnimationFrame(finish), () => {})
    }

    const prepare = async (readyAt: number) => {
      // The board's inside: the reader's own left half (its board, block and page, the title page and the ←), copied
      // into the turning board's back, so the board lands as the reader's left half (round 2: "it opens in place").
      if (!copyLeftHalf(faceBack, geo, backLight)) { trace.settled = 'the reader\'s book did not stand where the closed book stood'; mode = 'settle'; settle(); return }
      // Warm-up: the turning board shows its inside once, at 1 % and unseen, so no layer is drawn for the first time
      // mid-swing; the still copy stands for the cover meanwhile.
      turning.style.opacity = '0.01'
      turning.style.transform = 'rotateY(-179deg)'
      await frame(); await frame()
      turning.style.opacity = ''
      turning.style.transform = ''
      if (done) return
      if (hurry) { finish(); return }
      swingNow(Math.max(readyAt, clock()))
    }
    return { startScene: start, swing: (readyAt: number) => { void prepare(readyAt) } }
  }

  /**
   * The margin reader and Compare (MOTION M-02a, prototype): a bound stack of sheets comes from the shelf onto the title
   * page's sheet, lands on the table, rests, and its front sheet turns over the spine with a curl. Under it is the
   * reader's own front matter, already there: the room over it gives way while the stack rests, and only the stack's
   * own parts (its loose edges, its shadow on the table, the turning sheet) go as the sheet turns.
   */
  function stackScene(geo: PageOpening) {
    const { book: b, art } = geo
    const artMiddle = `${art.x + art.w / 2}px ${art.y + art.h / 2}px`
    const { strips: count, peak, rise } = OPENING_STACK
    // The room over the reader (the margin room, bar and notes column included) until it is ready; the shade the
    // turning sheet casts on the title page's sheet.
    const paper = el(`position:absolute;left:0;top:0;width:${W}px;height:${H}px;background:${room.margin};will-change:opacity;`, roomLayer)
    const shade = el(`position:absolute;left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px;opacity:0;will-change:opacity;`
      + 'background:linear-gradient(90deg,rgba(20,14,6,.30),rgba(20,14,6,.12) 45%,rgba(20,14,6,.03));', bookLayer)
    const persp = el(`position:absolute;left:0;top:0;width:${W}px;height:${H}px;perspective:1500px;perspective-origin:${b.x + b.w / 2}px ${b.y + b.h / 2}px;`, bookLayer)
    const book = el(`position:absolute;left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px;transform-origin:0 0;transform-style:preserve-3d;will-change:transform;`, persp)
    // Its shadow: lifted while it travels, then close on the table while it rests.
    const lifted = el(`position:absolute;left:0;top:0;width:${b.w}px;height:${b.h}px;opacity:0;transform-origin:${artMiddle};will-change:transform,opacity;`
      + 'box-shadow:0 14px 30px rgba(8,4,2,.22),0 34px 70px -12px rgba(8,4,2,.28);', book)
    const resting = el(`position:absolute;left:0;top:0;width:${b.w}px;height:${b.h}px;opacity:0;will-change:opacity;`
      + 'box-shadow:1px 2px 3px rgba(8,4,2,.16),3px 6px 14px -4px rgba(8,4,2,.18);', book)
    // The loose sheets under the front one, joined at the spine: their edges show a little at the fore-edge and the foot.
    const edges = el(`position:absolute;left:0;top:0;width:${b.w}px;height:${b.h}px;opacity:0;transform-origin:${artMiddle};will-change:transform,opacity;`, book)
    for (const [dx, dy] of [[4, 3], [2, 1.5]]) {
      el(`position:absolute;left:0;top:0;width:${b.w + dx}px;height:${b.h + dy}px;background:${spreadPaper};box-shadow:0 0 0 .5px rgba(32,26,19,.18);`, edges)
    }
    // The front sheet, flat (lift, landing, rest): the cover on its own ground, drawn down to the art at the first frame.
    const face = (parent: HTMLElement, left: number) => {
      const ground = el(`position:absolute;left:${-left}px;top:0;width:${b.w}px;height:${b.h}px;background:${record.ground};`, parent)
      coverImg(`position:absolute;left:${art.x - left}px;top:${art.y}px;width:${art.w}px;height:${art.h}px;display:block;`, parent)
      return ground
    }
    const flat = el(`position:absolute;left:0;top:0;width:${b.w}px;height:${b.h}px;`, book)
    const flatGround = face(flat, 0)
    flatGround.style.transformOrigin = artMiddle
    flatGround.style.willChange = 'transform'
    flatGround.dataset.nrOpeningGround = 'sheet'
    ;(flat.lastElementChild as HTMLElement).dataset.nrOpeningArt = 'sheet'
    // The front sheet turning: strips side by side, each a child of the one at its spine side, so that each turns on from
    // its neighbour's angle and the sheet bends. Each strip's face is its slice of the same picture, its back the paper.
    const sw = b.w / count
    // Shown by visibility, never opacity: an opacity on a 3D parent would flatten the strips and lose the perspective.
    const turnLayer = el(`position:absolute;left:0;top:0;width:${b.w}px;height:${b.h}px;visibility:hidden;transform-style:preserve-3d;`, book)
    turnLayer.dataset.nrOpeningTurn = 'sheet'
    const stripEls: HTMLElement[] = []
    const shades: HTMLElement[] = []
    const leaves: HTMLElement[] = []
    let parent = turnLayer
    for (let k = 0; k < count; k++) {
      const strip = el(`position:absolute;left:${k === 0 ? 0 : sw}px;top:0;width:${sw + .6}px;height:${b.h}px;transform-origin:0 50%;transform-style:preserve-3d;will-change:transform;`, parent)
      strip.dataset.nrOpeningStrip = String(k)
      const front = el(`position:absolute;inset:0;overflow:hidden;`, strip)
      face(front, k * sw)
      shades.push(el('position:absolute;inset:0;background:#000;opacity:0;will-change:opacity;', front))
      const back = el(`position:absolute;inset:0;background:${spreadPaper};transform:rotateY(180deg);`, strip)
      shades.push(el('position:absolute;inset:0;background:#000;opacity:0;will-change:opacity;', back))
      leaves.push(front, back)
      stripEls.push(strip)
      parent = strip
    }

    // The landing: from the shelf, to 2 % large over the sheet, then down onto the table.
    const up = `translate(${-b.w * rise / 2}px,${-b.h * rise / 2}px) scale(${1 + rise})`
    held(book, [
      { transform: pageStart(geo, record.rect), offset: 0, easing: OPENING_EASE.grow },
      { transform: up, offset: peak, easing: 'cubic-bezier(.3,0,.2,1)' },
      { transform: 'none', offset: 1 },
    ], { duration: OPENING_STACK.lift })
    for (const part of [flatGround, lifted, edges]) {
      held(part, [{ transform: pageGroundStart(geo), offset: 0, easing: OPENING_EASE.grow }, { transform: 'none', offset: peak }, { transform: 'none', offset: 1 }], { duration: OPENING_STACK.lift })
    }
    held(lifted, [{ opacity: 0 }, { opacity: 1, offset: 0.4 }, { opacity: 1, offset: peak }, { opacity: 0 }], { duration: OPENING_STACK.lift, easing: 'ease-in-out' })
    held(resting, [{ opacity: 0 }, { opacity: 0, offset: peak }, { opacity: 1 }], { duration: OPENING_STACK.lift, easing: 'ease-out' })
    held(edges, [{ opacity: 0 }, { opacity: 1, offset: 0.6 }, { opacity: 1 }], { duration: OPENING_STACK.lift, easing: 'linear' })

    const start = () => {
      if (!hold) for (const animation of lift) animation.play()
      fadeLibrary(OPENING_PAGE.roomEnd, OPENING_EASE.room)
    }
    const turnNow = (readyAt: number) => {
      const now = clock()
      const times = stackSwing(Math.max(readyAt, now))
      trace.swing = t0 + times.start
      trace.landsAt = times.land
      const at = (ms: number) => Math.max(0, ms - now)
      run(paper, [{ opacity: 1 }, { opacity: 0 }], { delay: at(times.reveal), duration: OPENING_STACK.reveal, easing: OPENING_EASE.room })
      // The flat sheet gives way to the strips (the same picture) in one frame as the turn starts.
      step(flat, 'opacity', '1', '0', at(times.start))
      step(turnLayer, 'visibility', 'hidden', 'visible', at(times.start))
      const turn = OPENING_STACK.turn
      for (const part of [edges, resting]) run(part, [{ opacity: 1 }, { opacity: 0 }], { delay: at(times.start), duration: 240, easing: 'ease-out', fill: 'forwards' })
      run(shade, [{ opacity: 0 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }], { delay: at(times.start), duration: turn, easing: 'ease-in-out' })
      // Each strip's angle relative to its spine-side neighbour, sampled from stackAngles. Each strip is lit by its own
      // angle (the light from the upper left, in front): the face darkens as it turns away, the back is darkest edge-on
      // and lightens as it comes round, so the bend shows as a run of shades along the curl.
      const samples = 40
      const frames: Keyframe[][] = stripEls.map(() => [])
      const shadeFrames: Keyframe[][] = shades.map(() => [])
      // Which side of each strip shows, by its own angle (the face up to edge-on, then the back; backface-visibility alone
      // let the face show through on the far side), times the closing fade of the turned sheet.
      const leafFrames: Keyframe[][] = leaves.map(() => [])
      const closing = (t: number) => t <= 1 - OPENING_STACK.fade ? 1 : 1 - ((t - (1 - OPENING_STACK.fade)) / OPENING_STACK.fade) ** 2
      for (let i = 0; i <= samples; i++) {
        const t = i / samples
        const angles = stackAngles(t)
        angles.forEach((angle, k) => {
          frames[k].push({ offset: t, transform: `rotateY(${(angle - (k ? angles[k - 1] : 0)).toFixed(3)}deg)` })
          const cos = Math.cos(angle * Math.PI / 180)
          leafFrames[2 * k].push({ offset: t, opacity: (cos >= 0 ? closing(t) : 0).toFixed(3) })
          leafFrames[2 * k + 1].push({ offset: t, opacity: (cos < 0 ? closing(t) : 0).toFixed(3) })
          shadeFrames[2 * k].push({ offset: t, opacity: (0.32 * (1 - Math.max(0, cos))).toFixed(3) })
          shadeFrames[2 * k + 1].push({ offset: t, opacity: (0.26 * (1 + Math.min(0, cos))).toFixed(3) })
        })
      }
      stripEls.forEach((strip, k) => run(strip, frames[k], { delay: at(times.start), duration: turn, easing: 'linear' }))
      shades.forEach((node, k) => run(node, shadeFrames[k], { delay: at(times.start), duration: turn, easing: 'linear' }))
      // Turned over, the sheet lies left of the spine, beyond the reader's own sheet: it goes, so only the reader remains.
      leaves.forEach((leaf, k) => run(leaf, leafFrames[k], { delay: at(times.start), duration: turn, easing: 'linear' }))
      run(stripEls[0], [{ opacity: 1 }, { opacity: 1 }], { delay: at(times.start), duration: turn }).finished.then(() => requestAnimationFrame(finish), () => {})
    }
    return { startScene: start, swing: (readyAt: number) => { if (hurry) finish(); else turnNow(readyAt) } }
  }

  /**
   * The reader's left half, copied into the turning board's back: its root (for the styles), then either its book with
   * the title page facing chapter 1 (the landing) or, on a layout with no landing spread, the front matter's first
   * spread (the title page on its left page). Ids and test ids are taken off the copy. False when there is nothing to
   * copy, or when the reader's book does not stand where the closed book stood (then (c), never a board landing askew).
   */
  function copyLeftHalf(face: HTMLElement, geo: SpreadOpening, before: HTMLElement): boolean {
    const lab = doc.querySelector<HTMLElement>('.lab[data-new-reader="1"]')
    if (!lab) return false
    const landing = lab.querySelector<HTMLElement>('.nr-front.is-landing')
    const front = landing ? null : lab.querySelector<HTMLElement>('.nr-front.is-spread[data-testid="nr-front"]')
    const wrap = landing ? lab.querySelector<HTMLElement>('.lab-page-wrap[data-nr-surface]') : null
    const book = (landing ? wrap : front)?.querySelector<HTMLElement>('.nr-book')
    if (!book || (!landing && !front)) return false
    const page = book.querySelector<HTMLElement>('.nr-page.is-right')?.getBoundingClientRect()
    if (!page || Math.abs(page.left - geo.spine) > 1.5 || Math.abs(page.top - geo.book.y) > 1.5 || Math.abs(page.width - geo.front.w) > 1.5) return false
    const root = lab.cloneNode(false) as HTMLElement
    for (const [property, value] of [['position', 'absolute'], ['left', `${-geo.leaf.x}px`], ['top', `${-geo.leaf.y}px`], ['width', `${W}px`], ['height', `${H}px`],
      ['min-height', '0'], ['margin', '0'], ['padding', '0'], ['background', 'none'], ['overflow', 'hidden'], ['contain', 'layout paint'], ['pointer-events', 'none']]) {
      root.style.setProperty(property, value)
    }
    if (landing && wrap) {
      const wrapCopy = wrap.cloneNode(false) as HTMLElement
      wrapCopy.append(book.cloneNode(true))
      root.append(wrapCopy, landing.cloneNode(true))
      const back = lab.querySelector<HTMLElement>('.nr-title-back')
      if (back) root.append(back.cloneNode(true))
    } else if (front) {
      root.append(front.cloneNode(true))
    }
    for (const node of [root, ...Array.from(root.querySelectorAll<HTMLElement>('[id], [data-testid]'))]) { node.removeAttribute('id'); node.removeAttribute('data-testid') }
    face.insertBefore(root, before)
    return true
  }

  // ── Book mode's flight (D12): the library navigated at the tap; the book flies here while the reader loads ──────
  // The library says so by leaving `tinct:desk-shelf` (not with ?opening=1, library_2/app.js `openingTwo`).
  // Consume the pair once, including stale data. The opening record has already passed the freshness
  // check. A previous tap, even on the same book, cannot supply its picture or its no-photo signal.
  type DeskShelf = Pick<OpeningRecord, 'bookId' | 'at' | 'vw' | 'vh'> & { picture?: unknown; card?: unknown; bound?: boolean; scroll?: unknown; lifted?: unknown; tone?: unknown; fly?: LibraryFlight }
  let kept: DeskShelf | null = null
  try {
    const src = window.sessionStorage.getItem('tinct:desk-shelf')
    window.sessionStorage.removeItem('tinct:desk-shelf')
    const desk = src ? JSON.parse(src) as DeskShelf | null : null
    if (desk && desk.bookId === record.bookId && desk.at === record.at && desk.vw === record.vw && desk.vh === record.vh) kept = desk
  } catch { /* no matching shelf */ }
  const flight = delight && mode === 'fade' && !!kept && kept.scroll !== true && !options.reduced
  // Scroll mode (the margin reader on the leather book): the library kept its picture for the scroll's own flight
  // (PROPOSAL.md § 3, the reference's S.fromlib 'scroll'; scrollFlight.ts). Without it the opening is as it was.
  const scrollFly = !flight && !!kept && kept.scroll === true && view === 'sheet' && leather && mode === 'settle' && !options.reduced && !hold && !manual && desktopLayout(record.bookId) === 'margin'
  // The library's picture (library_2/app.js, shelf-picture.js), kept behind the book until the cover opens; the
  // view transition's own picture ends once this one is on screen (Anders, 17 Dec 2026: the background changes only
  // as the book opens, gradually).
  // The desk and its bound cover now travel as one picture. On WebKit
  // a separate, initially empty named layer can lose the moving board.
  if (flight) {
    bookLayer.style.viewTransitionName = 'none'
    // The clipping stage must follow fullscreen even when the photo could not be stored.
    stage.style.width = roomLayer.style.width = '100vw'
    stage.style.height = roomLayer.style.height = '100dvh'
  }
  let shelf: HTMLImageElement | null = null
  let card: HTMLImageElement | null = null
  // The book the library has in the air: taken over here in its place and on its clock, first as the library's small
  // copies, then as the board this page draws (`startFlight`).
  type Taken = { wrap: HTMLElement; lift: HTMLElement; bk: HTMLElement; dark: HTMLElement; front: HTMLImageElement; print: HTMLElement; printImage: HTMLImageElement; flown: Animation[] }
  let taken: Taken | null = null
  const fly = flight && kept?.fly && Array.isArray(kept.fly.moves) && kept.fly.B?.w > 0 && kept.fly.ms > 0 ? kept.fly : null
  const flightTiming: KeyframeAnimationOptions = { duration: fly ? fly.ms + fly.tail : OPENING_FLIGHT.ms + OPENING_FLIGHT.tail, easing: 'linear', fill: 'both' }
  // An element's own style where its flight has it now: a busy compositor can show it before its track has taken over.
  const poseAsFlown = (...nodes: HTMLElement[]) => {
    for (const node of nodes) { const { transform, opacity } = getComputedStyle(node); node.style.transform = transform; if (opacity !== '1') node.style.opacity = opacity }
  }
  const castShadow = (B: OpeningRect, pad = 60) => {
    const canvas = doc.createElement('canvas')
    canvas.width = Math.round(B.w + 2 * pad); canvas.height = Math.round(B.h + 2 * pad)
    const sx = canvas.getContext('2d')
    if (sx) { sx.shadowColor = 'rgba(10,8,4,.5)'; sx.shadowBlur = 26; sx.shadowOffsetY = 21; sx.fillStyle = 'rgba(10,8,4,1)'; sx.fillRect(pad, pad, B.w, B.h); sx.globalCompositeOperation = 'destination-out'; sx.fillRect(pad, pad, B.w, B.h) }
    canvas.style.cssText = `position:absolute;left:${B.x - pad}px;top:${B.y - pad}px;width:${B.w + 2 * pad}px;height:${B.h + 2 * pad}px;transform-origin:50% 50%;will-change:transform,opacity;`
    return canvas
  }
  const takeOver = (from: LibraryFlight): Taken => {
    const { B, inset, cut } = from, picture = (src: string) => { const i = doc.createElement('img'); i.alt = ''; i.src = src; return i }
    const wrap = el('position:absolute;inset:0;pointer-events:none;', null)
    const lift = el(`position:absolute;inset:0;transform-origin:${B.x + B.w / 2}px ${B.y + B.h}px;${APPLE ? '' : 'transform-style:preserve-3d;'}`, wrap)
    const shadow = castShadow(B); lift.append(shadow)
    const bk = el(`position:absolute;left:${B.x}px;top:${B.y}px;width:${B.w}px;height:${B.h}px;transform-origin:50% 50%;will-change:transform;${APPLE ? '' : 'transform-style:preserve-3d;'}`, lift)
    bk.className = 'flybook'
    const front = picture(from.front); front.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;'
    front.setAttribute('data-nr-opening-card', '')
    const print = el(`position:absolute;inset:0;transform-origin:${inset.px / B.w * 100}% ${inset.py / B.h * 100}%;`, null)
    const printImage = picture(from.print)
    printImage.style.cssText = `position:absolute;left:${cut.x}px;top:${cut.y}px;width:${cut.w}px;height:${cut.h}px;`
    print.append(printImage); bk.append(front, print)
    const dark = el('position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;backface-visibility:hidden;will-change:opacity;', bk)
    const flown = [bk.animate(from.moves, flightTiming), print.animate(from.prints, flightTiming), shadow.animate(from.shadow, flightTiming), dark.animate(from.shade, flightTiming)]
    // Its start, not its present: a track given its present stands still until it is first painted, and the library's
    // book flies on meanwhile (a slow page took the book up behind where it was: a frame that shrank, 26 Dec 2026).
    const at = Math.min(Math.max(0, Date.now() - from.at), from.ms + from.tail - 1), began = performance.now() - at
    for (const track of flown) track.startTime = began
    return { wrap, lift, bk, dark, front, print, printImage, flown }
  }
  // The card at rest, under the lifted one, which covers it. The card's lift gives it a layer of its own, and a slow
  // WebKit shows the shelf without the card until that layer is drawn (0.4-1.5 s in CI, 23 Dec 2026).
  let resting: HTMLImageElement | null = null
  try {
    if ((flight || scrollFly) && kept && typeof kept.picture === 'string' && (fly || typeof kept.card === 'string')) {
      const primed = reveal.primed?.shelf?.src === kept.picture ? reveal.primed : null
      shelf = primed?.shelf ?? doc.createElement('img'); shelf.alt = ''
      // Drawn with this page's first frame: Chrome shows the library until then, and must not find an empty one.
      shelf.decoding = 'sync'; if (!primed) shelf.src = kept.picture
      if (flight && typeof kept.tone === 'string' && /^rgb\([\d, ]+\)$/.test(kept.tone)) shelf.style.backgroundColor = kept.tone
      shelf.setAttribute('data-nr-opening-shelf', 'over')
      shelf.style.cssText = `position:fixed;left:0;top:0;width:${W}px;height:${H}px;pointer-events:none;will-change:opacity;`
      roomLayer.append(shelf)
      if (fly) {
        shelf.style.width = '100vw'; shelf.style.height = '100dvh'; shelf.style.objectFit = 'cover'
        taken = takeOver(fly)
        if (typeof kept.tone === 'string' && /^rgb\([\d, ]+\)$/.test(kept.tone)) {
          shelf.style.backgroundColor = kept.tone
          style.textContent += `html[data-nr-book-opening=""],html[data-nr-book-opening=""] body { background-color:${kept.tone} !important; }\n`
        }
        bookLayer.append(taken.wrap)
        poseAsFlown(taken.bk, taken.print)
        // A window that changes before the board is drawn (`fitFlight` goes on from there).
        const { wrap } = taken, fit = () => {
          const k = Math.min(window.innerWidth / W, window.innerHeight / H)
          wrap.style.transformOrigin = '0 0'
          wrap.style.transform = `translate(${(window.innerWidth - W * k) / 2}px,${(window.innerHeight - H * k) / 2}px) scale(${k})`
        }
        window.addEventListener('resize', fit)
        listeners.push(() => window.removeEventListener('resize', fit))
      }
      // The tapped card as the shelf drew it, in its place until the flying book takes over (no empty slot, no jump).
      if (typeof kept.card === 'string' && !taken) {
      card = primed?.card ?? doc.createElement('img'); card.alt = ''; card.decoding = 'sync'; if (!primed?.card) card.src = kept.card
      card.setAttribute('data-nr-opening-card', '')
      const r = record.rect
      card.style.cssText = `position:absolute;left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px;pointer-events:none;`
      if (flight) {
        resting = card.cloneNode() as HTMLImageElement
        resting.removeAttribute('data-nr-opening-card')
        roomLayer.append(resting)
      }
      roomLayer.append(card)
      // Where the library's lift left it at rest. It stays there until the book takes it.
      if (flight && kept.lifted === true) card.style.transform = OPENING_LIFT.transform
      if (flight) {
        // The shelf was photographed at tap time. Keep that one picture covering
        // the live viewport, even if the window changes size before handover.
        shelf.style.width = '100vw'
        shelf.style.height = '100dvh'
        shelf.style.objectFit = 'cover'
        const faces = [card, resting]
        const fitCard = () => {
          // Match the centred object-fit: cover transform of the cutout.
          const k = Math.max(window.innerWidth / W, window.innerHeight / H)
          for (const face of faces) {
            if (face?.parentElement !== roomLayer) continue
            face.style.left = `${window.innerWidth / 2 + (r.x - W / 2) * k}px`
            face.style.top = `${window.innerHeight / 2 + (r.y - H / 2) * k}px`
            face.style.width = `${r.w * k}px`
            face.style.height = `${r.h * k}px`
          }
        }
        window.addEventListener('resize', fitCard)
        listeners.push(() => window.removeEventListener('resize', fitCard))
      }
      }
    }
  } catch { shelf = null; card = null; resting = null; taken = null }
  // The hero's full-bleed artwork and the leather board differ. Carry the actual card on the book
  // as it lifts, dissolving both it and the original library into the moving scene instead of cutting.
  const carryCard = (bk: HTMLElement, dark: HTMLElement, B: OpeningRect, inset: CoverInset | null, delay = 0) => {
    fadeLibrary(160, 'ease-out')
    if (!card) return
    const face = card
    face.removeAttribute('data-nr-opening-card')
    face.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;backface-visibility:hidden;'
    bk.insertBefore(face, dark)
    // Already bound cards stay full size. The hero's painting slides into the exact recess the board drew.
    const into = inset && !kept?.bound
      ? `translate(${inset.px / B.w * 100}%, ${inset.py / B.h * 100}%) scale(${inset.pw / B.w}, ${inset.ph / B.h})` : 'none'
    face.style.transformOrigin = '0 0'
    // A bound card is the board as the shelf painter drew it, and the board starts at that very size: it gives way there,
    // before the board has grown away from it (25 Dec 2026: the title was seen double for two frames).
    const gone = inset && !kept?.bound
      ? face.animate([{ transform: 'none' }, { transform: into, opacity: 1, offset: .78 }, { transform: into, opacity: 0 }], { delay, duration: 220, easing: 'ease-out', fill: 'forwards' })
      : face.animate([{ opacity: 1 }, { opacity: 0 }], { delay, duration: 60, easing: 'linear', fill: 'forwards' })
    gone.finished.then(() => face.remove(), () => face.remove())
  }
  scrolling = scrollFly && !!shelf && !!card
  // The reader's Scroll mode makes its unroll ahead and holds it for this flight (delight/scrollMode.ts).
  if (scrolling) html.setAttribute('data-nr-scroll-flight', '')
  let scroll: ScrollFlight | null = null
  const startScroll = () => {
    if (!scrolling || !shelf) return
    const picture = shelf
    scroll = scrollFlight({
      bookId: record.bookId, cover: record.cover, from: record.rect, W, H, layer: bookLayer,
      shown: (book, shade, box, inset) => {
        // Keep the artwork full size through the shift of the shelf beneath the scroll.
        carryCard(book, shade, box, inset, 50)
        trace.flight = performance.now()
        try { performance.mark('nr-opening-flight') } catch { /* no marks */ }
      },
      landed: waiting => { trace.landed = performance.now(); if (waiting) trace.waited = true },
      // The library's picture goes under the reader's scroll (the room's own layer, under the sheet and the bar),
      // whole, and dissolves into the room as the scroll opens: from the rollers' first frame, over 1.5 s.
      under: start => {
        const room = doc.querySelector<HTMLElement>('.lab[data-new-reader="1"] > .nr-room')
        if (!room || done) return false
        picture.style.position = 'absolute'
        room.prepend(picture)
        picture.setAttribute('data-nr-opening-shelf', 'under')
        roomLayer.style.visibility = 'hidden'
        trace.handover = performance.now()
        trace.scroll = { tip: start.at ?? (document.timeline.currentTime as number) + start.lead, inTime: start.lead > 0 }
        try { performance.mark('nr-opening-handover') } catch { /* no marks */ }
        const fade = picture.animate([{ opacity: 1 }, { opacity: 0 }], { duration: SCROLL_OPEN.dissolveMs, easing: SCROLL_OPEN.dissolveEase, fill: 'both' })
        startAfterTip(fade, start, SCROLL_OPEN.dissolveAt - SCROLL_OPEN.tip)
        fade.finished.then(() => picture.remove(), () => picture.remove())
        return true
      },
      done: finish,
      fail: () => leave(OPENING_FADE_MS),
    })
    listeners.push(() => scroll?.stop())
  }
  /** The reader is laid out: its Scroll mode says when the unroll is made (it comes with a lazy part of the reader). */
  const scrollReady = () => {
    const w = window as unknown as { __tinctScrollOpen?: ScrollOpen }
    let timer = 0
    const go = () => {
      window.clearTimeout(timer)
      window.removeEventListener(SCROLL_OPEN_READY, go)
      if (done) return
      if (w.__tinctScrollOpen && scroll) scroll.ready(w.__tinctScrollOpen)
      else leave(OPENING_FADE_MS)
    }
    if (w.__tinctScrollOpen) { go(); return }
    window.addEventListener(SCROLL_OPEN_READY, go)
    // No scroll to unroll (a reader that did not land at the book's start, or in another layout): a cross-fade.
    timer = window.setTimeout(go, 2500)
    listeners.push(() => { window.clearTimeout(timer); window.removeEventListener(SCROLL_OPEN_READY, go) })
  }
  let flightDone = () => {}
  const flightLanded = flight ? new Promise<void>(done => { flightDone = done }) : Promise.resolve()
  // The book lies still where the reader draws it and this overlay is gone: the reader's board may open.
  let atRestDone = () => {}
  const atRest = flight ? new Promise<void>(done => { atRestDone = done }) : Promise.resolve()
  // A reader not ready when the book comes in: its landing slows (LATE_TAIL_RATE) and the book then lies still, closed,
  // where the reader draws it; the board opens from rest once the reader is ready (delight/flyController.ts `resting`).
  // The give-up (OPENING_GIVE_UP_MS) still ends a wait that is too long: this overlay fades out.
  let settlingIn = false
  /** The flown book's front board and its print (the painting, on a canvas of its own), w × h CSS px. */
  const drawBoard = (L: LeatherBookModule, art: HTMLImageElement, grain: HTMLImageElement, colours: ReturnType<LeatherBookModule['leatherOf']>, w: number, h: number) => {
    const dpr = window.devicePixelRatio || 1
    const front = doc.createElement('canvas')
    front.className = 'front'
    front.width = Math.round(w * dpr); front.height = Math.round(h * dpr)
    const x = front.getContext('2d')
    x?.setTransform(dpr, 0, 0, dpr, 0, 0)
    const print = front.cloneNode(false) as HTMLCanvasElement
    print.dataset.nrFlightPrint = ''
    const printContext = print.getContext('2d')
    printContext?.setTransform(dpr, 0, 0, dpr, 0, 0)
    const inset = x && printContext && L.drawCover(x, w, h, { art, colours, leather: grain, unit: h, printContext })
    return { front, print, inset, w, h }
  }
  let boardAhead: Promise<ReturnType<typeof drawBoard> | null> = Promise.resolve(null)
  /** The board is drawn and painted unseen at once; the flight itself waits for `leave` (the library's picture is on screen). */
  const startFlight = (leave: Promise<void> | null = null) => {
    if (!flight) return
    const leaves = () => {
      trace.flight = performance.now()
      try { performance.mark('nr-opening-flight') } catch { /* no marks */ }
    }
    if (!leave) leaves()
    // The library's own copy of the leather book (library_2/leather-book.js, held to the reader's engine by
    // delight/leatherBook.parity.test.ts): already in the cache from the shelf, and not bundled into this head script.
    const url = LEATHER_BOOK_URL
    const image = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src })
    ;(import(/* @vite-ignore */ url) as Promise<LeatherBookModule>).then(async L => {
      const [art, grain] = await Promise.all([image(record.cover), L.leatherGrain()])
      if (done) return
      const colours = L.leatherOf(record.bookId)
      L.flightStyles()
      // Where the reader's closed book lies: its page block once laid out, else the library's estimate.
      const target = (): OpeningRect => {
        const pages = doc.querySelector<HTMLElement>('.lab[data-new-reader="1"] .lab-page-wrap')
        const b = pages?.getBoundingClientRect()
        if (!pages || !b || b.width <= 0 || b.height <= 0) return L.closedBookRect(L.readerBookGeom(W, H))
        const h = b.height
        // The page block where it is laid out: the reader's opening, once made, has already moved it to the closed book's place.
        const moved = parseFloat(getComputedStyle(pages).translate) || 0
        return L.closedBookRect({ W: b.width, H: h, mid: b.width / 2, L: b.left - moved, T: b.top, phone: false, ov: { l: .0224 * h, r: .0247 * h, t: .0067 * h, b: .0135 * h } })
      }
      // The book is drawn once, at the size it lands at, and flown by the compositor: flightPose sampled into keyframes
      // (the reader's page boots on the main thread under it; a per-frame redraw dropped frames there). Each frame's box
      // R is the landed box B translated and scaled about its centre (z scaled too, so the turn's depth is R's), with
      // the perspective at R's centre as the library's wrapper had it.
      L.flightStyles()
      const mine = taken, B = mine && fly ? fly.B : target()
      const wrap = mine?.wrap ?? el('position:absolute;inset:0;pointer-events:none;', null)
      // Keep the running animation in its original coordinates and fit that
      // whole shot, without stretching the print or restarting its clock.
      // The library's flight is drawn for the window it was tapped in.
      const vw = mine ? W : window.innerWidth, vh = mine ? H : window.innerHeight
      let scale = 1, dx = 0, dy = 0
      const fitFlight = () => {
        scale = Math.min(window.innerWidth / vw, window.innerHeight / vh)
        dx = (window.innerWidth - vw * scale) / 2
        dy = (window.innerHeight - vh * scale) / 2
        wrap.style.transformOrigin = '0 0'
        wrap.style.transform = `translate(${dx}px,${dy}px) scale(${scale})`
      }
      if (mine) fitFlight()
      window.addEventListener('resize', fitFlight)
      listeners.push(() => window.removeEventListener('resize', fitFlight))
      // The flight ends on the reader's own closed book, and with the reader ready the board opens at once (D12 "rests too
      // long on the front cover"); for a reader not ready the landing slows and the book lies still (LATE_TAIL_RATE).
      const lift = mine?.lift ?? el(`position:absolute;inset:0;transform-origin:${B.x + B.w / 2}px ${B.y + B.h}px;transform-style:preserve-3d;`, wrap)
      const bk = mine?.bk ?? el(`position:absolute;left:${B.x}px;top:${B.y}px;width:${B.w}px;height:${B.h}px;transform-style:preserve-3d;transform-origin:50% 50%;will-change:transform;`, lift)
      const fore = el(`position:absolute;top:0;left:${B.w}px;width:${B.w * .075}px;height:100%;transform-origin:0 50%;transform:rotateY(90deg);backface-visibility:hidden;`, bk)
      fore.className = 'fore'; fore.style.setProperty('--leather', colours.bottom)
      // WebKit can paint a preserve-3d descendant at its intrinsic size at
      // the viewport origin, bypassing even the board's static left/top.
      // Keep that pickup in layout coordinates and project the yaw into
      // its width. The paper turn and the reader's opening stay in 3D.
      const flatPickup = APPLE
      if (flatPickup) {
        lift.style.transformStyle = bk.style.transformStyle = 'flat'
        fore.remove()
      }
      bk.className = 'flybook'
      // Drawn while the card stood on the shelf (`boardAhead`), unless the reader's book turned out to lie elsewhere.
      const ahead = await boardAhead
      if (done) return
      const { front, print, inset } = ahead && Math.abs(ahead.w - B.w) < .01 && Math.abs(ahead.h - B.h) < .01 ? ahead : drawBoard(L, art, grain, colours, B.w, B.h)
      if (mine) mine.front.after(front)
      else bk.append(front)
      // Undo the board's independent width/height scaling before perspective.
      // Use the shelf painter's own fit at each size, including its spine allowance.
      const fitPrint = (w: number, h: number) => {
        if (!inset) return 'none'
        const r = L.coverInset(w, h, art)
        const ax = B.w / w, ay = B.h / h
        // In shares of the board, not pixels: WebKit's pickup lays the board out at each size, and pixels of the landed
        // board carried the painting off its left side for the whole flight.
        return `translate(${(r.px * ax - inset.px) / B.w * 100}%, ${(r.py * ay - inset.py) / B.h * 100}%) scale(${r.pw * ax / inset.pw}, ${r.ph * ay / inset.ph})`
      }
      if (inset) {
        print.style.transformOrigin = `${inset.px / B.w * 100}% ${inset.py / B.h * 100}%`
        if (mine) mine.print.after(print)
        else bk.append(print)
      }
      if (flatPickup) {
        front.style.backfaceVisibility = print.style.backfaceVisibility = 'visible'
      }
      /** The flight from where the card stands now: it is still rising while the board is painted. */
      const course = () => {
        const picked = card?.getBoundingClientRect()
        const origin = picked?.width ? { x: picked.x, y: picked.y, w: picked.width, h: picked.height } : record.rect
        const steps = 70, prints: Keyframe[] = [], moves: Keyframe[] = [], shadowMoves: Keyframe[] = [], lights: Keyframe[] = []
        for (let i = 0; i <= steps; i++) {
          const offset = i / steps
          const f = flightPose(offset, origin, B), R = f.R, sx = R.w / B.w, sy = R.h / B.h
          // At half width the tilted cover's near corner can rise above the
          // viewport. Flatten the arc on compact desks, preserving both ends.
          const lower = Math.max(0, Math.min(1, (1100 - W) / 30)) * 30 * f.arc
          prints.push({ offset, transform: fitPrint(R.w, R.h) })
          const opacity = String(Math.min(1, .3 + .7 * f.shadow))
          if (flatPickup) {
            const w = B.w * sx * Math.cos(f.rot * Math.PI / 180), h = B.h * sy
            // A flat translate and scale, so WebKit's compositor flies it too: laid out frame by frame it waited for the
            // reader's page, and stood on the shelf for up to 2.5 s (Anders's iPad, 25 Dec 2026).
            const to = `translate(${R.x + R.w / 2 - B.x - B.w / 2}px, ${R.y + lower + R.h / 2 - B.y - B.h / 2}px)`
            moves.push({ offset, transform: `${to} scale(${w / B.w}, ${h / B.h})` })
            shadowMoves.push({ offset, transform: `${to} scale(${w / B.w}, ${h / B.h})`, opacity })
          } else {
            const translate = `translate(${R.x + R.w / 2 - B.x - B.w / 2}px, ${R.y + lower + R.h / 2 - B.y - B.h / 2}px)`
            const scale = `scale3d(${sx}, ${sy}, ${sx})`
            moves.push({ offset, transform: `${translate} perspective(1700px) ${scale} rotateY(${f.rot}deg)` })
            shadowMoves.push({ offset, transform: `${translate} ${scale}`, opacity })
          }
          lights.push({ offset, filter: `brightness(${f.brightness.toFixed(3)})` })
        }
        return { prints, moves, shadowMoves, lights }
      }
      const timing = flightTiming
      let flown: Animation[]
      if (mine) {
        // Already in the air: the sharp board goes in under the same motion, and the small copies leave once it is painted.
        if (done) return flightDone()
        flown = mine.flown
        const follow = print.animate(fly!.prints, timing)
        follow.startTime = flown[1].startTime
        flown.push(follow)
        poseAsFlown(bk, print)
        // Painted unseen first: shown at once, WebKit drew the painting twice for two frames.
        front.style.opacity = print.style.opacity = '.01'
        void frame().then(frame).then(() => { front.style.opacity = print.style.opacity = ''; mine.front.remove(); mine.print.remove() })
      } else {
      // The shadow is drawn once, blurred, and moves with the book (an animated drop-shadow is blurred again each frame);
      // the board's shade is a black overlay's opacity (not a filter).
      const shadowCanvas = castShadow(B)
      lift.insertBefore(shadowCanvas, bk)
      const dark = el('position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;backface-visibility:hidden;will-change:opacity;', bk)
      // The first visible paint, including the texture upload, can take longer than the whole flight. The board is painted
      // unseen where the card stands, while the card goes on rising; then it takes the card from where that has come to,
      // and the compositor flies it at its own even speed (Anders, 25 Dec 2026: "moves slowly ... then all the sudden
      // speeds up", a busy page holding the frames back; and a clock already running lost the flight's first frames).
      const place = (at: ReturnType<typeof course>) => {
        bk.style.transform = String(at.moves[0].transform)
        shadowCanvas.style.transform = String(at.shadowMoves[0].transform)
        print.style.transform = String(at.prints[0].transform)
        shadowCanvas.style.opacity = String(at.shadowMoves[0].opacity)
      }
      if (done) return flightDone()
      place(course())
      wrap.style.opacity = '.01'
      bookLayer.append(wrap)
      await new Promise<void>(ok => requestAnimationFrame(() => requestAnimationFrame(() => ok())))
      if (leave) { await leave; leaves() }
      if (done) return flightDone()
      const { prints, moves, shadowMoves, lights } = course()
      place({ prints, moves, shadowMoves, lights })
      wrap.style.opacity = ''
      flown = [bk.animate(moves, timing), print.animate(prints, timing), shadowCanvas.animate(shadowMoves, timing), dark.animate(lights.map(f => ({ offset: f.offset, opacity: String(1 - Number(/[\d.]+/.exec(String(f.filter))?.[0] ?? 1)) })), timing)]
      card?.getAnimations().forEach(animation => animation.cancel())
      resting?.remove()
      if (shelf) carryCard(bk, dark, B, inset)
      else endTransition()
      }
      const { ms: near, tail } = fly ?? OPENING_FLIGHT, total = near + tail
      // All but there, and the reader is ready: the last few pixels at once, and the cover opens in the same movement.
      // Not ready yet: the last few pixels slowly, the book settling onto the table while the reader is made.
      // Either only once this page is the one seen: in the library's frame, until the library shows it, the library's copy
      // of the flight is on screen and plays on at its own speed, and this copy keeps the same time, or the book jumps
      // back where the frame comes up (check-new-reader-frame.mjs "on a page that stalls", iPad, 31 Dec 2026).
      const arrive = () => {
        if (done || flown[0].playState !== 'running') return
        const at = Number(flown[0].currentTime ?? 0)
        if (!readerFrameShown()) { requestAnimationFrame(arrive); return }
        if (at >= near && !readyHandled && !settlingIn) {
          settlingIn = true
          for (const track of flown) track.updatePlaybackRate(LATE_TAIL_RATE)
        }
        if (at < near || !readyHandled) { requestAnimationFrame(arrive); return }
        for (const track of flown) track.updatePlaybackRate(Math.max(1, (total - at) / (mine ? 60 : 80)))
      }
      requestAnimationFrame(arrive)
      await flown[0].finished.catch(() => undefined)
      // Where the reader laid out its book, when that is not where the flight took it to be (a reader laid out late).
      const landing = target()
      trace.boxes = { from: B, to: landing }
      // Map the live landing box back to the compositor's coordinates.
      const C = { x: (landing.x - dx) / scale, y: (landing.y - dy) / scale, w: landing.w / scale, h: landing.h / scale }
      const onto = `translate(${C.x + C.w / 2 - B.x - B.w / 2}px, ${C.y + C.h - B.y - B.h}px) scale(${C.w / B.w}, ${C.h / B.h})`
      if (Math.max(Math.abs(C.x - B.x), Math.abs(C.y - B.y), Math.abs(C.w - B.w), Math.abs(C.h - B.h)) > .5) {
        print.animate([{ transform: 'none' }, { transform: fitPrint(C.w, C.h) }], { duration: 210, easing: OPENING_EASE.grow, fill: 'forwards' })
        await lift.animate([{ transform: 'none' }, { transform: onto }], { duration: 210, easing: OPENING_EASE.grow, fill: 'forwards' }).finished.catch(() => undefined)
      }
      trace.landed = performance.now()
      if (!readyHandled && !done) trace.waited = true
      try { performance.mark('nr-opening-landed') } catch { /* no marks */ }
      flightDone()
    }).catch(() => flightDone())
  }

  // ── The bridge to the reader ───────────────────────────────────────────────────────────────────────────────────
  const onReady = () => {
    if (readyHandled || !readyInfo || t0 < 0 || done) return
    readyHandled = true
    window.clearTimeout(giveUp)
    trace.ready = performance.now()
    if (readyInfo.surface !== view && mode === 'cover') { mode = 'settle'; trace.settled = `the reader landed on a ${readyInfo.surface}` }
    // The phone's book rests in the middle for a late reader and then opens: a title page in its place is a jump.
    if (mode === 'cover' && !phone && late()) { mode = 'settle'; trace.settled = `the reader was not ready ${OPENING_LATE_MS / 1000} s after the tap` }
    // The desktop's flights stood on the shelf for the reader: the page quiet, the book flies.
    if (deskHeld && !deskMoved) { deskReady = true; return }
    landReady()
  }
  /** The reader is laid out (and, where the first frame was held for it, the book has started): the hand-over. */
  const landReady = () => {
    if (done) return
    if (mode === 'fade' && flight) {
      void flightLanded.then(() => requestAnimationFrame(() => {
        // The library's picture goes under the reader's book and stays whole while the cover swings; it dissolves into
        // the reader's room once the book lies open (Anders, 23 Dec 2026: "library fade should start once book has
        // opened not before").
        try { performance.mark('nr-opening-handover') } catch { /* no marks */ }
        const root = doc.querySelector<HTMLElement>('.lab[data-new-reader="1"]')
        if (shelf && root && !done) {
          // Into the reader's room (its own layer, under the book and the bar), over the room's colour.
          const room = root.querySelector<HTMLElement>(':scope > .nr-room')
          if (room) { shelf.style.position = 'absolute'; room.prepend(shelf) } else { shelf.style.zIndex = '0'; root.prepend(shelf) }
          const under = shelf
          // The reader's bar comes with its room.
          const comes = { delay: BOARD_SWING_MS * .85, duration: OPENING_ROOM_MS, easing: OPENING_EASE.room }
          // The bar and the foot line come with their room: nothing of the reader but the book over the library.
          for (const chrome of root.querySelectorAll<HTMLElement>(':scope > .nr-header, .nr-foot, .nr-margin-numbers')) {
            chrome.animate([{ opacity: 0 }, { opacity: 1 }], { ...comes, fill: 'backwards' })
          }
          // The compact desk's persistent turn tab belongs to the resting
          // book, not the shelf behind the swinging board.
          root.querySelector<HTMLElement>('.lab-page-turn')?.animate([{ opacity: 0 }, { offset: .5, opacity: 0 }, { opacity: 1 }], { ...comes, fill: 'backwards' })
          under.setAttribute('data-nr-opening-shelf', 'under')
          trace.handover = performance.now()
          under.animate([{ opacity: 1 }, { opacity: 0 }], { ...comes, fill: 'both' })
            .finished.then(() => under.remove(), () => under.remove())
        }
        finish()
      }))
      return
    }
    if (scrolling) { scrollReady(); return }
    if (mode === 'fade') { fade(); return }
    if (mode === 'settle') { settle(); return }
    if (hurry) { finish(); return }
    if (hold) heldAt = Math.max(0, hold.readyAt ?? OPENING_SPREAD.swingAt)
    swing(clock())
  }
  const bridge: OpeningBridge = {
    bookId: record.bookId,
    view,
    ready(info) { if (!readyInfo) { readyInfo = info; onReady() } },
    landed: () => atRest,
    resting: () => settlingIn || trace.landed != null,
    // A book flown back to its page (Book mode's return): the reader's opening says when it is ready, not the landing's
    // absence (LabApp aborts every opening that does not land); the give-up still holds.
    abort() { if (!readyHandled && (gaveUp || html.getAttribute('data-nr-delight-opening') !== 'flight-return')) { readyHandled = true; window.clearTimeout(giveUp); leave(OPENING_FADE_MS) } },
  }
  ;(window as unknown as { __tinctOpening?: OpeningBridge }).__tinctOpening = bridge
  let gaveUp = false
  /** The give-up came while the book was in the air: what ends the wait (a key or a click ends it at once). */
  let overdue: (() => void) | null = null
  const giveUp = hold || manual ? 0 : window.setTimeout(() => {
    const quit = () => {
      if (gaveUp || done || readyHandled) return
      // The reader's book is still hidden: leaving now would show an empty page. The closed book waits for it.
      if (performance.now() < OPENING_HIDDEN_CAP_MS && doc.querySelector('.lab:is([data-nr-fly="pending"], [data-nr-fly-boot="pending"]:not([data-nr-fly]))')) { window.setTimeout(quit, 200); return }
      gaveUp = true
      bridge.abort()
    }
    if (!flight || hurry || trace.landed != null) { quit(); return }
    // Fading now would cut a book in mid-air to a reader that is not laid out (Linux WebKit in CI, 23 Dec 2026).
    overdue = quit
    const cap = window.setTimeout(quit, OPENING_FLIGHT_CAP_MS)
    let grace = 0
    void flightLanded.then(() => { if (!done) grace = window.setTimeout(quit, OPENING_LANDED_GRACE_MS) })
    listeners.push(() => { window.clearTimeout(cap); window.clearTimeout(grace) })
  }, OPENING_GIVE_UP_MS)
  // The reader asked to abort before this bridge was up (openingBridge.ts openingAbort).
  if ((window as unknown as { __tinctOpeningAbortWanted?: boolean }).__tinctOpeningAbortWanted) bridge.abort()
  if (hold) {
    trace.control = {
      seek(ms: number) {
        phone?.seek(ms)
        // The view transition's own hold must not run out while a test takes its pictures.
        for (const animation of document.getAnimations()) {
          const pseudo = (animation.effect as KeyframeEffect | null)?.pseudoElement ?? ''
          if (pseudo.startsWith('::view-transition') && animation !== vtFade) animation.pause()
        }
        for (const animation of [...anims, ...(vtFade ? [vtFade] : [])]) {
          try { animation.pause(); animation.currentTime = Math.max(0, ms - (madeAt.get(animation) ?? 0)) } catch { /* gone */ }
        }
      },
      land() { finish() },
    }
  }

  // ── Interruptions: a key, click, wheel or touch finishes the motion at once (MOTION.md 0.6) ──────────────────────
  const interrupt = (event: Event) => {
    if (done) return
    if (event.type === 'keydown') { event.preventDefault(); event.stopImmediatePropagation() }
    if (hurry) return
    hurry = true
    for (const animation of anims) { try { animation.finish() } catch { /* infinite or gone */ } }
    endTransition()
    // Ready: the reader is under the overlay, laid out; it is simply there. Not yet: the closed book waits for it.
    if (readyHandled) finish()
    else overdue?.()
  }
  for (const type of ['keydown', 'pointerdown', 'wheel', 'touchstart'] as const) {
    const target: EventTarget = type === 'keydown' ? window : stage
    target.addEventListener(type, interrupt, { capture: true, passive: type !== 'keydown' })
    listeners.push(() => target.removeEventListener(type, interrupt, { capture: true }))
  }

  // ── The desktop's flights (Book mode's, Scroll mode's) leave the shelf as soon as the board is drawn ──────────
  // They stood there for a quiet page from 18 Dec 2026 ("the first opening choppy, the second smooth"), 1 to 2.5 s after
  // the tap (Anders, 25 Dec 2026: "the opening is still gradual"). The flight is the compositor's own now, so a page that
  // is loading under it does not hold its frames. A reader not there when the book lands is waited for on the table.
  const deskHeld = openingTwo() && (flight || scrolling) && !hold && !manual
  let deskMoved = false
  let deskReady = false
  let deskTimer = 0
  let leaveShelf = () => {}
  const deskMove = () => {
    if (deskMoved || done) return
    deskMoved = true
    window.clearTimeout(deskTimer)
    trace.moved = performance.now()
    leaveShelf()
    startScroll()
    // The reader said it was laid out while the card stood (the page then went quiet, or the cap came first): on.
    if (deskReady) landReady()
  }
  listeners.push(() => { window.clearTimeout(deskTimer) })
  // What the flight draws with (startFlight, scrollFlight.ts) is fetched and decoded while the card stands: the leather
  // book's module (the reader's address of it is not the one the library's page cached), its grain and the cover.
  if (deskHeld) {
    // The board is drawn here too, at the size the reader's closed book will have: 60 ms that stood at the take-off.
    boardAhead = (async () => {
      const { L, art, grain } = await (reveal.primed ?? primeFlight(record)).parts
      if (done || !flight) return null
      const box = L.closedBookRect(L.readerBookGeom(W, H))
      return drawBoard(L, art, grain, L.leatherOf(record.bookId), box.w, box.h)
    })().catch(() => null)
    startFlight(new Promise<void>(ok => { leaveShelf = ok }))
  }

  // ── The first frame: the library's view transition (if any) has started, the cover is decoded ───────────────────
  const revealed = true
  let decoded = mode !== 'cover'
  const begin = () => {
    if (!revealed || !decoded || t0 >= 0 || done) return
    requestAnimationFrame(now => {
      if (done) return
      t0 = now
      trace.t0 = now
      trace.viewTransition = !!vt
      // The book takes over from the library's own picture of the cover, in one frame.
      if (mode === 'cover') {
        bookLayer.style.visibility = ''
        style.textContent += '::view-transition-old(nr-opening-cover) { opacity: 0; }\n'
      }
      // A complete shelf and card can take over now. Leaving the frozen
      // library on top hides the card's lift until the reader is ready.
      if (taken) fadeLibrary(1, 'linear')
      else if (flight && shelf && card) {
        fadeLibrary(1, 'linear')
        // The old shelf contains the unlifted jacket. Moving the new one
        // before the handoff shows two outlines on a slow decode.
        const lift = () => {
          if (!deskHeld || deskMoved || done || kept?.lifted || card?.parentElement !== roomLayer) return
          card.animate([{ transform: 'none' }, { transform: `translateY(-${OPENING_FLIGHT.liftedUp}px) scale(${OPENING_FLIGHT.liftedScale})` }],
            { duration: 460, easing: 'ease-out', fill: 'forwards' })
        }
        if (vtFade) void vtFade.finished.then(lift, lift)
        else lift()
      }
      startScene()
      // Only wait on a visible first frame. With neither a usable picture
      // nor a browser snapshot, start the board immediately.
      if (deskHeld && taken) deskMove()
      else if (deskHeld && (shelf || vt)) {
        // The compositor flies the book, whatever the page is loading: it leaves as soon as its board is drawn.
        void boardAhead?.then(deskMove, deskMove)
        deskTimer = window.setTimeout(deskMove, DESK_BOARD_CAP_MS)
      }
      else if (deskHeld) deskMove()
      else { startFlight(); startScroll() }
      onReady()
    })
  }
  if (shelf && (card || taken)) {
    decoded = false
    const faces = taken ? [taken.front, taken.printImage] : [card!, resting]
    const ready = (valid: boolean) => {
      if (done) return
      // The photograph has a hole where the jacket belongs. Never use
      // either half alone. Book can fly without photos, Scroll unrolls in place.
      if (!valid || !shelf?.naturalWidth || !faces[0]?.naturalWidth) {
        taken?.wrap.remove()
        taken = null
        shelf?.remove()
        card?.remove()
        resting?.remove()
        shelf = card = resting = null
        scrolling = false
        html.removeAttribute('data-nr-scroll-flight')
      }
      decoded = true
      begin()
    }
    void Promise.all([shelf, ...faces].map(picture => picture?.decode())).then(() => ready(true), () => ready(false))
  }
  else if (!decoded) {
    ;(phone ? phone.prepared : cover.decode()).then(() => { decoded = true; begin() }, () => { mode = 'settle'; trace.settled = 'the cover could not be drawn'; decoded = true; begin() })
  } else begin()
}
