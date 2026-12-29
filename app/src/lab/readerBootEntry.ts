/**
 * Classic script in the reader HTML head (see `readerBootScript` in
 * vite.config.ts). Runs before first paint and before the app bundle has
 * downloaded. It never writes storage and never fails the page.
 */
import { CHAPTER_SHARDED_EDITION_IDS } from '../data/editionShardRegistry'
import {
  LAB_THEME_PAPER,
  READER_BOOT_DEFAULT_FACE_URL,
  READER_BOOT_POSITION_PREFETCH,
  READER_BOOT_HANDOFF_KEY,
  READER_BOOT_PREFS_KEY,
  readerBootEink,
  readerBootDeepLink,
  readerBootHandoff,
  readerBootMarginPreview,
  readerBootPositionToken,
  readerBootPreloads,
  readerBootChapterPreloads,
  readerBootResume,
  readerBootTheme,
  readerBootProfile,
  LAB_PHONE_QUERY,
  readerBootUsesDefaultFace,
} from './readerBoot'
import { NEW_READER_KEY, NEW_READER_PARAM, newReaderOnFor } from './newReader/newReaderFlag'
import { OPENING_RECORD_KEY } from './newReader/opening/openingScene'
import { SHARED_READER_DEFAULT, SHARED_READER_PARAM } from './sharedReader/sharedReaderFlag'

/** Inlined by scripts/readerBootScript.ts: books whose deep-link default is not original-en. */
declare const __READER_BOOT_PRIMARY_EXCEPTIONS__: Readonly<Record<string, string>>
/** Inlined by scripts/readerBootScript.ts: the book opening's own script (readerOpeningEntry.ts). */
declare const __READER_OPENING_SRC__: string
/** Inlined by scripts/readerBootScript.ts: the build's edition-versions map (src/data/editionVersions.ts); '' in dev. */
declare const __EDITION_VERSIONS_URL__: string
/** EDITION_VERSIONS_PREFETCH in src/data/editionVersions.ts: the app reuses this request. */
const EDITION_VERSIONS_PREFETCH = '__tinctEV'

function read(storage: () => Storage, key: string): string | null {
  try {
    return storage().getItem(key)
  } catch {
    return null
  }
}

/** A localStorage value, or null. */
const local = (key: string): string | null => read(() => localStorage, key)

/** Whether a media query matches (false where the browser has no matchMedia). */
const media = (query: string): boolean => typeof matchMedia === 'function' && matchMedia(query).matches

function preload(href: string, as: 'fetch' | 'font'): void {
  const link = document.createElement('link')
  link.rel = 'preload'
  link.as = as
  link.href = href
  // Matches fetch()'s default mode and credentials, so the loader reuses it.
  link.crossOrigin = 'anonymous'
  if (as === 'font') link.type = 'font/woff2'
  document.head.appendChild(link)
}

try {
  if (location.pathname === '/reader') {
    const prefs = local(READER_BOOT_PREFS_KEY)
    const root = document.documentElement
    // The new reader's switch (newReader/newReaderFlag.ts), marked before the first paint. It needs the shared reader.
    const query = new URLSearchParams(location.search)
    const newReader = newReaderOnFor(query.get(SHARED_READER_PARAM), null, SHARED_READER_DEFAULT) && newReaderOnFor(query.get(NEW_READER_PARAM), local(NEW_READER_KEY))
    if (newReader) root.setAttribute('data-new-reader', '1')
    const eink = readerBootEink(location.search, local('tinct:display-profile'), navigator.userAgent)
    const theme = readerBootTheme(
      prefs,
      media('(prefers-color-scheme: dark)'),
      eink,
      // The new reader keeps a computer's desktop profile at any window width (LabApp's appearanceProfile,
      // labChrome.labAppearanceDevice: a main pointer that hovers); otherwise the layout's profile.
      newReader && media('(hover: hover)') ? 'desktop' : readerBootProfile({
        userAgent: navigator.userAgent,
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        maxTouchPoints: navigator.maxTouchPoints,
        screenWidth: typeof screen !== 'undefined' ? screen.width : undefined,
        matchMediaPhone: media(LAB_PHONE_QUERY),
      }),
    )
    if (theme) {
      // The same attributes LabApp sets on mount, set before the first paint.
      root.setAttribute('data-theme', theme)
      root.style.colorScheme = theme === 'dark' ? 'dark' : 'light'
      root.style.backgroundColor = LAB_THEME_PAPER[theme]
    }
    // The new reader's first-page bundles (named by the build in a meta tag before this script; vite.config.ts), asked for
    // now rather than after the app bundle has run: they download beside it. Nothing with the switch off.
    // Under a book opening they wait for its first frame: compiling them first held that frame back on a slow phone.
    const opening = newReader && !eink && !!read(() => sessionStorage, OPENING_RECORD_KEY)
    if (newReader) {
      const preloadNewReader = () => {
        for (const href of (document.querySelector('meta[name="tinct-new-reader-preload"]')?.getAttribute('content') || '').split(' ')) {
          if (!/^\/assets\/[\w.-]+\.(js|css)$/.test(href)) continue
          const link = document.createElement('link')
          // In the CORS mode Vite's own loader uses (crossorigin on both), so its request reuses this one.
          if (href.endsWith('.css')) { link.rel = 'preload'; link.setAttribute('as', 'style') } else link.rel = 'modulepreload'
          link.crossOrigin = ''
          link.href = href
          document.head.appendChild(link)
        }
      }
      if (opening) requestAnimationFrame(() => setTimeout(preloadNewReader, 0))
      else preloadNewReader()
    }
    // The new reader's book opening, handed over by the library (newReader/opening/openingScene.ts): its script is
    // written into the page here, so it runs before the first paint. Nothing is loaded for any other reader load.
    if (opening) {
      document.write(`<script src="${__READER_OPENING_SRC__}"></script>`)
    }
    // Opt in before the first paint. Continue and the return to the library share the painted scene (boot-wait.js).
    else if (newReader && !eink) document.write('<style>@view-transition{navigation:auto}</style>')
    const entries: Array<[string, string | null]> = []
    try {
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i)
        if (key && key.startsWith('sb-')) entries.push([key, localStorage.getItem(key)])
      }
    } catch { /* Storage is optional; the normal app still resolves auth. */ }
    // A library handoff wins over the address, as in the app (consumeLabReaderHandoffForPage).
    const handoff = readerBootHandoff(read(() => sessionStorage, READER_BOOT_HANDOFF_KEY))
      ?? readerBootDeepLink(location.search, __READER_BOOT_PRIMARY_EXCEPTIONS__)
      ?? readerBootResume(location.search, local('tinct-lab-position'), entries, CHAPTER_SHARDED_EDITION_IDS)
    // Each edition file's content tag (the build's map): the text is asked for under it, as the loaders ask, so an
    // unchanged book is read from the browser's cache across deploys. One request, reused by the app.
    const preloadText = (versions: unknown) => {
      if (handoff) {
        const options = {
          version: __BUILD_VERSION__,
          versions,
          shardedEditionIds: CHAPTER_SHARDED_EDITION_IDS,
          shardWindowDisabled: local('tinct:chapter-sharded-editions') === '0',
          noPatches: newReader,
        }
        const hrefs = readerBootPreloads(handoff, options)
        for (const href of hrefs) preload(href, 'fetch')
        // The manifest names the file (a pack) holding the opening chapter: read it, then start that file.
        if (/\/manifest\.json/.test(hrefs[0])) {
          fetch(hrefs[0]).then(res => res.json())
            .then(manifest => readerBootChapterPreloads(handoff, manifest, options).forEach(href => preload(href, 'fetch')))
            .catch(() => { /* the loader asks again */ })
        }
      } else {
        // The margin preview reads its whole edition (marginPreviewLoad): started here, not after the app bundle.
        for (const href of readerBootMarginPreview(location.search, local, prefs, __READER_BOOT_PRIMARY_EXCEPTIONS__, __BUILD_VERSION__, newReader, versions)) preload(href, 'fetch')
      }
    }
    if (__EDITION_VERSIONS_URL__) {
      const versionsRequest: Promise<{ files?: unknown } | null> = fetch(__EDITION_VERSIONS_URL__)
        .then(res => (res.ok ? res.json() : null)).catch(() => null)
      ;(window as unknown as Record<string, unknown>)[EDITION_VERSIONS_PREFETCH] = versionsRequest
      versionsRequest.then(data => preloadText(data && data.files)).catch(() => { /* the loader asks again */ })
    } else preloadText(null)
    if (readerBootUsesDefaultFace(prefs)) preload(READER_BOOT_DEFAULT_FACE_URL, 'font')
    // The signed-in reader's cloud position, started before the bundle runs.
    // A reader's own book (?userBook=) never reads the account's position.
    if (navigator.onLine !== false && !query.has('userBook')) {
      const token = readerBootPositionToken(entries, Date.now() / 1000)
      if (token) {
        // A head start on the website's own origin. In the apps this local request answers no record (the page is a
        // local file) and the reader asks tinct.app through apiUrl() (labPositionStore.fetchLabPositionCloud).
        // Skipping it there would cost about 20 bytes this script's budget (readerBootEntry.test.ts) does not have.
        // api-path-ok: as above.
        const body = fetch('/api/lab-position', { method: 'GET', headers: { Authorization: `Bearer ${token}` } })
          .then(res => (res.ok ? res.json() : null))
          .catch(() => null)
        ;(window as unknown as Record<string, unknown>)[READER_BOOT_POSITION_PREFETCH] = { token, at: Date.now(), body }
      }
    }
  }
} catch {
  // Optional: the app does all of this again on its own.
}
