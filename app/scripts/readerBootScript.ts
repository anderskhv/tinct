import { createHash } from 'crypto'
import path from 'path'
import { readFileSync } from 'node:fs'
import { buildSync } from 'esbuild'

/**
 * The books whose new-reader default edition is not Modern English, or that
 * have no English original (so a link naming one cannot be trusted), with that
 * default ('' when nothing is offered), worked out by the app's own
 * `defaultPrimaryEditionKey` over the registry and the edition holds as they
 * are at build time. The boot script uses it to preload a deep link's text
 * (`readerBootDeepLink`); a table this small fits the head script, and being
 * computed by each build it never needs editing when a book or hold changes.
 */
export function readerBootPrimaryExceptions(root = process.cwd()): Record<string, string> {
  const result = buildSync({
    stdin: {
      contents: [
        "import { BOOKS } from './src/data/bookRegistry'",
        "import { defaultPrimaryEditionKey } from './src/data/editionDefaults'",
        'const exceptions: Record<string, string> = {}',
        // A book without an English original (The Master and Margarita) is listed with its default too, so a link naming an edition is the app's to resolve.
        "for (const book of BOOKS) { const key = defaultPrimaryEditionKey(book.id, book.editions) ?? ''; if (key !== 'modern-en' || !book.editions.some(edition => edition.key === 'original-en')) exceptions[book.id] = key }",
        'export default exceptions',
      ].join('\n'),
      resolveDir: root,
      loader: 'ts',
      sourcefile: 'reader-boot-primary-exceptions.ts',
    },
    bundle: true,
    platform: 'neutral',
    format: 'iife',
    globalName: '__readerBootPrimaryExceptions',
    write: false,
    logLevel: 'silent',
    loader: { '.json': 'json' },
    define: { __BUILD_VERSION__: '"reader-boot"', 'import.meta.env': '{}' },
  })
  const value = new Function(`${result.outputFiles[0].text}; return __readerBootPrimaryExceptions.default`)() as Record<string, string>
  return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)))
}

/**
 * Bundle src/lab/readerBootEntry.ts into one small classic script with the
 * build version inlined. The reader HTML loads it synchronously in <head>
 * (the CSP allows no inline script), so it must stay dependency-light.
 */
/**
 * Bundle src/lab/readerOpeningEntry.ts, the new reader's book opening (newReader/opening/openingRun.ts), into a classic
 * script of its own. The head script writes it into the page only when the library has handed over an opening, so no
 * other reader load fetches it.
 */
export function buildReaderOpeningScript(root = process.cwd()): { source: string; fileName: string } {
  const result = buildSync({
    entryPoints: [path.resolve(root, 'src/lab/readerOpeningEntry.ts')],
    bundle: true,
    format: 'iife',
    minify: true,
    write: false,
    target: 'es2019',
    legalComments: 'none',
    loader: { '.json': 'json' },
  })
  const source = result.outputFiles[0].text
  const hash = createHash('sha256').update(source).digest('hex').slice(0, 10)
  return { source, fileName: `assets/reader-opening-${hash}.js` }
}

export function buildReaderBootScript(
  buildVersion: string,
  root = process.cwd(),
  defaults: { sharedReader?: boolean; newReader?: boolean } = {},
  openingSrc = '/lab/reader-opening.js',
  editionVersionsUrl = '',
): { source: string; fileName: string } {
  // Encode common edition suffixes once in the synchronous head script. The
  // loader keeps the generated registry; only its build-time representation
  // changes, with every identity checked by readerBootEntry.test.ts.
  const registry = readFileSync(path.resolve(root, 'src/data/editionShardRegistry.ts'), 'utf8')
  const groups = new Map<string, string[]>()
  for (const [, id] of registry.matchAll(/"([a-z0-9-]+)"/g)) {
    const match = id.match(/^(.*)-(original|modern|verse|kjv|web|webc|bsb)-([a-z]+)$/)
    if (!match) throw new Error('Unrecognised chapter-shard identity: ' + id)
    const suffix = '-' + match[2] + '-' + match[3]
    groups.set(suffix, [...(groups.get(suffix) || []), match[1]])
  }
  if (!groups.size) throw new Error('Empty chapter-shard registry')
  // One string, groups split by '|', each group's suffix first: `-modern-en odyssey iliad|-bsb-en bible|…`. The same
  // identities in the same order as the registry's groups, about 330 characters smaller than one map per group.
  const encoded = [...groups].map(([suffix, books]) => [suffix, ...books].join(' ')).join('|')
  const compact = 'const CHAPTER_SHARDED_EDITION_IDS = ' + JSON.stringify(encoded)
    + '.split("|").flatMap(group => { const [suffix, ...books] = group.split(" "); return books.map(id => id + suffix) })'
  const entry = readFileSync(path.resolve(root, 'src/lab/readerBootEntry.ts'), 'utf8')
  const contents = entry.replace(/import \{ CHAPTER_SHARDED_EDITION_IDS \} from '\.\.\/data\/editionShardRegistry'/, compact)
  if (contents === entry) throw new Error('Cannot compact reader boot shard import')
  const result = buildSync({
    stdin: { contents, resolveDir: path.resolve(root, 'src/lab'), sourcefile: 'readerBootEntry.ts', loader: 'ts' },
    bundle: true,
    format: 'iife',
    minify: true,
    write: false,
    target: 'es2019',
    legalComments: 'none',
    define: {
      __BUILD_VERSION__: JSON.stringify(buildVersion),
      __READER_BOOT_PRIMARY_EXCEPTIONS__: JSON.stringify(readerBootPrimaryExceptions(root)),
      __READER_OPENING_SRC__: JSON.stringify(openingSrc),
      // The build's edition-versions map (scripts/edition-versions.ts); '' on the dev server (build versions only).
      __EDITION_VERSIONS_URL__: JSON.stringify(editionVersionsUrl),
      // The build defaults of the two reader switches (sharedReaderFlag.ts, newReader/newReaderFlag.ts), baked in
      // as the app bundle bakes them, so the head script decides as main.tsx does.
      'import.meta.env.VITE_SHARED_READER_DEFAULT': JSON.stringify(defaults.sharedReader ? '1' : ''),
      'import.meta.env.VITE_NEW_READER_DEFAULT': JSON.stringify(defaults.newReader ? '1' : ''),
    },
  })
  const source = result.outputFiles[0].text
  const hash = createHash('sha256').update(source).digest('hex').slice(0, 10)
  return { source, fileName: `assets/reader-boot-${hash}.js` }
}
