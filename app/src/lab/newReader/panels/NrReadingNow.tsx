/**
 * Reading now (slice S2; INTERACTION.md R-063; NEW-BEHAVIOUR.md N-19; F141–F145): the books the reader has begun, the
 * open one ticked and first, then Library →. Production's switcher (LabBookSwitcher) keeps its rows, its loading and
 * its handlers; this draws them in the paper strip under the book title (desktop) or as a bottom card (phone).
 * Offline, a book that is not saved on this device stays listed in 40% ink and does not respond.
 */
import { useMemo } from 'react'
import type { QuickBookRow } from '../../../preReader/quickBookSwitcher'
import { readOfflineBookRecord } from '../../labOfflineBook'
import { useReaderText } from '../../../i18n/useReaderCopy'
import { displayTitle } from '../displayTitles'
import { NrPanelFrame } from './NrPanelFrame'

export interface NrReadingNowProps {
  phone: boolean
  current: { bookId: string; title: string; chapterLabel: string; coverSrc: string; coverSrcSet?: string | null }
  rows: QuickBookRow[]
  loading: boolean
  error: string
  offline: boolean
  onClose: () => void
  onSelect: (row: QuickBookRow) => void
  onLibrary: () => void
}

function buildVersion(): string {
  return typeof __BUILD_VERSION__ === 'string' ? __BUILD_VERSION__ : 'dev'
}

function LibraryGlyph() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="M4 4h4v16H4zM10 4h4v16h-4zM16 5l3-1 4 15-3 1z" /></svg>
}

/** The id `data-book` carries: a library book's id, or `own:<id>` for a reader's own book (STATE-PAGE.md § 6). */
function rowId(row: QuickBookRow): string {
  if (!row.href) return row.bookId
  const own = /[?&]userBook=([^&#]+)/.exec(row.href)?.[1]
  return 'own:' + (own ? decodeURIComponent(own) : row.bookId)
}

export function NrReadingNow({ phone, current, rows, loading, error, offline, onClose, onSelect, onLibrary }: NrReadingNowProps) {
  const t = useReaderText()
  const ordered = useMemo(() => {
    const active = rows.find(row => row.bookId === current.bookId)
    const rest = rows.filter(row => row !== active)
    return [{ row: active ?? null, active: true }, ...rest.map(row => ({ row, active: false }))]
  }, [rows, current.bookId])
  const version = buildVersion()
  const savedHere = (row: QuickBookRow) => {
    const record = readOfflineBookRecord(row.bookId)
    return !!record && record.version === version
  }
  const anchor = typeof document === 'undefined' ? null : document.querySelector<HTMLElement>('[data-testid="nr-header-title"]')
  const left = anchor ? Math.round((anchor.getBoundingClientRect().left - 81) * 4) / 4 : 418
  const place = phone ? { kind: 'sheet' as const } : { kind: 'desktop' as const, x: Math.max(16, left), width: 380 }
  return <NrPanelFrame panel="reading-now" place={place} scrim={phone ? 'sheet' : 'panel'} from="line" label={t('nr.reading.label')} onClose={onClose}
    focus='[data-testid="nr-reading-row"][aria-current="true"]'>
    <div className={`nr-rnow${phone ? ' is-phone' : ''}`}>
      <div className="nr-rnow-head">
        <span className="nr-rnow-label" data-testid="nr-reading-label">{t('nr.reading.label')}</span>
        {phone && <button type="button" className="nr-panel-close" data-testid="nr-panel-close" aria-label={t('sheet.close')} onClick={onClose}>×</button>}
      </div>
      <div className="nr-rnow-list">
        {ordered.map(({ row, active }) => {
          const id = row ? rowId(row) : current.bookId
          const own = id.startsWith('own:')
          const title = row ? (own ? row.title : displayTitle(row.bookId, row.title)) : displayTitle(current.bookId, current.title)
          const shown = own && row?.kind === 'pdf' ? `${title} ${t('nr.reading.yourPdf')}` : title
          const placeLabel = active ? current.chapterLabel : row?.placeLabel ?? row?.chapterLabel ?? ''
          const cover = active ? current.coverSrc || row?.coverSrc : row?.coverSrc
          const inert = !active && offline && (own || !savedHere(row!))
          return <button type="button" key={id} className={`nr-rnow-row${active ? ' is-on' : ''}${inert ? ' is-inert' : ''}`} data-testid="nr-reading-row" data-book={id}
            aria-current={active ? 'true' : undefined} aria-disabled={inert ? 'true' : undefined}
            onClick={() => { if (inert) return; if (active || !row) onClose(); else onSelect(row) }}>
            {own && row?.kind === 'pdf' && !cover
              ? <span className="nr-rnow-pdf" data-testid="nr-reading-row-pdf">{t('nr.reading.pdf')}</span>
              : <span className="nr-rnow-cover">{cover && <img src={cover} alt="" decoding="async" />}</span>}
            <span className="nr-rnow-copy">
              <span className="nr-rnow-title" data-testid="nr-reading-row-title">{shown}</span>
              <span className="nr-rnow-place" data-testid="nr-reading-row-place">{placeLabel}</span>
            </span>
            {active && <span className="nr-rnow-tick" data-testid="nr-reading-row-tick">✓</span>}
          </button>
        })}
        {loading && rows.length === 0 && <p className="nr-rnow-status"><i>{t('switcher.loading')}</i></p>}
        {(offline || error) && <p className="nr-rnow-status" data-testid="nr-reading-status"><i>{offline ? t('switcher.offline') : error === 'That saved place is temporarily unavailable.' ? t('switcher.unavailable') : t('switcher.offline')}</i></p>}
      </div>
      <button type="button" className="nr-rnow-library" data-testid="nr-reading-library" onClick={onLibrary}>
        <LibraryGlyph /><span data-testid="nr-row-label">{t('menu.library')}</span><span className="nr-rnow-arrow" aria-hidden="true">→</span>
      </button>
    </div>
  </NrPanelFrame>
}
