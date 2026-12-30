import { describe, expect, it } from 'vitest'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import manifest from './editionAvailability.json'
import { OFFERED_DANISH_EDITIONS, editionHold, isBookRemoved, isBookTemporarilyHeld, isEditionLanguageOffered, isOfferedDanishEdition } from './editionAvailability'
import { BOOKS, getBook } from './bookRegistry'
import { hasRecordedAudio, isBookDiscoverable, isEditionDiscoverable } from './audioAvailability'
import { defaultPrimaryEditionKey, defaultCompareEditionKey } from './editionDefaults'
import { migrateWithheldEdition } from './withheldEditions'
import { selectableLabEditions, migrateLabPrefsEditions, readLabPrefs } from '../lab/labPrefs'
import { createReaderHandoffIntent, getEditionSelectionViewModel, searchPreReaderBooks } from '../preReader/catalogue'

describe('temporary edition holds preserve identities and recovery', () => {
  it('pins every held asset to the bytes independently fetched from production', () => {
    // 8 edition holds (Confessions repaired 2026-10-24), plus 11 English/French editions of the five books
    // held whole on 2026-10-02 (rights holds). 7 edition holds since Heart of Darkness's Danish was
    // replaced by the recovered translation (2026-11-18); 16 in all since Gilgamesh's two were released
    // with Thompson's 1928 text the same day. 10 since the six repaired Danish editions (Macbeth, As You Like It,
    // Faust, Jerusalem, Paradise Lost, Vindication) were released on 1 Dec 2026. 6 since the Symposium and Second
    // Treatise holds were lifted on 9 Dec 2026. None since The Social Contract and Discourse on Inequality left the
    // library (Anders, 9 Dec 2026; removedBooks): no hold, no reason, no recovery page.
    expect(Object.keys(manifest.editions)).toHaveLength(0)
    for (const [key, evidence] of Object.entries(manifest.editions as Record<string, { sha256: string }>)) {
      const [bookId, editionKey] = key.split('/')
      expect(getBook(bookId)?.editions.some(e => e.key === editionKey), key).toBe(true)
      const bytes = readFileSync(new URL('../../public/data/editions/' + bookId + '-' + editionKey + '.json', import.meta.url))
      expect(createHash('sha256').update(bytes).digest('hex'), key).toBe(evidence.sha256)
      expect(migrateWithheldEdition(bookId, editionKey), key).toBe(editionKey)
    }
  })
  it('never offers a held edition in new defaults or settings, but retains saved handoffs exactly', () => {
    for (const key of Object.keys(manifest.editions)) {
      const [bookId, editionKey] = key.split('/')
      const book = getBook(bookId)!
      expect(selectableLabEditions(bookId, book.editions).some(e => e.key === editionKey)).toBe(false)
      expect(defaultPrimaryEditionKey(bookId, book.editions)).not.toBe(editionKey)
      expect(defaultCompareEditionKey(bookId, book.editions, 'original-en', book.year)).not.toBe(editionKey)
      const savedPlace = { bookId, chapterNumber: 2, paragraphIndex: 7, wordIndex: 3, page: 4 }
      const intent = createReaderHandoffIntent({ bookId, primaryEditionKey: editionKey, savedPlace })
      expect(intent?.primaryEditionKey).toBe(editionKey)
      expect(intent?.savedPlace).toEqual(savedPlace)
      const prefs = { ...readLabPrefs(), primaryEdition: editionKey, compareEdition: editionKey }
      expect(migrateLabPrefsEditions(prefs, bookId).primaryEdition).toBe(editionKey)
      const picker = getEditionSelectionViewModel(bookId)
      expect([...(picker?.humanEditions || []), ...(picker?.modernEditions || [])].some(e => e.key === editionKey)).toBe(false)
    }
  })
  it('hides whole books only when every registered edition is held', () => {
    for (const book of BOOKS) {
      expect(isBookTemporarilyHeld(book.id)).toBe(book.editions.every(e => Boolean(editionHold(book.id, e.key))))
    }
    expect(searchPreReaderBooks('Macbeth').some(book => book.id === 'macbeth')).toBe(true)
    expect(searchPreReaderBooks('As You Like It').some(book => book.id === 'as-you-like-it')).toBe(true)
    expect(isBookDiscoverable('jerusalem')).toBe(true)
    expect(isBookDiscoverable('faust-part-1')).toBe(true)
    // The original is the default edition (Anders, 16 Dec 2026).
    expect(defaultPrimaryEditionKey('jerusalem', getBook('jerusalem')!.editions)).toBe('original-en')
    expect(defaultPrimaryEditionKey('faust-part-1', getBook('faust-part-1')!.editions)).toBe('original-en')
    expect(isEditionDiscoverable('faust-part-1', getBook('faust-part-1')!.editions[0])).toBe(true)
  })
})

it('withdraws every Danish edition without migrating or deleting its source identity', () => {
 // The one explicit exception (Anders, 2026-10-10) is covered by its own test below.
 // A book removed from the library (removedBooks) is held whole, with no reason of its own (worker.removedBooks.test.ts).
 const danish = BOOKS.filter(book => !isBookRemoved(book.id)).flatMap(book => book.editions.filter(e=>e.language === 'da' && !OFFERED_DANISH_EDITIONS.has(book.id + '/' + e.key)).map(edition=>({book,edition})))
 expect(danish.length).toBeGreaterThan(30)
 for (const key of ['jane-eyre/modern-da','odyssey/modern-da','julius-caesar/modern-da']) expect(danish.some(({book,edition})=>book.id+'/'+edition.key===key),key).toBe(true)
 for (const {book,edition} of danish) {
  expect(edition.key.endsWith('-da')).toBe(true)
  expect(editionHold(book.id,edition.key)?.reason).toContain('Danish editions')
  expect(selectableLabEditions(book.id,book.editions).some(e=>e.key===edition.key)).toBe(false)
  expect(isEditionDiscoverable(book.id,edition)).toBe(false)
  expect(migrateWithheldEdition(book.id,edition.key)).toBe(edition.key)
  const savedPlace = {bookId:book.id,chapterNumber:2,paragraphIndex:7,wordIndex:3,page:4}
  const intent = createReaderHandoffIntent({bookId:book.id,primaryEditionKey:edition.key,savedPlace})
  expect(intent?.primaryEditionKey).toBe(edition.key)
  expect(intent?.savedPlace).toEqual(savedPlace)
 }
})

describe('The offered Danish editions (explicit allowlist)', () => {
 const book = getBook('to-the-lighthouse')!
 const edition = book.editions.find(e => e.key === 'modern-da')!
 it('uses explicit identities, never inferred from the language', () => {
  expect([...OFFERED_DANISH_EDITIONS].sort()).toEqual(['a-little-princess/modern-da', 'adventures-of-sherlock-holmes/modern-da', 'alice-in-wonderland/modern-da', 'antigone/modern-da', 'apology/modern-da', 'arabian-nights/modern-da', 'aristotle-politics/modern-da', 'around-the-world-80-days/modern-da', 'as-you-like-it/modern-da', 'bacchae/modern-da', 'beautiful-stories-from-shakespeare/modern-da', 'beyond-good-and-evil/modern-da', 'candide/modern-da', 'comedy-of-errors/modern-da', 'communist-manifesto/modern-da', 'confessions/modern-da', 'coriolanus/modern-da', 'crime-and-punishment/modern-da', 'crito/modern-da', 'dead-souls/modern-da', 'descartes-meditations/modern-da', 'faust-part-1/modern-da', 'fear-and-trembling/modern-da', 'fear-and-trembling/original-da', 'frankenstein/modern-da', 'frederick-douglass/modern-da', 'genealogy-of-morals/modern-da', 'gilgamesh/modern-da', 'grimms-fairy-tales/modern-da', 'hamlet/modern-da', 'heart-of-darkness/modern-da', 'henry-iv-part-1/modern-da', 'hume-enquiry/modern-da', 'iliad-for-boys-and-girls/modern-da', 'ivan-ilyich/modern-da', 'jekyll-and-hyde/modern-da', 'jerusalem/modern-da', 'jungle-book/modern-da', 'kant-groundwork/modern-da', 'king-lear/modern-da', 'macbeth/modern-da', 'magna-carta/modern-da', 'master-and-margarita/modern-da', 'medea/modern-da', 'meditations/modern-da', 'merry-adventures-of-robin-hood/modern-da', 'middlemarch/modern-da', 'midsummer/modern-da', 'moby-dick/modern-da', 'notes-from-underground/modern-da', 'odyssey-for-boys-and-girls/modern-da', 'oedipus-at-colonus/modern-da', 'oedipus-rex/modern-da', 'on-liberty/modern-da', 'oresteia/modern-da', 'othello/modern-da', 'paradise-lost/modern-da', 'phaedo/modern-da', 'phaedrus/modern-da', 'pinocchio/modern-da', 'poetics/modern-da', 'richard-ii/modern-da', 'romeo-and-juliet/modern-da', 'sense-and-sensibility/modern-da', 'sonnets/modern-da', 'story-of-king-arthur-and-his-knights/modern-da', 'the-aeneid/modern-da', 'the-art-of-war/modern-da', 'the-manual/modern-da', 'the-prince/modern-da', 'the-republic/modern-da', 'the-secret-garden/modern-da', 'the-tempest/modern-da', 'to-the-lighthouse/modern-da', 'twelfth-night/modern-da', 'two-gentlemen-of-verona/modern-da', 'us-founding-documents/modern-da', 'utilitarianism/modern-da', 'vindication-rights-of-woman/modern-da', 'walden/modern-da', 'war-and-peace/modern-da', 'werther/modern-da', 'wind-in-the-willows/modern-da', 'wonder-book-and-tanglewood-tales/modern-da', 'wuthering-heights/modern-da'])
  expect(edition).toMatchObject({ language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false })
  expect(isOfferedDanishEdition('to-the-lighthouse', 'modern-da')).toBe(true)
  // Same book, other Danish keys; same key, other books: still withdrawn.
  expect(editionHold('to-the-lighthouse', 'original-da')?.reason).toContain('Danish editions')
  expect(editionHold('to-the-lighthouse', 'kids-da')?.reason).toContain('Danish editions')
  for (const id of ['jane-eyre', 'odyssey', 'ulysses', 'pride-and-prejudice']) {
   expect(editionHold(id, 'modern-da')?.reason, id).toContain('Danish editions')
   expect(isEditionLanguageOffered(id, { key: 'modern-da', language: 'da' }), id).toBe(false)
   expect(isEditionDiscoverable(id, { key: 'modern-da', language: 'da' }), id).toBe(false)
  }
  expect(isEditionLanguageOffered('to-the-lighthouse', { key: 'modern-en', language: 'en' })).toBe(true)
 })
 it('is not held, is discoverable, selectable and comparable 1:1 with Modern English', () => {
  expect(editionHold('to-the-lighthouse', 'modern-da')).toBeUndefined()
  expect(isEditionDiscoverable('to-the-lighthouse', edition)).toBe(true)
  expect(selectableLabEditions('to-the-lighthouse', book.editions).map(e => e.key)).toEqual(['original-en', 'modern-en', 'modern-da'])
  const picker = getEditionSelectionViewModel('to-the-lighthouse', 'modern-da')!
  expect(picker.selectedEditionKey).toBe('modern-da')
  expect(picker.modernEditions.map(e => e.key)).toEqual(['modern-en', 'modern-da'])
  expect(picker.compareOptions.map(e => e.key)).toEqual(['original-en', 'modern-en'])
  expect(getEditionSelectionViewModel('to-the-lighthouse', 'modern-en')!.compareOptions.map(e => e.key)).toContain('modern-da')
  const savedPlace = { bookId: 'to-the-lighthouse', chapterNumber: 17, paragraphIndex: 7, wordIndex: 3, page: 4 }
  const intent = createReaderHandoffIntent({ bookId: 'to-the-lighthouse', primaryEditionKey: 'modern-da', compareEditionKey: 'modern-en', savedPlace })
  expect(intent).toMatchObject({ primaryEditionKey: 'modern-da', compareEditionKey: 'modern-en', savedPlace })
  const prefs = { ...readLabPrefs(), primaryEdition: 'modern-da', compareEdition: 'modern-en' }
  expect(migrateLabPrefsEditions(prefs, 'to-the-lighthouse')).toBe(prefs)
  expect(migrateWithheldEdition('to-the-lighthouse', 'modern-da')).toBe('modern-da')
 })
 it('never becomes a new-reader default, and has no audio of any kind', () => {
  // The original is the default edition, Compare in Modern English (Anders, 16 Dec 2026).
  expect(defaultPrimaryEditionKey('to-the-lighthouse', book.editions)).toBe('original-en')
  expect(defaultCompareEditionKey('to-the-lighthouse', book.editions, 'original-en', book.year)).toBe('modern-en')
  expect(hasRecordedAudio('to-the-lighthouse', 'modern-da')).toBe(false)
  expect(hasRecordedAudio('to-the-lighthouse', 'modern-en')).toBe(false)
  expect(searchPreReaderBooks('To the Lighthouse').some(b => b.id === 'to-the-lighthouse')).toBe(true)
 })
})

describe("Kierkegaard's Danish original of Fear and Trembling (Anders, 2 Dec 2026)", () => {
 const book = getBook('fear-and-trembling')!
 const original = book.editions.find(e => e.key === 'original-da')!
 it('is offered by its exact identity: readable, selectable and comparable with Modern English', () => {
  expect(original).toMatchObject({ language: 'da', style: 'original', label: 'Original (1843)', aligned: true })
  expect(editionHold('fear-and-trembling', 'original-da')).toBeUndefined()
  expect(isEditionDiscoverable('fear-and-trembling', original)).toBe(true)
  // Another book's Danish original stays withdrawn.
  expect(editionHold('niels-lyhne', 'original-da')?.reason).toContain('Danish editions')
  expect(selectableLabEditions('fear-and-trembling', book.editions).map(e => e.key)).toContain('original-da')
  expect(getEditionSelectionViewModel('fear-and-trembling', 'original-da')!.compareOptions.map(e => e.key)).toContain('modern-en')
  expect(getEditionSelectionViewModel('fear-and-trembling', 'modern-en')!.compareOptions.map(e => e.key)).toContain('original-da')
 })
 it('never becomes a default, and has no recorded audio to ask for', () => {
  expect(defaultPrimaryEditionKey('fear-and-trembling', book.editions)).toBe('modern-en')
  expect(defaultCompareEditionKey('fear-and-trembling', book.editions, 'modern-en', book.year)).toBeUndefined()
  expect(hasRecordedAudio('fear-and-trembling', 'original-da')).toBe(false)
 })
 it('has the 184 paragraphs of the Modern Danish and Modern English editions, chapter by chapter', () => {
  const counts = (key: string) => (JSON.parse(readFileSync(new URL(`../../public/data/editions/fear-and-trembling-${key}.json`, import.meta.url), 'utf8')) as { chapters: { paragraphs: string[] }[] }).chapters.map(c => c.paragraphs.length)
  expect(counts('original-da')).toEqual([4, 15, 14, 35, 29, 22, 61, 4])
  expect(counts('modern-en')).toEqual(counts('original-da'))
  expect(counts('modern-da')).toEqual(counts('original-da'))
 })
})
