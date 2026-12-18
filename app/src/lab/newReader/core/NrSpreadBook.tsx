/**
 * The open book of the spread (DESIGN-RULES.md 5.1, 5.2, 5.3; NEW-BEHAVIOUR.md N-02, N-03): the cloth board showing at
 * the edges, the block of pages, two leaves with the fold lit from the left, running heads and folios. On desktop
 * spread/Compare (not e-ink), once settled (`data-nr-settled="true"`), draws the photographed book plate on a canvas
 * under `.nr-page` (`../realism/bookPlate.ts`, STEPS.md steps 1–7, 9) with calibrated leather covers (`covers.ts`),
 * reading-progress stack cropping, room-tinted 3-layer outline shadow, and Dark boardless; handhelds, e-ink and the
 * pre-settle frame keep the CSS book (`../realism/styles.css`).
 *
 * Step 9 (chat dock): on desktop spread/Compare, `.nr-book-plate` is portaled into a sibling `.nr-book-plate-host`
 * inside `.lab[data-new-reader="1"]` so it never inherits `.lab-page-wrap`'s horizontal `scaleX`. During a 500 ms
 * chat open/close slide, five strips cut from the resting canvas move/stretch by GPU transforms only, followed by one
 * redraw in idle time swapped in the same task.
 *
 * It is drawn behind the page wrap's text: production's paginated passage (LabPassage) lays its two columns into the
 * two text blocks of these leaves (styles.css), so the text, its selection and its words are production's own. Only
 * the furniture is here. A leaf that carries a chapter head has no running head; chapter 1's left leaf is blank (no
 * running head, no folio).
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { PLATE_GEO, plateOverhangs, type LoadedPlate, type PlatePageBox } from '../realism/plateGeometry'
import {
  registerPlateDockController,
  stripMoves,
  unregisterPlateDockController,
  type DockTransform,
  type PlateDockController,
} from '../realism/plateDock'
import { NR_DOCK_EASE, NR_DOCK_MS } from './nrBookDock'
import type { NrThrough } from '../realism/showThrough'

export interface NrLeaf {
  /** Nothing on the leaf: chapter 1's left page before the opening. */
  blank?: boolean
  runningHead?: string | null
  folio?: string | null
}

const DESKTOP_PLATE_QUERY = '(hover: hover) and (pointer: fine)'
const PLATE_PAD = 60
/** How long the CSS book takes to give way to the drawn plate (realism/styles.css "painting" → "fading" → "ready"):
 *  the canvas fades in under it for 120 ms, then the CSS book fades out over 240 ms. */
const PLATE_FADE_MS = 380

/**
 * `data-nr-plate` on `.nr-book` and the plate host (16 Dec 2026, audit 2 F4: the CSS book was hidden the moment the
 * attribute was set, before WebKit had shown the canvas, so a flat board flashed and then popped to leather):
 *   absent      the CSS book; the canvas is not shown
 *   "painting"  the canvas is drawn, laid out but transparent, under the CSS book, which still shows in full
 *   "fading"    from the second frame after the draw (the canvas's pixels are on screen): the CSS book cross-fades out
 *   "ready"     the plate alone (the rules that hide the CSS book)
 */
type PlateState = 'painting' | 'fading' | 'ready'
const plateDrawn = (state: string | undefined): state is PlateState => state === 'painting' || state === 'fading' || state === 'ready'

/** The heavy half of the plate (canvas drawer, cover table) is its own chunk, fetched once after `data-nr-settled` (TESTS.md V3). */
type PlateRuntime = typeof import('../realism/plateRuntime')
let plateRuntimePromise: Promise<PlateRuntime> | null = null
const loadPlateRuntime = (): Promise<PlateRuntime> => (plateRuntimePromise ??= import('../realism/plateRuntime'))

function isDesktopPlateEligible(book: HTMLElement): { eligible: boolean; root: HTMLElement | null; dark: boolean } {
  const root = book.closest<HTMLElement>('.lab[data-new-reader="1"]')
  if (!root) return { eligible: false, root: null, dark: false }
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return { eligible: false, root, dark: false }
  if (!window.matchMedia(DESKTOP_PLATE_QUERY).matches) return { eligible: false, root, dark: false }
  if (root.dataset.eink === 'true' || document.documentElement.dataset.eink === 'true') return { eligible: false, root, dark: false }
  // Book mode's opening (delight/readerOpening.ts) is cut from the plate: it is drawn under that overlay.
  if (document.documentElement.hasAttribute('data-nr-book-opening') && !document.documentElement.hasAttribute('data-nr-delight-opening')) return { eligible: false, root, dark: false }
  const layout = root.dataset.nrLayout
  const inFrontSpread = !!book.closest('.nr-front.is-spread')
  if (layout !== 'spread' && layout !== 'compare' && !inFrontSpread) return { eligible: false, root, dark: false }
  const dark = root.dataset.theme === 'dark' || document.documentElement.dataset.theme === 'dark'
  return { eligible: root.dataset.nrSettled === 'true', root, dark }
}

/** The audio or Talk controls lie along the spread's foot: the board's foot is drawn deeper to carry them. */
const wantsDeepFoot = (root: HTMLElement): boolean => root.dataset.nrRibbon === 'spread' || root.dataset.nrRibbon === 'compare'

function readDrawParams(root: HTMLElement, dark: boolean, leatherCoverForBook: PlateRuntime['leatherCoverForBook']) {
  const style = getComputedStyle(root)
  const paper = style.getPropertyValue('--nr-paper').trim() || (dark ? '#1f1f1f' : '#ece7d8')
  const clothTop = style.getPropertyValue('--nr-cloth-top').trim() || '#3b3329'
  const clothBottom = style.getPropertyValue('--nr-cloth-bottom').trim() || '#2d271f'
  const leather = leatherCoverForBook(root.dataset.bookId, clothTop, clothBottom)
  const bg = style.backgroundColor
  const room = bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent'
    ? bg
    : style.getPropertyValue('--nr-room-spread').trim()
  // The theme's paper stock (realism/styles.css --nr-paper-grain, --nr-paper-lift): the tile's address is read from the
  // stylesheet, so the plate and the turning leaf lay the same file. None in Dark.
  const grainUrl = dark ? '' : style.getPropertyValue('--nr-paper-grain').match(/url\((['"]?)(.+?)\1\)/)?.[2] ?? ''
  const lift = style.getPropertyValue('--nr-paper-lift').trim() || paper
  return { paper, coverTop: leather.top, coverBottom: leather.bottom, room, grainUrl, lift }
}

/** How long after a spread comes to stand its show-through is drawn: past the page turn (620 ms), then in idle time. */
const THROUGH_AFTER_MS = 700

export function NrSpreadBook({ left, right, progress = 0, motion, through }: {
  left: NrLeaf
  right: NrLeaf
  /** The spread's pages as the paginator holds them, for the show-through (realism/showThrough.ts): the two-page spread
   *  only, absent in Compare. */
  through?: NrThrough | null
  /** How far into the book, 0…1 (bookStackProgress): the left stack is the pages read, the right the pages to come. */
  progress?: number
  /** How the pages change (S7b, rule 17.3): "fade" under reduced motion, "none" in e-ink; absent for the turn. */
  motion?: 'fade' | 'none'
}) {
  const bookRef = useRef<HTMLDivElement | null>(null)
  const hostRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [plateRoot, setPlateRoot] = useState<HTMLElement | null>(null)

  const lastDrawKeyRef = useRef<string>('')
  const loadedPlateRef = useRef<LoadedPlate | null>(null)
  const plateRuntimeRef = useRef<PlateRuntime | null>(null)
  const progressRef = useRef<number>(progress)
  progressRef.current = progress
  const turnGuardUntilRef = useRef<number>(0)
  const revealRef = useRef<{ frame: number | null; timer: number | null }>({ frame: null, timer: null })

  // Step 9 dock state kept in refs so page turns / progress updates never tear down an active dock.
  const targetDockRef = useRef<DockTransform>({ s: 1, dx: 0 })
  const drawnDockRef = useRef<DockTransform>({ s: 1, dx: 0 })
  const dockAnimatingRef = useRef<boolean>(false)
  const activeStripsRef = useRef<HTMLCanvasElement[]>([])

  const progressStep = Math.round(Math.max(0, Math.min(1, progress)) * 50)

  // Show-through (realism/showThrough.ts): each page's print of its leaf's other side, drawn once the spread has stood
  // for THROUGH_AFTER_MS, in idle time; cleared the moment the spread changes. On the title page's spread nothing is
  // drawn: the title page is remembered there, for the blank page that is its other side.
  const ghostLeftRef = useRef<HTMLCanvasElement | null>(null)
  const ghostRightRef = useRef<HTMLCanvasElement | null>(null)
  const throughRef = useRef<NrThrough | null>(null)
  throughRef.current = through ?? null
  useEffect(() => {
    const book = bookRef.current
    if (!book) return
    let idle: number | null = null
    let cancelled = false
    const canvases = { left: ghostLeftRef.current, right: ghostRightRef.current }
    const clear = () => { for (const c of Object.values(canvases)) plateRuntimeRef.current?.clearPrint(c) }
    clear()
    const draw = async () => {
      idle = null
      const check = isDesktopPlateEligible(book)
      const root = check.root
      if (cancelled || !check.eligible || !root || check.dark) return
      const front = book.closest<HTMLElement>('.nr-front.is-spread')
      if (!front && root.dataset.nrLayout !== 'spread') return
      const rt = plateRuntimeRef.current ?? await loadPlateRuntime()
      plateRuntimeRef.current = rt
      if (cancelled || book.dataset.nrPlate !== 'ready') return
      const bookId = root.dataset.bookId || ''
      const pages = { left: book.querySelector<HTMLElement>(':scope > .nr-page.is-left'), right: book.querySelector<HTMLElement>(':scope > .nr-page.is-right') }
      // The title page stands on this spread (the front matter's own book, or the landing over the reader's): nothing
      // shows through it (its other side is blank); it is remembered for the blank page behind it.
      // (Book mode's opening keeps the landing's mark while the flyleaf lies turned: data-nr-fly "first" is chapter 1.)
      if (front || root.dataset.nrFront === 'open' || (root.dataset.nrLanding && root.dataset.nrFly !== 'first')) {
        const title = (front ?? root).querySelector<HTMLElement>('[data-testid="nr-title-page"]')
        if (title && pages.right && title.getBoundingClientRect().width > 0 && (root.dataset.nrLanding === 'title' || front?.classList.contains('is-landing')) && (!root.dataset.nrFly || root.dataset.nrFly === 'flyleaf')) rt.rememberTitlePage(bookId, pages.right, title)
        return
      }
      const t = throughRef.current
      const wrap = book.closest<HTMLElement>('.lab-page-wrap')
      if (!t || !wrap || !pages.left || !pages.right || wrap.querySelector('.nr-leaf-layer > *')) return
      const ink = getComputedStyle(root).getPropertyValue('--nr-ink').trim() || '#14110d'
      const reverse = rt.reversePages(t)
      // The text block of each page, in its page (the docked chat scales the wrap: offsets are taken unscaled).
      const scale = pages.left.getBoundingClientRect().width / (pages.left.offsetWidth || 1) || 1
      const columns = [...wrap.querySelectorAll<HTMLElement>('.lab-passage [data-testid="nr-text"]')].filter(c => c.getBoundingClientRect().width > 0)
      const blockOf = (side: 'left' | 'right') => {
        const page = pages[side]!.getBoundingClientRect()
        const column = columns.find(c => { const b = c.getBoundingClientRect(), mid = b.left + b.width / 2; return mid >= page.left && mid <= page.right })
        if (!column) return null
        const b = column.getBoundingClientRect()
        return { column, box: { x: (b.left - page.left) / scale, y: (b.top - page.top) / scale, w: b.width / scale, h: b.height / scale } }
      }
      const blocks = { left: blockOf('left'), right: blockOf('right') }
      const any = blocks.left ?? blocks.right
      if (!any) return
      const style = getComputedStyle(any.column)
      const fontSize = parseFloat(style.fontSize) || 20
      const paragraph = [...any.column.querySelectorAll<HTMLElement>('p, [data-paragraph-index]')].slice(0, 8).map(el => parseFloat(getComputedStyle(el).textIndent) || 0).find(v => v > 0)
      const type = { font: `${style.fontStyle} ${style.fontWeight} ${fontSize}px ${style.fontFamily}`, lineHeight: parseFloat(style.lineHeight) || fontSize * 1.45, indent: paragraph ?? fontSize * 1.5, ink }
      for (const side of ['left', 'right'] as const) {
        const canvas = canvases[side], page = pages[side]!, at = reverse[side]
        if (!canvas || at == null) continue
        const size = { w: page.offsetWidth, h: page.offsetHeight }
        if (at === 'title') { rt.drawTitlePrint(canvas, size, bookId, ink); continue }
        // The reverse page stands on the other hand: its text block is the facing page's, or this page's own mirrored.
        const other = blocks[side === 'left' ? 'right' : 'left']?.box
        const own = blocks[side]?.box
        const box = other ?? (own ? { ...own, x: size.w - own.x - own.w } : null)
        if (!box) continue
        rt.drawTextPrint(canvas, size, box, rt.pageWords(t.pages[at], t.paragraphs), type, at === 0 ? box.h * 0.34 : 0)
      }
    }
    let timer: number | null = null
    const arm = () => {
      if (timer !== null) window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        timer = null
        if (cancelled || idle !== null) return
        idle = typeof window.requestIdleCallback === 'function' ? window.requestIdleCallback(() => { void draw() }, { timeout: 600 }) : window.setTimeout(() => { void draw() }, 60)
      }, THROUGH_AFTER_MS)
    }
    arm()
    // The plate takes over from the CSS book after the first draw: the print waits for it.
    const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(() => { if (book.dataset.nrPlate === 'ready' && idle === null && !canvases.left?.dataset.print && !canvases.right?.dataset.print) void draw() }) : null
    mo?.observe(book, { attributes: true, attributeFilter: ['data-nr-plate'] })
    const root = book.closest<HTMLElement>('.lab[data-new-reader="1"]')
    const themed = typeof MutationObserver !== 'undefined' ? new MutationObserver(() => { clear(); arm() }) : null
    if (root) themed?.observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-eink', 'data-nr-layout', 'data-nr-landing', 'data-nr-front', 'data-nr-fly'] })
    return () => {
      cancelled = true
      if (timer !== null) window.clearTimeout(timer)
      if (idle !== null) { if (typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idle); else window.clearTimeout(idle) }
      mo?.disconnect()
      themed?.disconnect()
      clear()
    }
  }, [through?.pages, through?.index, through?.paragraphs, through?.right, through?.first, left.blank, right.blank])

  // Portal the plate canvas out of `.lab-page-wrap` into `.lab[data-new-reader="1"]` (sibling layer, z-index 1)
  // so the photographed book never inherits the chat dock's horizontal scaleX. Title-page spreads (.nr-front.is-spread)
  // keep the canvas inside .nr-book.
  useLayoutEffect(() => {
    const book = bookRef.current
    if (!book || book.closest('.nr-front.is-spread')) return
    const root = book.closest<HTMLElement>('.lab[data-new-reader="1"]')
    if (root) setPlateRoot(root)
  }, [])

  // Publish exact left/right leather board overhangs synchronously before first paint (zero post-settle CLS) so
  // `.lab-page-prev` and `.lab-page-next` sit flush with the book's outer leather edge at every reading progress.
  useLayoutEffect(() => {
    const book = bookRef.current
    if (!book) return
    const root = book.closest<HTMLElement>('.lab[data-new-reader="1"]')
    if (!root) return
    const bw = book.clientWidth
    const bh = book.clientHeight
    if (bw <= 0 || bh <= 0) return
    const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1
    const overhangs = plateOverhangs({ geo: PLATE_GEO }, { x: PLATE_PAD, y: PLATE_PAD, w: bw, h: bh }, { progress: progressRef.current, dpr })
    const leftPx = `${Math.round(overhangs.left)}px`
    const rightPx = `${Math.round(overhangs.right)}px`
    if (root.style.getPropertyValue('--nr-plate-left-overhang') !== leftPx) {
      root.style.setProperty('--nr-plate-left-overhang', leftPx)
    }
    if (root.style.getPropertyValue('--nr-plate-right-overhang') !== rightPx) {
      root.style.setProperty('--nr-plate-right-overhang', rightPx)
    }
  }, [progressStep])

  // Compute the untransformed page box in canvas CSS coordinates for a given dock transform (s, dx).
  const pageBoxAt = (s: number, dx: number): PlatePageBox | null => {
    const book = bookRef.current
    if (!book) return null
    if (plateRoot) {
      const wrap = book.closest<HTMLElement>('.lab-page-wrap[data-nr-surface]')
      const bw = wrap ? wrap.offsetWidth : book.clientWidth
      const bh = wrap ? wrap.offsetHeight : book.clientHeight
      if (bw <= 0 || bh <= 0) return null
      const x = (wrap ? wrap.offsetLeft : 0) + dx
      const y = wrap ? wrap.offsetTop : 0
      return { x, y, w: bw * s, h: bh }
    }
    const bw = book.clientWidth
    const bh = book.clientHeight
    if (bw <= 0 || bh <= 0) return null
    return { x: PLATE_PAD + dx, y: PLATE_PAD, w: bw * s, h: bh }
  }

  const setPlateState = (state: PlateState | null) => {
    for (const el of [bookRef.current, hostRef.current]) {
      if (!el) continue
      if (state) el.dataset.nrPlate = state
      else delete el.dataset.nrPlate
    }
  }

  const cancelReveal = () => {
    const r = revealRef.current
    if (r.frame !== null) window.cancelAnimationFrame(r.frame)
    if (r.timer !== null) window.clearTimeout(r.timer)
    r.frame = null
    r.timer = null
  }

  // The first draw is on screen two frames after it was made: then the CSS book cross-fades out over the plate.
  const revealPlate = () => {
    cancelReveal()
    const r = revealRef.current
    r.frame = window.requestAnimationFrame(() => {
      r.frame = window.requestAnimationFrame(() => {
        r.frame = null
        if (bookRef.current?.dataset.nrPlate !== 'painting') return
        setPlateState('fading')
        r.timer = window.setTimeout(() => {
          r.timer = null
          if (bookRef.current?.dataset.nrPlate === 'fading') setPlateState('ready')
        }, PLATE_FADE_MS)
      })
    })
  }

  // Synchronous draw helper using an already-loaded plate (used by both paintNow and the Step 9 idle swap).
  const drawAtSync = (plate: LoadedPlate, dock: DockTransform, force = false): boolean => {
    const book = bookRef.current
    const canvas = canvasRef.current
    if (!book || !canvas) return false
    const rt = plateRuntimeRef.current
    if (!rt) return false
    const check = isDesktopPlateEligible(book)
    if (!check.eligible || !check.root) return false
    const box = pageBoxAt(dock.s, dock.dx)
    if (!box) return false
    const { paper, coverTop, coverBottom, room, grainUrl, lift } = readDrawParams(check.root, check.dark, rt.leatherCoverForBook)
    const tile = grainUrl ? rt.paperTile(grainUrl) : null
    const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1
    const step = Math.round(Math.max(0, Math.min(1, progressRef.current)) * 50)
    const sKey = dock.s.toFixed(4)
    const dxKey = dock.dx.toFixed(1)
    // The board's deeper foot, while the audio or Talk controls lie on it (audio/styles.css --nr-board-ribbon).
    const foot = plate.foot && !check.dark && wantsDeepFoot(check.root) ? parseFloat(getComputedStyle(check.root).getPropertyValue('--nr-board-ribbon')) || 0 : 0
    if (foot > 0) check.root.dataset.nrPlateFoot = '1'
    else delete check.root.dataset.nrPlateFoot
    const key = `${box.x.toFixed(1)},${box.y.toFixed(1)},${box.w.toFixed(1)}x${box.h.toFixed(1)}@${dpr}|${paper}|${coverTop}|${coverBottom}|${room}|${check.dark ? 0 : 1}|${step}|${sKey},${dxKey}${foot > 0 ? `|foot${foot}` : ''}${tile ? `|${grainUrl}|${lift}` : ''}`
    const drawn = plateDrawn(book.dataset.nrPlate)
    if (!force && drawn && lastDrawKeyRef.current === key) return false
    // The canvas is laid out (transparent, under the CSS book) before it is drawn: its size is the window's.
    if (!drawn) setPlateState('painting')
    const W = Math.round(canvas.clientWidth * dpr)
    const H = Math.round(canvas.clientHeight * dpr)
    const current = drawn && lastDrawKeyRef.current ? lastDrawKeyRef.current : null
    // Nothing visible changed: the canvas already shows this picture. Back to the picture before (chat closed, Compare
    // left, theme back): a copy, not a draw.
    const same = current === key && canvas.width === W && canvas.height === H
    // Marks for the checks and for profiling (check-new-reader-desktop-book.mjs): which way each picture was made.
    const mark = (name: string) => { try { performance.mark(name) } catch { /* no performance API */ } }
    if (same) mark('nr-plate-same')
    else if (rt.restorePlatePicture(canvas, key, W, H, current)) mark('nr-plate-copy')
    else {
      if (current) rt.keepPlatePicture(canvas, current)
      mark('nr-plate-draw')
      rt.drawBookPlate(canvas, plate, {
        pageBox: box,
        paper,
        coverTop,
        coverBottom,
        progress: progressRef.current,
        drawBoard: !check.dark,
        shadowReach: rt.computeShadowReach(plate.geo, box.h),
        room,
        foot,
        grain: tile ? { tile, lift } : null,
        dpr,
      })
      mark('nr-plate-drawn')
    }
    lastDrawKeyRef.current = key
    drawnDockRef.current = { ...dock }
    if (!drawn) revealPlate()
    return true
  }

  // Register the Step 9 five-strip dock controller on the reader root (stable across page turns).
  useEffect(() => {
    if (!plateRoot) return
    let disposed = false
    let idleHandle: number | null = null
    let endTimer: number | null = null
    let cleanupEndListener: (() => void) | null = null

    const cancelPendingDock = () => {
      if (idleHandle !== null) {
        if (typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idleHandle)
        else window.clearTimeout(idleHandle)
        idleHandle = null
      }
      if (endTimer !== null) {
        window.clearTimeout(endTimer)
        endTimer = null
      }
      cleanupEndListener?.()
      cleanupEndListener = null
      for (const s of activeStripsRef.current) s.remove()
      activeStripsRef.current = []
    }

    const controller: PlateDockController = {
      redrawImmediate(to: DockTransform) {
        cancelPendingDock()
        targetDockRef.current = { ...to }
        dockAnimatingRef.current = false
        const canvas = canvasRef.current
        if (canvas) canvas.style.visibility = ''
        if (loadedPlateRef.current) drawAtSync(loadedPlateRef.current, to, true)
      },
      animateDock(to: DockTransform, reduced: boolean) {
        cancelPendingDock()
        const from = { ...drawnDockRef.current }
        targetDockRef.current = { ...to }
        const canvas = canvasRef.current
        const host = hostRef.current
        const book = bookRef.current
        const plate = loadedPlateRef.current
        if (
          reduced ||
          !canvas ||
          !host ||
          !book ||
          !plate ||
          !plateDrawn(book.dataset.nrPlate) ||
          canvas.width <= 0 ||
          canvas.clientWidth <= 0
        ) {
          dockAnimatingRef.current = false
          if (canvas) canvas.style.visibility = ''
          if (plate) drawAtSync(plate, to, true)
          return
        }
        const fromBox = pageBoxAt(from.s, from.dx)
        const toBox = pageBoxAt(to.s, to.dx)
        if (!fromBox || !toBox) {
          dockAnimatingRef.current = false
          canvas.style.visibility = ''
          drawAtSync(plate, to, true)
          return
        }
        const ratio = canvas.width / canvas.clientWidth
        const moves = stripMoves(plate, fromBox, toBox, canvas.clientWidth, { progress: progressRef.current, dpr: ratio })
        const strips: HTMLCanvasElement[] = []
        const [, gy0, , gy1] = plate.geo.pages
        const k = fromBox.h / (gy1 - gy0)
        const y0 = Math.ceil((fromBox.y - gy0 * k) * ratio) + 1
        const y1 = Math.floor((fromBox.y + fromBox.h + (plate.geo.size[1] - gy1) * k) * ratio) - 1
        const ov = Math.round(2 * ratio)

        moves.forEach(([x0, x1], i) => {
          const strip = document.createElement('canvas')
          strip.className = 'nr-plate-strip'
          strip.width = Math.max(1, Math.round((x1 - x0) * ratio))
          strip.height = canvas.height
          const sx = strip.getContext('2d')
          if (sx) {
            sx.imageSmoothingEnabled = true
            sx.imageSmoothingQuality = 'high'
            sx.drawImage(canvas, Math.round(x0 * ratio), 0, strip.width, canvas.height, 0, 0, strip.width, canvas.height)
            if (i % 2 === 1) {
              // Keep the 2 px overlap only where the book is opaque: in the shadow above/below it, overlapping
              // strips would paint the see-through shadow twice and draw a dark tick (dock.js).
              for (const ox of [0, strip.width - ov]) {
                if (y0 > 0) sx.clearRect(ox, 0, ov, y0)
                if (canvas.height > y1) sx.clearRect(ox, y1, ov, canvas.height - y1)
              }
            }
          }
          strip.style.left = `${x0}px`
          strip.style.width = `${x1 - x0}px`
          strip.style.transformOrigin = '0 0'
          strip.style.zIndex = i % 2 === 1 ? '0' : '1'
          host.append(strip)
          strips.push(strip)
        })
        activeStripsRef.current = strips
        canvas.style.visibility = 'hidden'
        dockAnimatingRef.current = true

        // Commit start geometry before enabling CSS transitions so all 5 strips run on the compositor.
        void strips[0].getBoundingClientRect()
        const transition = `transform ${NR_DOCK_MS}ms ${NR_DOCK_EASE}`
        moves.forEach(([x0, x1, y0Dst, y1Dst], i) => {
          const span = x1 - x0
          const scaleX = span > 0 ? (y1Dst - y0Dst) / span : 1
          strips[i].style.transition = transition
          strips[i].style.transform = `translateX(${y0Dst - x0}px) scaleX(${scaleX})`
        })

        let finished = false
        const settle = () => {
          if (finished || disposed) return
          finished = true
          cleanupEndListener?.()
          cleanupEndListener = null
          if (endTimer !== null) { window.clearTimeout(endTimer); endTimer = null }
          const runSwap = () => {
            idleHandle = null
            if (disposed) return
            if (targetDockRef.current.s !== to.s || targetDockRef.current.dx !== to.dx) return
            const p = loadedPlateRef.current
            if (p) drawAtSync(p, to, true)
            if (canvasRef.current) canvasRef.current.style.visibility = ''
            for (const s of activeStripsRef.current) s.remove()
            activeStripsRef.current = []
            dockAnimatingRef.current = false
          }
          if (typeof window.requestIdleCallback === 'function') {
            idleHandle = window.requestIdleCallback(runSwap, { timeout: 300 })
          } else {
            idleHandle = window.setTimeout(runSwap, 120)
          }
        }

        const wrap = book.closest<HTMLElement>('.lab-page-wrap[data-nr-surface]')
        if (wrap) {
          const onEnd = (e: TransitionEvent) => {
            if (e.target !== wrap) return
            if (e.propertyName !== 'translate' && e.propertyName !== 'scale' && e.propertyName !== 'transform') return
            settle()
          }
          wrap.addEventListener('transitionend', onEnd)
          cleanupEndListener = () => wrap.removeEventListener('transitionend', onEnd)
        }
        endTimer = window.setTimeout(settle, NR_DOCK_MS + 80)
      },
    }

    registerPlateDockController(plateRoot, controller)
    return () => {
      disposed = true
      cancelPendingDock()
      unregisterPlateDockController(plateRoot, controller)
    }
  }, [plateRoot])

  useEffect(() => {
    const book = bookRef.current
    const canvas = canvasRef.current
    if (!book || !canvas) return
    let cancelled = false
    let rafId: number | null = null
    let postOpeningTimer: number | null = null
    let progressTimer: number | null = null
    let sawOpening = document.documentElement.hasAttribute('data-nr-book-opening')

    const clearPlate = () => {
      cancelReveal()
      // Kept, so coming back (margin reader → spread, out of e-ink) is a copy, not a draw.
      if (plateDrawn(book.dataset.nrPlate) && lastDrawKeyRef.current) plateRuntimeRef.current?.keepPlatePicture(canvas, lastDrawKeyRef.current)
      setPlateState(null)
      lastDrawKeyRef.current = ''
      const ctx = canvas.getContext?.('2d')
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height)
    }

    const paintNow = async () => {
      if (dockAnimatingRef.current) return
      const { eligible, root, dark } = isDesktopPlateEligible(book)
      if (!eligible || !root) { clearPlate(); return }
      const w = book.clientWidth
      const h = book.clientHeight
      if (w <= 0 || h <= 0) return
      const drawBoard = !dark
      try {
        const rt = await loadPlateRuntime()
        plateRuntimeRef.current = rt
        const grainUrl = readDrawParams(root, dark, rt.leatherCoverForBook).grainUrl
        const [plate] = await Promise.all([rt.loadBookPlate(drawBoard, wantsDeepFoot(root)), grainUrl ? rt.loadPaperTile(grainUrl) : null])
        if (cancelled || dockAnimatingRef.current) return
        loadedPlateRef.current = plate
        const check = isDesktopPlateEligible(book)
        if (!check.eligible || !check.root) { clearPlate(); return }
        drawAtSync(plate, targetDockRef.current)
      } catch {
        if (!cancelled) clearPlate()
      }
    }

    const isTurning = () => {
      if (typeof performance !== 'undefined' && performance.now() < turnGuardUntilRef.current) return true
      return !!book.closest('.lab-page-wrap')?.querySelector('.nr-leaf-layer .nr-leaf')
    }

    const deferAfterTurn = (delayMs: number) => {
      if (progressTimer !== null) window.clearTimeout(progressTimer)
      progressTimer = window.setTimeout(() => {
        progressTimer = null
        if (!cancelled) schedule()
      }, Math.max(50, Math.round(delayMs)))
    }

    const schedule = () => {
      if (dockAnimatingRef.current) return
      // Book mode's opening (delight) is cut from the plate: it draws under that overlay.
      const openingNow = document.documentElement.hasAttribute('data-nr-book-opening') && !document.documentElement.hasAttribute('data-nr-delight-opening')
      if (openingNow) {
        sawOpening = true
        if (postOpeningTimer !== null) { window.clearTimeout(postOpeningTimer); postOpeningTimer = null }
        clearPlate()
        return
      }
      if (sawOpening) {
        sawOpening = false
        if (postOpeningTimer !== null) window.clearTimeout(postOpeningTimer)
        postOpeningTimer = window.setTimeout(() => {
          postOpeningTimer = null
          if (!cancelled) schedule()
        }, 180)
        return
      }
      if (postOpeningTimer !== null) return
      // Never redraw the full-viewport plate while a 600 ms page turn is in flight.
      if (plateDrawn(book.dataset.nrPlate) && isTurning()) {
        const remaining = typeof performance !== 'undefined' ? turnGuardUntilRef.current - performance.now() : 650
        deferAfterTurn(remaining > 0 ? remaining : 200)
        return
      }
      if (rafId !== null) return
      rafId = window.requestAnimationFrame(() => {
        rafId = null
        if (dockAnimatingRef.current) return
        if (plateDrawn(book.dataset.nrPlate) && isTurning()) {
          deferAfterTurn(200)
          return
        }
        void paintNow()
      })
    }

    if (plateDrawn(book.dataset.nrPlate)) {
      if (typeof performance !== 'undefined') turnGuardUntilRef.current = Math.max(turnGuardUntilRef.current, performance.now() + 650)
      deferAfterTurn(650)
    } else {
      schedule()
    }

    const root = book.closest<HTMLElement>('.lab[data-new-reader="1"]')
    const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(schedule) : null
    if (mo) {
      if (root) mo.observe(root, { attributes: true, attributeFilter: ['data-nr-settled', 'data-theme', 'data-eink', 'data-nr-layout', 'data-nr-ribbon', 'data-book-id', 'style'] })
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-eink', 'data-nr-book-opening', 'style'] })
    }
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null
    if (ro) ro.observe(book)
    // The paper stock's rules arrive after the first page (editions/later.ts): the plate is drawn again with the tile.
    window.addEventListener('tinct:nr-paper-stock', schedule)

    return () => {
      cancelled = true
      cancelReveal()
      if (rafId !== null) window.cancelAnimationFrame(rafId)
      if (postOpeningTimer !== null) window.clearTimeout(postOpeningTimer)
      if (progressTimer !== null) window.clearTimeout(progressTimer)
      mo?.disconnect()
      ro?.disconnect()
      window.removeEventListener('tinct:nr-paper-stock', schedule)
    }
  }, [progressStep, plateRoot])

  const plateCanvas = (
    <canvas ref={canvasRef} className="nr-book-plate" data-testid="nr-book-plate" aria-hidden="true" />
  )

  return <div ref={bookRef} className="nr-book" data-testid="nr-book" data-motion={motion} aria-hidden="true"
    style={{ '--nr-book-progress': String(progress) } as CSSProperties}>
    {plateRoot
      ? createPortal(
        <div ref={hostRef} className="nr-book-plate-host" aria-hidden="true">{plateCanvas}</div>,
        plateRoot,
      )
      : plateCanvas}
    <div className="nr-cloth" />
    <div className="nr-block" />
    <div className={`nr-page is-left${left.blank ? ' is-blank' : ''}`} data-testid="nr-page-left">
      <div className="nr-page-shade" />
      <canvas ref={ghostLeftRef} className="nr-ghost" aria-hidden="true" />
      {!left.blank && left.runningHead && <div className="nr-running-head" data-testid="nr-running-head-left">{left.runningHead}</div>}
      {!left.blank && left.folio && <div className="nr-folio" data-testid="nr-folio-left">{left.folio}</div>}
    </div>
    <div className={`nr-page is-right${right.blank ? ' is-blank' : ''}`} data-testid="nr-page-right">
      <div className="nr-page-shade" />
      <canvas ref={ghostRightRef} className="nr-ghost" aria-hidden="true" />
      {!right.blank && right.runningHead && <div className="nr-running-head" data-testid="nr-running-head-right">{right.runningHead}</div>}
      {!right.blank && right.folio && <div className="nr-folio" data-testid="nr-folio-right">{right.folio}</div>}
    </div>
  </div>
}
