/**
 * The reader's side of Book mode's opening (step 4b wiring): reads the reader's page block, plate, title page and
 * leather, mounts `bookOpening.ts` and plays it on the animation clock (clock.ts: `requestAnimationFrame`, or under
 * `?animClock=manual` `window.__tinctAnim.frame('open' | 'turn' | 'turn-back', t)`).
 *
 * LabApp imports this module dynamically, only when a book opens in Book mode on the desktop's leather book: nothing
 * here is in the reader's first load (S1 V2).
 */
import { rememberTitlePage, drawTitlePrint } from '../realism/showThrough'
import { coverArtSrc } from '../../../../public/lab/book-cover.js'
import { leatherCoverForBook } from '../realism/covers'
import grainUrl from '../realism/leather-grain.webp'
import { coverURL, mountBookOpening, type BookOpening } from './bookOpening'
import { canvasURL, warmMarble } from './edges'
import { manualClock, play } from './clock'
import { E, bezier, bookGeom } from './motion'
import { openingTwo } from '../opening/openingTwo'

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
async function scene(o: ReaderOpeningOptions, files: string[]): Promise<BookOpening | null> {
  const { root } = o
  const wrap = root.querySelector<HTMLElement>('.lab-page-wrap[data-nr-surface]') ?? root.querySelector<HTMLElement>('.lab-page-wrap')
  const plate = root.querySelector<HTMLCanvasElement>(openingTwo()
    ? ':is(.nr-book-plate-host, .nr-book):is([data-nr-plate="painting"], [data-nr-plate="fading"], [data-nr-plate="ready"]) > .nr-book-plate'
    : '.nr-book-plate-host[data-nr-plate="ready"] > .nr-book-plate, .nr-book[data-nr-plate="ready"] > .nr-book-plate')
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
  // A cloned canvas loses its bitmap. Share one decoded image across the strips of the turning flyleaf.
  let titleBack: HTMLImageElement | null = null
  const page = wrap.querySelector<HTMLElement>('.nr-book > .nr-page.is-right')
  const dark = root.dataset.theme === 'dark' || document.documentElement.dataset.theme === 'dark'
  if (!ret && title && page && !dark) {
    // While the board is still flying in, the landing has inherited visibility:hidden. Measure the
    // laid-out title synchronously, restoring it before paint. Its own hidden children stay hidden.
    const visibility = title.style.visibility
    try {
      title.style.visibility = 'visible'
      rememberTitlePage(o.bookId, page, title)
    } finally { title.style.visibility = visibility }
    const print = document.createElement('canvas')
    if (drawTitlePrint(print, { w: page.offsetWidth, h: page.offsetHeight }, o.bookId, getComputedStyle(root).getPropertyValue('--nr-ink').trim() || '#14110d')) {
      const reverse = new Image()
      reverse.alt = ''
      reverse.className = 'nr-fly-print'
      reverse.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
      reverse.style.opacity = print.style.opacity
      // An in-memory file, as the opening's other faces (edges.ts canvasURL): a PNG data URL was encoded on the page's
      // thread while the landed book waited for its board (up to 150 ms on a slow machine, 31 Dec 2026).
      const url = await canvasURL(print)
      if (url.startsWith('blob:')) files.push(url)
      reverse.src = url
      titleBack = await reverse.decode().then(() => reverse, () => null)
    }
  }
  return await mountBookOpening({
    titleBack,
    frontispiece: ret ? undefined : () => wrap.querySelector<HTMLElement>('.nr-book > .nr-page.is-left > .nr-frontispiece'),
    G,
    plate: { canvas: plate, dark, ox: G.L - pr.left, oy: G.T - pr.top, dpr: plate.width / pr.width },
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
  /**
   * `two` (the second opening, D12): the rest of the swing in `span` ms, made at once and played when `after` resolves;
   * from rest when `resting` says the flown book lies still by then.
   */
  open: (from?: number, two?: { after: Promise<void>; span: number; resting?: () => boolean }) => Promise<void>
  /** Turns the flyleaf (1: onto page 1; −1: back over the endpaper) and resolves when it lies flat. */
  turn: (dir: 1 | -1) => Promise<void>
  /** The flyleaf has been turned by hand (core/NrLeafTurn): the first page lies open, with no motion. */
  turned: () => void
  /** At rest on endpaper | title page, no motion (a page turned back to, a reload on the title page). */
  rest: () => void
  dispose: () => void
  /** Under `?animClock=manual` the frames are the test's: nothing is taken down when a motion "ends". */
  manual: boolean
}

/** The marbled endpaper and the board's cover made ahead, at the page block's size (D12): while the book flies in. */
export function warmEndpaper(root: HTMLElement, bookId: string): void {
  const wrap = root.querySelector<HTMLElement>('.lab-page-wrap[data-nr-surface]') ?? root.querySelector<HTMLElement>('.lab-page-wrap')
  const b = wrap?.getBoundingClientRect()
  if (!b || b.width <= 0) return
  const G = bookGeom({ x: b.left, y: b.top, w: b.width, h: b.height })
  const leather = leatherCoverForBook(bookId, '#2a3a2f', '#1d2a22')
  warmMarble(G.mid - .015 * G.H, G.H, leather.top, window.devicePixelRatio || 1)
  void Promise.all([image(coverArtSrc(bookId, { twoX: true })), image(grainUrl)])
    .then(([art, grain]) => coverURL(G.W / 2 + G.ov.r, G.H + G.ov.t + G.ov.b, { art, colours: { top: leather.top, bottom: leather.bottom }, grain }))
    .catch(() => {})
}

const BAKED = ['transform', 'translate', 'filter', 'opacity', 'clip-path', 'visibility'] as const

/**
 * A motion played by the compositor (D12, 17 Dec 2026: the board's swing dropped up to 75 frames while the reader
 * settled under it). The motion's own frame function is sampled every ~16 ms; each element's changing inline styles
 * become one keyframe list, played with the Web Animations API. A `display` change is played as `visibility`. At the
 * end the last frame is written inline and the animations are taken off, so the page is as `frame` leaves it.
 */
function baked(root: HTMLElement, a: { dur: number; frame: (t: number) => void }) {
  const els = [...root.querySelectorAll<HTMLElement>('.nr-delight-fx, .nr-delight-fx > *, .nr-delight-fx .leaf > *, .nr-delight-fx .strip > *, .lab-page-wrap, .nr-book-plate-host, .nr-front.is-landing, .lab-desktop-page-footers, .nr-folio, .nr-foot')]
  const n = Math.max(2, Math.ceil(a.dur / 16)), tracks = els.map(() => [] as Keyframe[])
  for (let i = 0; i <= n; i++) {
    a.frame(a.dur * i / n)
    els.forEach((e, k) => {
      const kf: Keyframe = { offset: i / n }
      for (const p of BAKED) kf[p === 'clip-path' ? 'clipPath' : p] = e.style.getPropertyValue(p) || (p === 'opacity' ? '1' : p === 'visibility' ? 'inherit' : p === 'clip-path' || p === 'translate' || p === 'transform' || p === 'filter' ? 'none' : '')
      // A face sets visibility:visible itself, overriding a hidden parent. Hide the
      // entire closed leaf atomically, including those descendants.
      if (e.style.display === 'none') { kf.visibility = 'hidden'; kf.opacity = '0' }
      tracks[k].push(kf)
    })
  }
  const runs: Animation[] = [], shades: HTMLElement[] = []
  // A strip's tone (brightness) is played as two overlays' opacity, black under 1 and white over it: an animated filter
  // is drawn again on every frame.
  const tone = (f: Keyframe) => { const m = /brightness\(([\d.]+)\)/.exec(String(f.filter ?? '')); return m ? Number(m[1]) : 1 }
  els.forEach((e, k) => {
    const t = tracks[k]
    if (t.some(f => f.filter !== t[0].filter) && t.every(f => f.filter === 'none' || /^brightness\([\d.]+\)$/.test(String(f.filter)))) {
      for (const [colour, of] of [['#000', (x: number) => Math.max(0, 1 - x)], ['#fff', (x: number) => Math.max(0, x - 1)]] as const) {
        const o = document.createElement('div')
        o.style.cssText = `position:absolute;inset:0;background:${colour};opacity:0;pointer-events:none;will-change:opacity`
        e.append(o); shades.push(o)
        runs.push(o.animate(t.map(f => ({ offset: f.offset, opacity: String(of(tone(f))) })), { duration: a.dur, easing: 'linear', fill: 'both' }))
      }
      t.forEach(f => { f.filter = 'none' })
      e.style.filter = 'none'
    }
    const changing = BAKED.map(p => p === 'clip-path' ? 'clipPath' : p).filter(p => t.some(f => f[p] !== t[0][p]))
    if (!changing.length) return
    // Visibility interpolates as visible between keyframes. Switch faces together
    // at edge-on so the cover print never shows through its reverse.
    // What the compositor cannot play (the clip that goes on the last frame, the faces' switch) is a motion of its own. In
    // one motion with the glide it kept the whole of it on the page's busy thread: the title page came after its cover,
    // and a strip of it showed beyond the spine (Anders's recording, 25 Dec 2026).
    const glides = (p: string) => p === 'transform' || p === 'translate' || (p === 'opacity' && !changing.includes('visibility'))
    for (const props of [changing.filter(glides), changing.filter(p => !glides(p))]) {
      if (!props.length) continue
      const kfs = t.map((f, i) => { const o: Keyframe = { offset: f.offset }
        if (props.includes('visibility') && i + 1 < t.length && f.visibility !== t[i + 1].visibility) o.easing = 'steps(1, end)'
        for (const p of props) if (f[p] !== '') o[p] = f[p]; return o })
      runs.push(e.animate(kfs, { duration: a.dur, easing: 'linear', fill: 'both' }))
    }
    e.style.display = ''
  })
  // No layout while it plays: each strip keeps one width. The leaf sets a strip's width so neighbours overlap by about
  // 1.6 screen px (seamless edge-on); here every strip but the free edge's overlaps its neighbour by 11 px of its own
  // width (seamless down to 15 % of its flat width, i.e. within a few degrees of edge-on), and the free edge's strip
  // does not reach past the leaf.
  a.frame(0)
  for (const leaf of root.querySelectorAll<HTMLElement>('.nr-delight-fx .leaf')) {
    const strips = [...leaf.querySelectorAll<HTMLElement>(':scope > .strip')]
    const du = (parseFloat(strips[0]?.style.width ?? '') || 0) - 1.6
    if (du > 0) strips.forEach((st, i) => { st.style.width = `${du + (i === strips.length - 1 ? 1.6 : 11)}px` })
  }
  for (const o of shades) if (o.parentElement) o.parentElement.style.filter = 'none'
  // Made, and held on the first frame until it is played.
  runs.forEach(r => r.pause())
  let cancelled = false
  const stop = () => {
    cancelled = true
    runs.forEach(r => r.cancel())
    shades.forEach(o => o.remove())
  }
  return {
    stop,
    async start() {
      if (cancelled) return
      // Its layers show for the first time now. Their first paint is over before the clock starts: in Safari the cover's
      // first visible frame stood 80 degrees open (Anders's recording, 25 Dec 2026).
      // Chrome's compositor starts the clock on that first frame by itself.
      if (/AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium/.test(navigator.userAgent)) await new Promise<void>(ok => requestAnimationFrame(() => requestAnimationFrame(() => ok())))
      if (cancelled) return
      runs.forEach(r => r.play())
      await Promise.all(runs.map(r => r.finished.catch(() => undefined)))
      if (!cancelled) { a.frame(a.dur); stop() }
    },
  }
}

/** The second opening's board: it leaves at once (the flight's motion goes on in it) and has no long tail before the room comes. */
const secondSwing = bezier(.25, .15, .55, 1)
/**
 * The same board from a book that lies still (it landed before the reader was ready): it starts from rest, with no jump
 * out of the stillness (Anders, 31 Dec 2026), and ends as `secondSwing` does.
 */
const restSwing = bezier(.42, 0, .55, 1)
/** How far into `E.inOut`, the curve the frames are drawn with, the board stands at `u` of its time. */
export function throughSwing(u: number, fromRest = false): number {
  const want = (fromRest ? restSwing : secondSwing)(Math.max(0, Math.min(1, u)))
  let low = 0, high = 1
  for (let i = 0; i < 30; i++) { const mid = (low + high) / 2; if (E.inOut(mid) < want) low = mid; else high = mid }
  return u >= 1 ? 1 : u <= 0 ? 0 : (low + high) / 2
}

export async function readerOpening(o: ReaderOpeningOptions): Promise<ReaderOpening | null> {
  const files: string[] = []
  const free = () => { for (const url of files.splice(0)) URL.revokeObjectURL(url) }
  const book = await scene(o, files).catch((error: unknown) => { free(); throw error })
  if (!book) { free(); return null }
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
    open: async (from = 0, two) => {
      if (!two || manualClock() || o.reduced) return run('open', from ? { dur: book.open.dur - from, frame: (t) => book.open.frame(from + t) } : book.open)
      // The second opening (D12): the rest of S.open in `span` ms, made while the book flies, played once it has landed.
      const rest = book.open.dur - from
      stop?.(); stop = null
      const still = two.resting?.() ?? false
      const swing = baked(o.root, { dur: two.span, frame: (t) => book.open.frame(from + rest * throughSwing(t / two.span, still)) })
      // Resizing can replace the prepared board before the previous flight
      // lands. Its tracks must no longer move the shared pages underneath.
      stop = swing.stop
      await two.after
      return swing.start()
    },
    turn: (dir) => run(dir === 1 ? 'turn' : 'turn-back', book.turn(dir)),
    turned: () => { stop?.(); stop = null; const { dur, frame } = book.turn(1); frame(dur) },
    rest: () => { stop?.(); book.rest() },
    dispose: () => { stop?.(); book.dispose(); free() },
    manual: manualClock(),
  }
}
