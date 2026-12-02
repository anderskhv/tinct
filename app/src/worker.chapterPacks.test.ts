import { beforeEach, describe, expect, it } from 'vitest'
import { createBookRetrieval, resetBookRetrievalCache } from './worker/lib/bookRetrieval'
import { legacyChapterBody, legacyChapterRequest } from './worker/lib/legacyChapterFile'

/** Static assets as the build serves them: a v2 manifest and packs of ten chapters (p0001 holds 1-10). */
function packedAssets(total: number) {
  const fetches: string[] = []
  const packOf = (n: number) => `p${String(Math.floor((n - 1) / 10) * 10 + 1).padStart(4, '0')}.json`
  const assets = {
    fetch: async (request: Request) => {
      const path = new URL(request.url).pathname
      fetches.push(path)
      const match = path.match(/^\/data\/editions-chapters\/(bible-kjv-en)\/(.+)$/)
      if (!match) return new Response('nope', { status: 404 })
      if (match[2] === 'manifest.json') {
        return Response.json({
          format: 'tinct-edition-chapters-v2', bookId: 'bible', editionKey: 'kjv-en',
          chapters: Array.from({ length: total }, (_, i) => ({ number: i + 1, title: `Chapter ${i + 1}`, pack: packOf(i + 1) })),
        })
      }
      const pack = match[2].match(/^p(\d{4})\.json$/)
      if (!pack) return new Response('nope', { status: 404 })
      const first = Number(pack[1])
      const chapters: Record<string, unknown> = {}
      for (let n = first; n < first + 10 && n <= total; n += 1) chapters[String(n)] = { number: n, title: `Chapter ${n}`, paragraphs: [`Text of chapter ${n}.`] }
      return Response.json({ format: 'tinct-edition-chapter-pack-v1', bookId: 'bible', editionKey: 'kjv-en', chapters })
    },
  }
  return { assets, fetches }
}

describe('book retrieval reads chapter packs', () => {
  beforeEach(() => resetBookRetrievalCache())

  it('reads a chapter from its pack, and its neighbours with no further asset request', async () => {
    const { assets, fetches } = packedAssets(40)
    const retrieval = createBookRetrieval({ assets, origin: 'https://tinct.app', book: { bookId: 'bible', editionKey: 'kjv-en', chapterNumber: 15 } })
    expect(await retrieval.chapterText(15)).toEqual({ number: 15, title: 'Chapter 15', paragraphs: ['Text of chapter 15.'] })
    expect(await retrieval.chapterText(14)).toEqual({ number: 14, title: 'Chapter 14', paragraphs: ['Text of chapter 14.'] })
    expect(fetches).toEqual(['/data/editions-chapters/bible-kjv-en/manifest.json', '/data/editions-chapters/bible-kjv-en/p0011.json'])
    const several = await retrieval.chaptersText([9, 10, 11, 21])
    expect(several.map(chapter => chapter?.number)).toEqual([9, 10, 11, 21])
    expect(fetches.slice(2)).toEqual(['/data/editions-chapters/bible-kjv-en/p0001.json', '/data/editions-chapters/bible-kjv-en/p0021.json'])
  })

  it('a search across packs spends one asset request per pack', async () => {
    const { assets, fetches } = packedAssets(40)
    const retrieval = createBookRetrieval({ assets, origin: 'https://tinct.app', book: { bookId: 'bible', editionKey: 'kjv-en', chapterNumber: 1 } })
    const outcome = await retrieval.findInBook({ query: 'chapter 37' })
    expect(outcome.isError).toBeFalsy()
    expect(outcome.content).toContain('37')
    const packs = fetches.filter(path => /\/p\d{4}\.json$/.test(path))
    expect(new Set(packs).size).toBe(packs.length)
    expect(packs.length).toBeLessThanOrEqual(4)
  })
})

describe('per-chapter files from before chapter packs', () => {
  it('recognises only an edition chapter file name', () => {
    expect(legacyChapterRequest('/data/editions-chapters/bible-kjv-en/ch1189.json')).toEqual({ edition: 'bible-kjv-en', chapterNumber: 1189 })
    expect(legacyChapterRequest('/data/editions-chapters/bible-kjv-en/p0001.json')).toBeNull()
    expect(legacyChapterRequest('/data/editions-chapters/bible-kjv-en/manifest.json')).toBeNull()
    expect(legacyChapterRequest('/data/editions-chapters/../ch0001.json')).toBeNull()
    expect(legacyChapterRequest('/data/editions-chapters/bible-kjv-en/ch0000.json')).toBeNull()
  })

  it('the Worker serves an old chapter file URL from its pack (an open tab or app on an older bundle)', async () => {
    const { handleSeoAndStaticRequest } = await import('./worker/routes/seo')
    const { assets, fetches } = packedAssets(40)
    const ctx = { waitUntil() {} } as unknown as ExecutionContext
    const response = await handleSeoAndStaticRequest(new Request('https://tinct.app/data/editions-chapters/bible-kjv-en/ch0012.json?v=old'), { ASSETS: assets }, ctx)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ number: 12, title: 'Chapter 12', paragraphs: ['Text of chapter 12.'] })
    expect(fetches).toEqual([
      '/data/editions-chapters/bible-kjv-en/ch0012.json',
      '/data/editions-chapters/bible-kjv-en/manifest.json',
      '/data/editions-chapters/bible-kjv-en/p0011.json',
    ])
    // A chapter no manifest lists stays a 404.
    const missing = await handleSeoAndStaticRequest(new Request('https://tinct.app/data/editions-chapters/bible-kjv-en/ch0099.json'), { ASSETS: assets }, ctx)
    expect(missing.status).toBe(404)
  })

  it('answers an old chapter file from the pack that holds it', async () => {
    const { assets, fetches } = packedAssets(40)
    const body = await legacyChapterBody(assets, 'https://tinct.app', 'bible-kjv-en', 23)
    expect(JSON.parse(body!)).toEqual({ number: 23, title: 'Chapter 23', paragraphs: ['Text of chapter 23.'] })
    expect(fetches).toEqual(['/data/editions-chapters/bible-kjv-en/manifest.json', '/data/editions-chapters/bible-kjv-en/p0021.json'])
    expect(await legacyChapterBody(assets, 'https://tinct.app', 'bible-kjv-en', 41)).toBeNull()
    expect(await legacyChapterBody(assets, 'https://tinct.app', 'bible-web-en', 1)).toBeNull()
  })
})
