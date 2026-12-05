import { registerNativeChapterShards } from '../data/editionLoader'
import { registerPlugin } from '@capacitor/core'
import { BOOKS } from '../data/bookRegistry'
import { PRE_READER_CATALOGUE, LAB_COVER_ART_BOOK_IDS, type PreReaderBookViewModel, type SerializablePreReaderCatalogue } from '../preReader/catalogue'
import type { Book } from '../types'
import { isNativeCapacitor } from './nativePlatform'
import { isEditionLanguageOffered } from '../data/editionAvailability'

type Entry = { id: string; revision: string; bytes: number; shardedEditions?: string[]; book: Book; view: PreReaderBookViewModel }
type Snapshot = { schema: 1; books: Entry[]; catalogue: SerializablePreReaderCatalogue; ready: string[]; readyEditions?: Record<string, string[]> }
interface NativeBooksPlugin {
  snapshot(): Promise<Snapshot>
  refresh(): Promise<Snapshot>
  download(input: { bookId: string }): Promise<Snapshot>
  cancel(): Promise<void>
  addListener(event: 'progress', handler: (value: { bookId: string; bytes: number; total: number }) => void): Promise<{ remove(): Promise<void> }>
}
const store = registerPlugin<NativeBooksPlugin>('NativeBooks')
let snapshot: Snapshot | null = null
let initialization: Promise<void> | null = null
let refresh: Promise<Snapshot> | null = null
const downloads = new Map<string, Promise<void>>()

export function applyNativeBookCatalogue(value: Snapshot): void {
  if (value.schema !== 1 || !Array.isArray(value.books) || !Array.isArray(value.catalogue?.books)) throw new Error('This library requires a newer app.')
  for (const entry of value.books) {
    if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(entry.id) || entry.book.id !== entry.id || entry.view.id !== entry.id
      || !Array.isArray(entry.book.editions) || entry.book.editions.some(edition => !isEditionLanguageOffered(entry.id, edition))) throw new Error('Unsupported library entry.')
  }
  registerNativeChapterShards(value.books.flatMap(entry => entry.shardedEditions ?? []))
  const byId = PRE_READER_CATALOGUE.booksById as Map<string, PreReaderBookViewModel>
  for (const entry of value.books) {
    const existing = BOOKS.find(book => book.id === entry.id)
    if (existing) Object.assign(existing, entry.book)
    else BOOKS.push(entry.book)
    const oldView = byId.get(entry.id)
    if (oldView) Object.assign(oldView, entry.view)
    else { PRE_READER_CATALOGUE.books.push(entry.view); byId.set(entry.id, entry.view) }
    if (!LAB_COVER_ART_BOOK_IDS.includes(entry.id)) (LAB_COVER_ART_BOOK_IDS as string[]).push(entry.id)
  }
  PRE_READER_CATALOGUE.houses = value.catalogue.houses.map(house => ({
    ...house,
    shelves: house.shelves.map(shelf => ({ ...shelf, books: shelf.bookIds.flatMap(id => byId.get(id) ? [byId.get(id)!] : []) })),
  }))
  snapshot = value
  announce()
}
export function initializeNativeBooks(): Promise<void> {
  if (!isNativeCapacitor()) return Promise.resolve()
  initialization ??= store.snapshot().then(applyNativeBookCatalogue).catch(error => { initialization = null; throw error })
  return initialization
}
export async function nativeLibraryCatalogue(): Promise<SerializablePreReaderCatalogue | null> {
  if (!isNativeCapacitor()) return null
  await initializeNativeBooks()
  if (navigator.onLine) {
    refresh ??= store.refresh().finally(() => { refresh = null })
    // Offline and slow networks must not hold the local library hostage.
    const newer = await Promise.race([refresh.catch(() => null), new Promise<null>(resolve => setTimeout(() => resolve(null), 1200))])
    if (newer) applyNativeBookCatalogue(newer)
  }
  return snapshot!.catalogue
}
function nativeBookReady(bookId: string, editions: string[]): boolean {
  if (!snapshot?.ready.includes(bookId)) return false
  const installed = snapshot.readyEditions?.[bookId] ?? snapshot.books.find(book => book.id === bookId)?.book.editions.map(edition => edition.key) ?? []
  return editions.every(key => installed.includes(key))
}

/** The book's catalogue entry, refreshed from tinct.app when this app has not seen the book yet. */
async function nativeBookEntry(bookId: string): Promise<Entry> {
  await initializeNativeBooks()
  let entry = snapshot!.books.find(book => book.id === bookId)
  if (!entry) { applyNativeBookCatalogue(await store.refresh()); entry = snapshot!.books.find(book => book.id === bookId) }
  if (!entry) throw new Error('This book is not available in this app yet.')
  return entry
}

function startNativeDownload(bookId: string): Promise<void> {
  const running = downloads.get(bookId)
  if (running) return running
  const job = store.download({ bookId }).then(applyNativeBookCatalogue).finally(() => { downloads.delete(bookId); progress.delete(bookId); announce() })
  downloads.set(bookId, job)
  announce()
  return job
}

/**
 * Book settings on Android (round 8, Anders on 1.12c: "Make available offline" showed a label and nothing else). The
 * app saves books itself (openNativeBook), not through the browser's offline cache, so the row shows that download:
 * saved, downloading (bytes of total), or not yet (a tap starts it).
 */
export type NativeOfflineState = { kind: 'saved' } | { kind: 'saving'; done: number; total: number } | { kind: 'idle' }
const progress = new Map<string, { done: number; total: number }>()
const watchers = new Set<() => void>()
let progressListening = false
function announce(): void { for (const watcher of watchers) watcher() }
export function nativeBookOfflineState(bookId: string, editions: string[] = []): NativeOfflineState {
  if (nativeBookReady(bookId, editions)) return { kind: 'saved' }
  if (downloads.has(bookId)) return { kind: 'saving', ...(progress.get(bookId) ?? { done: 0, total: 0 }) }
  return { kind: 'idle' }
}
/** Called whenever a book's download starts, moves on or ends; returns the unsubscribe. */
export function watchNativeBooks(watcher: () => void): () => void {
  watchers.add(watcher)
  if (!progressListening && isNativeCapacitor()) {
    progressListening = true
    void store.addListener('progress', value => { progress.set(value.bookId, { done: value.bytes, total: value.total }); announce() })
      .catch(() => { progressListening = false })
  }
  void initializeNativeBooks().then(announce, () => {})
  return () => { watchers.delete(watcher) }
}
/** The row's tap: download now (the same download reading starts). */
export async function downloadNativeBook(bookId: string): Promise<void> {
  if (!isNativeCapacitor()) return
  await nativeBookEntry(bookId)
  await startNativeDownload(bookId)
}

/** Downloads the book (and the given editions) for offline reading, and waits until it is installed. */
export async function ensureNativeBook(bookId: string, editions: string[] = []): Promise<void> {
  if (!isNativeCapacitor()) return
  await initializeNativeBooks()
  if (nativeBookReady(bookId, editions)) return
  await nativeBookEntry(bookId)
  await downloads.get(bookId)?.catch(() => {})
  if (nativeBookReady(bookId, editions)) return
  await startNativeDownload(bookId)
}

/**
 * The library knows the book (its introduction and edition choice), with nothing downloaded yet: a book downloads
 * once reading starts (openNativeBook).
 */
export async function knowNativeBook(bookId: string): Promise<void> {
  if (!isNativeCapacitor()) return
  await initializeNativeBooks()
  if (snapshot?.ready.includes(bookId)) return
  await nativeBookEntry(bookId)
}

/**
 * Reading starts: the book opens at once and downloads in the background for offline reading (Anders, 30 Nov 2026:
 * "all books you read should be downloaded automatically when you open them"). Until it is installed its text is
 * read from tinct.app (MainActivity.java, NativeBooksStore.remote), so nobody waits on a download.
 */
export async function openNativeBook(bookId: string, editions: string[] = []): Promise<void> {
  if (!isNativeCapacitor()) return
  await initializeNativeBooks()
  if (nativeBookReady(bookId, editions)) return
  await nativeBookEntry(bookId)
  if (!downloads.has(bookId)) startNativeDownload(bookId).catch(error => console.warn('Tinct: ' + bookId + ' did not finish downloading; it will try again next time it opens.', error))
}

if (typeof window !== 'undefined') {
  ;(window as Window & { __tinctNativeBooks?: unknown }).__tinctNativeBooks = { catalogue: nativeLibraryCatalogue, ensure: ensureNativeBook, open: openNativeBook, know: knowNativeBook, initialize: initializeNativeBooks }
}
