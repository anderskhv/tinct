/**
 * Slice S3's parts of the notes & highlights tab (S2 draws the tab, its filters and its entries; NrContents):
 *
 * - Many entries (NEW-BEHAVIOUR.md N-18; F137, F138): with more than 30 entries the chapters start folded, one row each
 *   (number, italic title, count, ▸) under a count line "300 entries · 10 chapters". A row unfolds (▾) to its first two
 *   entries, then "19 more in this chapter" (a click shows them all).
 * - Removing an entry (R-111, N-29; F137): the bin takes it away at once and leaves "removed · undo" in its place for
 *   4000 ms; undo restores exactly what was removed.
 * - Marks made in another edition (R-115; DATA.md § 6; F139, F140): "3 highlights and 2 notes were made in the original ·
 *   1851 · show them", one line per other edition, most marks first; "show them" lists them.
 */
import { useEffect, useState, type ReactNode } from 'react'
import { useReaderText } from '../../../i18n/useReaderCopy'
import type { ReaderCopyKey } from '../../../i18n/readerCopy'
import { nrDisplayPin } from '../nrDisplayPin'
import { NR_UNDO_MS } from './NrUndoLine'

/** More entries than this and the chapters start folded (N-18). */
export const NR_NOTES_FOLD = 30

export interface NrNotesEntry {
  id: string; chapter: number; kind: string; markId?: string | null
  /** A plain highlight's stored colour: its quote carries the marker. Null for notes and AI cards. */
  color?: string | null
}

/** "removed · undo", in the removed entry's place (F137). */
export function NrRemovedLine({ onUndo, onDone }: { onUndo: () => void; onDone: () => void }) {
  const t = useReaderText()
  useEffect(() => {
    const timer = window.setTimeout(onDone, NR_UNDO_MS)
    return () => window.clearTimeout(timer)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div className="nr-notes-removed" data-testid="nr-notice" data-notice="removed" role="status" aria-live="polite">
      <i>{t('nr.undo.removed' as ReaderCopyKey)}</i><span aria-hidden="true"> · </span>
      <button type="button" data-testid="nr-notice-action" onClick={onUndo}>{t('nr.undo.action' as ReaderCopyKey)}</button>
    </div>
  )
}

/** The page an entry shows ("p. 21"): the display pin's page for its mark on the state page, else the list's. */
export function nrEntryPage(markId: string | null | undefined, fallback: string): string {
  const pinned = markId ? nrDisplayPin()?.markPages?.[markId] : undefined
  return pinned != null ? String(pinned) : fallback
}

export interface NrNotesListProps<E extends NrNotesEntry> {
  currentChapter?: number
  entries: readonly E[]
  /** The chapter's number and name as the contents rows show them. */
  chapterParts: (chapter: number) => { number: string; name: string }
  /** What a chapter's entries are, in words ("2 highlights · 1 note"); their bare number without it. */
  countLine?: (entries: readonly E[]) => string
  /** S2's entry (its quote, note and page). */
  renderEntry: (entry: E) => ReactNode
  /** Remove an entry: returns how to bring it back, or null when it cannot be removed here. */
  onRemove?: (entry: E) => (() => void) | null
  /** The unfolded list S2 draws when there are few entries. */
  renderFlat: (decorate: (entry: E) => ReactNode) => ReactNode
}

/**
 * The list with S3's parts: folded chapters past 30 entries, the bin on each entry and the removed line in its place.
 */
export function NrNotesList<E extends NrNotesEntry>(props: NrNotesListProps<E>) {
  const t = useReaderText()
  const [open, setOpen] = useState<ReadonlySet<number>>(() => new Set(props.currentChapter == null ? [] : [props.currentChapter]))
  const [all, setAll] = useState<ReadonlySet<number>>(new Set())
  const [removed, setRemoved] = useState<{ id: string; chapter: number; index: number; at: number; undo: () => void } | null>(null)
  const { entries } = props

  const decorate = (entry: E) => (
    <div key={entry.id} className="nr-notes-entry" data-color={entry.color ?? undefined}>
      {props.renderEntry(entry)}
      {props.onRemove && <button type="button" className="nr-notes-bin" data-testid="nr-entry-remove" aria-label={t('card.delete')} title={t('card.delete')}
        onClick={() => {
          const chapterEntries = entries.filter(item => item.chapter === entry.chapter)
          const undo = props.onRemove?.(entry)
          if (undo) setRemoved({ id: entry.id, chapter: entry.chapter, index: chapterEntries.findIndex(item => item.id === entry.id), at: Date.now(), undo })
        }}>
        <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3.5 5h11M7.2 5V3.4h3.6V5M5 5l.8 9.6h6.4L13 5" /></svg>
      </button>}
    </div>
  )
  const removedLine = (chapter: number, index: number) => removed && removed.chapter === chapter && removed.index === index
    ? <NrRemovedLine key={`removed:${removed.at}`} onUndo={() => { removed.undo(); setRemoved(null) }} onDone={() => setRemoved(current => current?.at === removed.at ? null : current)} />
    : null

  if (entries.length <= NR_NOTES_FOLD) {
    // Few entries: S2's list, each entry with its bin; the removed line where the entry stood.
    return <>{props.renderFlat(entry => {
      const chapterEntries = entries.filter(item => item.chapter === entry.chapter)
      const index = chapterEntries.findIndex(item => item.id === entry.id)
      return <>{removedLine(entry.chapter, index)}{decorate(entry)}</>
    })}{removed && removed.index >= entries.filter(item => item.chapter === removed.chapter).length && removedLine(removed.chapter, removed.index)}</>
  }

  const chapters: number[] = []
  for (const entry of entries) if (!chapters.includes(entry.chapter)) chapters.push(entry.chapter)
  return <>
    <p className="nr-notes-count" data-testid="nr-notes-count">{t('notes.count' as ReaderCopyKey, { entries: entries.length, chapters: chapters.length })}</p>
    {chapters.map(chapter => {
      const items = entries.filter(entry => entry.chapter === chapter)
      const unfolded = open.has(chapter)
      const shown = all.has(chapter) ? items : items.slice(0, 2)
      const parts = props.chapterParts(chapter)
      const toggle = () => setOpen(current => { const next = new Set(current); if (next.has(chapter)) next.delete(chapter); else next.add(chapter); return next })
      return (
        <section key={chapter} className={`nr-notes-chapter${unfolded ? ' is-open' : ''}`} data-testid="nr-notes-chapter" data-chapter={chapter} aria-expanded={unfolded}>
          <button type="button" className="nr-notes-chapter-row" aria-expanded={unfolded} onClick={toggle}>
            <span className="nr-notes-chapter-no">{parts.number}</span>
            <span className="nr-notes-chapter-title" data-testid="nr-notes-chapter-title">{parts.name}</span>
            <span className="nr-notes-chapter-count" data-testid="nr-notes-chapter-count">{props.countLine ? props.countLine(items) : items.length}</span>
            <span className="nr-notes-chapter-caret" aria-hidden="true">{unfolded ? '▾' : '▸'}</span>
          </button>
          {unfolded && <>
            {shown.map((entry, index) => <div key={entry.id}>{removedLine(chapter, index)}{decorate(entry)}</div>)}
            {removed?.chapter === chapter && removed.index >= shown.length && removed.index <= shown.length && removedLine(chapter, removed.index)}
            {items.length > shown.length && <button type="button" className="nr-notes-more" data-testid="nr-notes-more"
              onClick={() => setAll(current => new Set(current).add(chapter))}>{t('nr.notes.moreInChapter' as ReaderCopyKey, { n: items.length - shown.length })}</button>}
          </>}
        </section>
      )
    })}
  </>
}

export interface NrOtherEditionCount { editionKey: string; name: string; highlights: number; notes: number }

/** The marks of this book made in other editions, counted per edition, most marks first (DATA.md § 6 rule 4). */
export function otherEditionCounts(marks: ReadonlyArray<{ bookId?: string; editionKey?: string; note?: string; kind?: string }>, bookId: string, editionKey: string,
  nameOf: (key: string) => string | null): NrOtherEditionCount[] {
  const by = new Map<string, NrOtherEditionCount>()
  for (const mark of marks) {
    if (mark.bookId !== bookId || !mark.editionKey || mark.editionKey === editionKey || mark.kind === 'chapter') continue
    const name = nameOf(mark.editionKey)
    if (!name) continue
    const row = by.get(mark.editionKey) ?? { editionKey: mark.editionKey, name, highlights: 0, notes: 0 }
    if (mark.note?.trim()) row.notes += 1
    else row.highlights += 1
    by.set(mark.editionKey, row)
  }
  return [...by.values()].sort((a, b) => (b.highlights + b.notes) - (a.highlights + a.notes))
}

/** "3 highlights and 2 notes were made in the original · 1851 · show them" (F139, F140). */
export function NrOtherEditionLines({ counts, onShow }: { counts: readonly NrOtherEditionCount[]; onShow: (editionKey: string) => void }) {
  const t = useReaderText()
  return <>{counts.map(row => {
    // The original edition takes its article in English ("made in the original · 1851"); other editions do not.
    const title = row.editionKey.startsWith('original') ? t('nr.notes.theEdition' as ReaderCopyKey, { title: row.name }) : row.name
    const key = row.highlights > 1 && row.notes > 1 ? 'nr.notes.otherBoth'
      : row.highlights && row.notes ? (row.highlights === 1 ? (row.notes === 1 ? 'notes.otherHighlightNote' : 'notes.otherHighlightNotes') : 'notes.otherHighlightsNote')
      : row.highlights ? (row.highlights === 1 ? 'notes.otherHighlight' : 'notes.otherHighlights')
      : (row.notes === 1 ? 'notes.otherNote' : 'notes.otherNotes')
    return (
      <p key={row.editionKey} className="nr-notes-other" data-testid="nr-notes-other-edition">
        <i>{t(key as ReaderCopyKey, { h: row.highlights, n: row.notes, title })}</i><span aria-hidden="true"> · </span>
        <button type="button" data-testid="nr-notes-show-other" onClick={() => onShow(row.editionKey)}>{t('nr.notes.showThem' as ReaderCopyKey)}</button>
      </p>
    )
  })}</>
}
