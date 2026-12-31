import type { PdfOriginalDocument, PdfOriginalPage } from './PdfOriginalSurface'

/**
 * Small pictures of a PDF's pages (Anders, 28 Dec 2026, on his iPad: "I can't quickly flip through it"). A scan's page
 * takes a good part of a second to open and draw, and a page flipped past was dropped before it was ever seen. The pages
 * ahead of the reader are drawn small beforehand, one at a time; a page shows that picture until its own is ready, and
 * while the reader flips only the small ones are drawn. What the file's pages were opened to is let go again behind them.
 */
const WIDTH = 360, KEPT = 24, NEAR = 5
/** Pages drawn small ahead of the reader: many while they rest, as a scan can take longer to open than a flip gives it. */
const AHEAD = 5, RESTING = 12
/** Pages turned closer together than this are flipping; it has ended when none has turned for REST. */
const FLIP = 900, REST = 220, IDLE = 500

export class PdfQuickPages {
  private pictures = new Map<number, HTMLCanvasElement>()
  private failed = new Set<number>()
  private opened = new Set<number>()
  private queue: number[] = []
  private busy = false
  private live = true
  private at = 0
  private way = 1
  private turned = -Infinity
  private moving = false
  private timer = 0
  private waiting: Array<() => void> = []
  private shows = new Map<number, Set<(picture: HTMLCanvasElement) => void>>()
  constructor(private readonly pdf: PdfOriginalDocument) {}

  /** The reader is on page `n` now. */
  turn(n: number) {
    if (n === this.at || !this.live) return
    const now = performance.now(), first = !this.at
    if (!first) this.way = n > this.at ? 1 : -1
    this.moving = !first && now - this.turned < FLIP
    this.turned = now
    this.at = n
    clearTimeout(this.timer)
    if (this.moving) this.prepare()
    else this.queue = []
    this.timer = window.setTimeout(() => {
      this.moving = false
      this.waiting.splice(0).forEach(go => go())
      this.release()
      // The pages on screen are drawn first; then the ones ahead, small.
      this.timer = window.setTimeout(() => this.prepare(), IDLE - REST)
    }, REST)
  }
  /** Once the reader rests on a page; at once when they are not flipping. */
  settled(): Promise<void> { return this.moving ? new Promise(go => { this.waiting.push(go) }) : Promise.resolve() }
  /** Whether pages are being turned or drawn small: other reading of the file waits, as pdf.js does one thing at a time. */
  get working() { return this.live && (this.moving || this.busy || this.queue.length > 0 || performance.now() - this.turned < IDLE) }
  /** Calls `show` with the page's small picture, now or when it is there. */
  watch(n: number, show: (picture: HTMLCanvasElement) => void): () => void {
    const known = this.pictures.get(n)
    if (known) { show(known); return () => {} }
    const set = this.shows.get(n) ?? new Set()
    set.add(show); this.shows.set(n, set)
    return () => { set.delete(show) }
  }
  /** Notes that a page has been opened for drawing, and keeps a small copy of what was drawn. */
  drawn(n: number, page: HTMLCanvasElement) {
    this.opened.add(n)
    if (this.live && !this.pictures.has(n) && page.width) this.keep(n, page)
  }
  destroy() {
    this.live = false
    clearTimeout(this.timer)
    this.waiting.splice(0).forEach(go => go())
    this.queue = []; this.shows.clear()
    for (const picture of this.pictures.values()) picture.width = picture.height = 0
    this.pictures.clear()
  }

  private prepare() {
    // In a flip the page now on screen is soon gone: the next ones come first, so that they are there when turned to.
    const next = Array.from({ length: this.moving ? AHEAD : RESTING }, (_, i) => this.at + (i + 1) * this.way)
    const wanted = this.moving ? [...next, this.at] : [this.at, ...next, this.at - this.way]
    this.queue = wanted.filter(n => n >= 1 && n <= this.pdf.numPages && !this.pictures.has(n) && !this.failed.has(n))
    void this.run()
  }
  private async run() {
    if (this.busy) return
    this.busy = true
    for (let n = this.queue.shift(); n && this.live; n = this.queue.shift()) {
      if (this.pictures.has(n)) continue
      const picture = document.createElement('canvas')
      try {
        const page = await this.pdf.getPage(n), base = page.getViewport({ scale: 1 }), viewport = page.getViewport({ scale: WIDTH / base.width })
        picture.width = Math.ceil(viewport.width); picture.height = Math.ceil(viewport.height)
        const context = picture.getContext('2d', { alpha: false })
        // No room for another picture: the rest are left, so that what waits for them goes on.
        if (!context) { this.queue = []; break }
        this.opened.add(n)
        await page.render({ canvasContext: context, viewport }).promise
        if (this.live) this.put(n, picture)
        if (Math.abs(n - this.at) > NEAR) { this.opened.delete(n); page.cleanup?.() }
      } catch { this.failed.add(n) }
      if (!this.pictures.has(n)) picture.width = picture.height = 0
    }
    this.busy = false
    if (this.live && !this.moving) this.release()
  }
  private keep(n: number, page: HTMLCanvasElement) {
    const picture = document.createElement('canvas')
    picture.width = Math.min(WIDTH, page.width); picture.height = Math.max(1, Math.round(picture.width * page.height / page.width))
    const context = picture.getContext('2d', { alpha: false })
    if (!context?.drawImage) return
    context.drawImage(page, 0, 0, picture.width, picture.height)
    this.put(n, picture)
  }
  private put(n: number, picture: HTMLCanvasElement) {
    const old = this.pictures.get(n)
    if (old && old !== picture) old.width = old.height = 0
    this.pictures.set(n, picture)
    if (this.pictures.size > KEPT) {
      const far = [...this.pictures.keys()].reduce((a, b) => Math.abs(b - this.at) > Math.abs(a - this.at) ? b : a)
      const gone = this.pictures.get(far)!
      this.pictures.delete(far)
      gone.width = gone.height = 0
    }
    const shows = this.shows.get(n)
    this.shows.delete(n)
    if (this.pictures.has(n)) shows?.forEach(show => show(picture))
  }
  /** Pages well behind or ahead give back what they were opened to: a scan's pictures at full size. */
  private release() {
    for (const n of this.opened) if (Math.abs(n - this.at) > NEAR) {
      this.opened.delete(n)
      void this.pdf.getPage(n).then((page: PdfOriginalPage) => page.cleanup?.()).catch(() => {})
    }
  }
}
