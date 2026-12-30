import { linkCutShort, rememberLink } from './linkCutShort'
import { forgetOpeningEntry, hasOpeningEntry, keepOpeningEntry, openingEntryNow, type OpeningEntry } from './firstVisitHistory'
import { libraryHost } from './readerFrame'
import { sharedReaderEnabled } from './sharedReader/sharedReaderFlag'
import { editionHold, isBookTemporarilyHeld } from '../data/editionAvailability'
import { getBook } from '../data/bookRegistry'
import { defaultCompareEditionKey, defaultPrimaryEditionKey, modernPrimaryEditionKey } from '../data/editionDefaults'
import { effectiveNewBooksOpenIn } from '../social/socialClient'
import { createReaderHandoffIntent, PRE_READER_CATALOGUE, type ReaderHandoffIntent } from '../preReader/catalogue'
import { takenOffShelfSinceRead } from '../preReader/shelfFreshStart'
import { clearPendingPurchase, markPendingPurchase, modernReturnFromParams, pendingPurchase, type ModernReturn } from './labModernEditionApi'
import type { LabPrefs } from './labPrefs'
import { syncLabAudioEdition } from './labPrefs'
import { libraryResumePlace, resumePlace, type LabBookPlace, type LabPositionState } from './labPosition'
import { readLabPositionLocal } from './labPositionStore'
import type { LabSource } from './labSource'
import { parseSceneHandoff, sceneHandoffEdition, type SceneHandoff } from './labSceneHandoff'
import { newReaderEnabled } from './newReader/newReaderFlag'
import { FREE_MODE_PARAM, FREE_MODE_VALUE, freeModeEditionFor, otherFreeModeEdition } from './freeMode/freeMode'
import { isEditionWithheld } from '../data/withheldEditions'

export const LAB_READER_HANDOFF_KEY = 'tinct:lab-reader-handoff'

let pageHandoffRead = false
let pageHandoff: ReaderHandoffIntent | null = null
let pageSharedLink: { id: string; ref: string } | null = null
let pageModernReturn: ModernReturn | null = null

let pageDeepLinkView: LabDeepLinkView | null = null
let pageLinkedEdition: { bookId: string; editionKey: string } | null = null

/**
 * The edition a reader link asks for when it names a book and no chapter: a book opened from the Danish page, or by
 * a `/nudansk/<title>` link (`ref=nudansk`), is read in modern Danish (Anders, 27 Nov 2026: "from that side, you
 * should always open them in Danish"). Free mode reads the same `ref` for a guest (freeMode.ts); this is for the
 * normal reader, which a signed-in visitor gets at the same address. Null for any other link.
 */
export function linkedEditionKey(params: URLSearchParams | null): string | null {
  if (!params?.get('book') || params.has('chapter') || params.has('userBook') || params.has('modern')) return null
  return params.get('ref') === 'nudansk' ? 'modern-da' : null
}

/**
 * The linked edition of the book this page opened, read with the hand-off. The reader opens the book at the
 * reader's place first, then changes to this edition the way its own edition choice does (LabApp).
 */
export function linkedEditionForPage(): { bookId: string; editionKey: string } | null {
  return pageLinkedEdition
}

/**
 * A static scene page's hand-over (labSceneHandoff.ts): what to do once the deep-linked chapter is open. `editionKey`
 * is the edition the page showed (modern-en, or modern-da from a Danish page), the one a selection's words count in.
 */
export type PageSceneHandoff = SceneHandoff & { bookId: string; chapterNumber: number; editionKey: string }
let pageSceneHandoff: PageSceneHandoff | null = null

/**
 * The edition a hand-over's words count in. Scene pages hand over in modern-en or modern-da (sceneHandoffEdition); a
 * link that names the original (`edition=original-en`, the reader's own Explain link into the middle of a book,
 * reader redesign F054) counts its words in the original, the edition the reader then shows, with the new reader on.
 */
function sceneLinkEdition(value: string | null | undefined): string {
  // New reader only: the old design is frozen (Anders, 10 Dec 2026).
  if (value === 'original-en' && newReaderEnabled((() => { try { return window.localStorage } catch { return null } })())) return value
  return sceneHandoffEdition(value)
}

/** The scene page hand-over this page was opened with, read with the deep link before the address is cleaned. */
export function sceneHandoffForPage(): PageSceneHandoff | null {
  return pageSceneHandoff
}

/**
 * The desktop layout a deep link asks for (`view=margin|two-page|compare`): the margin preview's Layout choices
 * (Anders, 2026-10-20) open the book reader at the same place in the requested layout. Read with the link, once.
 */
export type LabDeepLinkView = 'margin' | 'two-page' | 'compare'
export function deepLinkView(params: URLSearchParams | null): LabDeepLinkView | null {
  const view = params?.get('view')
  // `book` and `scroll` are the 16 Dec 2026 names of two-page and margin (labDesktopLayout VIEW_ALIASES).
  return view === 'margin' || view === 'two-page' || view === 'compare' ? view : view === 'book' ? 'two-page' : view === 'scroll' ? 'margin' : null
}
export function deepLinkViewForPage(): LabDeepLinkView | null {
  return pageDeepLinkView
}

/** The Checkout return (`?book=…&modern=1|cancel`) this page was opened from, read before the URL is cleaned. */
export function modernReturnForPage(): ModernReturn | null {
  return pageModernReturn
}

/**
 * The hand-off for a Checkout return: the named book at the reader's latest place in it,
 * else its first chapter, in its default edition. Null when the book is not registered
 * (an unknown id opens nothing).
 */
export function modernReturnHandoff(bookId: string, linkedEdition?: string | null): ReaderHandoffIntent | null {
  const book = getBook(bookId)
  if (!book) return null
  const primaryEditionKey = newBookPrimaryEdition(bookId, book.editions) ?? 'original-en'
  // The edition the link asks for (linkedEditionKey), when this reader may open it. It is taken here only for a
  // book with no place on this device; a saved place opens in its own edition and the reader changes edition after.
  const linked = linkedEdition && book.editions.some(edition => edition.key === linkedEdition)
    && !isEditionWithheld(bookId, linkedEdition) && !editionHold(bookId, linkedEdition) ? linkedEdition : null
  // The place this device saved in the book (the cloud record still reconciles it once
  // signed in), like the library's own hand-off; else the first chapter. The Bible's
  // places are kept per biblical book (genesis, psalms), never under `bible`.
  const saved = localPlace(bookId)
  const entry = PRE_READER_CATALOGUE.booksById.get(bookId) as { readingStructure?: { chapters?: Array<{ number?: number }> } } | undefined
  const first = entry?.readingStructure?.chapters?.[0]?.number
  const chapterNumber = Number.isInteger(first) && (first as number) >= 1 ? first as number : 1
  const start = { bookId, chapterNumber, paragraphIndex: 0, wordIndex: 0, page: 0 }
  // A book taken off My shelf since it was read opens as a new book, in the edition it was read in; its saved place
  // stays as it was (preReader/shelfFreshStart.ts).
  if (saved && removedFromShelfSinceRead(bookId, saved)) {
    const kept = saved.primaryEditionKey && book.editions.some(edition => edition.key === saved.primaryEditionKey) ? saved.primaryEditionKey : null
    return (kept ? createReaderHandoffIntent({ bookId, primaryEditionKey: kept, startFresh: true, savedPlace: start }) : null)
      ?? createReaderHandoffIntent({ bookId, primaryEditionKey, startFresh: true, savedPlace: start })
  }
  if (saved) {
    const place = { bookId, chapterNumber: saved.sequentialChapter, paragraphIndex: saved.paragraphIndex, wordIndex: saved.wordIndex, page: saved.pageIndex ?? 0 }
    const edition = saved.primaryEditionKey && saved.primaryEditionKey !== primaryEditionKey
      ? createReaderHandoffIntent({ bookId, primaryEditionKey: saved.primaryEditionKey, resumeLatest: true, savedPlace: place })
      : null
    return edition ?? createReaderHandoffIntent({ bookId, primaryEditionKey, resumeLatest: true, savedPlace: place })
  }
  return (linked ? createReaderHandoffIntent({ bookId, primaryEditionKey: linked, resumeLatest: true, savedPlace: start }) : null)
    ?? createReaderHandoffIntent({ bookId, primaryEditionKey, resumeLatest: true, savedPlace: start })
}

/**
 * Free reading mode's hand-off (`/reader?book=…&mode=free`, lab/freeMode/freeMode.ts): the place this device saved
 * in the book, else its first chapter, in Modern English (or the saved place's edition when it is the original),
 * with the other of the two beside it for Both. Null when the book is not registered.
 */
export function freeModeHandoff(bookId: string): ReaderHandoffIntent | null {
  const book = getBook(bookId)
  if (!book) return null
  const saved = localPlace(bookId)
  const primaryEditionKey = freeModeEditionFor(book.editions, saved?.primaryEditionKey)
  if (!primaryEditionKey) return modernReturnHandoff(bookId)
  const entry = PRE_READER_CATALOGUE.booksById.get(bookId) as { readingStructure?: { chapters?: Array<{ number?: number }> } } | undefined
  const first = entry?.readingStructure?.chapters?.[0]?.number
  // A book taken off the shelf since it was read opens at its start, as a new book (preReader/shelfFreshStart.ts).
  const fresh = !!saved && removedFromShelfSinceRead(bookId, saved)
  const savedPlace = saved && !fresh
    ? { bookId, chapterNumber: saved.sequentialChapter, paragraphIndex: saved.paragraphIndex, wordIndex: saved.wordIndex, page: saved.pageIndex ?? 0 }
    : { bookId, chapterNumber: Number.isInteger(first) && (first as number) >= 1 ? first as number : 1, paragraphIndex: 0, wordIndex: 0, page: 0 }
  const compareEditionKey = otherFreeModeEdition(primaryEditionKey)
  const how = fresh ? { startFresh: true } : { resumeLatest: true }
  return createReaderHandoffIntent({ bookId, primaryEditionKey, compareEditionKey, compareChosen: true, ...how, savedPlace })
    ?? createReaderHandoffIntent({ bookId, primaryEditionKey, ...how, savedPlace })
}

/**
 * The edition a link opens a book this reader has never opened in: Modern English for a reader whose default for
 * new books is Modern English (chosen, or reading before Original became the default, Anders 16 Dec 2026), else
 * the book's default edition.
 */
function newBookPrimaryEdition(bookId: string, editions: Parameters<typeof defaultPrimaryEditionKey>[1]): string | undefined {
  return (effectiveNewBooksOpenIn() === 'modern' ? modernPrimaryEditionKey(bookId, editions) : undefined)
    ?? defaultPrimaryEditionKey(bookId, editions)
}

/**
 * Whether the reader took this book off My shelf since last reading it on this device (preReader/shelfFreshStart.ts):
 * the latest of the place that would open and the book's newest record here. Never the Bible, whose places are kept
 * per biblical book and which has no title page to start from.
 */
function removedFromShelfSinceRead(bookId: string, saved: LabBookPlace): boolean {
  if (bookId === 'bible') return false
  try {
    const state = readLabPositionLocal()
    const readAt = Math.max(saved.updatedAt ?? 0, state.books[bookId]?.updatedAt ?? 0)
    return takenOffShelfSinceRead(bookId, readAt, state.owner ?? null)
  } catch {
    return false
  }
}

function localPlace(bookId: string): LabBookPlace | null {
  try {
    const place = resumePlaceForLibrary(readLabPositionLocal(), bookId)
    return place && Number.isInteger(place.sequentialChapter) && place.sequentialChapter >= 1 ? place : null
  } catch {
    return null
  }
}

/**
 * Where a library book resumes, from a position record: its settled place when
 * the reader last settled in it, else its newest one. For the Bible that is one
 * of the per-biblical-book pins, never a stale chapter of another book.
 */
export function resumePlaceForLibrary(state: LabPositionState, libraryBookId?: string): LabBookPlace | null {
  if (!libraryBookId) return resumePlace(state)
  return libraryResumePlace(state, libraryBookId, bookId => getBook(bookId)?.id)
}

/**
 * Where a Checkout return opens: this tab's own hand-off when it names the same book
 * (it carries the place the reader left from), else the book the return names; a
 * return that names no registered book leaves the tab's hand-off as it was.
 * A paid return marks the purchase, so the reader switches to the edition once it is
 * granted (labModernEdition polls briefly); a cancelled one clears the mark.
 */
export function handoffForModernReturn(modernReturn: ModernReturn, stored: ReaderHandoffIntent | null): ReaderHandoffIntent | null {
  if (modernReturn.kind === 'paid') markPendingPurchase(modernReturn.bookId)
  else if (pendingPurchase() === modernReturn.bookId) clearPendingPurchase()
  if (stored?.bookId === modernReturn.bookId) return stored
  return modernReturnHandoff(modernReturn.bookId) ?? stored
}

/** The `/q/{id}` link this page was opened from, read before the URL is cleaned. */
export function sharedLinkForPage(): { id: string; ref: string } | null {
  return pageSharedLink
}

type HandoffStorage = Pick<Storage, 'getItem' | 'removeItem'>

/** Read once, delete before any asynchronous book load, and return only a registry-valid intent. */
export function consumeLabReaderHandoff(storage?: HandoffStorage | null): ReaderHandoffIntent | null {
  const target = storage ?? (typeof sessionStorage === 'undefined' ? null : sessionStorage)
  if (!target) return null
  let raw: string | null = null
  try {
    raw = target.getItem(LAB_READER_HANDOFF_KEY)
  } catch {
    return null
  }
  if (!raw) return null
  try {
    // Consume before validation/loading so refreshes can never replay a stale tuple.
    target.removeItem(LAB_READER_HANDOFF_KEY)
  } catch {
    // A readable-but-nonwritable storage implementation is unusual; validation
    // still protects the current render from malformed or cross-book state.
  }
  try {
    const candidate = JSON.parse(raw) as ReaderHandoffIntent & { firstOpening?: unknown }
    if (candidate?.kind !== 'open-reader') return null
    const intent = createReaderHandoffIntent(candidate)
    // The new reader's first opening (NEW-BEHAVIOUR.md N-49): the library hands over a book with no saved place.
    // Read only by the new reader's title page (firstOpeningForPage); the intent itself is unchanged.
    // The library's hand-off always names a place: for a book with no place on this device, the first chapter's first
    // word (readerDestination), and asks for the account's latest place (resumeLatest). Only that start, with the account
    // consulted, counts as a first opening: a locked hand-off never shows the title page (Q-S6-21).
    const start = intent?.savedPlace
    // A book taken off the shelf since it was read opens as a new book (startFresh): its title page too.
    pageFirstOpening = !!intent && candidate.firstOpening === true && (intent.resumeLatest === true || intent.startFresh === true) && !!start
      && start.paragraphIndex === 0 && start.wordIndex === 0 && (start.page ?? 0) === 0 && start.chapterNumber <= 1
    return intent
  } catch {
    return null
  }
}

let pageFirstOpening = false

/**
 * Whether this page's hand-off was the library's first opening of a book (no saved place): the new reader opens on
 * its title page (DESIGN-RULES.md 15.1, 15.2). False whenever the switch is off, because only the switched-on library
 * writes the field.
 */
export function firstOpeningForPage(): boolean {
  return pageFirstOpening
}

/**
 * Public deep link: `/reader?book=<id>&edition=<key>&chapter=<n>`. The SEO book
 * and chapter pages ("Start reading in Tinct") use it. A link that names a
 * chapter opens exactly that chapter (paragraph 0) in that edition, even if
 * the reader has a saved place in the same book. A link without a chapter
 * (`/reader?book=<id>`, the lifecycle emails' "keep reading") opens that book
 * at the reader's latest place in it, else its first chapter, so the reader's
 * own saved position is never overridden; before, it opened whatever book was
 * read last, or the Bible (QA 2026-10-09). For the Bible that place is one of
 * its per-biblical-book pins (`resumePlaceForLibrary`); `book=bible` opened
 * Genesis 1 at its start and wrote that over the reader's place (QA 2026-10-14). Book and edition are validated against the registry, and an
 * unknown book yields null (the normal reader entry); an unavailable edition falls back to original-en.
 * A link without an edition opens the new-reader default: the default edition
 * with its default Compare edition beside it.
 */
export function readerHandoffFromUrlParams(params: URLSearchParams | null): ReaderHandoffIntent | null {
  const bookId = params?.get('book')
  const chapterText = params?.get('chapter')
  if (!params || !bookId) return null
  if (chapterText === null) {
    if (params.has('modern')) return null
    return params.get(FREE_MODE_PARAM) === FREE_MODE_VALUE ? freeModeHandoff(bookId) : modernReturnHandoff(bookId, linkedEditionKey(params))
  }
  if (!/^\d{1,5}$/.test(chapterText)) return null
  const chapterNumber = Number(chapterText)
  if (chapterNumber < 1 || !getBook(bookId)) return null
  // A shared highlight (/q/{id}) opens at its passage, not the chapter top.
  const at = (key: string) => {
    const text = params.get(key)
    return text && /^\d{1,6}$/.test(text) ? Number(text) : 0
  }
  const savedPlace = { bookId, chapterNumber, paragraphIndex: at('paragraph'), wordIndex: at('word'), page: 0 }
  // `compare` (the margin preview's Two-page and Compare, 2026-10-20): the reader's compare edition kept beside it.
  const compareKey = params.get('compare')
  const open = (primaryEditionKey: string) => (compareKey && compareKey !== primaryEditionKey
    ? createReaderHandoffIntent({ bookId, primaryEditionKey, compareEditionKey: compareKey, savedPlace, startAtSavedPlace: true })
    : null) ?? createReaderHandoffIntent({ bookId, primaryEditionKey, savedPlace, startAtSavedPlace: true })
  const named = params.get('edition')
  if (!named) {
    const book = getBook(bookId)!
    // A book this reader has opened keeps its edition (Anders, 16 Dec 2026: "never change an edition for an already
    // open book"); a new one opens in their default for new books (a reader from before 16 Dec keeps Modern English).
    const saved = localPlace(bookId)?.primaryEditionKey
    const kept = saved && book.editions.some(edition => edition.key === saved) && !editionHold(bookId, saved) && !isEditionWithheld(bookId, saved) ? saved : null
    if (kept) return open(kept) ?? open('original-en')
    const primary = newBookPrimaryEdition(bookId, book.editions)
    const compare = primary ? defaultCompareEditionKey(bookId, book.editions, primary, book.year) : undefined
    const paired = primary && compare
      ? createReaderHandoffIntent({ bookId, primaryEditionKey: primary, compareEditionKey: compare, savedPlace, startAtSavedPlace: true })
      : null
    return paired ?? (primary ? open(primary) : null) ?? open('original-en')
  }
  // An edition the book lacks or withholds keeps the chapter in the default edition.
  return open(named) ?? (named === 'original-en' ? null : open('original-en'))
}

/**
 * A deep link to a chapter the book does not have (`chapter=999`: an old shared or bookmarked link after a chapter
 * renumbering, or a typo). Its chapter cannot be checked when the link is read (the book's chapter list arrives with
 * its text), so the reader asks here once the book has loaded: `loadedChapter` is the chapter the loader actually
 * opened, which differs from the one asked for when that one does not exist. The link is then ignored, as a link
 * without a chapter is (`modernReturnHandoff`): the place this device saved in the book is returned, and the reader
 * opens there instead of writing the book's first chapter over it (UX audit 16 Dec 2026, A2). Null for a link whose
 * chapter exists, for a hand-off that is not a chapter link, for the Bible (its loader never substitutes a chapter:
 * LabApp keeps the one asked for) and when this device has no place in the book (the first chapter is then right).
 */
export function savedPlaceForMissingChapter(handoff: ReaderHandoffIntent | null, loadedChapter: number): { chapterNumber: number; paragraphIndex: number; wordIndex: number } | null {
  const asked = handoff?.savedPlace?.chapterNumber
  if (!handoff || !handoff.startAtSavedPlace || handoff.bookId === 'bible' || asked === undefined || asked === loadedChapter) return null
  const saved = localPlace(handoff.bookId)
  return saved ? { chapterNumber: saved.sequentialChapter, paragraphIndex: saved.paragraphIndex, wordIndex: saved.wordIndex } : null
}

// A fresh title has no position by design. Keep only the catalogue identity on
// this history entry so Refresh and Back can reopen it. Never replay a page,
// chapter, account or the one-shot handoff. A real place always wins.
function openingEntry(intent: ReaderHandoffIntent | null, params: URLSearchParams | null): ReaderHandoffIntent | null {
  try {
    if (!params || !sharedReaderEnabled(window.location.search) || !newReaderEnabled(window.localStorage)) return intent
    if (['book', 'chapter', 'heldBook', 'modern', 'userBook', 'share', FREE_MODE_PARAM].some(key => params.has(key))) {
      forgetOpeningEntry()
      return intent
    }
    if (intent) {
      const { bookId, primaryEditionKey } = intent
      if (pageFirstOpening) keepOpeningEntry({ bookId, primaryEditionKey })
      // A book already begun, opened over the library: loaded again before it is saved as the book being read, it would
      // give way to the one read before it.
      else if (libraryHost()) {
        const at = intent.savedPlace, own = localPlace(bookId)
        const here = !!at && !!own && own.sequentialChapter === at.chapterNumber && own.paragraphIndex === at.paragraphIndex && own.wordIndex === at.wordIndex
        keepOpeningEntry({ bookId, primaryEditionKey, entered: true, begun: true, since: own?.updatedAt ?? 0, here }, intent)
      }
      else forgetOpeningEntry()
      return intent
    }
    if (!hasOpeningEntry()) return null
    const opening = openingEntryNow() as OpeningEntry
    // Cut short before a newer place of the book came, read here or from the account, a begun book opens where it would
    // have: by the same hand-off, which the library page keeps. Without that page, only at a place this device has: any
    // other, its first page too, would be saved over the account's.
    if (opening.begun && !((localPlace(opening.bookId)?.updatedAt ?? 0) > (opening.since ?? 0))) {
      const kept = libraryHost()?.opening
      if (kept?.bookId === opening.bookId && kept.intent) return kept.intent
      if (!opening.here || !localPlace(opening.bookId)) return null
    }
    const resume = modernReturnHandoff(opening.bookId, opening.primaryEditionKey)
    pageFirstOpening = Boolean(resume && opening.entered !== true && !localPlace(opening.bookId))
    return resume
  } catch {
    return intent
  }
}

/** React StrictMode may evaluate component initializers twice; consume storage once per document. */
export function consumeLabReaderHandoffForPage(): ReaderHandoffIntent | null {
  if (!pageHandoffRead) {
    pageHandoffRead = true
    pageFirstOpening = false
    const again = linkCutShort()
    const params = typeof window === 'undefined' ? null : again ?? new URLSearchParams(window.location.search)
    let chosen: ReaderHandoffIntent | null = null
    const heldBook = params?.get('heldBook')
    const heldEdition = params?.get('heldEdition') || 'original-en'
    const positive = (key: string, fallback: number) => {
      const value = Number(params?.get(key))
      return Number.isSafeInteger(value) && value >= fallback ? value : fallback
    }
    pageModernReturn = heldBook ? null : modernReturnFromParams(params)
    pageHandoff = heldBook && (isBookTemporarilyHeld(heldBook) || editionHold(heldBook, heldEdition))
      ? createReaderHandoffIntent({ bookId: heldBook, primaryEditionKey: heldEdition,
          savedPlace: { bookId: heldBook, chapterNumber: positive('chapter', 1), paragraphIndex: positive('paragraph', 0), wordIndex: positive('word', 0), page: 0 } })
      : pageModernReturn
        ? handoffForModernReturn(pageModernReturn, consumeLabReaderHandoff())
        : openingEntry((chosen = consumeLabReaderHandoff()) ?? readerHandoffFromUrlParams(params), params)
    // A link (`/reader?book=…`) to a book taken off the shelf since it was read opens as a new book: its title page
    // too, as from the library (consumeLabReaderHandoff sets the same for the library's hand-off).
    const freshStart = pageHandoff?.startFresh === true ? pageHandoff.savedPlace : null
    if (!chosen && freshStart && freshStart.paragraphIndex === 0 && freshStart.wordIndex === 0 && (freshStart.page ?? 0) === 0 && freshStart.chapterNumber <= 1) pageFirstOpening = true
    if ((pageModernReturn || heldBook) && hasOpeningEntry()) {
      try { forgetOpeningEntry() } catch { /* Best effort only. */ }
    }
    if (pageModernReturn && params) forgetParams(params, ['book', 'modern', 'session_id'])
    const shareId = params?.get('share')
    if (pageHandoff && shareId && /^[a-hj-km-np-z2-9]{7}$/.test(shareId)) pageSharedLink = { id: shareId, ref: (params?.get('ref') || '').slice(0, 80) }
    pageDeepLinkView = pageHandoff && params?.has('chapter') ? deepLinkView(params) : null
    const linkedEdition = !heldBook && !pageModernReturn && params?.get(FREE_MODE_PARAM) !== FREE_MODE_VALUE ? linkedEditionKey(params) : null
    pageLinkedEdition = linkedEdition && pageHandoff && pageHandoff.bookId === params?.get('book') ? { bookId: pageHandoff.bookId, editionKey: linkedEdition } : null
    // A scene page's action rides on its deep link only: the hash names what to do, the link where.
    const sceneHash = typeof window === 'undefined' ? null : parseSceneHandoff(window.location.hash)
    pageSceneHandoff = sceneHash && !heldBook && pageHandoff && params?.has('chapter') && pageHandoff.bookId === params.get('book')
      && pageHandoff.savedPlace?.chapterNumber === Number(params.get('chapter'))
      ? { ...sceneHash, bookId: pageHandoff.bookId, chapterNumber: pageHandoff.savedPlace.chapterNumber, editionKey: sceneLinkEdition(params.get('edition')) }
      : null
    const linked = !heldBook && !!pageHandoff && !!params?.has('chapter') && !!readerHandoffFromUrlParams(params)
    if (!again) rememberLink(linked && !chosen && !pageModernReturn ? params : null)
    if (linked && params) forgetDeepLinkParams(params)
  }
  return pageHandoff
}

/**
 * A deep link opens its chapter once. Leaving `chapter` in the address made a
 * later reload jump back to it and overwrite the reader's place (QA
 * 2026-10-01), so the link's own parameters leave the URL once read.
 */
function forgetDeepLinkParams(params: URLSearchParams): void {
  forgetParams(params, ['book', 'edition', 'chapter', 'paragraph', 'word', 'share', 'ref', 'compare', 'view'])
}

function forgetParams(params: URLSearchParams, keys: string[]): void {
  try {
    const rest = new URLSearchParams(params)
    for (const key of keys) rest.delete(key)
    const query = rest.toString()
    // A scene page's hand-over (#scene=…) is read once with the link and leaves with it, so a reload never repeats it.
    const hash = parseSceneHandoff(window.location.hash) ? '' : window.location.hash
    window.history.replaceState(window.history.state, '', window.location.pathname + (query ? `?${query}` : '') + hash)
  } catch { /* the place still opens; only a reload would differ */ }
}

export function releaseLabReaderHandoffForPage(handoff: ReaderHandoffIntent | null): void {
  if (pageHandoff === handoff) {
    pageHandoff = null
    pageHandoffRead = false
    pageSceneHandoff = null
  }
}

export function prefsFromLabReaderHandoff(current: LabPrefs, handoff: ReaderHandoffIntent | null): LabPrefs {
  if (!handoff) return current
  const book = getBook(handoff.bookId)
  if (!book) return current
  const primary = book.editions.find(edition => edition.key === handoff.primaryEditionKey)!
  const savedOverride = handoff.savedPlace && current.audioFollowsPrimary === false ? current.audioEdition : undefined
  const audio = handoff.audioEditionKey
    || savedOverride
    || (primary.hasAudio ? primary.key : book.editions.find(edition => edition.hasAudio)?.key)
    || primary.key
  const pairedDefault = defaultCompareEditionKey(book.id, book.editions, primary.key, book.year)
  const compare = handoff.compareEditionKey || pairedDefault || primary.key
  // Compare is on by default for every entry point (Anders, 2026-10-06). An
  // explicit pick in the handoff (an edition, or None) is the reader's new
  // choice; otherwise a reader's earlier choice of None still holds.
  const compareOpen = handoff.compareChosen
    ? Boolean(handoff.compareEditionKey)
    : current.compareChosen
      ? current.compareOpen && compare !== primary.key
      : compare !== primary.key
  return {
    ...current,
    primaryEdition: primary.key,
    compareEdition: compare,
    audioEdition: audio,
    audioFollowsPrimary: handoff.audioEditionKey ? handoff.audioEditionKey === primary.key : !savedOverride,
    compareOpen,
    ...(handoff.compareChosen || current.compareChosen ? { compareChosen: true } : {}),
  }
}

/** Restore edition availability from the same per-book tuple as the reading place. */
export function prefsFromLabResumePlace(current: LabPrefs, place: LabBookPlace | null): LabPrefs {
  if (!place?.primaryEditionKey) return current
  const book = getBook(place.bookId) ?? getBook('bible')
  if (!book) return current
  const primary = book.editions.find(edition => edition.key === place.primaryEditionKey)
  if (!primary) return current
  const compare = place.compareEditionKey
    ? book.editions.find(edition => edition.key === place.compareEditionKey && edition.key !== primary.key)
    : undefined
  if (!current.compareChosen) {
    // Compare is on by default (Anders, 2026-10-06): this book's pair, else
    // its paired default. A book with one edition has nothing to compare.
    const paired = compare?.key ?? defaultCompareEditionKey(book.id, book.editions, primary.key, book.year)
    return syncLabAudioEdition({
      ...current,
      primaryEdition: primary.key,
      compareEdition: paired ?? current.compareEdition,
      compareOpen: Boolean(paired),
    }, book.editions)
  }
  return syncLabAudioEdition({
    ...current,
    primaryEdition: primary.key,
    compareEdition: compare?.key ?? current.compareEdition,
    // Edition keys restore the pair, but the latest settings choice owns
    // availability. An older position must neither disable Compare nor undo None.
    compareOpen: current.compareOpen,
  }, book.editions)
}

/** Correct metadata during the short async load; never paint a previous book's text. */
export function pendingLabSourceForHandoff(handoff: ReaderHandoffIntent): LabSource {
  const book = getBook(handoff.bookId)!
  const chapterNumber = handoff.savedPlace?.chapterNumber ?? 1
  const chapterLabel = `Chapter ${chapterNumber}`
  const primary = book.editions.find(edition => edition.key === handoff.primaryEditionKey)!
  return {
    bookId: book.id,
    editions: book.editions,
    bookTitle: book.title,
    bookAuthor: book.author,
    editionLabel: primary.label,
    chapterLabel,
    chapterTitle: chapterLabel,
    chapterNumber,
    headerBook: book.title,
    headerChapter: chapterLabel,
    paragraphs: [],
    compareParagraphs: [],
    followParagraphs: [],
    chapters: [{ number: chapterNumber, title: chapterLabel }],
    chaptersProvisional: true,
    cast: [],
  }
}
