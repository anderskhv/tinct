import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  bibleBookOpeningTitle,
  bibleFallbackSource,
  labHeaderLine,
  loadLabBookSource,
  loadLabChapterList,
  loadLabSource,
  nextLabChapter,
  parseBibleChapterTitle,
  prevLabChapter,
  resetLabBibleManifestCache,
  resetLabThreadsCache,
} from './labSource'
import { paragraphKind, resetParagraphStyles, wordLink } from './labParagraphStyle'
import { figureFor, figureToken, resetFigures } from './labFigures'
import figureFixture from './__fixtures__/figure-edition.json'

afterEach(() => {
  resetLabBibleManifestCache()
  resetParagraphStyles()
  resetFigures()
  vi.unstubAllGlobals()
})

describe('bible chapter identity', () => {
  it('parses Bible book + chapter for the Tinct header line', () => {
    expect(parseBibleChapterTitle('Genesis 1')).toEqual({ book: 'Genesis', chapter: '1' })
    expect(parseBibleChapterTitle('Song of Solomon 2')).toEqual({ book: 'Song of Solomon', chapter: '2' })
    expect(parseBibleChapterTitle('2 Samuel 7')).toEqual({ book: '2 Samuel', chapter: '7' })
    expect(parseBibleChapterTitle('Obadiah')).toEqual({ book: 'Obadiah', chapter: '1' })
    expect(labHeaderLine('Genesis', '1')).toBe('Genesis · 1')
  })

  it('walks the sequential 1189-chapter Bible list', () => {
    const chapters = [
      { number: 1, title: 'Genesis 1' },
      { number: 2, title: 'Genesis 2' },
      { number: 50, title: 'Genesis 50' },
      { number: 51, title: 'Exodus 1' },
      { number: 1189, title: 'Revelation 22' },
    ]
    expect(nextLabChapter(chapters, 1)).toBe(2)
    expect(nextLabChapter(chapters, 50)).toBe(51)
    expect(nextLabChapter(chapters, 1189)).toBeNull()
    expect(prevLabChapter(chapters, 2)).toBe(1)
    expect(prevLabChapter(chapters, 51)).toBe(50)
    expect(prevLabChapter(chapters, 1)).toBeNull()
  })

  it('identifies only chapter 1 as a Bible book opening', () => {
    const chapters = [
      { number: 1, title: 'Genesis 1' },
      { number: 2, title: 'Genesis 2' },
      { number: 51, title: 'Exodus 1' },
    ]
    expect(bibleBookOpeningTitle(chapters, 1)).toBe('Genesis')
    expect(bibleBookOpeningTitle(chapters, 2)).toBeNull()
    expect(bibleBookOpeningTitle(chapters, 51)).toBe('Exodus')
  })
})

describe('loadLabSource', () => {
  it('rejects an audiobook in a different language from the selected text', async () => {
    await expect(loadLabBookSource({
      bookId: 'niels-lyhne',
      primaryEditionKey: 'original-da',
      audioEditionKey: 'original-en',
      chapterNumber: 1,
    })).rejects.toThrow('Invalid audio edition original-en for niels-lyhne')
  })

  it('adapts a selected published book and compare edition without Bible fallback', async () => {
    vi.stubGlobal('__BUILD_VERSION__', 'dev')
    const requested: string[] = []
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      requested.push(url)
      if (url.includes('/api/edition-patches')) return new Response('[]', { status: 200 })
      if (url.includes('odyssey-original-en.json')) {
        return new Response(JSON.stringify({ chapters: [
          { number: 1, title: 'Book 1', paragraphs: ['Tell me, O Muse, of that ingenious hero.'] },
          { number: 2, title: 'Book 2', paragraphs: ['Now when the child of morning appeared.'] },
        ] }), { status: 200 })
      }
      if (url.includes('odyssey-modern-en.json')) {
        return new Response(JSON.stringify({ chapters: [
          { number: 1, title: 'Book 1', paragraphs: ['Tell me about the clever hero.'] },
          { number: 2, title: 'Book 2', paragraphs: ['When morning came.'] },
        ] }), { status: 200 })
      }
      if (url.includes('odyssey-threads.json')) return new Response('{"characters":[]}', { status: 200 })
      if (url.includes('audio-manifest')) return new Response('{}', { status: 404 })
      return new Response('{}', { status: 404 })
    })
    vi.stubGlobal('fetch', fetchMock)

    const source = await loadLabBookSource({
      bookId: 'odyssey',
      primaryEditionKey: 'original-en',
      compareEditionKey: 'modern-en',
      audioEditionKey: 'original-en',
      chapterNumber: 2,
    })

    expect(source.bookId).toBe('odyssey')
    expect(source.bookTitle).toBe('The Odyssey')
    expect(source.chapterNumber).toBe(2)
    expect(source.paragraphs[0]).toContain('child of morning')
    expect(source.compareParagraphs[0]).toContain('morning came')
    expect(requested.some(url => url.includes('bible-'))).toBe(false)
    expect(requested.some(url => url.includes('path=odyssey%2Foriginal-en%2Fch2'))).toBe(true)
  })

  it('on a cold open, fetches the Compare edition only after the main text and hands it over as compareLater', async () => {
    vi.stubGlobal('__BUILD_VERSION__', 'dev')
    const requested: string[] = []
    let releaseCompare: () => void = () => {}
    const compareGate = new Promise<void>(resolve => { releaseCompare = resolve })
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      requested.push(url)
      if (url.includes('/api/edition-patches')) return new Response('[]', { status: 200 })
      if (url.includes('the-awakening-modern-en.json')) {
        return new Response(JSON.stringify({ chapters: [
          { number: 1, title: 'Chapter 1', paragraphs: ['A green and yellow parrot hung in a cage.'] },
        ] }), { status: 200 })
      }
      if (url.includes('the-awakening-original-en.json')) {
        await compareGate
        return new Response(JSON.stringify({ chapters: [
          { number: 1, title: 'Chapter 1', paragraphs: ['A Compare Heading', 'A green and yellow parrot, which hung in a cage outside the door.'], kinds: ['heading', null] },
        ] }), { status: 200 })
      }
      if (url.includes('-threads.json')) return new Response('{"characters":[]}', { status: 200 })
      return new Response('{}', { status: 404 })
    }))
    const source = await loadLabBookSource({
      bookId: 'the-awakening', primaryEditionKey: 'modern-en', compareEditionKey: 'original-en',
      chapterNumber: 1, readingFirst: true, compareAfterFirstPage: true,
    })
    // The page can be laid out while the Compare edition is still on its way.
    expect(source.paragraphs).toEqual(['A green and yellow parrot hung in a cage.'])
    expect(source.compareParagraphs).toEqual([])
    const main = requested.findIndex(url => url.includes('the-awakening-modern-en.json'))
    const compare = requested.findIndex(url => url.includes('the-awakening-original-en.json'))
    expect(main).toBeGreaterThanOrEqual(0)
    expect(compare).toBeGreaterThan(main)
    releaseCompare()
    expect(await source.compareLater).toEqual(['A Compare Heading', 'A green and yellow parrot, which hung in a cage outside the door.'])
    // Prepared like a paired load: the chapter's recorded structure is registered.
    expect(paragraphKind('A Compare Heading')).toBe('heading')
  })

  it('the new reader: with compareWhen the Compare edition is not even asked for until the gate opens', async () => {
    vi.stubGlobal('__BUILD_VERSION__', 'dev')
    const requested: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      requested.push(url)
      if (url.includes('sense-and-sensibility-modern-en.json')) return new Response(JSON.stringify({ chapters: [{ number: 1, title: 'Chapter 1', paragraphs: ['A parrot.'] }] }), { status: 200 })
      if (url.includes('sense-and-sensibility-original-en.json')) return new Response(JSON.stringify({ chapters: [{ number: 1, title: 'Chapter 1', paragraphs: ['A parrot, caged.'] }] }), { status: 200 })
      if (url.includes('-threads.json')) return new Response('{"characters":[]}', { status: 200 })
      return new Response('{}', { status: 404 })
    }))
    let open: () => void = () => {}
    const source = await loadLabBookSource({
      bookId: 'sense-and-sensibility', primaryEditionKey: 'modern-en', compareEditionKey: 'original-en',
      chapterNumber: 1, readingFirst: true, compareAfterFirstPage: true, compareWhen: new Promise<void>(resolve => { open = resolve }),
    })
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(requested.some(url => url.includes('sense-and-sensibility-original-en.json'))).toBe(false)
    open()
    expect(await source.compareLater).toEqual(['A parrot, caged.'])
    expect(requested.some(url => url.includes('sense-and-sensibility-original-en.json'))).toBe(true)
  })

  it('registers the subheadings, list items and links a built-in chapter records, as for a reader’s own book', async () => {
    vi.stubGlobal('__BUILD_VERSION__', 'dev')
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/api/edition-patches')) return new Response('[]', { status: 200 })
      if (url.includes('candide-original-en.json')) {
        return new Response(JSON.stringify({ chapters: [
          { number: 1, title: 'Book 1', paragraphs: ['A Fixture Heading', 'A listed point.', 'See the full text online.'],
            kinds: ['heading', 'item', null], links: [[2, 1, 4, 'https://example.org/candide'], [2, 0, 1, 'javascript:alert(1)']] },
        ] }), { status: 200 })
      }
      if (url.includes('-threads.json')) return new Response('{"characters":[]}', { status: 200 })
      return new Response('{}', { status: 404 })
    }))
    const source = await loadLabBookSource({ bookId: 'candide', primaryEditionKey: 'original-en', chapterNumber: 1, readingFirst: true })
    expect(source.paragraphs).toEqual(['A Fixture Heading', 'A listed point.', 'See the full text online.'])
    expect(paragraphKind('A Fixture Heading')).toBe('heading')
    expect(paragraphKind('A listed point.')).toBe('item')
    expect(wordLink('See the full text online.', 2, 'full')).toMatchObject({ href: 'https://example.org/candide' })
    expect(wordLink('See the full text online.', 0, 'See')).toBeNull()
  })

  it('shows chapter titles in house style however the edition writes them, without rewriting the text', async () => {
    vi.stubGlobal('__BUILD_VERSION__', 'dev')
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/api/edition-patches')) return new Response('[]', { status: 200 })
      if (url.includes('the-art-of-war-original-en.json')) {
        return new Response(JSON.stringify({ chapters: [
          { number: 1, title: 'PRELIMINARY RECKONING', paragraphs: ['Sun Tzu said: The art of war is of vital importance to the State.'] },
          { number: 2, title: 'CHAPTER II.—OPERATIONS OF WAR', paragraphs: ['In the operations of war.'] },
        ], sections: [{ title: 'PART I', chapters: [1, 2] }] }), { status: 200 })
      }
      if (url.includes('-threads.json')) return new Response('{"characters":[]}', { status: 200 })
      return new Response('{}', { status: 404 })
    }))
    const source = await loadLabBookSource({ bookId: 'the-art-of-war', primaryEditionKey: 'original-en', chapterNumber: 2, readingFirst: true })
    expect(source.chapters.map(chapter => [chapter.number, chapter.title])).toEqual([[1, 'Preliminary Reckoning'], [2, 'Chapter 2 — Operations of War']])
    expect([source.chapterTitle, source.chapterLabel, source.headerChapter]).toEqual(Array(3).fill('Chapter 2 — Operations of War'))
    expect(source.sections).toEqual([{ title: 'Part 1', chapters: [1, 2] }])
    expect(source.paragraphs).toEqual(['In the operations of war.'])
    expect((await loadLabChapterList('the-art-of-war', 'original-en')).map(chapter => chapter.title)).toEqual(['Preliminary Reckoning', 'Chapter 2 — Operations of War'])
  })

  it('carries a built-in edition’s figures, as for a reader’s own book (fixture, never published)', async () => {
    vi.stubGlobal('__BUILD_VERSION__', 'dev')
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/api/edition-patches')) return new Response('[]', { status: 200 })
      if (url.includes('the-prince-original-en.json')) return new Response(JSON.stringify(figureFixture), { status: 200 })
      if (url.includes('-threads.json')) return new Response('{"characters":[]}', { status: 200 })
      return new Response('{}', { status: 404 })
    }))
    const source = await loadLabBookSource({ bookId: 'the-prince', primaryEditionKey: 'original-en', chapterNumber: 2, readingFirst: true })
    expect(source.paragraphs[2]).toBe(figureToken('f2'))
    expect(figureFor(source.paragraphs[2])).toMatchObject({ number: 2, large: true, src: '/data/figures/test-fixture/harbour.png' })
    expect(source.figures?.map(figure => [figure.number, figure.chapterNumber, figure.paragraphIndex])).toEqual([[1, 1, 1], [2, 2, 2]])
  })

  it.each([
    ['alice-in-wonderland', 'modern-en', 'original-en'],
    ['confessions', 'modern-en', 'original-en'],
  ])('asks for no Cast file or recorded manifest that %s does not have', async (bookId, primary, compare) => {
    vi.stubGlobal('__BUILD_VERSION__', 'dev')
    const requested: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      requested.push(url)
      if (url.includes('/api/edition-patches')) return new Response('[]', { status: 200 })
      if (url.includes(`${bookId}-${primary}.json`) || url.includes(`${bookId}-${compare}.json`)) {
        return new Response(JSON.stringify({ chapters: [
          { number: 1, title: 'Chapter 1', paragraphs: ['First words.'] },
          { number: 2, title: 'Chapter 2', paragraphs: ['Second words.'] },
        ] }), { status: 200 })
      }
      if (url.includes('-threads.json')) return new Response('{"characters":[]}', { status: 200 })
      if (url.includes('audio-manifest')) return new Response('{"paragraphs":[]}', { status: 200 })
      return new Response('{}', { status: 404 })
    }))

    const source = await loadLabBookSource({ bookId, primaryEditionKey: primary, compareEditionKey: compare, chapterNumber: 2 })

    expect(source.paragraphs[0]).toBe('Second words.')
    expect(source.cast).toEqual([])
    const hasCast = bookId !== 'confessions'
    expect(requested.some(url => url.includes(`${bookId}-threads.json`))).toBe(hasCast)
    const recorded = bookId !== 'alice-in-wonderland'
    expect(requested.some(url => url.includes('audio-manifest'))).toBe(recorded)
  })

  it('loads production Bible Genesis 1 and the chapter list', async () => {
    const manifest = {
      chapters: [
        { number: 1, title: 'Genesis 1', path: 'ch0001.json' },
        { number: 2, title: 'Genesis 2', path: 'ch0002.json' },
      ],
      sections: [
        { title: 'Old Testament', sections: [{ title: 'The Pentateuch', sections: [{ title: 'Genesis', chapters: [1, 2] }] }] },
      ],
    }
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('bible-bsb-en/manifest.json')) {
        return { ok: true, json: async () => manifest }
      }
      if (url.includes('bible-bsb-en/ch0001.json')) {
        return { ok: true, json: async () => ({ number: 1, title: 'Genesis 1', paragraphs: ['In the beginning God created the heaven and the earth.'] }) }
      }
      if (url.includes('bible-web-en/ch0001.json')) {
        return { ok: true, json: async () => ({ paragraphs: ['At the start God made the sky and the land.'] }) }
      }
      if (url.includes('bible-threads.json')) {
        return { ok: true, json: async () => ({ characters: [] }) }
      }
      if (url.includes('audio-manifest')) {
        return { ok: true, json: async () => ({ chapter: 1, paragraphs: [{ paragraph: 0, file: 'p0.mp3', duration: 4 }] }) }
      }
      return { ok: false, json: async () => ({}) }
    })
    vi.stubGlobal('fetch', fetchMock)

    // The Berean Standard Bible streams its narration and has no recorded
    // manifest, so it is never asked for; the KJV recording supplies follow data.
    const streamed = await loadLabSource(1)
    expect(streamed.followParagraphs[0]?.file).toBeUndefined()
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('audio-manifest'))).toBe(false)
    const source = await loadLabSource(1, { audio: 'kjv-en' })
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('path=bible%2Fkjv-en%2Fch1%2Fmanifest.json'))).toBe(true)
    expect(source.bookTitle).toBe('The Bible')
    expect(source.headerBook).toBe('Genesis')
    expect(source.headerChapter).toBe('1')
    expect(source.chapterLabel).toBe('Genesis 1')
    expect(source.chapterNumber).toBe(1)
    expect(source.paragraphs[0]).toContain('In the beginning')
    expect(source.compareParagraphs[0]).toContain('At the start')
    expect(source.chapters).toHaveLength(2)
    expect(source.sections?.[0]?.title).toBe('Old Testament')
    expect(source.followParagraphs[0]?.file).toBe('p0.mp3')
    expect(source.followParagraphs[0]?.words).toBeUndefined()
  })

  it('falls back to Genesis without inventing a new Bible product', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, json: async () => ({}) })))
    const source = await loadLabSource(1)
    expect(source.headerBook).toBe('Genesis')
    expect(source.headerChapter).toBe('1')
    expect(bibleFallbackSource().bookTitle).toBe('The Bible')
  })
})

it('makes reading available without waiting for audio or cast, and only loads Compare when selected', async () => {
  let release!: () => void
  const supporting = new Promise<void>(r => { release = r })
  const requested: string[] = []
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    requested.push(url)
    if (url.includes('threads') || url.includes('audio-manifest')) {
      await supporting
      return new Response('{"characters":[],"paragraphs":[]}', { status: 200 })
    }
    if (url.includes('manifest.json')) return new Response(JSON.stringify({ chapters: [{ number: 645, title: 'Proverbs 17', path: 'ch0645.json' }] }))
    if (url.includes('ch0645.json')) return new Response(JSON.stringify({ paragraphs: ['¹ Better is a dry morsel.'] }))
    return new Response('{}', { status: 404 })
  }))
  const loaded = await loadLabBookSource({ bookId: 'bible', primaryEditionKey: 'kjv-en', chapterNumber: 645, readingFirst: true })
  expect(loaded.paragraphs).toEqual(['¹ Better is a dry morsel.'])
  expect(loaded.supplement).toBeDefined()
  expect(requested.some(url => url.includes('modern-en'))).toBe(false)
  release()
  const extra = await loaded.supplement!()
  expect(extra.followParagraphs.length).toBe(1)
  expect(loaded.paragraphs).toEqual(['¹ Better is a dry morsel.'])
})

it('asks for audio timings and the cast only when the reader asks for them (after its first page)', async () => {
  const requested: string[] = []
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    requested.push(url)
    if (url.includes('threads')) return new Response('{"characters":[]}', { status: 200 })
    if (url.includes('manifest.json')) return new Response(JSON.stringify({ chapters: [{ number: 645, title: 'Proverbs 17', path: 'ch0645.json' }] }))
    if (url.includes('ch0645.json')) return new Response(JSON.stringify({ paragraphs: ['¹ Better is a dry morsel.'] }))
    return new Response('{}', { status: 404 })
  }))
  resetLabThreadsCache()
  const loaded = await loadLabBookSource({ bookId: 'bible', primaryEditionKey: 'kjv-en', chapterNumber: 645, readingFirst: true })
  await new Promise(resolve => setTimeout(resolve, 0))
  expect(requested.some(url => url.includes('threads') || url.includes('audio-manifest'))).toBe(false)
  const first = loaded.supplement!()
  expect(loaded.supplement!()).toBe(first)
  await first
  expect(requested.filter(url => url.includes('threads'))).toHaveLength(1)
})
