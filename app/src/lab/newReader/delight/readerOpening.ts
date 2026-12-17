/**
 * The reader's side of Book mode's opening (step 4b wiring): reads the reader's page block, plate, title page and
 * leather, mounts `bookOpening.ts` and plays it on the animation clock (clock.ts: `requestAnimationFrame`, or under
 * `?animClock=manual` `window.__tinctAnim.frame('open' | 'turn' | 'turn-back', t)`).
 *
 * LabApp imports this module dynamically, only when a book opens in Book mode on the desktop's leather book: nothing
 * here is in the reader's first load (S1 V2).
 */
import { coverArtSrc } from '../../../../public/lab/book-cover.js'
import { leatherCoverForBook } from '../realism/covers'
import grainUrl from '../realism/leather-grain.webp'
import { mountBookOpening, type BookOpening } from './bookOpening'
import { warmMarble } from './edges'
import { manualClock, play } from './clock'
import { bookGeom } from './motion'

export type FlyleafPages = 'flyleaf' | 'first'

export interface ReaderOpeningOptions {
  root: HTMLElement
  bookId: string
  reduced: boolean
  /** 'return': the library flew the book back to the reader's page; the board opens onto it (no endpaper, no flyleaf). */
  variant?: 'after' | 'return'
  onPages: (pages: FlyleafPages) => void
}

const images = new Map<string, Promise<HTMLImageElement>>()
const image = (src: string) => {
  let p = images.get(src)
  if (!p) {
    p = new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = no; i.src = src })
    images.set(src, p)
    p.catch(() => images.delete(src))
  }
  return p
}

/** The pieces the opening needs, read from the reader as it lies; null when the book is not drawn yet. */
async function scene(o: ReaderOpeningOptions): Promise<BookOpening | null> {
  const { root } = o
  const wrap = root.querySelector<HTMLElement>('.lab-page-wrap[data-nr-surface]') ?? root.querySelector<HTMLElement>('.lab-page-wrap')
  const plate = root.querySelector<HTMLCanvasElement>('.nr-book-plate-host[data-nr-plate="ready"] > .nr-book-plate, .nr-book[data-nr-plate="ready"] > .nr-book-plate')
  const title = root.querySelector<HTMLElement>('.nr-front.is-landing .nr-front-title')
  const ret = o.variant === 'return'
  if (!wrap || !plate || (!title && !ret)) return null
  const b = wrap.getBoundingClientRect(), pr = plate.getBoundingClientRect()
  if (b.width <= 0 || pr.width <= 0) return null
  const G = bookGeom({ x: b.left, y: b.top, w: b.width, h: b.height })
  const leather = leatherCoverForBook(o.bookId, '#2a3a2f', '#1d2a22')
  const [art, grain] = await Promise.all([image(coverArtSrc(o.bookId, { twoX: true })), image(grainUrl), document.fonts?.load?.('500 20px "EB Garamond"')])
  const host = root.querySelector<HTMLElement>('.nr-book-plate-host')
  const front = root.querySelector<HTMLElement>('.nr-front.is-landing')
  return await mountBookOpening({
    G,
    plate: { canvas: plate, ox: G.L - pr.left, oy: G.T - pr.top, dpr: plate.width / pr.width },
    cover: { art, colours: { top: leather.top, bottom: leather.bottom }, grain },
    // The title page as it lies on the right-hand page, in the landing's own classes so its styles apply.
    titlePage: () => {
      if (!title) return document.createElement('div')
      const frame = document.createElement('div')
      frame.className = 'nr-front is-spread is-facing is-landing is-on-right'
      frame.style.cssText = 'position:absolute;inset:0;z-index:auto;background:none'
      const copy = title.cloneNode(true) as HTMLElement
      copy.removeAttribute('data-testid')
      // Only what is drawn: the measuring copies and the next page's column are left out (the board has 24 strips).
      copy.querySelectorAll('.lab-desktop-measure, .lab-book-col-next, .nr-leaf-layer').forEach((n) => n.remove())
      copy.style.cssText = 'left:0;width:100%'
      frame.append(copy)
      return frame
    },
    variant: ret ? 'return' : 'after',
    // The reader's left page as it lies (its text over the plate's paper): a copy of the page block, cut to the left half.
    leftPage: () => {
      const half = document.createElement('div')
      half.style.cssText = `position:absolute;left:0;top:0;width:${G.mid}px;height:${G.H}px;overflow:hidden`
      const copy = wrap.cloneNode(true) as HTMLElement
      copy.querySelectorAll('[data-testid]').forEach((n) => n.removeAttribute('data-testid'))
      copy.removeAttribute('data-testid')
      // Only what is drawn: the measuring copies and the next page's column are left out (the board has 24 strips).
      copy.querySelectorAll('.lab-desktop-measure, .lab-book-col-next, .nr-leaf-layer').forEach((n) => n.remove())
      copy.style.cssText += ';position:absolute;left:0;top:0;translate:none;clip-path:none;margin:0'
      half.append(copy)
      return half
    },
    moving: [wrap, ...(host ? [host] : []), ...(front ? [front] : [])],
    foot: [...root.querySelectorAll<HTMLElement>('.lab-desktop-page-footers, .nr-folio, .nr-foot')],
    parent: root,
    onPages: o.onPages,
  })
}

export interface ReaderOpening {
  /** Plays the board's swing and the glide (from `from` ms); resolves at rest on endpaper | title page. */
  open: (from?: number) => Promise<void>
  /** Turns the flyleaf (1: onto page 1; −1: back over the endpaper) and resolves when it lies flat. */
  turn: (dir: 1 | -1) => Promise<void>
  /** At rest on endpaper | title page, no motion (a page turned back to, a reload on the title page). */
  rest: () => void
  dispose: () => void
  /** Under `?animClock=manual` the frames are the test's: nothing is taken down when a motion "ends". */
  manual: boolean
}

/** The marbled endpaper made ahead, at the page block's size (D12): called while the closed book waits for the plate. */
export function warmEndpaper(root: HTMLElement, bookId: string): void {
  const wrap = root.querySelector<HTMLElement>('.lab-page-wrap[data-nr-surface]') ?? root.querySelector<HTMLElement>('.lab-page-wrap')
  const b = wrap?.getBoundingClientRect()
  if (!b || b.width <= 0) return
  warmMarble(b.width / 2 - .015 * b.height, b.height, leatherCoverForBook(bookId, '#2a3a2f', '#1d2a22').top)
}

export async function readerOpening(o: ReaderOpeningOptions): Promise<ReaderOpening | null> {
  const book = await scene(o)
  if (!book) return null
  let stop: (() => void) | null = null
  const frames = (n: number) => new Promise<void>((ok) => { const step = () => (n-- <= 0 ? ok() : requestAnimationFrame(step)); step() })
  const run = async (name: string, a: { dur: number; frame: (t: number) => void }) => {
    stop?.()
    // The first frame stands still while its layers are painted for the first time (a warm-up, as the earlier opening
    // had): the clock starts after it, so that cost never shows as a jump in the motion.
    a.frame(0)
    if (!manualClock()) await frames(2)
    const p = play(name, a, { reducedMotion: o.reduced })
    stop = p.stop
    return p.done
  }
  return {
    open: (from = 0) => run('open', from ? { dur: book.open.dur - from, frame: (t) => book.open.frame(from + t) } : book.open),
    turn: (dir) => run(dir === 1 ? 'turn' : 'turn-back', book.turn(dir)),
    rest: () => { stop?.(); book.rest() },
    dispose: () => { stop?.(); book.dispose() },
    manual: manualClock(),
  }
}
