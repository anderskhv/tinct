/**
 * Your note's card on the spread (DESIGN-RULES.md 5.6, 11.6; INTERACTION.md R-106, R-107, R-111, R-113; NEW-BEHAVIOUR
 * N-28; frames F077, F078, F083, F084). It opens out of its number, under the passage's last line, or above its first
 * line when it would otherwise pass the page's foot; the text never moves. One card in every layout (owner ruling
 * 10 Dec 2026, F079 and F081): its head is the label "Note" (sentence case, no number) and a × that closes it back into
 * its number; its foot holds B, I, list, delete (production's bin) and "⁂ ask". The note is production's note field
 * (notes/noteEditor.ts, Markdown), saved as the reader types. A long note scrolls inside, capped at 250px.
 *
 * Where (measurements.md § 2 "Card: your note, spread"): 400px wide, its right edge 8px past the text column's right
 * edge, 12px from the passage; the 17px arrow points at the passage.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createNoteEditor, type NoteEditorHandle, type NoteEditorState } from '../../notes/noteEditor'
import { useReaderText } from '../../../i18n/useReaderCopy'
import type { ReaderCopyKey } from '../../../i18n/readerCopy'

export interface NrNoteCardProps {
  /** Where it opens: under its passage on the spread; in the notes column of the margin reader (F079: 14px inside the
   * column, 290px wide, 15px above the passage's first line); as a bottom card on the phone (F081). */
  layout?: 'spread' | 'margin' | 'phone'
  markId: string
  number: number | null
  value: string
  /** Which page's part of the passage it opens from (the number clicked: 0 the first page's, 1 the next). */
  part: number
  paragraphIndex: number
  fromWord: number
  endParagraphIndex: number
  toWord: number
  chapterNumber: number
  onChange: (markdown: string) => void
  onClose: () => void
  onDelete: () => void
  onAsk?: () => void
  /** S7 (rule 15.9; F296): "made in the original · 1851" when the note was written in another edition. */
  madeIn?: string | null
}

const CARD_W = 400
const GAP = 12

function inRange(props: NrNoteCardProps, paragraph: number, word: number): boolean {
  if (paragraph < props.paragraphIndex || paragraph > props.endParagraphIndex) return false
  if (paragraph === props.paragraphIndex && word < props.fromWord) return false
  if (paragraph === props.endParagraphIndex && word >= props.toWord) return false
  return true
}

export function NrNoteCard(props: NrNoteCardProps) {
  const t = useReaderText()
  const ref = useRef<HTMLDivElement | null>(null)
  const field = useRef<HTMLDivElement | null>(null)
  const editor = useRef<NoteEditorHandle | null>(null)
  const change = useRef(props.onChange)
  change.current = props.onChange
  const [, setState] = useState<NoteEditorState>({ bold: false, italic: false, bullet: false })
  const [place, setPlace] = useState<{ left: number; top: number; above: boolean; arrow: number } | null>(null)

  useLayoutEffect(() => {
    const el = field.current
    if (!el) return
    const made = createNoteEditor(el, { value: props.value, onChange: md => change.current(md), onState: setState })
    editor.current = made
    return () => { made.destroy(); editor.current = null }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => { if (editor.current && editor.current.getValue() !== props.value) editor.current.setValue(props.value) }, [props.value])
  // A new note opens with the cursor in it (R-094); a saved one opens to be read.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  // (Once the card has its place: a hidden card cannot take focus.)
  const focused = useRef(false)
  useEffect(() => {
    if (!place || focused.current) return
    focused.current = true
    if (!props.value.trim()) field.current?.focus({ preventScroll: true })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place])

  useLayoutEffect(() => {
    const at = () => {
      const card = ref.current
      if (!card) return
      const columns = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="nr-text"]')).filter(column => column.getBoundingClientRect().width > 0)
      const parts = columns.map(column => Array.from(column.querySelectorAll<HTMLElement>('[data-testid="lab-word"]'))
        .filter(word => inRange(props, Number(word.dataset.paragraphIndex), Number(word.dataset.wordIndex))))
        .map((words, index) => ({ words, column: columns[index] }))
        .filter(part => part.words.length)
      const part = parts[Math.min(props.part, parts.length - 1)]
      if (!part) { setPlace(null); return }
      const lines = part.words.flatMap(word => Array.from(word.getClientRects())).filter(rect => rect.width && rect.height)
      if (!lines.length) { setPlace(null); return }
      const first = lines[0], last = lines[lines.length - 1]
      if (props.layout === 'phone') { setPlace({ left: 0, top: window.innerHeight - card.offsetHeight, above: false, arrow: 40 }); return }
      if (props.layout === 'margin') {
        const sheet = (part.words[0].closest('[data-testid="nr-sheet"]') ?? part.column).getBoundingClientRect()
        setPlace({ left: sheet.right + 30 + 14, top: first.top - 15, above: false, arrow: 40 })
        return
      }
      const column = part.column.getBoundingClientRect()
      // The page the passage is on: the leaf under the column (the pages are drawn apart from the text).
      const middle = column.left + column.width / 2
      const page = Array.from(document.querySelectorAll('[data-testid="nr-page-left"], [data-testid="nr-page-right"]'))
        .map(leaf => leaf.getBoundingClientRect()).find(leaf => leaf.width && middle >= leaf.left && middle <= leaf.right)
      const foot = page ? page.bottom : column.bottom
      const height = card.offsetHeight
      const below = last.bottom + GAP
      const above = below + height > foot
      const top = above ? first.top - GAP - height : below
      const left = Math.max(column.left - 8, column.right + 8 - CARD_W)
      const arrow = Math.max(24, Math.min(CARD_W - 24, (above ? first.left : last.left) + 24 - left))
      setPlace({ left, top, above, arrow })
    }
    at()
    let frame = 0
    const schedule = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; at() }) }
    window.addEventListener('resize', schedule)
    const observer = typeof ResizeObserver === 'function' && ref.current ? new ResizeObserver(schedule) : null
    if (ref.current) observer?.observe(ref.current)
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', schedule); observer?.disconnect() }
  }, [props.markId, props.part, props.paragraphIndex, props.fromWord, props.endParagraphIndex, props.toWord, props.layout])

  // While a card is open the rest of the spread dims (rule 5.6, M-15; "a card" names your note too). The root says so;
  // the fade itself is one rule for every card (styles.css here, ai/cards/cards.css for S4's cards).
  useEffect(() => {
    const root = document.documentElement
    root.setAttribute('data-nr-card-open', '')
    // Unmounted, the card has left the page: the root keeps the mark only while another card is open.
    return () => { if (!document.querySelector('[data-testid="nr-card"]')) root.removeAttribute('data-nr-card-open') }
  }, [])

  // Escape closes the card back into its number (rule 5.6).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); props.onClose() } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const run = (name: 'bold' | 'italic' | 'bullet') => () => editor.current?.command(name)
  const hold = (event: { preventDefault(): void }) => event.preventDefault()
  return (<>
    {/* The phone's card dims page and bar under one scrim (rule 7.7); a press on it closes the card. */}
    {props.layout === 'phone' && <div className="nr-scrim is-more" aria-hidden="true" onPointerDown={event => { event.preventDefault(); props.onClose() }} />}
    <div ref={ref} className={`nr-card nr-note-card is-${props.layout ?? 'spread'}${place?.above ? ' is-above' : ' is-below'}`} data-testid="nr-card" data-kind="note"
      data-compare={props.layout === 'phone' ? undefined : 'anchored'} data-anchor={props.markId} data-anchor-line={props.layout === 'margin' ? undefined : 'last'}
      role="dialog" aria-label={t('nr.note.label' as ReaderCopyKey)}
      style={{ left: place?.left ?? 0, top: place?.top ?? -9999, visibility: place ? undefined : 'hidden', ['--nr-arrow-x' as string]: `${place?.arrow ?? 40}px` }}>
      <i className="nr-card-arrow" aria-hidden="true" />
      {props.layout === 'phone' && <div className="nr-mark-grab" aria-hidden="true" />}
      <div className="nr-card-head">
        <span className="nr-card-label" data-testid="nr-card-label">{t('nr.note.label' as ReaderCopyKey)}</span>
        <span className="nr-card-tools">
          <button type="button" className="nr-card-icon nr-card-x" data-testid="nr-card-close" aria-label={t('card.close')} title={t('card.close')} onClick={props.onClose}>×</button>
        </span>
      </div>
      <div className="nr-note-body">
        <div ref={field} className="nr-note-input" data-testid="nr-card-input" data-placeholder={t('note.placeholder')} aria-label={t('nr.note.label' as ReaderCopyKey)} />
        {props.madeIn && <p className="nr-card-made-in" data-testid="nr-card-made-in">{props.madeIn}</p>}
      </div>
      <div className="nr-note-tools" data-testid="nr-note-tools" role="toolbar" aria-label={t('note.format' as ReaderCopyKey)}>
        <button type="button" className="nr-note-tool is-bold" data-testid="nr-note-tool" data-tool="bold" aria-label={t('note.bold' as ReaderCopyKey)} onPointerDown={hold} onMouseDown={hold} onClick={run('bold')}>B</button>
        <button type="button" className="nr-note-tool is-italic" data-testid="nr-note-tool" data-tool="italic" aria-label={t('note.italic' as ReaderCopyKey)} onPointerDown={hold} onMouseDown={hold} onClick={run('italic')}>I</button>
        <button type="button" className="nr-note-tool" data-testid="nr-note-tool" data-tool="list" aria-label={t('note.bulletedList' as ReaderCopyKey)} onPointerDown={hold} onMouseDown={hold} onClick={run('bullet')}>•</button>
        {/* Delete lives in the foot, at the right before "ask" (owner ruling 10 Dec 2026, F079: the head has × only). */}
        <button type="button" className="nr-note-tool is-remove" data-testid="nr-card-remove" aria-label={t('card.deleteNote')} title={t('card.deleteNote')} onClick={props.onDelete}>
          <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3.5 5h11M7.2 5V3.4h3.6V5M5 5l.8 9.6h6.4L13 5" /></svg>
        </button>
        {props.onAsk && <button type="button" className="nr-note-tool is-ask" data-testid="nr-note-tool" data-tool="ask" onClick={props.onAsk}>
          <span className="nr-note-ast" aria-hidden="true">⁂</span> <span>{t('bar.ask')}</span>
        </button>}
      </div>
    </div>
  </>)
}
