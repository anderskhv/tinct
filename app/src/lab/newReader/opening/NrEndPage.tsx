/**
 * The End (DESIGN-RULES.md 15.10; NEW-BEHAVIOUR.md N-54; build/DATA.md § 5): a closing page in the book's own style.
 * "THE END", Close book, the dates, the counts, ⁂, then "summary of the book",
 * "share: finished Moby-Dick" (signed in, production's finished card) and "back to the library". No quiz.
 *
 * Every figure is computed here from records the app already keeps and is never stored (DATA.md § 5, privacy check).
 * The page is not a place: LabApp keeps the saved place on the last paragraph and writes nothing while it is in front.
 */
import { pageLocation } from '../../readerFrame'
import { useEffect, useMemo, useState, type MouseEvent } from 'react'
import { loadFinishedView } from '../../newReaderSeam'
import type { FinishActions } from './NrFinished'
import { useReaderLanguage, useReaderText } from '../../../i18n/useReaderCopy'
import { readerNumber } from '../../../i18n/readerCopy'
import type { LabHighlight } from '../../labHighlights'
import { fetchReadingTime, readPending, withPending } from '../../labReadingTime'
import type { LedgerRow } from '../../../readingTime/model'
import { endDate, endFigures, type EndFigures } from './frontMatter'
import { NrCased } from './NrQuietLine'
import { leaveFinishedBook } from '../../justFinished'

type ClosingView = typeof import('./NrFinished').default
type ClosingFigures = EndFigures & { minutes: number; days: number }

/** Where The End's figures come from (DATA.md § 5): the ledger (the account's rows and this device's pending time), the marks, the contents. */
export interface NrEndSource {
  bookId: string
  privateBook: boolean
  chapters: number
  /** Signed in: the ledger is the account's (read with the session's token); signed out, only this device's pending time. */
  signedIn: boolean
  /** The owner of this device's pending time: the account id, or null for a guest. */
  owner: string | null
  token?: string | null
}

export function useEndFigures(source: NrEndSource, marks: readonly LabHighlight[]) {
  const { bookId, owner, signedIn, privateBook, chapters } = source
  const token = signedIn && owner && !privateBook ? source.token : null
  const [remote, setRemote] = useState<{ owner: string; rows: LedgerRow[] | null } | null>(null)
  useEffect(() => {
    if (!token || !owner) { setRemote(null); return }
    let live = true
    void fetchReadingTime(token).then(data => {
      if (live) setRemote({ owner, rows: data?.rows ?? null })
    })
    return () => { live = false }
  }, [token, owner])
  const rows = token && owner && remote?.owner === owner ? remote.rows : null
  const ledger = useMemo(() => {
    if (privateBook || (signedIn && !rows)) return null
    return withPending(rows ?? [], readPending(owner))
  }, [bookId, owner, signedIn, privateBook, rows])
  const figures = useMemo((): ClosingFigures => {
    const read = ledger?.filter(row => row.bookId === bookId && row.read > 0) ?? []
    return { ...endFigures({ bookId, privateBook, chapters, ledger, marks }),
      minutes: Math.floor(read.reduce((s, row) => s + row.read, 0) / 60),
      days: new Set(read.map(row => row.day)).size }
  }, [bookId, chapters, privateBook, ledger, marks])
  return { figures, ledger, pending: !!token && remote?.owner !== owner }
}

export function NrEndPage({ surface, fullTitle, source, onSummary, share, onLibrary, libraryIsDestination, finish }: {
  /** 'spread': the right-hand page facing the last text page; 'sheet': the margin reader's own sheet; 'page': the phone. */
  surface: 'spread' | 'sheet' | 'page'
  /** "Moby-Dick; or, The Whale" (DATA.md § 9). */
  fullTitle: string
  source: NrEndSource
  finish: FinishActions
  onSummary: () => void
  /** Production's finished card (useFinishedCard): absent for a guest or where the feature is off. */
  share: { title: string; busy: boolean; onShare: () => void } | null
  onLibrary: () => void
  /** Whether onLibrary really goes to the library (free mode goes to its own home): only then the just-finished note. */
  libraryIsDestination: boolean
}) {
  const t = useReaderText()
  const lang = useReaderLanguage()
  // Keep the closing controls usable even if the account ledger is slow or offline.
  const { figures, ledger, pending } = useEndFigures(source, finish.marks)
  const key = JSON.stringify([source.bookId, source.owner, source.signedIn, source.privateBook])
  const [view, setView] = useState<{ key: string; component?: ClosingView; failed?: boolean } | null>(null)
  const active = view?.key === key ? view : null
  const Finished = active?.component
  const close = (event: MouseEvent<HTMLButtonElement>) => {
    // At the bottom of a long scroll WebKit can crash when the dialog
    // freezes or restores overflow with an active CSS scroll timeline.
    // The roller's existing JS translate keeps following the same offset.
    if (surface === 'sheet') event.currentTarget.closest('.lab[data-nr-scroll-tl]')?.removeAttribute('data-nr-scroll-tl')
    const request = { key }
    setView(request)
    void loadFinishedView().then(component => {
      setView(current => current !== request ? current : component ? { key, component } : { key, failed: true })
    })
  }
  useEffect(() => { setView(current => current?.key === key ? current : null) }, [key])
  // Leaving a finished book for the library: My shelf shows it land among Finished (justFinished.ts). Elsewhere (free
  // mode's home) no note is left behind.
  const toLibrary = () => leaveFinishedBook(source.bookId, libraryIsDestination, onLibrary)
  const closeLabel = t(surface === 'sheet' ? 'nr.end.closeScroll' : 'nr.end.closeBook')
  const number = (value: number) => readerNumber(lang, value)
  const dates: Array<{ template: string; date: string }> = []
  if (figures?.readOn) dates.push({ template: t('nr.end.readOn', { date: '{date}' }), date: endDate(figures.readOn, lang) })
  else if (figures) {
    const year = !!figures.begun && !!figures.finished && figures.begun.slice(0, 4) !== figures.finished.slice(0, 4)
    if (figures.begun) dates.push({ template: t('nr.end.begun', { date: '{date}' }), date: endDate(figures.begun, lang, year) })
    if (figures.finished) dates.push({ template: t('nr.end.finished', { date: '{date}' }), date: endDate(figures.finished, lang, year) })
  }
  const counts: string[] = []
  if (figures) {
    counts.push(figures.chapters === 1 ? t('nr.end.chapter') : t('nr.end.chapters', { n: number(figures.chapters) }))
    if (figures.highlights > 0) counts.push(figures.highlights === 1 ? t('nr.end.highlight') : t('nr.end.highlights', { n: number(figures.highlights) }))
    if (figures.notes > 0) counts.push(figures.notes === 1 ? t('nr.end.note') : t('nr.end.notes', { n: number(figures.notes) }))
    if (figures.hours >= 1) counts.push(figures.hours === 1 ? t('nr.end.hour') : t('nr.end.hours', { n: number(figures.hours) }))
  }
  return <section className={`nr-end-page is-${surface}`} data-testid="nr-end-page" aria-label={t('nr.end.theEnd')}
    onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()} onClick={event => {
      event.stopPropagation()
      if (surface === 'spread' && finish.onSaveNote && !(event.target as Element).closest('button, dialog')) window.dispatchEvent(new Event('nr-end-write'))
    }}>
    <h2 className="nr-end-heading" data-testid="nr-end-heading">{t('nr.end.theEnd')}</h2>
    <div className="nr-end-hair" aria-hidden="true" />
    <button className="nr-end-close" type="button" aria-busy={!!active && !Finished && !active.failed}
      onClick={active?.failed ? () => pageLocation().reload() : close}>
      {active?.failed ? t('nr.end.reload') : closeLabel} <span aria-hidden="true">→</span>
    </button>
    {active?.failed && <span role="alert">{t('nr.end.closeFailed')}</span>}
    {Finished && <Finished key={key} source={source} title={fullTitle} scroll={surface === 'sheet'} figures={figures}
      actions={finish} ledger={ledger} pending={pending} onLeave={toLibrary} onDismiss={() => setView(null)} />}
    {dates.length > 0 && <div className="nr-end-dates" data-testid="nr-end-dates">
      {dates.map((part, index) => <span key={index}>{index > 0 && <span className="nr-sep"> · </span>}<NrCased template={part.template} vars={{ date: part.date }} /></span>)}
    </div>}
    {counts.length > 0 && <div className="nr-end-counts" data-testid="nr-end-counts">{counts.join(' · ')}</div>}
    <div className="nr-end-mark" aria-hidden="true">⁂</div>
    <div className="nr-end-actions">
      <button type="button" className="nr-end-action" data-testid="nr-end-action" data-action="summary" onClick={onSummary}>{t('nr.end.summary')}</button>
    </div>
    <div className="nr-end-actions">
      {share && <><button type="button" className="nr-end-action" data-testid="nr-end-action" data-action="share" disabled={share.busy} onClick={share.onShare}>
        <NrCased template={t('nr.end.share', { title: '{title}' })} vars={{ title: share.title }} />
      </button><span className="nr-sep" aria-hidden="true"> · </span></>}
      <button type="button" className="nr-end-action" data-testid="nr-end-action" data-action="library" onClick={toLibrary}>{t('nr.end.backToLibrary')}</button>
    </div>
  </section>
}
