import type { ReactNode } from 'react'
import { bookOpening, chapterDividers } from './labParagraphStyle'
import { unitName, useMarginPhone, type MarginBookStart } from './marginPhone/marginPhoneContext'
import { FREE_MODE, useFreeModeSourceLine } from './freeMode/freeModeContext'
import { useLanguageNoticeLine } from './labLanguageNotice'
import { useReaderText } from '../i18n/useReaderCopy'
import type { ReaderText } from '../i18n/readerCopy'
import { newReaderCore, useNewReaderSeam } from './newReaderSeam'

/**
 * Shared by visible pages and inert measurement surfaces. A reader's own book
 * opens with its title, subtitle and author above its first chapter's heading
 * (labParagraphStyle); every other chapter heading is just the heading.
 */
const sameWords = (a: string, b: string) => {
  const bare = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
  return bare(a) !== '' && bare(a) === bare(b)
}

/** The start actions' icons, drawn on a 16px grid in the UI's line weight. */
export function StartActionIcon({ name }: { name: 'primer' | 'summary' | 'angle' | 'quiz' }) {
  const body = {
    // A compass: where the book or chapter is going.
    primer: <><circle cx="8" cy="8" r="6" /><path d="M10.4 5.6 9 9 5.6 10.4 7 7z" /></>,
    // Three lines: what it holds, in brief.
    summary: <path d="M3 4.5h10M3 8h10M3 11.5h6.5" />,
    // A target: what the reader wants to notice.
    angle: <><circle cx="8" cy="8" r="6" /><circle cx="8" cy="8" r="3" /><circle cx="8" cy="8" r=".6" /></>,
    // A question mark.
    quiz: <><path d="M5.9 6a2.2 2.2 0 1 1 3.3 1.9c-.8.5-1.2.9-1.2 1.8v.3" /><circle cx="8" cy="12.3" r=".5" /></>,
  }[name]
  return <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false" className="lab-start-icon">{body}</svg>
}

interface Segment { key: string; icon: 'primer' | 'summary' | 'angle' | 'quiz'; label: string; aria: string; testId: string; run?: (anchor: DOMRect) => void }

/** One soft pill of segments (approved option C): paper-tone fill, no border, hairlines between. */
function StartPill({ kind, segments, measuring, busy, testId, t }: { kind: 'book' | 'chapter'; segments: Segment[]; measuring: boolean; busy: boolean; testId: string; t: ReaderText }): ReactNode {
  return <div className={`lab-start-pill is-${kind}`} role="group" aria-label={t(kind === 'book' ? 'start.wholeBook' : 'start.thisChapter')} data-testid={measuring ? undefined : testId}>
    {segments.map(segment => <button key={segment.key} type="button" className="lab-start-seg" data-testid={measuring ? undefined : segment.testId}
      disabled={busy} tabIndex={measuring ? -1 : 0} aria-label={segment.aria}
      onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()}
      onClick={event => { event.stopPropagation(); if (!measuring) segment.run?.(event.currentTarget.getBoundingClientRect()) }}>
      <StartActionIcon name={segment.icon} /><span>{segment.label}</span>
    </button>)}
  </div>
}

function bookSegments(book: MarginBookStart, t: ReaderText): Segment[] {
  return [
    ...(book.primer ? [{ key: 'primer', icon: 'primer' as const, label: t('start.primer'), aria: t('start.primerFor', { title: book.title }), testId: 'lab-book-primer', run: () => book.onPrimer?.() }] : []),
    { key: 'summary', icon: 'summary', label: t('start.summary'), aria: t('start.summaryOf', { title: book.title }), testId: 'lab-book-summary', run: () => book.onSummary?.() },
    ...(book.onAngle ? [{ key: 'angle', icon: 'angle' as const, label: t('menu.readingAngle'), aria: t('menu.readingAngle'), testId: 'lab-book-angle', run: () => book.onAngle?.() }] : []),
  ]
}

type LabChapterHeadingProps = { title: string; preview?: boolean; busy?: boolean; measuring?: boolean; onPreview?: () => void }

/**
 * With the new reader's switch on (newReaderSeam.ts), the new chapter head stands here instead, in painted pages and
 * measuring copies alike; with it off this is today's heading, unchanged.
 */
export function LabChapterHeading(props: LabChapterHeadingProps) {
  const newReader = useNewReaderSeam()
  const NewHead = newReader ? newReaderCore()?.NrChapterHead : undefined
  return NewHead ? <NewHead {...props} /> : <TodaysChapterHeading {...props} />
}

function TodaysChapterHeading({ title, preview: previewAsked = false, busy = false, measuring = false, onPreview }: {
  title: string; preview?: boolean; busy?: boolean; measuring?: boolean; onPreview?: () => void
}) {
  // The pills' words in the reader's interface language (i18n/readerCopy.ts), in painted pages and measuring copies alike.
  const t = useReaderText()
  const opening = bookOpening(title)
  // A reader's own book: the part or section title pages this chapter opens under, above its heading.
  const dividers = chapterDividers(title)
  // A first chapter named as the book (a PDF's text before its first heading) is not named twice.
  const repeats = !!opening && sameWords(opening.title, title)
  const marginPills = useMarginPhone()
  // Free reading mode (freeMode.ts): the bare heading, the line naming the Modern English's source and, on a first
  // visit, the phone's hint line; no actions.
  const sourceLine = useFreeModeSourceLine()
  // The one-time line the first time an edition in another language opens (labLanguageNotice.ts), under the heading
  // in painted pages and measuring copies alike.
  const languageNotice = useLanguageNoticeLine()
  const margin = FREE_MODE ? null : marginPills
  const preview = previewAsked && !FREE_MODE
  // The phone's start actions (approved mockup, 9 Nov 2026): soft pills under the book's opening and the heading.
  const phone = preview && margin?.layout === 'phone'
  // layout 'desktop': the Margin reader keeps its headings bare; these actions are its margin's start cards.
  // The phone's margin mode before the start actions: ✧ Primer · ✧ Catch me up on the heading's line, beside it.
  const chips = preview && !!margin && !margin.layout
  const book = phone && margin?.book && margin.book.firstChapterTitle === title ? margin.book : null
  // The simple first page (Anders, 16 Nov 2026): no book pill, one Primer, and under the first chapter's heading the
  // line on how to use the selection actions. Measuring copies draw the same, so the pages are laid out with it.
  const firstVisit = phone && !!margin?.firstVisit
  const bookPill = book && !firstVisit
  // Free reading mode keeps the phone's first-visit line under the first chapter's heading, with no actions beside it.
  const freeHint = FREE_MODE && marginPills?.layout === 'phone' && !!marginPills.firstVisit && marginPills.book?.firstChapterTitle === title
  return <header className={`lab-passage-header${chips || phone || (preview && !margin) ? ' has-preview' : ''}${preview && title.length > 64 ? ' is-long-title' : ''}${opening || book ? ' has-book-opening' : ''}`}>
    {opening && <div className="lab-book-opening" data-testid={measuring ? undefined : 'lab-book-opening'}>
      <p className="lab-book-opening-title">{opening.title}</p>
      {opening.subtitle && <p className="lab-book-opening-subtitle">{opening.subtitle}</p>}
      {opening.author && <p className="lab-book-opening-author">{opening.author}</p>}
      {bookPill && <StartPill kind="book" segments={bookSegments(book, t)} measuring={measuring} busy={busy} testId="lab-book-start" t={t} />}
    </div>}
    {!opening && book && <div className="lab-book-opening is-tinct" data-testid={measuring ? undefined : 'lab-book-opening'}>
      <p className="lab-book-opening-title">{book.title}</p>
      {book.author && <p className="lab-book-opening-author">{book.author}</p>}
      {bookPill && <StartPill kind="book" segments={bookSegments(book, t)} measuring={measuring} busy={busy} testId="lab-book-start" t={t} />}
    </div>}
    {opening?.front && <div className={`lab-book-front is-${opening.front.kind}`} data-testid={measuring ? undefined : 'lab-book-front'}>
      {opening.front.lines.map((line, index) => <p key={index}>{line}</p>)}
    </div>}
    {dividers && <div className="lab-chapter-dividers" data-testid={measuring ? undefined : 'lab-chapter-dividers'}>
      {dividers.map((divider, index) => <div key={index} className="lab-chapter-divider">
        <p className="lab-chapter-divider-title">{divider.title}</p>
        {divider.lines?.map((line, at) => <p key={at} className="lab-chapter-divider-line">{line}</p>)}
      </div>)}
    </div>}
    {/* Kept, hidden, when it repeats the opening: the paginators read its face from it. */}
    <h1 className="lab-passage-headline" data-testid={measuring ? undefined : "lab-passage-headline"} hidden={repeats || undefined}>{title}</h1>
    {sourceLine && <p className="lab-free-source" data-testid={measuring ? undefined : 'lab-free-source'}>{sourceLine}</p>}
    {languageNotice && <p className="lab-language-notice" lang={languageNotice.lang} data-testid={measuring ? undefined : 'lab-language-notice'}>{languageNotice.text}</p>}
    {/* Each chapter keeps the reader's existing chips (Anders, 10 Nov 2026): ✧ Primer · ✧ Summary. No Quiz on the
        phone; the desktop Margin reader keeps Quiz me in its chapter cards. */}
    {phone && margin && <div className="lab-unit-pills is-start" data-testid={measuring ? undefined : 'lab-unit-start'}>
      <div className="lab-unit-acts">
        <button type="button" className="lab-chapter-preview" data-testid={measuring ? undefined : 'lab-unit-primer'} disabled={busy}
          tabIndex={measuring ? -1 : 0} aria-label={t('start.primerFor', { title })}
          onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()}
          onClick={event => { event.stopPropagation(); if (!measuring) onPreview?.() }}>
          <span><span className="lab-chapter-primer-mark" aria-hidden="true">✧</span>{t('start.primer')}</span>
        </button>
        {margin.summary !== false && !firstVisit && <button type="button" className="lab-chapter-preview" data-testid={measuring ? undefined : 'lab-unit-summary'} disabled={busy}
          tabIndex={measuring ? -1 : 0} aria-label={t('start.summaryOf', { title: unitName(title) })}
          onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()}
          onClick={event => { event.stopPropagation(); if (!measuring) margin.onSummary?.() }}>
          <span><span className="lab-chapter-primer-mark" aria-hidden="true">✧</span>{t('start.summary')}</span>
        </button>}
      </div>
    </div>}
    {((firstVisit && book) || freeHint) && <p className="lab-first-hint-line" data-testid={measuring ? undefined : 'lab-first-hint'}>{t('start.firstHint')}</p>}
    {chips && margin && <div className="lab-unit-pills is-start" data-testid={measuring ? undefined : 'lab-unit-start'}>
      <div className="lab-unit-acts">
        <button type="button" className="lab-chapter-preview" data-testid={measuring ? undefined : 'lab-unit-primer'} disabled={busy}
          tabIndex={onPreview ? 0 : -1} aria-label={t('start.primerFor', { title })}
          onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()}
          onClick={event => { event.stopPropagation(); onPreview?.() }}>
          <span><span className="lab-chapter-primer-mark" aria-hidden="true">✧</span>{t('start.primer')}</span>
        </button>
        {margin.catchUp !== false && <button type="button" className="lab-chapter-preview" data-testid={measuring ? undefined : 'lab-unit-catchup'} disabled={busy}
          tabIndex={measuring ? -1 : 0} aria-label={t('start.catchUpOn', { title: unitName(title) })}
          onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()}
          onClick={event => { event.stopPropagation(); if (!measuring) margin.onCatchUp?.() }}>
          <span><span className="lab-chapter-primer-mark" aria-hidden="true">✧</span>{t('start.catchUp')}</span>
        </button>}
      </div>
    </div>}
    {preview && !margin && <button type="button" className="lab-chapter-preview" disabled={busy}
      tabIndex={onPreview ? 0 : -1} aria-label={t('start.primerFor', { title })}
      onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()}
      onClick={event => { event.stopPropagation(); onPreview?.() }}>
      <span><span className="lab-chapter-primer-mark" aria-hidden="true">✧</span>{t('start.primer')}</span>
    </button>}
  </header>
}
