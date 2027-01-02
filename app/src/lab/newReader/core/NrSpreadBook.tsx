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
import { NrFrontispiece } from '../opening/NrFrontispiece'
import type { NrThrough } from '../realism/showThrough'
import { LEATHER_QUERY } from '../realism/leatherQuery'
import { book3dCaughtUp, book3dUp } from '../../book3dSeam'

export interface NrLeaf {
  /** Nothing on the leaf: chapter 1's left page before the opening. */
  blank?: boolean
  runningHead?: string | null
  folio?: string | null
}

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

/**
 * The entry hold (owner feedback 18 Dec 2026: "a returning book flickers quite a bit": empty paper, the bar alone, a
 * blank book with a first guess at its page numbers, the text, the finer shadows, and the drawn plate cross-fading
 * over the flat book, one after the other). A book the reader comes back to, with no opening motion to cover its
 * load, is shown once and whole: the reader's root says `data-nr-enter="hold"` from the book's first layout until the
 * plate is drawn (core/styles.css lays the room's colour over the reader meanwhile), and the plate goes straight to
 * "ready" under the hold, with no cross-fade. The plate is still asked for only once the reader has settled (TESTS.md
 * V2, V3: nothing of it before the first page), so the hold ends a draw after that: at once for a reader whose browser
 * has the plate's files, as a returning reader's has. It never lasts longer than ENTER_CAP_MS from that settle, nor
 * than ENTER_MAX_MS from the book's first layout, after which the book shows as it stands and the plate cross-fades
 * in as before. Once per page load, and only
 * for a reader who came from another page of Tinct (the library's Continue, a book's card): a reload or a link from
 * elsewhere loads as before. Never under a book opening (its own overlay covers the load), on the title page, in
 * e-ink or on a touch device.
 */
const ENTER_CAP_MS = 2400
/** The longest the hold lasts in all, from the book's first layout: a chapter that will not load shows its wait. */
const ENTER_MAX_MS = 6000
const ENTER_FADE_MS = 140
let enterTried = false
let enterHold: { root: HTMLElement; timer: number; settled: number | null } | null = null
function enterRelease() {
  const hold = enterHold
  if (!hold) return
  enterHold = null
  window.clearTimeout(hold.timer)
  if (hold.settled !== null) window.clearTimeout(hold.settled)
  // The cover fades off the finished book (core/styles.css), then goes.
  hold.root.dataset.nrEnter = 'in'
  window.setTimeout(() => { if (hold.root.dataset.nrEnter === 'in') delete hold.root.dataset.nrEnter }, ENTER_FADE_MS + 40)
  try { performance.mark('nr-enter-shown') } catch { /* no performance API */ }
}

function isDesktopPlateEligible(book: HTMLElement): { eligible: boolean; root: HTMLElement | null; dark: boolean } {
  const root = book.closest<HTMLElement>('.lab[data-new-reader="1"]')
  if (!root) return { eligible: false, root: null, dark: false }
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return { eligible: false, root, dark: false }
  if (!window.matchMedia(LEATHER_QUERY).matches) return { eligible: false, root, dark: false }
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
  return { paper, coverTop: leather.top, coverBottom: leather.bottom, room }
}

export function NrSpreadBook({ left, right, progress = 0, motion, through, frontispiece }: {
  frontispiece?: string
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

  // The entry hold: before the book's first paint (see ENTER_CAP_MS).
  useLayoutEffect(() => {
    const book = bookRef.current
    if (enterTried || !book) return
    enterTried = true
    const root = book.closest<HTMLElement>('.lab[data-new-reader="1"]')
    const html = document.documentElement
    if (!root || book.closest('.nr-front') || typeof window.matchMedia !== 'function' || !window.matchMedia(LEATHER_QUERY).matches) return
    if (root.dataset.eink === 'true' || html.dataset.eink === 'true' || root.dataset.nrSettled === 'true') return
    if (html.hasAttribute('data-nr-book-opening') || html.hasAttribute('data-nr-arrive') || root.hasAttribute('data-nr-arrive') || (window as unknown as { __tinctOpening?: unknown }).__tinctOpening) return
    // Only a reader who came here from another page of Tinct (the library, another book): a reload or a link from
    // elsewhere loads as it always did.
    let from: URL | null = null
    try { from = document.referrer ? new URL(document.referrer) : null } catch { from = null }
    if (!from || from.origin !== location.origin || from.pathname === location.pathname) return
    const layout = root.dataset.nrLayout
    if (layout !== 'spread' && layout !== 'compare') return
    root.dataset.nrEnter = 'hold'
    enterHold = { root, timer: window.setTimeout(enterRelease, ENTER_MAX_MS), settled: null }
  }, [])

  // Show-through (realism/showThrough.ts, part of the plate's runtime): each page's print of its leaf's other side. The
  // runtime makes and draws it once the plate stands (below); here it is only told that the spread has changed.
  const throughRef = useRef<NrThrough | null>(null)
  throughRef.current = through ?? null
  const printsRef = useRef<{ spread: () => void; off: () => void } | null>(null)
  // A prefetch finishing in the background must not replace the visible impression.
  // Read its latest text via throughRef when the reader actually turns.
  useLayoutEffect(() => { printsRef.current?.spread() }, [through?.pages, through?.index, through?.right, through?.first, through?.paragraphs, through?.bibleTitle, left.blank])
  useEffect(() => () => { printsRef.current?.off(); printsRef.current = null }, [])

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
        if (!enterHold && document.documentElement.dataset.nrSwitchBook) { setPlateState('ready'); return }
        // Under the entry hold nothing is on screen to cross-fade from: the plate alone, then the book is shown.
        if (enterHold) {
          setPlateState('ready')
          // Two more frames: the plate alone is on screen under the cover before it goes.
          r.frame = window.requestAnimationFrame(() => { r.frame = window.requestAnimationFrame(() => { r.frame = null; enterRelease() }) })
          return
        }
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
    const { paper, coverTop, coverBottom, room } = readDrawParams(check.root, check.dark, rt.leatherCoverForBook)
    // The theme's paper stock, once its tile has loaded (realism/bookPlate.ts paperStock).
    const grain = rt.paperStock(check.root, check.dark)
    const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1
    const step = Math.round(Math.max(0, Math.min(1, progressRef.current)) * 50)
    const sKey = dock.s.toFixed(4)
    const dxKey = dock.dx.toFixed(1)
    // The board's deeper foot, while the audio or Talk controls lie on it (audio/styles.css --nr-board-ribbon).
    const foot = plate.foot && !check.dark && wantsDeepFoot(check.root) ? parseFloat(getComputedStyle(check.root).getPropertyValue('--nr-board-ribbon')) || 0 : 0
    if (foot > 0) check.root.dataset.nrPlateFoot = '1'
    else delete check.root.dataset.nrPlateFoot
    const key = `${box.x.toFixed(1)},${box.y.toFixed(1)},${box.w.toFixed(1)}x${box.h.toFixed(1)}@${dpr}|${paper}|${coverTop}|${coverBottom}|${room}|${check.dark ? 0 : 1}|${step}|${sKey},${dxKey}${foot > 0 ? `|foot${foot}` : ''}${grain?.key ?? ''}`
    const drawn = plateDrawn(book.dataset.nrPlate)
    if (!force && drawn && lastDrawKeyRef.current === key) return false
    // The 3D book lies over the plate (book3d.css): it is drawn again when the book goes (`data-nr-b3`, below), not at every turn.
    if (!force && drawn && check.root.hasAttribute('data-nr-b3')) return false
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
        grain,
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
      // No plate will come here (e-ink, another layout): the hold has nothing to wait for. Not yet settled is a wait.
      if (!eligible && (!root || root.dataset.nrSettled === 'true')) enterRelease()
      // Settled: the plate is asked for now, and the hold waits ENTER_CAP_MS for it at most.
      if (eligible && enterHold && enterHold.settled === null) enterHold.settled = window.setTimeout(enterRelease, ENTER_CAP_MS)
      if (!eligible || !root) { clearPlate(); return }
      const w = book.clientWidth
      const h = book.clientHeight
      if (w <= 0 || h <= 0) return
      const drawBoard = !dark
      try {
        const rt = await loadPlateRuntime()
        plateRuntimeRef.current = rt
        const [plate] = await Promise.all([rt.loadBookPlate(drawBoard, wantsDeepFoot(root)), rt.loadPaperStock(root, dark)])
        // Under the 3D book every picture of the plate waits until the book rests with every frame of it drawn: drawn
        // sooner, its canvas waited on the main thread for those frames (2 Jan 2027: one stall of 8 to 10 s about 5 s
        // after opening, and one of 29 to 37 s after turns, where drawing is slow; the 3D book lies over the plate all
        // the while). Not caught up in half a minute: it is asked for again, not drawn.
        if (book3dUp() && !await book3dCaughtUp()) { if (!cancelled) deferAfterTurn(1000); return }
        if (cancelled || dockAnimatingRef.current) return
        loadedPlateRef.current = plate
        printsRef.current ??= rt.attachShowThrough(book, () => throughRef.current, () => isDesktopPlateEligible(book))
        const check = isDesktopPlateEligible(book)
        if (!check.eligible || !check.root) { clearPlate(); return }
        drawAtSync(plate, targetDockRef.current)
      } catch {
        enterRelease()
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
      if (root) mo.observe(root, { attributes: true, attributeFilter: ['data-nr-settled', 'data-theme', 'data-eink', 'data-nr-layout', 'data-nr-ribbon', 'data-book-id', 'style', 'data-nr-b3'] })
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-eink', 'data-nr-book-opening', 'style'] })
    }
    // A fullscreen change can resize the spread without a window resize.
    // Recut the margin once per size, never in the turn's animation loop.
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(([entry]) => {
      schedule()
      if (!entry || root?.dataset.fullscreen !== 'true' || root.dataset.nrLayout !== 'spread') return
      const { width, height } = entry.contentRect
      if (width && height) void import('./leafClip').then(({ spreadClip }) => {
        if (!cancelled) book.parentElement?.style.setProperty('--nr-screen-paper', spreadClip(width / 2, height))
      }).catch(() => { /* The individual leaf cuts still apply. */ })
    }) : null
    if (ro) ro.observe(book)

    return () => {
      cancelled = true
      cancelReveal()
      if (rafId !== null) window.cancelAnimationFrame(rafId)
      if (postOpeningTimer !== null) window.clearTimeout(postOpeningTimer)
      if (progressTimer !== null) window.clearTimeout(progressTimer)
      mo?.disconnect()
      ro?.disconnect()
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
    <NrBookPages left={left} right={right} frontispiece={frontispiece} />
  </div>
}

/** The two leaves' own furniture: of the spread on screen, and of the one pictured under a page being pulled (NrLeafTurn). */
export function NrBookPages({ left, right, frontispiece }: { left: NrLeaf; right: NrLeaf; frontispiece?: string }) {
  return <>
    <div className={`nr-page is-left${left.blank ? ' is-blank' : ''}`} data-testid="nr-page-left">
      <div className="nr-page-shade" />
      {left.blank && frontispiece && <NrFrontispiece bookId={frontispiece} />}
      {!left.blank && left.runningHead && <div className="nr-running-head" data-testid="nr-running-head-left">{left.runningHead}</div>}
      {!left.blank && left.folio && <div className="nr-folio" data-testid="nr-folio-left">{left.folio}</div>}
    </div>
    <div className={`nr-page is-right${right.blank ? ' is-blank' : ''}`} data-testid="nr-page-right">
      <div className="nr-page-shade" />
      {!right.blank && right.runningHead && <div className="nr-running-head" data-testid="nr-running-head-right">{right.runningHead}</div>}
      {!right.blank && right.folio && <div className="nr-folio" data-testid="nr-folio-right">{right.folio}</div>}
    </div>
  </>
}
