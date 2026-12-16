// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { consumeLabReaderHandoffForPage, releaseLabReaderHandoffForPage, deepLinkView, deepLinkViewForPage } from './labReaderHandoff'

it('opens a deep link once, then removes it from the address so a reload keeps the reader\'s place', () => {
  window.history.replaceState(null, '', '/reader?book=odyssey&edition=original-en&chapter=2&layout=phone#top')
  const handoff = consumeLabReaderHandoffForPage()
  expect(handoff).toMatchObject({ bookId: 'odyssey', savedPlace: { chapterNumber: 2 } })
  expect(window.location.pathname + window.location.search + window.location.hash).toBe('/reader?layout=phone#top')
  releaseLabReaderHandoffForPage(handoff)
  // The reload: no chapter in the address, so no hand-off overrides the saved place.
  expect(consumeLabReaderHandoffForPage()).toBeNull()
})

// Production QA 2026-10-09: /reader?book=<id> (the lifecycle emails' link) opened another book.
it('a book-only link opens that book at the place this device saved in it, else its first chapter', async () => {
  const { readerHandoffFromUrlParams } = await import('./labReaderHandoff')
  const { LAB_POSITION_STORAGE_KEY } = await import('./labPosition')
  const link = () => readerHandoffFromUrlParams(new URLSearchParams('book=frankenstein'))
  localStorage.removeItem(LAB_POSITION_STORAGE_KEY)
  expect(link()).toMatchObject({ bookId: 'frankenstein', resumeLatest: true, savedPlace: { chapterNumber: 1, paragraphIndex: 0 } })
  localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify({ books: { frankenstein: { bookId: 'frankenstein', headerBook: 'Frankenstein', chapterNumber: 4, sequentialChapter: 4, paragraphIndex: 10, wordIndex: 3, pageIndex: 2, primaryEditionKey: 'original-en', updatedAt: Date.now(), deviceId: 'd', rev: 1 } }, finished: {} }))
  const handoff = link()
  expect(handoff).toMatchObject({ bookId: 'frankenstein', resumeLatest: true, primaryEditionKey: 'original-en', savedPlace: { chapterNumber: 4, paragraphIndex: 10, wordIndex: 3 } })
  expect(handoff?.startAtSavedPlace).toBeFalsy()
  localStorage.removeItem(LAB_POSITION_STORAGE_KEY)
})

// QA 2026-10-14: /reader?book=bible opened Genesis 1 at its start and wrote paragraph 0 over the
// reader's place. Bible places are kept per biblical book (genesis, psalms), never under `bible`.
it('a Bible-only link opens the reader\'s saved Bible place: the settled book, else the newest biblical pin', async () => {
  const { readerHandoffFromUrlParams } = await import('./labReaderHandoff')
  const { LAB_POSITION_STORAGE_KEY } = await import('./labPosition')
  const link = () => readerHandoffFromUrlParams(new URLSearchParams('book=bible'))
  const now = Date.now()
  const pin = (bookId: string, headerBook: string, chapterNumber: number, sequentialChapter: number, paragraphIndex: number, wordIndex: number, updatedAt: number) =>
    ({ bookId, headerBook, chapterNumber, sequentialChapter, paragraphIndex, wordIndex, primaryEditionKey: 'kjv-en', updatedAt, deviceId: 'd', rev: 1 })
  const store = (record: object) => localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify({ finished: {}, ...record }))
  localStorage.removeItem(LAB_POSITION_STORAGE_KEY)
  expect(link()).toMatchObject({ bookId: 'bible', resumeLatest: true, savedPlace: { chapterNumber: 1, paragraphIndex: 0, wordIndex: 0 } })

  store({ books: { genesis: pin('genesis', 'Genesis', 1, 1, 13, 50, now - 1000) }, lastSettledBookId: 'genesis', lastSettledAt: now - 1000 })
  expect(link()).toMatchObject({ bookId: 'bible', resumeLatest: true, primaryEditionKey: 'kjv-en', savedPlace: { bookId: 'bible', chapterNumber: 1, paragraphIndex: 13, wordIndex: 50 } })

  // A short peek at Romans (newer, never settled) does not displace the settled Psalms place.
  store({
    books: {
      psalms: pin('psalms', 'Psalms', 23, 501, 3, 4, now - 5000),
      romans: pin('romans', 'Romans', 8, 1054, 1, 0, now - 1000),
      odyssey: { ...pin('odyssey', 'The Odyssey', 2, 2, 9, 9, now), primaryEditionKey: 'original-en' },
    },
    lastSettledBookId: 'psalms',
    lastSettledAt: now - 5000,
  })
  expect(link()?.savedPlace).toMatchObject({ chapterNumber: 501, paragraphIndex: 3, wordIndex: 4 })

  // Settled in another book: the newest biblical pin; never another book's chapter, nor an unregistered added book's.
  store({
    books: {
      psalms: pin('psalms', 'Psalms', 23, 501, 3, 4, now - 5000),
      romans: pin('romans', 'Romans', 8, 1054, 1, 0, now - 1000),
      odyssey: { ...pin('odyssey', 'The Odyssey', 2, 2, 9, 9, now), primaryEditionKey: 'original-en' },
      'pd-gut-12345': { ...pin('pd-gut-12345', 'An Added Book', 3, 3, 7, 7, now), primaryEditionKey: 'original-en' },
    },
    lastSettledBookId: 'odyssey',
    lastSettledAt: now,
  })
  expect(link()?.savedPlace).toMatchObject({ chapterNumber: 1054, paragraphIndex: 1, wordIndex: 0 })
  expect(readerHandoffFromUrlParams(new URLSearchParams('book=odyssey'))?.savedPlace).toMatchObject({ chapterNumber: 2, paragraphIndex: 9 })
  localStorage.removeItem(LAB_POSITION_STORAGE_KEY)
})


it('retains an explicit Margin layout while consuming a chapter link', () => {
  expect(deepLinkView(new URLSearchParams('view=margin'))).toBe('margin')
  releaseLabReaderHandoffForPage(consumeLabReaderHandoffForPage())
  window.history.replaceState(null, '', '/reader?book=frankenstein&edition=original-en&chapter=2&paragraph=3&word=4&view=margin&sharedReader=1')
  const handoff = consumeLabReaderHandoffForPage()
  expect(deepLinkViewForPage()).toBe('margin')
  expect(window.location.search).not.toContain('view=margin')
  expect(handoff?.savedPlace).toMatchObject({ paragraphIndex: 3, wordIndex: 4 })
  releaseLabReaderHandoffForPage(handoff)
})

// Anders, 27 Nov 2026: a book picked on /nudansk opened in English for a signed-in reader ("from that side, you
// should always open them in Danish"). A guest gets free mode in Danish; this is the normal reader's link.
it('a link from the Danish page asks for modern Danish, and never moves a saved place', async () => {
  const { readerHandoffFromUrlParams, linkedEditionKey } = await import('./labReaderHandoff')
  const { LAB_POSITION_STORAGE_KEY } = await import('./labPosition')
  const params = (query: string) => new URLSearchParams(query)
  expect(linkedEditionKey(params('book=crito&ref=nudansk'))).toBe('modern-da')
  expect(linkedEditionKey(params('book=crito&ref=modern-english'))).toBeNull()
  expect(linkedEditionKey(params('book=crito'))).toBeNull()
  // A link that names a chapter, a reader's own book or a Checkout return opens by its own rules.
  expect(linkedEditionKey(params('book=crito&chapter=2&ref=nudansk'))).toBeNull()
  expect(linkedEditionKey(params('book=crito&userBook=abc&ref=nudansk'))).toBeNull()
  expect(linkedEditionKey(params('ref=nudansk'))).toBeNull()

  localStorage.removeItem(LAB_POSITION_STORAGE_KEY)
  // A book this device has no place in opens in Danish at its start.
  expect(readerHandoffFromUrlParams(params('book=crito&ref=nudansk'))).toMatchObject({ bookId: 'crito', primaryEditionKey: 'modern-da', resumeLatest: true, savedPlace: { chapterNumber: 1, paragraphIndex: 0, wordIndex: 0 } })
  // Without the Danish page's mark it opens as before.
  expect(readerHandoffFromUrlParams(params('book=crito'))?.primaryEditionKey).not.toBe('modern-da')
  // A book with no Danish edition offered opens as before.
  expect(readerHandoffFromUrlParams(params('book=pride-and-prejudice&ref=nudansk'))?.primaryEditionKey).not.toBe('modern-da')

  // A saved place opens where it is, in the edition it was saved in; the reader changes edition afterwards (LabApp).
  localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify({ books: { crito: { bookId: 'crito', headerBook: 'Crito', chapterNumber: 2, sequentialChapter: 2, paragraphIndex: 4, wordIndex: 3, pageIndex: 1, primaryEditionKey: 'original-en', updatedAt: Date.now(), deviceId: 'd', rev: 1 } }, finished: {}, lastSettledBookId: 'crito', lastSettledAt: Date.now() }))
  expect(readerHandoffFromUrlParams(params('book=crito&ref=nudansk'))).toMatchObject({ bookId: 'crito', primaryEditionKey: 'original-en', resumeLatest: true, savedPlace: { chapterNumber: 2, paragraphIndex: 4, wordIndex: 3 } })
  localStorage.removeItem(LAB_POSITION_STORAGE_KEY)
})

// UX audit 16 Dec 2026 (A2): /reader?book=frankenstein&chapter=999 opened chapter 1 and wrote it over the saved place.
it('a deep link to a chapter the book does not have gives back the place this device saved in the book', async () => {
  const { readerHandoffFromUrlParams, savedPlaceForMissingChapter } = await import('./labReaderHandoff')
  const { LAB_POSITION_STORAGE_KEY } = await import('./labPosition')
  localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify({ books: { frankenstein: { bookId: 'frankenstein', headerBook: 'Frankenstein', chapterNumber: 5, sequentialChapter: 5, paragraphIndex: 6, wordIndex: 136, pageIndex: 0, primaryEditionKey: 'original-en', updatedAt: Date.now(), deviceId: 'd', rev: 1 } }, finished: {} }))
  const missing = readerHandoffFromUrlParams(new URLSearchParams('book=frankenstein&chapter=999'))
  // The loader opened the first chapter in place of the one asked for.
  expect(savedPlaceForMissingChapter(missing, 1)).toEqual({ chapterNumber: 5, paragraphIndex: 6, wordIndex: 136 })
  // A chapter that exists is opened as linked (the documented choice), and so is a link with nothing saved.
  expect(savedPlaceForMissingChapter(readerHandoffFromUrlParams(new URLSearchParams('book=frankenstein&chapter=3')), 3)).toBeNull()
  // A book-only link resumes already; it is never second-guessed.
  expect(savedPlaceForMissingChapter(readerHandoffFromUrlParams(new URLSearchParams('book=frankenstein')), 1)).toBeNull()
  expect(savedPlaceForMissingChapter(null, 1)).toBeNull()
  localStorage.removeItem(LAB_POSITION_STORAGE_KEY)
  expect(savedPlaceForMissingChapter(missing, 1)).toBeNull()
})

// Anders, 16 Dec 2026: "never change an edition for an already open book, and if we have existing users on modern
// english as their default keep that as their default".
it('a chapter link keeps the edition of a book the reader has opened, and a pre-change reader\'s Modern default', async () => {
  const { readerHandoffFromUrlParams } = await import('./labReaderHandoff')
  const { LAB_POSITION_STORAGE_KEY } = await import('./labPosition')
  const { ORIGINAL_DEFAULT_SINCE, READER_BEFORE_ORIGINAL_KEY } = await import('../social/socialClient')
  const place = (bookId: string, primaryEditionKey: string, updatedAt: number) => ({ [bookId]: { bookId, headerBook: bookId, chapterNumber: 3, sequentialChapter: 3, paragraphIndex: 1, wordIndex: 0, primaryEditionKey, updatedAt, deviceId: 'd', rev: 1 } })
  const store = (books: object) => localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify({ books, finished: {} }))
  const link = (bookId: string) => readerHandoffFromUrlParams(new URLSearchParams(`book=${bookId}&chapter=2&paragraph=4`))
  localStorage.removeItem(READER_BEFORE_ORIGINAL_KEY)
  // A new reader: a never-opened book opens in the default (the original); an opened one keeps Modern English.
  store(place('frankenstein', 'modern-en', ORIGINAL_DEFAULT_SINCE + 1000))
  expect(link('frankenstein')).toMatchObject({ primaryEditionKey: 'modern-en', savedPlace: { chapterNumber: 2, paragraphIndex: 4 } })
  expect(link('pride-and-prejudice')?.primaryEditionKey).toBe('original-en')
  // A reader from before the change: a never-opened book opens in Modern English, an opened one in its own edition.
  store({ ...place('frankenstein', 'original-en', ORIGINAL_DEFAULT_SINCE + 1000), ...place('odyssey', 'modern-en', ORIGINAL_DEFAULT_SINCE - 1000) })
  expect(link('frankenstein')?.primaryEditionKey).toBe('original-en')
  expect(link('pride-and-prejudice')?.primaryEditionKey).toBe('modern-en')
  expect(readerHandoffFromUrlParams(new URLSearchParams('book=pride-and-prejudice'))?.primaryEditionKey).toBe('modern-en')
  localStorage.removeItem(LAB_POSITION_STORAGE_KEY)
  localStorage.removeItem(READER_BEFORE_ORIGINAL_KEY)
})
