/**
 * The book opening's pure parts (owner ruling 9 Dec 2026, item 11 option A, round 2; DESIGN-RULES.md 15.1, 15.1a;
 * MOTION.md M-01, M-02): the hand-off record the library writes, the timeline, the room of each theme, and the one
 * geometry function the motion, the reader's still frame and the landing share.
 *
 * Nothing here touches the page. The reader's opening script (../../readerOpeningEntry.ts, openingRun.ts) draws with
 * these numbers; the unit test holds them to the reader's own formulas (core/styles.css "The largest book",
 * realism/styles.css stacks and board) and to the prototype the owner approved.
 */

/** sessionStorage: the library's hand-off of one opening, read once by the reader's opening script. */
export const OPENING_RECORD_KEY = 'tinct:opening'
/** A record older than this is stale (a reload, a back and forth): no motion. */
export const OPENING_RECORD_FRESH_MS = 10_000

export type OpeningTheme = 'light' | 'book' | 'white' | 'dark'
/** What the board opens onto: the two-page spread, the phone's page, or the margin reader's (and Compare's) sheet. */
export type OpeningView = 'spread' | 'page' | 'sheet'
export interface OpeningRect { x: number; y: number; w: number; h: number }

export interface OpeningRecord {
  v: 1
  bookId: string
  /** The cover file the shelf shows (the @2x art), so the reader draws the very same picture from the cache. */
  cover: string
  /** The colour the cover's design sits on, sampled at its edges; null when the art runs to the edges. */
  ground: string | null
  theme: OpeningTheme
  /** The cover on the shelf, in the window's pixels, at the moment of the tap. */
  rect: OpeningRect
  /** Date.now() at the tap. */
  at: number
  vw: number
  vh: number
  /** 'cover': the cover lifts and opens; 'settle': the library dims to the room and the open book settles in. */
  motion: 'cover' | 'settle'
  /** Whether the library hands over with a cross-document view transition (its picture fades in the reader). */
  vt: boolean
  /** The library flew the leather book to the reader's closed book (library_2/leather-book.js, the design's S.fromlib):
   * 'first' for a first opening, 'return' for a book with a place. */
  delight?: 'first' | 'return'
}

const THEMES: readonly OpeningTheme[] = ['light', 'book', 'white', 'dark']
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

/** How much taller or shorter the reader's window may be than the library's: a phone browser's toolbars (10 Dec 2026). */
export const OPENING_HEIGHT_DRIFT = 0.3

/**
 * Whether the record was taken in a window of this size (the shelf's rectangle means nothing in another): the same
 * width, and a height that differs by no more than a phone browser's toolbars make it. Safari on the iPhone shows the
 * library with its toolbar shrunk once the page has moved and opens the next page with it full, so the reader's window
 * is up to about 90 px shorter than the library's; an exact height refused every opening there and the owner saw none
 * (10 Dec 2026). The rectangle is measured from the window's top left, which those toolbars do not move.
 */
export function openingFitsWindow(record: Pick<OpeningRecord, 'vw' | 'vh'>, width: number, height: number): boolean {
  return Math.abs(record.vw - width) <= 2 && Math.abs(record.vh - height) <= Math.max(2, Math.min(record.vh, height) * OPENING_HEIGHT_DRIFT)
}

/**
 * The record, or null when it is missing, malformed or stale; with a window size, also null when it was taken in
 * another (in the head of a phone's page the size is not known yet: it is checked at the first render).
 */
export function parseOpeningRecord(raw: string | null, now: number, width?: number, height?: number): OpeningRecord | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as Partial<OpeningRecord> | null
    if (!value || value.v !== 1 || typeof value.bookId !== 'string' || !value.bookId) return null
    if (typeof value.cover !== 'string' || !value.cover.startsWith('/')) return null
    if (!THEMES.includes(value.theme as OpeningTheme)) return null
    const rect = value.rect
    if (!rect || ![rect.x, rect.y, rect.w, rect.h].every(finite) || rect.w <= 0 || rect.h <= 0) return null
    if (!finite(value.at) || now - value.at < -1000 || now - value.at > OPENING_RECORD_FRESH_MS) return null
    // The window was turned or resized between the tap and this page: the shelf's rectangle means nothing here.
    if (!finite(value.vw) || !finite(value.vh)) return null
    if (width != null && height != null && !openingFitsWindow({ vw: value.vw, vh: value.vh }, width, height)) return null
    const ground = typeof value.ground === 'string' && /^(#[0-9a-f]{3,8}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\))$/i.test(value.ground) ? value.ground : null
    return {
      v: 1, bookId: value.bookId, cover: value.cover, ground, theme: value.theme as OpeningTheme, rect: { x: rect.x, y: rect.y, w: rect.w, h: rect.h },
      at: value.at, vw: value.vw, vh: value.vh, motion: value.motion === 'cover' && ground ? 'cover' : 'settle', vt: value.vt === true,
      ...((value.delight as unknown) === 'return' ? { delight: 'return' as const } : (value.delight as unknown) === 1 || (value.delight as unknown) === true ? { delight: 'first' as const } : {}),
    }
  } catch {
    return null
  }
}

// ── Timing (ms from the first frame) ───────────────────────────────────────────────────────────────────────────

/**
 * The spread (MOTION.md M-01). The lift, the swing and its easings are the prototype's (round 2). The owner's one
 * change (9 Dec 2026): the library fades into the reader's room more slowly, finishing at 820 ms instead of 620 ms,
 * after the board passes 90° (643 ms) and before it lies open (1080 ms). The reader's own right half (its table
 * shadows) follows the room's end by the same 40 ms lead as in the prototype.
 */
export const OPENING_SPREAD = {
  /** The cover lifts and becomes the closed book: uniform scale only. */
  lift: 460,
  /** The front board starts to swing at the earliest here, when the reader is ready. */
  swingAt: 400,
  /** The swing, 0° → −180° about the spine (90° at 35.7 % of it: 243 ms in). */
  swing: 680,
  /** The library has faded into the room. */
  roomEnd: 820,
  /** The closed book has arrived over the right page: the reader's own page may show under it. */
  arrive: 450,
  /** The shade over the right page is gone this long after the swing starts (940 ms on time). */
  shadeOff: 540,
  /** The reader's right half with its table shadows comes in this long before the room's end, over `rightFade`. */
  rightLead: 40,
  rightFade: 160,
  /** The reader's table round the left board (its shadow) comes in as the board lies down, this long into the swing. */
  leftAt: 600,
  leftFade: 80,
  /** The lifted shadow comes and goes over this long. */
  liftShadow: 760,
  /** The board's face darkens until it stands edge-on. */
  faceDark: 243,
} as const

/** The phone and one-pane layouts (MOTION.md M-02): the cover grows to the whole screen (owner ruling 10 Dec 2026), then swings off to −100°. */
export const OPENING_PAGE = {
  lift: 380,
  swingAt: 300,
  swing: 560,
  /** The library has faded into the paper (owner ruling: slower, as on the spread; the swing ends at 860 ms). */
  roomEnd: 780,
  /** The reader's page shows through the paper from this long after the swing starts until the room's end. */
  pageIn: 100,
  /** The lifted shadow comes and goes over this long. */
  edges: 620,
} as const

/** (c) settle: the open book fades in and rises 10 px. */
export const OPENING_SETTLE_MS = 360
export const OPENING_SETTLE_RISE = 10
/** Reduced motion: one linear cross-fade (MOTION.md 0.4). */
export const OPENING_FADE_MS = 200
/** A cover motion that cannot start this long after the tap (the reader's page was that slow to draw its first frame)
 * opens with (c), not with the cover. */
export const OPENING_SLOW_MS = 1500
/** The board's swing on the reader's page, from the moment the flown book lies still (delight/flyController.ts). */
export const BOARD_SWING_MS = 520
/** Then the library's picture dissolves into the reader's room, and the bar comes with it. */
export const OPENING_ROOM_MS = 460
/**
 * Once the cover motion has started, the closed book waits for the reader, and the board still swings, until this long
 * after the tap; a reader later than that settles in with (c) when it is ready. Change to DESIGN-RULES 15.1a
 * (10 Dec 2026: proposed at 2.8 s, raised to 4 s on the lead's recommendation and confirmed by the owner, Anders, 10 Dec 2026; it was: a
 * reader not ready 1.5 s after the tap settles in). On the
 * owner's iPhone the reader was never ready within 1.5 s, so he never saw the cover open.
 */
export const OPENING_LATE_MS = 4000

/**
 * Whether the cover motion gives way to (c) settle, `sinceTap` ms after the tap: before the motion has started, past
 * 1.5 s (it never starts); once it has started, only past 4 s (the closed book waits for the reader until then).
 */
export function openingTooLate(sinceTap: number, started: boolean): boolean {
  return sinceTap > (started ? OPENING_LATE_MS : OPENING_SLOW_MS)
}
/** A reader that never says it is ready: the still frame leaves anyway. */
export const OPENING_GIVE_UP_MS = 6000
/**
 * On a machine that draws a few frames a second the desktop's book can still be in the air at the give-up. It lands
 * first, and the reader has this long after that. The second figure ends a flight that never lands.
 */
export const OPENING_LANDED_GRACE_MS = 2000
export const OPENING_FLIGHT_CAP_MS = 12000
/**
 * A reader that is up but still hides its book (the stage `pending`) has nothing to show but an empty page: the closed
 * book waits past the give-up, this long after the page began at most (Linux WebKit in CI and Anders's iPad, 25 Dec 2026).
 */
export const OPENING_HIDDEN_CAP_MS = 30000

export const OPENING_EASE = {
  grow: 'cubic-bezier(.2,.8,.25,1)',
  swing: 'cubic-bezier(.42,0,.2,1)',
  room: 'cubic-bezier(.4,0,.5,1)',
  shade: 'cubic-bezier(.3,0,.4,1)',
} as const

export interface SpreadSwing {
  /** When the board starts to swing. */
  start: number
  /** When the reader's own page shows under the closed book (the room's plug leaves; the shade comes on). */
  reveal: number
  /** When the reader's right half (its table shadows) starts to come in. */
  right: number
  /** When the reader's table round the left board (its shadow) starts to come in. */
  left: number
  /** When the board lies open and the reader is all there is. */
  land: number
}

/** The spread's swing, given when (ms from the first frame) the reader said it was ready and had warmed its layers. */
export function spreadSwing(readyAt: number): SpreadSwing {
  const start = Math.max(OPENING_SPREAD.swingAt, readyAt)
  const reveal = Math.max(OPENING_SPREAD.arrive, readyAt)
  return {
    start,
    reveal,
    right: Math.max(OPENING_SPREAD.roomEnd - OPENING_SPREAD.rightLead, start + OPENING_SPREAD.roomEnd - OPENING_SPREAD.rightLead - OPENING_SPREAD.swingAt),
    left: start + OPENING_SPREAD.leftAt,
    land: start + OPENING_SPREAD.swing,
  }
}

export interface PageSwing { start: number; pageIn: number; pageInEnd: number; land: number }

export function pageSwing(readyAt: number): PageSwing {
  const start = Math.max(OPENING_PAGE.swingAt, readyAt)
  const pageIn = start + OPENING_PAGE.pageIn
  return { start, pageIn, pageInEnd: Math.max(OPENING_PAGE.roomEnd, pageIn + OPENING_PAGE.roomEnd - OPENING_PAGE.swingAt - OPENING_PAGE.pageIn), land: start + OPENING_PAGE.swing }
}

/** Where a rotation of `swing` (cubic-bezier(.42,0,.2,1)) stands at progress `t`: for the 90° checks. */
export function swingProgress(t: number): number {
  const [x1, y1, x2, y2] = [0.42, 0, 0.2, 1]
  const bez = (a: number, b: number, s: number) => 3 * a * s * (1 - s) * (1 - s) + 3 * b * s * s * (1 - s) + s * s * s
  let lo = 0, hi = 1
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (bez(x1, x2, mid) < t) lo = mid; else hi = mid }
  return bez(y1, y2, (lo + hi) / 2)
}

// ── The room of each theme (tokens.css --nr-room-spread, --nr-lamp, --nr-paper) ────────────────────────────────

export const OPENING_ROOM: Record<OpeningTheme, { room: string; lamp: string | null; paper: string; margin: string }> = {
  book: {
    // The theme's light room (owner ruling 11 Dec 2026; it was a dark room).
    room: '#e4ddcd',
    lamp: 'radial-gradient(60% 70% at 18% 30%, rgba(255,220,160,.1), rgba(255,220,160,0) 70%)',
    paper: '#ece7d8',
    margin: '#e4ddcd',
  },
  // White is a neutral near-white in a light grey room, with no lamp (owner feedback 18 Dec 2026); a stored Light is
  // read as White (tokens.css).
  light: { room: '#e8e8e6', lamp: null, paper: '#f7f7f5', margin: '#e8e8e6' },
  white: { room: '#e8e8e6', lamp: null, paper: '#f7f7f5', margin: '#e8e8e6' },
  dark: {
    room: 'radial-gradient(90% 80% at 46% 44%, #1b1b1b, #121212 70%, #0e0e0e)',
    lamp: 'radial-gradient(60% 70% at 18% 30%, rgba(235,235,235,.02), rgba(0,0,0,0) 70%)',
    paper: '#1f1f1f',
    margin: '#161616',
  },
}

/** The room as one CSS background over a window of `width` × `height`, for a box standing at `x`, `y` in it. */
export function roomBackground(theme: OpeningTheme, width: number, height: number, x = 0, y = 0): string {
  const { room, lamp } = OPENING_ROOM[theme]
  const layers = [lamp, room].filter((layer): layer is string => !!layer)
  const images = layers.filter(layer => layer.includes('gradient('))
  const colour = layers.find(layer => !layer.includes('gradient('))
  const size = images.map(() => `${width}px ${height}px`).join(', ')
  const position = images.map(() => `${-x}px ${-y}px`).join(', ')
  return `background:${images.join(', ')}${images.length && colour ? ', ' : ''}${colour ?? ''};${images.length ? `background-size:${size};background-position:${position};background-repeat:no-repeat;` : ''}`
}

// ── Geometry ───────────────────────────────────────────────────────────────────────────────────────────────────

/** The board's square and the stacks at a book's start (realism/styles.css: progress 0). */
export const OPENING_BOOK = { square: 9, read: 1.5, toCome: 10, tail: 5 } as const

export interface SpreadOpening {
  /** The open book's pages (core/styles.css: H − 145 high, W − 128 wide at most 1712, centred; no bar on the landing; book margins, 10 Dec 2026). */
  book: OpeningRect
  spine: number
  /** Whether a cloth board lies under the pages (Book, Light, White) or the paper block lies alone (Dark). */
  board: boolean
  /** The closed book: the open book's right half, its board (or block) with the thickness at the fore-edge and tail. */
  closed: OpeningRect
  /** The front board, which covers the right page: from the spine to the page's fore-edge, from the board's head to the page's foot. */
  front: { w: number; h: number }
  /** The cover's art on the front board: its full height, centred, on the cover's own ground. */
  art: OpeningRect
  /** The board as it lands on the left: from the open book's left edge (board or block) to the spine. */
  leaf: OpeningRect
}

/** The book's flight from the shelf to the desk (Book mode). */
/** `ms` carries the book to within `rest` of its place; it goes on growing over `tail`, so it never stands still while the reader arrives. */
export const OPENING_FLIGHT = { ms: 600, tail: 440, rest: .015, liftedScale: 1.045, liftedUp: 5 } as const
/** The tapped card, lifted by the library and at rest before the page changes (library_2/app.js OPENING_LIFT): the flight leaves from here. */
export const OPENING_LIFT = { ms: 110, transform: 'translateY(-4px) scale(1.04)' } as const

/** How far along the flight is at `u` of its time: it is moving from the first frame, keeps one speed, and slows only as it lands. */
export function flightProgress(u: number): number {
  const { ms, tail, rest } = OPENING_FLIGHT, a = .16 * ms, d = .36 * ms
  // The speed it arrives with, which the tail takes down to nothing; and the speed between take-off and landing.
  const slow = 2 * rest / tail, v = (1 - rest - slow * d / 2) / (ms - a / 2 - d / 2)
  const t = Math.max(0, Math.min(1, u)) * (ms + tail)
  if (t < a) return v * t * t / (2 * a)
  if (t < ms - d) return v * (t - a / 2)
  if (t < ms) { const left = ms - t; return 1 - rest - slow * left - (v - slow) * left * left / (2 * d) }
  const left = ms + tail - t
  return 1 - slow * left * left / (2 * tail)
}

/**
 * One continuous motion from the shelf to the desk (Anders, 25 Dec 2026, on a recording: "it moves slowly actually first
 * becomes smaller, at 10f, then grows slowly, then all the sudden speeds up at round 70f"). The book only ever grows, at
 * one speed, along one shallow arc, and turns slightly to show its fore-edge. It lands on the desk itself: no lift above
 * it, no drop onto it.
 */
export function flightPose(u: number, A: OpeningRect, B: OpeningRect): { e: number; R: OpeningRect; rot: number; arc: number; shadow: number; brightness: number } {
  const e = flightProgress(u), arc = Math.sin(Math.PI * e), mix = (a: number, b: number) => a + (b - a) * e
  const rot = -11 * arc
  return {
    e, arc, rot,
    R: { x: mix(A.x, B.x), y: mix(A.y, B.y) - 22 * arc, w: mix(A.w, B.w), h: mix(A.h, B.h) },
    shadow: .25 + .75 * arc,
    brightness: 1 - .3 * Math.sin(Math.abs(rot) * Math.PI / 180),
  }
}

/** A tablet lying flat: the book W − 40 by H − 94 (editions/edges.css "Tablet flat"), centred on the title page as the desktop's is. */
export const OPENING_FLAT = { side: 40, foot: 94 } as const

export function spreadOpening(width: number, height: number, theme: OpeningTheme, desktop = false, flat = false): SpreadOpening {
  // Match the compact desk in core/styles.css before the reader takes over.
  const recovered = desktop && width >= 940 ? Math.max(0, (1070 - width) / 2) : 0
  const w = flat ? width - OPENING_FLAT.side : Math.min(1712, width - 128 + recovered)
  const h = flat ? height - OPENING_FLAT.foot : height - 130 // core/styles.css --nr-book-h (17 Dec 2026: was H − 114)
  const x = (width - w) / 2
  const y = Math.floor((height - h) / 2) // core/styles.css centres the book on a whole pixel: round(down, …, 1px)
  const board = theme !== 'dark'
  const { square, read, toCome, tail } = OPENING_BOOK
  const spine = x + w / 2
  const top = board ? y - square : y
  const left = x - read - (board ? square : 0)
  const right = x + w + toCome + (board ? square : 0)
  const bottom = y + h + tail + (board ? square : 0)
  const closed = { x: spine, y: top, w: right - spine, h: bottom - top }
  const front = { w: x + w - spine, h: y + h - top }
  const artW = front.h * 2 / 3
  return {
    book: { x, y, w, h },
    spine,
    board,
    closed,
    front,
    art: { x: (front.w - artW) / 2, y: 0, w: artW, h: front.h },
    leaf: { x: left, y: top, w: spine - left, h: closed.h },
  }
}

export interface PageOpening {
  /** The cover's board: the whole screen on the phone, edge to edge; the title page's sheet in the margin reader. */
  book: OpeningRect
  /** The cover's art on it, in the board's pixels: as large as the board holds at 2 : 3, uncropped, centred. */
  art: OpeningRect
}

/** A board standing at `book`, its art the largest 2 : 3 it holds, centred, on the cover's own ground round it. */
export function boardOpening(book: OpeningRect): PageOpening {
  const artW = Math.min(book.w, book.h * 2 / 3)
  const artH = artW * 1.5
  return { book, art: { x: (book.w - artW) / 2, y: (book.h - artH) / 2, w: artW, h: artH } }
}

/**
 * The phone and one pane (owner ruling 10 Dec 2026 on item 11: "mobile I'd like the cover to take the full screen then
 * switch rather than say 80% of the height"): the cover grows to the whole screen, its art uncropped and centred on the
 * cover's own ground, which fills the rest of the screen, as the spread's board widens the ground round the art.
 */
export function pageOpening(width: number, height: number): PageOpening {
  return boardOpening({ x: 0, y: 0, w: width, h: height })
}

/**
 * The margin reader's sheet at the window's width (core/styles.css "The margin reader": the notes column narrows first,
 * then the sheet) and the part of its first sheet a reader sees: from the room above it (the bar, then 36 px) to the foot
 * of the scrolling window (14 px from the bottom). Compare's front matter stands on the same sheet.
 */
export const OPENING_SHEET = { header: 56, topGap: 36, foot: 0 } as const
export function sheetBox(width: number, height: number): OpeningRect {
  const notes = Math.min(300, Math.max(240, 300 - (1440 - width)))
  const left = Math.min(112, Math.max(64, width * 104 / 1440))
  const avail = width - left - 30 - notes - 24
  // The margin reader: its text 20 % wider (744 px, never under 620) with 96 px of paper either side (owner rulings
  // 10 Dec 2026, #1027). Compare's front matter stands on the same sheet (opening/styles.css .nr-front.is-sheet).
  const measure = Math.min(744, Math.max(620, avail - 192))
  const w = Math.min(measure + 192, avail)
  const y = OPENING_SHEET.header + OPENING_SHEET.topGap
  return { x: left, y, w, h: height - OPENING_SHEET.foot - y }
}

/**
 * The margin reader and Compare (owner ruling 10 Dec 2026 on item 11: "the margin reader should open the margin reader
 * not the two page spread - and show it as two 'pages'", two pages one under the other): the cover grows onto the title
 * page's sheet and swings away about the sheet's spine, onto the margin reader's own front matter.
 */
export function sheetOpening(width: number, height: number): PageOpening {
  return boardOpening(sheetBox(width, height))
}

export type OpeningDesktopLayout = 'two-page' | 'margin' | 'compare'

/**
 * The layout the reader will open this book in on a desktop window, as the reader decides it (labDesktopLayout.ts
 * `initialDesktopReaderLayout`), from what the head of the page can read without the app: a `view=` link, the book's
 * stored layout, an older stored Compare toggle (on: Compare, off: the margin reader), else the default. The default is
 * the two-page spread on a desktop window and on an iPad lying flat (owner ruling, Anders, 10 Dec 2026: "make the
 * standard desktop mode two page spread"). Only library books are handed an opening (the library's shelf), so an own
 * PDF's default, the margin reader, never arises here. A guess the reader does not confirm ends the motion in (c),
 * never on the wrong layout.
 */
export function openingDesktopLayout(stored: unknown, search: string, olderCompare: unknown = null): OpeningDesktopLayout {
  const known = (value: unknown): value is OpeningDesktopLayout => value === 'two-page' || value === 'margin' || value === 'compare'
  const raw = new URLSearchParams(search).get('view')
  // `book` and `scroll` are the 16 Dec 2026 names of two-page and margin.
  const linked = raw === 'book' ? 'two-page' : raw === 'scroll' ? 'margin' : raw
  if (known(linked)) return linked
  if (known(stored)) return stored
  if (typeof olderCompare === 'boolean') return olderCompare ? 'compare' : 'margin'
  return 'two-page'
}

/**
 * The transform that puts the closed book's art exactly on the shelf's cover (transform-origin at the closed book's
 * top left): a uniform scale, so the art is never stretched (the diagnosis' first problem).
 */
export function spreadStart(geo: SpreadOpening, shelf: OpeningRect): string {
  const k = shelf.h / geo.art.h
  return `translate(${shelf.x - geo.closed.x - geo.art.x * k}px,${shelf.y - geo.closed.y}px) scale(${k})`
}

/** The same for the phone's board: the art lands on the shelf's cover, the ground drawn down to the art (openingRun.ts). */
export function pageStart(geo: PageOpening, shelf: OpeningRect): string {
  const k = shelf.w / geo.art.w
  return `translate(${shelf.x - geo.book.x - geo.art.x * k}px,${shelf.y - geo.book.y - geo.art.y * k}px) scale(${k})`
}

/** The ground's own scale at the first frame: drawn down to the art's box, so frame 0 is the shelf's cover alone. */
export function pageGroundStart(geo: PageOpening): string {
  return `scale(${geo.art.w / geo.book.w},${geo.art.h / geo.book.h})`
}

// ── The margin reader and Compare: a bound stack of sheets (MOTION M-02a, prototype for the owner) ──────────────────

/**
 * The owner, 10 Dec 2026, on the margin reader's opening: "the book lands on the table (here imagine a set of papers that
 * are connected at the spine), rests and then the front page turns like a real turn". The stack of sheets comes from
 * the shelf onto the title page's sheet, lands (a slight rise, then down onto the table), rests, and its front sheet turns
 * over the spine with a curl, the free edge leading, as a hand turns a page: under it the margin reader, its title page's
 * sheet with the next page's below. Readability first: nothing lies over the text once the sheet has turned.
 */
export const OPENING_STACK = {
  /** From the shelf onto the sheet, the last part a landing: at `peak` of it the stack stands 2 % large, then lies down. */
  lift: 560,
  peak: 0.78,
  rise: 0.02,
  /** The stack rests on the table until this (ms from the first frame). */
  rest: 840,
  /** The reader under the room shows over this long, as soon as it is ready and the stack has landed. */
  reveal: 200,
  /** The front sheet's turn. */
  turn: 920,
  /** The sheet is drawn as this many strips side by side, each turning a little behind the one outside it. */
  strips: 20,
  /** The curl: how far (degrees) the free edge leads the spine at the middle of the turn; it grows towards the edge. */
  curl: 75,
  /** How the curl grows from the spine to the free edge (1 even, more: held towards the edge). */
  curve: 1.6,
  /** The turned sheet, lying to the left of the spine off the reader's own sheet, fades over this last share of the turn. */
  fade: 0.4,
} as const

export interface StackSwing { reveal: number; revealEnd: number; start: number; land: number }

/** The stack's timeline, given when (ms from the first frame) the reader said its front matter was laid out. */
export function stackSwing(readyAt: number): StackSwing {
  const reveal = Math.max(OPENING_STACK.lift, readyAt)
  const revealEnd = reveal + OPENING_STACK.reveal
  const start = Math.max(OPENING_STACK.rest, revealEnd)
  return { reveal, revealEnd, start, land: start + OPENING_STACK.turn }
}

/** The turn's ease (the board's swing, `swing`, MOTION 0.3), as a function of progress. */
export function stackEase(t: number): number {
  return swingProgress(Math.min(1, Math.max(0, t)))
}

/**
 * Each strip's angle (degrees, 0 flat → −180 turned over the spine) at progress `t` of the turn: strip 0 at the spine,
 * the last at the free edge. The spine follows the turn's ease; the free edge leads it by up to `curl` at the middle of
 * the turn, more the further from the spine, so the sheet arcs over as a hand turns it (never folding back on itself);
 * flat at both ends.
 */
export function stackAngles(t: number, strips: number = OPENING_STACK.strips, curl: number = OPENING_STACK.curl): number[] {
  const p = Math.min(1, Math.max(0, t))
  const base = -180 * stackEase(p)
  const lead = curl * Math.sin(Math.PI * p)
  return Array.from({ length: strips }, (_, k) => Math.max(-180, Math.min(0, base - lead * (k / Math.max(1, strips - 1)) ** OPENING_STACK.curve)))
}
