import { existsSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BOOKS } from '../data/bookRegistry'
import { COVER_ART_TAG } from '../../public/lab/book-cover.js'
import {
  LAB_COVER_ART_1X_ONLY_BOOK_IDS,
  LAB_COVER_ART_2X_BOOK_IDS,
  LAB_COVER_ART_BOOK_IDS,
  LAB_POPULAR_BOOK_IDS,
  PRE_READER_CATALOGUE,
  labCoverArt,
  serializePreReaderCatalogue,
} from './catalogue'

const publicRoot = resolve(process.cwd(), 'public')

/** A WebP file's [width, height], read from its header. */
function webpSize(file: string): [number, number] {
  const b = readFileSync(file)
  const chunk = b.toString('ascii', 12, 16)
  if (chunk === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]
  if (chunk === 'VP8L') { const bits = b.readUInt32LE(21); return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1] }
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]
}

describe('lab cover art assets', () => {
  it('ships a cover for every published book at 1x, and 2x only where declared, each under the size budget', () => {
    expect(LAB_COVER_ART_BOOK_IDS).toEqual(BOOKS.map(book => book.id))
    for (const id of LAB_COVER_ART_BOOK_IDS) {
      const oneX = resolve(publicRoot, 'covers/v2', `${id}.webp`)
      expect(existsSync(oneX), oneX).toBe(true)
      expect(statSync(oneX).size).toBeLessThan(150 * 1024)
      const twoX = resolve(publicRoot, 'covers/v2', `${id}@2x.webp`)
      expect(existsSync(twoX), twoX).toBe(LAB_COVER_ART_2X_BOOK_IDS.includes(id))
      // The 2x is the approved 1080×1620 cover byte for byte (30 Nov 2026); the largest is 236 KB.
      if (existsSync(twoX)) expect(statSync(twoX).size).toBeLessThan(250 * 1024)
    }
  })

  it('gives every approved cover its 2x, the Conjecture Institute books keeping their 1x-only covers (1 Dec 2026)', () => {
    expect(LAB_COVER_ART_2X_BOOK_IDS).toEqual(BOOKS.map(book => book.id).filter(id => !LAB_COVER_ART_1X_ONLY_BOOK_IDS.includes(id)))
    expect(LAB_COVER_ART_1X_ONLY_BOOK_IDS.every(id => BOOKS.some(book => book.id === id))).toBe(true)
    // Treasure Island is staged (not in BOOKS) but already has its approved cover, ready for publication.
    for (const name of ['treasure-island.webp', 'treasure-island@2x.webp']) expect(existsSync(resolve(publicRoot, 'covers/v2', name)), name).toBe(true)
    // Each 2x is 1080×1620 and each 1x 540×810 (WebP VP8/VP8L/VP8X headers carry the size).
    for (const id of [...LAB_COVER_ART_2X_BOOK_IDS, 'treasure-island']) {
      expect(webpSize(resolve(publicRoot, 'covers/v2', `${id}@2x.webp`)), id).toEqual([1080, 1620])
      expect(webpSize(resolve(publicRoot, 'covers/v2', `${id}.webp`)), id).toEqual([540, 810])
    }
  })

  it('names covers by their version tag everywhere a cover URL is written by hand (COVER_ART_TAG, 1 Dec 2026)', () => {
    for (const file of ['public/lab/modern-english/modern-english.js', 'public/lab/library_2/boot.js', 'public/lab/library_2/initial-cover.js']) {
      const source = readFileSync(resolve(process.cwd(), file), 'utf8')
      const tags = [...source.matchAll(/\.webp\?v=([\w.-]+)/g)].map(m => m[1])
      expect(tags.length, file).toBeGreaterThan(0)
      for (const tag of tags) expect(tag, file).toBe(COVER_ART_TAG)
    }
    expect(readFileSync(resolve(process.cwd(), 'scripts/generate-sitemap.cjs'), 'utf8')).toContain('`/covers/v2/${bookId}.webp?v=${COVER_ART_TAG}`')
  })

  it('gives every published book a link-preview card made from its current cover (brand/20261201, 1 Dec 2026)', () => {
    for (const id of LAB_COVER_ART_BOOK_IDS) expect(existsSync(resolve(publicRoot, 'brand/20261201/books', `${id}.jpg`)), id).toBe(true)
    expect(readFileSync(resolve(process.cwd(), 'src/worker/routes/seo.ts'), 'utf8')).toContain('https://tinct.app/brand/20261201/books/${bookId}.jpg')
  })

  it('attaches art to every published book and gives every book a one-line blurb', () => {
    const withoutArt = PRE_READER_CATALOGUE.books.filter(book => book.art === null).map(book => book.id)
    expect(withoutArt).toEqual([])
    for (const book of PRE_READER_CATALOGUE.books) {
      expect(book.art === null).toBe(!LAB_COVER_ART_BOOK_IDS.includes(book.id))
      if (book.art) {
        expect(book.art.src).toBe(`/covers/v2/${book.id}.webp?v=${COVER_ART_TAG}`)
        expect(book.art.srcSet.startsWith(`${book.art.src} ${LAB_COVER_ART_2X_BOOK_IDS.includes(book.id) ? '540w' : '1x'}`)).toBe(true)
      }
      expect(book.blurb.trim()).not.toBe('')
      expect(book.blurb.length).toBeLessThan(200)
    }
    expect(PRE_READER_CATALOGUE.booksById.get('odyssey')?.blurb).toBe('A long way home, by way of every sea-monster between.')
    expect(labCoverArt('odyssey')?.srcSet).toBe(`/covers/v2/odyssey.webp?v=${COVER_ART_TAG} 540w, /covers/v2/odyssey%402x.webp?v=${COVER_ART_TAG} 1080w`)
    expect(labCoverArt('bible')?.srcSet).toBe(`/covers/v2/bible.webp?v=${COVER_ART_TAG} 540w, /covers/v2/bible%402x.webp?v=${COVER_ART_TAG} 1080w`)
    expect(labCoverArt('lords-of-the-cosmos')?.srcSet).toBe(`/covers/v2/lords-of-the-cosmos.webp?v=${COVER_ART_TAG} 1x`)
    expect(labCoverArt('emma')).toBeNull()
  })

  it('serializes the popular row in shelf order, all published with art', () => {
    const serialized = serializePreReaderCatalogue()
    expect(serialized.popular).toEqual([...LAB_POPULAR_BOOK_IDS])
    expect(serialized.popular).toHaveLength(10)
    for (const id of serialized.popular) {
      const book = PRE_READER_CATALOGUE.booksById.get(id)
      expect(book, id).toBeDefined()
      expect(book?.art, id).not.toBeNull()
    }
    // The opening-ready shelf follows the approved ten-book order.
    expect(serialized.popular).toEqual(["frankenstein","odyssey","jekyll-and-hyde","pride-and-prejudice","meditations","crime-and-punishment","jane-eyre","the-prince","julius-caesar","candide"])
  })
})
