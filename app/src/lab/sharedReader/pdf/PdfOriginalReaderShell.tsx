import { pageLocation } from '../../readerFrame'
import { useReaderText } from '../../../i18n/useReaderCopy'
import { useLabReadingYear } from '../../useLabReadingYear'
import { useLabFunnelVisibleTime } from '../../useLabFunnel'
import { PDF_SOURCE_PAGE_CHARS, PDF_SOURCE_CHARS } from './pdfOriginalSourceLimits'
import type { PdfConversionProgress } from '../../userBook/pdfEdition'
import { flushSync } from 'react-dom'
import { LabContentsV2 } from '../../LabContentsV2'
import { ReaderNotebookIcon } from '../../ReaderNotebookIcon'
import { PdfBookSwitcher } from './PdfBookSwitcher'
import { useReadingScrollActivity } from '../useReadingScrollActivity'
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType, type CSSProperties } from 'react'
import { GUEST_OWNER } from '../../userBook/guestPdf'
import { isLabPhoneSurface, labPhoneSurfaceInput } from '../../labChrome'
import type { ChatConversation, HighlightColor } from '../../../types'
import { SelectionDeskBar, type DeskMoreId } from '../../../components/reader/SelectionDeskBar'
import { LabSuperMenu } from '../../LabSuperMenu.tsx'
import { labSuperMenuRows, type LabSuperMenuId } from '../../labSuperMenu'
import { LabSuperButton } from '../../LabSuperButton'
import { LabInlineMarkdown } from '../../LabMarkdown'
import { PdfOriginalAnswer, pdfOriginalAnswerPreview } from './PdfOriginalAnswer'
import { foldedPreview } from '../cardPreview'
import type { QuizTurn } from '../../../companion/companionRequest'
import { primerOutline, type PrimerOutline } from '../../../companion/chapterChatPrompt'
import { isCurrentPrimer, parsePrimer } from '../../../companion/primerParse'
import { useLabDictation } from '../../useLabDictation'
import { SourceMarginRail, type SourceMarginEntry } from '../SourceMarginRail'
import { ReadingAngleLink } from '../../LabReadingAngleField'
import { useReadingAngle } from '../../labReadingAngle'
import { setAiSettingsBook } from '../../labAiPrefs'
import type { PdfRegionCapture } from './pdfOriginalFigures'
import { findPdfHeading, type PdfHeadingActions } from './pdfHeadingGeometry'
import { LabDesktopCard } from '../LabDesktopCard'
import type { CardBox } from '../desktopCardPlace'
import { LabPhoneCard, PhoneAnswer, PhoneWait } from '../../marginPhone/LabPhoneCard'
import { LabPhoneBar, lastHighlightColor } from '../../marginPhone/LabPhoneBar'
import { PhoneFollowField, PhoneQuizBody } from '../../marginPhone/LabPhoneCards'
import { createDraftStore } from '../../labDraftStore'
import { isApparatus } from '../../marginPhone/marginPhoneContext'
import { readLabPrefs, writeLabPrefs, type LabTheme } from '../../labPrefs'
import { desktopLayoutDevice, printsFromMenu, readerDeviceClass } from '../../labDesktopLayout'
import { useReaderWindow } from '../../useReaderWindow'
import { LAB_V2_THEMES } from '../../labV2Sheet'
import { loadPdfEngine } from '../../userBook/pdfEdition'
import { USER_BOOKS_SHELF_URL } from '../../userBook/userBookId'
import { openExistingPdf, pdfOriginalOutline, type PdfOriginalHighlight, type PdfOriginalOutlineEntry, type PdfOriginalPlace, type PdfOriginalSelection, type PdfOriginalSurfaceProps } from './PdfOriginalSurface'
import { PdfContinuousSurface } from './PdfContinuousSurface'
import { PDF_ZOOM_LIMIT } from './pdfOriginalSourceLimits'
import { PdfNoteField } from './PdfNoteField'
import { NoteView } from '../../notes/NoteView'
import { PdfRotateHint } from './PdfRotateHint'
import { newReaderCore, newReaderPanels, newReaderPanelsSettled, onNewReaderPanels, ReaderLoadRecovery, requestNewReaderPanels } from '../../newReaderSeam'
import { loadNewReaderMarking, newReaderMarking, newReaderMarkingSettled } from '../../newReaderMarkingSeam'
import { PdfSnipLayer } from './PdfSnipLayer'
import { pdfServicesFailed } from './pdfServiceStatus'
import { snipSource } from './pdfOriginalSnip'
import { pdfRenderedWordsIn } from './pdfOriginalSelection'
import { fitPdfScanRect, pdfPageFitted } from './pdfScanInk'
import { boxOnScreen, LISTEN_PILLS_SETTLE_MS } from '../../labListenFromHere'
import { pdfCatchUpPages, pdfCompleteUnitPages, pdfDocumentUnit, pdfOriginalUnits, pdfPrimerPages, pdfUnitAt, type PdfOriginalScanOutline, type PdfOriginalUnit, type PdfOriginalUnitRules } from './pdfOriginalUnits'
import { pdfUnitFrac } from './pdfOriginalUnits'
import { downloadReadwiseCsv, readwiseCsv } from '../readwiseCsv'
import { pdfSectionDetector, usePdfDetectedSections, type PdfSectionDetector } from './usePdfDetectedSections'
import { cardShownMessages } from '../../marginPreview/marginPreviewCards'
import { usePrintCommand } from '../../print/printShortcut'
import '../../lab.css'
import './pdfOriginalReaderShell.css'
import { newReaderCarried } from '../../newReader/newReaderFlag'

const PdfPrintDialog = lazy(() => import('./PdfPrintDialog'))

export type PdfOriginalMark = { id: string; page: number; text: string; rects: number[][]; color: string; note?: string; at: number; box?: boolean; kind?: string }
export type PdfOriginalCard = { id: string; page: number; text: string; kind: string; rects?: number[][]; turns: Array<{ role: 'user' | 'assistant'; content: string }>; at: number; data?: Record<string, unknown> }
export type PdfOriginalTalkConversation = { id: string; page: number | null; turns: PdfOriginalCard['turns']; at: number; localOnly: true }
export type PdfOriginalCardOptions = { question?: string; turns?: PdfOriginalCard['turns']; data?: Record<string, unknown> }
export type PdfOriginalQuizCheck = { question: string; expected: string; why?: string; answer: string; turns?: QuizTurn[] }
export type PdfOriginalUnitSource = { unit: { key: string; title: string; from: number; to: number }; pages: Array<{ n: number; text: string }>; atPage: number; anchor?: { page: number; frac: number }
  /** A primer's: the PDF's sections nearest the unit, titles only (its first part, where the unit sits; 11 Nov 2026). */
  outline?: PrimerOutline }
export type PdfOriginalUnitAction = 'primer' | 'catchup' | 'recap'
/** The owner-qualified service handles private geometry, storage, and companion requests. */
export interface PdfOriginalReaderServices {
  setPdfRegionCapture?: (capture: PdfRegionCapture | null) => void
  captureRegion?: PdfRegionCapture
  marks: PdfOriginalMark[]; cards: PdfOriginalCard[]; talkConversations?: PdfOriginalTalkConversation[]
  recoverableTalkCount?: number; adoptRecoverableTalk?: () => boolean
  /** `unavailable`: this PDF cannot be read aloud here (narration off, or it failed once: Anders, 22 Oct 2026, no retry
   *  and never the browser's voice), so Play is not shown; `available` false alone is still being decided. */
  audio?: { speed: number; setSpeed: (speed: number) => void; playing: boolean; pending?: boolean; pause: () => void; available: boolean; unavailable?: boolean; resume?: () => boolean
    /** Why the last Play did not start, in words for the reader. */
    problem?: string
    /** The player is up (playing, starting or paused), and the page its voice is on. */
    open?: boolean; page?: number | null; paused?: boolean
    /** Seconds into that page and its length, at 1x. */
    time?: number; duration?: number
    skip?: (seconds: number) => void; seekTo?: (seconds: number) => void; stop?: () => void }
  author?: string
  heardPage?: number | null
  follow?: PdfOriginalSurfaceProps['follow']
  subscribe?: (notify: () => void) => () => void
  saveHighlight: (selection: PdfOriginalSelection, color: HighlightColor) => boolean
  saveNote: (selection: PdfOriginalSelection, note: string) => boolean
  updateMarkNote?: (id: string, note: string) => boolean
  saveMarginNote?: (page: number, y: number, note: string, id?: string) => string | null
  dictation?: { getAuthToken: () => Promise<string | null> }
  removeMark: (id: string) => (() => boolean | void) | null
  saveCard: (selection: PdfOriginalSelection, kind: string, answer: string, options?: PdfOriginalCardOptions) => boolean
  saveCardWithId?: (selection: PdfOriginalSelection, kind: string, answer: string, options?: PdfOriginalCardOptions) => string | null
  askCardFollow?: (id: string, question: string, signal?: AbortSignal, onDelta?: (text: string) => void) => Promise<string | null>
  appendCardTurn?: (id: string, question: string, answer: string) => boolean
  removeCard: (id: string) => (() => boolean | void) | null
  ask: (selection: PdfOriginalSelection, intent: string, question?: string, signal?: AbortSignal, onDelta?: (text: string) => void) => Promise<string | null>
  askQuizCheck?: (selection: PdfOriginalSelection, quiz: PdfOriginalQuizCheck) => Promise<string | null>
  getPageText?: (page: number) => Promise<string>
  askUnit?: (source: PdfOriginalUnitSource, action: PdfOriginalUnitAction, signal?: AbortSignal, onDelta?: (text: string) => void) => Promise<string | null>
  saveUnitCard?: (source: PdfOriginalUnitSource, action: PdfOriginalUnitAction, answer: string) => boolean
  saveUnitCardWithId?: (source: PdfOriginalUnitSource, action: PdfOriginalUnitAction, answer: string) => string | null
  askUnitQuiz?: (source: PdfOriginalUnitSource, signal?: AbortSignal, onDelta?: (text: string) => void) => Promise<string | null>
  askUnitQuizCheck?: (source: PdfOriginalUnitSource, quiz: PdfOriginalQuizCheck) => Promise<string | null>
  saveUnitQuizCardWithId?: (source: PdfOriginalUnitSource, summary: string, generatedQuiz: string) => string | null
  saveUnitNote?: (source: { unit: PdfOriginalUnitSource['unit']; atPage: number; source: { from: number; to: number }; anchor?: { page: number; frac: number } }, note: string) => string | null
  setPdfPageText?: (page: number, text: string, pages: number) => void
  listen?: (page: number, text: string) => void
  /** Listen from here on a selection: the voice starts at this rendered word of the page (null: the page's start). */
  listenAt?: (page: number, word: number | null) => Promise<boolean>
  /** Listen from here off the voice: the first sentence that begins among these on-screen rendered words, page by page. */
  listenFromScreen?: (pages: Array<{ page: number; words: number[]; here?: boolean }>) => Promise<boolean>
  TalkCard?: ComponentType<{ page: number; text: string; selectedText?: string; reference?: string; onClose: () => void }>
}
export interface PdfOriginalReaderShellProps extends Pick<PdfOriginalSurfaceProps, 'bytes' | 'initialPlace' | 'onVisiblePlace' | 'onDocument' | 'onSelection'> {
  bookId?: string
  owner?: string
  title: string
  onBeforeLeave?: (place: PdfOriginalPlace) => void
  /** Inside the press on Play, before the services are up: the browser counts only this moment as the reader's tap. */
  onPlayPress?: () => void
  onOpenText?: (place: PdfOriginalPlace) => void
  textAvailable?: boolean
  /** The book was last read as its Tinct text on another device: offer it here (Anders, 3 Nov 2026). */
  textOffer?: boolean
  autoConvert?: boolean
  textProgress?: PdfConversionProgress
  textBusy?: boolean
  textError?: string
  /** False when trying the conversion again cannot help (a PDF without recognised text). */
  textRetry?: boolean
  /** One line said as the pages open (a PDF kept on them by the fidelity guard), in the status line until the reader moves on. */
  notice?: string
  initialZoom?: number
  onZoom?: (zoom: number) => void
  serviceStatus?: string
  onRetryServices?: () => void
  services?: PdfOriginalReaderServices
  scanOutline?: PdfOriginalScanOutline | null
  /** Injected only by focused tests; production loads the existing margin rules. */
  unitRules?: PdfOriginalUnitRules
  /** Finds a bookmark-less paper's sections (pdfSectionHeadings); null turns detection off. */
  sectionDetector?: PdfSectionDetector | null
  /** The new reader's switch (newReader/newReaderFlag.ts): its bar over these pages, and its upright-phone state. */
  newReader?: boolean
}
/** The Notebook's filters, in the margin reader's order (public/lab/addbook/js/notebook.js FILTERS). */
type PdfNotebookFilter = 'ai' | 'highlights' | 'notes' | 'all'
const PDF_NOTEBOOK_FILTERS: Array<[PdfNotebookFilter, string]> = [['ai', 'AI'], ['highlights', 'Highlights'], ['notes', 'Notes'], ['all', 'All']]
// Back from an own PDF is to My shelf, where the reader's own books are ("My private uploads"), not the library's front
// (tester, 9 Nov 2026: "dropped back to the main page with all the books").
const OWN_SHELF_HREF = USER_BOOKS_SHELF_URL.replace('#', '?sharedReader=1#')
const PLAY_NEEDS_ACCOUNT = 'Reading aloud needs this PDF in your account, and it could not be reached.'
const LISTEN_GONE = 'Read aloud is not available for this book right now.'
type Pane = 'menu' | 'contents' | 'reading' | 'book' | 'audio' | 'notebook' | 'switcher' | null
type Card = {  begun?: boolean; question?: string; pendingFollow?: { question: string; answer: string }; talkReference?: string; kind: string; selection: PdfOriginalSelection; text: string; busy?: boolean; saved?: boolean; id?: string; turns?: PdfOriginalCard['turns']; sourceRange?: { from: number; to: number }; sourceUnverified?: boolean; quizToken?: number; unitSource?: PdfOriginalUnitSource; noteUnit?: { key: string; title: string; from: number; to: number }; freeY?: number; markId?: string; /** The text is a failure reason, shown as a plain status line, not as an answer. */ failed?: boolean }
const filename = (title: string) => `${title.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Notebook'} notebook.md`
const cardSourceRange = (data?: Record<string, unknown>): { from: number; to: number } | null => {
  const source = data?.source as { from?: unknown; to?: unknown } | undefined
  return Number.isSafeInteger(source?.from) && Number.isSafeInteger(source?.to)
    && (source?.from as number) > 0 && (source?.to as number) >= (source?.from as number)
    ? { from: source?.from as number, to: source?.to as number } : null
}
export const contentsPages = (count: number, current: number): number[] => {
  if (count <= 0) return []
  if (count <= 60) return Array.from({ length: count }, (_, index) => index + 1)
  const from = Math.max(1, current - 14), to = Math.min(count, current + 14)
  return [...new Set([1, ...Array.from({ length: to - from + 1 }, (_, index) => from + index), count])]
}
export const contentsUnitIndexes = (count: number, current: number): number[] => {
  if (count <= 40) return Array.from({ length: count }, (_, index) => index)
  const from = Math.max(0, current - 12), to = Math.min(count - 1, current + 12)
  return [...new Set([0, ...Array.from({ length: to - from + 1 }, (_, index) => from + index), count - 1])]
}

/** Project saved source geometry through the current sheet bounds, including after scroll or zoom. */
export function pdfSelectionAnchor(selection: PdfOriginalSelection, page: CardBox, viewport: CardBox, wholePage = false): CardBox | null {
  const width = page.right - page.left, height = page.bottom - page.top
  if (width <= 0 || height <= 0) return null
  const rects = selection.rects.filter(rect => rect[0] === selection.page && rect.slice(1).every(Number.isFinite)
    && rect[1] >= 0 && rect[1] < 1 && rect[2] >= 0 && rect[2] < 1 && rect[3] > 0 && rect[4] > 0)
  const boxes = rects.map(([, x, y, w, h]) => ({ left: page.left + x * width, right: page.left + Math.min(1, x + w) * width,
    top: page.top + y * height, bottom: page.top + Math.min(1, y + h) * height }))
    .filter(box => box.bottom > viewport.top && box.top < viewport.bottom && box.right > viewport.left && box.left < viewport.right)
  if (selection.rects.length && !boxes.length) return null
  if (!boxes.length) {
    if (page.bottom <= viewport.top || page.top >= viewport.bottom || page.right <= viewport.left || page.left >= viewport.right) return null
    const top = Math.max(page.top, viewport.top)
    return { left: page.left, right: page.right, top, bottom: Math.min(page.bottom, viewport.bottom, top + 24) }
  }
  return { left: wholePage ? page.left : Math.max(viewport.left, Math.min(...boxes.map(box => box.left))),
    right: wholePage ? page.right : Math.min(viewport.right, Math.max(...boxes.map(box => box.right))),
    top: Math.max(viewport.top, Math.min(...boxes.map(box => box.top))), bottom: Math.min(viewport.bottom, Math.max(...boxes.map(box => box.bottom))) }
}

/** One source coordinate, PDF page/fraction, through original pages, settings, selection, and Notebook. */
/** Sideways on a phone, past this page size the margin turns into cards and the page fills the screen's width. */
export const PDF_CARDS_ZOOM = 1.5
/** The margin beside the page on a phone held sideways at Fit, and how narrow zooming in makes it before cards. */
const PDF_SIDEWAYS_MARGIN_PX = 260
const PDF_SIDEWAYS_MARGIN_MIN_PX = 150
/** A phone in either orientation: the reader's own phone test, or a touch screen whose short side is a phone's. */
export function pdfHandheldNow(newReader = false): { handheld: boolean; landscape: boolean } {
  if (typeof window === 'undefined') return { handheld: false, landscape: false }
  // The new reader on an iPad held upright: the pages with their margin, as its books have, never the phone's "turn it sideways".
  if (newReader && window.innerWidth > 700 && readerDeviceClass(desktopLayoutDevice()) === 'ipad-portrait') return { handheld: false, landscape: false }
  const input = labPhoneSurfaceInput()
  const short = Math.min(window.screen?.width || Infinity, window.screen?.height || Infinity)
  const handheld = !!input.userAgent && /iPhone|iPod/i.test(input.userAgent) || (input.maxTouchPoints ?? 0) > 0 && short <= 500
  return { handheld: handheld || ((input.maxTouchPoints ?? 0) > 0 && isLabPhoneSurface(input)), landscape: window.innerWidth > window.innerHeight }
}

/**
 * The passage an open card is about, painted as a kept selection (Anders, 3 Nov 2026: "the text below should still be
 * highlighted when I put in my ask"). Typing the question moves the browser's selection into the field, so the page
 * paints it instead, until the card closes. Point anchors (a free note, a margin Ask) have no passage to paint.
 */
export function withCardSource(marks: PdfOriginalHighlight[] | undefined, card: { selection: { rects: number[][] }; freeY?: number } | null | undefined): PdfOriginalHighlight[] | undefined {
  const rects = card && card.freeY === undefined ? card.selection.rects.filter(rect => rect.length === 5 && rect[3] > .002 && rect[4] > .002) : []
  if (!rects.length) return marks
  const pages = [...new Set(rects.map(rect => rect[0]))]
  return [...(marks ?? []), ...pages.map(page => ({ id: `card-source:${page}`, page, color: 'source', rects: rects.filter(rect => rect[0] === page).map(rect => rect.slice(1)) }))]
}

/** The words a service error carries for the reader (usePdfOriginalServices' PdfAskError), or ''. */
const readerWords = (error: unknown): string => { const said = (error as { readerMessage?: unknown } | null)?.readerMessage; return typeof said === 'string' ? said : '' }

const detectSections = pdfSectionDetector(loadPdfEngine)
export function PdfOriginalReaderShell({ title, bookId = 'pdf-original', owner, onBeforeLeave, onPlayPress, bytes, initialPlace, onVisiblePlace, onDocument, onSelection, onOpenText, textAvailable = false, textOffer = false, textBusy = false, autoConvert = false, textProgress, textError, textRetry = true, notice, initialZoom = 1, onZoom, services, serviceStatus, onRetryServices, scanOutline, unitRules, sectionDetector, newReader = false }: PdfOriginalReaderShellProps) {
  const root = useRef<HTMLDivElement>(null)
  // A guest's one PDF (userBook/guestPdf.ts) has no account to read or write.
  const accountId = owner && owner !== GUEST_OWNER ? owner : null
  // The document's reading angle: the same stored value as its Tinct text's (labReadingAngle.ts).
  const [angle] = useReadingAngle(bookId)
  // AI settings: the t menu's row, and the start card's reading angle (This book, the caret in the field).
  const openAiSettings = (toAngle = false) => { void import('../../openAiSettingsLayer').then(layer => layer.openAiSettingsLayer({
    dark: theme === 'dark', phone, userId: accountId, book: { id: bookId, title }, ...(toAngle ? { tab: 'book' as const, focusAngle: true } : {}),
    ...(services?.dictation ? { dictation: { signedIn: true, getAuthToken: () => services.dictation!.getAuthToken() } } : {}) })) }
  // This book's own lengths (AI settings) ride on this document's requests (labAiPrefs.ts).
  useEffect(() => { setAiSettingsBook(bookId); return () => setAiSettingsBook(null) }, [bookId])
  const [scrollHost, setScrollHost] = useState<HTMLElement | null>(null)
  const t = useReaderText()
  const [pane, setPane] = useState<Pane>(null)
  const [fromMenu, setFromMenu] = useState(false)
  const panelRef = useReaderWindow<HTMLElement>('settings', !!pane && pane !== 'menu' && pane !== 'contents' && pane !== 'switcher')
  const [pages, setPages] = useState(0)
  const listeningRef = useRef(false)
  listeningRef.current = services?.audio?.playing ?? false
  // Original PDFs bypass LabApp, so record their time here under the same
  // opaque private-book bucket. Loading and Contents are not reading time.
  // Each page reached is a page turn for reading time (Anders, 10 Nov 2026); `place` is declared below, so its page
  // comes through a ref the reader updates as it scrolls.
  const [turnPage, setTurnPage] = useState(1)
  // The same visible-time beats as /reader (they were missing for own PDFs).
  useLabFunnelVisibleTime()
  const pageCount = useRef(0)
  const [place, setPlace] = useState<PdfOriginalPlace>(initialPlace ?? { page: 1, frac: 0 })
  const [endPage, setEndPage] = useState<number | null>(null)
  const visiblePage = useRef(place.page)
  const [requestedPlace, setRequestedPlace] = useState<PdfOriginalPlace | null>(null)
  const [pageText, setPageText] = useState<Record<number, string>>({})
  const [outline, setOutline] = useState<PdfOriginalOutlineEntry[]>([])
  const [rules, setRules] = useState<PdfOriginalUnitRules | null>(unitRules ?? null)
  const [selection, setSelection] = useState<PdfOriginalSelection | null>(null)
  const [selectionPoint, setSelectionPoint] = useState({ x: 160, y: 240 })
  const [highlightColor, setHighlightColor] = useState<HighlightColor>(lastHighlightColor)
  const [highlightedSelection, setHighlightedSelection] = useState<PdfOriginalSelection | null>(null)
  const [barState, setBarState] = useState<'menu' | 'colors' | 'existing'>('menu')
  const [card, setCard] = useState<Card | null>(null)
  // Explain a figure: the crosshair layer is up (PdfSnipLayer); a dragged box is explained as a figure.
  const [snipping, setSnipping] = useState(false)
  useEffect(() => { if (pane) setSnipping(false) }, [pane])
  const [note, setNote] = useState('')
  const [foldedDraft, setFoldedDraft] = useState<{ card: Card; note: string; question: string; follow: string } | null>(null)
  const noteDrafts = useRef(new Map<string, string>())
  const followDrafts = useRef(new Map<string, string>())
  const [question, setQuestion] = useState('')
  // The follow-up draft outside this component's state: a keystroke renders the field alone (labDraftStore).
  const [followStore] = useState(() => createDraftStore())
  const setFollowDraft = followStore.set
  const dictation = useLabDictation('own-pdf', setFollowDraft, { signedIn: !!services?.dictation, getAuthToken: () => services?.dictation?.getAuthToken(), getKeyterms: () => [], language: 'en' })
  useEffect(() => { if (dictation.notice) setStatus(dictation.notice) }, [dictation.notice])
  // The place is kept before the page goes (as the book switcher keeps it), then My shelf.
  const leaveForShelf = () => { if (onBeforeLeave) onBeforeLeave(place); else onVisiblePlace(place); pageLocation().assign(OWN_SHELF_HREF.replace('sharedReader=1', 'sharedReader=1' + newReaderCarried(!!newReader))) }
  // Play is a toggle while a page is heard or starting (the margin reader's top Play, tinct-listen.js topPlay).
  // Pressed before the PDF's services are up: the wish is kept and the voice starts on its own once they are.
  const [playWanted, setPlayWanted] = useState(false)
  const listening = !!(services?.audio?.playing || services?.audio?.pending) || playWanted
  // Read aloud tried and then gone (its route failed): Play goes away and the reader is told once, as in the margin reader.
  const listenTried = useRef(false)
  const listenGone = !!services?.audio?.unavailable
  useEffect(() => {
    if (!listenGone || !listenTried.current) return
    listenTried.current = false
    setStatus(LISTEN_GONE)
  }, [listenGone])
  const listenProblem = services?.audio?.problem
  useEffect(() => { if (listenProblem && listenTried.current) setStatus(listenProblem) }, [listenProblem])
  const [quizDraft, setQuizDraft] = useState('')
  const quizAnswer = useRef('')
  const quizToken = useRef(0)
  const pending = useRef<AbortController | null>(null)
  const cancelPending = () => { quizToken.current++; pending.current?.abort(); pending.current = null }
  const [status, setStatus] = useState(notice ?? '')
  useEffect(() => {
    // A completed action must not sit over a later answer. Keep failure messages
    // available; only the successful highlight acknowledgement is transient.
    // Read aloud's one notice is said, not kept: it goes on its own after a while (as the margin reader's say()).
    if (status === LISTEN_GONE) {
      const timer = window.setTimeout(() => setStatus(current => current === LISTEN_GONE ? '' : current), 6000)
      return () => window.clearTimeout(timer)
    }
    if (status !== 'Highlight saved.') return
    if (card) { setStatus(''); return }
    const timer = window.setTimeout(() => setStatus(current => current === 'Highlight saved.' ? '' : current), 3000)
    return () => window.clearTimeout(timer)
  }, [status, card])
  const [undo, setUndo] = useState<{ id: string; restore: () => boolean | void } | null>(null)
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const [revision, setRevision] = useState(0)
  const [filter, setFilter] = useState<PdfNotebookFilter>('all')
  const [pageInput, setPageInput] = useState('')
  const [pageZoom, setPageZoom] = useState(initialZoom)
  const [narrow, setNarrow] = useState(() => typeof matchMedia === 'function' && matchMedia('(max-width: 700px)').matches)
  // A phone stays a phone held sideways (Anders, 2 Nov 2026): its own appearance (dark stayed dark) and its own
  // touch selection bar. Only the page's layout changes: the page with its margin, then cards once zoomed right in.
  const [device, setDevice] = useState(() => pdfHandheldNow(newReader))
  const handheld = device.handheld || narrow
  const marginLayout = device.handheld && device.landscape && pageZoom < PDF_CARDS_ZOOM
  const phone = handheld && !marginLayout
  const sideways = device.handheld && device.landscape
  // The new reader (STATES.md F333, F334; DESIGN-RULES.md 4.4, 4.8): its bar over these pages; a phone held upright
  // draws no pages, only the line that asks for the phone on its side. Its bar names the unit, so the page counts as
  // ready once the file's pages and their units are known (`data-reader-ready`). Null with the switch off: nothing changes.
  const nr = newReader ? newReaderCore() : null
  // The library's own selection bar and Notes list (Anders, 26 Dec 2026: "shouldn't it use the same highlight bar as
  // scroll reader?"). Today's bar stands in only when that module could not load.
  const marking = nr ? newReaderMarking() : null
  const olderBar = !nr || newReaderMarkingSettled()
  useEffect(() => { if (newReader) void loadNewReaderMarking().then(() => setRevision(n => n + 1)) }, [newReader])
  const [, panelsReady] = useState(0)
  const panels = nr ? newReaderPanels() : null
  useEffect(() => {
    if (!nr || panels) return
    requestNewReaderPanels()
    return onNewReaderPanels(() => panelsReady(n => n + 1))
  }, [nr, panels])
  const nrUpright = !!nr && device.handheld && !device.landscape
  // Held upright the pages are put away. Turned back they open where the reader was, not at the place the book was opened
  // at or last jumped to.
  useEffect(() => { if (nrUpright) { setRequestedPlace(null); setSnipping(false) } }, [nrUpright])
  // Opened upright no page is drawn to say how many there are, so the file itself is asked: Contents, Print and the units need it.
  useEffect(() => {
    if (!nrUpright || pages) return
    let live = true
    void bytes().then(async source => {
      if (!source?.byteLength) throw new Error('PDF file unavailable')
      const pdf = await openExistingPdf(source)
      try {
        const entries = await pdfOriginalOutline(pdf).catch(() => [])
        if (live) { setOutline(entries); pageCount.current = pdf.numPages; setPages(pdf.numPages); onDocument?.(pdf.numPages) }
      } finally { void pdf.destroy() }
    }).catch(() => { if (live) setStatus('This PDF could not be opened.') })
    return () => { live = false }
  }, [nrUpright, pages])
  // The screen that asks for the phone on its side is reading time only while the voice reads.
  useLabReadingYear({ userId: accountId, bookId, chapter: 1, page: 0, turn: turnPage,
    onCover: true, paused: !owner || pages === 0 || pane === 'contents' || nrUpright && !services?.audio?.playing, listeningRef, privateBook: true })
  const nrLayout = phone ? 'phone' as const : marginLayout ? 'sideways' as const : 'margin' as const
  /** What the page is drawn at: the slider's size, or (sideways) Fit in the margin layout and a share of it in cards. */
  const surfaceZoom = !sideways ? pageZoom : marginLayout ? Math.min(pageZoom, 1) : pageZoom / PDF_CARDS_ZOOM
  const chooseZoom = (value: number) => { const next = Math.max(.5, Math.min(3, Math.round(value * 100) / 100)); setPageZoom(next); onZoom?.(next) }
  const marginWidth = pageZoom <= 1 ? PDF_SIDEWAYS_MARGIN_PX : Math.round(PDF_SIDEWAYS_MARGIN_PX - (pageZoom - 1) / (PDF_CARDS_ZOOM - 1) * (PDF_SIDEWAYS_MARGIN_PX - PDF_SIDEWAYS_MARGIN_MIN_PX))
  useEffect(() => {
    const update = () => setDevice(previous => { const next = pdfHandheldNow(newReader); return next.handheld === previous.handheld && next.landscape === previous.landscape ? previous : next })
    window.addEventListener('resize', update); window.addEventListener('orientationchange', update)
    return () => { window.removeEventListener('resize', update); window.removeEventListener('orientationchange', update) }
  }, [])
  const readingScrollActive = useReadingScrollActivity(scrollHost, !phone)
  const [prefs, setPrefs] = useState(() => readLabPrefs(handheld ? 'phone' : 'desktop'))
  const [systemDark, setSystemDark] = useState(() => typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches)
  const theme = prefs.theme === 'system' ? systemDark ? 'dark' : 'light' : prefs.theme
  const chooseTheme = (value: LabTheme) => { const next = { ...prefs, theme: value, darkMode: value === 'dark' }; setPrefs(next); writeLabPrefs(next, handheld ? 'phone' : 'desktop') }
  useEffect(() => { if (typeof matchMedia !== 'function') return; const media = matchMedia('(max-width: 700px)'); const update = () => setNarrow(media.matches); media.addEventListener?.('change', update); return () => media.removeEventListener?.('change', update) }, [])
  useEffect(() => setPrefs(readLabPrefs(handheld ? 'phone' : 'desktop')), [handheld])
  useEffect(() => { if (typeof matchMedia !== 'function') return; const media = matchMedia('(prefers-color-scheme: dark)'); const update = () => setSystemDark(media.matches); media.addEventListener?.('change', update); return () => media.removeEventListener?.('change', update) }, [])
  useEffect(() => { const root = document.documentElement, before = root.getAttribute('data-theme'), scheme = root.style.colorScheme; root.setAttribute('data-theme', theme); root.style.colorScheme = theme === 'dark' ? 'dark' : 'light'; return () => { if (before === null) root.removeAttribute('data-theme'); else root.setAttribute('data-theme', before); root.style.colorScheme = scheme } }, [theme])
  useEffect(() => { if (unitRules) { setRules(unitRules); return }; let live = true; void loadPdfEngine().then(engine => { if (live) setRules(engine.margin ?? null) }).catch(() => {}); return () => { live = false } }, [unitRules])
  useEffect(() => {
    if (!selection) return
    const dismiss = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof Element) || target.closest('[role=toolbar], [role=menu], .lab-pcard, .lab-dbar, .lab-phone-bar, .nr-more, .nr-scrim')) return
      setSelection(null); setBarState('menu')
    }
    document.addEventListener('pointerdown', dismiss, true)
    return () => document.removeEventListener('pointerdown', dismiss, true)
  }, [selection])
  useEffect(() => services?.subscribe?.(() => setRevision(n => n + 1)), [services])
  useEffect(() => () => { quizToken.current++; pending.current?.abort() }, [])
  useEffect(() => { const close = (event: KeyboardEvent) => { if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || event.keyCode === 229) return; if (pane) setPane(null); else if (card) { cancelPending(); if (phone) setCard(null); else minimiseCard() } else if (selection) setSelection(null); else if (pane) setPane(null); else return; event.preventDefault() }; window.addEventListener('keydown', close); return () => window.removeEventListener('keydown', close) }, [card, selection, pane])
  const currentText = pageText[place.page]?.trim() ?? ''
  const sections = usePdfDetectedSections(bytes, pages, sectionDetector === undefined ? detectSections : sectionDetector)
  const units = useMemo(() => rules ? pdfOriginalUnits(rules, pages, outline, scanOutline, sections) : [], [rules, pages, outline, scanOutline, sections])
  const unit = pdfUnitAt(units, place.page, place.frac)
  const unitIndex = unit ? units.indexOf(unit) : 0
  const chapterTitle = unit && !unit.pages && unit.title.trim() ? unit.title : `Page ${place.page}`
  // Dismissed on this device for this book: the pages are the reader's choice here.
  const offerKey = `tinct-addbook:text-offer-dismissed:${bookId}`
  const [offerDismissed, setOfferDismissed] = useState(() => { try { return localStorage.getItem(offerKey) === '1' } catch { return false } })
  const dismissOffer = () => { setOfferDismissed(true); try { localStorage.setItem(offerKey, '1') } catch { /* private mode */ } }
  const openTextLabel = textBusy ? 'Converting…' : nr ? (textAvailable ? 'Tinct book' : 'Convert to Tinct typeset') : textAvailable ? 'Read as EPUB' : 'Convert to EPUB'
  const conversionRequested = useRef(false)
  useEffect(() => {
    if (!autoConvert || conversionRequested.current || !onOpenText) return
    conversionRequested.current = true
    if (!nr) setPane('reading')
    void onOpenText(place)
  }, [autoConvert, onOpenText, place, nr])
  // The new design's line and its stretch of the one bar, stage by stage. The bar never goes back while it converts.
  const NR_COUNTED: Record<string, string> = { preparing: 'Preparing', reading: 'Reading', text: 'Converting' }
  const NR_SHARE: Record<string, [number, number]> = { loading: [2, 2], scanning: [4, 4], preparing: [5, 30], reading: [30, 90], text: [5, 90], images: [92, 92], saving: [97, 97] }
  const nrStage: string = textProgress?.stage ?? 'loading', nrDone = textProgress?.done ?? 0, nrTotal = Math.max(1, textProgress?.total ?? pages)
  const [shareFrom, shareTo] = NR_SHARE[nrStage] ?? NR_SHARE.loading
  const shareSoFar = useRef(0)
  shareSoFar.current = textBusy ? Math.max(shareSoFar.current, shareFrom + (shareTo - shareFrom) * Math.min(1, nrDone / nrTotal)) : 0
  const conversionShare = shareSoFar.current
  const conversionStage = nr && NR_COUNTED[nrStage] ? `${NR_COUNTED[nrStage]} page ${Math.max(1, nrDone)} of ${nrTotal}`
    : textProgress?.stage === 'text' ? `Preparing pages ${textProgress.done ?? 0} of ${textProgress.total ?? pages}` : ({ loading: 'Opening the PDF…', scanning: 'Checking the text and chapters…', images: 'Preparing illustrations…', saving: 'Saving your Tinct book…' }[textProgress?.stage ?? 'loading'])
  // Keep the stage (and counts where available) readable beside the title
  // on a narrow phone. The live region and settings retain the full wording.
  const headerStage = !phone ? conversionStage : textProgress?.stage === 'text'
    ? `Pages ${textProgress.done ?? 0} / ${textProgress.total ?? pages}`
    : ({ loading: 'Opening PDF…', scanning: 'Checking text…', images: 'Illustrations…', saving: 'Saving…' }[textProgress?.stage ?? 'loading'])
  const conversionProgress = <progress aria-label="Conversion progress" {...(textProgress?.stage === 'text' && textProgress.total ? { max: textProgress.total, value: textProgress.done ?? 0 } : {})} />
  const conversionStatus = textBusy && <div className="pdf-original-reader__conversion" role="status"><p>{conversionStage}</p>{conversionProgress}</div>
  // Conversion stays in view however it started (Anders, 6 Nov 2026): accepting the offer, or a pane closed while it
  // runs, left nothing on screen until the Tinct book opened. The offer's bar shows the progress, then any failure.
  const [conversionFollowed, setConversionFollowed] = useState(false)
  useEffect(() => { if (textBusy) setConversionFollowed(true) }, [textBusy])
  const openText = () => { if (!onOpenText || textBusy) return; setConversionFollowed(true); void onOpenText(place) }
  // The new design's Convert: a button, then one line and one bar in its place, or what went wrong and another try.
  const convert = !!onOpenText && (textBusy
    ? <div className="nr-pdf-converting" data-testid="nr-pdf-converting"><p>{conversionStage}</p>
      <div className="nr-pdf-converting-track" role="progressbar" aria-label="Conversion progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(conversionShare)}><i style={{ width: `${conversionShare}%` }} /></div></div>
    : <>
      {textError && <p className="nr-pdf-convert-error" role="status">{textError}</p>}
      {(!textError || textRetry) && <button className="nr-pdf-convert" type="button" onClick={openText}>{textError ? 'Try again' : openTextLabel}</button>}
    </>)
  const conversionBar = !(nr && textBusy) && !nrUpright && !!onOpenText && pane !== 'reading' && pane !== 'book' && (textBusy || conversionFollowed && !!textError)
  const primerPages = unit ? pdfPrimerPages(unit) : []
  const catchupPages = rules && unit ? pdfCatchUpPages(rules, unit, place.page) : []
  const atUnitEnd = !!unit && unit.to === place.page && endPage === place.page
  const completeUnitPages = unit && atUnitEnd ? pdfCompleteUnitPages(unit) : []
  const pageSelection = (): PdfOriginalSelection => ({ page: place.page, text: currentText, rects: [] })
  const goTo = (page: number, frac = 0) => { cancelPending(); const next = { page: Math.max(1, Math.min(pages || page, page)), frac: Math.max(0, Math.min(1, frac)) }; if (nrUpright) { visiblePage.current = next.page; onVisiblePlace(next) }; setEndPage(null); setRequestedPlace(nrUpright ? null : next); setPlace(next); setPane(null); setSelection(null); setCard(current => current?.saved ? current : null) }
  // A page the reader goes to while the voice is on is a move off the voice (as a scroll is, below).
  const jump = (page: number, frac = 0) => { if (listening) browse(true); goTo(page, frac); if (voicePage()) apartRef.current = page !== voicePage() }
  /**
   * Listen from here (Anders, 16 Nov 2026: parity with the text reader). The view goes with the voice when the voice
   * turns the page, never back to it when the reader scrolls away (that was a snap-back). Once the reader moves off on
   * their own (a wheel, a drag, the keys, a page turned or chosen), the voice's page turns leave the view where it is,
   * and when the voice's word has been off screen for a moment two pills offer "Back to the voice" and "Listen from here".
   */
  const servicesRef = useRef(services)
  servicesRef.current = services
  const [browsing, setBrowsing] = useState(false)
  const browsingRef = useRef(false)
  const browse = (on: boolean) => { browsingRef.current = on; setBrowsing(on) }
  const followedRef = useRef<number | null>(null)
  /**
   * The reader has left the voice's page: from then on no page heard becomes their place, however the phone is turned and
   * whoever starts the voice again (the lock screen, headphones), until they press Listen, go back to the voice, or the
   * voice reaches the page they are on.
   */
  const apartRef = useRef(false)
  const joinVoice = () => { apartRef.current = false; browse(false) }
  /** The page the voice is on, or was last on; none while a voice just asked for is prepared. */
  const voicePage = () => {
    const { heardPage, audio } = servicesRef.current ?? {}
    return heardPage ?? (audio?.paused ? audio.page : null) ?? (audio?.pending ? null : followedRef.current)
  }
  const seeVoicePage = () => {
    const page = voicePage(), slot = page && scrollHost?.querySelector(`.pdf-original__slot[data-page="${page}"], .pdf-original__page[data-page="${page}"]`)
    if (page && scrollHost) apartRef.current = !(slot && boxOnScreen(slot.getBoundingClientRect(), readerView()))
  }
  useEffect(() => {
    const heard = services?.audio?.playing ? services.heardPage ?? null : null
    // Kept over a pause: going on from there is not a page turned by the voice, so the view stays where it is.
    if (!heard) return
    if (heard === followedRef.current || !nrUpright && heard > pages) return
    followedRef.current = heard
    // Upright no page is drawn, so none reports the place: the page heard is the reader's, and is kept as it is reached.
    if (nrUpright) {
      if (heard === visiblePage.current) { apartRef.current = false; return }
      if (apartRef.current) return
      const next = { page: heard, frac: 0 }
      visiblePage.current = heard
      setTurnPage(heard); setPlace(next); onVisiblePlace(next)
      return
    }
    if (browsingRef.current || apartRef.current) { seeVoicePage(); return }
    if (heard !== visiblePage.current) goTo(heard)
  }, [services, services?.heardPage, services?.audio?.playing, pages, nrUpright])
  useEffect(() => { if (!listening) browse(false); else if (apartRef.current) browse(true) }, [listening])
  useEffect(() => {
    if (!scrollHost) return
    scrollHost.addEventListener('scroll', seeVoicePage, { passive: true })
    return () => scrollHost.removeEventListener('scroll', seeVoicePage)
  }, [scrollHost])
  useEffect(() => {
    if (!scrollHost || !listening) return
    const moved = () => { if (!browsingRef.current) browse(true) }
    const key = (event: KeyboardEvent) => {
      if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(event.key)
        && !(event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]'))) moved()
    }
    // The scroll bar: a press on the scroller itself, not on a page.
    const bar = (event: PointerEvent) => { if (event.target === scrollHost) moved() }
    scrollHost.addEventListener('wheel', moved, { passive: true })
    scrollHost.addEventListener('touchmove', moved, { passive: true })
    scrollHost.addEventListener('pointerdown', bar)
    window.addEventListener('keydown', key, true)
    return () => { scrollHost.removeEventListener('wheel', moved); scrollHost.removeEventListener('touchmove', moved); scrollHost.removeEventListener('pointerdown', bar); window.removeEventListener('keydown', key, true) }
  }, [scrollHost, listening])
  /** What the reader sees of the pages: below the top bar, above the phone's page rail. */
  const readerView = () => {
    const box = scrollHost!.getBoundingClientRect()
    const header = root.current?.querySelector('.lab-header')?.getBoundingClientRect()
    const rail = root.current?.querySelector('.pdf-original-reader__footer')?.getBoundingClientRect()
    return { top: Math.max(box.top, header && header.height > 0 && header.bottom < box.top + box.height / 2 ? header.bottom : box.top),
      bottom: Math.min(box.bottom, rail && rail.height > 0 ? rail.top : box.bottom) }
  }
  /** The voice's word (or, while an inserted word like "Figure:" is heard, its page) is on screen. */
  const voiceOnScreen = () => {
    const page = servicesRef.current?.heardPage
    if (!page || !scrollHost) return true
    const sheet = scrollHost.querySelector(`.pdf-original__page[data-page="${page}"]`)
    const box = (sheet?.querySelector('.pdf-original__follow') ?? sheet)?.getBoundingClientRect()
    return !!box && boxOnScreen(box, readerView())
  }
  const [voicePills, setVoicePills] = useState(false)
  useEffect(() => {
    if (!browsing || !listening || !scrollHost) { setVoicePills(false); return }
    let restingSince = performance.now(), lastView = ''
    const tick = () => {
      const now = performance.now(), view = `${Math.round(scrollHost.scrollTop)}`
      // The view moved: the wait starts again once it rests.
      if (view !== lastView) { lastView = view; restingSince = now }
      if (voiceOnScreen()) { restingSince = now; setVoicePills(false); return }
      if (now - restingSince >= LISTEN_PILLS_SETTLE_MS) setVoicePills(true)
    }
    tick()
    const timer = window.setInterval(tick, 100)
    return () => window.clearInterval(timer)
  }, [browsing, listening, scrollHost])
  /** Back to the voice: the view goes to the voice's word (its page when the word is not drawn). */
  const backToVoice = () => {
    const page = services?.heardPage
    setVoicePills(false); joinVoice()
    if (!page) return
    const sheet = scrollHost?.querySelector(`.pdf-original__page[data-page="${page}"]`), mark = sheet?.querySelector('.pdf-original__follow')
    const sheetBox = sheet?.getBoundingClientRect(), markBox = mark?.getBoundingClientRect()
    goTo(page, sheetBox && markBox && sheetBox.height > 0 ? Math.max(0, (markBox.top - sheetBox.top) / sheetBox.height - 0.08) : 0)
  }
  /** Listen from here: the voice moves to the first sentence that begins on screen; the reader's place stays. */
  const listenFromHere = () => {
    setVoicePills(false); joinVoice()
    if (!scrollHost || !services?.listenFromScreen) return
    const view = readerView()
    const onScreen = [...scrollHost.querySelectorAll<HTMLElement>('.pdf-original__page[data-page]')]
      .filter(sheet => boxOnScreen(sheet.getBoundingClientRect(), view))
      .map(sheet => ({ page: Number(sheet.dataset.page), words: pdfRenderedWordsIn(sheet.querySelector('.pdf-original__text') ?? sheet, view.top, view.bottom), here: Number(sheet.dataset.page) === place.page }))
      .sort((a, b) => a.page - b.page)
    listenTried.current = true
    void services.listenFromScreen(onScreen)
  }
  /**
   * Play. After a pause the voice goes on where it stopped, as in a library book, while that page is still in view; read
   * on past it and Play reads what is on screen. It used to start the page at the top of the screen again, so a pause
   * near a page's edge went on somewhere else (a reader's report, 26 Dec 2026).
   */
  const playAudio = () => {
    listenTried.current = true
    if (status && status === listenProblem) setStatus('')
    if (!services && pdfServicesFailed(serviceStatus)) { setStatus(PLAY_NEEDS_ACCOUNT); return }
    if (!services || (!pages && !nrUpright)) { onPlayPress?.(); setPlayWanted(true); return }
    const paused = services?.audio?.paused ? services.audio.page : null
    // A phone held upright in the new reader draws no pages, and still listens (Anders, 28 Dec 2026).
    // Read on elsewhere since, the reader's own page is what Play reads, as on the pages themselves.
    const apart = apartRef.current
    joinVoice()
    if (nrUpright && paused && !apart && services.audio?.resume?.()) { setRevision(n => n + 1); return }
    if (nrUpright && !pages && services.listenAt) { void services.listenAt(place.page, null); return }
    if (paused) {
      const sheet = scrollHost?.querySelector(`.pdf-original__page[data-page="${paused}"]`)
      if (sheet && boxOnScreen(sheet.getBoundingClientRect(), readerView()) && services?.audio?.resume?.()) { setRevision(n => n + 1); return }
      if (scrollHost && services?.listenFromScreen) { listenFromHere(); return }
    }
    // A page without text (a cover), or not read yet: from its first words, or the next page with any.
    if (!currentText && services.listenAt) { void services.listenAt(place.page, null); return }
    services.listen?.(place.page, currentText)
  }
  // The new reader's player, as library books have it (skips, pause, the page's time, speed). An upright phone shows no pages.
  const ribbonUp = !!nr && !nrUpright && !!services?.audio?.open && !services.audio.unavailable && !!services.audio.skip
  const [speedTray, setSpeedTray] = useState(false)
  const [ribbonBox, setRibbonBox] = useState<{ left: number; width: number } | null>(null)
  useLayoutEffect(() => {
    if (!ribbonUp) return
    // Set only when it differs: this runs at every render, and with the pages just coming back a set of the same looped (28 Dec 2026).
    const put = (left: number, width: number) => { if (ribbonBox?.left !== left || ribbonBox.width !== width) setRibbonBox({ left, width }) }
    const measure = () => {
      const host = scrollHost?.getBoundingClientRect()
      // A phone held sideways: the whole width.
      if (host?.width && marginLayout) { put(host.left, host.width); return }
      const sheet = scrollHost?.querySelector('.pdf-original__page')?.getBoundingClientRect()
      if (!host || !sheet || !host.width) { if (ribbonBox) setRibbonBox(null); return }
      // Under the sheet, as wide as it: never past the window, and never too narrow for its controls.
      const width = Math.min(host.width, Math.max(Math.min(sheet.width, host.width), 600))
      const left = Math.min(Math.max(host.left, sheet.left + (sheet.width - width) / 2), host.right - width)
      put(left, width)
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  })
  const pauseAudio = () => { setPlayWanted(false); services?.audio?.pause(); setRevision(n => n + 1) }
  // Pages drawn before the account answered gave their words to nobody, and Play then did nothing (27 Dec 2026).
  const drawnText = useRef(pageText)
  drawnText.current = pageText
  useEffect(() => {
    for (const [page, text] of Object.entries(drawnText.current)) services?.setPdfPageText?.(Number(page), text, pageCount.current)
  }, [services])
  useEffect(() => {
    if (!playWanted) return
    if (services && (pages || nrUpright)) { setPlayWanted(false); playAudio() }
    else if (pdfServicesFailed(serviceStatus)) { setPlayWanted(false); setStatus(PLAY_NEEDS_ACCOUNT) }
  }, [playWanted, services, serviceStatus, pages, nrUpright])
  /** Listen from here on a selection: the voice starts at the selected word, playing or not. */
  const listenSelection = services?.listenAt && services.audio?.available && !services.audio.unavailable ? () => {
    const chosen = selection
    if (!chosen) return
    joinVoice(); setSelection(null); window.getSelection()?.removeAllRanges()
    listenTried.current = true
    void services.listenAt?.(chosen.page, chosen.word ?? null)
  } : undefined
  // The book's paper (its grain is fetched once the pages stand), as the text reader's settle does.
  useEffect(() => {
    if (!nr || !pages || !root.current) return
    root.current.dataset.nrSettled = 'true'
    void import('../../newReader/realism/paperStock').catch(() => {})
  }, [nr, pages])
  // Zoomed past its column, a page covers the margin: an opened card is brought into view, and closing it goes back.
  const openCard = card ? card.id ?? card.markId ?? card.kind : null
  useEffect(() => {
    if (!scrollHost || phone || !openCard) return
    const from = scrollHost.scrollLeft
    let to = from
    const frame = requestAnimationFrame(() => {
      const box = scrollHost.querySelector('.source-margin-item[data-open="true"]')?.getBoundingClientRect(), view = scrollHost.getBoundingClientRect()
      if (!box || box.right <= view.right - 8) return
      scrollHost.scrollLeft = from + box.right - view.right + 18
      to = scrollHost.scrollLeft
    })
    return () => { cancelAnimationFrame(frame); if (to !== from && Math.abs(scrollHost.scrollLeft - to) < 2) scrollHost.scrollLeft = from }
  }, [scrollHost, phone, openCard])
  const run = async (kind: string, source: PdfOriginalSelection, question?: string) => {
    if (!services || !source.text.trim()) { setStatus(source.text.trim() ? serviceStatus || 'This action is unavailable.' : 'There is no usable text on this page.'); return }
    if (kind === 'quiz') {
      if (!services.askQuizCheck) { setStatus('Quiz is unavailable.'); return }
      cancelPending()
      quizAnswer.current = ''; setQuizDraft(''); setPane(null); setSelection(null)
      setCard({ kind, selection: source, text: '', busy: true, quizToken: quizToken.current }); return
    }
    cancelPending()
    const controller = new AbortController()
    pending.current = controller
    const freeY = card?.selection === source ? card.freeY : undefined
    // The reader's question shows the moment it is sent, above the wait, not when the answer is done (30 Oct 2026).
    setPane(null); setSelection(null); setCard({ kind, selection: source, text: '', busy: true, ...(question ? { question } : {}), ...(freeY !== undefined ? { freeY } : {}) })
    try {
      const answer = await services.ask(source, kind, question, controller.signal, delta => { if (!controller.signal.aborted) setCard(previous => previous?.selection === source ? { ...previous, text: delta } : previous) })
      if (controller.signal.aborted) return
      if (!answer?.trim()) { setCard(previous => previous?.selection === source ? { ...previous, text: 'No answer was returned. Try again.', busy: false, failed: true } : previous); return }
      const options = source.region ? { question: question || `Explain this ${source.region.kind}.`, data: { region: source.region.kind === 'equation' ? 'formula' : 'figure', label: source.region.label, caption: source.region.caption } } : question ? { question } : undefined
      const savedKind = source.region ? 'figure' : kind
      let id = services.saveCardWithId?.(source, savedKind, answer, options) ?? null
      const saved = !!id || (!services.saveCardWithId && services.saveCard(source, savedKind, answer, options))
      if (saved && !id) id = services.cards.find(item => item.page === source.page && item.text === source.text && item.kind === kind && item.turns.some(turn => turn.role === 'assistant' && turn.content === answer))?.id ?? null
      setCard(previous => previous?.selection === source ? { ...previous, text: answer, busy: false, saved, id: id ?? undefined,
        turns: saved ? [{ role: 'user', content: question || source.text }, { role: 'assistant', content: answer }] : undefined } : previous)
      setRevision(n => n + 1)
    } catch (error) {
      // A service error may carry words for the reader (usePdfOriginalServices' PdfAskError): what failed, not a blank refusal.
      const said = (error as { readerMessage?: unknown } | null)?.readerMessage
      if (!controller.signal.aborted) setCard(previous => previous?.selection === source ? { ...previous, text: typeof said === 'string' && said ? said : 'This answer could not be completed. Try again.', busy: false, failed: true } : previous)
    }
    finally { if (pending.current === controller) pending.current = null }
  }
  const runUnit = async (action: PdfOriginalUnitAction, pageNumbers: number[], targetUnit = unit, sourceAnchor?: PdfOriginalSelection,
    fallback?: { unit: PdfOriginalUnit; pages: number[] }): Promise<void> => {
    const unit = targetUnit
    const cached = action === 'catchup' ? undefined : services?.cards.find(item => {
      const saved = item.data?.unit as typeof unit | undefined
      return item.data?.action === action && saved && unit && saved.key === unit.key
        && saved.from === unit.from && saved.to === unit.to && saved.title === unit.title
        // A primer an earlier prompt made (before v5, 11 Nov 2026) stays among the saved cards but is made again here.
        && (action !== 'primer' || isCurrentPrimer(parsePrimer(item.turns.find(turn => turn.role === 'assistant')?.content ?? '')))
    })
    if (cached) { openSavedCard(cached); return }
    if (!unit || !services?.getPageText || !services.askUnit || !services.saveUnitCard || !pageNumbers.length) return
    cancelPending()
    const controller = new AbortController()
    pending.current = controller
    const atPage = sourceAnchor?.page ?? place.page
    const title = unit.title.trim() || `Pages ${unit.from}–${unit.to}`
    const sourceSelection: PdfOriginalSelection = sourceAnchor ?? { page: atPage, text: title, rects: [] }
    setPane(null); setSelection(null)
    setCard({ kind: action, selection: sourceSelection, text: '', busy: true })
    try {
      const extracted = await Promise.all(pageNumbers.map(async n => ({ n, text: await services.getPageText!(n) })))
      if (controller.signal.aborted) return
      // Keep complete page text and a contiguous source span; the provider limit must never silently crop a page.
      const ordered = extracted
      const chosen: typeof extracted = []
      let chars = 0
      for (const page of ordered) {
        if (page.text.length > PDF_SOURCE_PAGE_CHARS || chars + page.text.length > PDF_SOURCE_CHARS) break
        chosen.push(page); chars += page.text.length
      }
      const bounded = chosen
      // The menu's whole-file Summarize: a file over the bound summarizes the unit the reader is in instead, never a cropped file.
      if (bounded.length !== extracted.length && fallback?.pages.length) return await runUnit(action, fallback.pages, fallback.unit, sourceAnchor)
      if (bounded.length !== extracted.length) {
        setCard(previous => previous?.selection === sourceSelection ? { ...previous, text: 'These pages contain more text than this action can safely send.', busy: false } : previous)
        return
      }
      if (!bounded.some(page => page.text.trim())) {
        const message = extracted.some(page => page.text.length > PDF_SOURCE_PAGE_CHARS) ? 'These pages contain more text than this action can safely send.' : 'There is no usable text in these original pages.'
        setCard(previous => previous?.selection === sourceSelection ? { ...previous, text: message, busy: false } : previous)
        return
      }
      // A primer's outline: the sections' titles in order, nearest the unit (none for the whole file, or with one section).
      const titled = units.filter(item => item.title.trim())
      const outline = action === 'primer' ? primerOutline(titled.map(item => item.title.trim()), titled.findIndex(item => item.key === unit.key)) : null
      const source: PdfOriginalUnitSource = { unit: { key: unit.key, title, from: unit.from, to: unit.to }, pages: bounded, atPage, ...(sourceAnchor ? { anchor: { page: sourceAnchor.page, frac: sourceAnchor.rects[0]?.[2] ?? 0 } } : {}), ...(outline ? { outline } : {}) }
      setCard(previous => previous?.selection === sourceSelection ? { ...previous, sourceRange: { from: bounded[0].n, to: bounded[bounded.length - 1].n } } : previous)
      const answer = await services.askUnit(source, action, controller.signal, delta => { if (!controller.signal.aborted) setCard(previous => previous?.selection === sourceSelection ? { ...previous, text: delta } : previous) })
      if (controller.signal.aborted) return
      if (!answer?.trim()) { setCard(previous => previous?.selection === sourceSelection ? { ...previous, text: 'No answer was returned.', busy: false } : previous); return }
      const id = services.saveUnitCardWithId?.(source, action, answer) ?? null
      const saved = !!id || (!services.saveUnitCardWithId && services.saveUnitCard(source, action, answer))
      setCard(previous => previous?.selection === sourceSelection ? { ...previous, text: answer, busy: false, saved, id: id ?? undefined,
        turns: saved ? [{ role: 'user', content: action === 'primer' ? `Prepare me to read ${title}.` : action === 'catchup' ? `Catch me up before page ${atPage}.` : `Summarize ${title}.` }, { role: 'assistant', content: answer }] : undefined } : previous)
      setRevision(n => n + 1)
    } catch (error) { if (!controller.signal.aborted) setCard(previous => previous?.selection === sourceSelection ? { ...previous, text: readerWords(error) || 'This answer could not be completed.', busy: false } : previous) }
    finally { if (pending.current === controller) pending.current = null }
  }
  const runUnitQuiz = async (targetUnit = unit, sourceAnchor?: PdfOriginalSelection) => {
    const unit = targetUnit
    const completeUnitPages = unit ? pdfCompleteUnitPages(unit) : []
    const cached = services?.cards.find(item => item.data?.action === 'quiz' && (item.data.unit as { key?: string } | undefined)?.key === unit?.key)
    if (cached) { openSavedCard(cached); return }
    if (!unit || !completeUnitPages.length || !services?.getPageText || !services.askUnitQuiz || !services.askUnitQuizCheck || !services.saveUnitQuizCardWithId) return
    cancelPending()
    const controller = new AbortController()
    pending.current = controller
    const token = quizToken.current, atPage = unit.to
    const title = unit.title.trim() || `Pages ${unit.from}–${unit.to}`
    const sourceSelection: PdfOriginalSelection = sourceAnchor ?? { page: atPage, text: title, rects: [] }
    quizAnswer.current = ''; setQuizDraft(''); setPane(null); setSelection(null)
    setCard({ kind: 'unit-quiz-preparing', selection: sourceSelection, text: '', busy: true, quizToken: token })
    try {
      const extracted = await Promise.all(completeUnitPages.map(async n => ({ n, text: await services.getPageText!(n) })))
      if (controller.signal.aborted || token !== quizToken.current) return
      if (extracted.some(page => page.text.length > PDF_SOURCE_PAGE_CHARS) || extracted.reduce((sum, page) => sum + page.text.length, 0) > PDF_SOURCE_CHARS) {
        setCard(previous => previous?.selection === sourceSelection ? { ...previous, text: 'These pages contain more text than this action can safely send.', busy: false } : previous)
        return
      }
      if (!extracted.some(page => page.text.trim())) {
        setCard(previous => previous?.selection === sourceSelection ? { ...previous, text: 'There is no usable text in these original pages.', busy: false } : previous)
        return
      }
      const source: PdfOriginalUnitSource = { unit: { key: unit.key, title, from: unit.from, to: unit.to }, pages: extracted, atPage, ...(sourceAnchor ? { anchor: { page: sourceAnchor.page, frac: sourceAnchor.rects[0]?.[2] ?? 0 } } : {}) }
      setCard(previous => previous?.selection === sourceSelection ? { ...previous, kind: 'unit-quiz', busy: false, unitSource: source,
        sourceRange: { from: extracted[0].n, to: extracted[extracted.length - 1].n } } : previous)
    } catch (error) { if (!controller.signal.aborted) setCard(previous => previous?.selection === sourceSelection ? { ...previous, text: readerWords(error) || 'This quiz could not be prepared.', busy: false } : previous) }
    finally { if (pending.current === controller) pending.current = null }
  }
  const openUnitNote = (targetUnit = unit, sourceAnchor?: PdfOriginalSelection) => {
    if (!targetUnit || !services?.saveUnitNote) return
    const cached = services.cards.find(item => item.data?.action === 'note' && (item.data.unit as { key?: string } | undefined)?.key === targetUnit.key)
    if (cached) { openSavedCard(cached); return }
    setNote(''); setPane(null); setSelection(null)
    setCard({ kind: 'unit-note', selection: sourceAnchor ?? { page: targetUnit.to, text: targetUnit.title || `Pages ${targetUnit.from}–${targetUnit.to}`, rects: [] }, text: '',
      noteUnit: { key: targetUnit.key, title: targetUnit.title || `Pages ${targetUnit.from}–${targetUnit.to}`, from: targetUnit.from, to: targetUnit.to }, sourceRange: { from: targetUnit.from, to: targetUnit.to } })
  }
  const persistNote = (sourceCard: Card, value: string): string | null => {
    if (!services) return null
    let id = sourceCard.id ?? null
    if (sourceCard.kind === 'margin-note' && services.saveMarginNote) id = services.saveMarginNote(sourceCard.selection.page, sourceCard.freeY ?? 0, value, sourceCard.id)
    else if (sourceCard.kind === 'unit-note' && sourceCard.noteUnit && services.saveUnitNote) id = services.saveUnitNote({ unit: sourceCard.noteUnit, atPage: sourceCard.noteUnit.to,
      source: { from: sourceCard.noteUnit.from, to: sourceCard.noteUnit.to }, ...(sourceCard.selection.rects.length ? { anchor: { page: sourceCard.selection.page, frac: sourceCard.selection.rects[0][2] } } : {}) }, value)
    else if (sourceCard.kind === 'note') {
      const saved = sourceCard.markId && services.updateMarkNote ? services.updateMarkNote(sourceCard.markId, value) : value.trim() ? services.saveNote(sourceCard.selection, value.trim()) : true
      if (!saved) return null
      const mark = sourceCard.markId ? services.marks.find(mark => mark.id === sourceCard.markId) : services.marks.find(mark => mark.page === sourceCard.selection.page && mark.text === sourceCard.selection.text && mark.note === value.trim())
      id = mark?.id ?? null
      setCard(previous => previous?.selection === sourceCard.selection ? { ...previous, markId: id ?? undefined, saved: !!id, text: value, begun: previous.begun ?? !previous.markId } : previous)
    }
    if (sourceCard.kind !== 'note') setCard(previous => previous?.selection === sourceCard.selection ? { ...previous, id: id ?? undefined, saved: !!id, text: value, begun: previous.begun ?? !previous.id } : previous)
    setRevision(n => n + 1)
    return id
  }
  const saveUnitNote = (sourceCard: Card) => { const id = persistNote(sourceCard, note); if (id) { setCard(null); setNote('') } }
  useEffect(() => {
    if (phone || !card || !['note', 'unit-note', 'margin-note'].includes(card.kind)) return
    const timer = setTimeout(() => { if (note.trim() && note !== card.text) persistNote(card, note) }, 400)
    return () => clearTimeout(timer)
  }, [phone, note, card?.kind, card?.id, card?.markId, card?.selection, card?.text])
  // The selection menu's own Ask field is open (SelectionDeskBar onAskOpenChange): its passage is painted (withCardSource).
  const [printing, setPrinting] = useState(false)
  usePrintCommand(() => { if (pages) { setPane(null); setPrinting(true) } })
  const [askingSelection, setAskingSelection] = useState(false)
  const minimiseCard = () => {
    dictation.stop()
    if (card?.id) followDrafts.current.set(card.id, followStore.get())
    if (card && ['note', 'unit-note', 'margin-note'].includes(card.kind)) {
      const id = card.id ?? card.markId
      const saved = (!note.trim() && !card.id && !card.markId) || (note === card.text && !!card.saved) || !!persistNote(card, note)
      if (id) { if (saved) noteDrafts.current.delete(id); else noteDrafts.current.set(id, note) }
      if (!saved && !id) setFoldedDraft({ card, note, question, follow: followStore.get() })
    } else if (card && !card.saved && !card.id && !card.busy && !['talk', 'quiz', 'unit-quiz'].includes(card.kind)) {
      setFoldedDraft({ card, note, question, follow: followStore.get() })
    }
    // The passage stays selected in the page while its card is open; left selected, the surface reports it again on
    // the next pointer-up and the selection menu came back after closing an Evaluate (Anders, 3 Nov 2026).
    try { window.getSelection()?.removeAllRanges() } catch { /* no selection API */ }
    setCard(null); setSelection(null)
  }
  const follow = async (from: Card, question: string) => {
    if (!from.id || !services?.askCardFollow || !services.appendCardTurn) return
    cancelPending()
    const controller = new AbortController()
    pending.current = controller
    setFollowDraft('')
    setCard(previous => previous && previous.id === from.id ? { ...previous, busy: true, pendingFollow: { question, answer: '' } } : previous)
    try {
      const answer = await services.askCardFollow(from.id, question, controller.signal, text => {
        if (!controller.signal.aborted) setCard(previous => previous?.id === from.id ? { ...previous, pendingFollow: { question, answer: text } } : previous)
      })
      if (controller.signal.aborted) return
      if (!answer?.trim()) { setStatus('This follow-up could not be completed.'); setCard(previous => previous && previous.id === from.id ? { ...previous, busy: false } : previous); return }
      const saved = services.appendCardTurn(from.id, question, answer)
      setCard(previous => previous && previous.id === from.id ? { ...previous, busy: false, saved, pendingFollow: undefined,
        turns: [...(previous.turns ?? []), { role: 'user', content: question }, { role: 'assistant', content: answer }] } : previous)
      if (!saved) setStatus('This follow-up could not be saved.')
      setRevision(n => n + 1)
    } catch (error) { if (!controller.signal.aborted) { setStatus(error && typeof error === 'object' && 'code' in error && error.code === 'pdf_original_incomplete_source'
      ? 'The full source for this saved answer is unavailable. This follow-up was not sent.' : readerWords(error) || 'This follow-up could not be completed.'); setCard(previous => previous && previous.id === from.id ? { ...previous, busy: false } : previous) } }
    finally { if (pending.current === controller) pending.current = null }
  }
  const marksSelection = (mark: { page: number; text: string; rects: number[][] }, selected: PdfOriginalSelection) => {
    if (mark.text !== selected.text || !mark.rects.length) return false
    // On a scan both are compared where they are drawn: a mark may be saved from words narrower than the print.
    const sheet = root.current?.querySelector(`.pdf-original__page[data-page="${mark.page}"]`), slack = pdfPageFitted(sheet) ? .003 : .0002
    const boxes = selected.rects.filter(([page]) => page === mark.page).map(([, ...box]) => fitPdfScanRect(sheet, box))
    return mark.rects.map(rect => fitPdfScanRect(sheet, rect)).every(rect => boxes.some(box => box.every((n, i) => Math.abs(n - rect[i]) < slack)))
  }
  /** The selection with the places of the marks already on its words, so saving it again changes them and adds none. */
  const onSavedMarks = (selected: PdfOriginalSelection): PdfOriginalSelection => {
    const under = (services?.marks ?? []).filter(mark => marksSelection(mark, selected)), pages = new Set(under.map(mark => mark.page))
    return under.length ? { ...selected, rects: [...under.flatMap(mark => mark.rects.map(rect => [mark.page, ...rect] as PdfOriginalSelection['rects'][number])), ...selected.rects.filter(([page]) => !pages.has(page))] } : selected
  }
  const highlight = (color: HighlightColor, keepSelection = false) => {
    if (!selection || !services) { setStatus(serviceStatus || 'Highlights are unavailable.'); return }
    const saved = services.saveHighlight(onSavedMarks(selection), color)
    setStatus(saved ? 'Highlight saved.' : 'Highlight could not be saved.')
    if (saved) {
      setHighlightColor(color); setHighlightedSelection(selection)
      // Keep the source-coordinate selection for its toolbar, but reveal the
      // saved ink immediately instead of covering it with native blue paint.
      window.getSelection()?.removeAllRanges()
      try { localStorage.setItem('tinct-highlight-color', color) } catch { /* private mode */ }
      if (!keepSelection) setSelection(null)
    }
    setRevision(n => n + 1)
  }
  const saveNote = () => { if (!card || !services || !note.trim()) return; const saved = card.markId ? persistNote(card, note) : services.saveNote(onSavedMarks(card.selection), note.trim()); setStatus(saved ? 'Note saved.' : 'Note could not be saved.'); setSelection(null); setCard(null); setNote('') }
  void revision
  const allSaved = [
    ...(services?.marks ?? []).map(item => ({ id: item.id, kind: 'highlight' as const, page: item.page, text: item.text, note: item.note || '', at: item.at,
      turns: [] as PdfOriginalCard['turns'], rects: item.rects, sourceRange: null as { from: number; to: number } | null, label: item.note ? 'Note' : 'Highlight' })),
    ...(services?.cards ?? []).map(item => { const lead = item.kind === 'note' && item.turns[0]?.role === 'user' ? 0 : -1
      return { id: item.id, kind: 'card' as const, page: item.page, text: item.text,
        note: lead >= 0 ? item.turns[lead].content : '', at: item.at,
        turns: lead >= 0 ? item.turns.filter((_, index) => index !== lead) : item.turns,
        rects: item.rects ?? [], sourceRange: cardSourceRange(item.data), label: item.kind === 'note' ? 'Note' : item.kind } }),
    ...(services?.talkConversations ?? []).map(item => ({ id: item.id, kind: 'talk' as const, page: item.page, text: '', note: '', at: item.at,
      turns: item.turns, rects: [] as number[][], sourceRange: null as { from: number; to: number } | null, label: item.page === null ? 'Older private Talk · Source unverified · Saved on this device' : 'Talk · Saved on this device' })),
  ].filter(item => !hidden.has(item.kind + ':' + item.id)).sort((a, b) => b.at - a.at)
  // AI · Highlights · Notes · All (Anders, 6 Nov 2026: "so notes are notes"): a highlight with note text and a
  // note card are Notes; a plain highlight is a Highlight; answers and Talk are AI.
  const entryFilter = (item: typeof allSaved[number]): PdfNotebookFilter => item.kind === 'highlight' ? (item.note.trim() ? 'notes' : 'highlights') : item.kind === 'card' && item.label === 'Note' ? 'notes' : 'ai'
  const top = (item: typeof allSaved[number]) => item.rects[0]?.[item.kind === 'highlight' ? 1 : 2] ?? 0
  const saved = allSaved.filter(item => filter === 'all' || entryFilter(item) === filter)
  const exportMarkdown = () => ['# ' + title.replace(/[\r\n]/g, ' ') + ': notebook', '', `${allSaved.length} ${allSaved.length === 1 ? 'entry' : 'entries'}`,
    ...allSaved.flatMap(item => ['', `## ${item.label}${item.page === null ? '' : ` · Original PDF page ${item.page}`}`, ...(item.sourceRange ? [`Source · Original PDF pages ${item.sourceRange.from}–${item.sourceRange.to}`] : []), ...(item.text ? ['', ...item.text.split('\n').map(line => '> ' + line)] : []),
      ...(item.note ? ['', item.note] : []), ...item.turns.flatMap(turn => ['', `**${turn.role === 'assistant' ? 'A' : 'Q'}.** ${turn.content}`])])].join('\n') + '\n'
  const readwiseFile = () => readwiseCsv({ title, author: services?.author },
    allSaved.filter(item => item.kind === 'highlight' || item.kind === 'card' && item.label === 'Note')
      .sort((a, b) => (a.page ?? 0) - (b.page ?? 0) || top(a) - top(b) || a.at - b.at)
      // A note card's `text` is its section's name, not the reader's words.
      .map(item => ({ text: item.kind === 'card' ? '' : item.text, note: item.note, page: item.page, at: item.at })))
  const deleteEntry = (item: typeof saved[number]) => { if (item.kind === 'talk') return; const restore = item.kind === 'card' ? services?.removeCard(item.id) : services?.removeMark(item.id); if (!restore) { setStatus('This entry could not be deleted.'); return }; const id = item.kind + ':' + item.id; setHidden(current => new Set(current).add(id)); setUndo({ id, restore }); setStatus('Entry deleted.'); setRevision(n => n + 1) }
  const sourceAnchor = (source: PdfOriginalSelection | null, wholePage = false, inRail = false): CardBox | null => {
    if (!source) return null
    const page = root.current?.querySelector<HTMLElement>(`.pdf-original__page[data-page="${source.page}"], .pdf-original__slot[data-page="${source.page}"]`)
    const viewport = root.current?.querySelector<HTMLElement>('.pdf-original__scroll')
    if (!page || !viewport) return null
    const frame = viewport.getBoundingClientRect()
    // A zoomed page can lie past the window's sides: its passage still has its height in the margin.
    const sheet = page.getBoundingClientRect()
    return pdfSelectionAnchor(source, sheet, inRail ? { left: Math.min(frame.left, sheet.left), right: Math.max(frame.right, sheet.right), top: -Number.MAX_VALUE, bottom: Number.MAX_VALUE } : frame, wholePage)
  }
  /** The passage's lines in the window, for the new reader's bar. */
  const selectionLines = (): CardBox[] => (selection?.rects ?? []).flatMap(([page, x, y, w, h]) => {
    const sheet = root.current?.querySelector(`.pdf-original__page[data-page="${page}"]`)?.getBoundingClientRect()
    return sheet ? [{ left: sheet.left + x * sheet.width, right: sheet.left + (x + w) * sheet.width, top: sheet.top + y * sheet.height, bottom: sheet.top + (y + h) * sheet.height }] : []
  })
  // The quotation already identifies this source; keep real questions and later turns. A card's own opening
  // request ("Prepare me to read …", "Explain this figure.") is not shown: only an Ask card's question is the
  // reader's own (Anders, 30 Oct 2026).
  const cardTurns = card?.turns?.filter((turn, index) => !(index === 0 && turn.role === 'user'
    && (!['ask', 'talk-review'].includes(card.kind) || turn.content.replace(/\s+/g, ' ').trim() === card.selection.text.replace(/\s+/g, ' ').trim()
      || !!card.selection.region && /^Explain this (figure|equation|table)\.$/.test(turn.content.trim()))))
  const openSavedCard = (item: PdfOriginalCard) => {
    const point = item.data?.sourceAnchor as { page?: number; frac?: number } | undefined
    const source: PdfOriginalSelection = { page: point?.page ?? item.page, text: item.text, rects: item.rects as PdfOriginalSelection['rects'] ?? [] }
    const figureRect = item.kind === 'figure' ? source.rects[0] : null
    if (figureRect && services?.captureRegion) source.region = { kind: item.data?.region === 'formula' ? 'equation' : 'figure', label: String(item.data?.label || ''), caption: String(item.data?.caption || item.text), identity: services.captureRegion, image: () => services.captureRegion!(figureRect[0], { x: figureRect[1], y: figureRect[2], w: figureRect[3], h: figureRect[4] }) }
    const free = item.data?.free as { y?: number } | undefined
    if ((point || free) && !source.rects.length) source.rects = [[source.page, .1, free?.y ?? point?.frac ?? 0, .001, .001]]
    if (item.kind === 'note') {
      const value = item.turns.find(turn => turn.role === 'user')?.content ?? ''
      setNote(noteDrafts.current.get(item.id) ?? value)
      setCard({ id: item.id, kind: item.data?.free ? 'margin-note' : 'unit-note', selection: source, text: value, saved: true,
        freeY: (item.data?.free as { y?: number } | undefined)?.y, noteUnit: item.data?.unit as Card['noteUnit'], turns: item.turns, sourceRange: cardSourceRange(item.data) ?? undefined })
    } else setCard({ id: item.id, kind: item.kind === 'quiz' ? 'quiz-review' : item.kind, selection: source, text: item.turns.filter(turn => turn.role === 'assistant').map(turn => turn.content).join('\n\n'),
      turns: item.turns, saved: true, sourceRange: cardSourceRange(item.data) ?? undefined })
    setPane(null); setSelection(null); setFollowDraft(followDrafts.current.get(item.id) ?? '')
  }
  const openSavedMark = (item: PdfOriginalMark) => {
    const source: PdfOriginalSelection = { page: item.page, text: item.text, rects: item.rects.map(rect => [item.page, ...rect] as [number, number, number, number, number]) }
    if (item.note) { setNote(noteDrafts.current.get(item.id) ?? item.note); setCard({ kind: 'note', selection: source, text: item.note, markId: item.id, saved: true }) }
    else { setCard(null); setSelection(source); setHighlightedSelection(source); setHighlightColor(item.color as HighlightColor); setBarState('existing') }
  }
  /** Remove highlight on the bar: the mark under this selection, on every page it runs over, with Undo. */
  const removeHighlight = () => {
    const under = selection && services?.marks.find(mark => marksSelection(mark, selection))
    setSelection(null); setHighlightedSelection(null); setBarState('menu')
    if (!under || !services) { setStatus('This highlight could not be removed.'); return }
    const restores = services.marks.filter(mark => mark.id === under.id || mark.text === under.text && mark.at === under.at)
      .flatMap(mark => services.removeMark(mark.id) ?? [])
    if (!restores.length) { setStatus('This highlight could not be removed.'); return }
    setUndo({ id: 'highlight:' + under.id, restore: () => restores.map(restore => restore()).every(done => done !== false) })
    setStatus('Highlight removed.'); setRevision(n => n + 1)
  }
  const headingActions: PdfHeadingActions[] = units.filter(unit => !unit.matter && unit.title.trim()).map(target => ({ key: target.key, title: target.title, page: target.start,
    // Acknowledgments, contents, an index: nothing to prepare for or recap, only a Note.
    // The library's pills (Primer · Summary · Quiz me), then Note. Summary is this section's own summary, on the first
    // section too (Anders, 11 Nov 2026: the Summary pill summarises that chapter; own books as the library). What came
    // before the reader's place is Catch me up, in the t menu.
    actions: isApparatus(target.title) ? [{ id: 'note', label: 'Note' }] : [{ id: 'primer', label: 'Primer' }, { id: 'recap', label: 'Summary' }, { id: 'quiz', label: 'Quiz me' }, { id: 'note', label: 'Note' }],
    onAction: (action, source) => {
      if (action === 'note') openUnitNote(target, source)
      else if (action === 'quiz') void runUnitQuiz(target, source)
      else { const numbers = action === 'primer' ? pdfPrimerPages(target) : action === 'catchup' && rules ? pdfCatchUpPages(rules, target, target.start) : pdfCompleteUnitPages(target); void runUnit(action, numbers, target, source) }
    } }))
  const ReaderCard = phone ? LabPhoneCard : LabDesktopCard
  const more = (id: DeskMoreId) => { if (!selection) return; if (id === 'copy') { void navigator.clipboard?.writeText(selection.text).then(() => setStatus('Passage copied.')).catch(() => setStatus('Copy failed.')); setSelection(null) } else if (['define', 'factcheck', 'counterpoint', 'quiz'].includes(id)) void run(id, selection) }
  const followField = card && <PhoneFollowField draft={followStore} onChange={setFollowDraft} onSend={text => void follow(card, text)} disabled={!!card.busy} onMic={services?.dictation ? () => { services.audio?.pause(); dictation.toggle(followStore.get()) } : undefined} micOn={dictation.state === 'starting' || dictation.state === 'listening'} onTalk={services?.TalkCard ? () => { dictation.stop(); setCard({ kind: 'talk', selection: card.selection, text: '', talkReference: [card.selection.region ? `Focused figure: ${card.selection.region.label || card.selection.region.kind}. Caption: ${card.selection.region.caption}. The image is not provided to this voice session.` : `Focused passage: ${card.selection.text}`, ...(card.turns ?? []).slice(-8).map(turn => `${turn.role}: ${turn.content}`)].join('\n') }) } : undefined} />
  // A finished quiz stays in play (score, the last answer's field, Try another quiz); its follow-ups open from the Notebook.
  const quizInPlay = card?.kind === 'quiz' || card?.kind === 'unit-quiz'
  const activeCardBody = card && <ReaderCard {...(!phone && card.kind !== 'talk' ? { embedded: true, getAnchor: () => sourceAnchor(card.selection, true) } : {})} kind={card.kind} tall={card.kind === 'talk'} {...(phone ? { busy: !!card.busy } : {})} label={card.sourceUnverified ? 'Older private Talk · Source unverified' : `${card.kind === 'note' ? 'Note' : card.kind === 'ask-compose' ? 'Ask' : card.kind === 'talk' ? 'Talk' : card.kind} · Original PDF page ${card.selection.page}`} onClose={() => { cancelPending(); setCard(null); setSelection(null) }}>{card.kind === 'talk' && services?.TalkCard ? <services.TalkCard page={card.selection.page} text={pageText[card.selection.page] || card.selection.text} selectedText={card.selection.text} reference={card.talkReference} onClose={() => { cancelPending(); setCard(null) }} /> : <><span className="lab-visually-hidden">{card.selection.text}</span>{card.sourceRange && card.kind.includes('note') && <p className="pdf-original-reader__source-range">Source · Original PDF pages {card.sourceRange.from}–{card.sourceRange.to}</p>}{card.kind === 'unit-note' || card.kind === 'margin-note' ? <PdfNoteField phone={phone} id="pdf-unit-note" label="Your note on this section" placeholder="Write a note on this section…" value={note} onChange={setNote} onSave={() => saveUnitNote(card)} saved={!!card.saved} onBlur={event => { if (!phone && !(event.relatedTarget as HTMLElement | null)?.closest('button[type="submit"]')) { if (note.trim()) persistNote(card, note); else minimiseCard() } }} /> : card.kind === 'note' ? <PdfNoteField phone={phone} id="pdf-note" label="Your note" placeholder="Write a note…" value={note} onChange={setNote} onSave={saveNote} saved={!!card.saved} onBlur={event => { if (!phone && !(event.relatedTarget as HTMLElement | null)?.closest('button[type="submit"]')) { if (note.trim()) persistNote(card, note); else minimiseCard() } }} /> : card.kind === 'ask-compose' ? <PhoneFollowField value={question} onChange={setQuestion} onSend={text => void run('ask', card.selection, text)} placeholder={card.selection.region ? `Ask about this ${card.selection.region.kind === 'equation' ? 'formula' : 'figure'}` : card.freeY !== undefined ? 'Ask about this page' : 'Ask about this passage'} label={card.selection.region ? `Ask about this ${card.selection.region.kind === 'equation' ? 'formula' : 'figure'}` : card.freeY !== undefined ? 'Ask about this page' : 'Ask about this passage'} /> : card.kind === 'unit-quiz' && card.unitSource ? <PhoneQuizBody request={async onDelta => { const controller = new AbortController(); pending.current = controller; try { const answer = await services?.askUnitQuiz?.(card.unitSource!, controller.signal, text => { if (!controller.signal.aborted && card.quizToken === quizToken.current) onDelta(text) }); if (!answer?.trim() || controller.signal.aborted || card.quizToken !== quizToken.current) throw new Error('Unit quiz unavailable'); quizAnswer.current = answer; return answer } finally { if (pending.current === controller) pending.current = null } }} mark={async (item, answer, turns) => { const result = await services?.askUnitQuizCheck?.(card.unitSource!, { question: item.q, expected: item.answer, why: item.why, answer, turns }); if (!result || card.quizToken !== quizToken.current) throw new Error('Unit quiz check unavailable'); return result }} draft={quizDraft} setDraft={setQuizDraft} onComplete={summary => { if (card.quizToken !== quizToken.current) return; const id = services?.saveUnitQuizCardWithId?.(card.unitSource!, summary, quizAnswer.current) ?? null; setCard(previous => previous?.selection === card.selection ? { ...previous, text: summary, busy: false, saved: !!id, id: id ?? undefined } : previous); setRevision(n => n + 1) }} /> : card.kind === 'quiz' ? <PhoneQuizBody request={async onDelta => { pending.current?.abort(); const controller = new AbortController(); pending.current = controller; try { const answer = await services?.ask(card.selection, 'quiz', undefined, controller.signal, text => { if (!controller.signal.aborted && card.quizToken === quizToken.current) onDelta(text) }); if (!answer?.trim() || controller.signal.aborted || card.quizToken !== quizToken.current) throw new Error('Quiz unavailable'); quizAnswer.current = answer; return answer } finally { if (pending.current === controller) pending.current = null } }} mark={async (item, answer, turns) => { const result = await services?.askQuizCheck?.(card.selection, { question: item.q, expected: item.answer, why: item.why, answer, turns }); if (!result || card.quizToken !== quizToken.current) throw new Error('Quiz check unavailable'); return result }} draft={quizDraft} setDraft={setQuizDraft} onComplete={summary => { if (card.quizToken !== quizToken.current) return; const options = { data: { generatedQuiz: quizAnswer.current } }; const id = services?.saveCardWithId?.(card.selection, 'quiz', summary, options) ?? null; const saved = !!id || (!services?.saveCardWithId && services?.saveCard(card.selection, 'quiz', summary, options)) || false; setCard(previous => previous?.selection === card.selection ? { ...previous, text: summary, busy: false, saved, id: id ?? undefined } : previous); setRevision(n => n + 1) }} /> : <>{card.question && !cardTurns?.length && <div className="lab-pcard-you" data-testid="pdf-card-question"><LabInlineMarkdown>{card.question}</LabInlineMarkdown></div>}{card.busy && !card.pendingFollow && <PhoneWait />}{card.kind === 'unit-note-review' ? <><NoteView className="pdf-original-reader__note-prose">{card.text}</NoteView>{cardTurns?.length ? <div className="pdf-original-reader__thread">{cardTurns.map((turn, index) => <div key={index} className={turn.role === 'user' ? 'lab-pcard-you' : 'lab-pcard-answer'}><LabInlineMarkdown>{turn.content}</LabInlineMarkdown></div>)}</div> : null}</> : cardTurns?.length ? <div className="pdf-original-reader__thread">{cardTurns.map((turn, index) => <div key={index} className={turn.role === 'user' ? 'lab-pcard-you' : 'lab-pcard-answer'}>{turn.role === 'assistant' && (index === 0 || index === 1 && cardTurns?.[0]?.role === 'user') ? <PdfOriginalAnswer kind={card.kind} raw={turn.content} /> : turn.role === 'assistant' ? <PhoneAnswer text={turn.content} /> : <LabInlineMarkdown>{turn.content}</LabInlineMarkdown>}</div>)}</div> : card.failed ? <p className="lab-pcard-status" role="status" data-testid="pdf-card-failed">{card.text}</p> : <PdfOriginalAnswer kind={card.kind} raw={card.text} busy={card.busy} />}{card.saved === false && <p role="status">This answer could not be saved.</p>}</>}</>}{['note', 'unit-note', 'margin-note'].includes(card.kind) && card.turns && card.turns.length > 1 && <div className="pdf-original-reader__thread">{card.turns.slice(1).map((turn, index) => <div key={index} className={turn.role === 'user' ? 'lab-pcard-you' : 'lab-pcard-answer'}><LabInlineMarkdown>{turn.content}</LabInlineMarkdown></div>)}</div>}{card.pendingFollow && <div className="pdf-original-reader__thread"><div className="lab-pcard-you"><LabInlineMarkdown>{card.pendingFollow.question}</LabInlineMarkdown></div><div className="lab-pcard-answer">{card.pendingFollow.answer ? <PhoneAnswer text={card.pendingFollow.answer} /> : card.busy ? <PhoneWait /> : null}</div></div>}{quizInPlay ? card.saved === false && <p role="status">This answer could not be saved.</p> : card.saved && card.id && services?.askCardFollow && services.appendCardTurn && followField}</ReaderCard>
  const marginActionLabel = (kind: string) => ({ 'ask-compose': 'Ask', 'unit-note': 'Note', 'margin-note': 'Note', 'unit-quiz': 'Quiz me', 'unit-quiz-preparing': 'Quiz me', 'quiz-review': 'Quiz me', quiz: 'Quiz me', catchup: 'Catch me up', recap: 'Summary', factcheck: 'Evaluate' } as Record<string, string>)[kind] || kind.charAt(0).toUpperCase() + kind.slice(1)
  // A chapter's actions in the margin beside its heading, always shown (Anders, 3 Nov 2026): the heading itself stays
  // clear, and the leader runs only in the margin. Only headings on pages drawn now are found; the rest wait.
  const headingSelection = (heading: PdfHeadingActions): PdfOriginalSelection | null => {
    const layer = root.current?.querySelector<HTMLElement>(`.pdf-original__page[data-page="${heading.page}"][data-ready="true"] .pdf-original__text`)
    return layer ? findPdfHeading(layer, heading) : null
  }
  // The whole document's Summary: every page as one document when it fits the send bound (#761), else the first unit.
  const summarizeWhole = (source: PdfOriginalSelection) => { const first = units.find(unit => !unit.matter) ?? units[0]; if (!first) return; const whole = pdfDocumentUnit(title, pages); void (whole ? runUnit('recap', pdfCompleteUnitPages(whole), whole, source, { unit: first, pages: pdfCompleteUnitPages(first, true) }) : runUnit('recap', pdfCompleteUnitPages(first, true), first, source)) }
  // The new design has no such list (Anders, 28 Dec 2026): a section with something to prepare has its quiet
  // "Primer · Summary" line, as under a book's chapter heading. The whole document's Summary is in the t menu, the
  // reading angle in AI settings, and a note opens where the margin is clicked.
  const chapterEntries: SourceMarginEntry[] = phone ? [] : headingActions.filter(heading => !nr || heading.actions.length > 1).map((heading, index) => ({
    id: 'unit:' + heading.key, label: !nr && index === 0 ? 'Before you start' : heading.title, actions: true as const, variant: nr ? 'links' as const : index === 0 ? 'start' as const : 'start-later' as const, ...(nr ? { free: true } : {}), open: true, onToggle: () => {},
    source: () => { const found = headingSelection(heading); return found ? sourceAnchor(found, false, true) : null },
    // Ordered by the heading's own line, as every card is by its passage, and just ahead of a card on that line.
    order: heading.page * 1_000_000 + (headingSelection(heading)?.rects[0]?.[2] ?? 0) * 100_000 - 1,
    content: (() => {
      const press = (action: string) => heading.onAction(action, headingSelection(heading) ?? { page: heading.page, text: heading.title, rects: [] })
      if (nr) return <div className="nr-primer-line" role="group" aria-label={`${heading.title} actions`} data-testid="pdf-heading-actions" data-unit-key={heading.key}>
        <button type="button" className="nr-head-link" data-action="primer" onClick={() => press('primer')}>Primer</button><span className="nr-sep" aria-hidden="true"> · </span><button type="button" className="nr-head-link" data-action="recap" onClick={() => press('recap')}>Summary</button>
      </div>
      const acts = <div className="pdf-original__margin-actions" role="group" aria-label={`${heading.title} actions`} data-testid="pdf-heading-actions" data-unit-key={heading.key}>
        {heading.actions.map(action => <button key={action.id} type="button" data-action={action.id}
          onClick={() => heading.onAction(action.id, headingSelection(heading) ?? { page: heading.page, text: heading.title, rects: [] })}>{action.label}</button>)}
      </div>
      if (index !== 0) return acts
      // "Before you start" beside the document's first heading: the reading angle, the whole document, then this section.
      return <div className="lab-start-card" data-testid="pdf-start-card">
        <ReadingAngleLink value={angle} onOpen={() => openAiSettings(true)} testId="pdf-reading-angle" />
        <p className="lab-start-head">The whole document</p>
        <div className="pdf-original__margin-actions" role="group" aria-label="The whole document">
          <button type="button" data-action="summary-whole" data-testid="pdf-whole-summary" onClick={() => summarizeWhole(headingSelection(heading) ?? { page: heading.page, text: heading.title, rects: [] })}>Summary</button>
        </div>
        <p className="lab-start-head">{heading.title}</p>
        {acts}
      </div>
    })(),
  }))
  // A new note is one card from its first letter to its closing, whatever its saves call it.
  const begunKey = card ? `draft:${card.selection.page}:${card.freeY ?? JSON.stringify(card.selection.rects[0] ?? '')}` : ''
  const railEntries: SourceMarginEntry[] = [
    ...chapterEntries,
    ...(foldedDraft && !card ? [{ id: 'unsaved-draft', label: marginActionLabel(foldedDraft.card.kind), source: () => sourceAnchor(foldedDraft.card.freeY !== undefined ? { ...foldedDraft.card.selection, rects: [[foldedDraft.card.selection.page, .1, foldedDraft.card.freeY, .001, .001]] } : foldedDraft.card.selection, true, true), order: foldedDraft.card.selection.page * 1_000_000 + (foldedDraft.card.freeY ?? foldedDraft.card.selection.rects[0]?.[2] ?? 0) * 100_000, open: false, content: null, preview: ['note', 'unit-note', 'margin-note'].includes(foldedDraft.card.kind) ? foldedDraft.note : foldedDraft.card.kind === 'ask-compose' ? foldedDraft.question : foldedDraft.card.text, free: foldedDraft.card.freeY !== undefined, onToggle: () => { setNote(foldedDraft.note); setQuestion(foldedDraft.question); setFollowDraft(foldedDraft.follow); setCard(foldedDraft.card); setFoldedDraft(null) } }] : []),
    ...(services?.cards ?? []).filter(item => !hidden.has('card:' + item.id)).map(item => {
      const active = card?.id === item.id
      const point = item.data?.sourceAnchor as { page?: number; frac?: number } | undefined
      const free = item.data?.free as { y?: number } | undefined
      const source: PdfOriginalSelection = { page: point?.page ?? item.page, text: item.text, rects: item.rects as PdfOriginalSelection['rects'] ?? [] }
      if (!source.rects.length && (point || free)) source.rects = [[source.page, .1, free?.y ?? point?.frac ?? 0, .001, .001]]
      return { id: 'card:' + item.id, label: item.kind === 'figure' && item.data?.region === 'formula' ? 'Formula' : marginActionLabel(item.kind), source: () => sourceAnchor(source, true, true), order: source.page * 1_000_000 + (source.rects[0]?.[2] ?? 0) * 100_000,
        open: active, ...(active && card?.begun ? { heldKey: begunKey } : {}), content: active ? activeCardBody : null, ...foldedPreview(item.kind, item.turns, raw => pdfOriginalAnswerPreview(item.kind, raw)), ...(item.kind.includes('note') && !item.turns.some(turn => turn.role === 'assistant') ? { preview: item.turns[0]?.content ?? '', previewStyle: 'note' as const, previewNote: true } : {}), sourceText: item.text, free: !!free || item.kind === 'ask' && !!item.rects?.length && item.rects.every(rect => rect[3] === .001 && rect[4] === .001),
        onToggle: () => active ? minimiseCard() : openSavedCard(item), onDelete: () => { const entry = allSaved.find(saved => saved.kind === 'card' && saved.id === item.id); if (entry) deleteEntry(entry); if (active) setCard(null) } }
    }),
    ...(services?.marks ?? []).filter(mark => mark.note && !hidden.has('highlight:' + mark.id)).map(mark => {
      const source: PdfOriginalSelection = { page: mark.page, text: mark.text, rects: mark.rects.map(rect => [mark.page, ...rect] as [number, number, number, number, number]) }, active = card?.markId === mark.id
      return { id: 'mark:' + mark.id, label: 'Note', source: () => sourceAnchor(source, true, true), order: mark.page * 1_000_000 + (mark.rects[0]?.[1] ?? 0) * 100_000,
        open: active, ...(active && card?.begun ? { heldKey: begunKey } : {}), content: active ? activeCardBody : null, preview: mark.note, previewStyle: 'note' as const, previewNote: true, sourceText: mark.text, onToggle: () => active ? minimiseCard() : openSavedMark(mark),
        onDelete: () => { const entry = allSaved.find(saved => saved.kind === 'highlight' && saved.id === mark.id); if (entry) deleteEntry(entry); if (active) setCard(null) } }
    }),
    ...(card && card.kind !== 'talk' && !(card.id && services?.cards.some(item => item.id === card.id)) && !(card.markId && services?.marks.some(mark => mark.id === card.markId && mark.note)) ? [{ id: 'draft', heldKey: begunKey, label: marginActionLabel(card.kind), source: () => {
      const source = card.freeY !== undefined ? { ...card.selection, rects: [[card.selection.page, .1, card.freeY, .001, .001]] as PdfOriginalSelection['rects'] } : card.selection
      return sourceAnchor(source, true, true)
    }, order: card.selection.page * 1_000_000 + (card.freeY ?? card.selection.rects[0]?.[2] ?? 0) * 100_000, open: true, content: activeCardBody, free: card.freeY !== undefined,
      onToggle: minimiseCard }] : []),
  ]
  // Adapt existing records for the normal Contents tree without creating another store.
  const contentsSources = [
    ...(services?.cards ?? []).filter(item => !hidden.has('card:' + item.id)).map(item => {
      const point = item.data?.sourceAnchor as { page?: number; frac?: number } | undefined
      const sourcePage = point?.page ?? item.page
      return { id: 'card:' + item.id, page: sourcePage, at: item.at, turns: item.turns,
        open: () => { jump(sourcePage, point?.frac ?? item.rects?.find(rect => rect[0] === sourcePage)?.[2] ?? 0); openSavedCard(item) } }
    }),
    ...(services?.talkConversations ?? []).filter(item => item.page !== null).map(item => ({
      id: 'talk:' + item.id, page: item.page!, at: item.at, turns: item.turns,
      open: () => { jump(item.page!); setCard({ kind: 'talk-review', selection: { page: item.page!, text: '', rects: [] }, text: '', turns: item.turns, saved: true }) },
    })),
  ].filter(item => Number.isSafeInteger(item.page) && item.page > 0 && item.page <= pages)
  const contentsConversations: ChatConversation[] = contentsSources.flatMap(item => {
    const chapterIndex = units.findIndex(entry => item.page >= entry.from && item.page <= entry.to)
    if (chapterIndex < 0) return []
    return [{ id: item.id, bookId, chapterNumber: chapterIndex + 1, paragraphIndex: 0,
      startTimestamp: item.at, endTimestamp: item.at, preview: item.turns.find(turn => turn.role === 'user')?.content ?? '',
      messages: item.turns.map((turn, index) => ({ id: `${item.id}:${index}`, role: turn.role, content: turn.content, timestamp: item.at, bookId, chapterNumber: chapterIndex + 1 })),
    }]
  })
  const selectMenu = (id: LabSuperMenuId) => {
        setFromMenu(true)
        if (id === 'text') setPane('reading')
        else if (id === 'editions') setPane('book')
        else if (id === 'audio') setPane('audio')
        else if (id === 'ai') { setPane(null); openAiSettings() }
        else if (id === 'notebook') setPane('notebook')
        else if (id === 'catchup') void runUnit('catchup', catchupPages)
        else if (id === 'snip') { if (card) minimiseCard(); setSelection(null); setPane(null); setSnipping(true) }
        // Summarize is the whole file (tester, 9 Nov 2026: a paper's first unit is often page 1 alone); the unit the
        // reader is in when the file is over the send bound. A heading's Recap stays that unit's.
        else if (id === 'summarize' && unit) { const whole = pdfDocumentUnit(title, pages); void (whole ? runUnit('recap', pdfCompleteUnitPages(whole), whole, undefined, { unit, pages: pdfCompleteUnitPages(unit, true) }) : runUnit('recap', pdfCompleteUnitPages(unit, true))) }
        else if (id === 'talk') { if (card) minimiseCard(); setCard({kind:'talk', selection:pageSelection(), text:''}); setPane(null) }
        else if (id === 'print') { setPane(null); setPrinting(true) }
        else if (id === 'library') leaveForShelf()
        else if (id === 'account') pageLocation().assign('/library?card=you&sharedReader=1' + newReaderCarried(!!newReader))
        else if (id === 'chat') {
        const source: PdfOriginalSelection = { page: place.page, text: currentText, rects: [[place.page, .1, Math.min(.999, place.frac), .001, .001]] }
        const retained = card?.kind === 'ask-compose' && card.selection.page === place.page ? { card, question } : foldedDraft?.card.kind === 'ask-compose' && foldedDraft.card.selection.page === place.page ? foldedDraft : null
        flushSync(() => { if (card && card !== retained?.card) minimiseCard(); setPane(null); setSelection(null); setQuestion(retained?.question ?? ''); setCard(retained?.card ?? { kind: 'ask-compose', selection: source, text: '', freeY: place.frac }); if (retained) setFoldedDraft(null) })
        root.current?.querySelector<HTMLTextAreaElement>('.source-margin-item[data-open="true"] .lab-pcard-follow-input')?.focus({ preventScroll: true })

        }
  }
  const pdfChapters = units.map((entry, index) => ({ number: index + 1, title: entry.title || `Pages ${entry.from}–${entry.to}` }))
  const pageJump = <form className="pdf-original-reader__page-jump" onSubmit={event => { event.preventDefault(); const target = Number(pageInput); if (Number.isInteger(target) && target >= 1 && target <= pages) { jump(target); setPageInput('') } }}><label htmlFor="pdf-page-number">Go to page</label><input id="pdf-page-number" type="number" min="1" max={pages || undefined} value={pageInput} onChange={event => setPageInput(event.target.value)} /><button type="submit" disabled={!pageInput}>Go</button></form>
  const pdfHighlights = (services?.marks ?? []).filter(mark => !hidden.has('highlight:' + mark.id)).map(mark => ({ id: mark.id, bookId, editionKey: 'pdf-original', chapterNumber: Math.max(0, units.findIndex(entry => mark.page >= entry.from && mark.page <= entry.to)) + 1, paragraphIndex: mark.page - 1, endParagraphIndex: mark.page - 1, fromWord: 0, toWord: mark.text.split(/\s+/).length, text: mark.text, color: mark.color as HighlightColor, note: mark.note, updatedAt: mark.at }))
  const selectChapter = (number: number) => {
    const entry = units[number - 1]
    if (entry) jump(entry.start, pdfUnitFrac(entry))
  }
  const notebookPrint = printsFromMenu() || !pages ? undefined : () => { setPane(null); setPrinting(true) }
  const settings = pane === 'reading' || pane === 'book' || pane === 'audio' || pane === 'notebook'
  const settingsTitle = pane === 'reading' ? 'Appearance' : pane === 'book' ? 'Book settings' : pane === 'audio' ? 'Audio settings' : 'Notebook'
  const panelName = pane === 'reading' ? 'aa' : pane === 'book' ? 'book-settings' : pane === 'audio' ? 'audio-settings' : 'notebook'
  const panelWidth = pane === 'reading' ? 320 : pane === 'notebook' ? 440 : 336
  const zoomLimit = PDF_ZOOM_LIMIT
  const audioControls = pane === 'audio' && services?.audio && <div className="pdf-original-reader__settings"><label htmlFor="pdf-audio-speed">Narration speed</label><select id="pdf-audio-speed" value={services.audio.speed} onChange={event => { services.audio?.setSpeed(Number(event.target.value)); setRevision(n => n + 1) }}>{[.75, 1, 1.25, 1.5, 2].map(value => <option key={value} value={value}>{value}×</option>)}</select>{services.audio.playing && <button onClick={() => { services.audio?.pause(); setRevision(n => n + 1) }}>Pause</button>}{!services.audio.playing && services.audio.paused && <button onClick={() => { playAudio(); setPane(null) }}>Continue</button>}{!nr && services.audio.open && services.audio.skip && <div className="pdf-original-reader__skips"><button onClick={() => services.audio?.skip?.(-15)}>Back 15 seconds</button><button onClick={() => services.audio?.skip?.(15)}>Forward 15 seconds</button></div>}{!services.audio.available && <p>Audio is unavailable for this page.</p>}</div>
  const notebookControls = pane === 'notebook' && <div className="pdf-original-reader__notebook">{!!services?.recoverableTalkCount && services.adoptRecoverableTalk && <div className="pdf-original-reader__recovery" role="status"><p>{services.recoverableTalkCount} older {services.recoverableTalkCount === 1 ? 'Talk conversation has' : 'Talk conversations have'} no account label. If {services.recoverableTalkCount === 1 ? 'it is' : 'they are'} yours, attach {services.recoverableTalkCount === 1 ? 'it' : 'them'} to this account and review {services.recoverableTalkCount === 1 ? 'it' : 'them'} here.</p><button onClick={() => { setStatus(services.adoptRecoverableTalk?.() ? 'Older Talk conversations attached to this account.' : 'Could not attach older Talk conversations.'); setRevision(n => n + 1) }}>Attach older Talk conversations</button></div>}<div className="pdf-original-reader__notebook-tools"><button onClick={() => { void navigator.clipboard?.writeText(exportMarkdown()).then(() => setStatus('Notebook copied.')).catch(() => setStatus('Copy failed.')) }}>Copy all</button><button onClick={() => { const url = URL.createObjectURL(new Blob([exportMarkdown()], { type: 'text/markdown;charset=utf-8' })); const a = document.createElement('a'); a.href = url; a.download = filename(title); document.body.append(a); a.click(); a.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 0) }}>Download</button>{notebookPrint && <button onClick={notebookPrint}>Print</button>}<button onClick={() => { const csv = readwiseFile(); if (csv) downloadReadwiseCsv(title, csv); setStatus(t(csv ? 'contents.readwiseDownloaded' : 'contents.readwiseEmpty')) }}>Readwise CSV</button></div><div className="pdf-original-reader__filters">{PDF_NOTEBOOK_FILTERS.map(([value, label]) => <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}</div>{!saved.length && <p>{filter === 'highlights' ? 'No highlights saved for this book.' : filter === 'notes' ? 'No notes saved for this book.' : 'No saved entries on these pages.'}</p>}{saved.map(item => <article key={item.kind + item.id} className="pdf-original-reader__saved"><div className="pdf-original-reader__saved-head"><button onClick={() => { if (item.page !== null) { const point = item.kind === 'card' ? services?.cards.find(card => card.id === item.id)?.data?.sourceAnchor as { page?: number; frac?: number } | undefined : undefined; const rect = item.rects.find(rect => item.kind === 'highlight' ? rect.length === 4 : rect.length === 5 && rect[0] === item.page); jump(point?.page ?? item.page, point?.frac ?? rect?.[item.kind === 'highlight' ? 1 : 2] ?? 0) }; if (item.kind === 'card') { const found = services?.cards.find(card => card.id === item.id); if (found) openSavedCard(found) } else if (item.kind === 'highlight') { const found = services?.marks.find(mark => mark.id === item.id); if (found) openSavedMark(found) } else setCard({ kind: 'talk-review', selection: { page: item.page ?? place.page, text: '', rects: [] }, text: '', turns: item.turns, saved: true, sourceUnverified: item.page === null }) }}>{item.page === null ? item.label : `Original PDF page ${item.page} · ${item.label}`}</button>{item.kind !== 'talk' && <button onClick={() => deleteEntry(item)} aria-label={'Delete ' + item.label + ' on page ' + item.page}>Delete</button>}</div>{item.text && <blockquote>{item.text}</blockquote>}{item.sourceRange && <p>Source · Original PDF pages {item.sourceRange.from}–{item.sourceRange.to}</p>}{item.note && <p>{item.note}</p>}{item.turns.map((turn, index) => <div key={index} className={`pdf-original-reader__saved-turn${turn.role === 'user' ? ' lab-pcard-you' : ''}`}>{turn.role === 'assistant' && (index === 0 || index === 1 && item.turns[0]?.role === 'user') ? <PdfOriginalAnswer kind={item.label} raw={turn.content} /> : turn.content}</div>)}</article>)}</div>
  return <div ref={root} className={`lab pdf-original-reader ${phone ? 'is-phone' : 'is-desktop'}${marginLayout ? ' is-sideways' : ''} ${theme === 'dark' ? 'is-night' : ''} ${theme === 'book' ? 'is-book-theme' : ''}${theme === 'white' ? ' is-white-theme' : ''}`} style={marginLayout ? { '--pdf-sideways-margin': marginWidth + 'px' } as CSSProperties : undefined} data-testid="lab-root" data-shared-reader="true" data-reader-ready={!nr || nrUpright || (pages > 0 && rules) ? 'true' : 'false'} data-pdf-original="true" data-reading-scroll={readingScrollActive ? 'true' : undefined} data-chrome-version="v2" data-theme={theme}{...(nr ? { 'data-new-reader': '1', 'data-nr-layout': nrLayout, 'data-book-id': bookId, 'data-nr-pdf-pages': nrUpright ? 'upright' : 'pages' } : {})}>
    {nr ? <nr.NrHeader layout={nrLayout} title={phone ? nr.ownPhoneTitle(title) : title} chapter={textBusy ? headerStage : chapterTitle} edition={null}
      controlsLit panelOpen={!!pane} phoneLit onBack={leaveForShelf}
      onTitle={() => setPane(pane === 'switcher' ? null : 'switcher')} titleExpanded={pane === 'switcher'}
      onChapter={() => setPane(pane === 'contents' ? null : 'contents')} open={{ chapter: pane === 'contents', aa: pane === 'reading' }}
      play={services?.audio?.unavailable ? null : ribbonUp && listening ? { label: t('nr.ribbon.stop'), icon: 'stop', onPress: () => { pauseAudio(); services?.audio?.stop?.() } } : listening
        ? { label: 'Pause', icon: 'pause', onPress: pauseAudio }
        : { label: 'Listen', icon: 'play', disabled: !!services && !services.listen, onPress: playAudio }}
      onAa={phone ? null : () => { setFromMenu(false); setPane(pane === 'reading' ? null : 'reading') }}
      t={{ open: pane === 'menu', spin: textBusy, onToggle: () => setPane(pane === 'menu' ? null : 'menu') }} />
    : <header className="lab-header"><a className="lab-v2-library-back" href={OWN_SHELF_HREF} aria-label="Back to library" title="Your books" onClick={event => { if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; event.preventDefault(); leaveForShelf() }}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M19 12H5.6M11 6.2 5.2 12l5.8 5.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg></a><div className="lab-header-brand"><h1 className="lab-header-work"><button type="button" className="lab-header-book" data-testid="lab-header-book" aria-label={`Switch books, currently ${title}`} aria-expanded={pane === 'switcher'} aria-haspopup="dialog" onClick={() => setPane(pane === 'switcher' ? null : 'switcher')}><span>{title}</span></button></h1><span className="lab-title-sep" aria-hidden="true"> · </span><button type="button" className="lab-header-chapter" aria-label="Contents" onClick={() => setPane(pane === 'contents' ? null : 'contents')}>{chapterTitle}</button></div>
      <div className="lab-header-controls pdf-original-reader__head-actions"><button className="lab-v2-aa" aria-label="Appearance" onClick={() => setPane(pane === 'reading' ? null : 'reading')}>Aa</button>{!phone && <button className="lab-header-notebook" data-testid="lab-header-notebook" aria-label="Notebook" title="Notebook" onClick={() => setPane(pane === 'notebook' ? null : 'notebook')}><ReaderNotebookIcon /></button>}{!services?.audio?.unavailable && (listening
        ? <button className="lab-v2-play" aria-label="Pause" title="Pause" onClick={pauseAudio}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M8.4 6.5v11M15.6 6.5v11" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg></button>
        : <button className="lab-v2-play" aria-label="Listen" disabled={!!services && !services.listen} onClick={playAudio}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M8.6 6.4v11.2L17.8 12 8.6 6.4Z" fill="currentColor" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" /></svg></button>)}<LabSuperButton open={pane === 'menu'} onToggle={() => setPane(pane === 'menu' ? null : 'menu')} reducedMotion /></div></header>}
    {nr && textBusy && <span role="status" className="lab-visually-hidden" data-testid="nr-pdf-stage" data-stage={textProgress?.stage ?? 'loading'} data-state="now">{conversionStage}</span>}
    {nr && pane && !panels && newReaderPanelsSettled() && <ReaderLoadRecovery onContinue={() => setPane(null)}
      beforeReload={() => { if (onBeforeLeave) onBeforeLeave(place); else onVisiblePlace(place) }} />}
    {printing && <Suspense fallback={null}><PdfPrintDialog title={title} pages={pages} bytes={async () => typeof bytes === 'function' ? await bytes() : bytes ?? null} onClose={() => setPrinting(false)}
      chapter={unit && !unit.pages && units.length > 1 ? { from: unit.from, to: unit.to, title: chapterTitle } : null}
      marks={(services?.marks ?? []).filter(mark => !hidden.has('highlight:' + mark.id))}
      cards={allSaved.filter(item => item.kind === 'card').map(item => ({ page: item.page, rects: item.rects, own: item.label === 'Note', at: item.at, label: marginActionLabel(item.label),
        // The request an answer was made with ("Explain this passage.") is not the reader's; a question they typed is.
        body: item.label === 'Note' ? item.note : cardShownMessages(item.label, item.turns).map(turn => turn.role === 'user' ? `*${turn.content.trim().replace(/\s*\n\s*/g, ' ').replace(/\*/g, '')}*` : turn.content).join('\n') }))} /></Suspense>}
    {pane === 'switcher' && (!nr || panels) && <PdfBookSwitcher panels={panels} phone={phone} owner={owner} bookId={bookId} title={title} chapterLabel={chapterTitle} onClose={() => setPane(null)} beforeLeave={() => { if (onBeforeLeave) onBeforeLeave(place); else onVisiblePlace(place) }} />}
    {!nr && pane === 'contents' && <LabContentsV2 open bookId={bookId} title={title} editionKey="pdf-original" editionLabel="Original PDF" chapters={pdfChapters} chaptersReady={pages > 0} currentChapter={unitIndex + 1} currentPage={place.page - (unit?.from ?? 1) + 1} totalPages={unit ? unit.to - unit.from + 1 : pages} statuses={new Map()} conversations={contentsConversations} historyStatus="ready" highlights={pdfHighlights} unassignedHighlights={[]} onOpenHighlight={highlight => { const mark = services?.marks.find(mark => mark.id === highlight.id); if (mark) jump(mark.page, mark.rects[0]?.[1] ?? 0) }} onClose={() => setPane(null)} onSwitchBook={() => setPane('switcher')} onSelectChapter={number => { const entry = units[number - 1]; if (entry) jump(entry.start, pdfUnitFrac(entry)) }} onWarmChapter={() => {}} onOpenPassage={source => { const entry = units[source.chapterNumber - 1]; if (entry) jump(entry.start, pdfUnitFrac(entry)) }} onContinueConversation={conversation => contentsSources.find(item => item.id === conversation.id)?.open()} navigationFooter={pageJump} />}
    {panels && pane === 'contents' && <panels.NrContents phone={phone} open bookId={bookId} title={title} editionKey="pdf-original"
      chapters={pdfChapters} chaptersReady={pages > 0 && !!units.length} currentChapter={unitIndex + 1}
      currentPercent={unit ? (place.page - unit.from + place.frac) / (unit.to - unit.from + 1) * 100 : 0}
      finished={new Set()} chapterPages={new Map(units.map((entry, i) => [i + 1, entry.start]))}
      conversations={contentsConversations} historyStatus="ready" highlights={pdfHighlights}
      onOpenHighlight={highlight => { const mark = services?.marks.find(item => item.id === highlight.id); if (mark) jump(mark.page, mark.rects[0]?.[1] ?? 0) }}
      readwise={readwiseFile}
      onPrint={notebookPrint}
      onRemoveHighlight={highlight => { const restore = services?.removeMark(highlight.id); if (!restore) return null; setRevision(n => n + 1); return () => { restore(); setRevision(n => n + 1) } }}
      onClose={() => setPane(null)} onSelectChapter={selectChapter} onWarmChapter={() => {}}
      onOpenPassage={source => { const entry = units[source.chapterNumber - 1]; if (entry) jump(entry.from + source.paragraphIndex) }}
      onContinueConversation={conversation => contentsSources.find(item => item.id === conversation.id)?.open()}
      pdfOriginal={{ pageJump, searchText: async cancelled => {
        // Read each source page at most once and only after Search opens.
        const text = new Map<number, string>()
        const chapters = []
        for (const [i, entry] of units.entries()) {
          const paragraphs = []
          for (let page = entry.from; page <= entry.to; page++) {
            if (cancelled()) return { chapters: [] }
            if (!text.has(page)) text.set(page, pageText[page] ?? await services?.getPageText?.(page) ?? '')
            paragraphs.push(text.get(page)!)
          }
          chapters.push({ ...pdfChapters[i], paragraphs })
        }
        return { chapters }
      } }} />}
    {panels ? pane === 'menu' && <panels.NrTMenu phone={phone} privateBook ownPdf followRequests={0}
      pdfActions={{ text: !!currentText, talk: !!services?.TalkCard, audio: !!services?.audio, figure: !!services?.captureRegion && !nrUpright,
        catchup: !!(catchupPages.length && currentText && services?.askUnit && services.getPageText && services.saveUnitCard) }}
      onSelect={selectMenu} onClose={() => setPane(null)} /> :
    !nr && <LabSuperMenu open={pane === 'menu'} phone={phone} privateBook ownPdf sharedReader onClose={() => setPane(null)}
      rows={labSuperMenuRows({phone, privateBook:true, ownPdf:true, sharedReader:true, summarize:true, print:printsFromMenu()}).flatMap(row => {
        if (row.id === 'conversation') return currentText ? [{...row, modes: services?.TalkCard ? row.modes : ['chat' as const]}] : []
        if (row.id === 'catchup' && services?.captureRegion) return [...(catchupPages.length && currentText && services.askUnit && services.getPageText && services.saveUnitCard ? [row] : []), { id: 'snip' as const, label: 'Explain a figure' }]
        if (row.id === 'summarize' && !currentText || row.id === 'catchup' && !(catchupPages.length && currentText && services?.askUnit && services.getPageText && services.saveUnitCard) || row.id === 'audio' && !services?.audio) return []
        return [row]
      })}
      onSelect={selectMenu} />}
    {!nr && settings && <div className="lab-v2-sheet-layer"><button type="button" className="lab-super-scrim" aria-label="Dismiss panel" onClick={() => setPane(null)} /><section ref={panelRef} className="lab-v2-sheet pdf-original-reader__panel" role="dialog" aria-label={pane === 'reading' ? 'Appearance' : pane === 'book' ? 'Book settings' : pane === 'audio' ? 'Audio settings' : 'Notebook'}>
      {(pane === 'notebook') && <nav className="pdf-original-reader__contents-tabs" aria-label="Book navigation"><button  onClick={() => setPane('contents')}>Contents</button><button aria-current={pane === 'notebook' ? 'page' : undefined} onClick={() => setPane('notebook')}>Notebook</button></nav>}
      <div className="lab-v2-head is-titled pdf-original-reader__panel-head" data-reader-window-handle><h2 className="lab-v2-title">{pane === 'reading' ? 'Appearance' : pane === 'book' ? 'Book settings' : pane === 'audio' ? 'Audio settings' : 'Notebook'}</h2><button className="lab-v2-dismiss" onClick={() => setPane(null)} aria-label="Close panel">×</button></div><div className="lab-v2-sheet-body">
      {pane === 'reading' && <div className="pdf-original-reader__settings">
        <div className="lab-v2-themes" role="group" aria-label="Theme">{LAB_V2_THEMES.map(({ theme: value, label }) => <button key={value} type="button" data-testid={`lab-v2-theme-${value}`} className={`lab-v2-theme is-${value}${prefs.theme === value ? ' is-active' : ''}`} aria-pressed={prefs.theme === value} onClick={() => chooseTheme(value)}><span className="lab-v2-theme-face">Aa</span><span className="lab-v2-theme-label">{label}</span></button>)}</div>
        <label htmlFor="pdf-page-size">Page size</label><div className="pdf-original-reader__page-size"><input className="lab-v2-slider" id="pdf-page-size" aria-label="Page size" type="range" min="0.5" max={zoomLimit} step="0.05" value={Math.min(pageZoom, zoomLimit)} onChange={event => chooseZoom(Number(event.target.value))} /><button onClick={() => chooseZoom(1)}>Fit</button></div>
        {onOpenText && <button className="pdf-original-reader__edition" disabled={textBusy} onClick={openText}>{openTextLabel}</button>}{conversionStatus}{textError && <p role="status">{textError}</p>}
      </div>}
      {pane === 'book' && <div className="pdf-original-reader__settings"><p>Reading edition</p><p aria-current="true">Original PDF</p>{onOpenText && <button disabled={textBusy} onClick={openText}>{openTextLabel}</button>}{conversionStatus}{textError && <p role="status">{textError}</p>}</div>}
      {audioControls}
      {notebookControls}
    </div></section></div>}
    {panels && settings && <panels.NrPanelFrame panel={panelName} label={settingsTitle} onClose={() => setPane(null)}
      className={`nr-s is-${panelName} nr-pdf-controls${phone ? ' is-phone' : ''}`}
      place={phone ? { kind: 'sheet' } : { kind: 'desktop', width: panelWidth, x: window.innerWidth - panelWidth }}
      scrim={pane === 'reading' ? null : phone ? 'sheet' : 'panel'}>
      <panels.NrPanelHead title={settingsTitle} backLabel={t('nr.panel.back')} closeLabel={t('sheet.close')}
        onBack={fromMenu ? () => setPane('menu') : undefined} onClose={() => setPane(null)} />
      <div className="nr-s-body">
        {pane === 'reading' && <>
          <p className="nr-s-label">{t('nr.sheet.theme')}</p>
          <div className="nr-s-themes" role="radiogroup" aria-label={t('nr.sheet.theme')}>
            {panels.NR_THEMES.map(({ theme: value, name }) => {
              const active = panels.nrThemeOf(prefs.theme, systemDark) === value
              return <button type="button" key={value} role="radio" className={`nr-s-theme is-${value}${active ? ' is-on' : ''}`}
                data-testid="nr-option" data-option={value} aria-checked={active} onClick={() => chooseTheme(value)}>
                <i><span data-testid="nr-option-face">Aa</span></i><span data-testid="nr-option-name">{t(name)}</span>
              </button>
            })}
          </div>
          <label htmlFor="pdf-page-size" className="nr-s-label">Page size</label>
          <div className="nr-s-slider" data-testid="nr-slider" data-setting="pdf-page-size">
            <input id="pdf-page-size" type="range" className="nr-s-range" min="0.5" max={zoomLimit} step="0.05"
              value={Math.min(pageZoom, zoomLimit)} onChange={event => chooseZoom(Number(event.target.value))}
              style={{ '--nr-f': (Math.min(pageZoom, zoomLimit) - .5) / Math.max(.01, zoomLimit - .5) } as CSSProperties} />
            <span className="nr-s-value">{Math.round(pageZoom * 100)}%</span>
            <button type="button" className="nr-pdf-fit" onClick={() => chooseZoom(1)}>Fit</button>
          </div>
        </>}
        {(pane === 'reading' || pane === 'book') && <>
          <p className="nr-s-label">Reading edition</p>
          <div className="nr-s-row" aria-current="true">Original PDF<span className="nr-s-tick">✓</span></div>
          {onOpenText && !textBusy && textAvailable && !textError
            ? <button className="nr-s-row" type="button" onClick={openText}>{openTextLabel}</button> : convert}
        </>}
        {audioControls}
        {notebookControls}
      </div>
    </panels.NrPanelFrame>}
    {conversionBar ? <div className="pdf-original-reader__text-offer" role="status" data-testid="pdf-text-offer" data-state={textBusy ? 'converting' : 'failed'}>
      {textBusy ? <><span>Preparing the Tinct book.</span><span className="pdf-original-reader__text-offer-stage">{conversionStage}</span>{conversionProgress}</> : <>
        <span>{textError}</span>
        {textRetry && <button type="button" className="is-primary" onClick={openText}>Try again</button>}
        <button type="button" onClick={() => setConversionFollowed(false)}>Keep pages</button>
      </>}
    </div> : textOffer && onOpenText && !offerDismissed && !phone && !textBusy && <div className="pdf-original-reader__text-offer" role="status" data-testid="pdf-text-offer">
      <span>You last read this as a Tinct book.</span>
      <button type="button" className="is-primary" onClick={() => { dismissOffer(); openText() }}>Read as Tinct book</button>
      <button type="button" onClick={dismissOffer}>Keep pages</button>
    </div>}
    {nrUpright && nr ? <nr.NrPdfRotate convert={!textAvailable && convert} resting={!textBusy && !textError} /> : <main className="lab-body" {...(nr ? { 'data-testid': 'nr-pdf-pages' } : {})}><div className="lab-page-wrap"><PdfContinuousSurface headingActionsInMargin={!phone} sections={units.flatMap(entry => entry.frac === undefined ? [] : [{ key: entry.key, title: entry.title, page: entry.start, frac: entry.frac }])} bytes={bytes} initialPlace={place} requestedPlace={requestedPlace} onScrollHost={setScrollHost} onRegionCapture={services?.setPdfRegionCapture} onFigureAction={(action, source) => { if (action === 'highlight') { services?.saveHighlight(source, 'gold'); setRevision(n => n + 1) } else if (services?.cards.some(item => item.kind === 'figure' && item.page === source.page && JSON.stringify(item.rects) === JSON.stringify(source.rects.map(rect => rect.map(n => Math.round(n * 10000) / 10000))))) { const existing = services.cards.find(item => item.kind === 'figure' && item.page === source.page && JSON.stringify(item.rects) === JSON.stringify(source.rects.map(rect => rect.map(n => Math.round(n * 10000) / 10000))))!; openSavedCard(existing) } else if (action === 'ask') { setSelection(null); setQuestion(''); setCard({ kind: 'ask-compose', selection: source, text: '' }) } else void run('explain', source) }} headingActions={headingActions} activeCardId={card?.id} onWord={services ? word => void run('define', word) : undefined} onSourceActivate={source => { if (source.kind === 'card') { const item = services?.cards.find(item => item.id === source.id); if (item) openSavedCard(item) } else { const item = services?.marks.find(item => item.id === source.id); if (item) openSavedMark(item) } }} highlights={withCardSource(services?.marks, card ?? (askingSelection && selection ? { selection } : null))} cards={services?.cards} follow={services?.follow} phone={phone} initialZoom={surfaceZoom} requestedZoom={surfaceZoom} onZoom={value => { if (!marginLayout) chooseZoom(sideways ? value * PDF_CARDS_ZOOM : value) }} onZoomRequest={marginLayout ? chooseZoom : undefined} zoomBase={marginLayout ? pageZoom : undefined} onVisiblePlace={next => { if (visiblePage.current !== next.page) { setTurnPage(next.page); if (phone) cancelPending(); setEndPage(null); setSelection(null); setBarState('menu'); setCard(current => current?.kind === 'talk' ? null : phone && !current?.saved ? null : current) }; visiblePage.current = next.page; setPlace(next); onVisiblePlace(next) }} onDocument={count => { pageCount.current = count; setPages(count); onDocument?.(count) }} onOutline={setOutline} onPageEnd={(page, atEnd) => setEndPage(current => atEnd ? page : current === page ? null : current)} onPageText={(page, text) => { setPageText(current => current[page] === text ? current : { ...current, [page]: text }); services?.setPdfPageText?.(page, text, pageCount.current) }} onSelection={next => { const selected = window.getSelection(); const range = selected?.rangeCount ? selected.getRangeAt(0) : null; const rect = range && typeof range.getBoundingClientRect === 'function' ? range.getBoundingClientRect() : null; if (rect?.width) setSelectionPoint({ x: rect.left, y: rect.top }); setSelection(next); setBarState('menu'); onSelection?.(next); setStatus('') }} /></div></main>}
    {phone && unit && atUnitEnd && !selection && !card && !voicePills && <aside className="pdf-original-reader__unit-actions" aria-label={`After ${unit.title || 'these pages'}`}>
      <strong>After {unit.title || `pages ${unit.from}–${unit.to}`}</strong>
      {currentText && completeUnitPages.length > 0 && services?.getPageText && services.askUnit && services.saveUnitCard && <button onClick={() => void runUnit('recap', completeUnitPages)}>Summary</button>}
      {!nr && currentText && completeUnitPages.length > 0 && services?.getPageText && services.askUnitQuiz && services.askUnitQuizCheck && services.saveUnitQuizCardWithId && <button onClick={() => void runUnitQuiz()}>Quiz me</button>}
      {services?.saveUnitNote && <button onClick={() => openUnitNote()}>Note</button>}
    </aside>}
    {phone && !nrUpright && <nav className={`lab-page-turn pdf-original-reader__footer${phone ? ' is-phone-rail' : ''}`} aria-label="Page">
      <button className="lab-page-turn-btn" aria-label="Previous PDF page" disabled={place.page <= 1} onClick={() => jump(place.page - 1)}>‹</button>
      <button className="lab-chapter-progress is-interactive" onClick={() => setPane('contents')} aria-label={`Page ${place.page}${pages ? ` of ${pages}` : ''}. Contents`}><span className="lab-chapter-progress-info">Page {place.page}{pages ? ` of ${pages}` : ''}</span></button>
      <button className="lab-page-turn-btn" aria-label="Next PDF page" disabled={!pages || place.page >= pages} onClick={() => jump(place.page + 1)}>›</button>
    </nav>}
    {nr && ribbonUp && services?.audio && (() => {
      const audio = services.audio, time = audio.time ?? 0, duration = audio.duration ?? 0, step = nrLayout === 'phone' ? 15 : 30
      return <nr.NrRibbon layout={nrLayout} playing={audio.playing} loading={!!audio.pending && !audio.playing}
        narration={t('nr.ribbon.aiNarration')} chapter={audio.page ? `Page ${audio.page}` : ''}
        time={nr.chapterTimeText(time, duration)} share={nr.chapterShare(time, duration)}
        slider={{ min: 0, max: Math.max(1, Math.round(duration)), now: Math.round(time), text: nr.chapterTimeText(time, duration) ?? '',
          onSeek: fraction => audio.seekTo?.(Math.max(0, Math.min(1, fraction)) * duration),
          onKey: key => audio.skip?.(key === 'ArrowLeft' ? -step : step) }}
        speed={audio.speed} trayOpen={speedTray} onSpeed={() => setSpeedTray(open => !open)} onCloseTray={() => setSpeedTray(false)}
        onChooseSpeed={speed => { audio.setSpeed(speed); setRevision(n => n + 1) }}
        onPlay={() => { if (audio.playing) pauseAudio(); else playAudio() }} onCancel={pauseAudio}
        onBack={() => audio.skip?.(-step)} onForward={() => audio.skip?.(step)}
        onSettings={() => { setSpeedTray(false); setFromMenu(false); setPane('audio') }}
        sheetBox={ribbonBox} />
    })()}
    {voicePills && <div className="pdf-original-reader__listen-pills"><div className="lab-listen-pills" data-testid="lab-listen-pills">
      <button type="button" className="lab-listen-pill" data-testid="lab-back-to-voice" onClick={backToVoice}><span aria-hidden="true">↑</span> Back to the voice</button>
      <button type="button" className="lab-listen-pill is-primary" data-testid="lab-listen-from-here" onClick={listenFromHere}><span aria-hidden="true">▶</span> Listen from here</button>
    </div></div>}
    {selection && !card && marking && <marking.NrSelectionBar variant={handheld ? 'phone' : 'desk'} saved={barState === 'existing' && highlightedSelection === selection}
      color={highlightColor} marked={highlightedSelection === selection} noted={false} text={selection.text} fallback={selectionPoint} lines={selectionLines} typeToAsk
      onAsk={seed => { setQuestion(seed ?? ''); setCard({ kind: 'ask-compose', selection, text: '' }) }}
      onExplain={() => void run('explain', selection)} onSimplify={() => void run('simplify', selection)}
      onEvaluate={() => more('factcheck')} onCounterpoint={() => more('counterpoint')} onQuiz={() => more('quiz')} onCopy={() => more('copy')} onDefine={() => more('define')} onListen={listenSelection}
      onHighlight={() => highlight(highlightColor, true)} onSwatch={color => highlight(color, highlightedSelection !== selection)}
      onNote={() => { setNote(''); setCard({ kind: 'note', selection, text: '' }) }} onRemove={removeHighlight} onDismiss={() => setSelection(null)} />}
    {selection && !handheld && !card && !marking && olderBar && <SelectionDeskBar sharedReader onListen={listenSelection} onAskOpenChange={setAskingSelection} getAnchor={() => sourceAnchor(selection)} state={barState} color={highlightColor} marked={highlightedSelection === selection} noted={false} moreRows={[[ 'define', 'factcheck', 'counterpoint', ...(services?.askQuizCheck ? ['quiz' as const] : []) ], ['copy']]} fallback={selectionPoint} onAsk={() => { setQuestion(''); setCard({ kind: 'ask-compose', selection, text: '' }) }} onAskQuestion={question => void run('ask', selection, question)} onExplain={() => void run('explain', selection)} onSimplify={() => void run('simplify', selection)} onMore={more} onHighlight={() => { if (highlightedSelection === selection) setBarState('colors'); else highlight(highlightColor, true) }} onSwatch={highlight} onNote={() => { setNote(''); setCard({ kind: 'note', selection, text: '' }) }} onRemove={removeHighlight} />}
    {snipping && !pane && <PdfSnipLayer host={scrollHost} onCancel={() => setSnipping(false)} onPick={pick => {
      setSnipping(false)
      if (services?.captureRegion) void run('explain', snipSource(pick.page, pick.region, pick.caption, services.captureRegion))
    }} />}
    {!nr && !selection && !card && !pane && !snipping && !conversionBar && !voicePills && <PdfRotateHint bookId={bookId} handheld={device.handheld} landscape={device.landscape} ready={pages > 0} />}
    {selection && handheld && !card && !marking && olderBar && <LabPhoneBar withDefine onListen={listenSelection} existingColor={highlightedSelection === selection ? highlightColor : undefined} text={selection.text} fallbackX={selectionPoint.x} fallbackY={selectionPoint.y}
      onAsk={() => { setQuestion(''); setCard({ kind: 'ask-compose', selection, text: '' }) }}
      onExplain={() => void run('explain', selection)} onSimplify={() => void run('simplify', selection)}
      onMore={more} onHighlight={color => highlight(color, highlightedSelection !== selection)}
      onNote={() => { setNote(''); setCard({ kind: 'note', selection, text: '' }) }}
      onRemove={removeHighlight} onDismiss={() => setSelection(null)} />}

    {phone ? activeCardBody : <><SourceMarginRail host={scrollHost} entries={railEntries} ownsSourcePointer={event => {
      if (!(event.target instanceof Element) || !event.target.closest('.pdf-original__page')) return false
      const rects = [...(services?.cards ?? []).flatMap(item => item.rects ?? []), ...(services?.marks ?? []).flatMap(item => item.rects.map(rect => [item.page, ...rect]))]
      return rects.some(([page, ...saved]) => {
        const sheet = scrollHost?.querySelector<HTMLElement>(`.pdf-original__page[data-page="${page}"]`), box = sheet?.getBoundingClientRect(), [x, y, width, height] = fitPdfScanRect(sheet, saved)
        return !!box && event.clientX >= box.left + x * box.width && event.clientX <= box.left + (x + width) * box.width && event.clientY >= box.top + y * box.height && event.clientY <= box.top + (y + height) * box.height
      })
    }} onBlankNote={({ clientY }) => {
      if (card) { minimiseCard(); return }
      if (!services?.saveMarginNote || !scrollHost) return
      const slots = [...scrollHost.querySelectorAll<HTMLElement>('.pdf-original__slot')]
      const slot = slots.find(slot => { const box = slot.getBoundingClientRect(); return clientY >= box.top && clientY <= box.bottom }) ?? slots.at(-1)
      if (!slot) return
      const box = slot.getBoundingClientRect(), page = Number(slot.dataset.page), y = Math.max(0, Math.min(1, (clientY - box.top) / box.height))
      setNote(''); setCard({ kind: 'margin-note', selection: { page, text: '', rects: [] }, text: '', freeY: y })
    }} />{card?.kind === 'talk' && activeCardBody}</>}

    {status && <div className="pdf-original-reader__status" role="status">{!services && serviceStatus && status !== PLAY_NEEDS_ACCOUNT ? serviceStatus : status}{!services && onRetryServices && <button onClick={() => { setStatus('Preparing highlights and AI…'); onRetryServices() }}>Try again</button>} {undo && <button onClick={() => { let restored: boolean | void; try { restored = undo.restore() } catch { restored = false }; if (restored === false) { setStatus('Could not restore entry.'); return }; setHidden(current => { const next = new Set(current); next.delete(undo.id); return next }); setUndo(null); setRevision(n => n + 1); setStatus('Entry restored.') }}>Undo</button>}</div>}
  </div>
}
