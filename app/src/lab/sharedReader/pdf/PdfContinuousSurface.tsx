import { PdfQuickPages } from './pdfQuickPages'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  drawTextLayer, openExistingPdf, pdfOriginalFollowRect, pdfOriginalOutline, pdfPageFraction,
  projectPdfSelection, visiblePdfHighlightRects,
  type PdfOriginalDocument, type PdfOriginalFollow, type PdfOriginalPage,
  type PdfOriginalPlace, type PdfOriginalSelection, type PdfOriginalSurfaceProps, type PdfSelectionRect,
} from './PdfOriginalSurface'
import { fitPdfScanRect, fitPdfScanText } from './pdfScanInk'
import { pickPdfWordAt, readPdfOriginalSelection, readPdfOriginalWord, markPdfTextFurniture, paintPdfOriginalSelection } from './pdfOriginalSelection'
import { findPdfHeading, placePdfHeadingActions, type PdfHeadingActions } from './pdfHeadingGeometry'
import { PdfFigureTools, type PdfFigureAction } from './PdfFigureTools'
import { capturePdfRegion, type PdfRegionCapture } from './pdfOriginalFigures'
import { PDF_ZOOM_LIMIT } from './pdfOriginalSourceLimits'
import './pdfOriginal.css'

const GAP = 18
/** How long a finger's selection rests before its menu opens (handles still moving keep it waiting). */
const PDF_TOUCH_SELECTION_SETTLE_MS = 450
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
/** The original reader's 1500px reading sheet is the default, even on a very wide desk. */
export const pdfBaseSheetWidth = (available: number) => Math.max(1, Math.min(1500, Math.floor(available - 32)))
/** A drawn page holds at most this many pixels: a page at full zoom on a sharp screen would take over 100 MB. */
const PDF_CANVAS_PIXELS = 14_000_000
export const pdfCanvasDensity = (width: number, height: number, ratio: number) => Math.min(2, ratio, Math.max(1, Math.sqrt(PDF_CANVAS_PIXELS / Math.max(1, width * height))))
/** Map a position on the document strip to its original source page and fraction. */
export function pdfSourcePlaceAt(offset: number, heights: readonly number[]): PdfOriginalPlace {
  if (!heights.length) return { page: 1, frac: 0 }
  let remaining = Math.max(0, offset), page = 1
  while (page < heights.length && remaining >= heights[page - 1] + GAP) remaining -= heights[page++ - 1] + GAP
  return { page, frac: clamp(remaining / Math.max(1, heights[page - 1]), 0, 1) }
}
export type PdfSourceLine = { y: number; left: number; right: number }
/** The original strip's pageBlocks starts from these real, unrotated PDF text lines. */
export function pdfSourceLines(items: Awaited<ReturnType<PdfOriginalPage['getTextContent']>>['items'], view: ReturnType<PdfOriginalPage['getViewport']>): PdfSourceLine[] {
  const [a, b, c, d, e, f] = view.transform
  const lines: Array<PdfSourceLine & { height: number }> = []
  for (const item of items) {
    if (!item.str.trim() || item.transform.length < 6) continue
    const [ta, tb, tc, td, x, y] = item.transform
    const height = Math.hypot(a * tc + c * td, b * tc + d * td)
    if (height < .5 || Math.abs(b * ta + d * tb) > height * .001 || Math.abs(a * tc + c * td) > height * .001) continue
    const top = (b * x + d * y + f - height) / view.height
    const left = clamp((a * x + c * y + e) / view.width, 0, 1)
    const right = clamp(left + item.width * Math.hypot(a, b) / view.width, 0, 1)
    if (top < 0 || top > 1 || right <= left) continue
    const line = lines.find(line => Math.abs(line.y - top) < Math.max(line.height, height / view.height) * .45)
    if (line) { line.left = Math.min(line.left, left); line.right = Math.max(line.right, right) }
    else lines.push({ y: top, left, right, height: height / view.height })
  }
  return lines.sort((a, b) => a.y - b.y).map(({ y, left, right }) => ({ y, left, right }))
}
export type PdfContinuousProps = PdfOriginalSurfaceProps & { initialZoom?: number; requestedZoom?: number; onZoom?: (zoom: number) => void; phone?: boolean;
  /**
   * A phone held sideways (PdfOriginalReaderShell): every pinch or ctrl-wheel step's wanted size, 0.5–3, before this
   * surface's own limit, from `zoomBase` instead of the drawn size. Zooming past Fit there narrows the margin, then
   * turns the margin into cards; the drawn sheet stays at Fit meanwhile.
   */
  onZoomRequest?: (zoom: number) => void; zoomBase?: number; cards?: Array<{ id: string; page: number; rects?: number[][]; kind?: string; text?: string }>; activeCardId?: string; headingActions?: PdfHeadingActions[]; /** The margin draws the chapter actions; the page keeps its headings clear. */ headingActionsInMargin?: boolean; onScrollHost?: (host: HTMLElement | null) => void; onRegionCapture?: (capture: PdfRegionCapture | null) => void; onFigureAction?: (action: PdfFigureAction, source: PdfOriginalSelection) => void; onSourceActivate?: (source: { kind: 'card' | 'mark'; id: string }) => void
  /** A double-clicked word, whole (the books' click on a word). */
  onWord?: (word: PdfOriginalSelection) => void
  /** Detected sections, marked on the overview strip where their headings stand. */
  sections?: Array<{ key: string; title: string; page: number; frac: number }> }

function PdfSheet({ pdf, quick, number, width, height, highlights, follow, onText, onSelection, onSize, onReady, onError, cards, activeCardId, headings, inlineActions = true, figures, onFigureAction }: {
  pdf: PdfOriginalDocument; quick: PdfQuickPages | null; number: number; width: number; height: number
  highlights: NonNullable<PdfOriginalSurfaceProps['highlights']>; follow: PdfOriginalFollow | null
  onText?: (page: number, text: string) => void; onSelection?: (selection: PdfOriginalSelection) => void
  figures?: boolean; onFigureAction?: PdfContinuousProps['onFigureAction']; cards: NonNullable<PdfContinuousProps['cards']>; activeCardId?: string; headings: PdfHeadingActions[]
  /** The chapter actions drawn beside their heading; false when the margin carries them (desktop, 3 Nov 2026). */
  inlineActions?: boolean
  onSize: (page: number, ratio: number) => void; onReady: (page: number, ready: boolean) => void; onError: (page: number) => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null), layer = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  const [headingRects, setHeadingRects] = useState<Array<{ heading: PdfHeadingActions; selection: PdfOriginalSelection }>>([])
  const [shownHeading, setShownHeading] = useState<string | null>(null)
  const [heard, setHeard] = useState<PdfSelectionRect[]>([])
  const items = useRef<Awaited<ReturnType<PdfOriginalPage['getTextContent']>>['items']>([])
  useEffect(() => {
    const surface = canvas.current, text = layer.current
    if (!surface || !text) return
    let live = true, task: ReturnType<PdfOriginalPage['render']> | null = null
    let textTask: ReturnType<NonNullable<PdfOriginalDocument['renderTextLayer']>> | null = null
    setReady(false); onReady(number, false)
    // The page's small picture stands in until the page itself is drawn, which waits while the reader flips past.
    let small = false, done = false
    const unwatch = quick?.watch(number, picture => {
      if (!live || done || !surface.isConnected) return
      surface.width = picture.width; surface.height = picture.height
      surface.style.width = '100%'; surface.style.height = '100%'
      surface.getContext('2d')?.drawImage?.(picture, 0, 0)
      surface.dataset.quick = 'true'
      small = true
    })
    void Promise.resolve(quick?.settled()).then(() => live ? pdf.getPage(number) : null).then(async page => {
      if (!live || !page) return
      const base = page.getViewport({ scale: 1 })
      if (base.width <= 0 || base.height <= 0) throw new Error('Invalid PDF page size')
      onSize(number, base.height / base.width)
      const viewport = page.getViewport({ scale: width / base.width })
      const dpr = pdfCanvasDensity(viewport.width, viewport.height, typeof devicePixelRatio === 'number' ? devicePixelRatio : 1)
      // With a small picture on screen the page is drawn out of sight and put in its place whole.
      const target = small ? document.createElement('canvas') : surface
      if (!small) done = true
      target.width = Math.ceil(viewport.width * dpr)
      target.height = Math.ceil(viewport.height * dpr)
      target.style.width = `${viewport.width}px`
      target.style.height = `${viewport.height}px`
      text.style.width = `${viewport.width}px`
      text.style.height = `${viewport.height}px`
      const context = target.getContext('2d')
      if (!context) throw new Error('PDF canvas unavailable')
      context.setTransform(dpr, 0, 0, dpr, 0, 0)
      task = page.render({ canvasContext: context, viewport })
      // Observe cancellation immediately: resize/unmount may cancel the canvas
      // while text extraction is still pending. Neither promise may be orphaned.
      const shown = task.promise.then(() => {
        done = true
        if (live && target !== surface) {
          surface.width = target.width; surface.height = target.height
          surface.style.width = target.style.width; surface.style.height = target.style.height
          surface.getContext('2d')?.drawImage?.(target, 0, 0)
        }
        if (live) { delete surface.dataset.quick; quick?.drawn(number, surface) }
      }).finally(() => { if (target !== surface) target.width = target.height = 0 })
      const [, content] = await Promise.all([shown, page.getTextContent().catch(() => ({ items: [] }))])
      if (!live) return
      text.replaceChildren()
      text.style.setProperty('--scale-factor', String(viewport.scale))
      if (pdf.renderTextLayer) {
        textTask = pdf.renderTextLayer(content, text, viewport)
        await textTask.promise
      } else drawTextLayer(text, content, viewport)
      if (!live) return
      markPdfTextFurniture(text, content.items, base)
      await fitPdfScanText(text.parentElement!, text, surface, page, content.items, base)
      if (!live) return
      items.current = content.items
      onText?.(number, content.items.map(item => item.str).join(' ').trim())
      setReady(true); onReady(number, true)
    }).catch(() => { if (live) { setReady(false); onReady(number, false); onError(number) } })
    return () => { live = false; unwatch?.(); task?.cancel?.(); textTask?.cancel?.(); text.replaceChildren(); onReady(number, false) }
    // Width is the exact rendered sheet size. Changing it invalidates the old text geometry.
  }, [pdf, quick, number, width, onSize, onReady, onText, onError])
  useEffect(() => {
    const text = layer.current
    setHeard(ready && follow && text ? [follow.wordIndex, ...(follow.tails ?? [])].flatMap(wordIndex => { const rect = pdfOriginalFollowRect(text, items.current, { ...follow, wordIndex }, number); return rect ? [rect] : [] }) : [])
  }, [ready, follow, number])
  useLayoutEffect(() => {
    const text = layer.current
    if (!text || !ready) { setHeadingRects([]); return }
    const next = headings.flatMap(heading => { const selection = findPdfHeading(text, heading); return selection ? [{ heading, selection }] : [] })
    setHeadingRects(next)
  }, [ready, headings, width])
  return <div className="pdf-original__page" data-page={number} data-ready={ready} aria-label={`PDF page ${number}`} style={{ width, height }} onPointerMove={event => {
    if ((event.target as Element).closest('[data-testid="pdf-heading-actions"]')) return
    const box = event.currentTarget.getBoundingClientRect()
    const found = headingRects.find(({ heading, selection }) => {
      const ink = selection.rects.map(([, x, y, w, h]) => ({ left: box.left + x * width, right: box.left + (x + w) * width, top: box.top + y * height, bottom: box.top + (y + h) * height }))
      const pill = shownHeading === heading.key ? [...event.currentTarget.querySelectorAll<HTMLElement>('[data-unit-key]')].find(node => node.dataset.unitKey === heading.key)?.getBoundingClientRect() : null
      // Keep the actual short path from title ink to its actions traversable.
      const regions = pill ? [...ink, pill] : ink
      const left = Math.min(...regions.map(region => region.left)) - 6, right = Math.max(...regions.map(region => region.right)) + 6
      const top = Math.min(...regions.map(region => region.top)) - 6, bottom = Math.max(...regions.map(region => region.bottom)) + 6
      return event.clientX >= left && event.clientX <= right && event.clientY >= top && event.clientY <= bottom
    })
    setShownHeading(found?.heading.key ?? null)
  }} onPointerLeave={() => setShownHeading(null)} onFocusCapture={event => {
    const key = (event.target as HTMLElement).dataset.pdfHeading
    if (key) setShownHeading(key)
  }}>
    <canvas ref={canvas} aria-hidden="true" />
    <div className="pdf-original__highlights" aria-hidden="true">{ready && visiblePdfHighlightRects(highlights, number, layer.current?.parentElement).map(rect =>
      <span key={rect.id} className="pdf-original__highlight" style={{ left: `${rect.left * 100}%`, top: `${rect.top * 100}%`, width: `${rect.width * 100}%`, height: `${rect.height * 100}%`, backgroundColor: rect.color, ...(rect.box ? { opacity: .55 } : {}) }} />
    )}{heard.map((rect, index) => <span key={index} className="pdf-original__follow" style={{ left: `${rect[1] * 100}%`, top: `${rect[2] * 100}%`, width: `${rect[3] * 100}%`, height: `${rect[4] * 100}%` }} />)}</div>
    <div className="pdf-original__text" ref={layer} />
    <div className="pdf-original__card-lines" aria-hidden="true">{ready && cards.filter(card => card.kind !== 'figure').flatMap(card => (card.rects ?? []).filter(rect => rect.length === 5 && rect[0] === number && rect[3] > 0 && rect[4] > 0).map(rect => [rect[0], ...fitPdfScanRect(layer.current?.parentElement, rect.slice(1))]).map((rect, index) => <span key={card.id + index} data-card-id={card.id} data-active={card.id === activeCardId} style={{ left: `${rect[1] * 100}%`, top: `${(rect[2] + rect[4]) * 100}%`, width: `${rect[3] * 100}%` }} />))}</div>
    {inlineActions && headingRects.map(({ heading, selection }) => {
      const last = selection.rects.at(-1)!, left = Math.min(width - 290, (last[1] + last[3]) * width + 12)
      return <div key={heading.key} className={`pdf-original__heading-actions ${shownHeading === heading.key ? 'is-shown' : ''}`} data-testid="pdf-heading-actions" data-unit-key={heading.key} role="group" aria-label={`${heading.title} actions`}
        style={{ left: Math.max(8, left), top: (last[2] + last[4] / 2) * height - 14 }} ref={element => {
          if (!element) return
          const origin = layer.current?.getBoundingClientRect()
          const ink = origin ? [...layer.current!.querySelectorAll<HTMLElement>('span')].filter(span => span.textContent?.trim()).map(span => {
            const rect = span.getBoundingClientRect()
            return { left: rect.left - origin.left, top: rect.top - origin.top, right: rect.right - origin.left, bottom: rect.bottom - origin.top }
          }) : []
          const position = placePdfHeadingActions(selection, width, height, { width: element.offsetWidth, height: element.offsetHeight }, ink)
          element.style.left = `${position.left}px`
          element.style.top = `${position.top}px`
        }} onPointerEnter={() => setShownHeading(heading.key)} onFocus={() => setShownHeading(heading.key)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setShownHeading(null) }} onMouseDown={event => event.preventDefault()}>
        {heading.actions.map(action => <button key={action.id} type="button" data-action={action.id} onClick={() => heading.onAction(action.id, selection)}>{action.label}</button>)}
      </div>
    })}
    {figures && <PdfFigureTools pdf={pdf} page={number} canvas={canvas.current} items={items.current} ready={ready} onAction={onFigureAction} headings={headingRects.flatMap(({ selection }) => selection.rects)} />}
    <span className="pdf-original__page-number" aria-hidden="true">{number}</span>
  </div>
}

/** Continuous source pages, with three nearby source pages, retaining native selection pages until the range clears. */
export function PdfContinuousSurface({ bytes, initialPlace, requestedPlace, onVisiblePlace, onDocument, onOutline, onPageText, onPageEnd,
  onSelection, highlights = [], follow = null, openDocument = openExistingPdf, initialZoom = 1, requestedZoom, onZoom, onZoomRequest, zoomBase, phone = false, cards = [], activeCardId, headingActions = [], headingActionsInMargin = false, onScrollHost, onSourceActivate, onRegionCapture, onFigureAction, onWord, sections = [] }: PdfContinuousProps) {
  const [pdf, setPdf] = useState<PdfOriginalDocument | null>(null)
  const [quick, setQuick] = useState<PdfQuickPages | null>(null)
  const [overview, setOverview] = useState<{ document: PdfOriginalDocument; pages: PdfSourceLine[][]; ratios: number[] } | null>(null)
  // Read the lightweight text overview independently of virtualised canvases.
  // Publish once, so scrolling never changes the density of part of the strip.
  useEffect(() => {
    if (!pdf || phone) return
    let cancelled = false, cursor = 0
    const pageRatios: number[] = []
    const pages: PdfSourceLine[][] = Array.from({ length: pdf.numPages }, () => [])
    const read = async () => {
      while (!cancelled && cursor < pdf.numPages) {
        const index = cursor++
        while (!cancelled && quick?.working) await new Promise(resolve => setTimeout(resolve, 150))
        if (cancelled) return
        try {
          const page = await pdf.getPage(index + 1)
          if (cancelled) return
          const content = await page.getTextContent()
          const view = page.getViewport({ scale: 1 })
          pageRatios[index] = view.height / view.width
          pages[index] = pdfSourceLines(content.items, view)
        } catch { /* A missing text layer keeps its honest page boundary. */ }
        await new Promise(resolve => setTimeout(resolve, 0))
      }
    }
    const timer = setTimeout(() => { void read().then(() => { if (!cancelled) setOverview({ document: pdf, pages, ratios: pageRatios }) }) }, 100)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [pdf, phone, quick])
  const [current, setCurrent] = useState(() => Math.max(1, Math.floor(initialPlace?.page || 1)))
  // Before the sheets of a page just turned to begin (their effects come later), so they know whether the reader is flipping.
  useLayoutEffect(() => { quick?.turn(current) }, [quick, current])
  const [selectionPages, setSelectionPages] = useState<{ from: number; to: number } | null>(null)
  const [dragPage, setDragPage] = useState<number | null>(null)
  const [available, setAvailable] = useState(720)
  const [viewportHeight, setViewportHeight] = useState(0)
  const [visible, setVisible] = useState<PdfOriginalPlace>(initialPlace ?? { page: 1, frac: 0 })
  const mapFrame = useRef(0)
  const nextMapPlace = useRef(visible)
  useEffect(() => () => cancelAnimationFrame(mapFrame.current), [])
  const mapDrag = useRef(false)
  const [zoom, setZoom] = useState(() => Number.isFinite(initialZoom) ? clamp(initialZoom, .5, 3) : 1)
  const [ratio, setRatio] = useState(1.4)
  const [ratios, setRatios] = useState<Record<number, number>>({})
  const [error, setError] = useState('')
  const scroller = useRef<HTMLDivElement>(null)
  const pageColumn = useRef<HTMLDivElement>(null)
  useEffect(() => { onScrollHost?.(scroller.current); return () => onScrollHost?.(null) }, [onScrollHost])
  useEffect(() => {
    const update = () => {
      const selection = window.getSelection(), root = scroller.current
      if (root) paintPdfOriginalSelection(root)
      const page = (node: Node | null) => Number((node?.nodeType === Node.ELEMENT_NODE ? node as Element : node?.parentElement)?.closest('.pdf-original__page')?.getAttribute('data-page'))
      const a = page(selection?.anchorNode ?? null), b = page(selection?.focusNode ?? null)
      const next = root && selection && !selection.isCollapsed && root.contains(selection.anchorNode) && root.contains(selection.focusNode) && a && b ? { from: Math.min(a, b), to: Math.max(a, b) } : null
      setSelectionPages(previous => previous?.from === next?.from && previous?.to === next?.to ? previous : next)
      // A finger's long-press selection sends no mouseup (iPhone held sideways, 2 Nov 2026: no highlight menu), so on
      // a touch screen the selection is read once it has rested, while no finger is down.
      window.clearTimeout(settle)
      if (next && touch) settle = window.setTimeout(() => { if (!fingerDown) selectRef.current() }, PDF_TOUCH_SELECTION_SETTLE_MS)
    }
    const touch = typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 0
    let settle = 0, fingerDown = false
    const down = (event: PointerEvent) => { if (event.pointerType === 'touch') fingerDown = true }
    const release = () => { fingerDown = false; update(); setDragPage(null) }
    document.addEventListener('selectionchange', update)
    window.addEventListener('pointerdown', down, true)
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', release)
    return () => { window.clearTimeout(settle); document.removeEventListener('selectionchange', update); window.removeEventListener('pointerdown', down, true); window.removeEventListener('pointerup', release); window.removeEventListener('pointercancel', release) }
  }, [])
  useEffect(() => { onRegionCapture?.(pdf ? (page, region) => capturePdfRegion(pdf, page, region) : null); return () => onRegionCapture?.(null) }, [pdf, onRegionCapture])
  const pages = useRef(new Map<number, HTMLDivElement>())
  const ready = useRef(new Set<number>())
  const failed = useRef(new Set<number>())
  const place = useRef<PdfOriginalPlace>({ page: current, frac: clamp(initialPlace?.frac || 0, 0, 1) })
  const first = useRef(false), lastRequest = useRef<PdfOriginalPlace | null>(null)
  const pinch = useRef<{ distance: number; zoom: number; last: number } | null>(null)
  const zoomRef = useRef(zoom), drawnWidth = useRef(0)
  /** How far down the reader's place was when it was last heard of. */
  const placeTop = useRef(0)
  /** How far down the view was before this render's heights: near the end of a file that grew shorter, the browser moves it. */
  const scrolled = useRef(0)
  scrolled.current = scroller.current?.scrollTop ?? 0
  zoomRef.current = zoom
  const zoomBaseRef = useRef(zoomBase)
  zoomBaseRef.current = zoomBase
  const callbacks = useRef({ onVisiblePlace, onPageText, onPageEnd, onSelection, onZoom, onZoomRequest })
  callbacks.current = { onVisiblePlace, onPageText, onPageEnd, onSelection, onZoom, onZoomRequest }
  const baseWidth = pdfBaseSheetWidth(available)
  const limit = PDF_ZOOM_LIMIT
  useEffect(() => {
    if (requestedZoom !== undefined && Number.isFinite(requestedZoom)) setZoom(clamp(requestedZoom, .5, 3))
  }, [requestedZoom])
  // A pinch that turns the margin into cards (or back) carries on from the new layout's size, without a jump.
  useEffect(() => {
    const held = pinch.current
    if (held) pinch.current = { distance: held.last, last: held.last, zoom: zoomBase ?? clamp(requestedZoom ?? zoomRef.current, .5, 3) }
  }, [phone])
  const sheetWidth = Math.round(baseWidth * clamp(zoom, .5, limit))
  const heightOf = useCallback((n: number) => Math.round(sheetWidth * (ratios[n] ?? ratio)), [sheetWidth, ratios, ratio])
  const topOf = useCallback((n: number) => {
    const target = pages.current.get(n), root = scroller.current
    if (target && root && target.offsetTop) return target.offsetTop
    let top = 14
    for (let i = 1; i < n; i++) top += heightOf(i) + GAP
    return top
  }, [heightOf])
  const report = useCallback((n: number, frac: number) => {
    const next = { page: n, frac: clamp(frac, 0, 1) }
    place.current = next
    placeTop.current = topOf(next.page) + next.frac * heightOf(next.page)
    nextMapPlace.current = next
    if (!mapFrame.current) mapFrame.current = requestAnimationFrame(() => {
      mapFrame.current = 0
      const next = nextMapPlace.current
      setVisible(previous => previous.page === next.page && previous.frac === next.frac ? previous : next)
    })
    callbacks.current.onVisiblePlace(next)
    const root = scroller.current
    if (root) callbacks.current.onPageEnd?.(n, ready.current.has(n) && root.scrollTop + root.clientHeight >= topOf(n) + heightOf(n) - 2)
  }, [topOf, heightOf])
  const reportRef = useRef(report)
  reportRef.current = report
  const jump = useCallback((n: number, frac = 0) => {
    if (!pdf || !scroller.current) return
    const page = clamp(n, 1, pdf.numPages)
    window.getSelection()?.removeAllRanges()
    callbacks.current.onPageEnd?.(current, false)
    setError(failed.current.has(page) ? 'This PDF page could not be drawn.' : '')
    setCurrent(page)
    scroller.current.scrollTop = topOf(page) + clamp(frac, 0, 1) * heightOf(page)
    report(page, pdfPageFraction(scroller.current.scrollTop - topOf(page), heightOf(page)))
  }, [pdf, current, topOf, heightOf, report])

  useEffect(() => {
    let live = true, loaded: PdfOriginalDocument | null = null, small: PdfQuickPages | null = null
    void bytes().then(async source => {
      if (!source?.byteLength) throw new Error('PDF file unavailable')
      loaded = await openDocument(source)
      if (!live) { await loaded.destroy(); return }
      if (!Number.isInteger(loaded.numPages) || loaded.numPages < 1) throw new Error('PDF has no pages')
      const firstPage = await loaded.getPage(1), view = firstPage.getViewport({ scale: 1 })
      if (!live) return
      if (view.width > 0 && view.height > 0) setRatio(view.height / view.width)
      setPdf(loaded)
      small = new PdfQuickPages(loaded)
      setQuick(small)
      onDocument?.(loaded.numPages)
      if (onOutline) void pdfOriginalOutline(loaded).then(entries => { if (live) onOutline(entries) }).catch(() => { if (live) onOutline([]) })
    }).catch(() => { if (live) setError('This PDF could not be opened.') })
    return () => { live = false; small?.destroy(); if (loaded) void loaded.destroy() }
    // Owner/file identity is the shell key; callback changes must not reopen its bytes.
  }, [])
  useLayoutEffect(() => {
    const root = scroller.current
    if (!root) return
    const measure = () => { setAvailable(Math.max(1, pageColumn.current?.clientWidth || root.clientWidth)); setViewportHeight(root.clientHeight) }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(root)
    if (pageColumn.current) observer.observe(pageColumn.current)
    return () => observer.disconnect()
  }, [])
  useLayoutEffect(() => {
    if (!pdf || first.current || !scroller.current) return
    first.current = true
    const n = clamp(place.current.page, 1, pdf.numPages)
    scroller.current.scrollTop = topOf(n) + place.current.frac * heightOf(n)
    setCurrent(n)
    report(n, place.current.frac)
  }, [pdf, topOf, heightOf, report])
  useLayoutEffect(() => {
    if (!first.current || !scroller.current) return
    const kept = place.current, root = scroller.current
    const top = topOf(kept.page) + kept.frac * heightOf(kept.page)
    // A page's own height came in: the view moves only by what that moved the reader's place. Set back to the place last
    // heard of, it undid a scroll just made, and stopped a quick flip.
    if (drawnWidth.current !== sheetWidth) root.scrollTop = top
    else if (Math.abs(top - placeTop.current) >= 1) root.scrollTop = scrolled.current + top - placeTop.current
    placeTop.current = top
    // The middle of what was on screen stays in the middle as the page grows sideways.
    const from = drawnWidth.current
    drawnWidth.current = sheetWidth
    if (from !== sheetWidth && from) root.scrollLeft = Math.max(0, (root.scrollLeft + root.clientWidth / 2) * sheetWidth / from - root.clientWidth / 2)
  }, [sheetWidth, ratios, ratio, topOf, heightOf])
  useEffect(() => {
    if (!requestedPlace || !Number.isInteger(requestedPlace.page)
      || requestedPlace.page < 1 || !Number.isFinite(requestedPlace.frac)) return
    if (!pdf) { place.current = { page: requestedPlace.page, frac: clamp(requestedPlace.frac, 0, 1) }; return }
    if (lastRequest.current === requestedPlace) return
    lastRequest.current = requestedPlace
    jump(requestedPlace.page, requestedPlace.frac)
  }, [requestedPlace, pdf, jump])
  const size = useCallback((n: number, next: number) => {
    if (next > 0 && Number.isFinite(next)) setRatios(previous => previous[n] === next ? previous : { ...previous, [n]: next })
  }, [])
  const rendered = useCallback((n: number, yes: boolean) => {
    if (yes) { ready.current.add(n); failed.current.delete(n); if (place.current.page === n) setError('') }
    else ready.current.delete(n)
    if (yes && place.current.page === n) reportRef.current(n, place.current.frac)
  }, [])
  const setPageText = useCallback((n: number, text: string) => callbacks.current.onPageText?.(n, text), [])
  const select = useCallback(() => {
    if (!scroller.current) return
    const selection = readPdfOriginalSelection(scroller.current, window.getSelection())
    if (selection) callbacks.current.onSelection?.(selection)
  }, [])
  const selectRef = useRef(select)
  selectRef.current = select
  const drawError = useCallback((n: number) => { failed.current.add(n); if (place.current.page === n) setError('This PDF page could not be drawn.') }, [])
  const chooseZoom = (next: number) => {
    callbacks.current.onZoomRequest?.(clamp(Math.round(next * 100) / 100, .5, 3))
    const value = clamp(Math.round(next * 100) / 100, .5, limit)
    if (value === zoom) return
    setZoom(value)
    callbacks.current.onZoom?.(value)
  }
  const zoomAction = useRef(chooseZoom)
  zoomAction.current = chooseZoom
  useEffect(() => {
    const root = scroller.current
    if (!root) return
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return
      event.preventDefault()
      zoomAction.current((zoomBaseRef.current ?? zoomRef.current) * Math.exp(-event.deltaY * .01))
    }
    const distance = (touches: TouchList) => Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY) || 1
    const start = (event: TouchEvent) => { if (event.touches.length === 2) pinch.current = { distance: distance(event.touches), zoom: zoomBaseRef.current ?? zoomRef.current, last: distance(event.touches) } }
    const move = (event: TouchEvent) => {
      if (!pinch.current || event.touches.length !== 2) return
      event.preventDefault()
      pinch.current.last = distance(event.touches)
      zoomAction.current(pinch.current.zoom * pinch.current.last / pinch.current.distance)
    }
    const end = (event: TouchEvent) => { if (event.touches.length < 2) pinch.current = null }
    root.addEventListener('wheel', wheel, { passive: false })
    root.addEventListener('touchstart', start, { passive: true })
    root.addEventListener('touchmove', move, { passive: false })
    root.addEventListener('touchend', end)
    root.addEventListener('touchcancel', end)
    return () => { root.removeEventListener('wheel', wheel); root.removeEventListener('touchstart', start); root.removeEventListener('touchmove', move); root.removeEventListener('touchend', end); root.removeEventListener('touchcancel', end) }
  }, [])
  const sourceMap = useMemo(() => {
    const heights = Array.from({ length: pdf?.numPages ?? 0 }, (_, index) => Math.round(sheetWidth * (overview?.document === pdf ? overview.ratios[index] || ratio : ratio)))
    const starts: number[] = []
    let total = 0
    heights.forEach((height, index) => { starts.push(total); total += height + (index < heights.length - 1 ? GAP : 0) })
    return { heights, starts, total: total || 1 }
  }, [pdf, sheetWidth, ratio, overview])
  const mapLines = useMemo(() => {
    let previous = -2
    const lines: Array<{ y: number; left: number; right: number }> = []
    sourceMap.starts.forEach((start, index) => {
      const source = overview?.document === pdf ? overview.pages[index] : undefined
      const pageLines = source?.length ? source : [{ y: 0, left: .1, right: .9 }]
      for (const line of pageLines) {
        const y = (start + line.y * sourceMap.heights[index]) / sourceMap.total * 600
        if (y - previous < 2) continue
        previous = y
        lines.push({ y, left: 4 + line.left * 25, right: 4 + line.right * 25 })
      }
    })
    return lines
  }, [sourceMap, overview, pdf])
  const mapActivities = [
    ...highlights.flatMap(mark => {
      const rects = mark.rects.filter(rect => rect.length === 4 && rect.every(Number.isFinite) && rect[2] > 0 && rect[3] > 0)
      if (!rects.length) return []
      return [{ key: `mark:${mark.id}`, id: mark.id, kind: 'mark' as const, page: mark.page, frac: clamp(Math.min(...rects.map(rect => rect[1])), 0, 1),
        end: clamp(Math.max(...rects.map(rect => rect[1] + rect[3])), 0, 1), color: mark.color, label: `Highlight · Page ${mark.page}${mark.text ? ` · ${mark.text.slice(0, 90)}` : ''}` }]
    }),
    ...cards.map(card => {
      const rect = card.rects?.find(rect => rect.length === 5 && rect[0] === card.page && rect.every(Number.isFinite))
      return { key: `card:${card.id}`, id: card.id, kind: 'card' as const, page: card.page, frac: clamp(rect?.[2] ?? 0, 0, 1),
        end: clamp((rect?.[2] ?? 0) + (rect?.[4] ?? 0), 0, 1), color: '', label: `${card.kind ? card.kind.charAt(0).toUpperCase() + card.kind.slice(1) : 'Explanation'} · Page ${card.page}${card.text ? ` · ${card.text.slice(0, 90)}` : ''}` }
    }),
  ].filter(item => item.page >= 1 && item.page <= (pdf?.numPages ?? 0))
  const activateActivity = (activity: typeof mapActivities[number]) => {
    jump(activity.page, activity.frac)
    onSourceActivate?.({ kind: activity.kind, id: activity.id })
  }
  const mapPosition = ((sourceMap.starts[visible.page - 1] ?? 0) + visible.frac * (sourceMap.heights[visible.page - 1] ?? 0)) / sourceMap.total
  const mapJump = (event: React.PointerEvent<SVGGElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    if (!box.height) return
    const next = pdfSourcePlaceAt(clamp((event.clientY - box.top) / box.height, 0, 1) * sourceMap.total, sourceMap.heights)
    jump(next.page, next.frac)
  }
  return <section className={`pdf-original ${phone ? 'pdf-original--phone' : 'pdf-original--desktop'}`} aria-label="Original PDF">
    {error && <p role="alert">{error}</p>}
    {!phone && pdf && <svg className="pdf-original__minimap" data-testid="pdf-source-minimap" viewBox="0 0 34 600" preserveAspectRatio="none" role="group" aria-label="PDF reading overview">
      <g role="slider" tabIndex={0} aria-label="Original PDF position" aria-valuemin={1} aria-valuemax={pdf.numPages} aria-valuenow={visible.page}
      aria-valuetext={`Page ${visible.page} of ${pdf.numPages}, ${Math.round(visible.frac * 100)}% down the page`}
      onPointerDown={event => { event.preventDefault(); event.currentTarget.setPointerCapture?.(event.pointerId); mapDrag.current = true; mapJump(event) }}
      onPointerMove={event => { if (mapDrag.current) mapJump(event) }} onPointerUp={() => { mapDrag.current = false }} onPointerCancel={() => { mapDrag.current = false }}
      onKeyDown={event => {
        const step = event.key === 'ArrowDown' || event.key === 'PageDown' ? 1 : event.key === 'ArrowUp' || event.key === 'PageUp' ? -1 : 0
        if (!step && event.key !== 'Home' && event.key !== 'End') return
        event.preventDefault()
        jump(event.key === 'Home' ? 1 : event.key === 'End' ? pdf.numPages : current + step)
      }}>
      <title>Drag to move through the original PDF</title>
      <rect width={34} height={600} fill="transparent" />
      {mapLines.map((line, index) => <line key={index} x1={line.left} x2={line.right} y1={line.y + .5} y2={line.y + .5} className="pdf-original__map-line" />)}
      <rect x={.5} y={mapPosition * 600} width={33} height={Math.max(4, Math.min(600 - mapPosition * 600, viewportHeight / sourceMap.total * 600))} rx={4} className="pdf-original__map-window" />
      </g>
      {sections.filter(section => section.page >= 1 && section.page <= pdf.numPages).map(section => {
        // A section's start: a rule across the strip, its name on hover, a jump to its heading on click.
        const y = ((sourceMap.starts[section.page - 1] ?? 0) + section.frac * (sourceMap.heights[section.page - 1] ?? 0)) / sourceMap.total * 600
        const go = () => jump(section.page, Math.max(0, section.frac - .02))
        return <g key={section.key} role="button" tabIndex={0} aria-label={`${section.title} · Page ${section.page}`} className="pdf-original__map-section" data-testid="pdf-map-section"
          onPointerDown={event => { event.stopPropagation(); event.preventDefault(); go() }}
          onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); go() } }}>
          <title>{section.title}</title>
          <rect className="pdf-original__map-hit" x={0} y={Math.max(0, y - 4)} width={24} height={8} />
          <line className="pdf-original__map-section-rule" x1={0} x2={23} y1={y} y2={y} />
        </g>
      })}
      {mapActivities.map(activity => {
        const y = ((sourceMap.starts[activity.page - 1] ?? 0) + activity.frac * sourceMap.heights[activity.page - 1]) / sourceMap.total * 600
        const height = Math.max(2.5, (activity.end - activity.frac) * sourceMap.heights[activity.page - 1] / sourceMap.total * 600)
        return <g key={activity.key} role="button" tabIndex={0} aria-label={activity.label} className={`pdf-original__map-activity pdf-original__map-activity--${activity.kind}`} data-color={activity.color}
          onPointerDown={event => { event.stopPropagation(); event.preventDefault(); activateActivity(activity) }}
          onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); activateActivity(activity) } }}>
          <title>{activity.label}</title>
          <rect className="pdf-original__map-hit" x={activity.kind === 'mark' ? 2 : 25} y={Math.max(0, y - 3)} width={activity.kind === 'mark' ? 23 : 9} height={Math.max(8, height + 6)} />
          <rect className="pdf-original__map-ink" x={activity.kind === 'mark' ? 5 : 29} y={y} width={activity.kind === 'mark' ? 21 : 3} height={height} rx={.7} />
        </g>
      })}

      <text x={17} y={620} className="pdf-original__map-progress" data-testid="pdf-source-progress" aria-label={`Page ${visible.page} of ${pdf.numPages}`}>{visible.page}/{pdf.numPages}</text>
    </svg>}
    <div className="pdf-original__scroll" ref={scroller} tabIndex={0} onPointerDown={event => { const page = (event.target as Element).closest<HTMLElement>('.pdf-original__page'); if (page && !(event.target as Element).closest('button,input,textarea')) setDragPage(Number(page.dataset.page)) }} onMouseUp={event => { if ((event.target as Element).closest('button,input,textarea,.source-margin-rail')) return
      if (event.detail === 2) pickPdfWordAt(window.getSelection(), event.clientX, event.clientY)
      const word = event.detail === 2 && onWord && scroller.current ? readPdfOriginalWord(scroller.current, window.getSelection()) : null
      if (word) onWord!(word)
      else select()
    }} onKeyUp={event => { if (event.key === 'Shift' || event.shiftKey || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a')) select() }} onClick={event => {
      if (!onSourceActivate || !(window.getSelection()?.isCollapsed ?? true) || (event.target as Element).closest('button,input,textarea,.source-margin-rail')) return
      for (const card of [...cards].reverse()) for (const saved of card.rects ?? []) {
        const sheet = scroller.current?.querySelector<HTMLElement>(`.pdf-original__page[data-page="${saved[0]}"]`), rect = [saved[0], ...fitPdfScanRect(sheet, saved.slice(1))], box = sheet?.getBoundingClientRect()
        if (box && rect.length === 5 && event.clientX >= box.left + rect[1] * box.width && event.clientX <= box.left + (rect[1] + rect[3]) * box.width && event.clientY >= box.top + rect[2] * box.height && event.clientY <= box.top + (rect[2] + rect[4]) * box.height) { onSourceActivate({ kind: 'card', id: card.id }); return }
      }
      for (const mark of [...highlights].reverse()) for (const saved of mark.rects) {
        const sheet = scroller.current?.querySelector<HTMLElement>(`.pdf-original__page[data-page="${mark.page}"]`), rect = fitPdfScanRect(sheet, saved), box = sheet?.getBoundingClientRect()
        if (box && event.clientX >= box.left + rect[0] * box.width && event.clientX <= box.left + (rect[0] + rect[2]) * box.width && event.clientY >= box.top + rect[1] * box.height && event.clientY <= box.top + (rect[1] + rect[3]) * box.height) { onSourceActivate({ kind: 'mark', id: mark.id }); return }
      }
    }} onScroll={event => {
      if (!pdf || !first.current) return
      const top = event.currentTarget.scrollTop
      let n = 1, start = 14
      while (n < pdf.numPages && start + heightOf(n) + GAP <= top + 2) start += heightOf(n++) + GAP
      const frac = pdfPageFraction(top - start, heightOf(n))
      if (n !== current) { setCurrent(n); setError(failed.current.has(n) ? 'This PDF page could not be drawn.' : ''); if (window.getSelection()?.isCollapsed) window.getSelection()?.removeAllRanges() }
      report(n, frac)
    }} onKeyDown={event => {
      if (event.key === 'PageDown' && scroller.current && scroller.current.scrollTop + scroller.current.clientHeight >= topOf(current) + heightOf(current) - 2) { event.preventDefault(); jump(current + 1) }
      if (event.key === 'PageUp' && scroller.current && scroller.current.scrollTop <= topOf(current)) { event.preventDefault(); jump(current - 1) }
      if ((event.ctrlKey || event.metaKey) && ['+', '=', '-', '_'].includes(event.key)) { event.preventDefault(); chooseZoom(zoom + (event.key === '+' || event.key === '=' ? .1 : -.1)) }
    }}>
      <div className="pdf-original__pages" ref={pageColumn}>
      {pdf && Array.from({ length: pdf.numPages }, (_, index) => {
        const n = index + 1, height = heightOf(n)
        return <div key={n} ref={element => { if (element) pages.current.set(n, element); else pages.current.delete(n) }} className="pdf-original__slot" data-page={n} style={{ width: sheetWidth, height }}>
          {(Math.abs(n - current) <= 1 || selectionPages && n >= selectionPages.from && n <= selectionPages.to || dragPage !== null && n >= Math.min(dragPage, current) && n <= Math.max(dragPage, current)) && <PdfSheet pdf={pdf} quick={quick} number={n} width={sheetWidth} height={height} highlights={highlights}
            follow={follow?.page === n ? follow : null} onText={setPageText} onSize={size} onReady={rendered} onError={drawError} figures={!phone} onFigureAction={onFigureAction} cards={cards} activeCardId={activeCardId} headings={phone ? [] : headingActions.filter(heading => heading.page === n)} inlineActions={!headingActionsInMargin} />}
        </div>
      })}
      </div>
    </div>
  </section>
}
