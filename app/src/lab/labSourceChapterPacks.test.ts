import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * The Bible's loader reads chapter packs (src/data/chapterPacks.ts). Packs are
 * planned per edition by size, so the same chapter sits in differently named
 * packs in two editions: each edition must be read through its own manifest.
 */
const PACKS: Record<string, number> = { 'bsb-en': 10, 'kjv-en': 7 }
const packOf = (editionKey: string, n: number) => `p${String(Math.floor((n - 1) / PACKS[editionKey]) * PACKS[editionKey] + 1).padStart(4, '0')}.json`

function bibleNetwork(requested: string[]) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    requested.push(url)
    const match = url.match(/^\/data\/editions-chapters\/bible-(bsb-en|kjv-en)\/([^?]+)/)
    if (!match) return new Response('{}', { status: 404 })
    const [, editionKey, file] = match
    if (file === 'manifest.json') {
      return Response.json({
        format: 'tinct-edition-chapters-v2', bookId: 'bible', editionKey,
        chapters: Array.from({ length: 50 }, (_, i) => ({ number: i + 1, title: `Genesis ${i + 1}`, pack: packOf(editionKey, i + 1), paragraphCount: 1 })),
        sections: [{ title: 'Genesis', chapters: Array.from({ length: 50 }, (_, i) => i + 1) }],
      })
    }
    const pack = file.match(/^p(\d{4})\.json$/)
    if (!pack) return new Response('{}', { status: 404 })
    const first = Number(pack[1])
    const chapters: Record<string, unknown> = {}
    for (let n = first; n < first + PACKS[editionKey] && n <= 50; n += 1) chapters[String(n)] = { number: n, title: `Genesis ${n}`, paragraphs: [`${editionKey} text of Genesis ${n}`] }
    return Response.json({ format: 'tinct-edition-chapter-pack-v1', bookId: 'bible', editionKey, chapters })
  })
}

describe('the Bible loader reads chapter packs', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.stubGlobal('__BUILD_VERSION__', 'b1')
  })
  afterEach(() => vi.unstubAllGlobals())

  it('reads main and compare text from each edition\'s own pack', async () => {
    const requested: string[] = []
    vi.stubGlobal('fetch', bibleNetwork(requested))
    const { loadLabSource } = await import('./labSource')
    const source = await loadLabSource(12, { primary: 'bsb-en', compare: 'kjv-en', readingFirst: true })
    expect(source.chapterNumber).toBe(12)
    expect(source.paragraphs).toEqual(['bsb-en text of Genesis 12'])
    expect(source.compareParagraphs).toEqual(['kjv-en text of Genesis 12'])
    const texts = requested.filter(url => url.startsWith('/data/editions-chapters/'))
    // Genesis 12 is in BSB's p0011 and KJV's p0008.
    expect(texts).toContain('/data/editions-chapters/bible-bsb-en/p0011.json?v=b1')
    expect(texts).toContain('/data/editions-chapters/bible-kjv-en/p0008.json?v=b1')
    expect(texts.some(url => /\/ch\d{4}\.json/.test(url))).toBe(false)
  })

  it('the next chapter in the same pack needs no request', async () => {
    const requested: string[] = []
    vi.stubGlobal('fetch', bibleNetwork(requested))
    const { loadLabSource } = await import('./labSource')
    await loadLabSource(12, { primary: 'bsb-en', readingFirst: true })
    const before = requested.filter(url => url.startsWith('/data/')).length
    const next = await loadLabSource(13, { primary: 'bsb-en', readingFirst: true })
    expect(next.paragraphs).toEqual(['bsb-en text of Genesis 13'])
    expect(requested.filter(url => url.startsWith('/data/')).length).toBe(before)
  })
})
