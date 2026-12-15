import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error -- plain browser module shared with the library
import { PAINTED_COVER_IDS, PAINTED_SIZES, coverArtSrc, paintedCoverAt, paintedCoverSources, resolveBookCover } from '../public/lab/book-cover.js'
import { DERIVATIVE_WIDTHS, paintedIds } from '../scripts/build-cover-derivatives.mjs'
import { AVATAR_480_IDS } from './cards/cardViews'
import { labCoverArt } from './preReader/catalogue'

/**
 * Responsive painted covers (2026-10-10). The paintings are 1024 (or 768) px wide and 450-760 KB
 * each; the shelves draw them at 106-212 CSS px, the desk at 150-234, the hero at 184-297. Each
 * surface takes the smallest copy with at least the pixels it draws.
 *
 * Since 1 Dec 2026 no book wears a painting as its cover: the fifteen painted books wear their
 * approved covers/v2 cover (540 px, and its 1080 px @2x), like every other Tinct book. The
 * paintings and their 480 px copies stay for profile pictures (src/social/profileRules.ts,
 * src/cards/cardViews.ts); the cover-only copies (thumbs, 960 px) are in the archive.
 */
const assets = resolve(process.cwd(), 'public/lab/library_2/assets')
const archive = resolve(process.cwd(), 'public/covers/archive-2026-11/library-paintings')
const sharp = createRequire(import.meta.url)('sharp') as (file: string) => { metadata: () => Promise<{ width?: number; height?: number; format?: string }> }
const FORMER_PAINTED = ['frankenstein', 'jekyll-and-hyde', 'candide', 'julius-caesar', 'the-prince', 'meditations', 'jane-eyre', 'odyssey', 'crime-and-punishment', 'pride-and-prejudice', 'to-the-lighthouse', 'iliad', 'the-republic', 'confessions', 'nicomachean-ethics']

describe('painted covers: the derivatives on disk are the ones book-cover.js names', () => {
  it('every painting has its copies, at the widths the sizes table says, as WebP, narrower than the painting', async () => {
    expect(paintedIds()).toEqual([...PAINTED_COVER_IDS])
    for (const id of PAINTED_COVER_IDS) {
      const sizes = PAINTED_SIZES[id] || PAINTED_SIZES.default
      const painting = await sharp(resolve(assets, `${id}.jpg`)).metadata()
      expect(painting.width, `${id} painting width`).toBe(sizes.full)
      // The widths the script would make for this painting: every derivative width below its own.
      expect([...sizes.widths], id).toEqual(DERIVATIVE_WIDTHS.filter(w => w < painting.width!))
      for (const width of sizes.widths) {
        const file = resolve(assets, 'covers', `${id}-${width}.webp`)
        expect(existsSync(file), file).toBe(true)
        const meta = await sharp(file).metadata()
        expect(meta.format).toBe('webp')
        expect(meta.width).toBe(width)
        expect(meta.height).toBe(Math.round(width * painting.height! / painting.width!))
      }
    }
    // No stray copies: a file in assets/covers is a painting's copy, or a profile picture's 480 px source.
    for (const file of readdirSync(resolve(assets, 'covers'))) {
      const avatar = AVATAR_480_IDS.some(id => file === `${id}-480.webp`)
      expect(avatar || PAINTED_COVER_IDS.some((id: string) => file.startsWith(id + '-')), file).toBe(true)
    }
  })

  it('the fifteen former paintings wear the approved cover (1 Dec 2026); their paintings stay for profile pictures', () => {
    expect([...PAINTED_COVER_IDS]).toEqual([])
    for (const id of FORMER_PAINTED) {
      expect(paintedCoverAt(id, 480), id).toBeNull()
      expect(paintedCoverSources(id), id).toBeNull()
      expect(resolveBookCover({ bookId: id, art: labCoverArt(id) }), id).toEqual(labCoverArt(id))
      expect(labCoverArt(id)?.src, id).toBe(coverArtSrc(id))
      // The painting stays (profile pictures are cut from it); its cover-only copies are archived.
      expect(existsSync(resolve(assets, `${id}.jpg`)), id).toBe(true)
      expect(existsSync(resolve(archive, 'thumbs', `${id}.webp`)), id).toBe(true)
    }
    expect(DERIVATIVE_WIDTHS).toEqual([480, 960])
  })

  it('the library\'s starter books wear the approved cover from the first paint, with no title painted over it', async () => {
    // @ts-expect-error -- plain browser modules of the library
    const { books } = await import('../public/lab/library_2/books.js')
    // @ts-expect-error -- plain browser modules of the library
    const { catalogueArt, coverSources } = await import('../public/lab/library_2/cover-assets.js')
    const app = readFileSync(resolve(process.cwd(), 'public/lab/library_2/app.js'), 'utf8')
    expect(app).toContain('for(const book of books){const art=catalogueArt(book.id);book.cover=art.src;book.coverSources=coverSources(book.id,art);}')
    for (const book of books as Array<{ id: string; cover: string; typeset?: boolean }>) {
      expect(book.cover, book.id).toBe(`/covers/v2/${book.id}.webp`)
      // The approved covers carry their own title: the library sets none over them (app.js paintCover `typeset`).
      expect(book.typeset, book.id).toBeUndefined()
      expect(catalogueArt(book.id), book.id).toEqual(labCoverArt(book.id))
      expect(coverSources(book.id, catalogueArt(book.id)).map((s: { width: number }) => s.width), book.id).toEqual([540, 1080])
    }
  })

  it('the srcset names the 1x and the 2x by width, so an <img> with sizes picks by its own width and the screen', () => {
    expect(resolveBookCover({ bookId: 'odyssey', art: labCoverArt('odyssey') })).toEqual({ src: coverArtSrc('odyssey'), srcSet: `${coverArtSrc('odyssey')} 540w, ${coverArtSrc('odyssey', { twoX: true })} 1080w` })
  })
})
