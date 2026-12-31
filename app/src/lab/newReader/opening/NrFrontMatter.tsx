/**
 * The title page and the introduction (DESIGN-RULES.md 15.2–15.6; NEW-BEHAVIOUR.md N-48, N-50; build/DATA.md § 3,
 * § 9, § 11), full screen, with no top bar and no foot line, and a quiet ← in the page's corner. The way forward is the
 * page turn only (key, click, swipe).
 *
 * The book's landing (owner ruling 9 Dec 2026, item 11, option A): on the spread the title page stands on the left page
 * facing chapter 1's first page (`landing`: LabApp draws chapter 1 beside it), with no cover; the cover is seen on the
 * shelf and as the closed book, and never again. The author block and the introduction are one page turn back from
 * there, two columns a spread; turning past their last page comes back to the landing. On the phone the book lands on
 * chapter 1; the title page, the author block and the introduction are one swipe back, one column a page.
 *
 * The margin reader and Compare (owner ruling 10 Dec 2026: "the margin reader should open the margin reader not the two
 * page spread - and show it as two 'pages'", one under the other): the reader's own layout and bar, the title page on
 * the margin reader's sheet and the next page (the author block and the introduction) on the sheet under it, scrolling;
 * on past the last sheet's foot is chapter 1 (`surface="sheet"`).
 *
 * The pages are one flow set in columns, the way the reference pages set them: each leaf shows one column of the same
 * flow through its own window. Only the window of one leaf carries the test ids; the other leaf's copy is the same
 * text, hidden from assistive technology.
 *
 * Nothing here writes a place or a preference: the pill hands its choice to LabApp (updatePrefs), and LabApp suspends
 * place writes while these pages are in front (R-048).
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { frontPicture, keptTitle, type FrontBeside, type FrontFold } from './frontFold'
import { NrTitleEngraving } from './NrTitleEngraving'
import { NrSpreadBook } from '../core/NrSpreadBook'
import { useReaderText } from '../../../i18n/useReaderCopy'
import { difficultyDots, frontPhonePage, frontSpread, frontSpreadCount } from './frontMatter'
import { NrQuietLine, type NrNotice } from './NrQuietLine'

export interface NrFrontEdition {
  key: string
  /** "original · 1851", "modern english · ai" (rule 15.6, 15.6a). */
  name: string
  /** Filled dots of five, or null when production has no rating for the edition (DATA.md § 3). */
  dots: number | null
}

/**
 * The author block after the title page (portrait, "the author", name and years, occupation, biography). Off for now
 * (owner ruling, Anders, 10 Dec 2026: "Let's skip the about author content for now"): the title page keeps the
 * author's name and the introduction follows it directly. Set to true to bring the block back; the portrait's file
 * (author-images.json) is read only while it is on.
 */
export const SHOW_AUTHOR_BLOCK = false

/**
 * The front-matter pages (the introduction, the structure, the people) go on every surface (Anders, 16 Dec 2026,
 * leather book): the title page leads straight to chapter 1. The introduction and the structure are the whole-book
 * Primer, the people the Character gallery, both opened from the whole-book line. Set to true to bring the pages back.
 */
export const SHOW_INTRO_PAGES = false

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
      SHOW_AUTHOR_BLOCK
        ? readJson<{ books?: Array<{ bookId: string; imageIds?: string[] }>; images?: Array<{ id: string; publicPath?: string }> }>('/lab/library_2/author-images.json?v=20260929reviewed')
        : Promise.resolve(null),
    ]).then(([intro, primer, manifest]) => {
      const entry = manifest?.books?.find(book => book.bookId === bookId)
      const image = entry?.imageIds?.map(imageId => manifest?.images?.find(item => item.id === imageId)).find(item => item?.publicPath)
      return { intro, primer, portrait: image?.publicPath ?? null }
    })
    dataMemory.set(bookId, pending)
  }
  return pending
}


/** A structure row's title "Chapters 1–27 · A bed, a friend and a ship": the range in small capitals, the name in italic. */
function splitRow(title: string): { range: string; name: string | null } {
  const at = title.indexOf(' · ')
  return at < 0 ? { range: title, name: null } : { range: title.slice(0, at), name: title.slice(at + 3) }
}

const id2 = (ids: boolean, value: string) => ids ? value : undefined

const stopped = (text: string) => (/[.!?…]$/.test(text) ? text : `${text}.`)

/** The opening's first words in small capitals, as the drawn introduction sets them ("Ishmael goes to sea"). */
function leadWords(text: string): { lead: string; rest: string } {
  const match = /^((?:\S+\s+){3}\S+)(\s[\s\S]*)?$/.exec(text)
  return match ? { lead: match[1], rest: match[2] ?? '' } : { lead: '', rest: text }
}

export interface NrFrontMatterProps {
  /**
   * 'spread': the two-page book; 'page': one page at a time (phone, one pane); 'sheet': the margin reader and Compare,
   * the title page's sheet with the next page's under it, scrolling, the bar above (owner ruling 10 Dec 2026).
   */
  surface: 'spread' | 'page' | 'sheet'
  bookId: string
  title: string
  subtitle?: string | null
  editions: readonly NrFrontEdition[]
  chosen: string
  both?: boolean
  aidOpen?: boolean
  /**
   * The whole-book line (Anders, 16 Dec 2026, set like the Colossians title page): ⁂ on its own line, then
   * "Primer · Character gallery · Summary" in plain italic, widely spaced. `characters` opens the Character gallery
   * (the book's people), shown when the book has them.
   */
  wholeBook: { primer: boolean; onPrimer: () => void; onSummary: () => void; onCharacters?: () => void } | null
  /** The one quiet line at the title page's foot: account, or offline (N-50). */
  notice: NrNotice | null
  offline: boolean
  /** Open on the last page (turning back from chapter 1). */
  startAtEnd?: boolean
  /**
   * The spread's landing: only the title page, on the left page facing chapter 1's first page, which LabApp draws beside
   * it. Nothing here takes keys or page clicks then; the pills and the whole-book line still answer.
   */
  landing?: boolean
  /**
   * The spread's pages start with the title page (iii), as on a layout with no landing spread (the margin reader,
   * Compare): the first opening there lands on this spread, the title page on the left. Else they are the author block
   * and the introduction only, before the landing. The phone's always start with it.
   */
  onSideBySide?: () => void
  /** The phone: these pages fold from the finger (audio/NrPageSlide.tsx). */
  fold?: FrontFold
  withTitle?: boolean
  /** The landing's title page is drawn (its data in): the book opening may swing onto it (openingBridge.ts). */
  onReady?: () => void
  onChoose: (key: string) => void
  onBack: () => void
  /** Turned past the last page: the landing (the title page facing chapter 1; on the phone chapter 1). */
  onFinish: () => void
  /** The front matter's pages, for LabApp's page count. */
  onLayout?: (info: { pages: number }) => void
}

export function NrFrontMatter(props: NrFrontMatterProps) {
  const { surface, bookId, title, subtitle, editions, chosen, wholeBook, notice, offline, startAtEnd, landing = false, withTitle: titleFirst = false, onReady, onChoose, onBack, onFinish, onLayout } = props
  const t = useReaderText()
  const [data, setData] = useState<FrontData | null>(null)
  const [hover, setHover] = useState<string | null>(null)
  const [columns, setColumns] = useState(0)
  const [page, setPage] = useState(0)
  const startedAtEnd = useRef(false)
  // How the edition list was last used: Chromium and WebKit count a list pressed by pointer as :focus-visible.
  const listBy = useRef<'pointer' | 'key' | null>(null)
  const flowRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    let live = true
    setData(null)
    void loadFrontData(bookId).then(loaded => { if (live) setData(loaded) })
    return () => { live = false }
  }, [bookId])

  const spread = surface === 'spread'
  const sheet = surface === 'sheet'
  // The spread's front matter is the author block and the introduction (the title page faces chapter 1), unless the
  // layout has no landing spread; the phone's starts with the title page.
  const withTitle = !spread || titleFirst
  // The phone's pages (owner ruling 11 Dec 2026: "too much going on in one page"): page 0 is the book's welcome page
  // alone (author, title, edition pills, difficulty, the quote, the book's primer and summary, the account line);
  // the introduction's columns follow it as ordinary pages, page 1 on.
  const phonePages = surface === 'page'
  const introPresent = SHOW_INTRO_PAGES && (offline || !!(data?.primer?.opening || data?.primer?.structure?.some(row => row.title && row.text) || data?.primer?.people?.some(row => row.name && row.text))
    || (SHOW_AUTHOR_BLOCK && !!data?.intro?.author?.name))
  const lastPage = spread ? frontSpreadCount(columns) - 1 : phonePages ? (introPresent ? Math.max(0, columns) : 0) : Math.max(0, columns - 1)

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
    if (!data || landing || sheet) return
    measure()
    let live = true
    void document.fonts?.ready.then(() => { if (live) measure() })
    window.addEventListener('resize', measure)
    return () => { live = false; window.removeEventListener('resize', measure) }
  }, [data, landing, sheet, measure, notice, wholeBook, surface, chosen])
  // The margin reader's sheets scroll: the title page's sheet and the next one are its two pages, laid out once drawn.
  const sheetRef = useRef<HTMLDivElement | null>(null)
  useLayoutEffect(() => {
    if (!sheet || !data) return
    onLayout?.({ pages: 2 })
    const box = sheetRef.current
    if (box && startAtEnd && !startedAtEnd.current) { startedAtEnd.current = true; box.scrollTop = box.scrollHeight }
  }, [sheet, data, onLayout, startAtEnd])

  useEffect(() => {
    if (!columns) return
    onLayout?.({ pages: phonePages ? lastPage + 1 : columns })
    if (startAtEnd && !startedAtEnd.current) { startedAtEnd.current = true; setPage(lastPage) }
    else setPage(current => Math.min(current, lastPage))
  }, [columns, lastPage, onLayout, startAtEnd, phonePages])
  // The landing's title page is drawn once its data is in.
  useEffect(() => { if (landing && data) onReady?.() }, [landing, data, onReady])

  const next = useCallback(() => {
    if (!columns) return
    if (page < lastPage) setPage(page + 1)
    else onFinish()
  }, [columns, lastPage, onFinish, page])
  const prev = useCallback(() => { setPage(current => Math.max(0, current - 1)) }, [])
  // Folded from the finger (frontFold.ts): the pages hand over pictures of themselves; a tap still turns at once.
  const pageRef = useRef<HTMLDivElement | null>(null)
  const { fold } = props
  useEffect(() => {
    if (!fold || !phonePages || landing) return
    const beside = (direction: 1 | -1): FrontBeside | null => {
      const root = pageRef.current, to = page + direction
      if (!root || !columns || to < 0) return null
      const here = frontPicture(root)
      if (page === 0) fold.title = keptTitle(bookId, chosen, here)
      fold.taken = true
      if (to > lastPage) return { here, turn: onFinish }
      flushSync(() => setPage(to))
      const picture = frontPicture(root)
      flushSync(() => setPage(page))
      return { here, picture, turn: () => setPage(to) }
    }
    fold.beside = beside
    return () => { if (fold.beside === beside) fold.beside = null }
  }, [fold, phonePages, landing, page, columns, lastPage, onFinish, bookId, chosen])
  // Kept as it stands before any turn off it, a tap's too.
  const keepTitle = () => { if (fold && page === 0 && pageRef.current) fold.title = keptTitle(bookId, chosen, frontPicture(pageRef.current)) }

  // The keys turn these pages, not the chapter behind them (captured before the reader's own listeners).
  useEffect(() => {
    if (landing) return
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      // A title-page aid (or edition picker) owns its keys until it closes.
      if (props.aidOpen || document.querySelector('[data-testid="nr-panel"]')) return
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
      // The sheets scroll as the margin reader does; at their foot the next step down is chapter 1 (no control for it,
      // rule 15.2), and Escape goes back to the library.
      if (sheet) {
        const box = sheetRef.current
        if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); onBack(); return }
        const down = event.key === 'ArrowDown' || event.key === 'PageDown' || event.key === ' ' || event.key === 'ArrowRight' || event.key === 'j'
        const up = event.key === 'ArrowUp' || event.key === 'PageUp' || event.key === 'ArrowLeft' || event.key === 'k'
        if (!box || (!down && !up)) return
        event.preventDefault()
        event.stopImmediatePropagation()
        if (down && box.scrollTop + box.clientHeight >= box.scrollHeight - 2) { onFinish(); return }
        const line = event.key === 'ArrowDown' || event.key === 'ArrowUp' ? 40 : box.clientHeight * 0.9
        box.scrollBy({ top: down ? line : -line })
        return
      }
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
  }, [landing, sheet, next, prev, onBack, onFinish, props.aidOpen])

  // A click on a page turns it (the right half forward, the left back); a swipe on the phone.
  const touch = useRef<{ x: number; y: number } | null>(null)
  const onClick = (event: React.MouseEvent) => {
    if ((event.target as HTMLElement).closest('button, a, select')) return
    keepTitle()
    if (event.clientX >= window.innerWidth / 2) next(); else prev()
  }
  const onTouchStart = (event: React.TouchEvent) => { if (fold) fold.taken = false; const point = event.touches[0]; touch.current = point && !(event.target as HTMLElement).closest('select') ? { x: point.clientX, y: point.clientY } : null }
  const onTouchEnd = (event: React.TouchEvent) => {
    const start = touch.current
    const point = event.changedTouches[0]
    touch.current = null
    if (!start || !point || fold?.taken) return
    const dx = point.clientX - start.x
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(point.clientY - start.y)) return
    keepTitle()
    if (dx < 0) next(); else prev()
  }

  const shown = hover ?? chosen
  const dots = editions.find(edition => edition.key === shown)?.dots ?? null
  const author = data?.intro?.author
  // The author block is drawn only while SHOW_AUTHOR_BLOCK is on; the title page's byline uses `author` either way.
  const authorBlock = SHOW_AUTHOR_BLOCK && !!author?.name
  const primer = data?.primer
  const structure = (primer?.structure ?? []).filter(row => row.title && row.text)
  const people = (primer?.people ?? []).filter(row => row.name && row.text)
  const hasIntro = SHOW_INTRO_PAGES && !!(primer?.opening || structure.length || people.length)
  // On the spread a book with neither an author block nor an introduction has nothing one turn back: the landing stays.
  const nothingBack = spread && !landing && !withTitle && !!data && !authorBlock && !hasIntro && !(SHOW_INTRO_PAGES && offline)
  useEffect(() => { if (nothingBack) onFinish() }, [nothingBack, onFinish])

  const titleBlock = (ids: boolean, withLines = true): ReactNode => {
    const id = (value: string) => ids ? value : undefined
    return <div className="nr-tp">
        {ids && (landing || sheet || !spread) && <NrTitleEngraving key={bookId} bookId={bookId} />}
        {author?.name && <div className="nr-tp-author" data-testid={id('nr-title-author')}>{author.name}</div>}
        <div className="nr-tp-title" data-testid={id('nr-title-title')}>{title}</div>
        {subtitle && <div className="nr-tp-subtitle" data-testid={id('nr-title-subtitle')}>{subtitle}</div>}
        {editions.length > 0 && <div className="nr-tp-pills" role="group">
          {editions.length >= 4 ? <select className="nr-tp-pill" aria-label={t('top.edition')} value={chosen}
            data-testid={id('nr-edition-select')} tabIndex={ids ? 0 : -1}
            onPointerDown={() => { listBy.current = 'pointer' }} onKeyDown={() => { listBy.current = 'key' }} onChange={event => {
              const list = event.currentTarget
              onChoose(list.value)
              // Chosen by pointer: the arrow keys go back to turning pages, instead of changing the edition again.
              if (listBy.current === 'pointer') list.blur()
            }}>
            {editions.map(edition => <option key={edition.key} value={edition.key}>{edition.name}</option>)}
          </select> : editions.map(edition => <button key={edition.key} type="button" className={`nr-tp-pill${!props.both && edition.key === chosen ? ' is-on' : ''}${hover === edition.key && edition.key !== chosen ? ' is-hover' : ''}`}
            data-testid={id('nr-edition-pill')} aria-pressed={!props.both && edition.key === chosen} tabIndex={ids ? 0 : -1}
            onPointerEnter={() => setHover(edition.key)} onPointerLeave={() => setHover(current => current === edition.key ? null : current)}
            onFocus={() => setHover(edition.key)} onBlur={() => setHover(null)}
            onClick={() => { if (props.both || edition.key !== chosen) onChoose(edition.key) }}>{edition.name}</button>)}
          {props.onSideBySide && spread && editions.length === 2 && <button type="button" className={`nr-tp-pill${props.both ? ' is-on' : ''}`}
            data-testid={id('nr-title-compare')} aria-pressed={!!props.both} tabIndex={ids ? 0 : -1}
            onClick={props.onSideBySide}>{t('nr.edition.sideBySide')}</button>}
        </div>}
        {dots != null && <div className="nr-tp-difficulty" data-testid={id('nr-difficulty')} aria-label={`${t('nr.title.difficulty')} ${dots}/5`}>
          <span>{t('nr.title.difficulty')}</span> <span className="nr-tp-dots" aria-hidden="true">{difficultyDots(dots)}</span>
        </div>}
        {props.onSideBySide && spread && editions.length > 2 && <button type="button" className="nr-title-compare" tabIndex={ids ? 0 : -1}
          data-testid={id('nr-title-compare')} onClick={props.onSideBySide}>{t('nr.edition.sideBySideTwo')}</button>}
        {withLines && wholeLine(ids)}
        {withLines && band(ids)}
      </div>
  }
  const characters = !!wholeBook?.onCharacters && !!data?.primer?.people?.some(row => row.name)
  /** ⁂ on its own line, then Primer · Character gallery · Summary: plain italic, widely spaced, not link-styled. */
  const wholeLine = (ids: boolean): ReactNode => {
    if (!wholeBook) return null
    const id = (value: string) => ids ? value : undefined
    const links: ReactNode[] = []
    if (wholeBook.primer) links.push(<button key="p" type="button" className="nr-tp-link" data-testid={id('nr-primer-line-primer')} tabIndex={ids ? 0 : -1} onClick={wholeBook.onPrimer}>{t('card.primer')}</button>)
    if (characters) links.push(<button key="c" type="button" className="nr-tp-link" data-testid={id('nr-primer-line-characters')} tabIndex={ids ? 0 : -1} onClick={wholeBook.onCharacters}>{t('card.characters')}</button>)
    links.push(<button key="s" type="button" className="nr-tp-link" data-testid={id('nr-primer-line-summary')} tabIndex={ids ? 0 : -1} onClick={wholeBook.onSummary}>{t('card.summary')}</button>)
    return <div className="nr-tp-whole" data-testid={id('nr-whole-book-line')}>
      <div className="nr-ast" aria-hidden="true">⁂</div>
      {links.flatMap((link, index) => index ? [<b key={`b${index}`} aria-hidden="true">·</b>, link] : [link])}
    </div>
  }
  /** The account line (and the quiet lines that take its slot) at the page's foot, on a band a shade darker than the paper. */
  const band = (ids: boolean): ReactNode => notice
    ? <div className="nr-tp-band" data-testid={id2(ids, 'nr-title-band')}>{ids ? <NrQuietLine notice={notice} /> : <span className="nr-notice"><NrQuietLineCopy notice={notice} /></span>}</div>
    : null

  const flow = (ids: boolean, withTitle: boolean): ReactNode => <div className="nr-front-flow" data-testid={ids ? (withTitle ? 'nr-title-page' : 'nr-intro-flow') : undefined}>
      {withTitle && titleBlock(ids)}
      {afterTitle(ids)}
    </div>
  /** The author block (while SHOW_AUTHOR_BLOCK is on) and the introduction: everything after the title page. */
  const afterTitle = (ids: boolean): ReactNode => {
    const id = (value: string) => ids ? value : undefined
    const lead = primer?.opening ? leadWords(primer.opening) : null
    return <>
      {authorBlock && author?.name && <div className="nr-author" data-testid={id('nr-author-block')}>
        {data?.portrait && <img className="nr-author-portrait" data-testid={id('nr-author-portrait')} src={data.portrait} alt="" />}
        <div className="nr-author-text">
          <div className="nr-author-label" data-testid={id('nr-author-label')}>{t('nr.title.theAuthor')}</div>
          <div className="nr-author-line"><span className="nr-author-name" data-testid={id('nr-author-name')}>{author.name}</span>{author.years && <> <span className="nr-author-years" data-testid={id('nr-author-years')}>{author.years}</span></>}</div>
          {author.occupation && <div className="nr-author-note" data-testid={id('nr-author-note')}>{author.occupation}</div>}
          {author.biography && <p className="nr-author-bio">{withItalics(author.biography)}</p>}
        </div>
      </div>}
      {/* Offline with the introduction not on this device: its head alone, at 40% ink (N-50). */}
      {!hasIntro && SHOW_INTRO_PAGES && offline && <div className="nr-intro-head is-offline" data-testid={id('nr-intro-head')}><span>{t('nr.title.introduction')}</span></div>}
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
    </>
  }

  const back = <button type="button" className="nr-title-back" data-testid="nr-title-back" aria-label={t('top.backToLibrary')} onClick={onBack}>←</button>

  // The landing waits for its data under the book opening (or, turned back to, has it already): nothing in front meanwhile.
  if (!data) return landing ? null : <div className={`nr-front is-${surface}`} aria-busy="true" />

  // The margin reader and Compare (owner ruling 10 Dec 2026: "two pages underneath each other"): the title page's sheet,
  // and under it the next page's, the author block and the introduction; they scroll as the margin reader's sheets do,
  // the reader's own bar above them. At their foot the next step down is chapter 1.
  if (sheet) {
    const more = authorBlock || hasIntro || (SHOW_INTRO_PAGES && offline)
    const onWheel = (event: React.WheelEvent) => {
      if ((event.target as HTMLElement).closest('select')) return
      const box = sheetRef.current
      if (box && event.deltaY > 0 && box.scrollTop + box.clientHeight >= box.scrollHeight - 2) onFinish()
    }
    return <div className="nr-front is-sheet" data-testid="nr-front" data-front-surface="sheet" ref={sheetRef} onWheel={onWheel}>
      <div className="nr-front-sheets">
        <section className="nr-front-sheet is-title" data-testid="nr-front-sheet" data-sheet="title">
          <div className="nr-front-flow" data-testid="nr-title-page">{titleBlock(true)}</div>
          <div className="nr-front-sheet-folio" aria-hidden="true">iii</div>
        </section>
        {more && <section className="nr-front-sheet is-next" data-testid="nr-front-sheet" data-sheet="next">
          <div className="nr-front-flow" data-testid="nr-intro-flow">{afterTitle(true)}</div>
          <div className="nr-front-sheet-folio" aria-hidden="true">iv</div>
        </section>}
      </div>
    </div>
  }

  if (spread && landing) {
    return <div className="nr-front is-spread is-facing is-landing" data-testid="nr-front-landing">
      <div className="nr-front-book">
        <div className="nr-front-title" data-testid="nr-title-page">{titleBlock(true)}</div>
      </div>
    </div>
  }

  if (spread) {
    const leaves = frontSpread(page, withTitle)
    const rightColumn = leaves.right.column != null && leaves.right.column < Math.max(1, columns) ? leaves.right.column : null
    const leafWindow = (side: 'left' | 'right', column: number | null, ids: boolean, measured: boolean) => <div className={`nr-front-win is-${side}`} data-testid="nr-text"
      // Only the introduction's running prose is book text; the title page is judged to the pixel (COMPARE.md § 5).
      data-compare={column != null && !(withTitle && column === 0) ? 'flow' : undefined}>
      {column != null && <div className="nr-front-clip" data-audit="clip-ok" aria-hidden={ids ? undefined : true}>
        <div className="nr-front-columns" ref={measured ? flowRef : undefined} style={{ transform: `translateX(calc(${-column} * (100% + var(--nr-front-gap))))` }}>{flow(ids, withTitle)}</div>
      </div>}
    </div>
    // The ids stand on the left leaf's copy, which is also the one measured.
    return <div className="nr-front is-spread" data-testid="nr-front" data-front-page={page} onClick={onClick}>
      <div className="nr-front-book">
        <NrSpreadBook
          // No running heads on the front matter's spread either (owner, Anders, 16 Dec 2026: "we should actually cut
          // these top headers, except for compare mode where they are serving a purpose").
          left={{ runningHead: null, folio: leaves.left.folio }}
          right={{ runningHead: null, folio: rightColumn != null ? leaves.right.folio : null }} />
        {leafWindow('left', leaves.left.column, true, true)}
        {leafWindow('right', rightColumn, false, false)}
      </div>
      {/* No ← on the title page inside the book (Anders, 16 Dec 2026): leaving is the top bar's ←. */}
    </div>
  }

  const leaf = frontPhonePage(page)
  // The welcome page: the title block, the book's primer and summary as one quiet grey line, "swipe to turn", and the
  // account line small at its foot. The introduction's window stays laid out under it (its columns are counted there).
  const welcome = page === 0
  const welcomePage = <div className="nr-front-win is-page nr-welcome" data-testid="nr-text" data-welcome="1">
    <div className="nr-welcome-body" data-testid="nr-title-page">
      <div className="nr-welcome-top" aria-hidden="true" />
      {/* 17 Dec 2026 (Anders): no sample line from the translation and no "swipe to turn": the page is the title block and the whole-book line. */}
      {titleBlock(true, false)}
      <div className="nr-welcome-mid">
        {wholeLine(true)}
      </div>
    </div>
    {band(true)}
    <button type="button" className="nr-welcome-next" onClick={next}>Next page</button>
  </div>
  return <div ref={pageRef} className="nr-front is-page" data-testid="nr-front" data-front-page={page} onClick={onClick} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
    {welcome && welcomePage}
    <div className="nr-front-win is-page" data-testid={welcome ? undefined : 'nr-text'} style={welcome ? { visibility: 'hidden' } : undefined} aria-hidden={welcome || undefined}>
      {/* A window on paginated columns: the pages to either side are clipped by design (COMPARE.md § 9, data-audit). */}
      <div className="nr-front-clip" data-audit="clip-ok">
        <div className="nr-front-columns" ref={flowRef} style={{ transform: `translateX(calc(${-Math.max(0, page - 1)} * (100% + var(--nr-front-gap))))` }}>{flow(!welcome, false)}</div>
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
