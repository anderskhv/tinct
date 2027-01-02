import { BOOKS } from './src/data/bookRegistry'
import { buildNativeBooks } from './scripts/android/native-books'
import { packAllEditions, writePackedEditions, type PackedEdition } from './scripts/chapter-packs'
import { buildEditionVersions, editionVersionsAsset } from './scripts/edition-versions'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import type { IncomingMessage, ServerResponse } from 'http'
import fs from 'fs'
import path from 'path'
import { serializePreReaderCatalogue } from './src/preReader/catalogue'
import { addLibraryReadingStructures } from './src/preReader/libraryReadingStructure'
import { legacyLabPageRedirect } from './src/lab/labRoute'
import { accountPageRedirect } from './src/cards/cardRoutes'
import { buildReaderBootScript, buildReaderOpeningScript } from './scripts/readerBootScript'
import { book3dWarmList, newReaderFirstPageFiles, readerWarmList, type WarmChunk } from './scripts/readerWarmList'
import { PHONE_LEATHER_SRC } from './src/lab/newReader/opening/phoneShelf'
import { buildSharedReaderActivation } from './scripts/build-shared-reader-activation.mjs'
import { buildNewReaderActivation } from './scripts/build-new-reader-activation.mjs'
import { buildBook3dActivation } from './scripts/build-book3d-activation.mjs'

const serializedPreReaderCatalogue = JSON.stringify(addLibraryReadingStructures(
  serializePreReaderCatalogue(),
  path.resolve(process.cwd(), 'public'),
))

// The library introduction serves these exact approved text files.
const entryPrefaces = new Map(JSON.parse(serializedPreReaderCatalogue).books.flatMap((book: { id: string }) => {
  const file = path.resolve(process.cwd(), 'src/data/prefaces', `${book.id}.txt`)
  return fs.existsSync(file) ? [[book.id, JSON.stringify({bookId:book.id, language:'en', paragraphs:fs.readFileSync(file,'utf8').trim().split(/\n\s*\n/)})]] : []
}))

// The served chapter files, computed once per build (the native catalogue and dist share them).
let packedEditionsCache: Map<string, PackedEdition> | null = null
const packedEditions = () => (packedEditionsCache ??= packAllEditions(path.resolve(process.cwd(), 'public')))
// Each edition file's content tag (scripts/edition-versions.ts), as one content-named asset. Builds only: the dev server
// serves the source files under the 'dev' version.
let editionVersionsCache: ReturnType<typeof editionVersionsAsset> | null = null
const editionVersions = () => (editionVersionsCache ??= editionVersionsAsset(buildEditionVersions(path.resolve(process.cwd(), 'public'), packedEditions())))

/**
 * The new reader's state page on the dev server (docs/design/reader-redesign/build/STATE-PAGE.md § 2): the fixture
 * and the harness of scripts/reader-states/, inline, first in <head>. Loaded here only for `?state=` on the dev
 * server; a build never calls it, so neither ever reaches dist.
 */
async function readerStatePage(id: string) {
  const { pathToFileURL } = await import('url')
  const statePage = path.resolve(process.cwd(), 'scripts/reader-states')
  const { harnessSource, pageFixture, prepareStatePage } = await import(pathToFileURL(path.join(statePage, 'fixtures.mjs')).href)
  await prepareStatePage()
  const fixture = pageFixture(id)
  if (!fixture) return null
  const json = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c')
  const supabase = process.env.VITE_SUPABASE_URL ? new URL(process.env.VITE_SUPABASE_URL).origin : ''
  return [
    { tag: 'script', children: `window.__tinctHarness = ${json({ supabase })}; window.__tinctFixture = ${json(fixture)}`, injectTo: 'head-prepend' as const },
    { tag: 'script', children: harnessSource(), injectTo: 'head-prepend' as const },
  ]
}

export default defineConfig(({ mode, command }) => {
  // Production is serialized and accepted by GitHub Actions. Workers Builds
  // otherwise races it and replaces content-hashed assets during acceptance.
  if (command === 'build' && process.env.WORKERS_CI === '1') {
    throw new Error('Tinct production builds run through GitHub Actions only; Workers Builds is disabled to prevent competing deployments.')
  }
  const env = loadEnv(mode, process.cwd(), '')
  const isCapacitor = process.env.CAPACITOR === 'true'

  // Cloudflare Workers Builds has no app/.env. These are public client values
  // already required by verify-bundle and present in the live browser bundle.
  // Local builds still fail loudly if .env is missing.
  if (command === 'build' && (process.env.CI || process.env.WORKERS_CI)) {
    const publicClientEnv: Record<string, string> = {
      VITE_SUPABASE_URL: 'https://yazjyiqsxjystvpkyouk.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inlhemp5aXFzeGp5c3R2cGt5b3VrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQwMTA2MTQsImV4cCI6MjA4OTU4NjYxNH0.VyNjCyb5Tc1T1wx5nwZsvWGmwK67FHaB2Ptrtu4EeJA',
      VITE_AUDIO_BASE_URL: 'https://tinct.app',
    }
    for (const [key, value] of Object.entries(publicClientEnv)) {
      if (!env[key]) {
        env[key] = value
        process.env[key] = value
      }
    }
  }

  // Guard: production builds (web AND Capacitor/Android) must ship with
  // Supabase + audio env vars baked in. A silent build with empty
  // VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY shipped an "Auth not configured"
  // outage to tinct.app twice on 2026-04-22/23 — the Supabase client init
  // returns null when these are empty, every auth call returns "Auth not
  // configured", and there's no server-side signal to catch it. Fail loudly.
  if (command === 'build' && !process.env.SKIP_ENV_CHECK) {
    const required = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY', 'VITE_AUDIO_BASE_URL']
    const missing = required.filter(k => !env[k])
    if (missing.length) {
      throw new Error(
        `\n\n✗ Build aborted: required env vars are missing:\n  ${missing.join('\n  ')}\n\n` +
        `These must be set in .env (same directory as vite.config.ts) before running npm run build.\n` +
        `Without them, the deployed app will have broken auth and audio and will NOT show errors at build time.\n\n` +
        `If you're sure you want to proceed (e.g. offline dev preview), set SKIP_ENV_CHECK=1.\n`
      )
    }
  }

  // Stable per-build identifier used to cache-bust /data/editions/*.json
  // requests on republish (the JSONs themselves are not content-hashed). In
  // dev we pin to "dev" so the param doesn't churn on every HMR cycle.
  const buildVersion = command === 'build'
    ? `${Date.now().toString(36)}`
    : 'dev'

  let readerBootBuild: ReturnType<typeof buildReaderBootScript> | null = null
  const readerBootDefaults = { sharedReader: env.VITE_SHARED_READER_DEFAULT === '1', newReader: env.VITE_NEW_READER_DEFAULT !== '0' }
  let readerOpeningBuild: ReturnType<typeof buildReaderOpeningScript> | null = null
  const readerOpening = () => (readerOpeningBuild ??= buildReaderOpeningScript(process.cwd()))
  const editionVersionsUrl = command === 'build' ? `/${editionVersions().fileName}` : ''
  const readerBoot = () => (readerBootBuild ??= buildReaderBootScript(buildVersion, process.cwd(), readerBootDefaults, `/${readerOpening().fileName}`, editionVersionsUrl))

  return {
  define: {
    __BUILD_VERSION__: JSON.stringify(buildVersion),
    __EDITION_VERSIONS_URL__: JSON.stringify(editionVersionsUrl),
  },
  base: isCapacitor ? './' : '/',
  build: {
    // The new reader's book drawings (src/lab/newReader/realism/*.svg) and the board's cloth photo (*.webp) stay
    // separate files, fetched once the reader is ready, so they never add to the stylesheet read before it (owner
    // round 1, item 1; the cloth board, 10 Dec 2026).
    assetsInlineLimit: (file: string) => (/[\\/]newReader[\\/]realism[\\/][^\\/]+\.(svg|webp)$/.test(file) ? false : undefined),
    rollupOptions: {
      input: {
        index: path.resolve(process.cwd(), 'index.html'),
        labAuthStatus: path.resolve(process.cwd(), 'src/labAuthStatus.ts'),
        labSignIn: path.resolve(process.cwd(), 'src/labSignIn.ts'),
        libraryTwoAssistant: path.resolve(process.cwd(), 'src/libraryTwoAssistant.tsx'),
        libraryTwoReading: path.resolve(process.cwd(), 'src/libraryTwoReading.ts'),
        libraryAdd: path.resolve(process.cwd(), 'src/libraryAdd.ts'),
        nativeBooks: path.resolve(process.cwd(), 'src/utils/nativeBooks.ts'),
        // The account cards over the library (CARDS-BRIEF.md); the reader imports them itself.
        libraryCards: path.resolve(process.cwd(), 'src/cards/libraryCards.ts'),
        // Social (ship 3): a profile page's script and the admin view. Served only while SOCIAL_FRIENDS is on.
        profilePage: path.resolve(process.cwd(), 'src/social/profilePage.ts'),
        adminSocialPage: path.resolve(process.cwd(), 'src/social/adminSocialPage.ts'),
      },
      output: {
        // Reserve index-* for the real reader entry. Native plugin entrypoints
        // also use index.ts; their lazy chunks must not impersonate the app
        // in shell stamping, production checks or offline registration.
        // Print shares the code that places a drawn initial (core/initials.ts) with the new reader, so it is a small
        // chunk of its own, preloaded with the core. The name initials-* stays with the table of drawings (V9).
        chunkFileNames: chunk => chunk.name === 'index' ? 'assets/shared-index-[hash].js'
          : chunk.moduleIds.some(id => /[\\/]newReader[\\/]core[\\/]initials\.ts$/.test(id)) && chunk.name === 'initials' ? 'assets/initial-letter-[hash].js'
          : 'assets/[name]-[hash].js',
        entryFileNames: chunk => chunk.name === 'labAuthStatus'
          ? 'lab/auth-status.js'
          : chunk.name === 'labSignIn'
            ? 'lab/sign-in-runtime.js'
            : chunk.name === 'libraryTwoAssistant'
                ? 'lab/library-2-assistant.js'
              // Named by content, so the reader's bundle imports it from a file kept a year instead of revalidating a
              // fixed name on every load (10 Dec 2026); the library's catalogue.js is told its name after the build
              // (scripts/stamp-library-bridge-preloads.cjs stampNativeBooks).
              : chunk.name === 'nativeBooks'
                ? 'assets/native-books-[hash].js'
              : chunk.name === 'libraryTwoReading'
                ? 'lab/library-2-reading.js'
              : chunk.name === 'libraryAdd'
                ? 'lab/library-add.js'
              : chunk.name === 'libraryCards'
                ? 'lab/account-cards.js'
              : chunk.name === 'profilePage'
                ? 'lab/social-profile.js'
              : chunk.name === 'adminSocialPage'
                ? 'lab/admin-social-runtime.js'
              : 'assets/[name]-[hash].js',
      },
    },
  },
  plugins: [
    react(),
    {
      // The Library imports this fixed-name ES module outside Vite's graph.
      // Vite's web build uses preserveEntrySignatures=false, which can erase
      // named exports from an otherwise unused Rollup entry. Emit this one
      // asset from the canonical React helper with its build default baked in.
      name: 'shared-reader-activation',
      apply: 'build',
      async generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'lab/shared-reader-activation.js',
          source: await buildSharedReaderActivation(env.VITE_SHARED_READER_DEFAULT === '1') })
      },
    },
    {
      // The new reader's switch for the static Library (docs/design/reader-redesign/build/FLAG.md § 3),
      // emitted the same way, its build default baked in; verify-bundle checks it against the rollout phase.
      name: 'new-reader-activation',
      apply: 'build',
      async generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'lab/new-reader-activation.js',
          source: await buildNewReaderActivation(env.VITE_NEW_READER_DEFAULT !== '0') })
      },
    },
    {
      // The 3D book's switch for the static Library, emitted the same way: the library opens a book as the reader will
      // show it (src/book3dActivation.ts; library_2/app.js `book3dShows`).
      name: 'book3d-activation',
      buildStart() {
        this.emitFile({ type: 'chunk', id: path.resolve(process.cwd(), 'src/lab/newReader/book3d/prepare.ts'), name: 'prepareBook3d', preserveSignature: 'strict' })
      },
      apply: 'build',
      async generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'lab/book3d-activation.js', source: await buildBook3dActivation() })
      },
    },
    {
      // Each edition file's content tag (scripts/edition-versions.ts): the reader asks for book text under it.
      name: 'edition-versions',
      apply: 'build',
      generateBundle() {
        const asset = editionVersions()
        this.emitFile({ type: 'asset', fileName: asset.fileName, source: asset.source })
      },
    },
    {
      // The reader's files the library warms while it is idle (scripts/readerWarmList.ts; library_2/app.js warmReader).
      name: 'reader-warm',
      apply: () => !isCapacitor,
      enforce: 'post',
      generateBundle(_options, bundle) {
        if (command !== 'build') return
        const list = readerWarmList(bundle as unknown as Record<string, WarmChunk>, fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8'))
        // The reader's head script first: it blocks the reader's first frame (the book opening's too), and it is not in
        // the bundle's graph (speed pass, 10 Dec 2026: a cold fetch of it cost a round trip after the tap).
        // The edition-versions map next: the head script reads it before it can start the book's text.
        list.files.unshift(`/${readerBoot().fileName}`, editionVersionsUrl)
        // `opening`, warmed with the standard opening (library_2/app.js warmReader): what a phone's first book opening
        // otherwise fetches under the motion, the reading face a reader who never chose one reads in (the reader's head
        // script preloads it, but only once the tap has brought the reader's page) and the leather the book is bound in
        // (Anders, 18 Dec 2026: "my first book opening on phone was rather choppy, my second one was smooth").
        // The face's address is read from readerBoot.ts as text: importing that module here would bring the reader's own
        // modules into the build's configuration.
        const face = /READER_BOOT_DEFAULT_FACE_URL = '(\/fonts\/[^']+\.woff2)'/.exec(fs.readFileSync(path.resolve(process.cwd(), 'src/lab/readerBoot.ts'), 'utf8'))?.[1]
        if (!face) throw new Error('reader-warm: READER_BOOT_DEFAULT_FACE_URL not found in src/lab/readerBoot.ts')
        // `openingDesk`, warmed with the standard opening on a desktop: the pictures the new reader's own bundles and styles name
        // (the leather book's plate: its leather, shades and leaf edges) and the endpaper's worker, which a first opening otherwise fetches and
        // decodes while the book flies and opens.
        const pictures: string[] = []
        for (const file of list.newReader) {
          const item = (bundle as Record<string, { type: string; code?: string; source?: string | Uint8Array }>)[file.slice(1)]
          const text = item?.type === 'chunk' ? item.code ?? '' : typeof item?.source === 'string' ? item.source : item?.source ? Buffer.from(item.source).toString('utf8') : ''
          for (const match of text.matchAll(/assets\/[\w.-]+\.(?:webp|svg|png|jpe?g)|assets\/marble\.worker-[\w-]+\.js/g)) if (bundle[match[0]] && !pictures.includes(`/${match[0]}`)) pictures.push(`/${match[0]}`)
        }
        this.emitFile({ type: 'asset', fileName: 'lab/reader-warm.json', source: JSON.stringify({ ...list, opening: [face, PHONE_LEATHER_SRC], openingDesk: pictures }) })
        // The 3D book's files, in a list of their own: fetched ahead only where the reader will show it (library_2/app.js warmBook3d).
        const threeD = book3dWarmList(bundle as unknown as Record<string, WarmChunk>, fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8'))
        for (const file of [...threeD]) {
          const item = (bundle as Record<string, { type: string; code?: string }>)[file.slice(1)]
          for (const match of (item?.type === 'chunk' ? item.code ?? '' : '').matchAll(/assets\/[\w.-]+\.(?:webp|svg|png|jpe?g)/g)) if (bundle[match[0]] && !threeD.includes(`/${match[0]}`) && !pictures.includes(`/${match[0]}`)) threeD.push(`/${match[0]}`)
        }
        const prepare = Object.values(bundle).find(item => item.type === 'chunk' && item.name === 'prepareBook3d')
        if (!prepare) throw new Error('Missing isolated 3D stage entry')
        this.emitFile({ type: 'asset', fileName: 'lab/book3d-warm.json', source: JSON.stringify({ files: threeD, prepare: '/' + prepare.fileName }) })
      },
    },
    {
      // The reader's head script: starts the opening chapter's requests and
      // paints the stored paper before the app bundle runs (src/lab/readerBoot.ts).
      name: 'reader-boot',
      apply: () => !isCapacitor,
      configureServer(server) {
        // The state page's canned files (scripts/reader-states/canned/), dev server only.
        server.middlewares.use('/__state/', (req: IncomingMessage, res: ServerResponse, next: () => void) => {
          const root = path.resolve(process.cwd(), 'scripts/reader-states/canned')
          const file = path.join(root, decodeURIComponent((req.url || '/').split('?')[0]))
          if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) return next()
          res.writeHead(200, { 'Content-Type': file.endsWith('.wav') ? 'audio/wav' : 'application/json', 'Cache-Control': 'no-store' })
          res.end(fs.readFileSync(file))
        })
        server.middlewares.use('/lab/reader-boot.js', (_req: IncomingMessage, res: ServerResponse) => {
          res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' })
          res.end(buildReaderBootScript(buildVersion, process.cwd(), readerBootDefaults).source)
        })
        // The book opening the head script loads when the library hands one over (src/lab/readerOpeningEntry.ts).
        server.middlewares.use('/lab/reader-opening.js', (_req: IncomingMessage, res: ServerResponse) => {
          res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' })
          res.end(buildReaderOpeningScript(process.cwd()).source)
        })
      },
      transformIndexHtml: {
        order: 'post',
        async handler(_html, ctx) {
          if (path.resolve(ctx.filename) !== path.resolve(process.cwd(), 'index.html')) return
          const src = command === 'build' ? `/${readerBoot().fileName}` : '/lab/reader-boot.js'
          // English hyphenation is lazy-loaded, but the first page is measured
          // with it (LabApp waits for it briefly); fetch it beside the bundle.
          const hyphenation = Object.values(ctx.bundle ?? {}).filter(chunk => chunk.type === 'chunk'
            && chunk.moduleIds.some(id => /[\\/]node_modules[\\/](?:hypher|hyphenation\.en-us)[\\/]/.test(id)))
          // The /try page's reader (/reader?demo=try): on the dev server its demo script goes first, as the Worker
          // adds it in production (worker/routes/seo.ts withTryDemo); the built app.html never carries it.
          const tryDemo = command !== 'build' && /[?&]demo=try(?:&|$)/.test(ctx.originalUrl || '')
          // The new reader's state page (/reader?state=F021, docs/design/reader-redesign/build/STATE-PAGE.md § 2): on the dev
          // server only, its fixture and harness go first, as scripts/reader-states/serve.mjs puts them in a built page.
          const stateId = command !== 'build' && /[?&]state=[A-Z]\d+/.test(ctx.originalUrl || '') ? new URL(ctx.originalUrl || '/', 'http://dev').searchParams.get('state') : null
          const statePage = stateId ? await readerStatePage(stateId) : null
          // The new reader's first-page bundles, named for the head script, which asks for them only with the switch on
          // (readerBootEntry.ts NEW_READER_PRELOAD_META). Placed before the head script so it can read them.
          const nrFirstPage = command === 'build' && ctx.bundle
            ? newReaderFirstPageFiles(ctx.bundle as unknown as Record<string, WarmChunk>, fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8'))
            : []
          return [
            ...(statePage ?? []),
            ...(tryDemo ? [{ tag: 'script', attrs: { src: '/lab/try/reader-demo.js' }, injectTo: 'head-prepend' as const }] : []),
            ...(nrFirstPage.length ? [{ tag: 'meta', attrs: { name: 'tinct-new-reader-preload', content: nrFirstPage.join(' ') }, injectTo: 'head-prepend' as const }] : []),
            { tag: 'script', attrs: { src }, injectTo: 'head-prepend' },
            ...hyphenation.map(chunk => ({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: `/${chunk.fileName}` }, injectTo: 'head' as const })),
          ]
        },
      },
      generateBundle() {
        if (command !== 'build') return
        const boot = readerBoot()
        this.emitFile({ type: 'asset', fileName: boot.fileName, source: boot.source })
        const opening = readerOpening()
        this.emitFile({ type: 'asset', fileName: opening.fileName, source: opening.source })
      },
    },
    {
      // The library search's catalogue parts on the dev server, as `npm run build` makes them
      // (scripts/build-catalogue-shards.mjs): without them the search worker falls back to the
      // whole 7.9 MB catalogue, whose parse took the dev page (and the browser tests) to ~1.9 GB.
      name: 'lab-catalogue-shards',
      configureServer(server) {
        const whole = path.resolve(process.cwd(), 'public/lab/addbook/data/catalog.json.gz')
        let parts: Promise<Record<string, Buffer>> | null = null, partsFor = 0
        const build = async () => {
          const { gunzipSync, gzipSync } = await import('zlib')
          // Loaded by Node at run time (not bundled into this config): the build's own split.
          const { pathToFileURL } = await import('url')
          const { splitCatalogue } = await import(pathToFileURL(path.resolve(process.cwd(), 'scripts/build-catalogue-shards.mjs')).href)
          const { english, more } = splitCatalogue(JSON.parse(gunzipSync(fs.readFileSync(whole)).toString('utf8')))
          return { 'catalog-en.json.gz': gzipSync(Buffer.from(JSON.stringify(english))), 'catalog-more.json.gz': gzipSync(Buffer.from(JSON.stringify(more))) }
        }
        server.middlewares.use('/lab/addbook/data/', (req: IncomingMessage, res: ServerResponse, next: () => void) => {
          const name = (req.url || '').split('?')[0].replace(/^\//, '')
          if (name !== 'catalog-en.json.gz' && name !== 'catalog-more.json.gz') return next()
          let stamp = 0
          try { stamp = fs.statSync(whole).mtimeMs } catch { return next() }
          if (!parts || partsFor !== stamp) { parts = build(); partsFor = stamp; parts.catch(() => { parts = null }) }
          parts.then(files => {
            res.writeHead(200, { 'Content-Type': 'application/gzip', 'Cache-Control': 'no-store' })
            res.end(files[name])
          }, () => next())
        })
      },
    },
    {
      name: 'lab-pre-reader-catalogue',
      configureServer(server) {
        server.middlewares.use('/lab/prefaces/', (req,res) => {
          const id=decodeURIComponent((req.url || '').split('?')[0].replace(/^\//,'').replace(/\.json$/,''))
          const source=entryPrefaces.get(id)
          res.writeHead(source ? 200 : 404, {'Content-Type':'application/json; charset=utf-8'})
          res.end(source || '{}')
        })
        server.middlewares.use('/lab/catalogue.json', (_req, res) => {
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
          res.end(serializedPreReaderCatalogue)
        })
      },
      generateBundle() {
        const native = buildNativeBooks(path.resolve(process.cwd(), 'public'), BOOKS, JSON.parse(serializedPreReaderCatalogue), entryPrefaces as Map<string, string>, packedEditions())
        this.emitFile({type:'asset', fileName:'native-books/index.json', source:native.index})
        for (const [fileName, source] of Object.entries(native.manifests)) this.emitFile({type:'asset', fileName, source})
        for(const [id,source] of entryPrefaces) this.emitFile({type:'asset',fileName:`lab/prefaces/${id}.json`,source:source as string})
        this.emitFile({
          type: 'asset',
          fileName: 'lab/catalogue.json',
          source: serializedPreReaderCatalogue,
        })
      },
      // Vite copies public/ into dist before writing the bundle; the chapter
      // shards it copied are replaced by their packs (scripts/chapter-packs.ts):
      // the Worker's free plan holds 20,000 static files.
      writeBundle(options) {
        const outDir = options.dir || path.resolve(process.cwd(), 'dist')
        const result = writePackedEditions(outDir, packedEditions())
        console.log(`[chapter-packs] ${result.editions} editions: ${result.removed} chapter files replaced by ${result.written} packs and manifests`)
      },
    },
    {
      name: 'anthropic-proxy',
      configureServer(server) {
        // Mirror the promoted public homepage while keeping the lab routes
        // available for the catalogue, sign-in and reader.
        server.middlewares.use((req: IncomingMessage, res: ServerResponse, next: () => void) => {
          const url = req.url || ''
          // Strip query string for the path comparison
          const pathOnly = url.split('?')[0]
          if (pathOnly === '/lab/auth-status.js') {
            req.url = `/src/labAuthStatus.ts${url.slice(pathOnly.length)}`
            next()
            return
          }
          if (pathOnly === '/lab/sign-in-runtime.js') {
            req.url = `/src/labSignIn.ts${url.slice(pathOnly.length)}`
            next()
            return
          }
          if (pathOnly === '/lab/library-2-reading.js') {
            req.url = `/src/libraryTwoReading.ts${url.slice(pathOnly.length)}`
            next()
            return
          }
          if (pathOnly === '/lab/account-cards.js') {
            req.url = `/src/cards/libraryCards.ts${url.slice(pathOnly.length)}`
            next()
            return
          }
          // Old account pages open their card over the library or reader, as in the Worker.
          const cardTarget = req.method === 'GET' || req.method === 'HEAD' ? accountPageRedirect(pathOnly, url.slice(pathOnly.length)) : null
          if (cardTarget) {
            res.writeHead(302, { Location: cardTarget })
            res.end()
            return
          }
          const socialRuntime: Record<string, string> = {
            '/lab/social-profile.js': '/src/social/profilePage.ts',
            '/lab/admin-social-runtime.js': '/src/social/adminSocialPage.ts',
          }
          if (socialRuntime[pathOnly]) {
            req.url = `${socialRuntime[pathOnly]}${url.slice(pathOnly.length)}`
            next()
            return
          }
          if (pathOnly === '/lab/library-add.js') {
            req.url = `/src/libraryAdd.ts${url.slice(pathOnly.length)}`
            next()
            return
          }
          // Old /lab page URLs redirect to the canonical page, as in the Worker.
          const legacyTarget = req.method === 'GET' || req.method === 'HEAD'
            ? legacyLabPageRedirect(pathOnly, url.slice(pathOnly.length))
            : null
          if (legacyTarget) {
            res.writeHead(308, { Location: legacyTarget })
            res.end()
            return
          }
          // Canonical page URLs are served from their static asset pages.
          const pageAssets: Record<string, string> = {
            '/sign-in': '/lab/sign-in/index.html',
            '/sign-in/': '/lab/sign-in/index.html',
            '/': '/lab/library_2/index.html',
            '/index.html': '/lab/library_2/index.html',
            '/library': '/lab/library_2/index.html',
            '/library/': '/lab/library_2/index.html',
            // The unlisted modern-English page (the Worker's serveModernEnglishPage; generated in prebuild).
            '/modern-english': '/modern-english.html',
            // The Shakespeare page (the Worker serves it the same way; generated in prebuild).
            '/shakespeare': '/shakespeare.html',
            // The About page (public/about.html; the Worker serves it from assets and sends /try here).
            '/about': '/about.html',
            // Social (ship 3): the Worker serves this only while SOCIAL_FRIENDS is on.
            '/admin/social': '/lab/admin-social/index.html',
            // The PDF reader's folder page, as the Worker's assets serve it (the margin preview frames it).
            '/lab/addbook/': '/lab/addbook/index.html',
            '/lab/addbook/book': '/lab/addbook/book.html',
          }
          if (pageAssets[pathOnly]) {
            req.url = `${pageAssets[pathOnly]}${url.slice(pathOnly.length)}`
            next()
            return
          }
          next()
        })

        // Mirror the Cloudflare worker's clean-URL rewrite for the per-book
        // SEO pages so links like /read/odyssey/summary work in local dev too.
        // Without this, Vite falls through to the SPA and the user sees the
        // book-onboarding modal instead of the static SEO page. Regex must
        // match the worker's seoMatch in src/worker.ts.
        server.middlewares.use((req: IncomingMessage, _res: ServerResponse, next: () => void) => {
          const url = req.url || ''
          const m = url.match(/^\/read\/([a-z0-9-]+)\/(summary|chapters|cast|themes|chapter-\d+)\/?(\?.*)?$/i)
          if (m) {
            req.url = `/read/${m[1]}/${m[2]}.html${m[3] || ''}`
          }
          // Scene pages (scripts/seo/build-scene-pages.mjs). In dev they lack the reader's built CSS, which the
          // build stamps in; check their look on a build.
          const scene = url.match(/^\/read\/([a-z0-9-]+)\/((?:act-\d{1,2}-scene-\d{1,2}|act-\d{1,2}-prologue|prologue))\/?(\?.*)?$/i)
          if (scene) req.url = `/read/${scene[1]}/${scene[2]}.html${scene[3] || ''}`
          next()
        })

        server.middlewares.use('/api/voice-session', async (req: IncomingMessage, res: ServerResponse) => {
          if (req.method !== 'POST') {
            res.writeHead(405, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ error: 'Method not allowed' }))
            return
          }

          const openaiKey = env.OPENAI_API_KEY || process.env.OPENAI_API_KEY || ''
          if (!openaiKey) {
            res.writeHead(503, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ error: 'Voice is not configured. Set the OPENAI_API_KEY Worker secret.' }))
            return
          }

          try {
            const response = await fetch('https://api.openai.com/v1/realtime/client_secrets', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${openaiKey}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                session: {
                  type: 'realtime',
                  model: 'gpt-realtime-2.1-mini',
                  audio: { output: { voice: 'marin' } },
                },
              }),
            })
            const data = await response.json() as { value?: string; expires_at?: number; error?: { message?: string } }
            if (!response.ok || !data.value) {
              res.writeHead(response.status >= 400 ? response.status : 502, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ error: data.error?.message || 'Could not start a voice session.' }))
              return
            }
            res.writeHead(200, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({
              value: data.value,
              expires_at: data.expires_at ?? null,
              model: 'gpt-realtime-2.1-mini',
            }))
          } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ error: 'Proxy error', details: String(err) }))
          }
        })

        server.middlewares.use('/api/chat', async (req: IncomingMessage, res: ServerResponse) => {
          if (req.method !== 'POST') {
            res.writeHead(405)
            res.end('Method not allowed')
            return
          }

          const apiKey = env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY || ''
          if (!apiKey) {
            res.writeHead(500, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ error: { message: 'API key not configured. Set ANTHROPIC_API_KEY in .env' } }))
            return
          }

          let body = ''
          req.on('data', (chunk: Buffer) => { body += chunk.toString() })
          req.on('end', async () => {
            try {
              const parsed = JSON.parse(body)
              const response = await fetch('https://api.anthropic.com/v1/messages', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'x-api-key': apiKey,
                  'anthropic-version': '2023-06-01',
                },
                body: JSON.stringify({
                  model: 'claude-sonnet-4-20250514',
                  max_tokens: Math.min(parsed.max_tokens || 1024, 2048),
                  system: typeof parsed.system === 'string' ? parsed.system.slice(0, 4000) : '',
                  messages: Array.isArray(parsed.messages) ? parsed.messages.slice(0, 50) : [],
                }),
              })

              const data = await response.json()
              res.writeHead(response.status, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify(data))
            } catch (err) {
              res.writeHead(500, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ error: 'Proxy error', details: String(err) }))
            }
          })
        })

        // Dev stub for create-checkout (returns mock URL)
        server.middlewares.use('/api/create-checkout', async (req: IncomingMessage, res: ServerResponse) => {
          if (req.method !== 'POST') {
            res.writeHead(405)
            res.end('Method not allowed')
            return
          }
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ url: null, message: 'Stripe checkout not available in dev mode. Configure Supabase and Stripe for production.' }))
        })

        // Proxy production audio endpoints in dev (R2 is worker-only in prod).
        server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
          const url = req.url || ''
          const manifestPrefix = '/api/audio-manifest'
          const filePrefix = '/api/audio-file'
          let upstreamPath: string | null = null
          if (url.startsWith(manifestPrefix)) upstreamPath = `${manifestPrefix}${url.slice(manifestPrefix.length)}`
          else if (url.startsWith(filePrefix)) upstreamPath = `${filePrefix}${url.slice(filePrefix.length)}`
          if (!upstreamPath) {
            next()
            return
          }
          try {
            const upstream = await fetch(`https://tinct.app${upstreamPath}`)
            const ctype = upstream.headers.get('content-type') || 'application/octet-stream'
            res.writeHead(upstream.status, { 'Content-Type': ctype })
            res.end(Buffer.from(await upstream.arrayBuffer()))
          } catch (err) {
            res.writeHead(502, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ error: 'Audio proxy error', details: String(err) }))
          }
        })

        // Serve audio files from project-root audio/ directory (not in public/ to avoid bloating dist/)
        server.middlewares.use('/audio', (req: IncomingMessage, res: ServerResponse, next: () => void) => {
          const filePath = path.join(process.cwd(), 'audio', decodeURIComponent(req.url || ''))
          if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
            const ext = path.extname(filePath).toLowerCase()
            const mimeTypes: Record<string, string> = {
              '.mp3': 'audio/mpeg',
              '.wav': 'audio/wav',
              '.json': 'application/json',
            }
            res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' })
            fs.createReadStream(filePath).pipe(res)
          } else {
            next()
          }
        })

        // Dev stub for balance
        server.middlewares.use('/api/balance', async (req: IncomingMessage, res: ServerResponse) => {
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ balance_cents: 200, total_tokens_used: 0 }))
        })
      },
    },
  ],
  server: {
    port: 3001,
    // host: true binds to 0.0.0.0 so phones on the same WiFi can reach the
    // dev server (e.g. http://<mac-lan-ip>:3001). Safe in dev. If you ever
    // join an untrusted network, comment this back out.
    host: true,
  },
}
})
