/**
 * The End (DESIGN-RULES.md 15.10; NEW-BEHAVIOUR.md N-54; build/DATA.md § 5): a closing page in the book's own style.
 * "THE END", a hairline, the full title in italic, the dates, the counts, ⁂, then "summary of the book",
 * "share: finished Moby-Dick" (signed in, production's finished card) and "back to the library". No quiz.
 *
 * Every figure is computed here from records the app already keeps and is never stored (DATA.md § 5, privacy check).
 * The page is not a place: LabApp keeps the saved place on the last paragraph and writes nothing while it is in front.
 */
import { useEffect, useState } from 'react'
import { useReaderLanguage, useReaderText } from '../../../i18n/useReaderCopy'
import { readerNumber } from '../../../i18n/readerCopy'
import { readLabHighlights } from '../../labHighlights'
import { fetchReadingTime, readPending, withPending } from '../../labReadingTime'
import { readSupabaseAccessToken } from '../../labAuth'
import { endDate, endFigures, type EndFigures } from './frontMatter'
import { NrCased } from './NrQuietLine'

/** Where The End's figures come from (DATA.md § 5): the ledger (the account's rows and this device's pending time), the marks, the contents. */
export interface NrEndSource {
  bookId: string
  privateBook: boolean
  chapters: number
  /** Signed in: the ledger is the account's (read with the session's token); signed out, only this device's pending time. */
  signedIn: boolean
  /** The owner of this device's pending time: the account id, or null for a guest. */
  owner: string | null
}

export function useEndFigures(source: NrEndSource | null): EndFigures | null {
  const [figures, setFigures] = useState<EndFigures | null>(null)
  const key = source ? `${source.bookId}|${source.privateBook}|${source.chapters}|${source.signedIn ? 1 : 0}|${source.owner}` : ''
  useEffect(() => {
    if (!source) { setFigures(null); return }
    let live = true
    void (async () => {
      const token = source.signedIn ? await readSupabaseAccessToken().catch(() => null) : null
      const remote = token ? await fetchReadingTime(token).catch(() => null) : null
      const pending = readPending(source.owner)
      // Signed in, the ledger is the account's; a failed or switched-off ledger shows no dates (DATA.md § 5).
      const ledger = remote ? withPending(remote.rows, pending) : source.signedIn ? null : withPending([], pending)
      if (!live) return
      setFigures(endFigures({
        bookId: source.bookId,
        privateBook: source.privateBook,
        chapters: source.chapters,
        ledger: ledger && ledger.length ? ledger : null,
        marks: readLabHighlights(),
      }))
    })()
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return figures
}

export function NrEndPage({ surface, fullTitle, source, onSummary, share, onLibrary }: {
  /** 'spread': the right-hand page facing the last text page; 'sheet': the margin reader's own sheet; 'page': the phone. */
  surface: 'spread' | 'sheet' | 'page'
  /** "Moby-Dick; or, The Whale" (DATA.md § 9). */
  fullTitle: string
  source: NrEndSource
  onSummary: () => void
  /** Production's finished card (useFinishedCard): absent for a guest or where the feature is off. */
  share: { title: string; busy: boolean; onShare: () => void } | null
  onLibrary: () => void
}) {
  const t = useReaderText()
  const lang = useReaderLanguage()
  // Null while the figures are read: the page stands without its two lines until they are in.
  const figures = useEndFigures(source)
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
  // The page stands once its figures are read (a moment, from this device and the ledger), whole, not in two steps.
  if (!figures) return <section className={`nr-end-page is-${surface}`} aria-busy="true" />
  return <section className={`nr-end-page is-${surface}`} data-testid="nr-end-page" aria-label={t('nr.end.theEnd')}
    onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()} onClick={event => event.stopPropagation()}>
    <h2 className="nr-end-heading" data-testid="nr-end-heading">{t('nr.end.theEnd')}</h2>
    <div className="nr-end-hair" aria-hidden="true" />
    <div className="nr-end-book" data-testid="nr-end-book">{fullTitle}</div>
    {dates.length > 0 && <div className="nr-end-dates" data-testid="nr-end-dates">
      {dates.map((part, index) => <span key={index}>{index > 0 && <span className="nr-sep"> · </span>}<NrCased template={part.template} vars={{ date: part.date }} /></span>)}
    </div>}
    {counts.length > 0 && <div className="nr-end-counts" data-testid="nr-end-counts">{counts.join(' · ')}</div>}
    <div className="nr-end-mark" aria-hidden="true">⁂</div>
    <div className="nr-end-actions">
      <button type="button" className="nr-end-action nr-lc" data-testid="nr-end-action" data-action="summary" onClick={onSummary}>{t('nr.end.summary')}</button>
    </div>
    <div className="nr-end-actions">
      {share && <><button type="button" className="nr-end-action" data-testid="nr-end-action" data-action="share" disabled={share.busy} onClick={share.onShare}>
        <NrCased template={t('nr.end.share', { title: '{title}' })} vars={{ title: share.title }} />
      </button><span className="nr-sep" aria-hidden="true"> · </span></>}
      <button type="button" className="nr-end-action nr-lc" data-testid="nr-end-action" data-action="library" onClick={onLibrary}>{t('nr.end.backToLibrary')}</button>
    </div>
  </section>
}
