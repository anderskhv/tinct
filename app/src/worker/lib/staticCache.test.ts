import { describe, expect, it } from 'vitest'
import { staticCacheControl, withStaticCache } from './staticCache'

const at = (path: string) => new URL(path, 'https://tinct.app')
const js = 'text/javascript; charset=utf-8'

describe('static asset caching (worker/lib/staticCache)', () => {
  it('keeps a content-hashed bundle for a year, immutable', () => {
    expect(staticCacheControl(at('/assets/storage-DVulBx1f.js'), 200, js)).toBe('public, max-age=31536000, immutable')
    expect(staticCacheControl(at('/assets/shared-index-DEwtTf7j.js'), 200, js)).toBe('public, max-age=31536000, immutable')
    expect(staticCacheControl(at('/assets/index-kNGlBG-i.css'), 200, 'text/css')).toBe('public, max-age=31536000, immutable')
  })
  it('keeps the reader\'s head scripts (10 hex of their content hash) for a year, immutable', () => {
    // scripts/readerBootScript.ts names them by the first 10 hex of the sha256; they block the reader's <head>, so a
    // revalidation cost every reader load serial round trips before the book opening could paint (10 Dec 2026).
    const year = 'public, max-age=31536000, immutable'
    expect(staticCacheControl(at('/assets/reader-boot-0f3a9c21be.js'), 200, js)).toBe(year)
    expect(staticCacheControl(at('/assets/reader-opening-7d2e40aa19.js'), 200, js)).toBe(year)
    // Only that exact shape: another length, upper case, or another name keeps the binding's revalidation.
    expect(staticCacheControl(at('/assets/reader-boot-0f3a9c21b.js'), 200, js)).toBeNull()
    expect(staticCacheControl(at('/assets/reader-boot-0F3A9C21BE.js'), 200, js)).toBeNull()
    expect(staticCacheControl(at('/assets/reader-boot.js'), 200, js)).toBeNull()
    expect(staticCacheControl(at('/assets/reader-other-0f3a9c21be.js'), 200, js)).toBeNull()
    expect(staticCacheControl(at('/assets/reader-boot-0f3a9c21be.js'), 304, null)).toBeNull()
  })
  it('keeps the fonts\' stylesheet for a year when the build has tagged it with its content, and the content-named font files for a year', () => {
    expect(staticCacheControl(at('/fonts/tinct-fonts.css?v=3f9a01bc2d'), 200, 'text/css')).toBe('public, max-age=31536000, immutable')
    expect(staticCacheControl(at('/fonts/tinct-fonts.css'), 200, 'text/css')).toBeNull()
    expect(staticCacheControl(at('/fonts/tinct-fonts.css?v=20261210'), 200, 'text/css')).toBeNull()
    expect(staticCacheControl(at('/fonts/other.css?v=3f9a01bc2d'), 200, 'text/css')).toBeNull()
    expect(staticCacheControl(at('/fonts/ec8d65df-SlGWmQSNjdsmc35JDF1K5GRweDs1ZyHKpWg.woff2'), 200, 'font/woff2')).toBe('public, max-age=31536000, immutable')
    expect(staticCacheControl(at('/fonts/inter-variable.woff2'), 200, 'font/woff2')).toBeNull()
    expect(staticCacheControl(at('/fonts/inter-OFL.txt'), 200, 'text/plain')).toBeNull()
  })
  it('keeps the 2× covers the book opening draws for a day, like the 1× ones', () => {
    const day = 'public, max-age=86400, stale-while-revalidate=604800'
    expect(staticCacheControl(at('/covers/v2/frankenstein@2x.webp'), 200, 'image/webp')).toBe(day)
    expect(staticCacheControl(at('/covers/v2/anna-karenina@2x.webp'), 200, 'image/webp')).toBe(day)
    expect(staticCacheControl(at('/lab/library_2/assets/covers/emma@2x.webp'), 200, 'image/webp')).toBe(day)
    // The address the static assets redirect `@` to and serve the file at (production, 11 Dec 2026).
    expect(staticCacheControl(at('/covers/v2/frankenstein%402x.webp'), 200, 'image/webp')).toBe(day)
    expect(staticCacheControl(at('/lab/library_2/assets/covers/emma%402x.webp'), 200, 'image/webp')).toBe(day)
    expect(staticCacheControl(at('/covers/v2/frankenstein%2F..%2Fx.webp'), 200, 'image/webp')).toBeNull()
  })
  it('keeps the reading pages\' content-tagged stylesheet and scripts for a year, immutable', () => {
    const year = 'public, max-age=31536000, immutable'
    expect(staticCacheControl(at('/read/chapter-page.css?v=3f9a01bc2d'), 200, 'text/css')).toBe(year)
    expect(staticCacheControl(at('/read/scene-page.js?v=0123456789'), 200, js)).toBe(year)
    expect(staticCacheControl(at('/read/scene-layout.js?v=abcdef0123'), 200, js)).toBe(year)
    expect(staticCacheControl(at('/read/landing.js?v=0a1b2c3d4e'), 200, js)).toBe(year)
    // Only the build's tag (10 hex of the content hash): untagged, hand-tagged or other /read files keep revalidating.
    expect(staticCacheControl(at('/read/chapter-page.css'), 200, 'text/css')).toBeNull()
    expect(staticCacheControl(at('/read/chapter-page.css?v=20261202'), 200, 'text/css')).toBeNull()
    expect(staticCacheControl(at('/read/chapter-page.css?v=3F9A01BC2D'), 200, 'text/css')).toBeNull()
    expect(staticCacheControl(at('/read/other.css?v=3f9a01bc2d'), 200, 'text/css')).toBeNull()
    expect(staticCacheControl(at('/read/hamlet/chapter-page.css?v=3f9a01bc2d'), 200, 'text/css')).toBeNull()
    expect(staticCacheControl(at('/read/chapter-page.css?v=3f9a01bc2d'), 304, null)).toBeNull()
  })
  it('reuses a cache-tagged library or lab file for a day and refreshes it in the background for a week', () => {
    const day = 'public, max-age=86400, stale-while-revalidate=604800'
    expect(staticCacheControl(at('/lab/library_2/app.js?v=20261014talkwake'), 200, js)).toBe(day)
    expect(staticCacheControl(at('/lab/library_2/styles.css?v=20261014talkwake'), 200, 'text/css')).toBe(day)
    expect(staticCacheControl(at('/lab/book-cover.js?v=20261009owncover'), 200, js)).toBe(day)
    expect(staticCacheControl(at('/lab/addbook/js/search.js?v=20261009rel10'), 200, js)).toBe(day)
    expect(staticCacheControl(at('/omarchy/experience.js?v=20261005h1'), 200, js)).toBe(day)
  })
  it('leaves an untagged fixed-name module to revalidate: it changes with every build', () => {
    expect(staticCacheControl(at('/lab/account-cards.js'), 200, js)).toBeNull()
    expect(staticCacheControl(at('/lab/library-2-reading.js'), 200, js)).toBeNull()
    expect(staticCacheControl(at('/lab/native-books.js'), 200, js)).toBeNull()
    expect(staticCacheControl(at('/lab/catalogue.json'), 200, 'application/json')).toBeNull()
    // Tagged or not: JSON is data and keeps revalidating (the catalogue changes with every book release).
    expect(staticCacheControl(at('/lab/catalogue.json?v=20260912-withheld-1'), 200, 'application/json')).toBeNull()
    expect(staticCacheControl(at('/lab/library_2/app.js?v='), 200, js)).toBeNull()
    expect(staticCacheControl(at('/lab/library_2/app.js?v=a%20b'), 200, js)).toBeNull()
  })
  it('keeps cover paintings and scene images for a day', () => {
    const day = 'public, max-age=86400, stale-while-revalidate=604800'
    expect(staticCacheControl(at('/covers/v2/frankenstein.webp'), 200, 'image/webp')).toBe(day)
    expect(staticCacheControl(at('/lab/library_2/assets/table-afternoon-phone.jpg'), 200, 'image/jpeg')).toBe(day)
    expect(staticCacheControl(at('/lab/library_2/assets/spines/spine-green.jpg'), 200, 'image/jpeg')).toBe(day)
    expect(staticCacheControl(at('/lab/library_2/shelf-study/library-wall.jpg'), 200, 'image/jpeg')).toBe(day)
  })
  it('never touches HTML, non-200 answers or other paths', () => {
    expect(staticCacheControl(at('/lab/library_2/'), 200, 'text/html; charset=utf-8')).toBeNull()
    expect(staticCacheControl(at('/assets/storage-DVulBx1f.js'), 304, null)).toBeNull()
    expect(staticCacheControl(at('/assets/storage-DVulBx1f.js'), 404, 'text/plain')).toBeNull()
    expect(staticCacheControl(at('/api/public-books/pd-pg-1080/cover'), 200, 'image/png')).toBeNull()
    expect(staticCacheControl(at('/data/editions/frankenstein.json'), 200, 'application/json')).toBeNull()
    expect(staticCacheControl(at('/sw.js'), 200, js)).toBeNull()
  })
  it('withStaticCache rewrites only the header, and returns the same response when no policy applies', async () => {
    const hashed = withStaticCache(at('/assets/storage-DVulBx1f.js'), new Response('x', { status: 200, headers: { 'content-type': js, 'cache-control': 'public, max-age=0, must-revalidate', etag: '"a"' } }))
    expect(hashed.headers.get('cache-control')).toBe('public, max-age=31536000, immutable')
    expect(hashed.headers.get('etag')).toBe('"a"')
    expect(await hashed.text()).toBe('x')
    const conditional = new Response(null, { status: 304, headers: { etag: '"a"' } })
    expect(withStaticCache(at('/assets/storage-DVulBx1f.js'), conditional)).toBe(conditional)
  })
})
