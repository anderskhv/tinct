/**
 * The open book of the spread (DESIGN-RULES.md 5.1, 5.2, 5.3; NEW-BEHAVIOUR.md N-02, N-03): the cloth board showing at
 * the edges, the block of pages, two leaves with the fold lit from the left, running heads and folios. On desktop
 * spread/Compare (not e-ink), once settled (`data-nr-settled="true"`), draws the photographed book plate on a canvas
 * under `.nr-page` (`../realism/bookPlate.ts`, owner ruling 14 Dec 2026) with reading-progress stack scaling and Dark
 * boardless; handhelds, e-ink and the pre-settle frame keep the CSS book (`../realism/styles.css`).
 *
 * It is drawn behind the page wrap's text: production's paginated passage (LabPassage) lays its two columns into the
 * two text blocks of these leaves (styles.css), so the text, its selection and its words are production's own. Only
 * the furniture is here. A leaf that carries a chapter head has no running head; chapter 1's left leaf is blank (no
 * running head, no folio).
 */
import { useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react'
import { computeShadowReach, drawBookPlate, loadBookPlate, PLATE_GEO, plateOverhangs } from '../realism/bookPlate'

export interface NrLeaf {
  /** Nothing on the leaf: chapter 1's left page before the opening. */
  blank?: boolean
  runningHead?: string | null
  folio?: string | null
}

const DESKTOP_PLATE_QUERY = '(hover: hover) and (pointer: fine)'
const PLATE_PAD = 60

function isDesktopPlateEligible(book: HTMLElement): { eligible: boolean; root: HTMLElement | null; dark: boolean } {
  const root = book.closest<HTMLElement>('.lab[data-new-reader="1"]')
  if (!root) return { eligible: false, root: null, dark: false }
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return { eligible: false, root, dark: false }
  if (!window.matchMedia(DESKTOP_PLATE_QUERY).matches) return { eligible: false, root, dark: false }
  if (root.dataset.eink === 'true' || document.documentElement.dataset.eink === 'true') return { eligible: false, root, dark: false }
  if (document.documentElement.hasAttribute('data-nr-book-opening')) return { eligible: false, root, dark: false }
  const layout = root.dataset.nrLayout
  const inFrontSpread = !!book.closest('.nr-front.is-spread')
  if (layout !== 'spread' && layout !== 'compare' && !inFrontSpread) return { eligible: false, root, dark: false }
  const dark = root.dataset.theme === 'dark' || document.documentElement.dataset.theme === 'dark'
  return { eligible: root.dataset.nrSettled === 'true', root, dark }
}

export function NrSpreadBook({ left, right, progress = 0, motion }: {
  left: NrLeaf
  right: NrLeaf
  /** How far into the book, 0…1 (bookStackProgress): the left stack is the pages read, the right the pages to come. */
  progress?: number
  /** How the pages change (S7b, rule 17.3): "fade" under reduced motion, "none" in e-ink; absent for the turn. */
  motion?: 'fade' | 'none'
}) {
  const bookRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const lastDrawKeyRef = useRef<string>('')
  const progressRef = useRef<number>(progress)
  progressRef.current = progress
  const turnGuardUntilRef = useRef<number>(0)
  const progressStep = Math.round(Math.max(0, Math.min(1, progress)) * 50)

  // Compute and publish the plate's left/right board overhangs synchronously before first paint (and before
  // data-nr-settled="true") so `.lab-page-prev` and `.lab-page-next` sit on the outer book edges from frame 1
  // with zero post-settle layout shift.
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
      delete book.dataset.nrPlate
      lastDrawKeyRef.current = ''
      const ctx = canvas.getContext?.('2d')
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height)
    }

    const paintNow = async () => {
      const { eligible, root, dark } = isDesktopPlateEligible(book)
      if (!eligible || !root) { clearPlate(); return }
      const w = book.clientWidth
      const h = book.clientHeight
      if (w <= 0 || h <= 0) return
      const drawBoard = !dark
      try {
        const plate = await loadBookPlate(drawBoard)
        if (cancelled) return
        const check = isDesktopPlateEligible(book)
        if (!check.eligible || !check.root) { clearPlate(); return }
        const style = getComputedStyle(check.root)
        const paper = style.getPropertyValue('--nr-paper').trim() || (check.dark ? '#1e1f22' : '#ede8dc')
        const coverTop = style.getPropertyValue('--nr-cloth-top').trim() || '#3b3329'
        const coverBottom = style.getPropertyValue('--nr-cloth-bottom').trim() || '#2d271f'
        const bg = style.backgroundColor
        const room = bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent'
          ? bg
          : style.getPropertyValue('--nr-room-spread').trim()
        const bw = book.clientWidth
        const bh = book.clientHeight
        const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1
        const step = Math.round(Math.max(0, Math.min(1, progressRef.current)) * 50)
        const key = `${bw}x${bh}@${dpr}|${paper}|${coverTop}|${coverBottom}|${room}|${check.dark ? 0 : 1}|${step}`
        if (book.dataset.nrPlate === 'ready' && lastDrawKeyRef.current === key) return
        // Ensure canvas has layout dimensions before reading clientWidth/clientHeight.
        book.dataset.nrPlate = 'ready'
        const pageBox = { x: PLATE_PAD, y: PLATE_PAD, w: bw, h: bh }
        drawBookPlate(canvas, plate, {
          pageBox,
          paper,
          coverTop,
          coverBottom,
          progress: progressRef.current,
          drawBoard: !check.dark,
          shadowReach: computeShadowReach(plate.geo, bh),
          room,
        })
        const overhangs = plateOverhangs(plate, pageBox, { progress: progressRef.current, dpr })
        const leftPx = `${Math.round(overhangs.left)}px`
        const rightPx = `${Math.round(overhangs.right)}px`
        if (check.root.style.getPropertyValue('--nr-plate-left-overhang') !== leftPx) {
          check.root.style.setProperty('--nr-plate-left-overhang', leftPx)
        }
        if (check.root.style.getPropertyValue('--nr-plate-right-overhang') !== rightPx) {
          check.root.style.setProperty('--nr-plate-right-overhang', rightPx)
        }
        lastDrawKeyRef.current = key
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
      const openingNow = document.documentElement.hasAttribute('data-nr-book-opening')
      if (openingNow) {
        sawOpening = true
        if (postOpeningTimer !== null) { window.clearTimeout(postOpeningTimer); postOpeningTimer = null }
        clearPlate()
        return
      }
      if (sawOpening) {
        // Hold the plate briefly past the opening overlay's 2-RAF handover frame so the turning cover lands cleanly
        // onto the CSS book it matches, then draw the photographic plate once the reader has settled.
        sawOpening = false
        if (postOpeningTimer !== null) window.clearTimeout(postOpeningTimer)
        postOpeningTimer = window.setTimeout(() => {
          postOpeningTimer = null
          if (!cancelled) schedule()
        }, 180)
        return
      }
      if (postOpeningTimer !== null) return
      // Never redraw the full-viewport plate while a 600 ms page turn is in flight (even if style/layout observes fire).
      if (book.dataset.nrPlate === 'ready' && isTurning()) {
        const remaining = typeof performance !== 'undefined' ? turnGuardUntilRef.current - performance.now() : 650
        deferAfterTurn(remaining > 0 ? remaining : 200)
        return
      }
      if (rafId !== null) return
      rafId = window.requestAnimationFrame(() => {
        rafId = null
        if (book.dataset.nrPlate === 'ready' && isTurning()) {
          deferAfterTurn(200)
          return
        }
        void paintNow()
      })
    }

    // If the plate is already drawn and only the quantized progress step changed (a page turn), defer the redraw
    // until after the 600 ms turn finishes so the turn never shares a frame with a full-viewport canvas redraw.
    if (book.dataset.nrPlate === 'ready') {
      if (typeof performance !== 'undefined') turnGuardUntilRef.current = Math.max(turnGuardUntilRef.current, performance.now() + 650)
      deferAfterTurn(650)
    } else {
      schedule()
    }

    const root = book.closest<HTMLElement>('.lab[data-new-reader="1"]')
    const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(schedule) : null
    if (mo) {
      if (root) mo.observe(root, { attributes: true, attributeFilter: ['data-nr-settled', 'data-theme', 'data-eink', 'data-nr-layout', 'style'] })
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-eink', 'data-nr-book-opening', 'style'] })
    }
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null
    if (ro) ro.observe(book)

    return () => {
      cancelled = true
      if (rafId !== null) window.cancelAnimationFrame(rafId)
      if (postOpeningTimer !== null) window.clearTimeout(postOpeningTimer)
      if (progressTimer !== null) window.clearTimeout(progressTimer)
      mo?.disconnect()
      ro?.disconnect()
    }
  }, [progressStep])

  return <div ref={bookRef} className="nr-book" data-testid="nr-book" data-motion={motion} aria-hidden="true"
    style={{ '--nr-book-progress': String(progress) } as CSSProperties}>
    <canvas ref={canvasRef} className="nr-book-plate" data-testid="nr-book-plate" aria-hidden="true" />
    <div className="nr-cloth" />
    <div className="nr-block" />
    <div className={`nr-page is-left${left.blank ? ' is-blank' : ''}`} data-testid="nr-page-left">
      <div className="nr-page-shade" />
      {!left.blank && left.runningHead && <div className="nr-running-head" data-testid="nr-running-head-left">{left.runningHead}</div>}
      {!left.blank && left.folio && <div className="nr-folio" data-testid="nr-folio-left">{left.folio}</div>}
    </div>
    <div className={`nr-page is-right${right.blank ? ' is-blank' : ''}`} data-testid="nr-page-right">
      <div className="nr-page-shade" />
      {!right.blank && right.runningHead && <div className="nr-running-head" data-testid="nr-running-head-right">{right.runningHead}</div>}
      {!right.blank && right.folio && <div className="nr-folio" data-testid="nr-folio-right">{right.folio}</div>}
    </div>
  </div>
}
