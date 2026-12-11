import fs from 'fs'
import os from 'os'
import path from 'path'
import { createHash } from 'crypto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildEditionVersions, contentTag, editionVersionsAsset } from '../../scripts/edition-versions'
import { packEditionDirectory, writePackedEditions } from '../../scripts/chapter-packs'
import { editionFileVersion, editionShardManifestUrl, editionShardUrl, editionWholeUrl } from './editionUrls'
import { EDITION_VERSIONS_FORMAT, EDITION_VERSIONS_PREFETCH, editionVersionFiles, loadEditionVersions, resetEditionVersionsForTest } from './editionVersions'
import { dataJsonCacheControl, staticCacheControl } from '../worker/lib/staticCache'
import { offlineBookExtraUrls, offlineChapterUrls, offlineEditionEntry } from '../lab/labOfflineBook'
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { checkEditionVersions } = require('../../scripts/check-edition-versions.cjs') as { checkEditionVersions: (dist: string, options?: { headScript?: boolean }) => { problems: string[]; files: number; packs: number } }

// Book text is asked for under each file's own content tag (11 Dec 2026), so an unchanged file keeps its address across
// deploys (and the browser keeps it), while a changed file always gets a new one.
const sha10 = (bytes: string | Buffer) => createHash('sha256').update(bytes).digest('hex').slice(0, 10)
const temp: string[] = []
afterEach(() => {
  for (const dir of temp.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
  resetEditionVersionsForTest()
  vi.unstubAllGlobals()
})

function publicTree(text = 'Call me Ishmael.'): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'edition-versions-'))
  temp.push(root)
  fs.mkdirSync(path.join(root, 'data/editions'), { recursive: true })
  fs.writeFileSync(path.join(root, 'data/editions/candide-modern-en.json'), JSON.stringify({ chapters: [{ number: 1, paragraphs: ['Once.'] }] }))
  fs.writeFileSync(path.join(root, 'data/editions/candide-threads.json'), '{"characters":[]}')
  const chapters = path.join(root, 'data/editions-chapters/moby-dick-modern-en')
  fs.mkdirSync(chapters, { recursive: true })
  fs.writeFileSync(path.join(chapters, 'manifest.json'), JSON.stringify({ format: 'tinct-edition-chapters-v1', bookId: 'moby-dick', editionKey: 'modern-en', chapters: [{ number: 1, title: 'Loomings', path: 'ch0001.json' }, { number: 2, title: 'The Carpet-Bag', path: 'ch0002.json' }] }))
  fs.writeFileSync(path.join(chapters, 'ch0001.json'), JSON.stringify({ paragraphs: [text] }))
  fs.writeFileSync(path.join(chapters, 'ch0002.json'), JSON.stringify({ paragraphs: ['I stuffed a shirt or two.'] }))
  return root
}
const packed = (root: string) => new Map([['moby-dick-modern-en', packEditionDirectory(path.join(root, 'data/editions-chapters/moby-dick-modern-en'))]])

describe('the build\'s content tags (scripts/edition-versions.ts, scripts/chapter-packs.ts)', () => {
  it('tags each whole-book file and each manifest by its served bytes, and each pack in its manifest', () => {
    const root = publicTree()
    const editions = packed(root)
    const versions = buildEditionVersions(root, editions)
    expect(versions.format).toBe(EDITION_VERSIONS_FORMAT)
    expect(versions.files['editions/candide-modern-en.json']).toBe(sha10(fs.readFileSync(path.join(root, 'data/editions/candide-modern-en.json'))))
    expect(versions.files['editions/candide-threads.json']).toMatch(/^[0-9a-f]{10}$/)
    const files = editions.get('moby-dick-modern-en')!.files
    expect(versions.files['editions-chapters/moby-dick-modern-en/manifest.json']).toBe(sha10(files.get('manifest.json')!))
    const manifest = JSON.parse(files.get('manifest.json')!)
    for (const [name, tag] of Object.entries(manifest.fileVersions)) expect(tag).toBe(sha10(files.get(name)!))
    expect(Object.keys(manifest.fileVersions)).toEqual(manifest.chapters.map((entry: { pack: string }) => entry.pack).filter((v: string, i: number, all: string[]) => all.indexOf(v) === i))
    // Named by its own content, like the reader's head scripts.
    const asset = editionVersionsAsset(versions)
    expect(asset.fileName).toBe(`assets/edition-versions-${contentTag(asset.source)}.json`)
  })

  it('keeps every unchanged file\'s tag from build to build, and changes a changed chapter\'s pack, manifest and map', () => {
    const before = buildEditionVersions(publicTree(), packed(publicTree()))
    const again = buildEditionVersions(publicTree(), packed(publicTree()))
    expect(again).toEqual(before)
    const editedRoot = publicTree('Call me Ishmael. Some years ago.')
    const edited = packed(editedRoot)
    const after = buildEditionVersions(editedRoot, edited)
    expect(after.files['editions/candide-modern-en.json']).toBe(before.files['editions/candide-modern-en.json'])
    expect(after.files['editions-chapters/moby-dick-modern-en/manifest.json']).not.toBe(before.files['editions-chapters/moby-dick-modern-en/manifest.json'])
    expect(editionVersionsAsset(after).fileName).not.toBe(editionVersionsAsset(before).fileName)
  })
})

describe('verify-bundle\'s tag check (scripts/check-edition-versions.cjs)', () => {
  function dist() {
    const root = publicTree()
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'edition-versions-dist-'))
    temp.push(out)
    fs.cpSync(path.join(root, 'data'), path.join(out, 'data'), { recursive: true })
    const editions = packed(root)
    writePackedEditions(out, editions)
    const asset = editionVersionsAsset(buildEditionVersions(root, editions))
    fs.mkdirSync(path.join(out, 'assets'), { recursive: true })
    fs.writeFileSync(path.join(out, asset.fileName), asset.source)
    return out
  }

  it('passes when every tag names the bytes dist serves', () => {
    const out = dist()
    expect(checkEditionVersions(out, { headScript: false })).toMatchObject({ problems: [], files: 3, packs: 1 })
  })

  it('fails when a file changed after its tag was made, or a file is untagged', () => {
    const out = dist()
    fs.appendFileSync(path.join(out, 'data/editions/candide-modern-en.json'), '\n')
    fs.writeFileSync(path.join(out, 'data/editions/odyssey-modern-en.json'), '{}')
    const pack = fs.readdirSync(path.join(out, 'data/editions-chapters/moby-dick-modern-en')).find(name => name.startsWith('p'))!
    fs.appendFileSync(path.join(out, 'data/editions-chapters/moby-dick-modern-en', pack), ' ')
    const { problems } = checkEditionVersions(out, { headScript: false })
    expect(problems).toEqual(expect.arrayContaining([
      expect.stringContaining('editions/candide-modern-en.json: tag'),
      'editions/odyssey-modern-en.json: missing from the map',
      expect.stringContaining(`editions-chapters/moby-dick-modern-en/${pack}: tag`),
    ]))
    // And a head script that names another map.
    expect(checkEditionVersions(dist()).problems).toEqual([expect.stringMatching(/^no reader head script names/)])
  })
})

describe('the addresses the reader asks for', () => {
  const versions = { 'editions/candide-modern-en.json': '0123456789', 'editions-chapters/moby-dick-modern-en/manifest.json': 'abcdefabcd' }
  const manifest = { chapters: [{ number: 1, pack: 'p0001.json' }], fileVersions: { 'p0001.json': '9876543210' } }

  it('uses the content tag where the build names one, else the build version, as before', () => {
    expect(editionWholeUrl('candide', 'modern-en', 'build1', versions)).toBe('/data/editions/candide-modern-en.json?v=0123456789')
    expect(editionWholeUrl('candide', 'original-en', 'build1', versions)).toBe('/data/editions/candide-original-en.json?v=build1')
    expect(editionWholeUrl('candide', 'modern-en', 'build1')).toBe('/data/editions/candide-modern-en.json?v=build1')
    expect(editionShardManifestUrl('moby-dick', 'modern-en', 'build1', versions)).toBe('/data/editions-chapters/moby-dick-modern-en/manifest.json?v=abcdefabcd')
    expect(editionShardUrl('moby-dick', 'modern-en', 'p0001.json', 'build1', manifest)).toBe('/data/editions-chapters/moby-dick-modern-en/p0001.json?v=9876543210')
    // A pre-pack chapter file, or a manifest from before tags: the build version.
    expect(editionShardUrl('moby-dick', 'modern-en', 'ch0001.json', 'build1', manifest)).toBe('/data/editions-chapters/moby-dick-modern-en/ch0001.json?v=build1')
    expect(editionShardUrl('moby-dick', 'modern-en', 'p0001.json', 'build1', { chapters: [] })).toBe('/data/editions-chapters/moby-dick-modern-en/p0001.json?v=build1')
    // Only a 10-hex tag is ever taken from a map.
    expect(editionFileVersion({ a: 'not-a-tag' }, 'a', 'build1')).toBe('build1')
    expect(editionFileVersion({ a: '../x' }, 'a', 'build1')).toBe('build1')
  })

  it('saves a book offline under exactly those addresses', () => {
    expect(offlineEditionEntry('candide', 'modern-en', 'build1', false, versions).wholeUrl).toBe('/data/editions/candide-modern-en.json?v=0123456789')
    expect(offlineEditionEntry('moby-dick', 'modern-en', 'build1', false, versions).manifestUrl).toBe('/data/editions-chapters/moby-dick-modern-en/manifest.json?v=abcdefabcd')
    expect(offlineChapterUrls('moby-dick', 'modern-en', 'build1', manifest)).toEqual(['/data/editions-chapters/moby-dick-modern-en/p0001.json?v=9876543210'])
    expect(offlineBookExtraUrls('candide', 'build1', true, { 'editions/candide-threads.json': '1111111111' })).toEqual([
      '/data/editions/candide-threads.json?v=1111111111',
      '/data/editions/candide-lines.json?v=build1',
    ])
  })

  it('reads the map once, reusing the request the reader\'s head script started', async () => {
    expect(await loadEditionVersions()).toBeNull() // no map on the dev server or in tests
    resetEditionVersionsForTest()
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    vi.stubGlobal('__EDITION_VERSIONS_URL__', '/assets/edition-versions-0123456789.json')
    vi.stubGlobal(EDITION_VERSIONS_PREFETCH, Promise.resolve({ format: EDITION_VERSIONS_FORMAT, files: versions }))
    expect(await loadEditionVersions()).toEqual(versions)
    expect(await loadEditionVersions()).toEqual(versions)
    expect(fetch).not.toHaveBeenCalled()
    expect(editionVersionFiles({ format: 'other', files: versions })).toBeNull()
  })

  it('falls back to the build version when the map cannot be read', async () => {
    vi.stubGlobal('__EDITION_VERSIONS_URL__', '/assets/edition-versions-0123456789.json')
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline') }))
    expect(await loadEditionVersions()).toBeNull()
  })
})

describe('the Worker\'s cache policy for book data (worker/lib/staticCache.ts)', () => {
  const at = (p: string) => new URL(p, 'https://tinct.app')
  it('keeps a content-tagged file a year, another tag thirty days, and revalidates an untagged one', () => {
    expect(dataJsonCacheControl(at('/data/editions/candide-modern-en.json?v=0123456789'))).toBe('public, max-age=31536000, immutable')
    expect(dataJsonCacheControl(at('/data/editions-chapters/moby-dick-modern-en/p0001.json?v=0123456789'))).toBe('public, max-age=31536000, immutable')
    expect(dataJsonCacheControl(at('/data/editions/candide-modern-en.json?v=mxioyohn'))).toBe('public, max-age=2592000, immutable')
    expect(dataJsonCacheControl(at('/data/characters/candide.v1.json?v=2026-11-05.1'))).toBe('public, max-age=2592000, immutable')
    expect(dataJsonCacheControl(at('/data/editions/candide-modern-en.json'))).toBe('public, max-age=0, must-revalidate')
    expect(dataJsonCacheControl(at('/data/editions/candide-modern-en.json?fresh=1'))).toBe('public, max-age=0, must-revalidate')
    expect(dataJsonCacheControl(at('/data/onboarding/candide.json?v=0123456789'))).toBe('public, max-age=300, must-revalidate')
  })
  it('keeps the edition-versions map (named by its content) a year', () => {
    expect(staticCacheControl(at('/assets/edition-versions-0123456789.json'), 200, 'application/json')).toBe('public, max-age=31536000, immutable')
    expect(staticCacheControl(at('/assets/edition-versions.json'), 200, 'application/json')).toBeNull()
  })
})
