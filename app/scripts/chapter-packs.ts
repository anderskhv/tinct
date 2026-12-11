/**
 * Build step: serve chapter-sharded editions as chapter packs (src/data/chapterPacks.ts).
 *
 * The source stays one file per chapter in public/data/editions-chapters (v1,
 * scripts/split-edition-chapters.cjs); the content workflow, audio tools and
 * checks read those. `npm run build` writes the served form into dist/: for
 * each edition a v2 manifest and its packs, and no chNNNN.json files. Pure
 * and deterministic: the native book catalogue (scripts/android/native-books.ts)
 * lists the same bytes the build writes.
 */
import fs from 'node:fs'
import path from 'node:path'
import {
  CHAPTER_MANIFEST_FORMAT_V1,
  CHAPTER_MANIFEST_FORMAT_V2,
  CHAPTER_PACK_FORMAT,
  CHAPTER_PACK_TARGET_BYTES,
} from '../src/data/chapterPacks'
import { contentTag } from './edition-versions'

export interface PackPlanChapter {
  number: number
  bytes: number
  /** Chapters in different groups (a Bible book, a part) prefer different packs. */
  group?: string | number
}

/**
 * Consecutive chapters, grouped up to `target` bytes. A chapter larger than
 * the target has a pack of its own. A new section starts a new pack once the
 * current one is at least half full, so a Bible book or a novel's part tends
 * to begin a pack without leaving many small ones.
 */
export function planChapterPacks(chapters: readonly PackPlanChapter[], target = CHAPTER_PACK_TARGET_BYTES): number[][] {
  const packs: number[][] = []
  let current: number[] = []
  let bytes = 0
  let group: PackPlanChapter['group']
  for (const chapter of chapters) {
    const newGroup = current.length > 0 && chapter.group !== group && bytes >= target / 2
    if (current.length > 0 && (bytes + chapter.bytes > target || newGroup)) {
      packs.push(current)
      current = []
      bytes = 0
    }
    current.push(chapter.number)
    bytes += chapter.bytes
    group = chapter.group
  }
  if (current.length) packs.push(current)
  return packs
}

interface SectionNode { chapters?: unknown; sections?: unknown }

/** Chapter number to its innermost section (a Bible book, a part), by position in the tree. */
function leafSectionOf(sections: unknown): Map<number, number> {
  const result = new Map<number, number>()
  let leaf = 0
  const walk = (nodes: unknown) => {
    if (!Array.isArray(nodes)) return
    for (const node of nodes as SectionNode[]) {
      if (Array.isArray(node?.chapters) && node.chapters.length) {
        leaf += 1
        for (const number of node.chapters) if (typeof number === 'number' && !result.has(number)) result.set(number, leaf)
      }
      walk(node?.sections)
    }
  }
  walk(sections)
  return result
}

export function packFileName(firstChapter: number): string {
  return `p${String(firstChapter).padStart(4, '0')}.json`
}

export interface PackedEdition {
  /** File name (manifest.json and the packs) to its served text. */
  files: Map<string, string>
  chapters: number
}

/** One edition's served files from its v1 directory. */
export function packEditionDirectory(directory: string, target = CHAPTER_PACK_TARGET_BYTES): PackedEdition {
  const manifest = JSON.parse(fs.readFileSync(path.join(directory, 'manifest.json'), 'utf8')) as {
    format?: unknown
    bookId?: string
    editionKey?: string
    chapters?: Array<Record<string, unknown> & { number: number; path: string; section?: string }>
    [key: string]: unknown
  }
  const id = path.basename(directory)
  if (manifest.format !== CHAPTER_MANIFEST_FORMAT_V1 || !Array.isArray(manifest.chapters) || manifest.chapters.length === 0) {
    throw new Error(`[chapter-packs] ${id}: expected a v1 chapter manifest`)
  }
  const sections = leafSectionOf(manifest.sections)
  const raw = new Map<number, string>()
  const plan: PackPlanChapter[] = manifest.chapters.map(entry => {
    if (typeof entry.number !== 'number' || typeof entry.path !== 'string' || !/^ch\d{4,}\.json$/.test(entry.path)) {
      throw new Error(`[chapter-packs] ${id}: bad chapter entry ${JSON.stringify(entry).slice(0, 120)}`)
    }
    if (raw.has(entry.number)) throw new Error(`[chapter-packs] ${id}: chapter ${entry.number} listed twice`)
    const text = fs.readFileSync(path.join(directory, entry.path), 'utf8').trim()
    const parsed = JSON.parse(text) as { paragraphs?: unknown }
    if (!parsed || !Array.isArray(parsed.paragraphs)) throw new Error(`[chapter-packs] ${id}: ${entry.path} has no paragraphs`)
    raw.set(entry.number, text)
    return { number: entry.number, bytes: Buffer.byteLength(text), group: sections.get(entry.number) ?? entry.section }
  })

  const files = new Map<string, string>()
  const packOf = new Map<number, string>()
  for (const numbers of planChapterPacks(plan, target)) {
    const name = packFileName(numbers[0])
    if (files.has(name)) throw new Error(`[chapter-packs] ${id}: two packs named ${name}`)
    // Each chapter's own file text, verbatim, under its number.
    const body = numbers.map(number => `${JSON.stringify(String(number))}:${raw.get(number)}`).join(',')
    files.set(name, `{"format":${JSON.stringify(CHAPTER_PACK_FORMAT)},"bookId":${JSON.stringify(manifest.bookId)},"editionKey":${JSON.stringify(manifest.editionKey)},"chapters":{${body}}}\n`)
    for (const number of numbers) packOf.set(number, name)
  }
  // Each pack's content tag: the reader asks for a pack under it, so an unchanged pack keeps its address across
  // deploys and a changed one gets a new address (and changes this manifest, and so the manifest's own tag).
  const fileVersions: Record<string, string> = {}
  for (const [name, text] of files) fileVersions[name] = contentTag(text)
  const served = {
    ...manifest,
    format: CHAPTER_MANIFEST_FORMAT_V2,
    chapters: manifest.chapters.map(({ path: _path, ...entry }) => ({ ...entry, pack: packOf.get(entry.number)! })),
    fileVersions,
  }
  files.set('manifest.json', `${JSON.stringify(served)}\n`)
  return { files, chapters: manifest.chapters.length }
}

/** Every edition under `<publicRoot>/data/editions-chapters`, by directory name. */
export function packAllEditions(publicRoot: string, target = CHAPTER_PACK_TARGET_BYTES): Map<string, PackedEdition> {
  const root = path.join(publicRoot, 'data', 'editions-chapters')
  const result = new Map<string, PackedEdition>()
  if (!fs.existsSync(root)) return result
  for (const name of fs.readdirSync(root).sort()) {
    const directory = path.join(root, name)
    if (!fs.statSync(directory).isDirectory() || !fs.existsSync(path.join(directory, 'manifest.json'))) continue
    result.set(name, packEditionDirectory(directory, target))
  }
  return result
}

/**
 * Replace the copied v1 files in `<outDir>/data/editions-chapters` with the
 * packed ones. Returns the counts for the build log.
 */
export function writePackedEditions(outDir: string, packed: Map<string, PackedEdition>): { editions: number; removed: number; written: number } {
  const root = path.join(outDir, 'data', 'editions-chapters')
  let removed = 0
  let written = 0
  for (const [name, edition] of packed) {
    const directory = path.join(root, name)
    fs.mkdirSync(directory, { recursive: true })
    for (const file of fs.readdirSync(directory)) {
      if (/^ch\d{4,}\.json$/.test(file) || (/^p\d{4,}\.json$/.test(file) && !edition.files.has(file))) {
        fs.rmSync(path.join(directory, file))
        removed += 1
      }
    }
    for (const [file, text] of edition.files) {
      fs.writeFileSync(path.join(directory, file), text)
      written += 1
    }
  }
  return { editions: packed.size, removed, written }
}
