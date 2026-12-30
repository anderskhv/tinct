import { bibleEditionHasChapter } from '../data/bibleEditionChapters'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { MutableRefObject } from 'react'
import { useAuth } from '../hooks/useAuth'
import { bibleFallbackSource, loadLabChapterList, type LabSource } from './labSource'
import { getBook } from '../data/bookRegistry'
import { bibleEditions, selectableLabEditions, syncLabAudioEdition, type LabPrefs } from './labPrefs'
import { prefsFromLabResumePlace, resumePlaceForLibrary } from './labReaderHandoff'
import { markReaderLoadTrace } from '../utils/readerLoadTrace'
import {
  LAB_INITIAL_CLOUD_WAIT_MS,
  LAB_POSITION_STORAGE_KEY,
  LAB_POSITION_WRITE_ARM_MS,
  adoptLabPositionRecord,
  accountLabPositionRecord,
  biblicalBookId,
  createLabPositionController,
  finishedChaptersFor,
  libraryBookIdForPlace,
  mergeLabPositionStatesByTime,
  newerStoredPlace,
  parseBiblicalPlaceTitle,
  placeFromChapterRef,
  resumePlace,
  shouldFollowLateCloudResume,
  shouldPreferAccountSettle,
  type LabBookPlace,
  type LabPlaceReason,
  type LabPositionController,
  type LabPositionOwnership,
  type LabPositionState,
  type LabReaderStateSnapshot,
} from './labPosition'
import {
  clearLabPositionLocal,
  createLabPositionSync,
  fetchLabPositionCloud,
  migrateLegacyFinishedChapters,
  readLabDeviceId,
  readLabPositionLocal,
  writeLabPositionLocal,
} from './labPositionStore'
import { trackFunnel } from '../utils/funnel'
import { savedPlaceFallbackEditionKey } from '../data/editionDefaults'
import { currentContentRevision } from '../data/editionContentRevisions'
import { furtherPlaceHere, type FurtherPlace } from './labFurtherPlace'

/** The library book a place belongs to; an added or own book is its own library. */
const libraryOfPlace = (place: LabBookPlace): string => libraryBookIdForPlace(place.bookId, bookId => getBook(bookId)?.id) ?? place.bookId

/** Library bookId the position record keys finished chapters by. */
export function labLibraryBookId(book: Pick<LabSource, 'bookId'>): string {
  return book.bookId && book.bookId !== 'bible' ? book.bookId : 'bible'
}

export function bookFromResumePlace(place: LabBookPlace): LabSource {
  const registryBook = getBook(place.bookId)
  if (registryBook && registryBook.id !== 'bible') {
    const chapterLabel = `Chapter ${place.chapterNumber}`
    return {
      bookId: registryBook.id,
      editions: registryBook.editions,
      bookTitle: registryBook.title,
      bookAuthor: registryBook.author,
      editionLabel: registryBook.editions[0]?.label || '',
      chapterNumber: place.sequentialChapter,
      chapterTitle: chapterLabel,
      chapterLabel,
      headerBook: registryBook.title,
      headerChapter: chapterLabel,
      paragraphs: [],
      compareParagraphs: [],
      followParagraphs: [],
      chapters: [{ number: place.sequentialChapter, title: chapterLabel }],
      chaptersProvisional: true,
      cast: [],
    }
  }
  const base = bibleFallbackSource()
  const title = `${place.headerBook} ${place.chapterNumber}`
  return {
    ...base,
    chapterNumber: place.sequentialChapter,
    chapterTitle: title,
    chapterLabel: title,
    headerBook: place.headerBook,
    headerChapter: String(place.chapterNumber),
    paragraphs: [],
    compareParagraphs: [],
    followParagraphs: [],
  }
}

export interface LabRemoteResumeSelection {
  /** Library book to load: `bible` for a biblical pin, else the registry book the pin names. */
  bookId: string
  primaryEditionKey: string
  compareEditionKey?: string
  /** Prefs to adopt with the load; the current object when nothing changes. */
  prefs: LabPrefs
}

/**
 * The edition a saved place opens in: the one it was read in, as this device's
 * own boot reads its local place (`prefsFromLabResumePlace`), wherever it came
 * from. Undefined when the place names no edition, or one the reader may not
 * open (withdrawn, held, a Danish edition Tinct no longer offers, unknown), or
 * a Bible version without the place's chapter: then the reader's current
 * edition of the book reads it, at the same chapter and paragraph, as before.
 *
 * 14 Nov 2026: a KJV place at Luke 13 paragraph 6 word 150, arriving from the
 * account on a second device, opened in the BSB (this device's default; the
 * account's preferences carry no edition) and was saved again there at word 22.
 */
export function resumePlaceEditionKey(place: Pick<LabBookPlace, 'bookId' | 'sequentialChapter' | 'primaryEditionKey'>): string | undefined {
  const key = place.primaryEditionKey
  if (!key) return undefined
  const registryBook = getBook(place.bookId)
  const bookId = registryBook && registryBook.id !== 'bible' ? registryBook.id : 'bible'
  const editions = bookId === 'bible' ? bibleEditions() : selectableLabEditions(bookId, registryBook!.editions)
  if (!editions.some(edition => edition.key === key)) return undefined
  if (bookId === 'bible' && !bibleEditionHasChapter(key, place.sequentialChapter)) return undefined
  return key
}

/**
 * The reader can restore this place in the chapter on screen without a reload:
 * same book and chapter, and the place's words are the words on screen (it
 * names no edition it would open in, or the one shown).
 */
export function placeRestoresInView(
  place: Pick<LabBookPlace, 'bookId' | 'sequentialChapter' | 'primaryEditionKey'>,
  current: { bookId: string; chapterNumber: number; primaryEditionKey?: string },
): boolean {
  if (place.bookId !== current.bookId || place.sequentialChapter !== current.chapterNumber) return false
  const edition = resumePlaceEditionKey(place)
  return !edition || !current.primaryEditionKey || edition === current.primaryEditionKey
}

/**
 * What a resolved cloud place means for the reader: which library book to
 * load and in which editions. A biblical pin (hebrews) is the Bible; a
 * registry pin (crito) is that book. Either opens in the edition the place was
 * read in (`resumePlaceEditionKey`), in this book or another, and that edition
 * becomes the reader's main edition on this device, as if chosen; a place
 * without a usable edition reads in the current edition of this book, else the
 * book's saved-place default. Never the currently open book's loader for
 * another book's chapter number.
 */
export function remoteResumeSelection(place: LabBookPlace, current: { libraryBookId: string; prefs: LabPrefs }): LabRemoteResumeSelection | null {
  const registryBook = getBook(place.bookId)
  const bookId = registryBook && registryBook.id !== 'bible' ? registryBook.id : 'bible'
  const editions = bookId === 'bible' ? bibleEditions() : registryBook!.editions
  const savedEdition = resumePlaceEditionKey(place)
  const basePrefs = savedEdition
    ? syncLabAudioEdition(prefsFromLabResumePlace(current.prefs, place), editions)
    : bookId === current.libraryBookId
      ? current.prefs
      : syncLabAudioEdition(prefsFromLabResumePlace(current.prefs, place), editions)
  const primaryEditionKey = savedEdition
    ?? (editions.some(edition => edition.key === basePrefs.primaryEdition)
      ? basePrefs.primaryEdition
      // A saved place without a usable edition predates edition keys: resume
      // the old default (the original), never the new-reader default.
      : savedPlaceFallbackEditionKey(bookId, editions))
  if (!primaryEditionKey) return null
  const compareEditionKey = basePrefs.compareOpen
    && basePrefs.compareEdition !== primaryEditionKey
    && editions.some(edition => edition.key === basePrefs.compareEdition)
    ? basePrefs.compareEdition
    : undefined
  const prefs = basePrefs.primaryEdition === primaryEditionKey
    ? basePrefs
    : syncLabAudioEdition({ ...basePrefs, primaryEdition: primaryEditionKey }, editions)
  return { bookId, primaryEditionKey, compareEditionKey, prefs }
}

/**
 * The audio edition to load with a resumed place: the one that goes with the place's own edition (the selection's
 * prefs are synced to it), and only when that edition of the book has narration in the place's language; else
 * none, and the loader chooses. Never the audio edition this device had open: narration in another language is
 * no narration for the place, and the loader refuses the pair. Passing it made every resume across languages fail
 * (a place saved in Danish, opened on a device showing the book in English, or the reverse): the reader stayed on
 * its old chapter under "Your saved chapter is temporarily unavailable", and its next page turn saved that old
 * chapter as the newest place.
 */
export function remoteResumeAudioEditionKey(selection: LabRemoteResumeSelection): string | undefined {
  const editions = selection.bookId === 'bible' ? bibleEditions() : getBook(selection.bookId)?.editions ?? []
  const primary = editions.find(edition => edition.key === selection.primaryEditionKey)
  const audio = selection.prefs.audioEdition
  return primary && editions.some(edition => edition.key === audio && edition.hasAudio && edition.language === primary.language) ? audio : undefined
}

/** Shared with the book-only link (labReaderHandoff.ts), so its first paint and this resolution agree. */
export { resumePlaceForLibrary }

export function bootLabReading(source?: LabSource): {
  book: LabSource
  place: { paragraphIndex: number; wordIndex: number }
  resume: LabBookPlace | null
} {
  if (source) return { book: source, place: { paragraphIndex: 0, wordIndex: 0 }, resume: null }
  const resume = resumePlace(readLabPositionLocal())
  if (!resume) return { book: bibleFallbackSource(), place: { paragraphIndex: 0, wordIndex: 0 }, resume: null }
  return {
    book: bookFromResumePlace(resume),
    place: { paragraphIndex: resume.paragraphIndex, wordIndex: resume.wordIndex },
    resume,
  }
}

export function placeFromLabBook(
  book: LabSource,
  at: { paragraphIndex: number; wordIndex: number },
  deviceId: string,
  now: number,
  rev: number,
  readerState?: LabReaderStateSnapshot,
): LabBookPlace {
  if (book.bookId && book.bookId !== 'bible') {
    const revision = currentContentRevision(book.bookId, readerState?.primaryEditionKey)
    return {
      bookId: book.bookId,
      headerBook: book.bookTitle,
      chapterNumber: book.chapterNumber,
      sequentialChapter: book.chapterNumber,
      paragraphIndex: at.paragraphIndex,
      wordIndex: at.wordIndex,
      ...(readerState || {}),
      // Coordinates in the text on screen: a structural release never moves this place again.
      ...(revision ? { contentRevision: revision } : {}),
      updatedAt: now,
      deviceId,
      rev,
    }
  }
  const parsed = parseBiblicalPlaceTitle(book.chapterTitle)
  const inBook = Number(book.headerChapter) || Number(parsed.chapter) || 1
  return {
    bookId: biblicalBookId(book.headerBook || parsed.book),
    headerBook: book.headerBook || parsed.book,
    chapterNumber: inBook,
    sequentialChapter: book.chapterNumber,
    paragraphIndex: at.paragraphIndex,
    wordIndex: at.wordIndex,
    ...(readerState || {}),
    updatedAt: now,
    deviceId,
    rev,
  }
}

export function useLabPositionSync(args: {
  book: LabSource
  placeRef: MutableRefObject<{ paragraphIndex: number; wordIndex: number }>
  readerStateRef?: MutableRefObject<LabReaderStateSnapshot>
  sourceLocked: boolean
  /** Library Continue preserves the chosen book but resolves its newest chapter. */
  resumeLibraryBookId?: string
  writesSuspended?: boolean
  authToken?: string | null
  /**
   * Account the reader is signed in as. Defaults to the Supabase session's
   * user; passed explicitly by tests. Null means signed out.
   */
  ownerId?: string | null
  /** True once the reader has touched the page (tap, key, wheel); a late cloud record then never moves it. */
  interactedRef?: MutableRefObject<boolean>
  /** The resolved place is in another chapter (or book): load it. */
  onRemoteResume?: (place: LabBookPlace) => void
  /** The resolved place is in the chapter already open: restore to it without a reload. */
  onResolvedPlace?: (place: LabBookPlace) => void
  /**
   * The reader is being moved to an earlier chapter that another device saved, behind the place this device had
   * read to itself (labFurtherPlace.ts). Called just before the move; the move itself is unchanged.
   */
  onMovedBack?: (further: FurtherPlace) => void
  /** Test hook: the initial cloud wait, ms. */
  initialCloudWaitMs?: number
  /** Online V2 waits for the position verdict; never reveal a stale page on a timer. */
  resolveBeforePaint?: boolean
}): {
  notePlace: (reason: LabPlaceReason, at?: { sequentialChapter?: number; paragraphIndex?: number; wordIndex?: number }) => void
  /**
   * False while a signed-in reader is still resolving its first place
   * (local record + cloud record, validated against the loaded manifest).
   * The reader must not paint a chapter until this is true; it flips after
   * the merge, a failed fetch, a signed-out verdict, or the bounded wait.
   */
  initialPositionResolved: boolean
  biblicalBook: string
  /** Sequential chapters of the current library book the reader has finished. */
  finishedChapters: Set<number>
  /** Record that the reader turned past (or heard out) the given chapter of the current library book. */
  markChapterFinished: (sequentialChapter: number) => void
  /** Current in-memory record (pins + finished), for read-only views such as the picker. */
  readPositionState: () => LabPositionState
  /**
   * Take a newer place another reader on this device stored in this book (a second tab, the library) and show it.
   * True when one was taken: the caller must not move on from the page it was showing. Called before the reader moves
   * on by itself (the voice reaching its chapter's end, a turn past the last page), which is otherwise written as a
   * chosen chapter and would outrank that newer place. False while writes are held (checked again once they clear).
   */
  followNewerStoredPlace: () => boolean
} {
  const { session, likelyAuthenticated, isLoading: authLoading } = useAuth()
  const liveToken = args.authToken !== undefined ? args.authToken : (session?.access_token ?? null)
  const ownerId = args.ownerId !== undefined ? args.ownerId : (session?.user?.id ?? null)
  const deviceIdRef = useRef(readLabDeviceId())
  // Seeded from the stored record below so a reload never restarts at 0 and
  // loses a same-millisecond tie-break against an older place.
  const revRef = useRef(0)
  const controllerRef = useRef<LabPositionController | null>(null)
  const syncRef = useRef<ReturnType<typeof createLabPositionSync> | null>(null)
  const cloudDoneRef = useRef(false)
  // A read started on return must not move a page the reader has since used.
  const activityRevisionRef = useRef(0)
  const foregroundRefreshRef = useRef<(() => void) | null>(null)
  const deferredRefreshRevisionRef = useRef<number | null>(null)
  const latestArgsRef = useRef(args)
  latestArgsRef.current = args
  // Whether the record this device booted with was this account's own. Set
  // once per account by `reconcileOwner`; it decides whether the account's
  // row outranks the device on the first merge.
  const ownershipRef = useRef<LabPositionOwnership>('own')
  const ownerAppliedRef = useRef<string | null | undefined>(undefined)
  const onRemoteResumeRef = useRef(args.onRemoteResume)
  onRemoteResumeRef.current = args.onRemoteResume
  const onResolvedPlaceRef = useRef(args.onResolvedPlace)
  onResolvedPlaceRef.current = args.onResolvedPlace
  const onMovedBackRef = useRef(args.onMovedBack)
  onMovedBackRef.current = args.onMovedBack
  const bookRef = useRef(args.book)
  bookRef.current = args.book
  // Initial resolution. A device that looks signed in (live token, cached
  // Supabase session, or the signed-in cookie) waits for the cloud record
  // before the reader paints a chapter, so the first paint is the resolved
  // place and not the local guess that a newer cloud record then replaces.
  const [initialPositionResolved, setInitialPositionResolved] = useState(() => {
    if (args.sourceLocked) return true
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return true
    if (args.authToken !== undefined) return !args.authToken
    // A cached-session hint can be absent during OAuth/account restoration.
    // Wait for the auth verdict before treating the local page as signed out.
    if (args.resolveBeforePaint && authLoading) return false
    return !(session || likelyAuthenticated)
  })
  const initialResolvedRef = useRef(initialPositionResolved)
  const settleInitial = useCallback(() => {
    if (initialResolvedRef.current) return
    initialResolvedRef.current = true
    setInitialPositionResolved(true)
  }, [])
  // The in-flight GET, started as soon as a token exists so the merge (which
  // waits for the manifest) does not also wait for the network.
  const cloudFetchRef = useRef<{ token: string; promise: Promise<LabPositionState | null> } | null>(null)
  const cloudRecord = useCallback((token: string) => {
    if (cloudFetchRef.current?.token === token) return cloudFetchRef.current.promise
    markReaderLoadTrace('position_request_start', { startOf: 'position_request' })
    const promise = fetchLabPositionCloud(token).then((record) => {
      markReaderLoadTrace(record ? 'position_request_resolved' : 'position_request_empty', {
        endOf: 'position_request',
        outcome: record ? 'success' : 'empty',
      })
      return record
    }).catch((error) => {
      markReaderLoadTrace('position_request_error', { endOf: 'position_request', outcome: 'error' })
      throw error
    })
    cloudFetchRef.current = { token, promise }
    return promise
  }, [])
  // Bumped whenever the finished map changes (finish, cloud apply) so views
  // re-derive their Set; the controller itself is ref-held.
  const [finishedRevision, setFinishedRevision] = useState(0)

  // Null until the first render has a controller to inspect; then a boolean.
  const writesArmedRef = useRef<boolean | null>(null)
  const reconcileOwnerRef = useRef<((userId: string | null) => void) | null>(null)
  const armWrites = useCallback(() => { writesArmedRef.current = true }, [])

  if (!controllerRef.current) {
    const deviceId = deviceIdRef.current
    const local = migrateLegacyFinishedChapters(readLabPositionLocal(deviceId))
    const controller = createLabPositionController({
      deviceId,
      persist: (state, cause, reason) => {
        writeLabPositionLocal(state)
        if (cause === 'local') return
        // A write without a reason is the dwell settle or a finished chapter.
        syncRef.current?.persist(state, { keepalive: reason === 'hide', reason: reason ?? cause })
      },
      schedule: (fn, ms) => {
        const id = window.setTimeout(fn, ms)
        return () => window.clearTimeout(id)
      },
    })
    controller.replace(local)
    controllerRef.current = controller
    revRef.current = Object.values(local.books).reduce((max, place) => Math.max(max, place.rev), 0)
  }

  /**
   * Position writes are armed at mount unless the reader is showing a place
   * it invented. A signed-in device with nothing stored paints the Genesis 1
   * fallback; settling that as the account's place — and PUTting it — is how
   * a real reading history was demoted to "Genesis 1 · <1% read"
   * (2026-09-07). Such a reader writes nothing until its account's record has
   * had its say. A reader with a stored place, a library handoff, or an
   * offline/signed-out reader has nothing to wait for.
   */
  if (writesArmedRef.current === null) {
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false
    const looksSignedIn = args.authToken !== undefined ? Boolean(args.authToken) : Boolean(session || likelyAuthenticated)
    const inventedPlace = !args.sourceLocked && !offline && looksSignedIn && resumePlace(controllerRef.current.state()) === null
    writesArmedRef.current = !inventedPlace
  }

  /**
   * Sign-in reconciliation, before anything is merged or written: the
   * account's own record is kept, a signed-out one adopted, another
   * account's dropped from this device (never merged, never pushed).
   */
  const reconcileOwner = (userId: string | null) => {
    const controller = controllerRef.current
    if (!controller || !userId || ownerAppliedRef.current === userId) return
    ownerAppliedRef.current = userId
    const current = controller.state()
    const adoption = adoptLabPositionRecord(current, userId)
    ownershipRef.current = adoption.status
    if (adoption.state === current) return
    // Merge-before-write would resurrect a dropped record from localStorage.
    if (adoption.status === 'dropped') clearLabPositionLocal()
    controller.replace(adoption.state)
    writeLabPositionLocal(adoption.state)
  }
  reconcileOwnerRef.current = reconcileOwner

  useEffect(() => {
    const sync = createLabPositionSync({ token: liveToken })
    syncRef.current = sync
    if (sync.isDirty()) void sync.flush()
    const onOnline = () => { void syncRef.current?.flush() }
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [liveToken])

  // A reader going away writes its last debounced note now. Left on its
  // timer, the note was written a second later by a reader no longer there,
  // carrying that reader's whole record (finished chapters included) into
  // whatever the device had stored since.
  useEffect(() => () => { controllerRef.current?.flushPending() }, [])

  // Bounded wait: the local place paints after this even if the cloud (or the
  // manifest it is validated against) has not answered.
  useEffect(() => {
    if (initialResolvedRef.current || args.resolveBeforePaint) return
    const id = window.setTimeout(settleInitial, args.initialCloudWaitMs ?? LAB_INITIAL_CLOUD_WAIT_MS)
    return () => window.clearTimeout(id)
    // Armed once, on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The signed-in hint was wrong (stale cookie): nothing to wait for.
  useEffect(() => {
    if (args.authToken !== undefined || authLoading || session) return
    armWrites()
    settleInitial()
  }, [args.authToken, armWrites, authLoading, session, settleInitial])

  // Ownership first: nothing may merge or be written under the wrong account.
  useEffect(() => {
    reconcileOwnerRef.current?.(ownerId)
  }, [ownerId])

  // Safety net. Writes held for the account's record are released after this
  // even if the record never answers, so a genuinely new reader's first
  // session is not dropped for good. The server's acknowledgement guard is
  // what protects an existing row from anything written in that state.
  useEffect(() => {
    if (writesArmedRef.current) return
    const id = window.setTimeout(armWrites, LAB_POSITION_WRITE_ARM_MS)
    return () => window.clearTimeout(id)
    // Armed once, on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Warm the GET as soon as the token is known.
  useEffect(() => {
    if (!liveToken || cloudDoneRef.current) return
    void cloudRecord(liveToken)
  }, [args.sourceLocked, cloudRecord, liveToken])

  useEffect(() => {
    if (!liveToken || cloudDoneRef.current) return
    // The boot render spreads the Genesis fallback (two chapters) under the
    // resume place; merging against that list would discard every cloud
    // place outside Genesis 1-2. Wait for the loaded manifest.
    if (!args.resolveBeforePaint && (args.book.chaptersProvisional || args.book.chapters.length === 0)) return
    let cancelled = false
    let chapters = args.book.chapters
    let validationBookId = labLibraryBookId(args.book)
    reconcileOwnerRef.current?.(ownerId)
    void cloudRecord(liveToken).then(async (cloud) => {
      if (cancelled) return
      if (!cloud) {
        // Failed or empty answer: paint the local place now; the next
        // chapter list retries the fetch. The verdict is in either way, so
        // the reader may write again.
        if (cloudFetchRef.current?.token === liveToken) cloudFetchRef.current = null
        armWrites()
        settleInitial()
        return
      }
      const controller = controllerRef.current
      if (!controller) return
      if (args.sourceLocked) {
        // The handoff locks navigation, not account synchronisation. Keep all
        // account pins, but never let this response replace the chosen page.
        const next = accountLabPositionRecord(controller.state(), cloud, ownerId)
        controller.replace(next)
        ownershipRef.current = 'own'
        cloudDoneRef.current = true
        writeLabPositionLocal(next, { authoritative: true })
        syncRef.current?.noteWritten(cloud)
        syncRef.current?.persist(next, { reason: 'cloud-merge' })
        setFinishedRevision(revision => revision + 1)
        return
      }
      if (args.resolveBeforePaint) {
        const candidate = resumePlaceForLibrary(accountLabPositionRecord(controller.state(), cloud, ownerId), args.resumeLibraryBookId)
        if (candidate) {
          const registered = getBook(candidate.bookId)
          validationBookId = registered && registered.id !== 'bible' ? registered.id : 'bible'
          if (args.book.chaptersProvisional || validationBookId !== labLibraryBookId(args.book)) {
            const editions = validationBookId === 'bible' ? bibleEditions() : registered!.editions
            const edition = editions.find(e => e.key === candidate.primaryEditionKey)
              || editions.find(e => e.style === 'original' && e.language === 'en') || editions[0]
            chapters = await loadLabChapterList(validationBookId, edition.key)
            if (cancelled) return
          }
        }
      }
      // Where this device would have opened by itself, when its record is this account's own (labFurtherPlace.ts).
      const hereBefore = ownershipRef.current === 'own' ? resumePlaceForLibrary(controller.state(), args.resumeLibraryBookId) : null
      // A device record that was never this account's does not outrank the
      // account's own row, however recent its clock says it is.
      const preferIncomingSettle = shouldPreferAccountSettle(controller.state(), cloud, ownershipRef.current)
      const inventory = accountLabPositionRecord(controller.state(), cloud, ownerId)
      const validated = controller.applyCloud(cloud, chapters, validationBookId, { preferIncomingSettle })
      // Chapter validation governs navigation in the loaded book. Other books
      // still belong in the device library; their manifests aren't loaded here.
      const books = { ...validated.books }
      for (const [id, pin] of Object.entries(inventory.books)) {
        const pinLibrary = getBook(id)?.id ?? 'bible'
        if (pinLibrary !== validationBookId) books[id] = pin
      }
      const next = { ...validated, books }
      controller.replace(next)
      ownershipRef.current = 'own'
      // The reader painted a place it invented (the bounded wait expired
      // before this answered) — it has nothing of its own to lose, so the
      // account's record resolves it like a first paint.
      const paintedInventedPlace = !writesArmedRef.current
      armWrites()
      // Latch only now: the record was merged against the real chapter list.
      cloudDoneRef.current = true
      writeLabPositionLocal(next, { authoritative: true })
      // Nothing to add to the account's record: no write-back of what was just read.
      syncRef.current?.noteWritten(cloud)
      syncRef.current?.persist(next, { reason: 'cloud-merge' })
      setFinishedRevision(revision => revision + 1)
      const initial = !initialResolvedRef.current || (paintedInventedPlace && !args.interactedRef?.current)
      settleInitial()
      const resume = resumePlaceForLibrary(next, args.resumeLibraryBookId)
      const current = bookRef.current
      if (!resume) return
      const currentBookId = current.bookId && current.bookId !== 'bible'
        ? current.bookId
        : biblicalBookId(current.headerBook)
      // A place read in another edition reloads in it, never restores its words into this text.
      const sameChapter = placeRestoresInView(resume, { bookId: currentBookId, chapterNumber: current.chapterNumber, primaryEditionKey: args.readerStateRef?.current.primaryEditionKey })
      if (!initial) {
        // The reader has painted. Follow only forward, inside this book, and
        // only while the reader has not touched the page.
        const followed = shouldFollowLateCloudResume({
          current: { bookId: currentBookId, sequentialChapter: current.chapterNumber, paragraphIndex: args.placeRef.current.paragraphIndex },
          incoming: resume,
          interacted: Boolean(args.interactedRef?.current),
        })
        if (!followed) return
      }
      const further = furtherPlaceHere(hereBefore, resume, deviceIdRef.current, libraryOfPlace)
      if (further) onMovedBackRef.current?.(further)
      if (!sameChapter) {
        onRemoteResumeRef.current?.(resume)
        return
      }
      args.placeRef.current = { paragraphIndex: resume.paragraphIndex, wordIndex: resume.wordIndex }
      onResolvedPlaceRef.current?.(resume)
    }).catch(() => {
      if (!cancelled) { armWrites(); settleInitial() }
    })
    return () => { cancelled = true }
  }, [args.authToken, args.book.chapters, args.interactedRef, args.placeRef, args.sourceLocked, args.resumeLibraryBookId, armWrites, cloudRecord, liveToken, ownerId, settleInitial])

  /**
   * Another reader on this device (a second tab, or the library) stored a
   * newer place in this book after this reader last wrote or adopted one
   * (`newerStoredPlace`). Take the device record into memory and return that
   * place, so the caller moves the page there instead of writing from the
   * page this reader was still showing. Null when this reader is current.
   */
  const adoptNewerStoredPlace = useCallback((): LabBookPlace | null => {
    const controller = controllerRef.current
    if (!controller || !initialResolvedRef.current) return null
    const current = bookRef.current
    if (current.chaptersProvisional) return null
    const bookId = current.bookId && current.bookId !== 'bible' ? current.bookId : biblicalBookId(current.headerBook)
    const own = controller.state()
    const stored = readLabPositionLocal(deviceIdRef.current)
    const newer = newerStoredPlace(own, stored, bookId)
    if (!newer) return null
    controller.replace({ ...mergeLabPositionStatesByTime(own, stored), owner: own.owner ?? null, deviceId: own.deviceId })
    revRef.current = Math.max(revRef.current, newer.rev)
    setFinishedRevision(value => value + 1)
    return newer
  }, [])

  /** Show an adopted place: in this chapter without a reload, else load its chapter. False when its chapter is not in this book's list (nothing shown). */
  const showAdoptedPlace = useCallback((place: LabBookPlace): boolean => {
    const current = bookRef.current
    const bookId = current.bookId && current.bookId !== 'bible' ? current.bookId : biblicalBookId(current.headerBook)
    if (!placeRestoresInView(place, { bookId, chapterNumber: current.chapterNumber, primaryEditionKey: latestArgsRef.current.readerStateRef?.current.primaryEditionKey })
      || !current.chapters.some(chapter => chapter.number === place.sequentialChapter)) {
      if (!current.chapters.some(chapter => chapter.number === place.sequentialChapter)) return false
      onRemoteResumeRef.current?.(place)
      return true
    }
    latestArgsRef.current.placeRef.current = { paragraphIndex: place.paragraphIndex, wordIndex: place.wordIndex }
    onResolvedPlaceRef.current?.(place)
    return true
  }, [])

  const notePlace = useCallback((reason: LabPlaceReason, at?: { sequentialChapter?: number; paragraphIndex?: number; wordIndex?: number }) => {
    // Nothing is painted while the first place is still being resolved; a
    // note now would persist the provisional tuple. And a signed-in reader
    // showing a place it invented writes nothing at all until its account's
    // record has answered.
    if (args.writesSuspended || !initialResolvedRef.current || !writesArmedRef.current) return
    const book = bookRef.current
    const controller = controllerRef.current
    if (!controller) return
    if (reason === 'hide') {
      // Flush genuine pending activity without making tab dismissal a new
      // reading event that can outrank another device's newer bookmark.
      controller.flush('hide')
      return
    }
    // A stale reader never writes from the page it was still showing: a turn
    // from ¶158 must not outrank the ¶180 another tab saved meanwhile. It
    // moves to the newer place instead. A chosen destination (Contents, a
    // book opened at a place) is not derived from the stale page: it is
    // written, after the device record is taken in.
    const adopted = adoptNewerStoredPlace()
    if (adopted && reason !== 'chapter-jump' && reason !== 'open-book') {
      showAdoptedPlace(adopted)
      return
    }
    activityRevisionRef.current += 1
    revRef.current += 1
    const sequential = at?.sequentialChapter ?? book.chapterNumber
    const paragraphIndex = at?.paragraphIndex ?? args.placeRef.current.paragraphIndex
    const wordIndex = at?.wordIndex ?? args.placeRef.current.wordIndex
    const place = sequential === book.chapterNumber
      ? placeFromLabBook(book, { paragraphIndex, wordIndex }, deviceIdRef.current, Date.now(), revRef.current, args.readerStateRef?.current)
      : placeFromChapterRef({
          chapters: book.chapters,
          sequentialChapter: sequential,
          paragraphIndex,
          wordIndex,
          deviceId: deviceIdRef.current,
          now: Date.now(),
          rev: revRef.current,
          bookId: book.bookId,
          headerBook: book.bookTitle,
          readerState: args.readerStateRef?.current,
        })
    controller.note({ place, reason })
  }, [adoptNewerStoredPlace, args.placeRef, args.readerStateRef, args.writesSuspended, showAdoptedPlace])

  // A reader coming back (tab shown, focused, restored from the back/forward
  // cache) first takes any newer place this device stored while it slept, at
  // once and before the reader can tap the stale page. The account read below
  // may still bring a newer one from another device.
  const storedCheckDeferredRef = useRef(false)
  const followNewerStoredPlace = useCallback((): boolean => {
    if (latestArgsRef.current.writesSuspended) { storedCheckDeferredRef.current = true; return false }
    const adopted = adoptNewerStoredPlace()
    // True only when the place is shown: a reader left on its page (no such chapter here) moves on as before.
    return adopted ? showAdoptedPlace(adopted) : false
  }, [adoptNewerStoredPlace, showAdoptedPlace])
  useEffect(() => {
    const onVisibility = () => { if (document.visibilityState !== 'hidden') followNewerStoredPlace() }
    const onPageShow = (event: PageTransitionEvent) => { if (event.persisted) followNewerStoredPlace() }
    const onFocus = () => { followNewerStoredPlace() }
    // Another tab stored a place. A tab out of sight takes it now, so nothing it does by itself (the voice reading
    // on) is written from the older page; a tab in sight is not moved under the reader, and takes it on focus, at
    // its next note, or before it moves on by itself (as `followNewerStoredPlace` is called).
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== LAB_POSITION_STORAGE_KEY) return
      if (document.visibilityState === 'hidden') followNewerStoredPlace()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('focus', onFocus)
    window.addEventListener('pageshow', onPageShow)
    window.addEventListener('storage', onStorage)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('pageshow', onPageShow)
      window.removeEventListener('storage', onStorage)
    }
  }, [followNewerStoredPlace])
  useEffect(() => {
    if (args.writesSuspended || !storedCheckDeferredRef.current) return
    storedCheckDeferredRef.current = false
    followNewerStoredPlace()
  }, [args.writesSuspended, followNewerStoredPlace])

  useEffect(() => {
    if (!liveToken || !ownerId) return
    let cancelled = false
    let away = document.visibilityState === 'hidden'
    let refreshing: Promise<void> | null = null
    const onInput = () => { activityRevisionRef.current += 1 }
    const refresh = () => {
      if (document.visibilityState === 'hidden' || !cloudDoneRef.current || refreshing) return
      if (latestArgsRef.current.writesSuspended) {
        deferredRefreshRevisionRef.current = activityRevisionRef.current
        return
      }
      const revision = activityRevisionRef.current
      refreshing = (async () => {
        const cloud = await fetchLabPositionCloud(liveToken)
        if (cancelled || !cloud || revision !== activityRevisionRef.current) return
        const controller = controllerRef.current
        if (!controller) return
        const before = controller.state()
        const merged = accountLabPositionRecord(before, cloud, ownerId)
        const resume = resumePlace(merged)
        if (!resume) return
        const current = bookRef.current
        const currentId = current.bookId && current.bookId !== 'bible' ? current.bookId : biblicalBookId(current.headerBook)
        const previous = resumePlace(before)
        const changed = !previous || resume.bookId !== previous.bookId
          || resume.sequentialChapter !== previous.sequentialChapter
          || resume.paragraphIndex !== previous.paragraphIndex || resume.wordIndex !== previous.wordIndex
        const registered = getBook(resume.bookId)
        const libraryId = registered && registered.id !== 'bible' ? registered.id : 'bible'
        const editions = libraryId === 'bible' ? bibleEditions() : registered!.editions
        const edition = editions.find(item => item.key === resume.primaryEditionKey)
          || editions.find(item => item.style === 'original' && item.language === 'en') || editions[0]
        const chapters = libraryId === labLibraryBookId(current) && !current.chaptersProvisional
          ? current.chapters : await loadLabChapterList(libraryId, edition.key)
        if (cancelled || revision !== activityRevisionRef.current) return
        if (latestArgsRef.current.writesSuspended) {
          // A cover/menu/load started while the GET was in flight. Recheck
          // after it clears, unless the reader has made a new intentional move.
          deferredRefreshRevisionRef.current = revision
          return
        }
        // Keep all pins, including those whose source is temporarily unavailable.
        controller.replace(merged)
        writeLabPositionLocal(merged, { authoritative: true })
        setFinishedRevision(value => value + 1)
        if (!changed || latestArgsRef.current.writesSuspended
          || !chapters.some(chapter => chapter.number === resume.sequentialChapter)) return
        // Returning to a reader follows the latest intentional position,
        // including backwards moves and another Bible book.
        const further = furtherPlaceHere(previous, resume, deviceIdRef.current, libraryOfPlace)
        if (further) onMovedBackRef.current?.(further)
        if (!placeRestoresInView(resume, { bookId: currentId, chapterNumber: current.chapterNumber, primaryEditionKey: latestArgsRef.current.readerStateRef?.current.primaryEditionKey })) {
          onRemoteResumeRef.current?.(resume)
        } else {
          latestArgsRef.current.placeRef.current = { paragraphIndex: resume.paragraphIndex, wordIndex: resume.wordIndex }
          onResolvedPlaceRef.current?.(resume)
        }
      })().catch(() => { /* Offline: keep the visible page and every local record. */ }).finally(() => {
        refreshing = null
      })
    }
    foregroundRefreshRef.current = refresh
    const onBlur = () => { away = true }
    const onFocus = () => { if (away) { away = false; refresh() } }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') away = true
      else onFocus()
    }
    const onPageShow = (event: PageTransitionEvent) => { if (event.persisted) refresh() }
    window.addEventListener('blur', onBlur)
    window.addEventListener('focus', onFocus)
    window.addEventListener('online', refresh)
    window.addEventListener('pageshow', onPageShow)
    document.addEventListener('visibilitychange', onVisibility)
    document.addEventListener('pointerdown', onInput, true)
    document.addEventListener('keydown', onInput, true)
    document.addEventListener('wheel', onInput, true)
    return () => {
      cancelled = true
      foregroundRefreshRef.current = null
      deferredRefreshRevisionRef.current = null
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('online', refresh)
      window.removeEventListener('pageshow', onPageShow)
      document.removeEventListener('visibilitychange', onVisibility)
      document.removeEventListener('pointerdown', onInput, true)
      document.removeEventListener('keydown', onInput, true)
      document.removeEventListener('wheel', onInput, true)
    }
  }, [liveToken, ownerId])

  useEffect(() => {
    if (args.writesSuspended || deferredRefreshRevisionRef.current === null) return
    const revision = deferredRefreshRevisionRef.current
    deferredRefreshRevisionRef.current = null
    if (revision === activityRevisionRef.current) foregroundRefreshRef.current?.()
  }, [args.writesSuspended])

  const markChapterFinished = useCallback((sequentialChapter: number) => {
    const controller = controllerRef.current
    if (!controller) return
    const before = controller.state()
    const after = controller.finish({ bookId: labLibraryBookId(bookRef.current), sequentialChapter })
    if (after !== before) {
      setFinishedRevision(revision => revision + 1)
      trackFunnel('chapter_completed', { book_id: labLibraryBookId(bookRef.current), chapter: sequentialChapter })
    }
  }, [])

  const libraryBookId = labLibraryBookId(args.book)
  const finishedChapters = useMemo(
    () => controllerRef.current ? finishedChaptersFor(controllerRef.current.state(), libraryBookId) : new Set<number>(),
    // finishedRevision is the change signal for the ref-held record.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [finishedRevision, libraryBookId],
  )
  const readPositionState = useCallback(() => controllerRef.current?.state() ?? readLabPositionLocal(deviceIdRef.current), [])

  useEffect(() => {
    const onHide = () => notePlace('hide')
    const onVis = () => { if (document.visibilityState === 'hidden') onHide() }
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('pagehide', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('pagehide', onHide)
    }
  }, [notePlace])

  return {
    notePlace,
    initialPositionResolved,
    biblicalBook: args.book.bookId && args.book.bookId !== 'bible'
      ? args.book.bookId
      : biblicalBookId(args.book.headerBook),
    finishedChapters,
    markChapterFinished,
    readPositionState,
    followNewerStoredPlace,
  }
}
