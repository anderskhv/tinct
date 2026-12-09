/**
 * Readable links for added books (Anders, 9 Dec 2026): `/read/<slug>`, the slug made once from the
 * catalogue title when the book is added (public/lab/public-books.js publicBookSlugCandidates) and
 * never changed after, even if the catalogue's title changes.
 *
 * The slug lives in two places in R2, beside the book's other records:
 *   public-books/<bookId>/meta.json  entry.slug, and the same entry in public-books/index.json
 *   public-books/slugs/<slug>.json   { bookId }: the pointer `/read/<slug>` resolves through
 *
 * A pointer is written only if none exists (R2's conditional put), so two books can never hold one
 * slug, and a book that finds its own pointer (an earlier run cut short) takes it again: making a
 * slug is safe to repeat. Registry ids (`/read/pride-and-prejudice`) are never taken.
 *
 * Added books are not search pages: the redirects that use these slugs carry noindex, and the
 * sitemap and llms*.txt are built from the registry only (docs/cmo-memory.md, the allowlist).
 */
import { ALL_BOOKS } from '../../data/bookRegistry'
import { GENERATED_BOOK_META } from '../../data/bookMetaGenerated'
import { TEMPORARY_EDITION_HOLDS } from '../../data/editionAvailability'
import { RESERVED_READ_SLUGS, isPublicBookId, publicBookSlugCandidates, usablePublicBookSlug, type SlugBook } from '../../../public/lab/public-books.js'

export const SLUG_PREFIX = 'public-books/slugs/'
export const slugKey = (slug: string) => `${SLUG_PREFIX}${slug}.json`

/** Every registry book's /read/ slug (its id), held books included, and the reserved words. */
export const REGISTRY_SLUGS: ReadonlySet<string> = new Set([
  ...ALL_BOOKS.map(book => book.id),
  ...Object.keys(GENERATED_BOOK_META),
  ...Object.keys(TEMPORARY_EDITION_HOLDS).map(identity => identity.split('/')[0]),
  ...RESERVED_READ_SLUGS,
])

type SlugPointer = { bookId: string }

async function readPointer(bucket: R2Bucket, slug: string): Promise<SlugPointer | null> {
  const object = await bucket.get(slugKey(slug))
  if (!object) return null
  try {
    const pointer = JSON.parse(await new Response(object.body).text()) as SlugPointer
    return isPublicBookId(pointer?.bookId) ? pointer : null
  } catch {
    return null
  }
}

/**
 * The link a page shows for a book: `/read/<slug>` for an added book with one, else `/read/<id>`.
 * A slug a registry book took later is never used (the registry book answers that address).
 */
export function bookReadPath(book: { id: string; slug?: string | null }): string {
  return isPublicBookId(book.id) && usablePublicBookSlug(book.slug) && !REGISTRY_SLUGS.has(book.slug) ? `/read/${book.slug}` : `/read/${book.id}`
}

/** The added book `/read/<slug>` names, or null (not a slug, a registry id, or no such pointer). */
export async function resolvePublicBookSlug(bucket: R2Bucket, slug: string): Promise<string | null> {
  if (!usablePublicBookSlug(slug) || REGISTRY_SLUGS.has(slug)) return null
  return (await readPointer(bucket, slug))?.bookId ?? null
}

/**
 * Reserves the book's slug: its first candidate that is no registry id and has no pointer, or
 * whose pointer is already this book's. Throws when every candidate is taken (never seen: twenty suffixes).
 */
export async function reservePublicBookSlug(bucket: R2Bucket, book: SlugBook): Promise<string> {
  for (const slug of publicBookSlugCandidates(book)) {
    if (!usablePublicBookSlug(slug) || REGISTRY_SLUGS.has(slug)) continue
    const body = JSON.stringify({ bookId: book.id } satisfies SlugPointer)
    const put = await bucket.put(slugKey(slug), body, { httpMetadata: { contentType: 'application/json' }, onlyIf: { etagDoesNotMatch: '*' } })
    if (put) return slug
    if ((await readPointer(bucket, slug))?.bookId === book.id) return slug
  }
  throw new Error('no free slug')
}

/** Every stored pointer, slug → book, for a dry run. */
export async function listSlugPointers(bucket: R2Bucket): Promise<Map<string, string>> {
  const out = new Map<string, string>()
  let cursor: string | undefined
  for (let page = 0; page < 100; page++) {
    const listing = await bucket.list({ prefix: SLUG_PREFIX, limit: 1000, ...(cursor ? { cursor } : {}) })
    for (const object of listing.objects) {
      const slug = object.key.slice(SLUG_PREFIX.length).replace(/\.json$/, '')
      const pointer = await readPointer(bucket, slug)
      if (pointer) out.set(slug, pointer.bookId)
    }
    if (!listing.truncated) break
    cursor = (listing as { cursor?: string }).cursor
  }
  return out
}
