import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const require = createRequire(import.meta.url)
const { bridgeDependencies, stampBoot, stampOpeningScript, stampNativeBooks, staticImports, MARKER, OPENING_MARKER, NATIVE_BOOKS_MARKER } = require('../scripts/stamp-library-bridge-preloads.cjs') as {
  stampOpeningScript: (app: string, assetNames: string[]) => string
  stampNativeBooks: (catalogue: string, assetNames: string[]) => string
  NATIVE_BOOKS_MARKER: string
  OPENING_MARKER: string
  bridgeDependencies: (read: (url: string) => string | null, entry?: string) => string[]
  stampBoot: (boot: string, deps: string[]) => string
  staticImports: (source: string, url: string) => string[]
  MARKER: string
}

const built: Record<string, string> = {
  '/lab/library-2-reading.js': 'import{a as b}from"../assets/labAuth-Dv0hYOe9.js";import"../assets/cloud-DKJncyOw.js";import{c}from"../assets/shared-index-DEwtTf7j.js";const x=()=>import("/lab/native-books.js");',
  '/assets/labAuth-Dv0hYOe9.js': 'import{s}from"./supabase-uUM7RQ8s.js";export*from"./authCookie-BLkU2oHV.js";',
  '/assets/cloud-DKJncyOw.js': 'import{s}from"./supabase-uUM7RQ8s.js";export const c=1',
  '/assets/shared-index-DEwtTf7j.js': 'export const c=2',
  '/assets/supabase-uUM7RQ8s.js': 'export const s=3',
  '/assets/authCookie-BLkU2oHV.js': 'export const a=4',
}

describe('stamp-library-bridge-preloads', () => {
  it('finds the static imports of built modules, resolved against the module itself', () => {
    expect(staticImports(built['/lab/library-2-reading.js'], '/lab/library-2-reading.js')).toEqual([
      '/assets/labAuth-Dv0hYOe9.js', '/assets/cloud-DKJncyOw.js', '/assets/shared-index-DEwtTf7j.js',
    ])
    expect(staticImports(built['/assets/labAuth-Dv0hYOe9.js'], '/assets/labAuth-Dv0hYOe9.js')).toEqual(['/assets/supabase-uUM7RQ8s.js', '/assets/authCookie-BLkU2oHV.js'])
  })
  it('lists the reading engine\'s bundles transitively, once each, sorted, without dynamic imports or the entry', () => {
    expect(bridgeDependencies(url => built[url] ?? null)).toEqual([
      '/assets/authCookie-BLkU2oHV.js', '/assets/cloud-DKJncyOw.js', '/assets/labAuth-Dv0hYOe9.js', '/assets/shared-index-DEwtTf7j.js', '/assets/supabase-uUM7RQ8s.js',
    ])
  })
  it('ignores import-like text inside strings: bare specifiers and paths that are not built files are never preloaded', () => {
    // supabase-js carries a help message "import ws from \"ws\"" in a template string; it once stamped "/assets/ws" (404 on every library load).
    const withHelp: Record<string, string> = {
      '/lab/library-2-reading.js': 'import{s}from"../assets/supabase-uUM7RQ8s.js";',
      '/assets/supabase-uUM7RQ8s.js': 'const m=`install "ws":\nimport ws from "ws"\nnew RealtimeClient()`;const n=`see import x from "./not-built.js"`;export const s=3',
    }
    expect(staticImports(withHelp['/assets/supabase-uUM7RQ8s.js'], '/assets/supabase-uUM7RQ8s.js')).toEqual(['/assets/not-built.js'])
    expect(bridgeDependencies(url => withHelp[url] ?? null)).toEqual(['/assets/supabase-uUM7RQ8s.js'])
  })
  it('replaces the marker in boot.js with the list and refuses a boot.js without it', () => {
    const boot = `for(const dep of ${MARKER}){preload(dep)}`
    expect(stampBoot(boot, ['/assets/a-12345678.js'])).toBe('for(const dep of ["/assets/a-12345678.js"]){preload(dep)}')
    expect(() => stampBoot('nothing here', [])).toThrow(/marker/)
  })
  it('the source boot.js carries the marker exactly once, so the build can stamp it', async () => {
    const { readFileSync } = await import('node:fs')
    const boot = readFileSync(new URL('../public/lab/library_2/boot.js', import.meta.url), 'utf8')
    expect(boot.split(MARKER).length).toBe(2)
  })
  it('names the reader\'s opening script in the library, so the library warms it before the tap (10 Dec 2026)', async () => {
    const { readFileSync } = await import('node:fs')
    const app = readFileSync(new URL('../public/lab/library_2/app.js', import.meta.url), 'utf8')
    expect(app).toContain(OPENING_MARKER)
    const stamped = stampOpeningScript(app, ['index-CXbO7Orb.js', 'reader-boot-995a94b800.js', 'reader-opening-d895763156.js'])
    expect(stamped).toContain(`const NEW_OPENING_SCRIPT="/assets/reader-opening-d895763156.js";`)
    expect(stamped).not.toContain(OPENING_MARKER)
    expect(() => stampOpeningScript(app, ['reader-boot-995a94b800.js'])).toThrow(/found 0/)
    expect(() => stampOpeningScript(app, ['reader-opening-d895763156.js', 'reader-opening-0000000000.js'])).toThrow(/found 2/)
    expect(() => stampOpeningScript('const x=1', ['reader-opening-d895763156.js'])).toThrow(/marker/)
  })
  it('tells the library\'s catalogue the content-hashed native books module, which the reader\'s bundle imports too', () => {
    const catalogue = readFileSync('public/lab/library_2/catalogue.js', 'utf8')
    expect(catalogue).toContain(NATIVE_BOOKS_MARKER)
    const stamped = stampNativeBooks(catalogue, ['index-AbCd1234.js', 'native-books-Xy_Z9-8a.js', 'labAuth-Dv0hYOe9.js'])
    expect(stamped).toContain(`import("/assets/native-books-Xy_Z9-8a.js")`)
    expect(stamped).not.toContain('/lab/native-books.js')
    expect(() => stampNativeBooks(catalogue, ['index-AbCd1234.js'])).toThrow(/native-books/)
    expect(() => stampNativeBooks('import("/lab/native-books.js")', ['native-books-Xy_Z9-8a.js'])).toThrow(/marker/)
  })
})
