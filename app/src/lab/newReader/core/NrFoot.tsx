/**
 * The foot line (DESIGN-RULES.md 5.8, 7.3; INTERACTION.md R-028): under the book "14% of chapter", on the phone
 * a numeral expands to progress on tap. A further tap switches between chapter and book (production's toggle, kept per book).
 * The numbers are production's; on the state page the display pin holds them (STATE-PAGE.md § 2).
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useReaderLanguage, useReaderText } from '../../../i18n/useReaderCopy'
import { readerNumber } from '../../../i18n/readerCopy'
import { nrDisplayPin } from '../nrDisplayPin'
import { desktopFootText, phoneFootText, pinnedFoot, type NrFootNumbers } from './text'

export function NrFoot({ phone, numbers, onToggle, hidden = false, off = false, extra }: {
  phone: boolean
  numbers: NrFootNumbers | null
  onToggle: () => void
  /** Nothing to show yet (the place still resolving). */
  hidden?: boolean
  /** No foot at all (full screen, F036). */
  off?: boolean
  /** A quiet line that takes the foot's place (S6, R-154), or the audio ribbon's room (S5). */
  extra?: ReactNode
}) {
  const t = useReaderText()
  const lang = useReaderLanguage()
  const shown = numbers && !hidden ? pinnedFoot(numbers, nrDisplayPin()) : null
  const fresh = shown ? (phone ? phoneFootText(shown, t, value => readerNumber(lang, value)) : desktopFootText(shown, t)) : ''
  // A page map laid out again for a moment has no numbers: the line keeps what it last said rather than blinking
  // empty, until new numbers come (the foot is cleared only when the chapter changes).
  const last = useRef<{ chapter: string; text: string }>({ chapter: '', text: '' })
  if (fresh) last.current = { chapter: numbers?.chapterTitle ?? '', text: fresh }
  const text = off ? '' : fresh || (hidden && last.current.chapter === (numbers?.chapterTitle ?? '') ? last.current.text : '')
  // The number stands alone between taps. Keep the existing book/chapter
  // switch available while the detail is visible and collapse on a turn.
  const [detail, setDetail] = useState(0)
  useEffect(() => {
    if (!detail) return
    const timer = window.setTimeout(() => setDetail(0), 4000)
    return () => window.clearTimeout(timer)
  }, [detail])
  useEffect(() => { setDetail(0) }, [numbers?.chapterTitle, numbers?.page, phone])
  const numeral = shown ? readerNumber(lang, shown.mode === 'book' ? shown.bookPage : shown.page) : ''
  const lastNumeral = useRef('')
  if (fresh) lastNumeral.current = numeral
  const compact = phone && !detail
  const other = numbers?.mode === 'book' ? 'nr.showChapterProgress' : 'nr.showBookProgress'
  // The line is `nr-progress` (STATE-PAGE.md § 6): what stands in the place of the progress text stands inside it.
  return <div className={`nr-foot is-${phone ? 'phone' : 'desktop'}`} data-testid="nr-progress">
    {extra ?? <button type="button" className="nr-progress"
      aria-expanded={phone ? !!detail : undefined}
      aria-label={compact ? text : text ? `${text}. ${t(other)}` : undefined}
      onClick={() => {
        if (!compact) onToggle()
        if (phone) setDetail(n => n + 1)
      }}>{compact && text ? lastNumeral.current : text}</button>}
  </div>
}

/** Scroll has no page map. Weight the visible chapter by the same counts as Contents. */
export function NrScrollProgress({ chapters, chapter, percent }: {
  chapters: readonly { number: number; wordCount: number }[]
  chapter: number
  percent: number | undefined
}) {
  const t = useReaderText()
  const [whole, setWhole] = useState(true)
  const span = useMemo(() => {
    const index = chapters.findIndex(c => c.number === chapter)
    const total = chapters.reduce((n, c) => n + c.wordCount, 0)
    if (index < 0 || !total) return null
    const before = chapters.slice(0, index).reduce((n, c) => n + c.wordCount, 0)
    return { before, total, words: chapters[index].wordCount }
  }, [chapters, chapter])
  if (percent == null || !span) return null
  const value = whole ? Math.round((100 * span.before + percent * span.words) / span.total) : percent
  const label = t(whole ? 'foot.bookPercent' : 'foot.chapterPercent', { percent: value })
  return <button type="button" className="nr-scroll-progress" data-testid="nr-scroll-progress"
    aria-label={`${label}. ${t(whole ? 'nr.showChapterProgress' : 'nr.showBookProgress')}`} onClick={() => setWhole(v => !v)}>
    {label}<span><i style={{ width: value + '%' }} /></span>
  </button>
}
