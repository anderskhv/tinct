import fs from 'fs'
import os from 'os'
import path from 'path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  CHAPTER_PACK_TARGET_BYTES,
  chapterFileOf,
  chapterFromFile,
  isChapterManifestFormat,
  legacyChapterFile,
  manifestChapterFiles,
} from './chapterPacks'
import { packAllEditions, packEditionDirectory, planChapterPacks, writePackedEditions } from '../../scripts/chapter-packs'

const PUBLIC = path.resolve(__dirname, '../../public')
const SOURCE = path.join(PUBLIC, 'data/editions-chapters')

describe('chapter pack format', () => {
  it('names the file for a v1 entry, a v2 entry and a bare chapter number', () => {
    expect(chapterFileOf({ number: 7, path: 'ch0007.json' })).toBe('ch0007.json')
    expect(chapterFileOf({ number: 7, pack: 'p0005.json' })).toBe('p0005.json')
    expect(chapterFileOf({ number: 7 })).toBe(legacyChapterFile(7))
    expect(legacyChapterFile(1189)).toBe('ch1189.json')
    // A manifest names files beside it, never elsewhere.
    expect(chapterFileOf({ number: 7, pack: '../secret.json' })).toBe('ch0007.json')
    expect(chapterFileOf({ number: 7, pack: 'sub/p0005.json' })).toBe('ch0007.json')
  })

  it('takes a chapter out of a pack, or reads a v1 file as the chapter itself', () => {
    const pack = { format: 'tinct-edition-chapter-pack-v1', chapters: { 5: { paragraphs: ['five'] }, 6: { paragraphs: ['six'] } } }
    expect(chapterFromFile(pack, 6)).toEqual({ paragraphs: ['six'] })
    expect(chapterFromFile(pack, 7)).toBeNull()
    expect(chapterFromFile({ paragraphs: ['v1'] }, 7)).toEqual({ paragraphs: ['v1'] })
    expect(chapterFromFile(null, 7)).toBeNull()
  })

  it('accepts both manifest formats and lists each pack once', () => {
    expect(isChapterManifestFormat('tinct-edition-chapters-v1')).toBe(true)
    expect(isChapterManifestFormat('tinct-edition-chapters-v2')).toBe(true)
    expect(isChapterManifestFormat('tinct-edition-chapters-v3')).toBe(false)
    expect(manifestChapterFiles([{ number: 1, pack: 'p0001.json' }, { number: 2, pack: 'p0001.json' }, { number: 3, pack: 'p0003.json' }]))
      .toEqual(['p0001.json', 'p0003.json'])
  })
})

describe('the build packs chapters (scripts/chapter-packs.ts)', () => {
  it('groups consecutive chapters up to the target and starts a section on a fresh pack once half full', () => {
    const chapters = [1, 2, 3, 4, 5, 6].map(number => ({ number, bytes: 40, group: number <= 4 ? 'a' : 'b' }))
    expect(planChapterPacks(chapters, 100)).toEqual([[1, 2], [3, 4], [5, 6]])
    expect(planChapterPacks([{ number: 1, bytes: 30, group: 'a' }, { number: 2, bytes: 30, group: 'b' }], 100)).toEqual([[1, 2]])
    // A chapter larger than the target has a pack of its own.
    expect(planChapterPacks([{ number: 1, bytes: 10 }, { number: 2, bytes: 500 }, { number: 3, bytes: 10 }], 100)).toEqual([[1], [2], [3]])
  })

  for (const edition of ['bible-bsb-en', 'the-histories-modern-en', 'war-and-peace-modern-en']) {
    it(`${edition}: every chapter is in the pack its manifest names, byte for byte as its own file`, () => {
      const directory = path.join(SOURCE, edition)
      const source = JSON.parse(fs.readFileSync(path.join(directory, 'manifest.json'), 'utf8'))
      const packed = packEditionDirectory(directory)
      const manifest = JSON.parse(packed.files.get('manifest.json')!)
      expect(manifest.format).toBe('tinct-edition-chapters-v2')
      expect(manifest.sections).toEqual(source.sections)
      expect(manifest.chapters.map((entry: { number: number }) => entry.number)).toEqual(source.chapters.map((entry: { number: number }) => entry.number))
      const packs = new Map<string, { chapters: Record<string, unknown> }>()
      for (const [name, text] of packed.files) if (name !== 'manifest.json') packs.set(name, JSON.parse(text))
      for (const [index, entry] of manifest.chapters.entries()) {
        const { path: _path, ...rest } = source.chapters[index]
        expect({ ...entry, pack: undefined }).toEqual({ ...rest, pack: undefined })
        const own = JSON.parse(fs.readFileSync(path.join(directory, source.chapters[index].path), 'utf8'))
        expect(packs.get(entry.pack)!.chapters[String(entry.number)]).toEqual(own)
      }
      // Packs stay near the target: only a single chapter larger than it may exceed it.
      for (const [name, text] of packed.files) {
        if (name === 'manifest.json') continue
        const count = Object.keys(JSON.parse(text).chapters).length
        if (count > 1) expect(Buffer.byteLength(text), name).toBeLessThan(CHAPTER_PACK_TARGET_BYTES + 1024)
      }
      expect(packs.size).toBeLessThan(source.chapters.length / 10)
    })
  }

  it('is deterministic, and the whole library is a few hundred files instead of ~16,000', () => {
    const first = packAllEditions(PUBLIC)
    let files = 0
    let sourceFiles = 0
    for (const [name, edition] of first) {
      files += edition.files.size
      sourceFiles += fs.readdirSync(path.join(SOURCE, name)).length
    }
    expect(sourceFiles).toBeGreaterThan(15000)
    expect(files).toBeLessThan(2000)
    const again = packEditionDirectory(path.join(SOURCE, 'war-and-peace-modern-en'))
    expect([...again.files]).toEqual([...first.get('war-and-peace-modern-en')!.files])
  })

  it('replaces the copied chapter files in dist with the packs', () => {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'tinct-packs-'))
    try {
      const target = path.join(out, 'data/editions-chapters/symposium-modern-en')
      fs.mkdirSync(target, { recursive: true })
      for (const name of fs.readdirSync(path.join(SOURCE, 'symposium-modern-en'))) fs.copyFileSync(path.join(SOURCE, 'symposium-modern-en', name), path.join(target, name))
      fs.writeFileSync(path.join(target, 'p9999.json'), '{}')
      const packed = new Map([['symposium-modern-en', packEditionDirectory(path.join(SOURCE, 'symposium-modern-en'))]])
      writePackedEditions(out, packed)
      expect(fs.readdirSync(target).sort()).toEqual([...packed.get('symposium-modern-en')!.files.keys()].sort())
      expect(fs.readdirSync(target).some(name => /^ch\d+\.json$/.test(name))).toBe(false)
    } finally {
      fs.rmSync(out, { recursive: true, force: true })
    }
  })
})

function jsonResponse(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } })
}

/** A v2 edition of 12 chapters in packs of four: p0001 (1-4), p0005 (5-8), p0009 (9-12). */
function packedNetwork(bookId: string, editionKey: string, requested: string[], options: { brokenPack?: string; legacy?: boolean } = {}) {
  const packOf = (n: number) => `p${String(Math.floor((n - 1) / 4) * 4 + 1).padStart(4, '0')}.json`
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    requested.push(url)
    if (url.includes('/api/edition-patches')) return jsonResponse([])
    const base = `/data/editions-chapters/${bookId}-${editionKey}/`
    if (!url.startsWith(base)) return jsonResponse({}, 404)
    const file = url.slice(base.length).split('?')[0]
    if (file === 'manifest.json') {
      return jsonResponse({
        format: 'tinct-edition-chapters-v2', bookId, editionKey,
        chapters: Array.from({ length: 12 }, (_, i) => ({ number: i + 1, title: `Chapter ${i + 1}`, pack: packOf(i + 1), paragraphCount: 1, wordCount: 3 })),
      })
    }
    if (file === options.brokenPack) return jsonResponse({}, 503)
    const pack = file.match(/^p(\d{4})\.json$/)
    if (pack) {
      const first = Number(pack[1])
      const chapters = Object.fromEntries([0, 1, 2, 3].map(i => [String(first + i), { number: first + i, title: `Chapter ${first + i}`, paragraphs: [`chapter ${first + i}`], ...(first + i === 6 ? { kinds: ['heading'] } : {}) }]))
      return jsonResponse({ format: 'tinct-edition-chapter-pack-v1', bookId, editionKey, chapters })
    }
    const own = file.match(/^ch(\d{4})\.json$/)
    if (own && options.legacy) return jsonResponse({ number: Number(own[1]), paragraphs: [`old copy ${Number(own[1])}`] })
    return jsonResponse({}, 404)
  })
}

describe('editionLoader reads chapter packs', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.stubGlobal('__BUILD_VERSION__', 'b1')
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('fetches a pack once for the whole window, and page turns inside it need no request', async () => {
    const requested: string[] = []
    vi.stubGlobal('fetch', packedNetwork('anna-karenina', 'modern-en', requested))
    const { loadEditionWindow } = await import('./editionLoader')
    const data = await loadEditionWindow('anna-karenina', 'modern-en', 6)
    expect(data.windowed).toEqual({ complete: false, centerChapter: 6, loadedChapters: [5, 6, 7] })
    expect(data.chapters.slice(4, 7).map(ch => ch.paragraphs)).toEqual([['chapter 5'], ['chapter 6'], ['chapter 7']])
    // Structure travels with the chapter's text.
    expect(data.chapters[5].kinds).toEqual(['heading'])
    expect(data.chapters[3].paragraphs).toEqual([])
    expect(data.chapters[3].wordCount).toBe(3)
    const texts = requested.filter(url => url.startsWith('/data/'))
    expect(texts).toEqual(['/data/editions-chapters/anna-karenina-modern-en/manifest.json?v=b1', '/data/editions-chapters/anna-karenina-modern-en/p0005.json?v=b1'])
    // Turning to chapter 7 (window 6-8) reads nothing new.
    await loadEditionWindow('anna-karenina', 'modern-en', 7)
    expect(requested.filter(url => url.startsWith('/data/'))).toHaveLength(2)
    // The window crossing into the next pack reads that pack once.
    await loadEditionWindow('anna-karenina', 'modern-en', 8)
    await loadEditionWindow('anna-karenina', 'modern-en', 9)
    expect(requested.filter(url => url.startsWith('/data/')).slice(2)).toEqual(['/data/editions-chapters/anna-karenina-modern-en/p0009.json?v=b1'])
  })

  it('reads a chapter from its own (older, offline-saved) file when its pack cannot be read', async () => {
    const requested: string[] = []
    vi.stubGlobal('fetch', packedNetwork('anna-karenina', 'modern-en', requested, { brokenPack: 'p0005.json', legacy: true }))
    const { loadEditionWindow } = await import('./editionLoader')
    const data = await loadEditionWindow('anna-karenina', 'modern-en', 5)
    expect(data.windowed?.loadedChapters).toEqual([4, 5, 6])
    expect(data.chapters.slice(3, 6).map(ch => ch.paragraphs)).toEqual([['chapter 4'], ['old copy 5'], ['old copy 6']])
    expect(requested.some(url => url.includes('/data/editions/anna-karenina-modern-en.json'))).toBe(false)
  })

  it('the chapter list is the manifest alone', async () => {
    const requested: string[] = []
    vi.stubGlobal('fetch', packedNetwork('anna-karenina', 'modern-en', requested))
    const { loadEditionChapterList } = await import('./editionLoader')
    expect((await loadEditionChapterList('anna-karenina', 'modern-en')).map(ch => ch.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    expect(requested).toEqual(['/data/editions-chapters/anna-karenina-modern-en/manifest.json?v=b1'])
  })
})
