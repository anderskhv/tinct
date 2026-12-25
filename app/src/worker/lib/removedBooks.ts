/**
 * Books removed from the library (`removedBooks` in data/editionAvailability.json; Anders, 9 Dec 2026). No reader
 * finds, opens or sees them, and nothing of the reader's own is touched: saved places, highlights and notes stay
 * stored as they are (position sync is never refused here).
 *
 * - A page that would show the book (`/read/<id>` and everything under it, its Danish pages, the bare `/<id>` share
 *   link, and a `?book=<id>` or `?heldBook=<id>` link to the reader, the library, the home page or the old app
 *   entry) answers one 302 to the library, which says the book has left (`?notice=book-left`). Like the other
 *   temporary redirects of a page that is gone (an unknown /nudansk title), it is `no-store` and `noindex`, so search
 *   engines drop the address instead of moving it to the library.
 * - Its text and derived data (editions, chapter packs, characters, onboarding, introductions, primers, prefaces,
 *   recorded audio filed under it) answer 410 Gone.
 * - Requests that name it to the AI, narration, recaps, Catch me up or sharing answer 410; a recap-preparation shelf
 *   is narrowed to the other books.
 *
 * Decided from the request alone (an API body naming a book is parsed, as the country gate does): nothing is read from
 * storage, written, cached or logged.
 */
import { isBookRemoved } from '../../data/editionAvailability'
import {
  BODY_BOOK_ROUTES,
  BOOK_LINK_PATHS,
  QUERY_BOOK_ROUTES,
  audioPathBookId,
  bookIdsInBody,
  contentBookIdForPath,
  gateRecapPreparation,
  jsonBody,
} from './regionGate'
import { corsHeaders } from './responses'

/** Where an old link to a removed book goes: the library, with its one-line notice. */
export const REMOVED_BOOK_DESTINATION = '/library?notice=book-left'
export const REMOVED_BOOK_ERROR = 'book_removed'

/** The 302 to the library for a page of a removed book. */
export function removedBookRedirect(): Response {
  return new Response(null, {
    status: 302,
    headers: { Location: REMOVED_BOOK_DESTINATION, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, noarchive' },
  })
}

/** The 410 for a removed book's data or an API request about it. */
export function removedBookGone(request: Request): Response {
  const headers = new Headers({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, noarchive' })
  if (new URL(request.url).pathname.startsWith('/api/')) for (const [key, value] of Object.entries(corsHeaders(request))) headers.set(key, value)
  return new Response(request.method === 'HEAD' ? null : JSON.stringify({ error: REMOVED_BOOK_ERROR }), { status: 410, headers })
}

/** The removed book a page address opens, or null. */
export function removedBookForPage(url: URL): string | null {
  const content = contentBookIdForPath(url.pathname)
  if (content && isBookRemoved(content) && (url.pathname.startsWith('/read/') || url.pathname.startsWith('/nudansk/'))) return content
  if (BOOK_LINK_PATHS.has(url.pathname)) {
    for (const key of ['book', 'heldBook']) {
      const book = url.searchParams.get(key)?.toLowerCase()
      if (book && isBookRemoved(book)) return book
    }
  }
  // The bare share link (`/<id>`), which otherwise sends the book to the library's hero.
  const bare = url.pathname.match(/^\/([a-z0-9-]+)\/?$/i)?.[1]?.toLowerCase()
  return bare && isBookRemoved(bare) ? bare : null
}

/** The gate: null serves the request as usual; a Response refuses it; a Request serves this narrower one instead. */
export async function removedBookGate(request: Request): Promise<Response | Request | null> {
  const url = new URL(request.url)
  const read = request.method === 'GET' || request.method === 'HEAD'
  if (read) {
    if (removedBookForPage(url)) return removedBookRedirect()
    const content = contentBookIdForPath(url.pathname)
    if (content && isBookRemoved(content)) return removedBookGone(request)
    // Recordings filed under the book (`<book>/<edition>/…`). Content-addressed narration blobs are not looked up:
    // that would read storage for every recording, and their chapter maps are refused below.
    if ((url.pathname === '/api/audio-file' || url.pathname === '/api/audio-manifest') && isBookRemoved(audioPathBookId(url.searchParams.get('path') || ''))) {
      return removedBookGone(request)
    }
  }
  if (QUERY_BOOK_ROUTES.has(url.pathname) && isBookRemoved(url.searchParams.get('bookId'))) return removedBookGone(request)
  if (request.method === 'POST' && BODY_BOOK_ROUTES.has(url.pathname)) {
    if (bookIdsInBody(await jsonBody(request)).some(isBookRemoved)) return removedBookGone(request)
  }
  if (request.method === 'POST' && url.pathname === '/api/recap-preparation') return gateRecapPreparation(request, isBookRemoved, removedBookGone)
  return null
}
