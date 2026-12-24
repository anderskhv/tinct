#!/usr/bin/env node
/**
 * After `vite build`: the library's boot.js learns which bundles the reading
 * engine (/lab/library-2-reading.js) imports, so a returning reader's page
 * fetches them with the HTML instead of after the engine has been parsed.
 * A `<link rel=modulepreload>` fetches only the named module, never its
 * imports, so the engine's own bundles started one round trip late
 * (2026-10-10 measurement: 3.7 s to 4.4 s on 4G before the desk could read
 * its data).
 *
 * Replaces the `/*__BRIDGE_DEPS__*​/[]` marker in dist/lab/library_2/boot.js
 * with the sorted list of the engine's static imports (transitively, within
 * dist/). Pure functions are exported for the unit test; the stamp runs only
 * when this file is the entry.
 */
const fs = require('fs')
const path = require('path')

const BRIDGE_URL = '/lab/library-2-reading.js'
const MARKER = '/*__BRIDGE_DEPS__*/[]'
const IMPORT_RE = /\bimport\s*(?:[^'";]*?\bfrom\s*)?["']([^"']+)["']|\bexport\s*(?:\*|\{[^}]*\})\s*from\s*["']([^"']+)["']/g

/**
 * Static import specifiers of one module's source, resolved to site paths.
 * Only relative or absolute paths count: a built module never imports a bare
 * specifier, so `import ws from "ws"` is text (supabase-js's help message
 * inside a template string), not an import.
 */
function staticImports(source, moduleUrl) {
  const found = []
  for (const match of source.matchAll(IMPORT_RE)) {
    const spec = match[1] || match[2]
    if (!spec || !/^\.{0,2}\//.test(spec) || /^\/\//.test(spec)) continue
    const resolved = new URL(spec, 'https://tinct.app' + moduleUrl).pathname
    if (!found.includes(resolved)) found.push(resolved)
  }
  return found
}

/**
 * Every module the bridge imports, transitively, as site paths (sorted). `read`
 * returns a module's source for a site path, or null when it is not a built file;
 * a path that is not a built file is never listed (it would preload a 404).
 */
function bridgeDependencies(read, entry = BRIDGE_URL) {
  const seen = new Set()
  const visit = (url, source) => {
    for (const dep of staticImports(source, url)) {
      if (seen.has(dep) || dep === entry) continue
      const depSource = read(dep)
      if (depSource == null) continue
      seen.add(dep)
      visit(dep, depSource)
    }
  }
  const entrySource = read(entry)
  if (entrySource != null) visit(entry, entrySource)
  return [...seen].sort()
}

function stampBoot(bootSource, deps) {
  if (!bootSource.includes(MARKER)) throw new Error('boot.js has no bridge-dependency marker')
  return bootSource.replace(MARKER, JSON.stringify(deps))
}

const OPENING_MARKER = "/*__READER_OPENING_SCRIPT__*/''"
const OPENING_SCRIPT = /^reader-opening-[0-9a-f]{10}\.js$/

/**
 * The library's app.js learns the reader's opening script by name (scripts/readerBootScript.ts names it by its content
 * hash), so it warms it with the reader's page and the tap finds it in the browser's cache: the reader's head writes it
 * in a round trip after its own head script otherwise (10 Dec 2026).
 */
function stampOpeningScript(appSource, assetNames) {
  if (!appSource.includes(OPENING_MARKER)) throw new Error('library_2/app.js has no reader-opening marker')
  const found = assetNames.filter(name => OPENING_SCRIPT.test(name))
  if (found.length !== 1) throw new Error(`Expected one reader-opening script in dist/assets, found ${found.length}`)
  return appSource.replace(OPENING_MARKER, JSON.stringify(`/assets/${found[0]}`))
}

const NATIVE_BOOKS_MARKER = "/*__NATIVE_BOOKS__*/'/lab/native-books.js'"
const NATIVE_BOOKS_SCRIPT = /^native-books-[\w-]{8}\.js$/

/**
 * The library's catalogue.js learns the native app's book module by name: it is built content-hashed
 * (vite.config.ts), so the reader's bundle, which imports it, keeps it a year instead of revalidating a fixed name on
 * every load (10 Dec 2026). The library imports it only inside the native app.
 */
function stampNativeBooks(catalogueSource, assetNames) {
  if (!catalogueSource.includes(NATIVE_BOOKS_MARKER)) throw new Error('library_2/catalogue.js has no native-books marker')
  const found = assetNames.filter(name => NATIVE_BOOKS_SCRIPT.test(name))
  if (found.length !== 1) throw new Error(`Expected one native-books module in dist/assets, found ${found.length}`)
  return catalogueSource.replace(NATIVE_BOOKS_MARKER, JSON.stringify(`/assets/${found[0]}`))
}

function main() {
  const dist = path.resolve(__dirname, '..', 'dist')
  const read = url => {
    const file = path.join(dist, url)
    return file.startsWith(dist + path.sep) && fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null
  }
  const deps = bridgeDependencies(read)
  if (!deps.length) throw new Error(`No imports found for ${BRIDGE_URL}; was the library built?`)
  const bootPath = path.join(dist, 'lab', 'library_2', 'boot.js')
  fs.writeFileSync(bootPath, stampBoot(fs.readFileSync(bootPath, 'utf8'), deps))
  console.log(`Stamped ${deps.length} reading-engine bundles into lab/library_2/boot.js`)
  const appPath = path.join(dist, 'lab', 'library_2', 'app.js')
  fs.writeFileSync(appPath, stampOpeningScript(fs.readFileSync(appPath, 'utf8'), fs.readdirSync(path.join(dist, 'assets'))))
  console.log('Stamped the reader\'s opening script into lab/library_2/app.js')
  const cataloguePath = path.join(dist, 'lab', 'library_2', 'catalogue.js')
  fs.writeFileSync(cataloguePath, stampNativeBooks(fs.readFileSync(cataloguePath, 'utf8'), fs.readdirSync(path.join(dist, 'assets'))))
  console.log('Stamped the native books module into lab/library_2/catalogue.js')
}

module.exports = { BRIDGE_URL, MARKER, OPENING_MARKER, NATIVE_BOOKS_MARKER, staticImports, bridgeDependencies, stampBoot, stampOpeningScript, stampNativeBooks }

if (require.main === module) main()
