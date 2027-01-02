/**
 * The reader's files the library warms while it is idle (public/lab/library_2/app.js `warmReader`), so a tap on a
 * cover pays only evaluation and layout, not the network (10 Dec 2026: on a throttled phone the reader was ready about
 * 5 s after the tap, its bundles fetched after the tap). Written by the build as `lab/reader-warm.json`:
 *   - `files`: the reader entry's bundle, every bundle it imports (transitively) and their stylesheets, and the fonts
 *     the reader's page preloads and links;
 *   - `newReader`: the new reader's bundles the app imports on demand at its first page (src/lab/newReader/**), with
 *     their own imports and stylesheets; warmed only with the new reader's switch on.
 * Every name is content-hashed (a year in the browser's cache, src/worker/lib/staticCache.ts) except the fonts'
 * stylesheet, which the build tags with its content (scripts/stamp-font-css-tag.cjs rewrites it here too).
 */
export interface WarmChunk {
  fileName: string
  type: 'chunk'
  isEntry?: boolean
  facadeModuleId?: string | null
  moduleIds?: string[]
  imports?: string[]
  dynamicImports?: string[]
  viteMetadata?: { importedCss?: Set<string> }
}

export interface ReaderWarmList { files: string[]; newReader: string[] }

const NEW_READER_MODULE = /[\\/]src[\\/]lab[\\/]newReader[\\/]/
/** The 3D book is off unless a device asked for it (src/lab/book3dSeam.ts): nobody else downloads it ahead. */
const BOOK_3D_MODULE = /[\\/]src[\\/]lab[\\/]newReader[\\/]book3d[\\/]/

export function readerWarmList(bundle: Record<string, WarmChunk | { type: 'asset'; fileName: string }>, indexHtml: string): ReaderWarmList {
  const chunks = new Map(Object.values(bundle).filter((item): item is WarmChunk => item.type === 'chunk').map(chunk => [chunk.fileName, chunk]))
  const entry = [...chunks.values()].find(chunk => chunk.isEntry && /[\\/]index\.html$/.test(chunk.facadeModuleId || ''))
  if (!entry) throw new Error('reader-warm: no reader entry (index.html) in the bundle')
  const closure = (start: WarmChunk[], seen: Set<string>) => {
    const out: string[] = []
    const visit = (chunk: WarmChunk) => {
      if (seen.has(chunk.fileName)) return
      seen.add(chunk.fileName)
      out.push(`/${chunk.fileName}`)
      for (const css of chunk.viteMetadata?.importedCss ?? []) if (!seen.has(css)) { seen.add(css); out.push(`/${css}`) }
      for (const name of chunk.imports ?? []) { const next = chunks.get(name); if (next) visit(next) }
    }
    start.forEach(visit)
    return out
  }
  const seen = new Set<string>()
  const files = closure([entry], seen)
  // The page's own fonts: the stylesheet it links and the faces it preloads.
  for (const match of indexHtml.matchAll(/<link\b[^>]*\bhref="(\/fonts\/[^"]+\.(?:css|woff2))"[^>]*>/g)) if (!files.includes(match[1])) files.push(match[1])
  // The new reader's on-demand bundles, reached from anything already listed or from each other.
  const newReader: WarmChunk[] = []
  const queue = [...files.map(file => chunks.get(file.slice(1))).filter((chunk): chunk is WarmChunk => !!chunk)]
  const looked = new Set<string>()
  while (queue.length) {
    const chunk = queue.shift()!
    if (looked.has(chunk.fileName)) continue
    looked.add(chunk.fileName)
    for (const name of chunk.dynamicImports ?? []) {
      const next = chunks.get(name)
      if (!next || looked.has(name) || (next.moduleIds ?? []).some(id => BOOK_3D_MODULE.test(id))) continue
      if ((next.moduleIds ?? []).some(id => NEW_READER_MODULE.test(id))) { newReader.push(next); queue.push(next) }
    }
  }
  return { files, newReader: closure(newReader, seen) }
}

/**
 * The 3D book's own bundles and stylesheets (src/lab/newReader/book3d/, with what only they import, the 3D library
 * among it): everything the reader's graph reaches through a 3D module and `readerWarmList` leaves out. Written by the
 * build as `lab/book3d-warm.json`, a list of its own that the library fetches only on a device where the reader will
 * show the 3D book (library_2/app.js `warmBook3d`); what every reader fetches ahead (`lab/reader-warm.json`, the service
 * worker) never names them (verify-bundle).
 */
export function book3dWarmList(bundle: Record<string, WarmChunk | { type: 'asset'; fileName: string }>, indexHtml: string): string[] {
  const chunks = new Map(Object.values(bundle).filter((item): item is WarmChunk => item.type === 'chunk').map(chunk => [chunk.fileName, chunk]))
  const { files, newReader } = readerWarmList(bundle, indexHtml), listed = new Set([...files, ...newReader])
  const out: string[] = [], looked = new Set<string>()
  const queue = [...listed].map(file => chunks.get(file.slice(1))).filter((chunk): chunk is WarmChunk => !!chunk)
  const take = (chunk: WarmChunk) => {
    const name = `/${chunk.fileName}`
    if (listed.has(name) || out.includes(name)) return
    out.push(name)
    for (const css of chunk.viteMetadata?.importedCss ?? []) if (!listed.has(`/${css}`) && !out.includes(`/${css}`)) out.push(`/${css}`)
    for (const dep of chunk.imports ?? []) { const next = chunks.get(dep); if (next) take(next) }
    queue.push(chunk) // a 3D bundle's own on-demand bundles are the 3D book's too
  }
  while (queue.length) {
    const chunk = queue.shift()!
    if (looked.has(chunk.fileName)) continue
    looked.add(chunk.fileName)
    const threeD = out.includes(`/${chunk.fileName}`)
    for (const name of chunk.dynamicImports ?? []) {
      const next = chunks.get(name)
      if (next && (threeD || (next.moduleIds ?? []).some(id => BOOK_3D_MODULE.test(id)))) take(next)
    }
  }
  return out
}

/** The modules the new reader awaits before its first page (src/lab/newReaderSeam.ts loadNewReaderCore). */
const NEW_READER_FIRST_PAGE = [
  /[\\/]src[\\/]lab[\\/]newReader[\\/]core[\\/]index\.tsx?$/,
  /[\\/]src[\\/]lab[\\/]newReader[\\/]initials[\\/]initials\.json$/,
  /[\\/]src[\\/]lab[\\/]newReader[\\/]opening[\\/]index\.tsx?$/,
]

/**
 * The new reader's first-page bundles and stylesheets that the reader's own first load does not already preload: the
 * reader's head script (src/lab/readerBootEntry.ts) asks for them at once when the switch is on, so they download beside
 * the app bundle instead of a round trip after it has run (speed pass, 10 Dec 2026). With the switch off nothing is asked.
 */
export function newReaderFirstPageFiles(bundle: Record<string, WarmChunk | { type: 'asset'; fileName: string }>, indexHtml: string): string[] {
  const chunks = [...Object.values(bundle)].filter((item): item is WarmChunk => item.type === 'chunk')
  const initial = new Set(readerWarmList(bundle, indexHtml).files)
  const start = chunks.filter(chunk => NEW_READER_FIRST_PAGE.some(pattern => pattern.test(chunk.facadeModuleId || '')))
  if (start.length !== NEW_READER_FIRST_PAGE.length) throw new Error('reader-boot: the new reader\'s first-page bundles are missing from the bundle')
  const byName = new Map(chunks.map(chunk => [chunk.fileName, chunk]))
  const out: string[] = []
  const seen = new Set<string>()
  const visit = (chunk: WarmChunk) => {
    if (seen.has(chunk.fileName)) return
    seen.add(chunk.fileName)
    if (!initial.has(`/${chunk.fileName}`)) out.push(`/${chunk.fileName}`)
    for (const css of chunk.viteMetadata?.importedCss ?? []) if (!initial.has(`/${css}`) && !out.includes(`/${css}`)) out.push(`/${css}`)
    for (const name of chunk.imports ?? []) { const next = byName.get(name); if (next) visit(next) }
  }
  start.forEach(visit)
  return out
}
