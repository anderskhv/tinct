import { layoutTrace, layoutTraceOn } from './labLayoutTrace'

/** Production desktop still uses the vertical Chat / Feed / Cast rails. */
export const PRODUCTION_DESKTOP_PANES = ['Chat', 'Feed', 'Cast'] as const

/** The lab desktop right pane is Chat only. */
export const LAB_DESKTOP_PANES = ['Chat'] as const

export type ProductionDesktopPane = typeof PRODUCTION_DESKTOP_PANES[number]
export type LabDesktopPane = typeof LAB_DESKTOP_PANES[number]

/** One lab surface at a time. The ears cannot hear and talk together. */
export type LabChromeState = 'reading' | 'hearing' | 'talking'
export type LabReturnTo = 'reading' | 'hearing'

export function isProductionDesktopPane(label: string): label is ProductionDesktopPane {
  return (PRODUCTION_DESKTOP_PANES as readonly string[]).includes(label)
}

export function isLabDesktopPane(label: string): label is LabDesktopPane {
  return (LAB_DESKTOP_PANES as readonly string[]).includes(label)
}

export type LabSurface = 'desktop' | 'phone'

export type LabPageGeometry = { width: number; height: number }

/** A settled page list is valid only for the box it was painted into. */
export function labPageGeometryChanged(
  previous: LabPageGeometry | null,
  next: LabPageGeometry,
  tolerance = 1,
): boolean {
  if (!previous) return false
  return Math.abs(previous.width - next.width) > tolerance
    || Math.abs(previous.height - next.height) > tolerance
}

/**
 * Whether pages were laid out for the shell as tall as it is now. Pages from
 * another height (a keyboard had the window short, the phone was turned) are
 * not ones to keep on screen "exactly as laid out" (LabApp's page freeze,
 * LabNativePaginator's keepPages): kept, a half-height page stayed half
 * height in the full shell. A height that was never measured says nothing.
 */
export function labPageMapFitsShell(
  mapShellHeight: number | null | undefined,
  shellHeight: number | null | undefined,
  tolerance = 1,
): boolean {
  if (!mapShellHeight || !shellHeight || mapShellHeight <= 0 || shellHeight <= 0) return true
  return Math.abs(mapShellHeight - shellHeight) <= tolerance
}

export function labVisibleChrome(state: LabChromeState, peekBook: boolean): LabChromeState {
  return peekBook ? 'reading' : state
}

export function labStatusLine(
  state: LabChromeState,
  chapterLabel: string,
  surface: LabSurface = 'desktop',
): string {
  if (state === 'talking') {
    return surface === 'phone'
      ? 'Talking · tap the circle to stop'
      : 'Talking · tap × to stop'
  }
  // No label while the chapter is still being resolved: the status names a
  // chapter only once it is the one that will be read.
  if (state === 'hearing') return chapterLabel ? `Hearing · ${chapterLabel}` : 'Hearing'
  return chapterLabel ? `Reading · ${chapterLabel}` : 'Reading'
}

export function labAfterTalk(returnTo: LabReturnTo): LabChromeState {
  return returnTo
}

export const LAB_CONNECTING_FAIL_MS = 8000

export function labVoicePhaseLabel(phase: 'idle' | 'connecting' | 'listening' | 'thinking' | 'speaking' | 'checking' | 'preparing'): string | null {
  if (phase === 'connecting') return 'Connecting'
  if (phase === 'listening') return 'Listening'
  if (phase === 'thinking') return 'Thinking'
  if (phase === 'speaking') return 'Speaking'
  // Voice V2 only.
  if (phase === 'checking') return 'Checking text'
  if (phase === 'preparing') return 'Preparing answer'
  return null
}

export type LabLayoutHint = 'phone' | 'desktop' | null

/**
 * Viewports that get the phone surface (single column, phone chrome). Until
 * 2026-09-11 this was `(max-width: 1024px)`, which put every tablet — an
 * iPad in landscape included — on the phone layout: one 620px column in the
 * middle of a 1024px page with 200px margins either side. Now:
 *
 *  - under 900px wide: phone, whatever the orientation (a phone, a small
 *    tablet held upright, a narrow window);
 *  - 900–1024px wide in PORTRAIT: phone surface still (an iPad upright is
 *    768–834px wide; two desktop columns would be too narrow to read), but
 *    lab.css widens the measure and steps the type down from 700px;
 *  - 900px and wider in LANDSCAPE: the desktop surface, whose measured
 *    two-column spread is the layout an open book has.
 *
 * `isLabPhoneSurface` still forces the phone surface for an iPhone user
 * agent, a touch screen at most 430px wide, and a `/reader?layout=phone` override.
 */
export const LAB_PHONE_QUERY = '(max-width: 899px), ((max-width: 1024px) and (orientation: portrait))'

/** iPhone Safari can report a wide layout-viewport (desktop site / 980px). */
export function isIosHandheldUserAgent(userAgent: string): boolean {
  return /iPhone|iPod/i.test(userAgent)
}

/**
 * An iPhone Duo opened flat and turned sideways: an iPhone by name, with a window no other iPhone has (951 × 585 with
 * Safari's bar showing; the largest ordinary iPhone sideways is 440 high). It reads the open book, as an iPad sideways
 * does (Anders, 25 Dec 2026). Upright, closed or beside another window it is a phone. The window alone decides, so
 * opening or closing it moves the reader between the two at the same word, as turning an iPad does.
 */
export function isUnfoldedIphone(input: { userAgent?: string; width?: number; height?: number }): boolean {
  return isIosHandheldUserAgent(input.userAgent ?? '') && unfoldedWindow(input.width, input.height)
}
/** That window alone; small, because the reader's head script carries it (readerBootEntry.test.ts). */
const unfoldedWindow = (width?: number, height?: number): boolean => width! > 899 && width! < 1001 && height! > 539 && height! < 701

/**
 * Whether opening a companion should unlock the narration element inside the
 * tap (`useLabListen.unlockPlayback`). Only iOS/iPadOS and touch-first devices
 * need it: their WebKit refuses play() outside a gesture. A desktop with a
 * fine pointer never does, and there the muted unlock still starts audio
 * output, which can pull shared Bluetooth headphones (AirPods automatic
 * switching) away from a phone and stop its music (owner report, 2026-10-08).
 */
export function labNeedsGestureAudioUnlock(input: {
  userAgent?: string
  maxTouchPoints?: number
  /** `(pointer: coarse)`: the primary pointer is a finger. */
  primaryCoarse?: boolean
  /** `(hover: none)`: the primary pointer cannot hover. */
  primaryHoverNone?: boolean
}): boolean {
  const ua = input.userAgent ?? ''
  if (isIosHandheldUserAgent(ua) || /iPad/i.test(ua)) return true
  // iPadOS Safari reports a Mac user agent; only touch tells it apart.
  if (/Macintosh/i.test(ua) && (input.maxTouchPoints ?? 0) > 1) return true
  return !!input.primaryCoarse || !!input.primaryHoverNone
}

export function isLabPhoneSurface(input: {
  override?: LabLayoutHint
  matchMediaPhone?: boolean
  userAgent?: string
  innerWidth?: number
  innerHeight?: number
  maxTouchPoints?: number
  screenWidth?: number
}): boolean {
  if (input.override === 'phone') return true
  if (input.override === 'desktop') return false
  if (input.userAgent && isIosHandheldUserAgent(input.userAgent)) return !unfoldedWindow(input.innerWidth, input.innerHeight)
  const touch = (input.maxTouchPoints ?? 0) > 0
  if (touch && typeof input.screenWidth === 'number' && input.screenWidth <= 430) return true
  if (typeof input.innerWidth === 'number' && input.innerWidth <= 430) return true
  if (input.matchMediaPhone) return true
  return false
}

/**
 * The browser's inputs to `isLabPhoneSurface`, read now. The reader's own
 * surface test (LabApp) and the reader's boot (continueLatest.ts) share it, so
 * both agree on which device is a phone.
 */
export function labPhoneSurfaceInput(override?: LabLayoutHint): Parameters<typeof isLabPhoneSurface>[0] {
  if (typeof window === 'undefined') return { override }
  let matchMediaPhone = false
  try { matchMediaPhone = typeof window.matchMedia === 'function' ? window.matchMedia(LAB_PHONE_QUERY).matches : false } catch { matchMediaPhone = false }
  // A portrait mouse window can still fit two pages. The tablet media query
  // decides only the tablet's surface, not a split desktop's.
  if (typeof document !== 'undefined' && document.documentElement.getAttribute('data-new-reader') === '1'
    && !window.navigator.maxTouchPoints && labAppearanceDevice(labAppearanceDeviceInput()) === 'desktop') {
    matchMediaPhone = window.innerWidth < NR_SPREAD_MIN_WIDTH
  } else if (!matchMediaPhone && labNarrowDesktopWindow()) matchMediaPhone = true
  return {
    override,
    matchMediaPhone,
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    maxTouchPoints: typeof navigator !== 'undefined' ? navigator.maxTouchPoints : 0,
    screenWidth: window.screen?.width,
  }
}

/**
 * Which appearance profile (labPrefs: theme, face, size, spacing, margins) the device keeps, whatever its window's
 * width (Anders, 17 Dec 2026: "a mobile style UI on desktop should retain desktop settings even when small"). Layout
 * follows the width; settings follow the device. Read from the device itself, never from the window:
 *
 * - 'phone': the browser says it is a mobile (UA-CH `navigator.userAgentData.mobile`), an iPhone or iPod, an Android
 *   phone (an Android tablet leaves `Mobile` out of its user agent), or a touch screen whose short side is a phone's
 *   (at most 500 CSS px; labDesktopLayout.isPhoneDevice);
 * - 'desktop': a computer: none of those, not an iPad (whose Safari names a Mac but touches), and a main pointer that
 *   can hover (a mouse or trackpad; a touchscreen laptop counts). The reader's boot script asks the same of
 *   `(hover: hover)` for its first paint (readerBootEntry.ts);
 * - null: a touch-first device that is not a phone (a tablet), or nothing known. Its profile follows the surface as
 *   before, so an iPad keeps the settings it has in each orientation.
 */
export type LabAppearanceDeviceInput = {
  userAgent?: string
  platform?: string
  /** UA-CH `navigator.userAgentData.mobile`; undefined where the browser has no client hints. */
  mobileHint?: boolean
  maxTouchPoints?: number
  screenShortSide?: number
  /** `(hover: none)`: the main pointer cannot hover. */
  primaryHoverNone?: boolean
}

export function labAppearanceDevice(input: LabAppearanceDeviceInput): 'phone' | 'desktop' | null {
  const ua = input.userAgent ?? ''
  const touch = input.maxTouchPoints ?? 0
  if (input.mobileHint === true || isIosHandheldUserAgent(ua) || (/\bAndroid\b/.test(ua) && /\bMobile\b/.test(ua))) return 'phone'
  if (touch > 0 && typeof input.screenShortSide === 'number' && input.screenShortSide > 0 && input.screenShortSide <= 500) return 'phone'
  if (/\biPad\b/.test(ua) || ((input.platform === 'MacIntel' || /\bMacintosh\b/.test(ua)) && touch > 1)) return null
  if (input.primaryHoverNone) return null
  // Nothing known about the pointer (no matchMedia): a screen with touch is left to the surface.
  if (input.primaryHoverNone === undefined && touch > 0) return null
  return 'desktop'
}

/**
 * The narrowest window the new reader's two-page spread is read in on a computer (owner ruling, Anders, 17 Dec 2026:
 * "stick with 2 page book until it's small enough we go to mobile style"; DECISIONS.md). The narrowest line the design
 * accepts is the phone's text block, 338 px at 19 px (17.8 em; measurements.md "Phone upright"); the spread sets 19.5 px
 * at the default setting, so a column needs 347 px; the spread's text block is (W − 128) ÷ 2 − 124, so a readable
 * standard margins fit at W ≥ 1070 px. At 940–1069 px the desk and page margins contract together
 * (core/styles.css), retaining that 347 px line. Below 940 px use the phone layout.
 */
export const NR_SPREAD_MIN_WIDTH = 940

/**
 * A computer's window too narrow for the new reader's spread: the new reader is on (the boot script's mark on
 * `<html>`), the device is a computer (`labAppearanceDevice`) and the window is under `NR_SPREAD_MIN_WIDTH`. Tablets and
 * phones keep their own rules; the old reader keeps `LAB_PHONE_QUERY`.
 */
export function labNarrowDesktopWindow(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false
  if (document.documentElement.getAttribute('data-new-reader') !== '1' || !(window.innerWidth < NR_SPREAD_MIN_WIDTH)) return false
  return labAppearanceDevice(labAppearanceDeviceInput()) === 'desktop'
}

/** The browser's inputs to `labAppearanceDevice`, read now. */
export function labAppearanceDeviceInput(): LabAppearanceDeviceInput {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return {}
  const media = (query: string) => { try { return typeof window.matchMedia === 'function' ? window.matchMedia(query).matches : undefined } catch { return undefined } }
  const hint = (navigator as Navigator & { userAgentData?: { mobile?: unknown } }).userAgentData?.mobile
  const screen = window.screen
  return {
    userAgent: navigator.userAgent,
    platform: navigator.platform,
    mobileHint: typeof hint === 'boolean' ? hint : undefined,
    maxTouchPoints: navigator.maxTouchPoints,
    screenShortSide: screen?.width > 0 && screen?.height > 0 ? Math.min(screen.width, screen.height) : undefined,
    primaryHoverNone: media('(hover: none)'),
  }
}

/** Footer chrome even if isPhone class is wrong on a narrow/iPhone surface. */
export function shouldShowLabPhoneFooter(input: {
  isPhone?: boolean
  override?: LabLayoutHint
  userAgent?: string
  innerWidth?: number
  innerHeight?: number
  maxTouchPoints?: number
  screenWidth?: number
}): boolean {
  if (input.override === 'desktop') return false
  if (input.isPhone) return true
  return isLabPhoneSurface({
    override: input.override,
    userAgent: input.userAgent,
    innerWidth: input.innerWidth,
    innerHeight: input.innerHeight,
    maxTouchPoints: input.maxTouchPoints,
    screenWidth: input.screenWidth,
  })
}

/**
 * Width decides LAYOUT; the pointer decides INTERACTION.
 *
 * A half-screen desktop window genuinely has less room, so it gets the
 * single-column layout — but it is still a mouse with hover and a keyboard,
 * and the visible previous/next buttons must not vanish with the width. Edge
 * tap-to-turn is the finger's affordance: a fingertip covers what it touches
 * and there is no hover to reveal a control. A touchscreen laptop reports
 * both and gets both — buttons for the mouse, taps for the finger.
 *
 * `any-pointer` / `any-hover` rather than `pointer` / `hover`: the primary
 * pointer on a touchscreen laptop can be either, and we want the union.
 */
export type LabTapTurnZones = 'all' | 'touch' | 'none'

export interface LabPageTurnAffordance {
  /** Visible previous/next page buttons. */
  buttons: boolean
  /** Which pointers may turn the page by tapping the outer thirds. */
  tapZones: LabTapTurnZones
}

export function labPageTurnAffordance(input: {
  override?: LabLayoutHint
  finePointer?: boolean
  coarsePointer?: boolean
  hover?: boolean
  primaryCoarse?: boolean
  primaryHoverNone?: boolean
}): LabPageTurnAffordance {
  if (input.override === 'phone') return { buttons: false, tapZones: 'all' }
  // The union above is the wrong question for a phone. A phone that supports
  // a stylus answers `(any-pointer: fine)` and `(any-hover: hover)` true, so
  // it used to read as a touchscreen laptop and take the desktop buttons.
  // The primary pointer settles it: a finger with no hover is a hand-held
  // surface whatever else the device can also be poked with.
  if (input.primaryCoarse && input.primaryHoverNone) return { buttons: false, tapZones: 'all' }
  const fine = !!input.finePointer || !!input.hover
  const coarse = !!input.coarsePointer
  // Nothing known (an old browser, a test renderer): offer both rather than
  // leave a reader with no way to turn the page.
  if (!fine && !coarse) return { buttons: true, tapZones: 'all' }
  if (fine && coarse) return { buttons: true, tapZones: 'touch' }
  return fine ? { buttons: true, tapZones: 'none' } : { buttons: false, tapZones: 'all' }
}

/** Does this pointer get edge tap-to-turn, given the surface's zone policy? */
export function labTapTurnAllowed(zones: LabTapTurnZones, pointerType?: string): boolean {
  if (zones === 'none') return false
  if (zones === 'all') return true
  return pointerType !== 'mouse'
}

/** A touch-capable tablet keeps the desktop spread but still needs its page surface wired. */
export function labPageTurnSurfaceEnabled(input: {
  phoneChrome: boolean
  buttons: boolean
  tapZones: LabTapTurnZones
  askOpen: boolean
  selectionOpen: boolean
}): boolean {
  if (input.askOpen || input.selectionOpen) return false
  return input.phoneChrome || input.tapZones === 'touch' || !input.buttons
}

/** Paused chrome is page-turn; playing chrome is transport. */
export function labBottomSlot(playing: boolean): 'page-turn' | 'transport' {
  return playing ? 'transport' : 'page-turn'
}

/** Previous/Next only while paused (Reading, or Hearing paused). */
export function labShowPageTurn(input: {
  playing: boolean
  phoneAsk: boolean
  pageCount: number
  canPrevChapter?: boolean
  canNextChapter?: boolean
}): boolean {
  if (input.playing || input.phoneAsk) return false
  return input.pageCount > 1 || !!input.canPrevChapter || !!input.canNextChapter
}

/** The reader rail keeps the same progress geometry in Read and Listen. */
export function labShowReaderRail(input: {
  phoneAsk: boolean
  phoneChrome: boolean
  pageCount: number
  playing: boolean
  canPrevChapter?: boolean
  canNextChapter?: boolean
}): boolean {
  if (input.phoneAsk) return false
  if (input.phoneChrome) return true
  return !input.playing && (input.pageCount > 1 || !!input.canPrevChapter || !!input.canNextChapter)
}

export type LabPhoneBarMode = 'reading' | 'hearing' | 'talking'

/** Phone footer / sheet mode. The Play | Chat | Talk bar stays on. */
export function labPhoneBarMode(
  state: LabChromeState,
  peekBook: boolean,
  phoneAskOpen: boolean,
): LabPhoneBarMode {
  if (phoneAskOpen || state === 'talking') return 'talking'
  if (state === 'hearing' && !peekBook) return 'hearing'
  return 'reading'
}

export const LAB_CHROME_GAP_PX = 8

/** CSS var: visible viewport height on phone (iOS visualViewport, not 100dvh). */
export const LAB_VVH_VAR = '--lab-vvh'

/** Prefer visualViewport.height (visible iOS chrome) over innerHeight. */
export function labVisualViewportHeightPx(
  viewportHeight?: number,
  innerHeight?: number,
  context?: { textEntryFocused?: boolean; scale?: number },
): number {
  const vv = typeof viewportHeight === 'number' && viewportHeight > 0 ? viewportHeight : 0
  const inner = typeof innerHeight === 'number' && innerHeight > 0 ? innerHeight : 0
  // A visual viewport shorter than the window with nothing to type into and
  // no pinch-zoom is a stale figure, not a keyboard: iOS kept one after a
  // Stripe round trip (10 Oct 2026) and the page came back short. The window
  // is the height then.
  if (context && vv > 0 && inner > 0 && vv < inner && !context.textEntryFocused && (context.scale ?? 1) <= 1.01) return Math.round(inner)
  return Math.round(vv || inner)
}

/**
 * Whether opening Chat should put the caret in the composer. On the desktop
 * layout with a fine pointer the reader expects to type straight away; on a
 * phone (or any touch surface) a programmatic focus() raises the keyboard
 * over the conversation, so the reader taps the field when they want it.
 * Layout alone is not enough: a tablet can show the desktop layout.
 */
export function labShouldAutofocusComposer(input: {
  phoneChrome: boolean
  /** `(pointer: fine)` match; null/undefined when matchMedia is unavailable. */
  pointerFine?: boolean | null
  maxTouchPoints?: number
}): boolean {
  if (input.phoneChrome) return false
  if (typeof input.pointerFine === 'boolean') return input.pointerFine
  return (input.maxTouchPoints ?? 0) === 0
}

/** A focused text field is the only thing that puts the software keyboard in front of the shell. */
export function labTextEntryFocused(active: Element | null | undefined): boolean {
  if (!active) return false
  if (active.tagName === 'TEXTAREA') return true
  if (active.tagName === 'INPUT') {
    const type = (active as HTMLInputElement).type
    return !['button', 'checkbox', 'color', 'file', 'image', 'radio', 'range', 'reset', 'submit'].includes(type)
  }
  return (active as HTMLElement).isContentEditable === true
}

/** A note sheet that docks itself above the software keyboard (useLabKeyboardDock.ts). */
export const LAB_KEYBOARD_SHEET_ATTR = 'data-lab-keyboard-sheet'

/**
 * Typing in a keyboard-docked sheet: the sheet rides on the keyboard, so the
 * shell keeps its height and the reader's page does not reflow or move.
 */
export function labKeyboardSheetFocused(active: Element | null | undefined): boolean {
  return labTextEntryFocused(active) && !!active?.closest?.(`[${LAB_KEYBOARD_SHEET_ATTR}]`)
}

/**
 * After a keyboard-docked sheet's field loses the focus the keyboard is still
 * on its way down and the window's figures are mid-animation: the shell keeps
 * its height this long. Shorter than the last measurement a lost focus
 * schedules (1200 ms), which takes the true height.
 */
export const LAB_KEYBOARD_SHEET_HOLD_MS = 1000

/**
 * The shell's height while a keyboard-docked sheet's keyboard is up
 * (`holding`): never less than it was before the keyboard came, at the same
 * window width. The visual viewport is already left out of it then
 * (labVisualViewportHeightPx), but the window's own height can drop too: a
 * window panned past the document's end to show the field can report only
 * what is left of it, and some browsers resize the window for the keyboard.
 * The shell took that height, the chapter was laid out again in half-height
 * pages behind the card, and a follow-up that opened Chat kept such a page
 * for good (iPhone, 26 and 27 Nov 2026: half the page blank after a card with
 * follow-ups). A new width is a rotation: the measured height stands.
 */
export function labShellHeightPx(
  measured: number,
  held: { px: number; width: number } | null,
  width: number,
  holding: boolean,
): number {
  if (!holding || !held || held.px <= 0 || Math.abs(held.width - width) > 1) return measured
  return Math.max(measured, held.px)
}

/**
 * How far the software keyboard (or anything else hiding the bottom of the
 * window) reaches up from the layout bottom: what a `position: fixed` sheet
 * adds to `bottom` to sit directly above it.
 */
export function labKeyboardInsetPx(
  viewport?: { height?: number; offsetTop?: number } | null,
  innerHeight?: number,
): number {
  const height = typeof viewport?.height === 'number' && viewport.height > 0 ? viewport.height : 0
  const inner = typeof innerHeight === 'number' && innerHeight > 0 ? innerHeight : 0
  if (!height || !inner) return 0
  const offset = typeof viewport?.offsetTop === 'number' && viewport.offsetTop > 0 ? viewport.offsetTop : 0
  return Math.max(0, Math.round(inner - height - offset))
}

/**
 * iOS Safari answers a focused composer by shrinking the visual viewport and
 * panning it down the (unchanged) layout viewport. The shell is already
 * sized to the visible box, so the pan only hides the header under the URL
 * bar and leaves dead paper above the keyboard. Reset it while the keyboard
 * is up.
 *
 * The shell never scrolls the document, so a document still scrolled once the
 * keyboard is down is a pan iOS forgot to undo: the header sat above the
 * screen, the foot rose with blank paper under it, and taps on the selection
 * bar missed until a reload (iPhone, 10 Nov 2026, after a follow-up typed in
 * an Explain card). Reset that too. A pinch-zoom pan (scale above 1) with
 * nothing focused is the reader's own and is left alone.
 */
export function labShouldResetViewportPan(input: {
  offsetTop?: number
  scrollY?: number
  textEntryFocused: boolean
  scale?: number
}): boolean {
  const offsetTop = typeof input.offsetTop === 'number' ? input.offsetTop : 0
  const scrollY = typeof input.scrollY === 'number' ? input.scrollY : 0
  if (input.textEntryFocused) return offsetTop > 0 || scrollY > 0
  return scrollY > 0 && (input.scale ?? 1) <= 1.01
}

/** Where the document rests when nothing has panned it: 0, or the paper above the window (newReader/realism/NrPaperBleed.tsx). */
let viewportRest = 0

/** Rest the document scrolled by `y`, and bring it back there whenever something other than typing has moved it. */
export function restLabViewportAt(y: number): () => void {
  viewportRest = y
  let frame = 0
  const back = () => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => {
      if (labTextEntryFocused(document.activeElement) || (window.visualViewport?.scale ?? 1) > 1.01) return
      if (Math.abs(window.scrollY - y) > .5) window.scrollTo(0, y)
    })
  }
  const events = ['scroll', 'resize', 'orientationchange', 'pageshow', 'focusout'] as const
  window.scrollTo(0, y)
  back()
  for (const name of events) window.addEventListener(name, back, { passive: true })
  return () => {
    cancelAnimationFrame(frame)
    for (const name of events) window.removeEventListener(name, back)
    viewportRest = 0
    window.scrollTo(0, 0)
  }
}

/**
 * Pin the phone shell to the visible viewport so the in-flow footer
 * sits above the iOS Safari toolbar. 100vh/100dvh are the large viewport
 * and push the footer below the fold. While the keyboard is up, also
 * undo the pan Safari applies to reveal the focused composer.
 */
export function bindLabVisualViewportHeight(host: HTMLElement): () => void {
  // The height the shell had, and the window width it had it at, for labShellHeightPx.
  let held: { px: number; width: number } | null = null
  let holdUntil = 0
  let tracedHeld = 0
  const apply = () => {
    if (typeof window === 'undefined') return
    const viewport = window.visualViewport
    const active = typeof document !== 'undefined' ? document.activeElement : null
    const textEntryFocused = labTextEntryFocused(active)
    const sheetFocused = labKeyboardSheetFocused(active)
    // A keyboard-docked note sheet keeps the shell (and so the page) as it is.
    const measured = labVisualViewportHeightPx(viewport?.height, window.innerHeight, { textEntryFocused: textEntryFocused && !sheetFocused, scale: viewport?.scale })
    const width = window.innerWidth
    const px = labShellHeightPx(measured, held, width, sheetFocused || Date.now() < holdUntil)
    if (px > 0) held = { px, width }
    if (layoutTraceOn() && px > 0 && host.style.getPropertyValue(LAB_VVH_VAR) !== `${px}px`) {
      layoutTrace('vvh', { px, was: host.style.getPropertyValue(LAB_VVH_VAR) || null, text: textEntryFocused, sheet: sheetFocused })
    }
    // The window reported less than the shell keeps (once per figure, not per keystroke).
    if (layoutTraceOn() && px !== measured && measured !== tracedHeld) layoutTrace('vvh-held', { px, measured, sheet: sheetFocused, sy: Math.round(window.scrollY) })
    tracedHeld = px !== measured ? measured : 0
    if (px > 0) host.style.setProperty(LAB_VVH_VAR, `${px}px`)
    const panned = labShouldResetViewportPan({
      offsetTop: viewport?.offsetTop,
      scrollY: Math.max(0, window.scrollY - viewportRest),
      textEntryFocused,
      scale: viewport?.scale,
    })
    if (panned && layoutTraceOn()) layoutTrace('pan-reset', { sy: Math.round(window.scrollY) })
    if (panned) window.scrollTo(0, viewportRest)
  }
  apply()
  // iOS reports sizes from mid-rotation in its resize and orientationchange events and may send none once the
  // rotation has settled: after landscape and back to portrait the page stayed short of the screen (iPhone, 31 Oct
  // 2026). Measured again as the rotation settles.
  let settling: ReturnType<typeof setTimeout>[] = []
  const settle = () => {
    apply()
    settling.forEach(clearTimeout)
    settling = [120, 350, 700, 1200].map(ms => setTimeout(apply, ms))
  }
  const viewport = typeof window !== 'undefined' ? window.visualViewport : null
  viewport?.addEventListener('resize', apply)
  viewport?.addEventListener('scroll', apply)
  // Measured again when the page comes back to the front (another app, a
  // checkout, the tab switcher): iOS does not always send a resize for the
  // height it then has.
  const returned = () => { if (typeof document === 'undefined' || document.visibilityState !== 'hidden') apply() }
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', settle)
    window.addEventListener('orientationchange', settle)
    window.addEventListener('pageshow', returned)
    window.addEventListener('focus', returned)
  }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', returned)
  // The keyboard going down: iOS may restore (or forget) its pan after the
  // field loses focus, with no viewport event after it.
  const left = (event: Event) => {
    if (labKeyboardSheetFocused(event.target instanceof Element ? event.target : null)) holdUntil = Date.now() + LAB_KEYBOARD_SHEET_HOLD_MS
    settle()
  }
  if (typeof document !== 'undefined') document.addEventListener('focusout', left)
  return () => {
    viewport?.removeEventListener('resize', apply)
    viewport?.removeEventListener('scroll', apply)
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', settle)
      window.removeEventListener('orientationchange', settle)
      window.removeEventListener('pageshow', returned)
      window.removeEventListener('focus', returned)
    }
    settling.forEach(clearTimeout)
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', returned)
      document.removeEventListener('focusout', left)
    }
    host.style.removeProperty(LAB_VVH_VAR)
  }
}

/**
 * Legacy measure helpers. Phone overflow is structural flex now;
 * these are not the overflow strategy.
 */
export function labChromeInsetPx(chromeHeightPx: number, gap = LAB_CHROME_GAP_PX): number {
  return Math.max(0, chromeHeightPx) + gap
}

/** Painted last ink must sit far enough above chrome to preserve a calm gutter. */
export const LAB_OVERFLOW_CLEAR_PX = 24

/** Extra slack when measuring phone hearing pages — descenders + highlight box. */
export const LAB_HEARING_MEASURE_SLACK_PX = 8

/** Play/Chat/Talk, page-turn rail, or in-flow audio — never 100vh. */
export const LAB_BAR_SELECTORS = [
  '.lab-phone-bar',
  '.lab-page-turn',
  '.lab-phone-transport',
  '.lab-hearing-transport',
] as const

/** Visible layout bottom from visualViewport + offsetTop. Never 100vh. */
export function labVisibleBottomPx(
  viewport?: { height?: number; offsetTop?: number } | null,
  innerHeight?: number,
  context?: { textEntryFocused?: boolean; scale?: number },
): number {
  const height = labVisualViewportHeightPx(viewport?.height, innerHeight, context)
  if (height <= 0) return 0
  const offset = typeof viewport?.offsetTop === 'number' && viewport.offsetTop > 0 ? viewport.offsetTop : 0
  return Math.round(height + offset)
}

/** Highest on-screen bar top (smallest top). Fallback chrome if no bar is visible. */
export function measureLabBarTop(
  scope?: ParentNode | null,
  fallback?: HTMLElement | null,
): number {
  let top = 0
  const consider = (el: Element | null | undefined) => {
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (rect.height <= 1 || rect.top <= 0) return
    if (top === 0 || rect.top < top) top = rect.top
  }
  const root = scope ?? (typeof document !== 'undefined' ? document : null)
  if (root) {
    for (const selector of LAB_BAR_SELECTORS) {
      root.querySelectorAll(selector).forEach(consider)
    }
  }
  consider(fallback ?? null)
  return top
}

/**
 * Bar top clamped to the visible viewport so last ink must clear the
 * on-screen bar (phone / page-turn / transport), not a below-fold layout box.
 */
export function measureLabOnScreenBarTop(
  scope?: ParentNode | null,
  fallback?: HTMLElement | null,
): number {
  const barTop = measureLabBarTop(scope, fallback)
  const vv = typeof window !== 'undefined' ? window.visualViewport : null
  const inner = typeof window !== 'undefined' ? window.innerHeight : undefined
  // Use the same viewport policy as bindLabVisualViewportHeight. A docked
  // card's keyboard covers the leaf without resizing it; after dismissal iOS
  // can also retain the short viewport for a few frames. Treating either as
  // page overflow permanently peels valid words out of that full-height leaf.
  const active = fallback?.ownerDocument.activeElement
    ?? (typeof document !== 'undefined' ? document.activeElement : null)
  const visibleBottom = labVisibleBottomPx(vv, inner, {
    textEntryFocused: labTextEntryFocused(active) && !labKeyboardSheetFocused(active),
    scale: vv?.scale,
  })
  if (visibleBottom <= 0) return barTop
  if (barTop <= 0) return visibleBottom
  return Math.min(barTop, visibleBottom)
}

/**
 * The inputs of measureLabOnScreenBarTop, for the layout trace only
 * (labLayoutTrace.ts): which bar set the top, the viewport bottom and whether
 * a text field counted as focused. Reads, never writes.
 */
export function describeLabOnScreenBarTop(
  scope?: ParentNode | null,
  fallback?: HTMLElement | null,
): Record<string, unknown> {
  const root = scope ?? (typeof document !== 'undefined' ? document : null)
  let barTop = 0
  let barBy = ''
  const consider = (el: Element | null | undefined, name: string) => {
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (rect.height <= 1 || rect.top <= 0) return
    if (barTop === 0 || rect.top < barTop) { barTop = rect.top; barBy = name }
  }
  if (root) for (const selector of LAB_BAR_SELECTORS) root.querySelectorAll(selector).forEach(el => consider(el, selector))
  consider(fallback ?? null, 'chrome')
  const vv = typeof window !== 'undefined' ? window.visualViewport : null
  const inner = typeof window !== 'undefined' ? window.innerHeight : undefined
  const active = fallback?.ownerDocument.activeElement
    ?? (typeof document !== 'undefined' ? document.activeElement : null)
  const textEntry = labTextEntryFocused(active) && !labKeyboardSheetFocused(active)
  const visibleBottom = labVisibleBottomPx(vv, inner, { textEntryFocused: textEntry, scale: vv?.scale })
  const onScreenTop = visibleBottom <= 0 ? barTop : barTop <= 0 ? visibleBottom : Math.min(barTop, visibleBottom)
  return {
    barTop: Math.round(barTop),
    barBy,
    visBottom: visibleBottom,
    textEntry,
    onScreenTop: Math.round(onScreenTop),
    by: onScreenTop === visibleBottom && visibleBottom !== barTop ? 'viewport' : 'bar',
  }
}

function paintFromMeasureHost(root: HTMLElement): boolean {
  return root.classList.contains('lab-page-measure') || !!root.closest('.lab-page-measure')
}

function paintQueryAll(root: HTMLElement, selector: string): Element[] {
  const inHost = paintFromMeasureHost(root)
  return [...root.querySelectorAll(selector)].filter(node => inHost || !node.closest('.lab-page-measure'))
}

/** Inner scroll on the page wrap or passage — even 1px is an invalid page. */
export function labScrollportOverflows(root: HTMLElement): boolean {
  const inHost = paintFromMeasureHost(root)
  const nodes: Element[] = []
  if (root.classList.contains('lab-page-wrap') || root.classList.contains('lab-passage')) {
    nodes.push(root)
  }
  root.querySelectorAll('.lab-page-wrap, .lab-passage').forEach((el) => {
    if (!inHost && el.closest('.lab-page-measure')) return
    nodes.push(el)
  })
  for (const el of nodes) {
    // Terminal actions can scroll after the source text. Ink overflow is
    // still checked independently; UI height must never split source pages.
    if (el.classList.contains('has-chapter-end') && el.querySelector('.lab-chapter-end')) continue
    if (el.scrollHeight > el.clientHeight) return true
  }
  return false
}

export function lastContentClearsChrome(lastContentBottom: number, chromeTop: number): boolean {
  return lastContentBottom < chromeTop - LAB_OVERFLOW_CLEAR_PX
}

/** Page is invalid if last ink is at/below the bar or the scrollport scrolls. */
export function labPageFitsPaint(input: {
  lastBottom: number
  chromeTop: number
  scrollOverflow?: boolean
}): boolean {
  if (input.scrollOverflow) return false
  return lastContentClearsChrome(input.lastBottom, input.chromeTop)
}

export function canMeasurePaintedOverflow(lastBottom: number, chromeTop: number): boolean {
  return lastBottom > 0 && chromeTop > 0
}

function paintedNodeBottom(el: Element): number {
  // Prefer ink rects. The line box can flex-stretch to the cream hole;
  // using that bottom makes after-paint shrink think nothing fits.
  try {
    const range = document.createRange()
    range.selectNodeContents(el)
    const rects = range.getClientRects()
    let bottom = 0
    for (let i = 0; i < rects.length; i++) {
      if (rects[i].height > 1) bottom = Math.max(bottom, rects[i].bottom)
    }
    if (bottom > 0) return bottom
  } catch {
    /* jsdom */
  }
  return el.getBoundingClientRect().bottom
}

/** Last visible text bottom, including the page-1 headline and descenders. */
export function lastPaintedTextBottom(root: HTMLElement): number {
  let last = 0
  // Word tokens are ink. A stretched .lab-hearing-line box is not.
  paintQueryAll(root, '.lab-hearing-line > span, .lab-hearing-word').forEach((node) => {
    const rect = node.getBoundingClientRect()
    if (rect.height > 1) last = Math.max(last, rect.bottom)
  })
  if (last > 0) {
    const headline = paintQueryAll(root, '.lab-passage-headline')[0]
    if (headline) last = Math.max(last, paintedNodeBottom(headline))
    return last
  }
  paintQueryAll(root, '.lab-passage-headline, .lab-hearing-line').forEach((node) => {
    last = Math.max(last, paintedNodeBottom(node))
  })
  return last
}

/** Words whose boxes sit on the last painted line of the last paragraph. */
export function lastPaintedLineWordCount(root: HTMLElement): number {
  const lines = paintQueryAll(root, '.lab-hearing-line')
  const line = lines[lines.length - 1]
  if (!line) return 0
  try {
    const range = document.createRange()
    range.selectNodeContents(line)
    const rects = [...range.getClientRects()].filter(rect => rect.height > 1)
    if (rects.length === 0) return 0
    const lastRect = rects[rects.length - 1]
    // Direct word tokens only — verse <sup> / mark buttons are not a line of text.
    const words = line.querySelectorAll(':scope > span')
    let count = 0
    words.forEach((word) => {
      const r = word.getBoundingClientRect()
      if (r.height > 0 && Math.abs(r.bottom - lastRect.bottom) < 8) count += 1
    })
    return count
  } catch {
    return 0
  }
}

export interface LabPaintedOverflow {
  lastBottom: number
  chromeTop: number
  lineHeight: number
  lastLineWords: number
  scrollOverflow: boolean
}

export function measurePaintedOverflow(
  root: HTMLElement,
  chrome?: HTMLElement | null,
): LabPaintedOverflow | null {
  const scope = root.ownerDocument ?? (typeof document !== 'undefined' ? document : null)
  // Authority: getBoundingClientRect of Play/Chat/Talk / page-turn / transport.
  // Never 100vh, never dvh, never visualViewport as a stand-in for the bar.
  const chromeTop = measureLabBarTop(scope, chrome ?? null)
  const lastBottom = lastPaintedTextBottom(root)
  if (!canMeasurePaintedOverflow(lastBottom, chromeTop)) return null
  const line = root.querySelector('.lab-hearing-line')
  const lineHeight = line ? labLineHeightPx(line) : 0
  return {
    lastBottom,
    chromeTop,
    lineHeight,
    lastLineWords: lastPaintedLineWordCount(root),
    scrollOverflow: labScrollportOverflows(root),
  }
}

/** Compare mirrors one page map; only the primary column may resize it. */
export function labPaginationPaintRoot(root: HTMLElement): HTMLElement {
  if (!root.querySelector('.lab-book-col-compare')) return root
  return root.querySelector<HTMLElement>('.lab-book-col:not(.lab-book-col-compare)') ?? root
}

/**
 * After document.fonts.ready + first paint (rAF). Never a pre-paint guess.
 *
 * `document.fonts.ready` brings style and layout up to date when it is read (Blink does so to start any font load
 * the pending layout needs), so it is read in the next frame's rAF, where that layout is the frame's own, and not in
 * the caller's task, which is often a page turn's commit (a forced layout of the whole book, 17 Dec 2026). The run
 * keeps its frame: fonts already loaded, it runs in the frame after that one, as when two frames followed the
 * resolved promise; fonts still loading, two frames follow their arrival, as before.
 */
export function afterLabPaint(run: () => void): () => void {
  let cancelled = false
  const raf: (cb: FrameRequestCallback) => number = typeof requestAnimationFrame === 'function'
    ? requestAnimationFrame
    : ((cb: FrameRequestCallback) => window.setTimeout(() => cb(0), 0) as unknown as number)
  const later = () => { if (!cancelled) run() }
  raf(() => {
    if (cancelled) return
    const fonts = typeof document !== 'undefined' ? document.fonts : undefined
    const ready = fonts?.ready ?? Promise.resolve()
    // A promise already settled answers before this microtask; one that settles later finds `sameFrame` false.
    let sameFrame = true
    void Promise.resolve(ready).then(() => {
      if (sameFrame) raf(later)
      else raf(() => raf(later))
    })
    queueMicrotask(() => { sameFrame = false })
  })
  return () => { cancelled = true }
}

export function labChromeJumped(
  prev: { viewportHeight: number; barTop: number },
  next: { viewportHeight: number; barTop: number },
): boolean {
  return prev.viewportHeight !== next.viewportHeight || prev.barTop !== next.barTop
}

/** Remesure only when the painted bar actually moved. */
export function labBarMoved(prevTop: number, nextTop: number): boolean {
  return prevTop > 0 && nextTop > 0 && prevTop !== nextTop
}

/** Clear space between last ink and the chrome top. */
export function labPageSlackPx(lastBottom: number, chromeTop: number): number {
  return Math.max(0, chromeTop - LAB_OVERFLOW_CLEAR_PX - lastBottom)
}

export type LabPageAdjust = 'peel' | 'grow' | 'bounded' | null

/** Room for at least one more line below the last painted ink. */
export function labPaintHasGrowableSlack(
  lastBottom: number,
  chromeTop: number,
  lineHeight: number,
): boolean {
  const slack = labPageSlackPx(lastBottom, chromeTop)
  const line = lineHeight > 8 ? lineHeight : 24
  return slack > line
}

/** After a peel, only grow when slack is clearly more than one line. */
export function shouldGrowPaintedPage(
  lastAdjust: LabPageAdjust,
  slackPx: number,
  lineHeight: number,
): boolean {
  const line = lineHeight > 8 ? lineHeight : 24
  if (lastAdjust === 'bounded') return false
  if (slackPx <= line) return false
  if (lastAdjust !== 'peel') return true
  return slackPx > line * 1.1
}

/** Words to pull from the next page when slack allows growth. */
export function growWordsFromSlack(
  lastLineWords = 0,
  slackPx = 0,
  lineHeight = 0,
): number {
  const trusted = lastLineWords > 0 && lastLineWords <= 16
  // Pull at most half a painted line per trial. Word widths vary enough that a
  // whole-row estimate can unexpectedly wrap onto two rows on narrow phones.
  let words = trusted ? Math.max(1, Math.floor(lastLineWords / 2)) : 4
  if (slackPx > 40 && lineHeight > 8) {
    const lines = Math.max(1, Math.floor(slackPx / lineHeight))
    words = Math.max(words, Math.min(lines * (trusted ? Math.max(1, Math.floor(lastLineWords / 2)) : 4), 24))
  }
  return Math.max(1, words)
}

/**
 * How far to pull `to` back so the next paint is one line (or a binary half) shorter.
 * Always leaves at least one word on the page.
 */
export function nextPaintShrinkTo(
  from: number,
  to: number,
  lastLineWords = 0,
  overflowPx = 0,
  lineHeight = 0,
): number {
  const span = to - from
  if (span <= 1) return from + 1
  // A last-line count of "almost every word" is a bad measure (stretched box /
  // verse spans). Never eat the page down to the first verse number.
  const trusted = lastLineWords > 0 && lastLineWords < span && lastLineWords <= 16
  let cut = trusted ? lastLineWords : Math.max(1, Math.min(12, Math.ceil(span / 8)))
  if (overflowPx > 40 && lineHeight > 8) {
    const lines = Math.max(1, Math.ceil(overflowPx / lineHeight))
    const perLine = trusted ? lastLineWords : Math.max(6, Math.min(12, Math.ceil(span / 16)))
    cut = Math.max(cut, Math.min(span - 1, lines * perLine))
  }
  return Math.max(from + 1, to - cut)
}

/**
 * M is the current complete page-list length.
 * Never freeze an underestimate (that is how 9/8 happens).
 */
export function settlePageTotal(currentTotal: number, _previousSettled?: number | null): number {
  return Math.max(1, currentTotal)
}

/** Readable page height: chrome top is the bottom edge of the page. */
export function labReadablePageHeightPx(input: {
  scrollportTop: number
  scrollportBottom: number
  chromeTop: number
}): number {
  const bottom = Math.min(input.scrollportBottom, input.chromeTop)
  return Math.max(0, Math.round(bottom - input.scrollportTop))
}

export function labLineHeightPx(line: Element): number {
  const style = typeof getComputedStyle === 'function' ? getComputedStyle(line) : null
  const lh = style?.lineHeight ?? ''
  if (lh.endsWith('px')) {
    const px = parseFloat(lh)
    if (Number.isFinite(px) && px > 8) return px
  }
  try {
    const range = document.createRange()
    range.selectNodeContents(line)
    const rects = range.getClientRects()
    if (rects.length > 0 && rects[0].height > 8) return rects[0].height
  } catch {
    /* jsdom */
  }
  const height = line.getBoundingClientRect().height
  return height > 8 ? height : 0
}

export interface LabPageMetrics {
  height: number
  width: number
  lineHeight: number
  headlineHeight: number
  avgCharWidth: number
}

/**
 * Text changes on every page turn, but the typography does not. Keep the
 * measured glyph width and chapter-title allowance stable until the actual
 * page geometry or line height changes.
 */
export function stabilizeLabPageMetrics(
  current: LabPageMetrics | null,
  measured: LabPageMetrics,
  knownHeadlineHeight = 0,
): LabPageMetrics {
  const headlineHeight = measured.headlineHeight > 0
    ? measured.headlineHeight
    : Math.max(0, knownHeadlineHeight)
  if (
    current
    && current.width === measured.width
    && current.lineHeight === measured.lineHeight
  ) {
    return {
      ...measured,
      headlineHeight: Math.max(current.headlineHeight, headlineHeight),
      avgCharWidth: current.avgCharWidth,
    }
  }
  return { ...measured, headlineHeight }
}

export function canUseLabPageMetrics(metrics: LabPageMetrics): boolean {
  return metrics.height >= metrics.lineHeight
    && metrics.width > 40
    && metrics.lineHeight > 8
    && metrics.avgCharWidth > 0
}

/** After layout: page height is chrome.getBoundingClientRect().top minus content top. */
export function measureLabPageMetrics(
  scrollport: HTMLElement,
  chrome: HTMLElement | null,
): LabPageMetrics | null {
  const wrapRect = scrollport.getBoundingClientRect()
  const chromeRect = chrome?.getBoundingClientRect()
  const passage = scrollport.querySelector('.lab-passage') as HTMLElement | null
  const line = scrollport.querySelector('.lab-hearing-line')
  const headline = scrollport.querySelector('.lab-passage-headline')
  const style = passage && typeof getComputedStyle === 'function' ? getComputedStyle(passage) : null
  const padTop = parseFloat(style?.paddingTop || '0') || 0
  const padBottom = parseFloat(style?.paddingBottom || '0') || 0
  const padLeft = parseFloat(style?.paddingLeft || '0') || 0
  const padRight = parseFloat(style?.paddingRight || '0') || 0
  const scope = scrollport.ownerDocument ?? (typeof document !== 'undefined' ? document : null)
  const chromeTopFromRect = chromeRect && chromeRect.height > 0 ? chromeRect.top : wrapRect.bottom
  const onScreenBarTop = measureLabOnScreenBarTop(scope, chrome)
  const chromeTop = onScreenBarTop > 0
    ? Math.min(chromeTopFromRect, onScreenBarTop)
    : chromeTopFromRect
  const rawHeight = labReadablePageHeightPx({
    scrollportTop: wrapRect.top + padTop,
    scrollportBottom: wrapRect.bottom - padBottom,
    chromeTop,
  })
  const height = Math.max(0, rawHeight - LAB_HEARING_MEASURE_SLACK_PX)
  const lineRect = line?.getBoundingClientRect()
  const passageWidth = passage?.getBoundingClientRect().width ?? wrapRect.width
  const width = lineRect && lineRect.width > 0
    ? lineRect.width
    : Math.max(0, passageWidth - padLeft - padRight)
  let lineHeight = line ? labLineHeightPx(line) : 0
  // A flex-stretched paragraph can report the whole reading window as its
  // line height. Prefer the median painted text row in that case.
  if (line && lineHeight > height && height > 0) {
    try {
      const range = document.createRange()
      range.selectNodeContents(line)
      const heights = [...range.getClientRects()]
        .map(rect => rect.height)
        .filter(value => value > 8 && value < 160)
        .sort((a, b) => a - b)
      if (heights.length > 0) {
        lineHeight = heights[Math.floor(heights.length / 2)]
      } else {
        const lineStyle = typeof getComputedStyle === 'function' ? getComputedStyle(line) : null
        const fontSize = parseFloat(lineStyle?.fontSize || '0')
        if (fontSize > 8) lineHeight = fontSize * 1.45
      }
    } catch {
      /* jsdom */
    }
  }
  const headlineHeight = headline ? headline.getBoundingClientRect().height : 0
  const avgCharWidth = labAvgCharWidth(line)
  const metrics = { height, width, lineHeight, headlineHeight, avgCharWidth }
  return canUseLabPageMetrics(metrics) ? metrics : null
}

function firstLineInk(line: Element): { width: number; top: number } | null {
  try {
    const range = document.createRange()
    range.selectNodeContents(line)
    const rects = [...range.getClientRects()].filter(rect => rect.height > 1 && rect.width > 1)
    if (rects.length === 0) return null
    const top = rects[0].top
    const row = rects.filter(rect => Math.abs(rect.top - top) < 8)
    const left = Math.min(...row.map(rect => rect.left))
    const right = Math.max(...row.map(rect => rect.right))
    return { width: Math.max(0, right - left), top }
  } catch {
    return null
  }
}

function firstLineCharCount(line: Element, firstTop: number): number {
  const words = line.querySelectorAll(':scope > span')
  if (words.length > 0) {
    let chars = 0
    let count = 0
    words.forEach((word) => {
      const rect = word.getBoundingClientRect()
      if (rect.height > 0 && Math.abs(rect.top - firstTop) < 8) {
        chars += (word.textContent || '').replace(/\s+/g, ' ').length
        count += 1
      }
    })
    chars += Math.max(0, count - 1)
    if (chars > 0) return chars
  }
  return 0
}

function canvasSampleCharWidth(line: Element): number {
  try {
    if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) return 0
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')
    if (!context) return 0
    const style = typeof getComputedStyle === 'function' ? getComputedStyle(line) : null
    if (style?.font) context.font = style.font
    const sample = 'abcdefghijklmnopqrstuvwxyz'
    const width = context.measureText(sample).width
    return width > 0 ? width / sample.length : 0
  } catch {
    return 0
  }
}

/** Real glyph width from one painted row; never divide by a wrapped paragraph. */
export function labAvgCharWidth(line: Element | null | undefined): number {
  if (!line) return 0
  const lineRect = line.getBoundingClientRect()
  if (lineRect.width <= 0) return 0
  const first = firstLineInk(line)
  if (first && first.width > 0) {
    const chars = firstLineCharCount(line, first.top)
    if (chars > 0) {
      const avg = first.width / chars
      // Verse superscripts and proper names are wider than a typical first row.
      if (avg >= 3) return avg * 1.12
    }
  }
  const sampled = canvasSampleCharWidth(line)
  if (sampled >= 3) return sampled
  const text = (line.textContent || '').replace(/\s+/g, ' ').trim()
  const lineHeight = labLineHeightPx(line)
  const wrapped = lineHeight > 8 && lineRect.height > lineHeight * 1.5
  return !wrapped && text.length > 0 ? lineRect.width / text.length : 0
}

export function bindLabChromeInsetVar(
  host: HTMLElement,
  chrome: HTMLElement,
  varName: string,
): () => void {
  const apply = () => {
    const inset = labChromeInsetPx(chrome.getBoundingClientRect().height)
    host.style.setProperty(varName, `${inset}px`)
  }
  apply()
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(apply) : null
  ro?.observe(chrome)
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', apply)
    window.addEventListener('orientationchange', apply)
  }
  return () => {
    ro?.disconnect()
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', apply)
      window.removeEventListener('orientationchange', apply)
    }
  }
}


export function labShowPhoneBar(input: {
  phoneChrome: boolean
  fullscreen: boolean
  phoneAsk: boolean
}): boolean {
  if (!input.phoneChrome) return false
  if (input.phoneAsk) return true
  return !input.fullscreen
}

export type LabPageTurnDirection = -1 | 1

/** Keyboard page turns: the classic Reader's keys, so desktop readers keep their habits. */
export function labKeyboardPageDirection(key: string, shift = false): LabPageTurnDirection | null {
  // Shift+Space goes back, as in a browser.
  if (key === ' ' && shift) return -1
  if (key === 'ArrowRight' || key === 'PageDown' || key === ' ') return 1
  if (key === 'ArrowLeft' || key === 'PageUp') return -1
  return null
}

/**
 * Ctrl+Z (Cmd+Z on a Mac) undoes the reader's last highlight or note action.
 * Never while typing: a text field keeps its own native undo. Shift (redo)
 * and Alt are left to the browser. Matched by the key's position too, so a
 * layout whose Z key types another letter still undoes.
 */
export function labUndoShortcut(event: Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey' | 'isComposing' | 'defaultPrevented' | 'repeat'>, active?: Element | null): boolean {
  if (event.defaultPrevented || event.isComposing || event.repeat || event.altKey || event.shiftKey) return false
  if (!(event.ctrlKey || event.metaKey) || (event.ctrlKey && event.metaKey)) return false
  const key = event.key.toLowerCase()
  if (key !== 'z' && !(event.code === 'KeyZ' && !/^[a-z]$/.test(key))) return false
  return !labTextEntryFocused(active) && !active?.closest?.('[contenteditable]:not([contenteditable="false"]),[role="textbox"],select')
}

/**
 * Ctrl+F (Cmd+F on a Mac) opens the book's own search (Contents, Search), which
 * finds text in every chapter; the browser's Find only sees the pages on
 * screen. Never while typing: a text field keeps the browser's Find. Matched by
 * the key's position too, so a layout whose F key types another letter works.
 */
export function labFindShortcut(event: Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey' | 'isComposing' | 'defaultPrevented'>, active?: Element | null): boolean {
  if (event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey) return false
  if (!(event.ctrlKey || event.metaKey) || (event.ctrlKey && event.metaKey)) return false
  const key = event.key.toLowerCase()
  if (key !== 'f' && !(event.code === 'KeyF' && !/^[a-z]$/.test(key))) return false
  return !labTextEntryFocused(active) && !active?.closest?.('[contenteditable]:not([contenteditable="false"]),[role="textbox"],select')
}

/** Horizontal swipes turn one page only when horizontal intent is unambiguous. */
export function labSwipePageDirection(
  deltaX: number,
  deltaY: number,
  threshold = 44,
): LabPageTurnDirection | null {
  if (Math.abs(deltaX) < threshold) return null
  if (Math.abs(deltaX) <= Math.abs(deltaY) * 1.2) return null
  return deltaX < 0 ? 1 : -1
}

/**
 * The phone page's vertical page turn: swipe up for the next page, down for
 * the previous one (Anders, 12 Nov 2026: a Kindle reader swiped up and
 * nothing happened). Only a clearly vertical, quick swipe counts, so a
 * diagonal or sideways swipe stays exactly what it was: sideways is
 * `labSwipePageDirection`, and a swipe that is neither axis turns nothing.
 * A slow drag is not a swipe (a long press there selects text instead).
 */
export const LAB_VERTICAL_SWIPE_MIN_PX = 40
export const LAB_VERTICAL_SWIPE_RATIO = 1.5
export const LAB_VERTICAL_SWIPE_MAX_MS = 700
export function labVerticalSwipePageDirection(
  deltaX: number,
  deltaY: number,
  durationMs: number,
): LabPageTurnDirection | null {
  if (!(durationMs <= LAB_VERTICAL_SWIPE_MAX_MS)) return null
  if (Math.abs(deltaY) <= LAB_VERTICAL_SWIPE_MIN_PX) return null
  if (Math.abs(deltaY) <= Math.abs(deltaX) * LAB_VERTICAL_SWIPE_RATIO) return null
  return deltaY < 0 ? 1 : -1
}

/**
 * The page turn a released swipe asks for, if any: sideways everywhere it is
 * offered, up/down only where `vertical` is on (the paginated phone page,
 * touch or pen; never a mouse, whose vertical drag selects text, and never a
 * reader that scrolls).
 */
export function labSwipeTurnDirection(input: {
  deltaX: number
  deltaY: number
  durationMs: number
  vertical: boolean
  pointerType?: string
}): LabPageTurnDirection | null {
  const sideways = labSwipePageDirection(input.deltaX, input.deltaY)
  if (sideways != null) return sideways
  if (!input.vertical || input.pointerType === 'mouse') return null
  return labVerticalSwipePageDirection(input.deltaX, input.deltaY, input.durationMs)
}

export interface TrailPoint { at: number; x: number }

/** This far from where it last turned round, px, the hand means it; less is its own shaking. */
const TURNED_ROUND = 8

/**
 * The hand's speed as it lets go, px/ms, by the events' own times: drawing the page delays them, and is no rest of the
 * hand. Taken since it last turned round: over the whole trail, a page drawn in and flicked back out counted as flicked in.
 * A hand still for `rest` ms has no speed left.
 */
export function handSpeed(trail: readonly TrailPoint[], up: TrailPoint, rest: number): number {
  const last = trail[trail.length - 1]
  if (!last || up.at - last.at > rest) return 0
  // A release that overtook its last move says nothing of its own.
  const end = trail.length === 2 && Math.abs(up.x - last.x) < 3 ? last : up
  let from = trail[0], high = end, low = end
  for (let i = trail.length - 1; i >= 0; i--) {
    const point = trail[i]
    if (point.x > high.x) high = point
    if (point.x < low.x) low = point
    if (point !== high && point.x <= high.x && high.x - end.x >= TURNED_ROUND) { from = high; break }
    if (point !== low && point.x >= low.x && end.x - low.x >= TURNED_ROUND) { from = low; break }
  }
  return (end.x - from.x) / Math.max(1, end.at - from.at)
}

/**
 * The page-turn zone a selection drag is in: the outer horizontal edges of a
 * desktop spread and, on it, below the right page's text or above the left
 * page's; the top and bottom of a phone page. Holding the finger there
 * extends the selection across the page.
 */
export function labSelectionEdgeDirection(
  clientX: number,
  clientY: number,
  bounds: { left: number, right: number, top: number, bottom: number },
  spread: boolean,
  zonePx: number,
  text?: { top: number, bottom: number } | null,
): LabPageTurnDirection | null {
  if (spread) {
    if (clientX >= bounds.right - zonePx) return 1
    if (clientX <= bounds.left + zonePx) return -1
    // Below the right-hand page's last line turns on, above the left-hand
    // page's first line turns back (Anders, 16 Dec 2026: a selection dragged to
    // the foot of the right page could not be carried to the next spread). The
    // other two corners stay quiet, so crossing the gutter from the foot of the
    // left leaf to the head of the right never turns. `text` is where the
    // spread's lines run; without it only the outer edges turn.
    if (!text) return null
    const middle = (bounds.left + bounds.right) / 2
    if (clientX > middle && clientY > Math.min(bounds.bottom - zonePx, text.bottom)) return 1
    if (clientX < middle && clientY < Math.max(bounds.top + zonePx, text.top)) return -1
    return null
  }
  // A single page turns at its foot and head, but never over its lines: with `text`, only past the last line or above
  // the first (owner, 30 Dec 2026: a selection let go on the first line of the page it had been carried to turned back).
  if (clientY >= Math.max(bounds.bottom - zonePx, text ? text.bottom : -Infinity)) return 1
  if (clientY <= Math.min(bounds.top + zonePx, text ? text.top : Infinity)) return -1
  return null
}

/**
 * Whether a selection that starts at this point may turn the page by holding
 * at an edge straight away. Not when it starts inside a zone: the first line
 * of a phone page sits in the top zone, so long-pressing its first word and
 * dragging along the line turned back a page mid-selection (Anders,
 * 2026-10-07, Esther 10). The finger must leave the zone first; coming back
 * to it is then a deliberate reach for the next page.
 */
export function labSelectionEdgeArmedAt(
  clientX: number,
  clientY: number,
  bounds: { left: number, right: number, top: number, bottom: number },
  spread: boolean,
  zonePx: number,
  text?: { top: number, bottom: number } | null,
): boolean {
  return labSelectionEdgeDirection(clientX, clientY, bounds, spread, zonePx, text) == null
}

/**
 * A finger swipe or edge tap turns the page only while nothing is selected.
 * The reader's own selection is tracked in state; a native browser selection
 * inside the page (an iOS long-press the page did not catch) counts too, so a
 * drag that extends it is never read as a swipe.
 */
export function labNativeSelectionBlocksTurn(
  selection: Pick<Selection, 'isCollapsed' | 'rangeCount' | 'anchorNode' | 'focusNode'> | null | undefined,
  surface: Pick<Node, 'contains'> | null | undefined,
): boolean {
  if (!selection || !surface || selection.isCollapsed || selection.rangeCount === 0) return false
  return surface.contains(selection.anchorNode) || surface.contains(selection.focusNode)
}

/**
 * How long a finger rests on a word before it starts a selection. A paginated
 * page has nothing to scroll, so it can answer quickly. In the Margin reader
 * the text is a scroller and a finger that settles before it moves is
 * scrolling, so the press is held about as long as the platform's own long
 * press (Surface Duo, 6 Nov 2026: every touch on the text was taken).
 */
export const LAB_PAGE_LONG_PRESS_MS = 160
export const LAB_SCROLL_LONG_PRESS_MS = 420
export function labLongPressMs(touchScroll: boolean): number {
  return touchScroll ? LAB_SCROLL_LONG_PRESS_MS : LAB_PAGE_LONG_PRESS_MS
}

/**
 * How many frames a press that is due waits before it takes the word, so that a move the finger made in time is heard
 * first (LabPassage). One frame costs the reader nothing: the selection could not be painted sooner. A timer that came
 * late says the page was busy, and what piled up behind the long task is handed over in no fixed order: one frame more.
 */
export const LAB_PRESS_LATE_MS = 16
export function labPressFramesToWait(timerLateMs: number): number {
  return timerLateMs > LAB_PRESS_LATE_MS ? 2 : 1
}

/**
 * Whether the passage cancels a native touch event (which stops the browser
 * panning and its own long-press selection).
 *
 * A paginated page owns every touch on a word: there is nothing to scroll and
 * the reader's swipes and long press must arrive whole. A passage inside a
 * scroller (the Margin reader) owns only the drag that extends a selection
 * its long press already started; every other touch, with a selection on
 * screen or not, is the browser's scroll.
 */
export function labPassageBlocksNativeTouch(input: {
  type: 'touchstart' | 'touchmove'
  touchScroll: boolean
  /** A pointer gesture on this passage is in progress. */
  dragging: boolean
  /** That gesture has become a selection (long press fired). */
  selecting: boolean
  /** A selection is on screen. */
  selectionShown: boolean
  /** The touch landed on a word. */
  onWord: boolean
}): boolean {
  if (input.touchScroll) return input.type === 'touchmove' && input.dragging && input.selecting
  return input.dragging || input.selectionShown || input.onWord
}

/**
 * A touch that moved before its long press was due is not a press. On a page a
 * quick flick cancels it, and so does a finger that rested first and is on its
 * way by then (28 Dec 2026: one that rested a tenth of a second before it
 * swept selected a word and the page stayed); one that has only crept still
 * selects when the timer fires. In a scroller any movement past the slop is a scroll.
 */
export function labLongPressCancelledByMove(input: { touchScroll: boolean, distance: number, elapsedMs: number }): boolean {
  if (input.distance <= 10) return false
  return input.touchScroll || input.elapsedMs < 100 || (input.elapsedMs < LAB_PAGE_LONG_PRESS_MS && input.distance > 30)
}

/** Short taps in the outer thirds turn pages; the centre remains selection-safe. */
export function labTapPageDirection(
  clientX: number,
  left: number,
  width: number,
  edgeFraction = 0.34,
): LabPageTurnDirection | null {
  if (width <= 0) return null
  const x = clientX - left
  if (x < 0 || x > width) return null
  if (x <= width * edgeFraction) return -1
  if (x >= width * (1 - edgeFraction)) return 1
  return null
}
