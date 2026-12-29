/**
 * Contents, its search and its notes & highlights tab (slice S2; DESIGN-RULES.md 10.1–10.3, 10.6; NEW-BEHAVIOUR.md
 * N-04, N-14, N-16, N-18; INTERACTION.md R-126, R-133, R-203). Production's contents (LabContentsV2) keeps its data
 * and its handlers: the same props, the same search (`searchContents`), the same Notebook rows and export. This draws
 * them as the new reader's rows, in the paper strip on desktop and as the full page under the bar on the phone.
 */
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { WritingLabel } from '../../WritingLabel'
import type { ChatConversation, EditionData, Section } from '../../../types'
import { loadEdition } from '../../../data/editionLoader'
import { registeredUserBook, userBookEditionKey } from '../../userBook/userBookSource'
import { isUserBookId } from '../../userBook/userBookId'
import type { LabChapter } from '../../labSource'
import type { UnplacedNote } from '../../userBook/ownTextMarksSync'
import { isLabChapterNote, type LabHighlight } from '../../labHighlights'
import { highlightCreatedAt, highlightHasNote } from '../../labHighlightOrder'
import { isCardTombstone } from '../../labChatHistory'
import { contentsQuestion, contentsQuote, searchContents, type ContentsPlace } from '../../labContents'
import { notebookAiItem } from '../../labNotebookItem'
import type { ReaderCopyKey } from '../../../i18n/readerCopy'
import { sharedNotebookFilename, sharedNotebookMarkdown } from '../../sharedReader/sharedReaderNotebook'
import { downloadReadwiseCsv, readwiseCsv, readwiseRows } from '../../sharedReader/readwiseCsv'
import { localizedUnit } from '../core/text'
import { useReaderLanguage, useReaderText } from '../../../i18n/useReaderCopy'
import { nrDisplayPin } from '../nrDisplayPin'
import { newReaderMarking } from '../../newReaderMarkingSeam'
import { NrPanelFrame } from './NrPanelFrame'
import { NrMarkCounts } from './NrMarkCounts'
// S7 (DESIGN-RULES.md 10.1, 10.5; STATES.md F117–F127): the Bible's contents, one level per view.
// They load after the first page (editions/later.ts): this panel asks for them when it opens.
import { loadNewReaderLater, useNewReaderLater } from '../../newReaderSeam'
import {
  NR_SEARCH_PASSAGE_ROWS, NR_SEARCH_TITLE_ROWS, nrChapterMarks, nrContentsFirstRow, nrContentsRows, nrCurrentPercent, nrFrontPageLabel,
  nrChapterPlaces, nrPlaceName, nrPlacePage, nrRowParts, nrSearchExcerpt, nrSearchSuggestion, nrWordCounts,
} from './model'
import { labPageFolio } from '../../labPrefs'

type Tab = 'contents' | 'notes'
type Scope = 'all' | 'book' | 'chats'
type NotebookFilter = 'ai' | 'highlights' | 'notes' | 'all'
const FILTERS: NotebookFilter[] = ['ai', 'highlights', 'notes', 'all']
const SHOW_STEP = 30
/** Desktop widths at the menu scale (owner ruling 10 Dec 2026; were 540 and 560). */
export const NR_CONTENTS_WIDTH = 440
export const NR_CONTENTS_WIDTH_BIBLE = 456

export interface NrContentsProps {
  /** Original PDF pages have physical page numbers and a local text source. */
  pdfOriginal?: { pageJump: ReactNode; searchText: (cancelled: () => boolean) => Promise<EditionData> }
  phone: boolean
  frontSurface?: 'page' | 'spread' | 'sheet'
  open: boolean
  bookId: string
  title: string
  author?: string
  editionKey: string
  chapters: LabChapter[]
  sections?: Section[]
  currentChapter: number
  currentPercent?: number
  chaptersReady: boolean
  finished: ReadonlySet<number>
  /** First page of every chapter (N-04), computed when the panel opens. */
  chapterPages: ReadonlyMap<number, number>
  /** A place's printed page, from its chapter's own page map; null where none is laid out. Absent in Scroll, which prints no pages. */
  placePage?: (chapter: number, paragraphIndex: number, wordIndex: number) => number | null
  wordsPerPage?: number
  conversations: ChatConversation[]
  highlights: LabHighlight[]
  chapterNotes?: LabHighlight[]
  /** An own PDF's marks and cards whose words are not in the open text: shown here only. */
  unplacedNotes?: readonly UnplacedNote[]
  historyStatus: 'loading' | 'ready' | 'unavailable'
  /** Open on the notes & highlights tab (production's Notebook) or straight in search (Ctrl+F). */
  notebook?: boolean
  search?: boolean
  /** A pointer device: the empty hint names the margin (D-080). */
  touch?: boolean
  /** Production's Notebook tools (Copy all, Download). */
  sharedNotebook?: boolean
  /** Print, on a phone and an iPad (Anders, 28 Dec 2026); a computer has it in the t menu. Closes the panel first. */
  onPrint?: () => void
  /** An own PDF's Readwise file, with its page numbers. */
  readwise?: () => string | null
  onOpenIntroduction?: () => void
  onClose: () => void
  onSelectChapter: (chapter: number) => void
  onWarmChapter: (chapter: number) => void
  onOpenPassage: (place: ContentsPlace) => void
  onOpenHighlight?: (highlight: LabHighlight) => void
  onContinueConversation: (conversation: ChatConversation) => void
  /** S3: every mark of the book (for the marks made in other editions), their names, and removing an entry. */
  allHighlights?: LabHighlight[]
  editionName?: (editionKey: string) => string | null
  onShowEdition?: (editionKey: string) => void
  onRemoveHighlight?: (highlight: LabHighlight) => (() => void) | null
}

function SearchGlyph() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
}
function CloseGlyph() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" /></svg>
}
function Marked({ text, query, find }: { text: string; query: string; find?: (text: string) => number }) {
  const at = !query ? -1 : find ? find(text) : text.toLocaleLowerCase().indexOf(query.toLocaleLowerCase())
  return at < 0 ? <>{text}</> : <>{text.slice(0, at)}<mark>{text.slice(at, at + query.length)}</mark>{text.slice(at + query.length)}</>
}

const isPointNote = (h: LabHighlight) => !isLabChapterNote(h) && !h.text && h.paragraphIndex === h.endParagraphIndex && h.fromWord === h.toWord
const isNotebookNote = (h: LabHighlight) => isLabChapterNote(h) || highlightHasNote(h)

const chatPlace = (chat: ChatConversation) => chat.card?.anchor ? { paragraphIndex: chat.card.anchor.paragraphIndex, wordIndex: chat.card.anchor.fromWord }
  : chat.paragraphIndex != null ? { paragraphIndex: chat.paragraphIndex, wordIndex: 0 } : null

export function NrContents(props: NrContentsProps) {
  const t = useReaderText()
  const { open, phone, bookId, editionKey, currentChapter, onClose } = props
  const language = useReaderLanguage()
  const chapters = useMemo(() => language === 'da' ? props.chapters.map(c => ({ ...c, title: localizedUnit(c.title, language) })) : props.chapters, [props.chapters, language])
  const bible = bookId === 'bible' && !!props.sections?.length
  const later = useNewReaderLater()
  useEffect(() => { if (bible && open) void loadNewReaderLater() }, [bible, open])
  const [tab, setTab] = useState<Tab>(props.notebook ? 'notes' : 'contents')
  const [searching, setSearching] = useState(!!props.search && !props.notebook)
  const [query, setQuery] = useState('')
  const [scope, setScope] = useState<Scope>('all')
  const [allTitles, setAllTitles] = useState(false)
  const [passageLimit, setPassageLimit] = useState(NR_SEARCH_PASSAGE_ROWS)
  const [filter, setFilter] = useState<NotebookFilter>('all')
  const [notesLimit, setNotesLimit] = useState(SHOW_STEP)
  const [feedback, setFeedback] = useState('')
  const editionIdentity = bookId + ':' + editionKey
  useEffect(() => { setQuery(''); setScope('all') }, [editionIdentity])
  const [loaded, setLoaded] = useState<{ key: string; data: EditionData } | null>(null)
  const data = loaded?.key === editionIdentity ? loaded.data : null
  const [loadError, setLoadError] = useState(false)
  const [retry, setRetry] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  // Going to a result closes the panel. Keep its context until the search changes.
  const selectedHit = useRef<string | null>(null)
  useLayoutEffect(() => {
    selectedHit.current = null
    setPassageLimit(NR_SEARCH_PASSAGE_ROWS)
    setAllTitles(false)
  }, [editionIdentity, query, scope])
  useLayoutEffect(() => {
    if (open && searching && selectedHit.current) {
      listRef.current?.querySelector<HTMLElement>(`[data-hit="${selectedHit.current}"]`)?.scrollIntoView({ block: 'center' })
    }
  }, [open, searching, data])

  useEffect(() => {
    if (!open) return
    setTab(props.notebook ? 'notes' : 'contents')
    setSearching(!!props.search && !props.notebook)
    setFilter('all'); setNotesLimit(SHOW_STEP); setFeedback('')
  }, [open, props.notebook, props.search])

  const chats = useMemo(() => props.conversations.filter(chat => chat.bookId === bookId), [props.conversations, bookId])
  // S3: "show them" lists the marks made in another edition (DATA.md § 6) with their own quoted text.
  const [showOther, setShowOther] = useState<string | null>(null)
  useEffect(() => { setShowOther(null) }, [open, editionKey])
  const highlights = useMemo(() => [
    ...props.highlights.filter(h => h.bookId === bookId && h.editionKey === editionKey),
    ...(showOther ? (props.allHighlights ?? []).filter(h => h.bookId === bookId && h.editionKey === showOther && !isLabChapterNote(h)) : []),
  ], [props.highlights, props.allHighlights, bookId, editionKey, showOther])
  const chapterNotes = useMemo(() => (props.chapterNotes ?? []).filter(h => h.bookId === bookId), [props.chapterNotes, bookId])

  // The edition's whole text, for search (production loads it the same way, LabContentsV2).
  // Notes & highlights too: a mark that stored no words shows its first line (owner ruling 11 Dec 2026: "show the first
  // line of the highlighted text"), and in Scroll each entry's page is counted from it.
  const needsText = open && (searching || (tab === 'notes' && (props.highlights.some(h => !h.text && !isLabChapterNote(h))
    || (!phone && !props.placePage && !props.pdfOriginal && (highlights.length > 0 || chats.some(chat => chatPlace(chat)))))))
  useEffect(() => {
    if (!needsText || data) return
    let cancelled = false
    setLoadError(false)
    const loadText = async (): Promise<EditionData> => {
      if (props.pdfOriginal) return props.pdfOriginal.searchText(() => cancelled)
      if (isUserBookId(bookId)) {
        const own = registeredUserBook(bookId)
        if (!own || editionKey !== userBookEditionKey(own)) throw new Error('This edition is not open on this device')
        return own
      }
      return loadEdition(bookId, editionKey, { forceWholeBook: true })
    }
    void loadText().then(edition => { if (!cancelled) setLoaded({ key: editionIdentity, data: edition }) }, () => { if (!cancelled) setLoadError(true) })
    return () => { cancelled = true }
  }, [needsText, data, bookId, editionKey, editionIdentity, retry])

  const pin = nrDisplayPin()
  // Only this edition's own marks are counted (not the other edition's ones "show them" adds to the list).
  const marks = useMemo(() => nrChapterMarks([...props.highlights.filter(h => h.bookId === bookId && h.editionKey === editionKey), ...chapterNotes]
    .map(h => ({ chapterNumber: h.chapterNumber, isNote: isNotebookNote(h) }))), [props.highlights, bookId, editionKey, chapterNotes])
  const marked = useMemo(() => new Set(marks.keys()), [marks])
  // An original PDF lists its own printed headings; the Bible has its own contents.
  const sections = useMemo(() => props.pdfOriginal || bible ? undefined : language === 'da' ? props.sections?.map(function danish(section): Section { return { ...section, title: localizedUnit(section.title, language), sections: section.sections?.map(danish) } }) : props.sections,
    [props.pdfOriginal, props.sections, bible, language])
  const places = useMemo(() => nrChapterPlaces(props.pdfOriginal || bible ? [] : chapters, sections), [chapters, sections, props.pdfOriginal, bible])
  const placeParts = (n: number, title: string) => { const place = places.get(n); return place ? { number: place.number, name: nrPlaceName(place) } : nrRowParts(title, n) }
  const rows = useMemo(() => nrContentsRows({ chapters, sections, current: currentChapter, finished: props.finished, marks, pages: props.chapterPages, pin }),
    [chapters, sections, currentChapter, props.finished, marks, props.chapterPages, pin])
  const percent = nrCurrentPercent(props.currentPercent, pin)

  // R-203: the current row stands sixth from the top (phone: eighth); the list's end comes first when it is near.
  const listTopRef = useRef(true)
  useLayoutEffect(() => {
    if (!open || tab !== 'contents' || searching || !listRef.current) return
    const index = rows.findIndex(row => row.current)
    if (index < 0) { listRef.current.scrollTop = 0; return }
    const first = nrContentsFirstRow(index, phone)
    const row = listRef.current.querySelector<HTMLElement>(`[data-testid="nr-contents-row"][data-chapter="${rows[first]?.chapter}"]`)
    if (!row || first === 0) { listRef.current.scrollTop = 0; return }
    const opens = row.previousElementSibling?.getAttribute('data-testid') === 'nr-contents-part' ? row.previousElementSibling as HTMLElement : row
    listRef.current.scrollTop = Math.max(0, opens.offsetTop - 12)
    listTopRef.current = listRef.current.scrollTop <= 0
  }, [open, tab, searching, rows, phone])

  // Single flush-left Introduction row (owner ruling, Anders, 14 Dec 2026: "not have title page and introduction, just one of them... call it introduction").
  const front: Array<{ which: 'introduction'; label: string; onOpen?: () => void }> = [
    { which: 'introduction', label: t('nr.contents.introduction'), onOpen: props.onOpenIntroduction },
  ]

  // ── Search ─────────────────────────────────────────────────────────────────────────────────────────────────────
  const results = useMemo(() => searchContents(query, chapters, data, chats, highlights, { words: true }), [query, chapters, data, chats, highlights])
  const counts = useMemo(() => searching && data ? nrWordCounts(data.chapters.flatMap(chapter => [chapter.title, ...chapter.paragraphs])) : null, [searching, data])
  const paragraphText = (place: ContentsPlace) => data?.chapters.find(chapter => chapter.number === place.chapterNumber)?.paragraphs[place.paragraphIndex] ?? ''
  const placeName = (title: string) => title.replace(/\s+[—–]\s+/, ' · ')
  // A chat hit shows where it matched: its question when that matches, else the first message that does.
  const chatMatchText = (chat: ChatConversation) => {
    const question = contentsQuestion(chat)
    if (!results.at || results.at(question) >= 0) return question
    return chat.messages.find(message => results.at!(message.content) >= 0)?.content ?? question
  }
  const trimmed = query.trim()
  const historyLine = props.historyStatus === 'loading' ? t('contents.historyLoading') : props.historyStatus === 'unavailable' ? t('contents.historyLocal') : null
  // S7 (F132, F133): in the Bible a reference ("Prov 28") goes to its chapter.
  const reference = useMemo(() => bible && scope !== 'chats' ? later?.parseBibleReference(trimmed, props.sections) ?? null : null, [bible, scope, later, trimmed, props.sections])
  const openReference = useRef<(() => void) | null>(null)
  const searchBody = (): ReactNode => {
    if (!trimmed) return <p className="nr-c-quiet" data-testid="nr-search-status"><i>{t('contents.searchEmpty')}</i></p>
    if (reference && later) return <later.NrBibleSearch reference={reference} editionKey={editionKey} titles={new Map(chapters.map(chapter => [chapter.number, chapter.title]))}
      loaded={data?.chapters.find(chapter => chapter.number === reference.chapters[reference.at])?.paragraphs ?? null}
      finished={props.finished} onSelectChapter={props.onSelectChapter} onOpenPassage={props.onOpenPassage} openChosen={openReference} />
    const lines: ReactNode[] = []
    // R-133: production's history line stands in the Chats scope (F131), not over the book's results (F313).
    if (scope === 'chats' && historyLine) lines.push(<p key="history" className="nr-c-quiet" data-testid="nr-search-status"><i>{historyLine}</i></p>)
    if (scope !== 'chats' && !data) {
      lines.push(loadError
        ? <p key="text" className="nr-c-quiet" data-testid="nr-search-status" role="status"><i>{t('contents.textFailed')}</i> <button type="button" className="nr-c-link" onClick={() => setRetry(n => n + 1)}>{t('nr.search.retry')}</button></p>
        : <p key="text" className="nr-c-quiet" data-testid="nr-search-status"><i>{t('contents.loadingText')}</i></p>)
      return lines
    }
    const titles = scope !== 'chats' ? results.chapters : []
    const passages = scope !== 'chats' ? results.passages : []
    const chatHits = scope !== 'book' ? results.chats : []
    const settled = scope === 'book' || props.historyStatus !== 'loading'
    if (!titles.length && !passages.length && !chatHits.length) {
      if (!settled) return lines
      if (scope === 'chats') {
        lines.push(<p key="none" className="nr-c-quiet" data-testid="nr-search-status"><i>{t('contents.noMatches')}</i></p>)
        return lines
      }
      const suggestion = counts ? nrSearchSuggestion(trimmed, counts) : null
      lines.push(<p key="none" className="nr-c-quiet" data-testid="nr-search-status"><i>{t('nr.search.noMatchesFor', { query: trimmed })}</i>
        {suggestion && <>{' · '}<button type="button" className="nr-c-suggest" data-testid="nr-search-suggest" onClick={() => setQuery(suggestion)}>{t('nr.search.suggest', { word: suggestion })}</button></>}
      </p>)
      return lines
    }
    if (titles.length) {
      const shown = allTitles ? titles : titles.slice(0, NR_SEARCH_TITLE_ROWS)
      lines.push(<div key="titles" className="nr-search-group" data-testid="nr-search-group" data-group="titles">
        <div className="nr-c-shd"><span data-testid="nr-search-group-head">{t('nr.search.titles')}</span><span className="nr-c-shd-count" data-testid="nr-search-group-count">{titles.length}</span></div>
        {shown.map(chapter => {
          const parts = placeParts(chapter.number, chapter.title)
          const page = rowPage(chapter.number)
          return <button type="button" key={chapter.number} className="nr-c-row is-title-hit" data-testid="nr-search-title-row" data-chapter={chapter.number}
            onClick={() => props.onSelectChapter(chapter.number)}>
            <span className="nr-c-no"><span data-testid="nr-contents-row-number">{parts.number}</span></span>
            <span className="nr-c-tt" data-audit="clip-ok"><span data-testid="nr-contents-row-title"><Marked text={parts.name} query={trimmed} find={results.at} /></span></span>
            <span className="nr-c-ld" aria-hidden="true" />
            <span className="nr-c-fo"><span data-testid="nr-contents-row-page">{page}</span></span>
          </button>
        })}
        {!allTitles && titles.length > NR_SEARCH_TITLE_ROWS && <button type="button" className="nr-c-smore" data-testid="nr-search-more-chapters" onClick={() => setAllTitles(true)}>
          {t('nr.search.moreChapters', { n: titles.length - NR_SEARCH_TITLE_ROWS })}</button>}
      </div>)
    }
    if (passages.length) {
      lines.push(<div key="text" className="nr-search-group" data-testid="nr-search-group" data-group="text">
        <div className="nr-c-shd"><span data-testid="nr-search-group-head">{t('nr.search.text')}</span><span className="nr-c-shd-count" data-testid="nr-search-group-count">
          {passages.length === 1 ? t('contents.onePassage') : t('nr.search.passages', { n: passages.length })}</span></div>
        {passages.slice(0, passageLimit).map(place => <button type="button" key={place.chapterNumber + ':' + place.paragraphIndex} className="nr-c-hit" data-testid="nr-search-hit"
          data-hit={place.chapterNumber + ':' + place.paragraphIndex}
          onClick={() => { selectedHit.current = place.chapterNumber + ':' + place.paragraphIndex; props.onOpenPassage(place) }}>
          <span className="nr-c-hit-place" data-testid="nr-search-hit-place">{placeName(place.title)}</span>
          <span className="nr-c-hit-text" data-testid="nr-search-hit-text"><Marked text={nrSearchExcerpt(paragraphText(place) || place.text, trimmed, results.at)} query={trimmed} find={results.at} /></span>
        </button>)}
        {passages.length > passageLimit && <button type="button" className="nr-c-smore is-centre" data-testid="nr-search-show-more"
          onClick={() => setPassageLimit(limit => limit + SHOW_STEP)}>{t('nr.search.showMore', { n: passages.length - passageLimit })}</button>}
      </div>)
    }
    if (chatHits.length) {
      // Their own head, so the passages' "show more" plainly belongs to "In the text" above (owner, 11 Dec 2026).
      lines.push(<div key="chats" className="nr-search-group" data-testid="nr-search-group" data-group="chats">
        <div className="nr-c-shd"><span data-testid="nr-search-group-head">{t('nr.search.chats')}</span><span className="nr-c-shd-count" data-testid="nr-search-group-count">{chatHits.length}</span></div>
        {chatHits.slice(0, SHOW_STEP).map(chat => <button type="button" key={chat.id} className="nr-c-hit" data-testid="nr-search-hit" onClick={() => props.onContinueConversation(chat)}>
          <span className="nr-c-hit-place" data-testid="nr-search-hit-place">{placeName(chapterTitle(chat.chapterNumber))}</span>
          <span className="nr-c-hit-text" data-testid="nr-search-hit-text"><Marked text={nrSearchExcerpt(chatMatchText(chat), trimmed, results.at)} query={trimmed} find={results.at} /></span>
        </button>)}
      </div>)
    }
    return lines
  }

  // ── Notes & highlights ─────────────────────────────────────────────────────────────────────────────────────────
  const chapterTitle = (n: number) => chapters.find(chapter => chapter.number === n)?.title || 'Chapter ' + n
  function rowPage(chapter: number): string {
    return rows.find(row => row.chapter === chapter)?.page ?? ''
  }
  /** An entry's own page; its chapter's first page when it belongs to the whole chapter, and nothing until it is known. */
  function entryPage(entry: { chapter: number; highlight: LabHighlight | null; chat: ChatConversation | null }): string {
    const h = entry.highlight
    const at = h ? isLabChapterNote(h) ? null : { paragraphIndex: h.paragraphIndex, wordIndex: h.fromWord } : chatPlace(entry.chat!)
    const first = props.chapterPages.get(entry.chapter)
    if (!at || first == null || props.pdfOriginal) return rowPage(entry.chapter)
    // Where pages are printed, a share of the words can miss by a page or two: only a laid-out chapter says which it is.
    if (props.placePage) {
      const own = props.placePage(entry.chapter, at.paragraphIndex, at.wordIndex)
      return own == null ? '' : labPageFolio(own)
    }
    const paragraphs = data?.chapters.find(chapter => chapter.number === entry.chapter)?.paragraphs
    if (!paragraphs) return loadError ? rowPage(entry.chapter) : ''
    const next = chapters[chapters.findIndex(chapter => chapter.number === entry.chapter) + 1]
    return labPageFolio(nrPlacePage({ first, next: next && props.chapterPages.get(next.number), wordsPerPage: props.wordsPerPage ?? 300, paragraphs, ...at }))
  }
  const quote = (h: LabHighlight) => h.text || contentsQuote(h, data)
  const entries = useMemo(() => {
    const marks = filter === 'ai' ? [] : [...highlights, ...chapterNotes].filter(h => filter === 'all' || (filter === 'notes') === isNotebookNote(h))
      .map(h => ({ at: highlightCreatedAt(h), chapter: h.chapterNumber, id: 'highlight:' + h.id, kind: isNotebookNote(h) ? 'note' as const : 'highlight' as const, highlight: h, chat: null as ChatConversation | null }))
    const cards = filter === 'all' || filter === 'ai' ? chats.filter(chat => !isCardTombstone(chat))
      .map(chat => ({ at: chat.endTimestamp, chapter: chat.chapterNumber, id: 'card:' + chat.id, kind: 'ai' as const, highlight: null as LabHighlight | null, chat })) : []
    const order = new Map(chapters.map((chapter, index) => [chapter.number, index]))
    return [...marks, ...cards].sort((a, b) => (order.get(a.chapter) ?? 1e9) - (order.get(b.chapter) ?? 1e9) || a.at - b.at)
  }, [filter, highlights, chapterNotes, chats, chapters])
  const unplaced = (props.unplacedNotes ?? []).filter(item => filter === 'all' || item.kind === (filter === 'notes' ? 'note' : filter === 'ai' ? 'ai' : 'highlight'))
  const nothingSaved = !props.unplacedNotes?.length && !highlights.length && !chapterNotes.length && !chats.filter(chat => !isCardTombstone(chat)).length
  const notebookMarkdown = () => sharedNotebookMarkdown({ title: props.title, bookId, editionKey, highlights, chapterNotes, conversations: chats, chapterTitle, quote })
    + (props.unplacedNotes?.length ? `\n## ${t('nr.notes.unplaced')}\n\n${props.unplacedNotes.map(item => [item.text && `> ${item.text.replace(/\n/g, '\n> ')}`, item.note].filter(Boolean).join('\n\n')).join('\n\n')}\n` : '')
  const copyAll = async () => {
    if (nothingSaved) return
    try { await navigator.clipboard.writeText(notebookMarkdown()); setFeedback(t('contents.notebookCopied')) }
    catch { setFeedback(t('contents.notebookCopyFailed')) }
  }
  const download = () => {
    if (nothingSaved) return
    const url = URL.createObjectURL(new Blob([notebookMarkdown()], { type: 'text/markdown;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url; link.download = sharedNotebookFilename(props.title); document.body.append(link); link.click(); link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 0)
    setFeedback(t('contents.notebookDownloaded'))
  }
  const downloadReadwise = () => {
    const place = new Map(chapters.map((chapter, index) => [chapter.number, index]))
    const csv = props.readwise ? props.readwise()
      : readwiseCsv(props, readwiseRows([...highlights, ...chapterNotes], quote, chapter => place.get(chapter) ?? 1e9))
    if (csv) downloadReadwiseCsv(props.title, csv)
    setFeedback(t(csv ? 'contents.readwiseDownloaded' : 'contents.readwiseEmpty'))
  }
  const emptyLine = { all: t('nr.notes.emptyAll'), highlights: t('nr.notes.emptyHighlights'), notes: t('nr.notes.emptyNotes'), ai: t('nr.notes.emptyAi') }[filter]
  // Slice S3's parts of this tab (newReader/marking/NrNotesList.tsx): folded chapters, the bin and its undo line,
  // the marks made in other editions. Null until the marking module is in.
  const nrMarking = newReaderMarking()
  // Position this list once per opening/filter, without changing its book order or chasing later updates.
  const located = useRef('')
  useLayoutEffect(() => {
    if (!open || tab !== 'notes' || searching) { located.current = ''; return }
    const list = listRef.current
    const key = `${editionIdentity}:${currentChapter}:${filter}`
    if (!list || located.current === key || !entries.length || props.historyStatus === 'loading') return
    const headings = [...list.querySelectorAll<HTMLElement>('[data-testid="nr-notes-chapter"]')]
    const row = headings.find(el => Number(el.dataset.chapter) === currentChapter)
      ?? headings.find(el => Number(el.dataset.chapter) > currentChapter) ?? headings.at(-1)
    if (!row) return
    located.current = key
    list.scrollTop += row.getBoundingClientRect().top - list.getBoundingClientRect().top - 48
  }, [open, tab, searching, editionIdentity, currentChapter, filter, entries, props.historyStatus, nrMarking])
  const groupsOf = (list: typeof entries) => {
    const out: Array<{ chapter: number; items: typeof entries }> = []
    for (const entry of list) {
      const last = out[out.length - 1]
      if (last && last.chapter === entry.chapter) last.items.push(entry)
      else out.push({ chapter: entry.chapter, items: [entry] })
    }
    return out
  }
  /**
   * One entry (owner ruling 10 Dec 2026, option A): a small sentence-case label naming what it is, then its content.
   * Highlight: the passage. Note: the passage on one line, then the note. An AI item (⁂, every kind): its passage on
   * one line when it has one, the reader's own question for an Ask or a chat, and the answer's opening. Never a prompt
   * the app wrote (labNotebookItem).
   */
  const entryParts = (entry: (typeof entries)[number]): { type: string; ai: boolean; note: boolean; body: ReactNode } => {
    const h = entry.highlight
    if (h) {
      const passage = !isPointNote(h) && !isLabChapterNote(h) ? quote(h) ?? '' : ''
      const note = h.note?.trim() ?? ''
      if (isNotebookNote(h)) return { type: t('nr.notes.type.note'), ai: false, note: true, body: <>
        {passage && <span className="nr-c-nq is-quote">“{passage}”</span>}
        {note && <span className="nr-c-nn is-mine">{note}</span>}
        {!note && isLabChapterNote(h) && <span className="nr-c-nn is-mine">{t('contents.chapterNote')}</span>}
      </> }
      return { type: t('nr.notes.type.highlight'), ai: false, note: false, body: <span className="nr-c-nq">{passage}</span> }
    }
    const item = notebookAiItem(entry.chat!)
    return { type: t(`nr.notes.type.${item.kind}` as ReaderCopyKey), ai: true, note: false, body: <>
      {item.passage && <span className="nr-c-nq is-quote">“{item.passage}”</span>}
      {item.question && <span className="nr-c-nn is-question">{item.question}</span>}
      {item.answer && <span className={`nr-c-nn is-ai${item.question ? ' is-after' : ''}`}>{item.answer}</span>}
    </> }
  }
  // What a chapter holds, in words: "2 highlights · 1 note · 1 AI card" (owner ruling 11 Dec 2026: a bare "3" did not
  // say what it counted).
  const kindsLine = (items: ReadonlyArray<{ kind: string }>) => {
    const count = (kind: string) => items.filter(item => item.kind === kind).length
    const h = count('highlight'), n = count('note'), a = count('ai')
    return [
      h ? (h === 1 ? t('nr.contents.highlightOne') : t('nr.contents.highlightCount', { n: h })) : '',
      n ? (n === 1 ? t('nr.contents.noteOne') : t('nr.contents.noteCount', { n })) : '',
      a ? (a === 1 ? t('nr.notes.aiOne') : t('nr.notes.aiCount', { n: a })) : '',
    ].filter(Boolean).join(' · ')
  }
  const renderEntry = (entry: (typeof entries)[number]) => {
    const parts = entryParts(entry)
    const page = nrMarking ? nrMarking.nrEntryPage(entry.highlight?.id ?? entry.chat?.card?.id, entryPage(entry)) : entryPage(entry)
    return <button type="button" key={entry.id} className="nr-c-entry" data-testid="nr-entry" data-kind={entry.kind}
      onClick={() => {
        if (entry.chat) props.onContinueConversation(entry.chat)
        else if (entry.highlight) props.onOpenHighlight ? props.onOpenHighlight(entry.highlight)
          : props.onOpenPassage({ chapterNumber: entry.highlight.chapterNumber, paragraphIndex: entry.highlight.paragraphIndex, wordIndex: entry.highlight.fromWord })
      }}>
      <span className={`nr-c-type${parts.note ? ' is-note' : ''}`} data-testid="nr-entry-type">
        {parts.ai && <span className="nr-c-ast" aria-hidden="true">⁂</span>}{parts.type}</span>
      <span className="nr-c-body">{parts.body}</span>
      {page && <span className="nr-c-go" data-testid="nr-entry-page">{t('nr.notes.page', { page })}</span>}
    </button>
  }
  const notesBody = (): ReactNode => {
    const groups = groupsOf(entries.slice(0, notesLimit))
    const filterLabel = { ai: t('nr.notes.filterAi'), highlights: t('nr.notes.filterHighlights'), notes: t('nr.notes.filterNotes'), all: t('nr.notes.filterAll') }
    return <>
      <div className="nr-c-nhtabs">
        {FILTERS.map(value => <button type="button" key={value} className={`nr-c-filter${filter === value ? ' is-on' : ''}`} data-testid="nr-notes-filter" data-filter={value}
          aria-pressed={filter === value} onClick={() => { setFilter(value); setNotesLimit(SHOW_STEP) }}>{filterLabel[value]}</button>)}
        {props.sharedNotebook !== false && <span className="nr-c-nhact">
          <button type="button" data-testid="nr-notes-copy-all" aria-disabled={nothingSaved || undefined} onClick={() => { void copyAll() }}>{t('nr.notes.copyAll')}</button>
          <i aria-hidden="true">·</i>
          <button type="button" data-testid="nr-notes-download" aria-disabled={nothingSaved || undefined} onClick={download}>{t('nr.notes.download')}</button>
          <i aria-hidden="true">·</i>
          {props.onPrint && <>
            <button type="button" data-testid="nr-notes-print" onClick={props.onPrint}>{t('menu.print')}</button>
            <i aria-hidden="true">·</i>
          </>}
          <button type="button" data-testid="nr-notes-readwise" onClick={downloadReadwise}>{t('nr.notes.readwise')}</button>
        </span>}
      </div>
      {feedback && <p className="nr-c-quiet" role="status"><i>{feedback}</i></p>}
      {!entries.length && !unplaced.length && props.historyStatus !== 'loading' && <>
        <p className="nr-c-quiet" data-testid="nr-notes-empty"><i>{emptyLine}</i></p>
        {filter === 'all' && <p className="nr-c-quiet" data-testid="nr-notes-empty-hint"><i>{t('nr.notes.emptyHint')}</i></p>}
      </>}
      {nrMarking && props.editionName && !entries.length && <nrMarking.NrOtherEditionLines
        counts={nrMarking.otherEditionCounts(props.allHighlights ?? [], bookId, editionKey, props.editionName)}
        onShow={key => { setShowOther(key); props.onShowEdition?.(key) }} />}
      {nrMarking ? <nrMarking.NrNotesList currentChapter={currentChapter} entries={entries.map(entry => ({ ...entry, markId: entry.highlight?.id ?? null,
          color: entry.highlight && entry.kind === 'highlight' && !entry.highlight.note?.trim() && !isPointNote(entry.highlight) && !isLabChapterNote(entry.highlight) ? entry.highlight.color : null }))}
        countLine={kindsLine}
        chapterParts={n => { const parts = placeParts(n, chapterTitle(n)); return { number: String(parts.number ?? ''), name: String(parts.name ?? '') } }}
        renderEntry={entry => renderEntry(entry)}
        onRemove={props.onRemoveHighlight ? entry => entry.highlight ? props.onRemoveHighlight!(entry.highlight) : null : undefined}
        // The chapter's row is its own line, the entries after it (F134–F136 read the row alone: "1 Loomings 4").
        renderFlat={decorate => groupsOf(entries.slice(0, notesLimit)).map(group => <section key={group.chapter} className="nr-c-nhgroup">
          <div className="nr-c-nhh" data-testid="nr-notes-chapter" data-chapter={group.chapter}><span className="nr-c-no">{placeParts(group.chapter, chapterTitle(group.chapter)).number}</span>
            <i>{placeParts(group.chapter, chapterTitle(group.chapter)).name}</i>
            <span className="nr-c-nhcount">{kindsLine(entries.filter(entry => entry.chapter === group.chapter))}</span></div>
          {group.items.map(entry => <div key={entry.id}>{decorate({ ...entry, markId: entry.highlight?.id ?? null,
            color: entry.highlight && entry.kind === 'highlight' && !entry.highlight.note?.trim() && !isPointNote(entry.highlight) && !isLabChapterNote(entry.highlight) ? entry.highlight.color : null })}</div>)}
        </section>)} />
      : groups.map(group => <section key={group.chapter} className="nr-c-nhgroup" data-testid="nr-notes-chapter" data-chapter={group.chapter}>
        <div className="nr-c-nhh"><span className="nr-c-no">{placeParts(group.chapter, chapterTitle(group.chapter)).number}</span>
          <i>{placeParts(group.chapter, chapterTitle(group.chapter)).name}</i>
          <span className="nr-c-nhcount">{kindsLine(entries.filter(entry => entry.chapter === group.chapter))}</span></div>
        {group.items.map(entry => renderEntry(entry))}
      </section>)}
      {entries.length > notesLimit && (!nrMarking || entries.length <= nrMarking.NR_NOTES_FOLD) && <button type="button" className="nr-c-smore is-centre" onClick={() => setNotesLimit(limit => limit + SHOW_STEP)}>{t('nr.notes.showMore', { n: entries.length - notesLimit })}</button>}
      {unplaced.length > 0 && <section className="nr-c-nhgroup" data-testid="nr-notes-unplaced">
        <div className="nr-c-nhh"><i>{t('nr.notes.unplaced')}</i></div>
        {unplaced.map(item => <div key={item.kind + item.id} className="nr-c-entry" data-kind={item.kind}>
          <span className={`nr-c-type${item.kind === 'note' ? ' is-note' : ''}`}>{item.kind === 'ai' ? t('nr.notes.filterAi') : t(item.kind === 'note' ? 'nr.notes.type.note' : 'nr.notes.type.highlight')}</span>
          <span className="nr-c-body">{item.text && <span className={`nr-c-nq${item.note ? ' is-quote' : ''}`}>{item.note ? `“${item.text}”` : item.text}</span>}
            {item.note && <span className={`nr-c-nn ${item.kind === 'ai' ? 'is-ai' : 'is-mine'}`}>{item.note}</span>}</span>
        </div>)}
      </section>}
    </>
  }

  if (!open) return null
  const frontRows = <div className="nr-c-fm">
    {front.map(item => <button type="button" key={item.which} className="nr-c-row is-front" data-testid="nr-contents-row" data-label={item.label}
      onClick={() => { item.onOpen?.(); onClose() }} disabled={!item.onOpen}>
      <span className="nr-c-tt" data-audit="clip-ok"><i data-testid="nr-contents-row-title">{item.label}</i></span>
      <span className="nr-c-fo"><span data-testid="nr-contents-row-page">{nrFrontPageLabel(item.which, pin, props.frontSurface)}</span></span>
    </button>)}
  </div>
  const panelName = searching ? 'search' : tab === 'notes' ? 'notes' : 'contents'
  const place = phone ? { kind: 'drop' as const, full: true }
    // At the t menu's scale (owner ruling 10 Dec 2026): 440px (the Bible 456px), on the same centre as before.
    : bible ? { kind: 'desktop' as const, x: Math.round((window.innerWidth / 2 - 183) * 4) / 4, width: NR_CONTENTS_WIDTH_BIBLE, height: Math.min(744, window.innerHeight - 156) }
    : { kind: 'desktop' as const, x: Math.round((window.innerWidth / 2 - 169.75) * 4) / 4, width: NR_CONTENTS_WIDTH, height: Math.min(744, window.innerHeight - 156) }
  const topRow = searching
    ? <div className="nr-c-switch is-search">
      <button type="button" className="nr-c-back" data-testid="nr-search-back" aria-label={t('contents.backToContents')}
        onClick={() => { setSearching(false); setQuery('') }}>←</button>
      <label className="nr-c-field"><SearchGlyph />
        <WritingLabel text="Search" />
        <input ref={inputRef} name="tc-reader-search" type="search" autoComplete="off" data-testid="nr-search-input" aria-label={bible ? t('nr.contents.search') : t('contents.searchField', { title: props.title })}
          onKeyDown={event => { if (event.key === 'Enter' && reference) { event.preventDefault(); openReference.current?.() } }}
          placeholder={t('contents.searchPlaceholder')} value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      <button type="button" className="nr-c-icon is-close" data-testid={bible ? 'nr-close' : 'nr-panel-close'} aria-label={t('nr.contents.close')} onClick={onClose}><CloseGlyph /></button>
    </div>
    : <div className="nr-c-switch" role="tablist">
      {(['contents', 'notes'] as const).map(value => <button type="button" key={value} role="tab" className={`nr-c-tab${tab === value ? ' is-on' : ''}`}
        data-testid="nr-contents-tab" data-tab={value} aria-selected={tab === value} onClick={() => setTab(value)}>
        {value === 'contents' ? t('nr.contents.tabContents') : t('nr.contents.tabNotes')}</button>)}
      <button type="button" className="nr-c-icon is-search" data-testid="nr-contents-search" aria-label={t('nr.contents.search')} disabled={!props.chaptersReady}
        onClick={() => { setSearching(true) }}><SearchGlyph /></button>
      <button type="button" className="nr-c-icon is-close" data-testid="nr-panel-close" aria-label={t('nr.contents.close')} onClick={onClose}><CloseGlyph /></button>
    </div>

  return <NrPanelFrame key={panelName === 'search' ? 'search' : 'list'} panel={panelName} place={place} scrim={phone ? null : 'panel'} from="line"
    label={t('nr.contents.tabContents')} onClose={onClose}
    // One Escape closes the panel, search field and all (Anders, 16 Dec 2026: "escape should always close the fields").
    focus={searching ? '[data-testid="nr-search-input"]' : tab === 'contents' ? '[data-testid="nr-contents-row"][aria-current="true"]' : undefined}>
    <div className={`nr-c${phone ? ' is-phone' : ''}`}>
      {topRow}
      {bible && !searching && tab === 'contents' && props.chaptersReady && later ? <later.NrBibleContents phone={phone} editionKey={editionKey} sections={props.sections ?? []}
        chapters={chapters} current={currentChapter} percent={percent} finished={props.finished} marked={marked} marks={marks} front={frontRows}
        onSelectChapter={props.onSelectChapter} onWarmChapter={props.onWarmChapter} />
      : <div className="nr-c-lst" ref={listRef}>
        <div className="nr-c-lin">
          {searching ? <>
            <div className="nr-c-scope" role="group">
              {(['all', 'book', 'chats'] as const).map(value => <button type="button" key={value} className={`nr-c-scope-item${scope === value ? ' is-on' : ''}`}
                data-testid="nr-search-scope" data-scope={value} aria-pressed={scope === value} onClick={() => setScope(value)}>
                {value === 'all' ? t('nr.search.scopeAll') : value === 'book' ? t('nr.search.scopeBook') : t('nr.search.scopeChats')}</button>)}
            </div>
            {searchBody()}
          </> : tab === 'notes' ? notesBody() : !props.chaptersReady
            ? <p className="nr-c-quiet"><i>{t('contents.loading')}</i></p>
            : <>
              {props.pdfOriginal ? props.pdfOriginal.pageJump : frontRows}
              <div className="nr-c-chs">
                {rows.map(row => <Fragment key={row.chapter}>{row.opens && !props.pdfOriginal && <div className="nr-c-shd nr-c-part" role="heading" aria-level={3} data-testid="nr-contents-part">{row.opens}</div>}<button type="button" className={`nr-c-row${row.read ? ' is-read' : ''}${row.current ? ' is-current' : ''}`}
                  data-testid="nr-contents-row" data-chapter={row.chapter} data-label={row.name} aria-current={row.current ? 'true' : undefined}
                  onPointerEnter={() => props.onWarmChapter(row.chapter)} onClick={() => props.onSelectChapter(row.chapter)}>
                  {/* An original PDF has page ranges or printed headings. Parsing a chapter number
                      from “Pages 1–10” repeats the range end as a fictitious chapter 10. */}
                  {!props.pdfOriginal && <span className="nr-c-no"><span data-testid="nr-contents-row-number">{row.number}</span></span>}
                  <span className="nr-c-tt" data-audit="clip-ok"><span data-testid="nr-contents-row-title">{props.pdfOriginal ? chapters[row.chapter - 1]?.title : row.name}</span></span>
                  {row.read && <span className="nr-c-ck" data-testid="nr-contents-row-tick">✓</span>}
                  <NrMarkCounts marks={row.marks} />
                  {/* No leader and no progress bar (owner ruling 10 Dec 2026): the current row has its rule and its %. */}
                  <span className="nr-c-fo"><span data-testid="nr-contents-row-page">{row.current ? `${percent}%` : row.page}</span></span>
                </button></Fragment>)}
              </div>
            </>}
        </div>
      </div>}
    </div>
  </NrPanelFrame>
}
