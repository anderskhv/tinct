import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { consumeDismissGesture } from '../../utils/consumeDismissGesture'
import { HIGHLIGHT_COLORS, type HighlightColor } from '../../types'
import { useReaderSelectionCopy } from '../../components/reader/useReaderSelectionCopy'
import { PhoneIcon } from './LabPhoneCard'
import { useReaderText } from '../../i18n/useReaderCopy'
import type { ReaderCopyKey } from '../../i18n/readerCopy'
import './marginPhone.css'

export type PhoneMoreId = 'define' | 'factcheck' | 'counterpoint' | 'quiz' | 'copy'
/** The margin reader's ••• on a phone (margin.js MORE_ROWS, names only); Related is a PDF's alone. */
// No Define: a word is defined by a single tap on it (Anders, 30 Oct 2026).
export const PHONE_MORE_ROWS: [PhoneMoreId, string][] = [['factcheck', 'Evaluate'], ['counterpoint', 'Counterpoint'], ['quiz', 'Quiz me'], ['copy', 'Copy']]

/** The part of the window the reader can see (above the software keyboard), in layout coordinates. */
function visibleWindow(): { top: number; bottom: number; width: number } {
  const viewport = window.visualViewport
  const top = viewport ? Math.max(0, viewport.offsetTop) : 0
  return { top, bottom: viewport ? top + viewport.height : window.innerHeight, width: viewport?.width || window.innerWidth }
}

/** The gap between the bar and its ••• menu, and the least room the menu keeps from a window edge. */
const MORE_GAP_PX = 8
const MORE_EDGE_PX = 10

/**
 * Where the ••• menu goes, relative to the bar: its left edge under the •••, moved in to stay whole inside the
 * window; below the bar when it fits there, else above it when it fits, else on the side with more room.
 */
export function phoneMorePlace(
  bar: { left: number; top: number; bottom: number },
  button: { left: number },
  menu: { width: number; height: number },
  view: { top: number; bottom: number; width: number },
): { left: number; above: boolean } {
  const lowest = view.width - MORE_EDGE_PX - menu.width
  const left = Math.max(MORE_EDGE_PX, Math.min(lowest, button.left)) - bar.left
  const below = view.bottom - MORE_EDGE_PX - (bar.bottom + MORE_GAP_PX)
  const above = bar.top - MORE_GAP_PX - (view.top + MORE_EDGE_PX)
  return { left: Math.round(left), above: below < menu.height && (above >= menu.height || above > below) }
}

/** The least room the bar keeps from a side of the window. */
const BAR_EDGE_PX = 10

/**
 * Where the bar goes across the window: only as wide as its buttons, its tip (the selection's start, kept
 * 26px in from a side) about 30px in from the bar's left, moved in to stay whole inside the window.
 */
export function phoneBarLeft(tipX: number, barWidth: number, viewWidth: number): { left: number; tip: number } {
  const x = Math.max(26, Math.min(viewWidth - 26, tipX))
  const left = Math.max(BAR_EDGE_PX, Math.min(viewWidth - BAR_EDGE_PX - barWidth, x - 30))
  return { left: Math.floor(left), tip: Math.round(x - Math.floor(left)) }
}

/**
 * On an e-ink panel the tip points at the middle of the selection's line next to the bar: the last line when the
 * bar is below, the first when it is above, so the bar reads as part of the words it acts on.
 */
export function panelBarTip(boxes: ReadonlyArray<{ left: number; right: number; top: number; bottom: number }>, below: boolean): number {
  const edge = below ? Math.max(...boxes.map(box => box.bottom)) : Math.min(...boxes.map(box => box.top))
  const line = boxes.filter(box => below ? Math.abs(box.bottom - edge) < 2 : Math.abs(box.top - edge) < 2)
  return (Math.min(...line.map(box => box.left)) + Math.max(...line.map(box => box.right))) / 2
}

/**
 * An e-ink panel shows three greys, not five colours (Anders, 2 Dec 2026): light (gold, and sage drawn the same),
 * mid (rose, and sky) and dark (lavender). The colour menu offers those three, and choosing one writes gold, rose or
 * lavender, so the highlight keeps a real colour on a phone. A saved sage or sky shows as its grey's choice.
 */
export const PANEL_INKS: ReadonlyArray<{ key: HighlightColor; label: string }> = [
  { key: 'gold', label: 'Light grey' }, { key: 'rose', label: 'Mid grey' }, { key: 'lavender', label: 'Dark grey' },
]
export function panelInk(color: HighlightColor): HighlightColor {
  return color === 'sage' ? 'gold' : color === 'sky' ? 'rose' : color
}
function onEinkPanel(): boolean {
  return typeof document !== 'undefined' && document.documentElement.getAttribute('data-eink-panel') === 'true'
}

/** The page's text on an e-ink panel: every line the bar must keep clear of. */
const PANEL_TEXT = '.lab .lab-passage .lab-hearing-word, .lab .lab-passage-headline, .lab .lab-book-opening-title, .lab .lab-book-opening-author, .lab .lab-first-hint-line'
type Band = { top: number; bottom: number }
/** Text boxes merged into visual lines (rows), top to bottom. */
export function textRows(rects: ReadonlyArray<{ top: number; bottom: number; width: number; height: number }>): Band[] {
  const rows: Band[] = []
  for (const r of rects.filter(r => r.width > 0 && r.height > 0).map(r => ({ top: r.top, bottom: r.bottom })).sort((a, b) => a.top - b.top)) {
    const last = rows[rows.length - 1]
    if (last && r.top < last.bottom - 1) last.bottom = Math.max(last.bottom, r.bottom)
    else rows.push({ ...r })
  }
  return rows
}
/**
 * Where the panel's bar goes: the free band (between two text lines, or the margin above the first line or below the
 * last) nearest the selection that holds the bar, above the selection first. In a band next to the selection the bar
 * sits 6px from the words and keeps its pointer (adjacent); in a farther band it is centred there without one.
 */
export function panelBarPlace(sel: Band, lines: ReadonlyArray<Band>, height: number, viewHeight: number): { top: number; below: boolean; adjacent: boolean; edge?: boolean } {
  const GAP = 6, EDGE = 4
  const bands: Band[] = []
  let from = EDGE
  for (const line of lines) { if (line.top > from) bands.push({ top: from, bottom: line.top }); from = Math.max(from, line.bottom) }
  bands.push({ top: from, bottom: viewHeight - EDGE })
  const fits = bands.filter(band => band.bottom - band.top >= height + 2)
  const above = fits.filter(band => band.bottom <= sel.top + 1).sort((a, b) => b.bottom - a.bottom)[0]
  const below = fits.filter(band => band.top >= sel.bottom - 1).sort((a, b) => a.top - b.top)[0]
  const distance = (band: Band | undefined, isAbove: boolean) => !band ? Infinity : isAbove ? sel.top - band.bottom : band.top - sel.bottom
  const useAbove = distance(above, true) <= distance(below, false)
  const band = useAbove ? above : below
  if (!band) return { top: Math.max(EDGE, sel.top - GAP - height), below: false, adjacent: true }
  const adjacent = useAbove ? sel.top - band.bottom < 8 : band.top - sel.bottom < 8
  // The margin above the first line or below the last (the running head or page foot steps aside there).
  const edge = band === bands[0] || band === bands[bands.length - 1]
  const room = band.bottom - band.top - height
  if (adjacent) {
    const gap = Math.min(GAP, Math.max(1, room))
    return { top: useAbove ? band.bottom - gap - height : band.top + gap, below: !useAbove, adjacent, edge }
  }
  return { top: band.top + Math.round(room / 2), below: !useAbove, adjacent, edge }
}

const LAST_COLOR_KEY = 'tinct-highlight-color'
export function lastHighlightColor(): HighlightColor {
  try { const saved = localStorage.getItem(LAST_COLOR_KEY); return HIGHLIGHT_COLORS.find(c => c.key === saved)?.key ?? 'gold' } catch { return 'gold' }
}
function rememberColor(color: HighlightColor) {
  try { localStorage.setItem(LAST_COLOR_KEY, color) } catch { /* private mode */ }
}

export interface LabPhoneBarProps {
  /** The selected words (copy, and where the bar sits). */
  text: string
  /** The selected passage is highlighted. A fresh save keeps its icon until the next press opens colours. */
  existingColor?: HighlightColor
  noted?: boolean
  /** Where the press ended, used only when no selected word is painted. */
  fallbackY: number
  /** PDF text-layer selections provide a native rect rather than painted lab-hearing-word nodes. */
  fallbackX?: number
  onAsk: () => void
  onExplain: () => void
  onSimplify: () => void
  onMore: (id: PhoneMoreId) => void
  onHighlight: (color: HighlightColor) => void
  onNote: () => void
  onRemove: () => void
  /** A reader's own PDF text can return to the page containing this selection. */
  onShowPage?: () => void
  /** Keep Define in •••: the original-pages PDF view, where a tap does not define a word. */
  withDefine?: boolean
  onDismiss: () => void
  /** Listen from here: the voice starts at the selection (an own PDF's original pages, while it can be read aloud). */
  onListen?: () => void
}

/**
 * The phone's selection bar (the margin reader's `.mr-pbar`): dark, only as
 * wide as its buttons and placed at the selection, 12px below the selection's last line (above
 * its first line when there is no room), its tip at the selection. Ask ·
 * Explain · Simplify · ••• · highlight · note; a highlight shows Ask · Explain,
 * its colours, its note and ✕ (remove it).
 */
export function LabPhoneBar(props: LabPhoneBarProps) {
  const { text, existingColor, noted = false, fallbackY } = props
  const ref = useRef<HTMLDivElement | null>(null)
  const [moreOpen, setMoreOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(!!existingColor)
  // A newly applied mark keeps the same toolbar; only its next highlighter
  // press opens colours. Opening a different saved mark may show them directly.
  useEffect(() => { setPaletteOpen(!!existingColor) }, [text, props.fallbackX, fallbackY])
  const [place, setPlace] = useState<{ top: number; left: number; tip: number; below: boolean; adjacent?: boolean; edge?: boolean } | null>(null)
  useReaderSelectionCopy(text)
  useLayoutEffect(() => {
    const at = () => {
      const boxes = Array.from(document.querySelectorAll('.lab .lab-passage .lab-hearing-word.is-selecting'))
        .flatMap(node => Array.from(node.getClientRects()))
        .filter(box => box.width && box.height && box.bottom > 0 && box.top < window.innerHeight)
      const header = document.querySelector('.lab-header')?.getBoundingClientRect().bottom ?? 60
      const height = ref.current?.offsetHeight || 48
      const top = boxes.length ? Math.min(...boxes.map(box => box.top)) : fallbackY
      const bottom = boxes.length ? Math.max(...boxes.map(box => box.bottom)) : fallbackY
      const first = boxes[0]
      const low = window.innerHeight - 16
      // An e-ink panel (Anders, 2 Dec 2026: the bar sat away from the words on a Boox): the bar points at the
      // selection's nearest line (its last line below it, its first line above it), 6px from the words.
      const panel = document.documentElement.getAttribute('data-eink-panel') === 'true'
      if (panel && boxes.length) {
        // Round 6 (Anders): on a panel the bar never covers a line of text. It goes in the nearest free band
        // between text lines (above the selection first), else in the margin above or below the text block.
        // Only text on this page: a paginated chapter keeps its other pages' lines beside the window.
        const onPage = (r: DOMRect) => r.right > 0 && r.left < window.innerWidth && r.bottom > 0 && r.top < window.innerHeight
        const lines = textRows(Array.from(document.querySelectorAll(PANEL_TEXT)).flatMap(node => Array.from(node.getClientRects())).filter(onPage))
        const spot = panelBarPlace({ top, bottom }, lines, height, window.innerHeight)
        const tip = panelBarTip(boxes, spot.below)
        // Round 7 (Anders): the bar keeps its own width everywhere, the page margins included, and sits over the words.
        const across = phoneBarLeft(tip, Math.ceil(ref.current?.getBoundingClientRect().width || 0), window.innerWidth)
        setPlace({ top: spot.top, ...across, below: spot.below, adjacent: spot.adjacent, edge: spot.edge })
        return
      }
      const gap = 12
      const below = bottom + gap + height <= low || top - gap - height < header + 8
      const tip = first ? first.left + Math.min(first.width / 2, 24) : props.fallbackX ?? window.innerWidth / 2
      const across = phoneBarLeft(tip, Math.ceil(ref.current?.getBoundingClientRect().width || 0), window.innerWidth)
      setPlace({ top: below ? Math.min(low - height, bottom + gap) : Math.max(header + 8, top - gap - height), ...across, below })
    }
    at()
    window.addEventListener('resize', at)
    return () => window.removeEventListener('resize', at)
  }, [text, existingColor, fallbackY, props.fallbackX])
  // The ••• menu: as wide as its longest name, under the ••• when it fits below the bar, else above it, and
  // never past an edge of the visible window.
  const moreRef = useRef<HTMLDivElement | null>(null)
  const [morePlace, setMorePlace] = useState<{ left: number; above: boolean } | null>(null)
  useLayoutEffect(() => {
    if (!moreOpen) { setMorePlace(null); return }
    const at = () => {
      const bar = ref.current, menu = moreRef.current
      const button = bar?.querySelector('[data-testid="lab-pbar-more"]')
      if (!bar || !menu || !button) return
      setMorePlace(phoneMorePlace(bar.getBoundingClientRect(), button.getBoundingClientRect(), { width: menu.offsetWidth, height: menu.offsetHeight }, visibleWindow()))
    }
    at()
    window.addEventListener('resize', at)
    window.visualViewport?.addEventListener('resize', at)
    return () => { window.removeEventListener('resize', at); window.visualViewport?.removeEventListener('resize', at) }
  }, [moreOpen, place])
  const dismissRef = useRef(props.onDismiss)
  dismissRef.current = props.onDismiss
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      const target = event.target as Element | null
      if (target && ref.current?.contains(target)) return
      if (target?.closest?.('.lab-v2-sheet-layer, [aria-modal="true"]')) { dismissRef.current(); return }
      // The first outside press only dismisses: it never selects, turns a page or opens a word.
      consumeDismissGesture(event)
      dismissRef.current()
    }
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); dismissRef.current() } }
    window.addEventListener('pointerdown', outside, { capture: true, passive: false })
    window.addEventListener('keydown', onKey, true)
    return () => { window.removeEventListener('pointerdown', outside, true); window.removeEventListener('keydown', onKey, true) }
  }, [])
  const panel = onEinkPanel()
  const current = HIGHLIGHT_COLORS.find(color => color.key === (existingColor ?? (panel ? panelInk(lastHighlightColor()) : lastHighlightColor()))) ?? HIGHLIGHT_COLORS[0]
  // The bar's words in the reader's interface language (i18n/readerCopy.ts); the names above stay the English column.
  const t = useReaderText()
  const noteLabel = t(noted ? 'bar.editNote' : 'bar.addNote')
  const swatches = panel
    ? PANEL_INKS.map(ink => ({ key: ink.key, label: ink.label, hex: HIGHLIGHT_COLORS.find(color => color.key === ink.key)?.hex ?? '', pressed: !!existingColor && panelInk(existingColor) === ink.key }))
    : HIGHLIGHT_COLORS.map(color => ({ key: color.key, label: t(`color.${color.key}`), hex: color.hex, pressed: color.key === existingColor }))
  const keep = (event: React.PointerEvent | React.MouseEvent) => event.preventDefault()
  const sep = <span className="lab-pbar-sep" aria-hidden="true" />
  return (
    <div
      ref={ref}
      className={`lab-pbar${place?.below === false ? ' is-above' : ''}${place?.adjacent === false ? ' is-away' : ''}${place?.edge ? ' is-edge' : ''}`}
      data-testid="lab-phone-bar"
      data-state={existingColor && paletteOpen ? 'existing' : 'menu'}
      role="toolbar"
      aria-label={t('bar.selection')}
      style={{ top: place?.top ?? -999, left: place?.left ?? 10, ['--tip' as string]: `${place?.tip ?? 0}px` }}
      onPointerDown={keep}
      onMouseDown={keep}
    >
      {existingColor && paletteOpen ? (
        <>
          <button type="button" className="lab-pbar-item is-text" data-testid="lab-pbar-ask" onClick={props.onAsk}>{t('bar.ask')}</button>
          <button type="button" className="lab-pbar-item is-text" data-testid="lab-pbar-explain" onClick={props.onExplain}>{t('bar.explain')}</button>
          {sep}
          {swatches.map(color => (
            <button key={color.key} type="button" className="lab-pbar-swatch" data-testid={`lab-pbar-color-${color.key}`} aria-label={color.label}
              aria-pressed={color.pressed} style={{ background: color.hex }}
              onClick={() => { rememberColor(color.key); props.onHighlight(color.key) }} />
          ))}
          {sep}
          <button type="button" className="lab-pbar-item" data-testid="lab-pbar-note" aria-label={noteLabel} onClick={props.onNote}><PhoneIcon name="note" /></button>
          {props.onShowPage && <button type="button" className="lab-pbar-item" data-testid="lab-pbar-more" aria-label={t('bar.more')} aria-haspopup="menu" aria-expanded={moreOpen} onClick={() => setMoreOpen(open => !open)}><PhoneIcon name="more" /></button>}
          <button type="button" className="lab-pbar-item" data-testid="lab-pbar-remove" aria-label={t('bar.removeHighlight')} title={t('bar.removeHighlight')} onClick={props.onRemove}><PhoneIcon name="close" /></button>
        </>
      ) : (
        <>
          {props.onListen && <><button type="button" className="lab-pbar-item" data-testid="lab-pbar-listen" aria-label={t('bar.listen')} title={t('bar.listen')} onClick={props.onListen}><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.6v8.8L10.2 6z" fill="currentColor" /></svg></button>{sep}</>}
          <button type="button" className="lab-pbar-item is-ask" data-testid="lab-pbar-ask" onClick={props.onAsk}>{t('bar.ask')}</button>
          <button type="button" className="lab-pbar-item is-text" data-testid="lab-pbar-explain" onClick={props.onExplain}>{t('bar.explain')}</button>
          <button type="button" className="lab-pbar-item is-text" data-testid="lab-pbar-simplify" onClick={props.onSimplify}>{t('bar.simplify')}</button>
          <button type="button" className="lab-pbar-item" data-testid="lab-pbar-more" aria-label={t('bar.more')} aria-haspopup="menu" aria-expanded={moreOpen} onClick={() => setMoreOpen(open => !open)}><PhoneIcon name="more" /></button>
          {sep}
          <button type="button" className="lab-pbar-item is-hl" data-testid="lab-pbar-highlight" aria-label={t('bar.highlightIn', { color: t(`color.${current.key}`) })}
            onClick={() => { if (existingColor) setPaletteOpen(true); else { rememberColor(current.key); props.onHighlight(current.key) } }}>
            <span className="lab-pbar-hl"><PhoneIcon name="highlight" /><span className="lab-pbar-dot" style={{ background: current.hex }} /></span>
          </button>
          <button type="button" className="lab-pbar-item" data-testid="lab-pbar-note" aria-label={noteLabel} onClick={props.onNote}><PhoneIcon name="note" /></button>
        </>
      )}
      {moreOpen && (!(existingColor && paletteOpen) || props.onShowPage) && (
        <div ref={moreRef} className={`lab-pmore${morePlace?.above ? ' is-above' : ''}`} role="menu" data-testid="lab-phone-more"
          style={{ left: morePlace?.left ?? 0, visibility: morePlace ? undefined : 'hidden' }}>
          {!existingColor && (props.withDefine ? [['define', 'Define'] as [PhoneMoreId, string], ...PHONE_MORE_ROWS] : PHONE_MORE_ROWS).map(([id]) => (
            <button key={id} type="button" role="menuitem" data-testid={`lab-pmore-${id}`} onClick={() => { setMoreOpen(false); props.onMore(id) }}>{t(`more.${id}` as ReaderCopyKey)}</button>
          ))}
          {props.onShowPage && <button type="button" role="menuitem" data-testid="lab-pmore-page" onClick={() => { setMoreOpen(false); props.onShowPage?.() }}>{t('more.page')}</button>}
        </div>
      )}
    </div>
  )
}
