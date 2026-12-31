import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useReaderLanguage, useReaderText } from '../../../i18n/useReaderCopy'
import type { LabHighlight } from '../../labHighlights'
import { NOTE_MAX_CHARS } from '../../notes/noteMarkdown'
import { useKeptNote, type KeepNote } from './keptNote'
import type { readShelfChoices } from '../../../libraryTwoSaved'
import type { LedgerRow } from '../../../readingTime/model'
import { useBackCloses } from '../../useBackCloses'
import { endDate, type EndFigures } from './frontMatter'
import type { NrEndSource } from './NrEndPage'
import { recommend, hasReaderQuestion } from './finishedBook'
import { finishRecap } from './finishRecap'
import { chapterParts } from '../core/text'
import { finishMotion } from './finishMotion'
import './finished.css'

export interface FinishActions {
  marks: readonly LabHighlight[]
  cover: (id: string) => string
  chats: () => Parameters<typeof hasReaderQuestion>[0]
  chapterTitle: (number: number) => string
  opened: () => Set<string>
  onNote: (box: DOMRect) => void
  /** The last chapter's note, and where it is kept: with these the final note is written here, not back in the book. */
  note?: string
  onSaveNote?: KeepNote
  onReview: () => void
  onRead: (id: string) => boolean
  shelf: () => ReturnType<typeof readShelfChoices>
  canRecommend: boolean
}

function Finis() {
  return <svg className="nr-laurel" viewBox="0 0 170 88" aria-hidden="true" fill="currentColor">
    <path d="M85 2l2 11 8 2-8 2-2 11-2-11-8-2 8-2z"/>
    {[1, -1].map(side => <g key={side} transform={side === 1 ? undefined : 'translate(170 0) scale(-1 1)'}>
      <path d="M100 84Q33 74 25 15" fill="none" stroke="currentColor" strokeWidth="1.6"/>
      {[[26,22,-18],[29,34,-8],[35,45,5],[43,55,18],[53,63,29],[65,70,42],[79,76,51]].map(([x,y,a]) =>
        <path key={y} transform={'translate('+x+' '+y+') rotate('+a+')'} d="M0 0Q-10 -2 -10 -12Q-2 -10 0 0M0 0Q0 -10 6 -14Q9 -5 0 0"/>)}
    </g>)}
    <text x="85" y="50" fontSize="27" textAnchor="middle" fontStyle="italic">Finis</text>
  </svg>
}

/** Deliberately separate from the last page and its place. A native modal keeps
 * focus here while the reading page and its artwork remain mounted behind it. */
export default function NrFinished({ source, title, figures, scroll, actions, ledger, pending, onDismiss, onLeave }: {
  source: NrEndSource; title: string; figures: EndFigures & { minutes: number; days: number }
  ledger: readonly LedgerRow[] | null; pending: boolean
  scroll: boolean; actions: FinishActions; onDismiss: () => void; onLeave: () => void
}) {
  const t = useReaderText(), lang = useReaderLanguage()
  const ref = useRef<HTMLDialogElement>(null)
  const [view, setView] = useState<'done' | 'next' | 'recap' | 'note'>('done')
  const next = view === 'next'
  const reading = view === 'recap'
  const [failed, setFailed] = useState(false)
  const kept = useKeptNote(actions.note ?? '', actions.onSaveNote)
  const [failedImage, setFailedImage] = useState('')
  const conversations = actions.chats()
  const recap = useMemo(() => finishRecap(source.bookId, conversations, actions.marks), [source.bookId, conversations, actions.marks])
  const counts = [
    recap.questions > 0 && (recap.questions === 1 ? t('nr.end.oneQuestion') : t('nr.end.questionCount', { n: recap.questions })),
    recap.cards > 0 && (recap.cards === 1 ? t('nr.end.oneCard') : t('nr.end.cardCount', { n: recap.cards })),
  ].filter(Boolean).join(' · ')
  const openNotebook = () => { onDismiss(); actions.onReview() }
  // Snapshot interests only when the reader explicitly closes the book. Never
  // interpret question or note content, and keep private imports out of ranking.
  const [signals] = useState(() => {
    if (!actions.canRecommend) return null
    try {
      const interactions = new Set<string>()
      for (const mark of actions.marks) if (mark.bookId) interactions.add(mark.bookId)
      for (const chat of actions.chats()) if (chat.bookId && hasReaderQuestion([chat], chat.bookId)) interactions.add(chat.bookId)
      return { interactions, opened: actions.opened(), shelf: actions.shelf() }
    } catch { return null }
  })
  const pick = useMemo(() => {
    if (!signals || pending) return null
    const opened = new Set(signals.opened)
    for (const row of ledger ?? []) if (row.read || row.listen) opened.add(row.bookId)
    return recommend(source.bookId, opened, lang, signals)
  }, [signals, pending, ledger, source.bookId, lang])
  const back = () => { kept.rest(); setFailed(false); if (view !== 'done') setView('done'); else onDismiss() }
  useBackCloses(true, onDismiss)
  useBackCloses(view !== 'done', back)
  useLayoutEffect(() => {
    const node = ref.current!
    const start = () => finishMotion(node, () => {
      node.showModal()
      node.querySelector<HTMLElement>('[data-primary]')?.focus({ preventScroll: true })
    })
    // Give the scroll host one paint to leave accelerated scrolling. Opening a
    // top-layer dialog in that same paint can crash WebKit on long documents.
    let stop: (() => void) | undefined
    let frame = 0
    if (scroll) frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => { stop = start() }) })
    else stop = start()
    return () => { cancelAnimationFrame(frame); stop?.(); node.close() }
  }, [scroll])
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = 0
    ref.current?.querySelector<HTMLElement>('[data-primary]')?.focus({ preventScroll: true })
  }, [view])
  useEffect(() => {
    // Outlines follow the keyboard only: not the focus placed on open or after a view change, and not a tap.
    const key = (event: KeyboardEvent) => {
      if (!['Shift', 'Control', 'Alt', 'Meta'].includes(event.key)) ref.current?.setAttribute('data-keys', '')
      if (event.metaKey || event.ctrlKey || event.altKey || event.key === 'Tab') return
      if (event.target instanceof HTMLTextAreaElement && event.key !== 'Escape') { event.stopImmediatePropagation(); return }
      if (['Escape', 'ArrowLeft', 'PageUp', 'k'].includes(event.key)) { event.preventDefault(); back() }
      event.stopImmediatePropagation()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  })
  const day = figures.finished ?? figures.readOn
  const label = next && pick ? pick.title : title
  const cover = actions.cover(next && pick ? pick.bookId : source.bookId)
  const minutes = figures.minutes
  const stats = [
    { value: minutes < 60 ? minutes + 'm' : Math.floor(minutes / 60) + (lang === 'da' ? 't' : 'h') + (minutes % 60 ? ' ' + minutes % 60 + 'm' : ''), name: t('nr.end.reading'), show: minutes > 0 },
    { value: figures.days, name: t('nr.end.days'), show: figures.days > 1 },
    { value: figures.highlights, name: t(figures.highlights === 1 ? 'nr.end.oneMark' : 'nr.end.marked'), show: figures.highlights > 0 },
    { value: figures.notes, name: t(figures.notes === 1 ? 'nr.end.oneNote' : 'nr.end.noted'), show: figures.notes > 0 },
    { value: recap.questions, name: t(recap.questions === 1 ? 'nr.end.oneAsked' : 'nr.end.asked'), show: recap.questions > 0 },
    { value: recap.cards, name: t(recap.cards === 1 ? 'nr.end.oneSavedCard' : 'nr.end.savedCards'), show: recap.cards > 0 },
  ].filter(s => s.show)
  return <dialog ref={ref} className="nr-finished" aria-label={label}
    onCancel={e => { e.preventDefault(); back() }} onClick={e => e.stopPropagation()}
    onPointerDown={e => e.currentTarget.removeAttribute('data-keys')}>
    <div className={`nr-finish-stage${reading ? ' is-recap' : ''}`} key={view}>
      {scroll && !next ? <div className="nr-finish-roll"><i>{title}</i></div> :
        <div className="nr-finish-cover">{cover && failedImage !== cover ? <img src={cover} alt={label} onError={() => setFailedImage(cover)} /> : <i>{label}</i>}</div>}
      <div className="nr-finish-copy">
        {reading ? <section className="nr-finish-recap" aria-labelledby="nr-finish-recap-title">
          <h2 tabIndex={-1} data-primary="" id="nr-finish-recap-title">{t('nr.end.recapTitle')}</h2>
          {counts && <div className="nr-finish-total">{counts}</div>}
          {recap.moments.map((entry, i) => {
            const chapter = chapterParts(actions.chapterTitle(entry.chapter)).unit
            const label = t(entry.kind === 'question' ? 'nr.end.question' : entry.kind === 'note' ? 'nr.end.annotation'
              : entry.kind === 'card' ? 'nr.end.cardPassage' : 'nr.end.passage')
            return <figure key={i}>
              <figcaption>{label}{chapter && <> · {chapter}</>}</figcaption>
              <blockquote dir="auto">{entry.text}</blockquote>
            </figure>
          })}
          <button type="button" onClick={openNotebook}>{t('nr.end.notebook')} →</button>
        </section> : view === 'note' ? <section className="nr-finish-note">
          <h2>{t('nr.end.noteFinal')}</h2>
          <textarea data-primary="" rows={7} dir="auto" autoComplete="off" aria-label={t('nr.end.noteFinal')} value={kept.text} maxLength={NOTE_MAX_CHARS} onChange={e => kept.write(e.target.value)} />
          <button type="button" className="nr-finish-read" onClick={back}>{t('sheet.done')}</button>
        </section> : next && pick ? <>
          <p>{pick.reason}</p>
          <button type="button" data-primary="" className="nr-finish-read" onClick={() => setFailed(!actions.onRead(pick.bookId))}>{t('nr.end.read')}</button>
          {failed && <div role="alert">{t('nr.end.failed')}</div>}
        </> : <>
          <Finis/>
          {day && <time dateTime={day}>{endDate(day, lang, true)}</time>}
          {stats.length > 0 && <dl>{stats.map(s => <div key={s.name}><dt>{s.name}</dt><dd>{s.value}</dd></div>)}</dl>}
          <div className="nr-finish-reflect">
            {recap.moments.length ? <button type="button" onClick={() => setView('recap')}>{t('nr.end.recap')}</button>
              : (counts || figures.notes > 0 || figures.highlights > 0) && <button type="button" onClick={openNotebook}>{t('nr.end.review')}</button>}
            <button type="button" onClick={e => { if (actions.onSaveNote) { setView('note'); return } const box = e.currentTarget.getBoundingClientRect(); onDismiss(); actions.onNote(box) }}>{t('nr.end.noteFinal')}</button>
          </div>
          {pick && <button data-primary="" className="nr-finish-suggest" type="button" onClick={() => setView('next')}>{t('nr.end.next')} →</button>}
        </>}
        <button type="button" className="nr-finish-library" onClick={onLeave}>{t('nr.end.back')}</button>
      </div>
    </div>
    <button type="button" className="nr-finish-return" aria-label={t(view !== 'done' ? 'nr.end.toFinis' : 'nr.end.return')} onClick={back}>←</button>
  </dialog>
}
