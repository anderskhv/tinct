// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { LabHighlight } from '../labHighlights'
import { textMarkOf, type TextItem } from './ownTextMarksSync'
import { UserBookReader } from './UserBookReader'
import { userBookId } from './userBookId'
import type { UserBookEdition } from './userEdition'
import type { LoadedUserBook } from './userBookStore'

/** A PDF whose text was read again from its pages, opened on a device that marked nothing in it. */
const HEX = 'ab12cd34ef56ab12cd34ef56', OWNER = 'owner-a', FILE = 'a'.repeat(32)
const store = vi.hoisted(() => ({ earlier: vi.fn(), shown: null as null | { place: unknown; unplaced: unknown } }))
vi.mock('../LabApp', () => ({ LabApp: ({ userBook, unplacedNotes }: { userBook: LoadedUserBook; unplacedNotes?: unknown }) => { store.shown = { place: userBook.place, unplaced: unplacedNotes }; return <div data-testid="opened-book" /> } }))
vi.mock('./userBookSource', () => ({ registerUserBook: vi.fn() }))
vi.mock('./userBookStore', async original => ({ ...await original<object>(), userBookOwner: () => 'owner-a', earlierPdfText: store.earlier,
  readOwnedBookMetadata: async () => null, readOwnedBookFileId: async () => 'a'.repeat(32) }))
vi.mock('./ownBookMetadata', () => ({ currentOwnBookMetadata: async () => null, withOwnBookMetadata: (book: unknown) => book }))
vi.mock('./ownAccount', async original => ({ ...await original<object>(), ownBookToken: async () => 'token' }))

const book = (source: 'pdf' | 'ocr', converter: number, paragraphs: string[], pages: number[]): UserBookEdition => ({
  format: 'tinct-user-edition-v1', converter, source, title: 'Own', author: '', language: 'en', droppedImages: 0, chapters: [{ number: 1, title: 'Pages', paragraphs, pages }] })
const before = book('pdf', 10, ['In the harbour all human patience is reduced to waiting for quiet.', 'The storms that sink most ships are waiting for quiet.!®'], [8, 8])
const now = () => book('ocr', 2, ['THE HARBOUR BOOK', 'In the harbour all human patience is reduced to waiting for quiet.', 'The storms that sink most ships are waiting for quiet.17'], [1, 8, 8])
const TWICE: LabHighlight = { id: 'hl-1000-twice1', bookId: userBookId(HEX), editionKey: 'own-en', chapterNumber: 1, paragraphIndex: 1, fromWord: 7, endParagraphIndex: 1, toWord: 10, text: 'waiting for quiet.!®', color: 'gold', updatedAt: 1000 }
const loaded = (edition: UserBookEdition, earlier?: UserBookEdition): LoadedUserBook => ({ hex: HEX, bookId: userBookId(HEX), kind: 'pdf', edition, images: new Map(), place: null, cover: null, ...(earlier ? { earlier } : {}) }) as LoadedUserBook

beforeEach(() => { localStorage.clear(); localStorage.setItem('sb-test-auth-token', JSON.stringify({ user: { id: OWNER } })); store.earlier.mockReset(); store.shown = null; window.history.replaceState(null, '', `/reader?userBook=${HEX}`) })
afterEach(() => { cleanup(); vi.unstubAllGlobals(); localStorage.clear() })

it('a mark the account brings long after the opening is found once its earlier text is made, and listed until then', async () => {
  let answer!: () => void, make!: (edition: UserBookEdition) => void
  const items: TextItem[] = [textMarkOf(TWICE, HEX, before)!], late = new Promise<void>(resolve => { answer = resolve })
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (!String(url).includes('/text-marks/')) return new Response(JSON.stringify({ cards: [], rev: 0, fileId: FILE }))
    await late
    return new Response(JSON.stringify({ marks: items, rev: 1, fileId: FILE }))
  }))
  store.earlier.mockImplementation(() => new Promise(resolve => { make = resolve }))
  render(<UserBookReader hex={HEX} owner={OWNER} sharedReader open={async () => ({ ok: true, book: loaded(now()) })} reconcile={async () => {}} />)
  await waitFor(() => expect(screen.getByTestId('opened-book')).toBeTruthy(), { timeout: 6000 })
  expect(store.earlier).not.toHaveBeenCalled()
  await act(async () => { answer() })
  await waitFor(() => expect(store.earlier).toHaveBeenCalledWith(HEX, OWNER, 10))
  expect(store.shown!.unplaced).toEqual([{ id: TWICE.id, kind: 'highlight', text: TWICE.text }])
  await act(async () => { make(before) })
  await waitFor(() => expect(store.shown!.unplaced).toEqual([]))
  expect(store.earlier).toHaveBeenCalledTimes(1)
}, 15_000)

it('a place that comes from another device while the book opens goes to its words, not to the numbers of the earlier text', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ marks: [], cards: [], rev: 0, fileId: FILE }))))
  const reconcile = async () => { localStorage.setItem(`tinct-addbook:place:${HEX}`, JSON.stringify({ chapterNumber: 1, paragraphIndex: 1, wordIndex: 7, updatedAt: 9000, converter: 10 })) }
  render(<UserBookReader hex={HEX} owner={OWNER} sharedReader open={async () => ({ ok: true, book: loaded(now(), before) })} reconcile={reconcile} />)
  await waitFor(() => expect(screen.getByTestId('opened-book')).toBeTruthy(), { timeout: 6000 })
  expect(store.shown!.place).toMatchObject({ paragraphIndex: 2, wordIndex: 7 })
}, 15_000)

it('a page place from another device, read in a text this device never made, goes to its words', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ marks: [], cards: [], rev: 0, fileId: FILE }))))
  store.earlier.mockResolvedValue(before)
  const reconcile = async () => { localStorage.setItem(`tinct-addbook:pos:pdf:${HEX}`, JSON.stringify({ page: 8, frac: 0, at: 9000, edition: 't', chapterNumber: 1, paragraphIndex: 1, wordIndex: 7, converter: 10 })) }
  render(<UserBookReader hex={HEX} owner={OWNER} sharedReader open={async () => ({ ok: true, book: loaded(now()) })} reconcile={reconcile} />)
  await waitFor(() => expect(screen.getByTestId('opened-book')).toBeTruthy(), { timeout: 6000 })
  expect(store.earlier).toHaveBeenCalledWith(HEX, OWNER, 10)
  expect(store.shown!.place).toMatchObject({ paragraphIndex: 2, wordIndex: 7 })
}, 15_000)
