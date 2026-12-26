import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { verifiedCharacterPackages } from '../../../scripts/verified-characters'
import type { CharacterAsset, VerifiedCharacters } from './characterCards'

// The build checks a book's character package against its text once, for everyone, and the new reader takes the answer.
const BOOK = 'the-awakening', KEY = 'original-en', NAME = `characters/${BOOK}.v1.json`
const RELEASE = { [BOOK]: { editions: ['original-en', 'modern-en'] } }
const packageBytes = fs.readFileSync(`public/data/${NAME}`)
const text = JSON.parse(fs.readFileSync(`public/data/editions/${BOOK}-${KEY}.json`, 'utf8')) as { chapters: { number: number; paragraphs: string[] }[] }
const edition = (JSON.parse(packageBytes.toString()) as CharacterAsset).editions[KEY]
const tag = createHash('sha256').update(packageBytes).digest('hex').slice(0, 10)
const arrayBuffer = (bytes: Buffer) => Uint8Array.from(bytes).buffer

let served: Record<string, Buffer>
let asked: string[]
beforeEach(() => {
  vi.resetModules()
  asked = []
  served = { [`/data/${NAME}`]: packageBytes, [`/data/editions/${BOOK}-${KEY}.json`]: fs.readFileSync(`public/data/editions/${BOOK}-${KEY}.json`) }
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(url)
    const bytes = served[url.split('?')[0]]
    return bytes ? { ok: true, arrayBuffer: async () => arrayBuffer(bytes), json: async () => JSON.parse(bytes.toString()) } : { ok: false }
  })
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} })
})
afterEach(() => { vi.unstubAllGlobals() })

async function reader(files: Record<string, string>) {
  vi.stubGlobal('__EDITION_VERSIONS_URL__', '/assets/edition-versions-0123456789.json')
  served['/assets/edition-versions-0123456789.json'] = Buffer.from(JSON.stringify({ format: 'tinct-edition-versions-v1', files }))
  return import('./characterCards')
}

it('a package the build vouched for is fetched alone, once for both editions, and gives the same card at every reviewed name', async () => {
  const cards = await reader({ [NAME]: tag })
  const [vouched] = await Promise.all([cards.loadCharacters(BOOK, KEY, true), cards.loadCharacters(BOOK, 'modern-en', true)]) as [VerifiedCharacters, VerifiedCharacters]
  expect(asked.filter(url => url.startsWith('/data/'))).toEqual([`/data/${NAME}?v=${tag}`])
  const checked = (await cards.verifyCharacters(JSON.parse(packageBytes.toString()), BOOK, KEY, arrayBuffer(served[`/data/editions/${BOOK}-${KEY}.json`])))!
  for (const m of edition.mentions) {
    const paragraph = text.chapters.find(c => c.number === m.chapterNumber)!.paragraphs[m.paragraphIndex]
    const at = [m.chapterNumber, m.paragraphIndex, m.startOffset, m.endOffset, paragraph] as const
    expect(cards.resolveCharacter(vouched, ...at)).toEqual(cards.resolveCharacter(checked, ...at))
    expect(cards.namesakesAt(vouched, ...at)).toEqual(cards.namesakesAt(checked, ...at))
  }
})

it('a paragraph that is not the reviewed one has no card', async () => {
  const cards = await reader({ [NAME]: tag })
  const vouched = await cards.loadCharacters(BOOK, KEY, true)
  const m = edition.mentions.find(mention => mention.startOffset > 0)!
  const paragraph = text.chapters.find(c => c.number === m.chapterNumber)!.paragraphs[m.paragraphIndex]
  expect(cards.resolveCharacter(vouched, m.chapterNumber, m.paragraphIndex, m.startOffset, m.endOffset, paragraph)).not.toBeNull()
  expect(cards.resolveCharacter(vouched, m.chapterNumber, m.paragraphIndex, m.startOffset, m.endOffset, `${paragraph} Edited.`)).toBeNull()
  expect(cards.resolveCharacter(vouched, m.chapterNumber, 99_999, m.startOffset, m.endOffset, paragraph)).toBeNull()
})

it('the whole check still runs for a package the build did not name, for other bytes than it checked, and in the old reader', async () => {
  const text = `/data/editions/${BOOK}-${KEY}.json`
  for (const [files, remember] of [[{}, true], [{ [NAME]: '0123456789' }, true], [{ [NAME]: tag }, false]] as const) {
    vi.resetModules()
    asked = []
    const cards = await reader(files as Record<string, string>)
    const data = await cards.loadCharacters(BOOK, KEY, remember)
    expect(data?.vouched).toBeUndefined()
    expect(Object.keys(data!.paragraphs).length).toBeGreaterThan(0)
    expect(asked.some(url => url.startsWith(text))).toBe(true)
  }
})

it('the build names a package by its bytes, and never one whose text has changed in either edition', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'verified-characters-'))
  try {
    for (const name of [NAME, `editions/${BOOK}-original-en.json`, `editions/${BOOK}-modern-en.json`]) {
      fs.mkdirSync(path.dirname(path.join(root, 'data', name)), { recursive: true })
      fs.copyFileSync(`public/data/${name}`, path.join(root, 'data', name))
    }
    expect(await verifiedCharacterPackages(root, RELEASE)).toEqual({ files: { [NAME]: tag }, failed: [] })
    fs.appendFileSync(path.join(root, 'data/editions', `${BOOK}-modern-en.json`), ' ')
    expect(await verifiedCharacterPackages(root, RELEASE)).toEqual({ files: {}, failed: [NAME] })
  } finally { fs.rmSync(root, { recursive: true, force: true }) }
})
