import { scrollOrigin } from '../core/nrScrollOrigin'
/**
 * The notes column of the margin reader and of the phone held sideways (DESIGN-RULES.md 6.4, 5.5; INTERACTION.md
 * R-107, R-108; frames F018, F026, F027): beside the sheet, each saved note and AI card closed to its number, its kind
 * and its first words, level with its passage. Yours gold and in italic, the AI's pale and on one line. Numbered from 1
 * in each chapter in reading order, yours and the AI's in one sequence (numberMarks). A click opens the card.
 *
 * Where (measurements.md "Margin reader"): the column starts 30px right of the sheet and is 300px wide (narrower when the
 * window is: it keeps 22px from the window's edge); a closed note's top is its passage's first line box top − 2px; its
 * number hangs 24px left of the column; its text starts 16px inside. A note that would overlap the one above moves down.
 *
 * Owner feedback 18 Dec 2026 (the margin reader):
 * - "for notes don't collapse them by default but keep them expanded, but allow users to collapse them": your note is
 *   drawn in full, with its lists and emphasis; the small mark beside its label folds it to its first words and opens
 *   it again. The fold is kept with the note, in the reader's account ("we should definitely remember those per
 *   account"); what an earlier build kept on this device (`tinct-nr-notes-folded`) is moved into the notes once and
 *   forgotten. Only an own book's notes still keep it on the device (their stored record takes no new field).
 * - "when you scroll up in margin, the cards 'appear in a blink', they should always be there, feel printed": the
 *   column is laid out in the same frame the text is (when a chapter of the scroll is painted or changes its height),
 *   never a frame or a render later, and in one pass over the paragraphs.
 * - "the underlines to only be there if you highlight the card, not by default": an AI passage's underline is drawn
 *   while its line here is pointed at or has the focus (`data-nr-lit` on its words), or its card is open.
 * - A bin on an AI line removes its card, as a note's bin removes the note (no question asked; the line of undo).
 */
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { startNoteDrag, type NoteDropLine } from './noteDrag'
import { noteHtml } from '../../notes/noteMarkdown'
import { useReaderText } from '../../../i18n/useReaderCopy'
import type { ReaderCopyKey } from '../../../i18n/readerCopy'

export interface NrMarginNoteItem {
  id: string
  kind: 'note' | 'ai'
  number: number
  /** "your note", or the AI card's kind ("explain", "ask" …). */
  label: string
  text: string
  chapterNumber: number
  paragraphIndex: number
  fromWord: number
  /** Where the passage ends (the last word exclusive): an AI line lights its passage's underline. */
  endParagraphIndex?: number
  toWord?: number
  /** Your note, folded to one line: kept with the note in the reader's account (labHighlights `folded`). */
  folded?: boolean
  /** The note keeps its own fold (a catalogue book's note). An own book's note cannot: its fold stays on this device. */
  keepsFold?: boolean
}

const FOLDED_KEY = 'tinct-nr-notes-folded'
function readFolded(): Set<string> {
  try { const list = JSON.parse(localStorage.getItem(FOLDED_KEY) || '[]'); return new Set(Array.isArray(list) ? list.filter(id => typeof id === 'string') : []) } catch { return new Set() }
}

/** The paragraphs of the text now in the page, by chapter and number: one pass, however many notes there are. */
function paragraphsNow(): Map<string, HTMLElement[]> {
  const out = new Map<string, HTMLElement[]>()
  // Joined verses share one painted paragraph, but their saved anchors and
  // word indices still belong to separate source paragraphs. Index each run.
  for (const el of document.querySelectorAll<HTMLElement>('[data-testid="nr-paragraph"], [data-testid="nr-paragraph"] > .lab-prose-join')) {
    const chapter = el.dataset.chapter ?? el.parentElement?.dataset.chapter
    const paragraph = el.dataset.paragraph ?? el.querySelector<HTMLElement>('[data-paragraph-index]')?.dataset.paragraphIndex
    if (chapter == null || paragraph == null) continue
    const key = `${chapter}:${paragraph}`
    const list = out.get(key)
    if (list) list.push(el); else out.set(key, [el])
  }
  return out
}
const wordIn = (paragraphs: Map<string, HTMLElement[]>, chapter: number, paragraph: number, word: number): HTMLElement | null => {
  for (const el of paragraphs.get(`${chapter}:${paragraph}`) ?? []) {
    const found = Array.from(el.querySelectorAll<HTMLElement>(`[data-testid="lab-word"][data-paragraph-index="${paragraph}"][data-word-index="${word}"]`)).find(item => item.getClientRects().length)
    if (found) return found
  }
  return null
}

/** Light, or put out, the underline of an AI line's passage: its words and the spaces between them (LabPassage). */
export function nrLightPassage(item: Pick<NrMarginNoteItem, 'kind' | 'chapterNumber' | 'paragraphIndex' | 'fromWord' | 'endParagraphIndex' | 'toWord'> | undefined, on: boolean) { light(item as NrMarginNoteItem, on) }
function light(item: NrMarginNoteItem, on: boolean) {
  if (!on) { document.querySelectorAll('[data-nr-lit]').forEach(el => el.removeAttribute('data-nr-lit')); return }
  if (item.kind !== 'ai' || item.endParagraphIndex == null || item.toWord == null) return
  const paragraphs = paragraphsNow()
  const first = wordIn(paragraphs, item.chapterNumber, item.paragraphIndex, item.fromWord)
  const last = wordIn(paragraphs, item.chapterNumber, item.endParagraphIndex, Math.max(item.endParagraphIndex === item.paragraphIndex ? item.fromWord : 0, item.toWord - 1))
  if (!first || !last) return
  for (let p = item.paragraphIndex; p <= item.endParagraphIndex; p++) {
    for (const paragraph of paragraphs.get(`${item.chapterNumber}:${p}`) ?? []) {
      for (const el of paragraph.querySelectorAll('[data-nr-ai], .nr-ai-first')) {
        const afterFirst = el === first || first.contains(el) || !!(first.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)
        const beforeLast = el === last || last.contains(el) || !!(last.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING)
        if (afterFirst && beforeLast) el.setAttribute('data-nr-lit', '')
      }
    }
  }
}

interface Placed { top: number; left: number; width: number; height: number }
interface Box { top: number; bottom: number; left: number; right: number }

/** The card standing open in the column: an AI card, or your note's. */
const OPEN_CARD = '.lab[data-new-reader="1"] :is(.nr-card.is-column, .nr-note-card.is-margin)'

const openCard = (): HTMLElement | undefined => Array.from(document.querySelectorAll<HTMLElement>(OPEN_CARD)).find(el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden')

function openCardBox(scrollHost: HTMLElement | null): Box | null {
  const card = openCard()
  if (!card) return null
  const r = card.getBoundingClientRect()
  if (scrollHost) {
    const h = scrollHost.getBoundingClientRect()
    const dx = scrollHost.scrollLeft - h.left
    const dy = scrollHost.scrollTop - scrollOrigin(scrollHost)
    return { top: r.top + dy, bottom: r.bottom + dy, left: r.left + dx, right: r.right + dx }
  }
  return { top: r.top, bottom: r.bottom, left: r.left, right: r.right }
}

function sameBox(next: Box | null) {
  return (current: Box | null) => current && next && Math.abs(current.top - next.top) < .5 && Math.abs(current.bottom - next.bottom) < .5
    && Math.abs(current.left - next.left) < .5 && Math.abs(current.right - next.right) < .5 ? current : !current && !next ? current : next
}

const GAP = 8

/**
 * Where each closed note stands. An open card keeps the place it opened in, and the closed ones make room: those above
 * its line move up, those below move down, and are back when it closes (Anders, 24 Dec 2026: "an open note should then
 * push down / up the unopened one"). The open card's own closed line takes no room.
 */
function place(items: readonly NrMarginNoteItem[], heights: Map<string, number>, scrollHost: HTMLElement | null, fallback = 40, open: { id?: string | null; box: Box | null; above: Set<string> | null } = { box: null, above: null }, inset = false): Map<string, Placed> {
  const out = new Map<string, Placed>()
  const hostBox = scrollHost?.getBoundingClientRect() ?? null
  const dx = scrollHost && hostBox ? scrollHost.scrollLeft - hostBox.left : 0
  const dy = scrollHost && hostBox ? scrollHost.scrollTop - scrollOrigin(scrollHost) : 0
  let floor = -Infinity
  const { box } = open, openAt = box ? items.findIndex(item => item.id === open.id) : -1
  const above: { id: string; at: Placed }[] = []
  let passed = false
  const paragraphs = paragraphsNow()
  for (const [index, item] of items.entries()) {
    const word = wordIn(paragraphs, item.chapterNumber, item.paragraphIndex, item.fromWord)
    if (!word) continue
    const line = word.getClientRects()[0]
    const sheet = word.closest<HTMLElement>('[data-testid="nr-sheet"]')?.getBoundingClientRect()
      ?? word.closest<HTMLElement>('[data-testid="nr-text"]')?.getBoundingClientRect()
    if (!sheet) continue
    const viewLeft = inset ? sheet.right - 36 : sheet.right + 30
    // Full width to 24px from the window's right edge (owner ruling, Anders, 14 Dec 2026).
    const width = Math.max(0, window.innerWidth - 24 - viewLeft)
    const own = line.top + dy - 2
    const left = viewLeft + dx
    const height = heights.get(item.id) ?? fallback
    if (index === openAt) { out.set(item.id, { top: own, left, width, height }); continue }
    // Before the open card: by the reading order, or for a new card, not yet in it, by the line.
    // Decided once for a card: nothing changes sides while it is read (its own line joins the list when it is saved).
    const before = !!box && (open.above ? open.above.has(item.id) : openAt >= 0 ? index < openAt : own + 6 < box.top)
    if (box && !before && !passed) { passed = true; floor = Math.max(floor, box.bottom + GAP) }
    const at = { top: Math.max(own, floor), left, width, height }
    out.set(item.id, at)
    if (before) above.push({ id: item.id, at })
    floor = at.top + height + GAP
  }
  let ceiling = box ? box.top - GAP : Infinity
  if (box && !open.above) open.above = new Set(above.map(item => item.id))
  for (const { at } of above.reverse()) {
    if (at.top + at.height <= ceiling) break
    at.top = ceiling - at.height
    ceiling = at.top - GAP
  }
  return out
}

/** `bare`: the phone held sideways has room for the numbers only (F026, F027): each number level with its passage,
 * 30px right of the sheet. */
export function NrMarginNotes({ items, onOpen, openId, openNew = false, bare = false, inset = false, onMove, onRemove, onFold }: { items: readonly NrMarginNoteItem[]; onOpen: (id: string) => void; openId?: string | null; /** S4: the open card is a new AI card, not one opened again (F096). */ openNew?: boolean; bare?: boolean; inset?: boolean
  /** Your note dragged by its line (or its number, sideways) and let go over another line of the text (noteDrag). */
  onMove?: (id: string, line: NoteDropLine) => void
  /** An AI line's bin: its card is removed. */
  onRemove?: (id: string) => void
  /** Your note folded or opened again: kept with the note (an item with `keepsFold`). */
  onFold?: (id: string, folded: boolean) => void }) {
  const t = useReaderText()
  // The note itself is carried with the pointer, down and up its column (noteDrag).
  const drag = (item: NrMarginNoteItem) => onMove && item.kind === 'note'
    ? (event: ReactPointerEvent<HTMLElement>) => startNoteDrag(event.nativeEvent, { chapterNumber: item.chapterNumber, onDrop: line => onMove(item.id, line), carry: event.currentTarget, axis: bare ? undefined : 'y' })
    : undefined
  // On this device: an own book's folds, and what an earlier build kept here until it is moved into the notes.
  const [local, setLocal] = useState(readFolded)
  const keepLocal = (next: Set<string>) => {
    try { if (next.size) localStorage.setItem(FOLDED_KEY, JSON.stringify([...next].slice(-400))); else localStorage.removeItem(FOLDED_KEY) } catch { /* kept for this visit only */ }
    return next
  }
  const inNote = (item: NrMarginNoteItem) => !!item.keepsFold && !!onFold
  const folded = { has: (id: string) => { const item = items.find(entry => entry.id === id); return !!item && (inNote(item) ? !!item.folded || local.has(id) : local.has(id)) } }
  const fold = (id: string) => {
    const item = items.find(entry => entry.id === id)
    if (item && inNote(item)) { onFold!(id, !folded.has(id)); if (local.has(id)) setLocal(current => { const next = new Set(current); next.delete(id); return keepLocal(next) }); return }
    setLocal(current => { const next = new Set(current); if (!next.delete(id)) next.add(id); return keepLocal(next) })
  }
  // Once: the folds an earlier build kept on this device go into their notes, and are forgotten here.
  const moved = items.filter(item => inNote(item) && local.has(item.id)).map(item => item.id).join(',')
  useEffect(() => {
    if (!moved) return
    const ids = moved.split(',')
    for (const id of ids) if (!items.find(item => item.id === id)?.folded) onFold?.(id, true)
    setLocal(current => { const next = new Set(current); ids.forEach(id => next.delete(id)); return keepLocal(next) })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moved])
  useLayoutEffect(() => () => light(items[0], false), []) // eslint-disable-line react-hooks/exhaustive-deps
  // Portal into .continuous-reader on desktop margin reader so notes scroll natively 1:1 with the text (zero jumpiness;
  // owner report, Anders, 14 Dec 2026). Sideways phone (`bare`) stays viewport-fixed.
  const findHost = () => (!bare || inset) && typeof document !== 'undefined'
    ? document.querySelector<HTMLElement>('.lab[data-new-reader="1"] .lab-page-wrap[data-nr-surface] .continuous-reader') : null
  const [scrollHost, setScrollHost] = useState<HTMLElement | null>(findHost)
  // The column can mount in the same commit as the scroller (two-page → margin reader): it is not in the document while
  // this renders, so look again once it is, and whenever the scroller is replaced. Without it the column stayed a fixed
  // layer over the page and painted over the open note's card (one-shot P, Anders 16 Dec 2026: "weird double action on
  // notes").
  useLayoutEffect(() => {
    const next = findHost()
    if (next !== scrollHost) setScrollHost(next)
  })
  const [placed, setPlaced] = useState<Map<string, Placed>>(new Map())
  // The AI card open in the column (S4, rule 6.6) is drawn in the page's layer, under this column: a note it covers
  // would paint over it and take the clicks meant for it (read-through 10 Dec 2026, bug 1: its × could not be clicked).
  const [cover, setCover] = useState<Box | null>(null)
  const key = items.map(item => `${item.id}:${item.number}:${item.chapterNumber}:${item.paragraphIndex}:${item.fromWord}:${item.text.length}:${folded.has(item.id) ? 1 : 0}`).join(',')
  const column = useRef<HTMLDivElement>(null)
  /** The open card, and which notes stand above it. */
  const sides = useRef<{ card: Element; above: Set<string> } | null>(null)
  useLayoutEffect(() => {
    let frame = 0
    const measure = () => {
      frame = 0
      const heights = new Map<string, number>()
      for (const el of column.current?.querySelectorAll<HTMLElement>('[data-testid="nr-margin-note"]') ?? []) heights.set(el.dataset.anchor ?? '', el.offsetHeight)
      const box = bare ? null : openCardBox(scrollHost)
      const card = box ? openCard() ?? null : null
      const open = { id: openId, box, above: card && sides.current?.card === card ? sides.current.above : null }
      const got = place(items, heights, scrollHost, inset ? 24 : bare ? 6 : 40, open, inset)
      sides.current = card && open.above ? { card, above: open.above } : null
      setPlaced(current => {
        if (current.size === got.size && [...got].every(([id, at]) => { const was = current.get(id); return was && Math.abs(was.top - at.top) < .5 && Math.abs(was.left - at.left) < .5 && Math.abs(was.width - at.width) < .5 && Math.abs(was.height - at.height) < .5 })) return current
        return got
      })
      setCover(sameBox(openCardBox(scrollHost)))
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure) }
    // With the text, in its frame: a chapter of the scroll painted, released or grown moves every line under it, and
    // the notes move in that same frame (an observer's callback runs after layout and before the frame is painted).
    let inFrame = false
    const withText = () => { if (inFrame) return; inFrame = true; try { flushSync(measure) } finally { inFrame = false } }
    measure()
    const late = window.setTimeout(schedule, 150)
    // Only chase scroll when viewport-fixed (not portaled into scrollHost); inside scrollHost notes ride native scroll!
    if (!scrollHost) document.addEventListener('scroll', schedule, { capture: true, passive: true })
    window.addEventListener('resize', schedule)
    document.fonts?.addEventListener?.('loadingdone', schedule)
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(withText) : null
    // The scroll's chapters come and go, and are painted in place (a placeholder of the same height becomes text).
    const chapters = scrollHost && typeof MutationObserver === 'function' ? new MutationObserver(() => { watch(); withText() }) : null
    const watched = new Set<Element>()
    const watch = () => {
      document.querySelectorAll('[data-testid="nr-text"], [data-testid="nr-sheet"], .book-scroll-chapter').forEach(el => {
        if (watched.has(el)) return
        watched.add(el)
        observer?.observe(el)
        if (el.classList.contains('book-scroll-chapter')) chapters?.observe(el, { attributes: true, attributeFilter: ['data-book-scroll-painted', 'class'] })
      })
      for (const el of watched) if (!el.isConnected) { watched.delete(el); observer?.unobserve(el) }
    }
    watch()
    // The open card, in the frame it is drawn, grows (an answer, a longer note) or goes.
    let card: Element | null = null
    const beside = scrollHost && typeof MutationObserver === 'function' ? new MutationObserver(() => { follow(); withText() }) : null
    const styled = scrollHost && typeof MutationObserver === 'function' ? new MutationObserver(withText) : null
    const follow = () => {
      const now = document.querySelector(OPEN_CARD)
      if (now === card) return
      if (card) observer?.unobserve(card)
      styled?.disconnect()
      card = now
      if (card) { observer?.observe(card); styled?.observe(card, { attributes: true, attributeFilter: ['style', 'class'] }) }
    }
    if (scrollHost) { beside?.observe(scrollHost, { childList: true }); follow() }
    const list = scrollHost?.querySelector('.book-scroll-chapter')?.parentElement
    if (list) chapters?.observe(list, { childList: true })
    return () => {
      chapters?.disconnect(); beside?.disconnect(); styled?.disconnect()
      cancelAnimationFrame(frame); window.clearTimeout(late)
      if (!scrollHost) document.removeEventListener('scroll', schedule, { capture: true })
      window.removeEventListener('resize', schedule)
      document.fonts?.removeEventListener?.('loadingdone', schedule)
      observer?.disconnect()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, scrollHost, openId, bare, inset])
  // While the column is drawn, production's folded rail items give way to it (styles.css).
  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.nrMarginNotes = '1'
    return () => { delete root.dataset.nrMarginNotes }
  }, [])
  // A card opened, grown or closed beside the column (its own renders are not this one's): what it covers, a frame on.
  useLayoutEffect(() => {
    const frame = requestAnimationFrame(() => setCover(sameBox(openCardBox(scrollHost))))
    return () => cancelAnimationFrame(frame)
  })
  const origin = scrollHost ? scrollOrigin(scrollHost) : 0
  const node = (
    // The column moves with the text: a note at the window's edge is cut there as its line is (F018 draws note 5 cut at
    // the foot), so its clipping is designed (COMPARE.md § 9, data-audit).
    <div ref={column} style={scrollHost ? { top: 'var(--nr-scroll-inset, 0px)' } : undefined} className={`nr-margin-notes${scrollHost ? ' is-in-scroll' : ''}`} data-testid="nr-margin-notes" data-audit="clip-ok">
      {items.map(item => {
        const at = placed.get(item.id)
        const covered = !!at && !!cover && openId !== item.id && at.top < cover.bottom && at.top + at.height > cover.top
          && at.left < cover.right && at.left + at.width > cover.left
        const viewTop = at ? (scrollHost ? at.top - scrollHost.scrollTop + origin : at.top) : -9999
        const shown = !!at && viewTop < window.innerHeight && viewTop > -200 && !(openId === item.id && item.kind === 'ai' && openNew) && !covered
        if (bare) return (
          <button type="button" key={item.id} className={`nr-margin-number is-right is-${item.kind === 'note' ? 'mine' : 'ai'}${openId === item.id ? ' is-open' : ''}${openId === item.id && openNew ? ' is-new' : ''}${covered ? ' is-covered' : ''}`}
            data-testid="nr-margin-number" data-number={item.number} data-kind={item.kind} data-compare={shown ? 'anchored' : undefined} data-anchor={item.id}
            aria-label={`${item.label} ${item.number}`} aria-expanded={openId === item.id}
            style={at ? { left: at.left, top: at.top + 7 } : { left: 0, top: -9999, visibility: 'hidden' }}
            onPointerDown={drag(item)} onClick={() => onOpen(item.id)}>{item.number}</button>
        )
        const mine = item.kind === 'note'
        const isFolded = mine && folded.has(item.id)
        const lit = mine ? undefined : { onPointerEnter: () => light(item, true), onPointerLeave: () => light(item, false), onFocus: () => light(item, true), onBlur: () => light(item, false) }
        const tool = mine
          ? <button type="button" className="nr-margin-note-tool is-fold" data-testid="nr-margin-note-fold" aria-expanded={!isFolded} aria-label={t(isFolded ? 'rail.open' : 'rail.minimise')} title={t(isFolded ? 'rail.open' : 'rail.minimise')}
              onClick={() => fold(item.id)}><svg viewBox="0 0 16 16" aria-hidden="true"><path d={isFolded ? 'M4 6.5 8 10.5l4-4' : 'M4 9.5 8 5.5l4 4'} /></svg></button>
          : onRemove ? <button type="button" className="nr-margin-note-tool is-remove" data-testid="nr-margin-note-remove" aria-label={t('nr.sel.remove' as ReaderCopyKey)} title={t('nr.sel.remove' as ReaderCopyKey)}
              onClick={() => { light(item, false); onRemove(item.id) }} {...lit}><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3.5 5h11M7.2 5V3.4h3.6V5M5 5l.8 9.6h6.4L13 5" /></svg></button> : null
        const hidden = !at || covered || (openId === item.id && (mine || openNew))
        return [
          <button type="button" key={item.id} className={`nr-margin-note is-${mine ? 'mine' : 'ai'}${isFolded ? ' is-folded' : ''}${openId === item.id ? ' is-open' : ''}${openId === item.id && openNew ? ' is-new' : ''}${covered ? ' is-covered' : ''}`}
            data-testid="nr-margin-note" data-number={item.number} data-kind={item.kind} data-compare={shown ? 'anchored' : undefined} data-anchor={item.id}
            style={at ? { top: at.top, left: at.left, width: at.width } : { top: -9999, left: 0, width: 300, visibility: 'hidden' }}
            onPointerDown={drag(item)} onClick={() => onOpen(item.id)} {...lit}>
            <span className="nr-margin-note-number" data-testid="nr-margin-number" data-number={item.number} data-kind={item.kind}>{item.number}</span>{' '}
            <span className="nr-margin-note-label">{item.label}</span>{' '}
            {mine && !isFolded
              ? <span className="nr-margin-note-text is-whole" data-testid="nr-margin-note-text" dangerouslySetInnerHTML={{ __html: noteHtml(item.text) }} />
              : <span className="nr-margin-note-text" data-testid="nr-margin-note-text">{item.text}</span>}
          </button>,
          tool && <span key={`${item.id}:tool`} className="nr-margin-note-tools" style={hidden || !at ? { display: 'none' } : { top: at.top, left: at.left + at.width - 24 }}>{tool}</span>,
        ]
      })}
    </div>
  )
  return scrollHost ? createPortal(node, scrollHost) : node
}
