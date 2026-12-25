import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  OPENING_FLIGHT, flightPose, flightProgress,
  OPENING_BOOK, OPENING_LATE_MS, OPENING_PAGE, OPENING_ROOM, OPENING_SLOW_MS, OPENING_SPREAD, OPENING_STACK, openingDesktopLayout, openingTooLate, stackAngles, stackSwing, pageGroundStart, pageOpening, sheetBox, sheetOpening, pageStart, pageSwing, parseOpeningRecord,
  spreadOpening, spreadStart, spreadSwing, swingProgress, type OpeningRecord,
} from './openingScene'
// @ts-expect-error -- plain browser module of the library page
import * as library from '../../../../public/lab/library_2/book-flight.js'
import { GROUND_SIZE, NEW_OPENING_ROOM, coverGround } from '../../../../public/lab/library_2/motion.js'

const here = path.dirname(new URL(import.meta.url).pathname)
const css = (file: string) => readFileSync(path.join(here, '..', file), 'utf8')

describe('a late reader (rule 15.1a; proposed change of 10 Dec 2026, pending the owner)', () => {
  it('does not start the cover motion past 1.5 s after the tap', () => {
    expect(OPENING_SLOW_MS).toBe(1500)
    expect(openingTooLate(1500, false)).toBe(false)
    expect(openingTooLate(1501, false)).toBe(true)
  })
  it('once the motion has started, lets the closed book wait for the reader until 4 s after the tap, then settles', () => {
    expect(OPENING_LATE_MS).toBe(4000)
    // A reader ready 3 s after the tap: the board still swings (it settled in before, on the owner's iPhone every time).
    expect(openingTooLate(3000, true)).toBe(false)
    expect(openingTooLate(OPENING_LATE_MS, true)).toBe(false)
    expect(openingTooLate(OPENING_LATE_MS + 1, true)).toBe(true)
  })
})

describe('the book opening\'s timing (owner ruling 9 Dec 2026, item 11 option A, round 2)', () => {
  it('keeps the prototype\'s swing: 400 → 1080 ms, upright at 643 ms', () => {
    const t = spreadSwing(0)
    expect(t).toEqual({ start: 400, reveal: 450, right: 780, left: 1000, land: 1080 })
    // Where the board stands upright (−90°: half of the swing's rotation).
    let lo = 0, hi = 1
    for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (swingProgress(mid) < 0.5) lo = mid; else hi = mid }
    expect(Math.round(t.start + lo * OPENING_SPREAD.swing)).toBe(643)
  })
  it('fades the library into the room more slowly: done at 800–850 ms, after the board is upright and before it lies open', () => {
    expect(OPENING_SPREAD.roomEnd).toBeGreaterThanOrEqual(800)
    expect(OPENING_SPREAD.roomEnd).toBeLessThanOrEqual(850)
    expect(OPENING_SPREAD.roomEnd).toBeGreaterThan(643)
    expect(OPENING_SPREAD.roomEnd).toBeLessThan(spreadSwing(0).land)
    // The reader's right half (its table shadows) comes in as the room ends, over before the board lands.
    expect(spreadSwing(0).right + OPENING_SPREAD.rightFade).toBeLessThan(spreadSwing(0).land)
    expect(OPENING_PAGE.roomEnd).toBeGreaterThanOrEqual(760)
    expect(OPENING_PAGE.roomEnd).toBeLessThan(pageSwing(0).land)
  })
  it('opens from the closed book, the same motion later, when the reader is late', () => {
    expect(spreadSwing(900)).toEqual({ start: 900, reveal: 900, right: 1280, left: 1500, land: 1580 })
    expect(pageSwing(0)).toEqual({ start: 300, pageIn: 400, pageInEnd: 780, land: 860 })
    expect(pageSwing(1000)).toEqual({ start: 1000, pageIn: 1100, pageInEnd: 1480, land: 1560 })
  })
})

describe('one geometry for the closed book, the still frame and the landing', () => {
  it('is the reader\'s largest book, centred with no bar (core/styles.css)', () => {
    const core = css('core/styles.css')
    expect(core).toContain('--nr-book-h: calc(100dvh - 130px);')
    expect(core).toContain('--nr-book-w: min(1712px, calc(100vw - 128px));')
    expect(core).toContain('--nr-book-x: calc((100vw - var(--nr-book-w)) / 2);')
    expect(core).toMatch(/\[data-nr-front="tail"\][^{]*,[\s\S]*?\{ --nr-book-y: round\(down, calc\(\(100dvh - var\(--nr-book-h\)\) \/ 2\), 1px\); \}/)
    expect(spreadOpening(942, 729, 'light', true).book).toEqual({ x: 32, y: 65, w: 878, h: 599 })
    expect(spreadOpening(1070, 800, 'light', true)).toEqual(spreadOpening(1070, 800, 'light'))
    // An iPad lying flat: its own book (edges.css "Tablet flat"); sized for a desktop's, its opening never played.
    expect(spreadOpening(1180, 746, 'light', false, true).book).toEqual({ x: 20, y: 47, w: 1140, h: 652 })
    for (const [W, H] of [[1440, 900], [1280, 720], [1000, 640], [1920, 1080], [2560, 1440]]) {
      const geo = spreadOpening(W, H, 'light')
      const w = Math.min(1712, W - 128), h = H - 130
      expect(geo.book).toEqual({ x: (W - w) / 2, y: Math.floor((H - h) / 2), w, h })
      expect(geo.spine).toBe(W / 2)
      expect(geo.front.w).toBe(w / 2)
    }
  })
  it('takes the board and stacks of a book at its start (realism/styles.css)', () => {
    const realism = css('realism/styles.css')
    expect(realism).toContain(`--nr-board-square: ${OPENING_BOOK.square}px;`)
    expect(realism).toContain('--nr-stack-read: calc(1.5px + 8.5px * var(--nr-book-progress, 0));')
    expect(realism).toContain('--nr-stack-to-come: calc(1.5px + 8.5px * (1 - var(--nr-book-progress, 0)));')
    expect(realism).toContain(`--nr-stack-tail: ${OPENING_BOOK.tail}px;`)
    expect(OPENING_BOOK.read).toBe(1.5)
    expect(OPENING_BOOK.toCome).toBe(10)
  })
  it('matches the prototype at 1440 × 900 (taller spread, owner ruling 14 Dec 2026)', () => {
    const light = spreadOpening(1440, 900, 'light')
    // Taller spread (owner ruling 14 Dec 2026), placed 12 px lower (16 Dec 2026): the book is H − 130 high (770 at 900; re-baselined 17 Dec 2026, Anders's round-2 pick: option c lifted 4 px)
    // and W − 128 wide.
    expect(light.closed).toEqual({ x: 720, y: 56, w: 675, h: 793 })
    expect(light.front).toEqual({ w: 656, h: 779 })
    expect(light.leaf.x).toBeCloseTo(53.5, 5)
    expect(light.art.w).toBeCloseTo(779 * 2 / 3, 5)
    const dark = spreadOpening(1440, 900, 'dark')
    expect(dark.board).toBe(false)
    expect(dark.closed).toEqual({ x: 720, y: 65, w: 666, h: 775 })
    expect(dark.front).toEqual({ w: 656, h: 770 })
    expect(dark.leaf.x).toBeCloseTo(62.5, 5)
  })
  it('starts on the shelf\'s cover exactly, with one uniform scale', () => {
    const geo = spreadOpening(1440, 900, 'light')
    const shelf = { x: 935.27, y: 331.22, w: 237.34, h: 356.03 }
    const [, tx, ty, k] = /translate\((.+)px,(.+)px\) scale\((.+)\)/.exec(spreadStart(geo, shelf))!.map(Number)
    expect(geo.closed.x + tx + geo.art.x * k).toBeCloseTo(shelf.x, 5)
    expect(geo.closed.y + ty).toBeCloseTo(shelf.y, 5)
    expect(geo.art.h * k).toBeCloseTo(shelf.h, 5)
    expect(geo.art.w * k).toBeCloseTo(shelf.h * 2 / 3, 5)
    // The phone (owner ruling 10 Dec 2026): the board is the whole screen, the art uncropped at its full width, centred.
    const page = pageOpening(390, 844)
    expect(page.book).toEqual({ x: 0, y: 0, w: 390, h: 844 })
    expect(page.art).toEqual({ x: 0, y: (844 - 585) / 2, w: 390, h: 585 })
    const phoneShelf = { x: 103.09, y: 297.08, w: 183.83, h: 275.75 }
    const [, px, py, pk] = /translate\((.+)px,(.+)px\) scale\((.+)\)/.exec(pageStart(page, phoneShelf))!.map(Number)
    expect(px + page.art.x * pk).toBeCloseTo(phoneShelf.x, 5)
    expect(py + page.art.y * pk).toBeCloseTo(phoneShelf.y, 5)
    expect(page.art.w * pk).toBeCloseTo(phoneShelf.w, 5)
    expect(page.art.h * pk).toBeCloseTo(phoneShelf.h, 1)
    // The ground starts drawn down to the art's box, so the first frame is the shelf's cover alone.
    const [, gx, gy] = /scale\((.+),(.+)\)/.exec(pageGroundStart(page))!.map(Number)
    expect(page.book.w * gx).toBeCloseTo(page.art.w, 5)
    expect(page.book.h * gy).toBeCloseTo(page.art.h, 5)
    // A window wider than 2 : 3 (a one-pane tablet upright): the art takes the full height instead, centred.
    expect(pageOpening(768, 1024).art).toEqual({ x: (768 - 1024 * 2 / 3) / 2, y: 0, w: 1024 * 2 / 3, h: 1024 })
  })

  it('opens the margin reader onto its title page\'s sheet (owner ruling 10 & 14 Dec 2026)', () => {
    // core/styles.css "The margin reader" at 1440 × 900: the sheet at x 104, its paper from 56 + 36 px down, 936 wide,
    // running cleanly to the bottom of the window (foot 0, owner ruling 14 Dec 2026).
    expect(sheetBox(1440, 900)).toEqual({ x: 104, y: 92, w: 936, h: 900 - 92 })
    // Narrower: the notes column gives way first (240 px at least), then the text and the sheet.
    expect(sheetBox(1280, 720)).toEqual({ x: 1280 * 104 / 1440, y: 92, w: 1280 - 1280 * 104 / 1440 - 30 - 240 - 24, h: 720 - 92 })
    const geo = sheetOpening(1440, 900)
    expect(geo.book).toEqual(sheetBox(1440, 900))
    expect(geo.art.h).toBeCloseTo(geo.book.h, 5)
    expect(geo.art.w).toBeCloseTo(geo.book.h * 2 / 3, 5)
    expect(geo.art.x).toBeCloseTo((geo.book.w - geo.art.w) / 2, 5)
    const shelf = { x: 935.27, y: 331.22, w: 237.34, h: 356.01 }
    const [, tx, ty, k] = /translate\((.+)px,(.+)px\) scale\((.+)\)/.exec(pageStart(geo, shelf))!.map(Number)
    expect(geo.book.x + tx + geo.art.x * k).toBeCloseTo(shelf.x, 5)
    expect(geo.book.y + ty + geo.art.y * k).toBeCloseTo(shelf.y, 5)
    expect(geo.art.w * k).toBeCloseTo(shelf.w, 5)
  })

  it('lands the margin reader\'s stack, rests it, then turns its front sheet with a curl (prototype, MOTION M-02a)', () => {
    // Ready early: the stack rests until 840 ms, then the turn; ready late: the room gives way first, then the turn.
    expect(stackSwing(0)).toEqual({ reveal: OPENING_STACK.lift, revealEnd: OPENING_STACK.lift + OPENING_STACK.reveal, start: OPENING_STACK.rest, land: OPENING_STACK.rest + OPENING_STACK.turn })
    expect(stackSwing(1200).start).toBe(1200 + OPENING_STACK.reveal)
    // Flat at both ends; mid-turn the free edge leads the spine by the curl, more towards the edge, never past -180.
    expect(stackAngles(0).every(angle => Math.abs(angle) < 1e-9)).toBe(true)
    expect(stackAngles(1).every(angle => Math.abs(angle + 180) < 1e-9)).toBe(true)
    const mid = stackAngles(0.5)
    expect(mid[0] - mid[mid.length - 1]).toBeGreaterThan(20)
    expect(mid[0] - mid[mid.length - 1]).toBeLessThanOrEqual(OPENING_STACK.curl + 1e-9)
    for (let k = 1; k < mid.length; k++) expect(mid[k]).toBeLessThanOrEqual(mid[k - 1])
    for (let i = 0; i <= 20; i++) for (const angle of stackAngles(i / 20)) { expect(angle).toBeLessThanOrEqual(0); expect(angle).toBeGreaterThanOrEqual(-180) }
  })

  it('guesses the layout the reader opens the book in, as labDesktopLayout.ts decides it', () => {
    // Owner ruling, Anders, 10 Dec 2026: a reader who never chose opens a library book in the spread.
    expect(openingDesktopLayout(null, '')).toBe('two-page')
    expect(openingDesktopLayout('two-page', '')).toBe('two-page')
    expect(openingDesktopLayout('margin', '')).toBe('margin')
    expect(openingDesktopLayout('compare', '')).toBe('compare')
    expect(openingDesktopLayout('margin', '?view=two-page')).toBe('two-page')
    expect(openingDesktopLayout('nonsense', '?view=nonsense')).toBe('two-page')
    // The older Compare toggle is a choice too (labDesktopLayout.ts chosenDesktopReaderLayout); a stored layout wins over it.
    expect(openingDesktopLayout(null, '', false)).toBe('margin')
    expect(openingDesktopLayout(null, '', true)).toBe('compare')
    expect(openingDesktopLayout('two-page', '', false)).toBe('two-page')
  })
})

describe('the room it lands in', () => {
  it('is the reader\'s own room in every theme (tokens.css), and the library dims to the same', () => {
    const tokens = css('tokens.css')
    const block = (selector: string) => tokens.slice(tokens.indexOf(selector), tokens.indexOf('}', tokens.indexOf(selector)))
    const blocks = { book: block('[data-new-reader="1"] {'), light: block('[data-theme="light"] {'), white: block('[data-theme="white"] {'), dark: block('[data-theme="dark"] {') }
    for (const [theme, text] of Object.entries(blocks) as Array<[keyof typeof OPENING_ROOM, string]>) {
      const room = OPENING_ROOM[theme]
      expect(text).toContain(`--nr-room-spread: ${room.room};`)
      expect(text).toContain(`--nr-lamp: ${room.lamp ?? 'none'};`)
      expect(text).toContain(`--nr-paper: ${room.paper};`)
      expect(text).toContain(`--nr-room-margin: ${room.margin};`)
    }
    expect(NEW_OPENING_ROOM).toEqual(OPENING_ROOM)
  })
})

describe('the hand-off record', () => {
  const now = 1_000_000
  const record: OpeningRecord = { v: 1, bookId: 'frankenstein', cover: '/covers/v2/frankenstein@2x.webp?v=20261201', ground: 'rgb(224,235,231)', theme: 'light',
    rect: { x: 935, y: 331, w: 237, h: 356 }, at: now - 200, vw: 1440, vh: 900, motion: 'cover', vt: true }
  it('reads a fresh record for this window', () => {
    expect(parseOpeningRecord(JSON.stringify(record), now, 1440, 900)).toEqual(record)
  })
  it('refuses a stale one, another window size, a foreign cover and a broken one', () => {
    expect(parseOpeningRecord(JSON.stringify({ ...record, at: now - 11_000 }), now, 1440, 900)).toBeNull()
    expect(parseOpeningRecord(JSON.stringify(record), now, 1280, 900)).toBeNull()
    // In the head of the reader's page the size is not known yet (a phone's viewport is the browser's default): checked later.
    expect(parseOpeningRecord(JSON.stringify(record), now)).toEqual(record)
    expect(parseOpeningRecord(JSON.stringify({ ...record, cover: 'https://example.com/x.webp' }), now, 1440, 900)).toBeNull()
    expect(parseOpeningRecord('{', now, 1440, 900)).toBeNull()
    expect(parseOpeningRecord(null, now, 1440, 900)).toBeNull()
  })
  it('opens in a phone window whose browser toolbar grew or shrank between the library and the reader (10 Dec 2026)', () => {
    const phone = { ...record, rect: { x: 120, y: 300, w: 150, h: 225 }, vw: 390, vh: 750 }
    // Safari on the iPhone: the library's toolbar shrunk (750 px), the reader's full (664 px), or the other way round.
    expect(parseOpeningRecord(JSON.stringify(phone), now, 390, 664)).toEqual(phone)
    expect(parseOpeningRecord(JSON.stringify({ ...phone, vh: 664 }), now, 390, 750)).toEqual({ ...phone, vh: 664 })
    // A turned phone or a window half as tall is another window.
    expect(parseOpeningRecord(JSON.stringify(phone), now, 750, 390)).toBeNull()
    expect(parseOpeningRecord(JSON.stringify(phone), now, 390, 420)).toBeNull()
  })
  it('settles a cover with no plain ground (art to the edges)', () => {
    expect(parseOpeningRecord(JSON.stringify({ ...record, ground: null }), now, 1440, 900)?.motion).toBe('settle')
    expect(parseOpeningRecord(JSON.stringify({ ...record, ground: 'url(x)' }), now, 1440, 900)?.motion).toBe('settle')
  })
})

describe('a cover\'s ground (library, coverGround)', () => {
  const image = (edge: (x: number, y: number) => [number, number, number]) => {
    const { w, h } = GROUND_SIZE
    const data = new Uint8ClampedArray(w * h * 4)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [r, g, b] = edge(x, y); data.set([r, g, b, 255], (y * w + x) * 4) }
    return { data }
  }
  it('is the plain colour the design sits on', () => {
    expect(coverGround(image((x, y) => x > 3 && x < 20 ? [20, 40, 60] : [224 + (y % 3), 235, 231]))).toBe('rgb(225,235,231)')
  })
  it('is none when the art runs to the edges', () => {
    expect(coverGround(image((x, y) => [y * 7 % 255, 120, 90]))).toBeNull()
    expect(coverGround(null)).toBeNull()
  })
})

describe('the book flies from the shelf to the desk in one motion (Anders, 25 Dec 2026)', () => {
  const shelf = { x: 420, y: 560, w: 200, h: 300 }, desk = { x: 720, y: 60, w: 675, h: 780 }
  const seen = Array.from({ length: 61 }, (_, i) => { const f = flightPose(i / 60, shelf, desk); return f.R.w * Math.cos(f.rot * Math.PI / 180) })
  it('only ever grows, and lands exactly on the desk', () => {
    for (let i = 1; i < seen.length; i++) expect(seen[i], `frame ${i}`).toBeGreaterThan(seen[i - 1])
    expect(flightPose(0, shelf, desk)).toMatchObject({ R: shelf, rot: -0 })
    const end = flightPose(1, shelf, desk).R
    for (const k of ['x', 'y', 'w', 'h'] as const) expect(end[k]).toBeCloseTo(desk[k], 6)
  })
  it('is one flight across the two pages: the library flies it by the same figures', () => {
    const { ms, tail, rest, rise, fall } = OPENING_FLIGHT
    expect(library.FLIGHT).toEqual({ ms, tail, rest, rise, fall })
    for (let t = 0; t <= ms + tail; t += 20) expect(library.flightProgress(t)).toBeCloseTo(flightProgress(t / (ms + tail)), 9)
  })
  it('neither creeps at the start nor rushes later, and never stands still before the end', () => {
    const steps = Array.from({ length: 62 }, (_, i) => flightProgress((i + 1) / 62) - flightProgress(i / 62)) // 60 a second
    expect(Math.max(...steps)).toBeLessThan(.036)
    // Under way at once: visibly moving within 100 ms of the tap (it crept for 450 ms while the page loaded).
    const { ms: carry, tail: after } = OPENING_FLIGHT
    expect(flightProgress(100 / (carry + after))).toBeGreaterThan(.03)
    const { ms, tail, rest } = OPENING_FLIGHT
    expect(flightProgress(ms / (ms + tail))).toBeCloseTo(1 - rest, 6)
    expect(Math.min(...steps)).toBeGreaterThan(0)
    // No step in the speed anywhere: the change from one frame to the next is small.
    for (let i = 1; i < steps.length; i++) expect(Math.abs(steps[i] - steps[i - 1]), `frame ${i}`).toBeLessThan(.011)
  })
})
