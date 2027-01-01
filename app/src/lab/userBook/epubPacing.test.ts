// @vitest-environment jsdom
/**
 * An EPUB converted in slices (userBookStore.ts slicedPace: the page painting and answering between documents and
 * pictures) is the book converted in one go, byte for byte: the same edition and the same pictures. Progress rises
 * to the spine's documents, then the pictures.
 */
import { describe, expect, it } from 'vitest'
import { makeCommercialEpub, makeEpub, makeEssayEpub, makeFigureEpub, makeNumberedEpub } from '../../../../addbooks/web/test/make-epub.mjs'
import { convertEpub, type EpubConversion } from './epubEdition'
import { LEGACY_EDITION_CONVERTER, USER_EDITION_CONVERTERS } from './userEdition'
import { SLICE_MS, slicedPace } from './userBookStore'

const books: Array<[string, () => Uint8Array]> = [
  ['a plain book', () => makeEpub()],
  ['a book with figures', () => makeFigureEpub()],
  ['a commercial EPUB 3', () => makeCommercialEpub()],
  ['a commercial EPUB 2', () => makeCommercialEpub({ epub2: true })],
  ['an essay collection with a figure', () => makeEssayEpub({ essays: 6, figure: true })],
  ['a numbered book', () => makeNumberedEpub({ chapters: 9 })],
]
const bytes = (made: EpubConversion) => JSON.stringify({ edition: made.edition, images: [...made.images].map(([id, image]) => [id, image.type, [...new Uint8Array(image.data)]]) })
/** A yield to a new task at every chance: the most interleaving the page could bring. */
const everyTime = () => new Promise<void>(resolve => setTimeout(resolve, 0))

describe('an EPUB converted in slices', () => {
  // One test for each book and rule set; each book is made once (making it takes longer than converting it), and each
  // conversion gets its own copy of the bytes.
  const made = new Map<string, Uint8Array>()
  const bookOf = (name: string, make: () => Uint8Array) => { if (!made.has(name)) made.set(name, make()); return made.get(name)!.slice() }
  for (const [name, make] of books) {
    for (const rules of [LEGACY_EDITION_CONVERTER, ...USER_EDITION_CONVERTERS.slice(-3)]) {
      it(`${name}, rules ${rules}: the same edition and pictures as in one go`, async () => {
        const whole = await convertEpub(bookOf(name, make), { rules })
        const progress: Array<{ stage: string; done: number; total: number }> = []
        let paced = 0
        const sliced = await convertEpub(bookOf(name, make), { rules, pace: () => { paced += 1; return everyTime() }, onProgress: p => progress.push(p) })
        expect(bytes(sliced), `${name}, rules ${rules}`).toBe(bytes(whole))
        expect(paced).toBeGreaterThan(1)
        const text = progress.filter(p => p.stage === 'text')
        if (text.length) {
          expect(text.map(p => p.done)).toEqual([...text.map(p => p.done)].sort((a, b) => a - b))
          expect(text[text.length - 1]).toEqual({ stage: 'text', done: text[0].total, total: text[0].total })
        }
      })
    }
  }

  it('yields to the page only once a slice has run its time, and the slice starts again after', async () => {
    let clock = 0, yields = 0
    const g = globalThis as { scheduler?: unknown }
    const before = g.scheduler
    g.scheduler = { yield: async () => { yields += 1 } }
    try {
      const pace = slicedPace(() => clock)
      await pace()
      clock = SLICE_MS - 1
      await pace()
      expect(yields).toBe(0)
      clock = SLICE_MS
      await pace()
      expect(yields).toBe(1)
      clock = 2 * SLICE_MS - 1
      await pace()
      expect(yields).toBe(1)
      clock = 2 * SLICE_MS
      await pace()
      expect(yields).toBe(2)
    } finally { g.scheduler = before }
  })

  it('yields with a message, not a timer, when the browser has no scheduler.yield (a hidden tab slows timers)', async () => {
    const Real = globalThis.MessageChannel
    let made = 0
    globalThis.MessageChannel = class extends Real { constructor() { super(); made += 1 } }
    try {
      let clock = 0
      const pace = slicedPace(() => clock)
      clock = SLICE_MS
      await pace()
      expect(made).toBe(1)
    } finally { globalThis.MessageChannel = Real }
  })
})
