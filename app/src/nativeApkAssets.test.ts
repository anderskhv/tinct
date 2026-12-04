import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  NATIVE_CACHED_PREFIXES, NATIVE_REMOTE_EXCLUDED, NATIVE_REMOTE_PREFIXES, nativeAssetFate,
} from '../scripts/android/native-assets.mjs'

/**
 * The Android APK carries the app, the Bible and Frankenstein, and leaves website-only files and most
 * books' library images out (scripts/android/native-assets.mjs, prepare-assets.mjs). What it leaves out
 * but the app shows must be served by the native fallback (NativeBooksStore.remote).
 */
const javaStore = readFileSync(resolve(process.cwd(), 'android/app/src/main/java/app/tinct/reader/NativeBooksStore.java'), 'utf8')
const javaActivity = readFileSync(resolve(process.cwd(), 'android/app/src/main/java/app/tinct/reader/MainActivity.java'), 'utf8')
function javaList(name: string): string[] {
  const match = new RegExp(`static final String\\[\\] ${name} = \\{([^}]*)\\}`).exec(javaStore)
  if (!match) throw new Error('No Java list ' + name)
  return [...match[1].matchAll(/"([^"]*)"/g)].map(item => item[1])
}
/** The Java rule (NativeBooksStore.servesRemotely), restated for the files on disk. */
function servesRemotely(path: string): boolean {
  if (!path.startsWith('/') || /\.\.|\/\/|[?#\\]/.test(path)) return false
  if (NATIVE_REMOTE_EXCLUDED.some((prefix: string) => path.startsWith(prefix))) return false
  return NATIVE_REMOTE_PREFIXES.some((prefix: string) => path.startsWith(prefix))
}
const context = {
  bundledBooks: ['frankenstein', 'bible'],
  bookIds: ['frankenstein', 'bible', 'odyssey', 'candide', 'niels-lyhne', 'pinocchio', 'pride-and-prejudice'],
  keep: ['lab/library_2/assets/author-flaps/mary-shelley.jpg', 'lab/library_2/assets/author-flaps/bible-collection.jpg'],
}

describe('the native app and its asset rule name the same tinct.app paths', () => {
  it('the Java fallback serves, keeps and refuses exactly the prefixes the build script plans for', () => {
    expect(javaList('REMOTE_PREFIXES')).toEqual([...NATIVE_REMOTE_PREFIXES])
    expect(javaList('CACHED_PREFIXES')).toEqual([...NATIVE_CACHED_PREFIXES])
    expect(javaList('REMOTE_EXCLUDED')).toEqual([...NATIVE_REMOTE_EXCLUDED])
    for (const prefix of NATIVE_CACHED_PREFIXES) expect(servesRemotely(prefix + 'x.webp'), prefix).toBe(true)
    // The activity intercepts by the store's own rule rather than a second list.
    expect(javaActivity).toContain('NativeBooksStore.servesRemotely(request.getUrl().getPath())')
    expect(javaStore).toMatch(/REMOTE_CACHE_LIMIT = 100L \* 1024 \* 1024/)
  })

  it('never fetches a path that could leave the public folders', () => {
    for (const path of ['/data/../x.json', '/covers//v2/a.webp', '/data/a.json?x', '/data/a#b', 'data/a.json', '/lab/library_2/index.html',
      '/lab/library_2/assets/scenes/room-wide-v2.mp4', '/lab/library_2/assets\\..\\x', '/assets/index.js', '/native-books/index.json'])
      expect(servesRemotely(path), path).toBe(false)
    for (const path of ['/data/edition-migrations/odyssey.positions.json', '/covers/v2/odyssey.webp', '/lab/library_2/assets/author-flaps/homer.jpg'])
      expect(servesRemotely(path), path).toBe(true)
  })
})

describe('nativeAssetFate', () => {
  it('drops pages and art only the website requests', () => {
    for (const path of ['assets/about-v20/about-v21.js', 'lab/try/frames/desktop-01.webp', 'email-art/library.jpg', 'hero-bg.png',
      'og-image.png', 'brand/20260921/books/odyssey.jpg', 'brand/20261201/books/odyssey.jpg', 'covers/archive-2026-11/v2/odyssey.webp',
      'covers/archive-2026-11/library-paintings/covers/frankenstein-960.webp', 'brand/20261125/share-tinct-1200x630.jpg', 'demo-screens/read.jpg',
      'lab/library_2/assets/scenes/room-wide-v2.mp4', 'lab/library_2/assets/frankenstein-character-studies.png'])
      expect(nativeAssetFate(path, context), path).toBe('website-only')
  })

  it('reads other books\' library images, pictures and recovery maps on demand', () => {
    for (const path of ['lab/library_2/assets/author-flaps/homer.jpg', 'lab/library_2/assets/odyssey.jpg', 'lab/library_2/assets/covers/odyssey-960.webp',
      'lab/library_2/assets/thumbs/candide.webp', 'lab/library_2/assets/niels-lyhne.jpg', 'covers/v2/odyssey.webp', 'covers/v2/odyssey@2x.webp',
      'data/edition-migrations/odyssey.highlights.json', 'data/figures/pinocchio/f1.jpg'])
      expect(nativeAssetFate(path, context), path).toBe('on-demand')
  })

  it('keeps the app, the library\'s rooms and every file of the bundled books', () => {
    for (const path of ['index.html', 'assets/index-abc.js', 'lab/library_2/app.js', 'lab/library_2/author-images.json', 'fonts/tinct-fonts.css',
      'brand/20260921/favicon.svg', 'brand/conjecture/conjecture-institute-cream.png',
      'lab/library_2/assets/frankenstein.jpg', 'lab/library_2/assets/covers/frankenstein-480.webp', 'lab/library_2/assets/thumbs/frankenstein.webp',
      'lab/library_2/assets/bible.jpg', 'lab/library_2/assets/author-flaps/mary-shelley.jpg', 'lab/library_2/assets/author-flaps/bible-collection.jpg',
      'lab/library_2/assets/mary-shelley-portrait.jpg', 'lab/library_2/assets/frankenstein-character-ink.png',
      'lab/library_2/assets/room.jpg', 'lab/library_2/assets/room-wide-v2.jpg', 'lab/library_2/assets/scene-odyssey-phone.jpg',
      'lab/library_2/assets/table-night-wide.jpg', 'lab/library_2/assets/spines/spine-cloth.jpg', 'lab/library_2/assets/authors/homer.jpg',
      'covers/v2/frankenstein.webp', 'covers/v2/bible.webp', 'data/edition-migrations/frankenstein.positions.json',
      'data/editions/bible-kjv-en.json', 'data/editions-chapters/bible-kjv-en/manifest.json', 'data/characters/frankenstein.v1.json',
      'data/dict/s.json', 'data/onboarding/odyssey.json', 'native-books/index.json', 'lab/prefaces/frankenstein.json'])
      expect(nativeAssetFate(path, context), path).toBe('bundled')
  })

  it('serves every on-demand file of the real public folder through the native fallback, images from the kept cache', () => {
    const root = resolve(process.cwd(), 'public')
    const bookIds = readdirSync(join(root, 'covers/v2')).map(name => name.replace(/(@2x)?\.webp$/, ''))
    const onDemand: string[] = []
    const walk = (relative: string) => {
      for (const name of readdirSync(join(root, relative))) {
        const path = relative ? relative + '/' + name : name
        if (statSync(join(root, path)).isDirectory()) walk(path)
        else if (nativeAssetFate(path, { ...context, bookIds }) === 'on-demand') onDemand.push(path)
      }
    }
    for (const folder of ['covers', 'data/edition-migrations', 'data/figures', 'lab/library_2']) walk(folder)
    expect(onDemand.length).toBeGreaterThan(300)
    for (const path of onDemand) {
      expect(servesRemotely('/' + path), path).toBe(true)
      if (/\.(jpg|png|webp)$/.test(path)) expect(NATIVE_CACHED_PREFIXES.some((prefix: string) => ('/' + path).startsWith(prefix)), path).toBe(true)
    }
    // The bundled books keep their painting, its copies and their author's portrait.
    for (const id of context.bundledBooks) expect(onDemand.filter(path => path.includes('/' + id + '.') || path.includes('/' + id + '-'))).toEqual([])
  })
})
