/**
 * The title page and the introduction (DESIGN-RULES.md 15.2–15.6; NEW-BEHAVIOUR.md N-48, N-50; build/DATA.md § 3,
 * § 9, § 11): one sequence of pages before chapter 1, full screen, with no top bar and no foot line, and a quiet ← in
 * the page's corner. The way forward is the page turn only (key, click, swipe); turning past the last page opens
 * chapter 1, turning back from chapter 1's first page comes back here (LabApp).
 *
 * The pages are one flow set in columns, the way the reference pages set them: each leaf shows one column of the same
 * flow through its own window. The spread's first leaf pair is the cover facing the title page. Only the window of the
 * title page's own leaf carries the test ids; the other leaf's copy is the same text, hidden from assistive technology.
 *
 * Nothing here writes a place or a preference: the pill hands its choice to LabApp (updatePrefs), and LabApp suspends
 * place writes while these pages are in front (R-048).
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { NrSpreadBook } from '../core/NrSpreadBook'
import { useReaderText } from '../../../i18n/useReaderCopy'
import { difficultyDots, frontEndsOnLeft, frontPhonePage, frontSpread, frontSpreadCount } from './frontMatter'
import { NrQuietLine, type NrNotice } from './NrQuietLine'

export interface NrFrontEdition {
  key: string
  /** "original · 1851", "modern english · ai" (rule 15.6, 15.6a). */
  name: string
  /** Filled dots of five, or null when production has no rating for the edition (DATA.md § 3). */
  dots: number | null
}

interface IntroData {
  author?: { name?: string; years?: string; occupation?: string; biography?: string }
}
interface PrimerData {
  opening?: string
  structure?: Array<{ title?: string; text?: string }>
  people?: Array<{ name?: string; role?: string; text?: string }>
}
interface FrontData { intro: IntroData | null; primer: PrimerData | null; portrait: string | null }

const dataMemory = new Map<string, Promise<FrontData>>()

async function readJson<T>(url: string): Promise<T | null> {
  try {
    const response = await fetch(url, { credentials: 'same-origin' })
    if (!response.ok) return null
    return await response.json() as T
  } catch {
    return null
  }
}

/** The library's own files for the book (DATA.md § 11), read once per page; a missing file is a missing part. */
/** The library's biographies mark a title in italics with *…* or _…_: drawn as italics, never as the marks. */
function withItalics(text: string): ReactNode[] {
  return text.split(/([*_][^*_]+[*_])/g).filter(Boolean)
    .map((part, i) => /^[*_].+[*_]$/.test(part) ? <em key={i}>{part.slice(1, -1)}</em> : part)
}

export function loadFrontData(bookId: string): Promise<FrontData> {
  let pending = dataMemory.get(bookId)
  if (!pending) {
    const id = encodeURIComponent(bookId)
    pending = Promise.all([
      readJson<IntroData>(`/lab/library_2/intro-data/${id}.json?v=20261112onesentence`),
      readJson<PrimerData>(`/lab/library_2/primer-data/${id}.en.json`),
      readJson<{ books?: Array<{ bookId: string; imageIds?: string[] }>; images?: Array<{ id: string; publicPath?: string }> }>('/lab/library_2/author-images.json?v=20260929reviewed'),
    ]).then(([intro, primer, manifest]) => {
      const entry = manifest?.books?.find(book => book.bookId === bookId)
      const image = entry?.imageIds?.map(imageId => manifest?.images?.find(item => item.id === imageId)).find(item => item?.publicPath)
      return { intro, primer, portrait: image?.publicPath ?? null }
    })
    dataMemory.set(bookId, pending)
  }
  return pending
}

/** The cover the library shows (`coverArtSrc`, app/public/lab/book-cover.js). */
export function frontCoverSrc(bookId: string): string {
  return `/covers/v2/${encodeURIComponent(bookId)}.webp?v=20261201`
}

/** A structure row's title "Chapters 1–27 · A bed, a friend and a ship": the range in small capitals, the name in italic. */
function splitRow(title: string): { range: string; name: string | null } {
  const at = title.indexOf(' · ')
  return at < 0 ? { range: title, name: null } : { range: title.slice(0, at), name: title.slice(at + 3) }
}

const stopped = (text: string) => (/[.!?…]$/.test(text) ? text : `${text}.`)

/** The opening's first words in small capitals, as the drawn introduction sets them ("Ishmael goes to sea"). */
function leadWords(text: string): { lead: string; rest: string } {
  const match = /^((?:\S+\s+){3}\S+)(\s[\s\S]*)?$/.exec(text)
  return match ? { lead: match[1], rest: match[2] ?? '' } : { lead: '', rest: text }
}

export interface NrFrontMatterProps {
  /** 'spread': the two-page book with the cover; 'page': one page at a time (phone, one pane). */
  surface: 'spread' | 'page'
  bookId: string
  title: string
  subtitle?: string | null
  editions: readonly NrFrontEdition[]
  chosen: string
  /** The opening line, already cut (frontMatter.ts openingLine), or null until chapter 1's text is in. */
  opening: string | null
  /** "⁂ the whole book · primer · summary" (rule 8.2): not on a first visit (F002), shown on a later one (F013). */
  wholeBook: { primer: boolean; onPrimer: () => void; onSummary: () => void } | null
  /** The one quiet line under the opening line: account, or offline (N-50). */
  notice: NrNotice | null
  offline: boolean
  /** Open on the last page (turning back from chapter 1). */
  startAtEnd?: boolean
  /**
   * Only the introduction's last leaf, on the left page facing chapter 1's opening (rule 5.3: the introduction ends
   * on a left-hand page). LabApp draws chapter 1 beside it; nothing here takes keys or clicks.
   */
  facingOnly?: boolean
  onChoose: (key: string) => void
  onBack: () => void
  /** Turned past the last page: chapter 1. `facing` when the introduction ends on a left-hand page (rule 5.3). */
  onFinish: (facing: boolean) => void
  /** The front matter's pages, for LabApp's page count and chapter 1's facing leaf. */
  onLayout?: (info: { pages: number; endsOnLeft: boolean }) => void
}

export function NrFrontMatter(props: NrFrontMatterProps) {
  const { surface, bookId, title, subtitle, editions, chosen, opening, wholeBook, notice, offline, startAtEnd, facingOnly = false, onChoose, onBack, onFinish, onLayout } = props
  const t = useReaderText()
  const [data, setData] = useState<FrontData | null>(null)
  const [hover, setHover] = useState<string | null>(null)
  const [columns, setColumns] = useState(0)
  const [page, setPage] = useState(0)
  const startedAtEnd = useRef(false)
  const flowRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    let live = true
    setData(null)
    void loadFrontData(bookId).then(loaded => { if (live) setData(loaded) })
    return () => { live = false }
  }, [bookId])

  const spread = surface === 'spread'
  // On the spread, an introduction that ends on a left-hand page ends on the spread that faces chapter 1: that spread
  // is LabApp's (chapter 1 on the right, `facingOnly` on the left), so the pages here stop one spread before it.
  const facingEnd = spread && frontEndsOnLeft(columns)
  const lastPage = spread ? frontSpreadCount(columns) - 1 - (facingEnd ? 1 : 0) : Math.max(0, columns - 1)

  // The flow's columns, counted from where its last part ends (fonts and images in).
  const measure = useCallback(() => {
    const flow = flowRef.current
    if (!flow) return
    const step = flow.clientWidth + parseFloat(getComputedStyle(flow).columnGap || '0')
    const left = flow.getBoundingClientRect().left
    let right = left
    for (const child of Array.from(flow.querySelectorAll<HTMLElement>('.nr-front-flow > *'))) {
      for (const rect of Array.from(child.getClientRects())) if (rect.width > 0) right = Math.max(right, rect.right)
    }
    const count = Math.max(1, Math.floor((right - left - 1) / Math.max(1, step)) + 1)
    setColumns(current => current === count ? current : count)
  }, [])
  useLayoutEffect(() => {
    if (!data) return
    measure()
    let live = true
    void document.fonts?.ready.then(() => { if (live) measure() })
    window.addEventListener('resize', measure)
    return () => { live = false; window.removeEventListener('resize', measure) }
  }, [data, measure, opening, notice, wholeBook, surface, chosen])

  useEffect(() => {
    if (!columns) return
    onLayout?.({ pages: columns, endsOnLeft: spread && frontEndsOnLeft(columns) })
    if (startAtEnd && !startedAtEnd.current) { startedAtEnd.current = true; setPage(lastPage) }
    else setPage(current => Math.min(current, lastPage))
  }, [columns, lastPage, onLayout, spread, startAtEnd])

  const next = useCallback(() => {
    if (!columns) return
    if (page < lastPage) setPage(page + 1)
    else onFinish(facingEnd)
  }, [columns, facingEnd, lastPage, onFinish, page])
  const prev = useCallback(() => { setPage(current => Math.max(0, current - 1)) }, [])

  // The keys turn these pages, not the chapter behind them (captured before the reader's own listeners).
  useEffect(() => {
    if (facingOnly) return
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, [contenteditable="true"]')) return
      const forward = event.key === 'ArrowRight' || event.key === 'PageDown' || event.key === ' ' || event.key === 'j'
      const back = event.key === 'ArrowLeft' || event.key === 'PageUp' || event.key === 'k'
      if (event.key === 'Escape' || event.key === 'l') { event.preventDefault(); event.stopImmediatePropagation(); onBack(); return }
      if (!forward && !back) return
      event.preventDefault()
      event.stopImmediatePropagation()
      if (forward) next(); else prev()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [facingOnly, next, prev, onBack])

  // A click on a page turns it (the right half forward, the left back); a swipe on the phone.
  const touch = useRef<{ x: number; y: number } | null>(null)
  const onClick = (event: React.MouseEvent) => {
    if ((event.target as HTMLElement).closest('button, a')) return
    if (event.clientX >= window.innerWidth / 2) next(); else prev()
  }
  const onTouchStart = (event: React.TouchEvent) => { const point = event.touches[0]; touch.current = point ? { x: point.clientX, y: point.clientY } : null }
  const onTouchEnd = (event: React.TouchEvent) => {
    const start = touch.current
    const point = event.changedTouches[0]
    touch.current = null
    if (!start || !point) return
    const dx = point.clientX - start.x
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(point.clientY - start.y)) return
    if (dx < 0) next(); else prev()
  }

  const shown = hover ?? chosen
  const dots = editions.find(edition => edition.key === shown)?.dots ?? null
  const author = data?.intro?.author
  const primer = data?.primer
  const structure = (primer?.structure ?? []).filter(row => row.title && row.text)
  const people = (primer?.people ?? []).filter(row => row.name && row.text)
  const hasIntro = !!(primer?.opening || structure.length || people.length)

  const flow = (ids: boolean): ReactNode => {
    const id = (value: string) => ids ? value : undefined
    const lead = primer?.opening ? leadWords(primer.opening) : null
    return <div className="nr-front-flow" data-testid={id('nr-title-page')}>
      <div className="nr-tp">
        {author?.name && <div className="nr-tp-author" data-testid={id('nr-title-author')}>{author.name}</div>}
        <div className="nr-tp-title" data-testid={id('nr-title-title')}>{title}</div>
        {subtitle && <div className="nr-tp-subtitle" data-testid={id('nr-title-subtitle')}>{subtitle}</div>}
        {editions.length > 0 && <div className="nr-tp-pills" role="group">
          {editions.map(edition => <button key={edition.key} type="button" className={`nr-tp-pill${edition.key === chosen ? ' is-on' : ''}${hover === edition.key && edition.key !== chosen ? ' is-hover' : ''}`}
            data-testid={id('nr-edition-pill')} aria-pressed={edition.key === chosen} tabIndex={ids ? 0 : -1}
            onPointerEnter={() => setHover(edition.key)} onPointerLeave={() => setHover(current => current === edition.key ? null : current)}
            onFocus={() => setHover(edition.key)} onBlur={() => setHover(null)}
            onClick={() => { if (edition.key !== chosen) onChoose(edition.key) }}>{edition.name}</button>)}
        </div>}
        {dots != null && <div className="nr-tp-difficulty" data-testid={id('nr-difficulty')} aria-label={`${t('nr.title.difficulty')} ${dots}/5`}>
          <span className="nr-lc">{t('nr.title.difficulty')}</span> <span className="nr-tp-dots" aria-hidden="true">{difficultyDots(dots)}</span>
        </div>}
        {opening && <div className="nr-tp-opening" data-testid={id('nr-title-opening')}>{opening}</div>}
        {wholeBook && <div className="nr-primer-line nr-tp-whole" data-testid={id('nr-whole-book-line')}>
          <span className="nr-ast" aria-hidden="true">⁂</span>{' '}
          <span className="nr-lc">{t('start.wholeBook')}</span>
          {wholeBook.primer && <><span className="nr-sep" aria-hidden="true"> · </span>
            <button type="button" className="nr-head-link" data-testid={id('nr-primer-line-primer')} tabIndex={ids ? 0 : -1} onClick={wholeBook.onPrimer}>{t('card.primer')}</button></>}
          <span className="nr-sep" aria-hidden="true"> · </span>
          <button type="button" className="nr-head-link" data-testid={id('nr-primer-line-summary')} tabIndex={ids ? 0 : -1} onClick={wholeBook.onSummary}>{t('card.summary')}</button>
        </div>}
        {notice && <div className="nr-tp-quiet">{ids ? <NrQuietLine notice={notice} /> : <span className="nr-notice"><NrQuietLineCopy notice={notice} /></span>}</div>}
      </div>
      {author?.name && <div className="nr-author" data-testid={id('nr-author-block')}>
        {data?.portrait && <img className="nr-author-portrait" data-testid={id('nr-author-portrait')} src={data.portrait} alt="" />}
        <div className="nr-author-text">
          <div className="nr-author-label nr-lc" data-testid={id('nr-author-label')}>{t('nr.title.theAuthor')}</div>
          <div className="nr-author-line"><span className="nr-author-name" data-testid={id('nr-author-name')}>{author.name}</span>{author.years && <> <span className="nr-author-years" data-testid={id('nr-author-years')}>{author.years}</span></>}</div>
          {author.occupation && <div className="nr-author-note" data-testid={id('nr-author-note')}>{author.occupation}</div>}
          {author.biography && <p className="nr-author-bio">{withItalics(author.biography)}</p>}
        </div>
      </div>}
      {/* Offline with the introduction not on this device: its head alone, at 40% ink (N-50). */}
      {!hasIntro && offline && <div className="nr-intro-head is-offline" data-testid={id('nr-intro-head')}><span>{t('nr.title.introduction')}</span></div>}
      {hasIntro && <>
        {/* On the spread, while the offline line shows, "introduction" stands at 40 % ink (STATES.md F271 change 3); the
            phone page draws it in full ink with its text (F016 change 1). Q-S6-04. */}
        <div className={`nr-intro-head${spread && notice?.kind === 'offline' ? ' is-offline' : ''}`} data-testid={id('nr-intro-head')}><span>{t('nr.title.introduction')}</span><i className="nr-intro-rule" aria-hidden="true" /></div>
        {lead && <p className="nr-intro-p is-first">{lead.lead && <span className="nr-intro-lead">{lead.lead}</span>}{lead.rest}</p>}
        {structure.length > 0 && <div className="nr-intro-section" data-testid={id('nr-intro-section')} data-section="structure">{t('nr.title.structure')}</div>}
        {structure.map((row, index) => {
          const parts = splitRow(row.title!)
          return <p key={`s${index}`} className="nr-intro-p is-row"><span className="nr-intro-range">{parts.range}</span>{parts.name && <> · <i>{stopped(parts.name)}</i></>} {row.text}</p>
        })}
        {people.length > 0 && <div className="nr-intro-section" data-testid={id('nr-intro-section')} data-section="people">{t('nr.title.peopleIdeas')}</div>}
        {people.map((row, index) => <p key={`p${index}`} className="nr-intro-p is-row"><span className="nr-intro-name">{row.name}</span>{row.role && <> · <i>{stopped(row.role)}</i></>} {row.text}</p>)}
      </>}
    </div>
  }

  const back = <button type="button" className="nr-title-back" data-testid="nr-title-back" aria-label={t('top.backToLibrary')} onClick={onBack}>←</button>

  if (!data) return <div className={`nr-front is-${surface}`} aria-busy="true" />

  if (spread) {
    const leaves = frontSpread(page)
    const lastColumn = Math.max(0, columns - 1)
    const leftColumn = facingOnly ? lastColumn : leaves.left.column
    const rightColumn = facingOnly ? null : leaves.right.column != null && leaves.right.column < Math.max(1, columns) ? leaves.right.column : null
    const leafWindow = (side: 'left' | 'right', column: number | null, ids: boolean, measured: boolean) => <div className={`nr-front-win is-${side}`} data-testid="nr-text"
      // Only the introduction's running prose is book text; the title page and the cover are judged to the pixel (COMPARE.md § 5).
      data-compare={column != null && column > 0 ? 'flow' : undefined}>
      {column != null && <div className="nr-front-clip" aria-hidden={ids ? undefined : true}>
        <div className="nr-front-columns" ref={measured ? flowRef : undefined} style={{ transform: `translateX(calc(${-column} * (100% + var(--nr-front-gap))))` }}>{flow(ids)}</div>
      </div>}
      {column == null && side === 'left' && !facingOnly && <div className="nr-front-cover">
        <img src={frontCoverSrc(bookId)} alt="" onError={event => { const frame = event.currentTarget.parentElement; if (frame) frame.hidden = true }} />
      </div>}
    </div>
    if (facingOnly) {
      return <div className="nr-front is-spread is-facing" data-testid="nr-front-facing">
        <div className="nr-front-book">
          <div className="nr-page is-left nr-front-leaf">
            <div className="nr-page-shade" />
            <div className="nr-running-head" data-testid="nr-running-head-left">{t('nr.title.introduction')}</div>
            <div className="nr-folio" data-testid="nr-folio-left">{frontSpread(Math.ceil(lastColumn / 2)).left.folio}</div>
          </div>
          {leafWindow('left', lastColumn, false, true)}
        </div>
      </div>
    }
    // The ids stand on the right leaf's copy: the title page's own leaf, then each spread's right page.
    return <div className="nr-front is-spread" data-testid="nr-front" data-front-page={page} onClick={onClick}>
      <div className="nr-front-book">
        <NrSpreadBook
          left={{ runningHead: leftColumn != null && leaves.left.runningHead ? t('nr.title.introduction') : null, folio: leftColumn != null ? leaves.left.folio || null : null }}
          right={{ runningHead: rightColumn != null && leaves.right.runningHead ? t('nr.title.introduction') : null, folio: rightColumn != null ? leaves.right.folio : null }} />
        {leafWindow('left', leftColumn, rightColumn == null, rightColumn == null)}
        {leafWindow('right', rightColumn, rightColumn != null, rightColumn != null)}
      </div>
      {back}
    </div>
  }

  const leaf = frontPhonePage(page)
  return <div className="nr-front is-page" data-testid="nr-front" data-front-page={page} onClick={onClick} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
    <div className="nr-front-win is-page" data-testid="nr-text">
      <div className="nr-front-clip">
        <div className="nr-front-columns" ref={flowRef} style={{ transform: `translateX(calc(${-(leaf.column ?? 0)} * (100% + var(--nr-front-gap))))` }}>{flow(true)}</div>
      </div>
    </div>
    <div className="nr-front-folio" data-testid="nr-progress">{leaf.folio}</div>
    {back}
  </div>
}

/** The quiet line's words without ids, for the hidden copy of the flow (it keeps the flow's columns the same). */
function NrQuietLineCopy({ notice }: { notice: NrNotice }) {
  return <><i className="nr-notice-statement nr-lc">{notice.statement.join(' · ')}</i>{notice.action && <> · <span className="nr-notice-action nr-lc">{notice.action.template}</span></>}</>
}
