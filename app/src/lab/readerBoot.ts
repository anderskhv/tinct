/**
 * Reader boot: decisions the reader page makes before its app bundle runs.
 *
 * `readerBootEntry.ts` runs these from a tiny classic script in the reader
 * HTML head, before first paint. It only reads storage (the library handoff
 * stays for the app to consume) and only ever asks the browser for things
 * the app is about to ask for itself, with byte-identical URLs:
 *
 * - the opening chapter text and its patches, so the network starts while
 *   the bundle downloads rather than after it has executed;
 * - the default reading face, so the first pagination is not waiting on it;
 * - the paper colour, so the page never paints a different colour first.
 *
 * Everything here is a pure function of its inputs so the tests can compare
 * it with what the loaders really fetch. Keep imports import-free modules.
 */
import { editionPatchesPath, editionShardManifestUrl, editionShardUrl, editionWholeUrl } from '../data/editionUrls'
import { LAB_PHONE_QUERY, isLabPhoneSurface } from './labChrome'

export const READER_BOOT_HANDOFF_KEY = 'tinct:lab-reader-handoff'
export const READER_BOOT_PREFS_KEY = 'tinct-lab-prefs'
export const READER_BOOT_BIBLE_ID = 'bible'
/** The Bible versions a deep link may name (`edition=`). */
export const READER_BOOT_BIBLE_EDITIONS: readonly string[] = ['bsb-en', 'kjv-en', 'web-en', 'webc-en']

/** Paper colours per resolved theme; LabApp paints the same values. */
export const LAB_THEME_PAPER = {
  light: '#ece7db',
  white: '#ffffff',
  book: '#e7dcc7',
  dark: '#171411',
} as const
export type LabResolvedTheme = keyof typeof LAB_THEME_PAPER

/** Literata regular, the reading face of a reader who never chose one. */
export const READER_BOOT_DEFAULT_FACE_URL = '/fonts/0a982198-or3PQ6P12-iJxAIgLa78DkTtAoDhk0oVpaK3YLanFLHpPf2TbLi4J_HWTA.woff2'

export interface ReaderBootHandoff {
  bookId: string
  primaryEditionKey: string
  chapterNumber: number
}

const ID = /^[a-z0-9-]{1,80}$/

/** The book, edition and chapter a library handoff opens; null when it is not one. */
export function readerBootHandoff(raw: string | null): ReaderBootHandoff | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as {
      kind?: unknown
      bookId?: unknown
      primaryEditionKey?: unknown
      savedPlace?: { chapterNumber?: unknown } | null
    }
    if (value?.kind !== 'open-reader') return null
    const { bookId, primaryEditionKey } = value
    if (typeof bookId !== 'string' || !ID.test(bookId)) return null
    if (typeof primaryEditionKey !== 'string' || !ID.test(primaryEditionKey)) return null
    const chapter = value.savedPlace?.chapterNumber
    return {
      bookId,
      primaryEditionKey,
      chapterNumber: typeof chapter === 'number' && Number.isSafeInteger(chapter) && chapter >= 1 ? chapter : 1,
    }
  } catch {
    return null
  }
}

/** Most books' default edition (editionDefaults.ts, Anders 16 Dec 2026): the English original. The build's exception table names the rest. */
export const READER_BOOT_DEFAULT_PRIMARY = 'original-en'

/**
 * The book, edition and chapter a public deep link opens
 * (`/reader?book=<id>&chapter=<n>[&edition=<key>]`, see
 * `readerHandoffFromUrlParams`), for the boot preload; null when the boot
 * cannot know it exactly and the app is left to ask. `primaryExceptions` is
 * the build's table of books whose default is not the English original
 * (`READER_BOOT_DEFAULT_PRIMARY`), or that have no Modern English to name (`readerBootPrimaryExceptions`,
 * computed from `defaultPrimaryEditionKey`); an empty value means nothing is
 * offered to open. A link without a chapter
 * resumes the reader's own place, so it is the app's to resolve.
 */
export function readerBootDeepLink(search: string, primaryExceptions: Readonly<Record<string, string>>): ReaderBootHandoff | null {
  let params: URLSearchParams
  try {
    params = new URLSearchParams(search)
  } catch {
    return null
  }
  const bookId = params.get('book')
  const chapterText = params.get('chapter')
  if (!bookId || !ID.test(bookId) || bookId.startsWith('pd-') || !chapterText || !/^\d{1,5}$/.test(chapterText)) return null
  // Held books, Checkout returns and a reader's own books open by their own rules.
  if (['heldBook', 'modern', 'userBook'].some(key => params.has(key))) return null
  const chapterNumber = Number(chapterText)
  if (chapterNumber < 1) return null
  const named = params.get('edition')
  const exception = Object.prototype.hasOwnProperty.call(primaryExceptions, bookId)
  // A named edition is taken only where the boot knows the book has it: the
  // two English editions of a book whose default is its English original, and the
  // Bible's four versions. Any other name may be missing or withdrawn, and the
  // app falls back; guess nothing.
  const knownByName = bookId === READER_BOOT_BIBLE_ID
    ? READER_BOOT_BIBLE_EDITIONS.includes(named ?? '')
    : !exception && (named === 'modern-en' || named === 'original-en')
  const primaryEditionKey = named === null
    ? (exception ? primaryExceptions[bookId] : READER_BOOT_DEFAULT_PRIMARY)
    : (knownByName ? named : '')
  if (!primaryEditionKey || !ID.test(primaryEditionKey)) return null
  return { bookId, primaryEditionKey, chapterNumber }
}

/** Read-only hint for a plain resume: never redirects or changes the saved place.
 * Restrict to owner-matched sessions and chapter-sharded editions so a hint
 * cannot download an entire book or another account's saved reading choice. */
export function readerBootResume(search: string, raw: string | null, sessions: Array<[string, string | null]>, sharded: readonly string[], now = Date.now()): ReaderBootHandoff | null {
  if (['book', 'chapter', 'edition', 'heldBook', 'modern', 'userBook'].some(key => new URLSearchParams(search).has(key))) return null
  try {
    const state = JSON.parse(raw || 'null')
    if (!state?.owner || !sessions.some(entry => {
      try { return readerBootPositionToken([entry], now / 1000) && JSON.parse(entry[1] || 'null')?.user?.id === state.owner } catch { return false }
    })) return null
    const place = state.books?.[state.lastSettledBookId]
    if (!place || place.bookId !== state.lastSettledBookId || !ID.test(place.bookId) || !ID.test(place.primaryEditionKey)) return null
    if (!Number.isSafeInteger(place.chapterNumber) || place.chapterNumber < 1 || place.chapterNumber > 99999) return null
    if (!sharded.includes(`${place.bookId}-${place.primaryEditionKey}`)) return null
    return { bookId: place.bookId, primaryEditionKey: place.primaryEditionKey, chapterNumber: place.chapterNumber }
  } catch { return null }
}

export interface ReaderBootPreloadOptions {
  /** The build's `__BUILD_VERSION__`: the tag of a file the versions map does not name. */
  version: string
  /** The build's edition-versions map (`files`, src/data/editionVersions.ts): each file's content tag, as the loaders ask. */
  versions?: unknown
  /** `CHAPTER_SHARDED_EDITION_IDS`: `${bookId}-${editionKey}` values. */
  shardedEditionIds: readonly string[]
  /** `tinct:chapter-sharded-editions` is "0": the loader reads whole books. */
  shardWindowDisabled?: boolean
  /** The new reader's switch is on: its loader asks for no patches (editionLoader.ts editionPatchesSkipped). */
  noPatches?: boolean
}

/**
 * The requests `loadLabBookSource` makes first for this handoff, most
 * urgent first. The Bible reads its chapter manifest; a chapter-sharded book
 * its manifest and patches; any other book its whole edition and patches
 * (the loader waits on patches for up to 350 ms; the new reader asks for none). Which file holds a chapter
 * is in the manifest (a pack, src/data/chapterPacks.ts), so the boot script
 * reads the manifest and then preloads that file (readerBootChapterPreloads).
 */
export function readerBootPreloads(handoff: ReaderBootHandoff, options: ReaderBootPreloadOptions): string[] {
  const { bookId, primaryEditionKey: key } = handoff
  const { version, versions } = options
  const manifest = editionShardManifestUrl(bookId, key, version, versions)
  if (bookId === READER_BOOT_BIBLE_ID) return [manifest]
  const patches = options.noPatches ? [] : [editionPatchesPath(bookId, key)]
  if (options.shardedEditionIds.includes(`${bookId}-${key}`)) {
    // A reader who switched the window off may be on the whole-book path;
    // guess nothing rather than download a book twice.
    if (options.shardWindowDisabled) return []
    return [manifest, ...patches]
  }
  return [editionWholeUrl(bookId, key, version, versions), ...patches]
}

/**
 * Once the manifest `readerBootPreloads` named has arrived: the files that
 * hold the opening chapters, as the loaders request them. The Bible's loader
 * reads one chapter; the window loader the chapter and the one before (the
 * next is left to the loader; it is usually in the same pack). The boot calls
 * it only for the manifest readerBootPreloads named; nothing for one it cannot read.
 */
export function readerBootChapterPreloads(handoff: ReaderBootHandoff, manifest: unknown, options: ReaderBootPreloadOptions): string[] {
  const { bookId, primaryEditionKey: key, chapterNumber } = handoff
  const bible = bookId === READER_BOOT_BIBLE_ID
  const chapters = (manifest as { chapters?: unknown } | null)?.chapters
  if (!Array.isArray(chapters)) return []
  const files: string[] = []
  // Kept small (it runs in the head script): chapterFileOf in src/data/chapterPacks.ts reads entries the same way.
  for (const number of bible ? [chapterNumber] : [chapterNumber, chapterNumber - 1]) {
    const entry = (chapters as Array<{ number?: unknown; pack?: unknown; path?: unknown } | null>).find(item => item?.number === number)
    const file = entry && (entry.pack || entry.path)
    if (typeof file === 'string' && !files.includes(file)) files.push(file)
  }
  return files.map(file => editionShardUrl(bookId, key, file, options.version, manifest))
}

/**
 * The margin preview's text (`/reader?book=<id>&margin=1`, or the device's opt-in `tinct:margin-preview`; round 3):
 * the whole edition and its patches, as `marginPreviewLoad` reads them, started before the app bundle runs. Only
 * when the boot can be sure of the edition (`marginPreviewEditionKey`): the book's place on this device names it,
 * or there is none, the book's default is its English original and no other main edition was chosen.
 * `margin=0`: none; nor the Bible (its default is not the English original). Kept small: it runs in the reader's head script, whose size is tested.
 */
export function readerBootMarginPreview(search: string, stored: (key: string) => string | null, prefs: string | null, primaryExceptions: Readonly<Record<string, string>>, version: string, noPatches = false, versions?: unknown): string[] {
  const params = new URLSearchParams(search), bookId = params.get('book') || '', flag = params.get('margin')
  if (flag === '0' || (flag !== '1' && stored('tinct:margin-preview') !== '1') || !ID.test(bookId)) return []
  try {
    const place = (JSON.parse(stored('tinct-lab-position') || '{}').books || {})[bookId]
    const key = place ? place.primaryEditionKey || '' : ((primaryExceptions[bookId] && primaryExceptions[bookId] !== READER_BOOT_DEFAULT_PRIMARY) || /"primaryEdition":"(?!original-en")/.test(prefs || '')) ? '' : READER_BOOT_DEFAULT_PRIMARY
    return ID.test(key) ? [editionWholeUrl(bookId, key, version, versions), ...(noPatches ? [] : [editionPatchesPath(bookId, key)])] : []
  } catch {
    return []
  }
}

type StoredTheme = 'system' | LabResolvedTheme

/** White is stored as Light plus `paper: 'white'` (labPrefs.ts `labStoredTheme`). */
function storedTheme(src: Record<string, unknown>): StoredTheme | null {
  const value = src.theme
  if (value === 'light' && src.paper === 'white') return 'white'
  return value === 'system' || value === 'light' || value === 'white' || value === 'dark' || value === 'book' ? value : null
}

/** Each appearance profile's stored theme and face, as `parseLabStoredPrefs` reads them. */
function storedAppearances(raw: string | null): Array<{ theme: StoredTheme; fontFamily: unknown }> | null {
  let src: Record<string, unknown> = {}
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as unknown
      if (parsed && typeof parsed === 'object') src = parsed as Record<string, unknown>
    } catch {
      return null
    }
  }
  if (src.version === 2 && src.shared && typeof src.shared === 'object') {
    return ['phone', 'desktop'].map(profile => {
      const appearance = src[profile] && typeof src[profile] === 'object' ? src[profile] as Record<string, unknown> : {}
      return { theme: storedTheme(appearance) ?? 'light', fontFamily: appearance.fontFamily }
    })
  }
  // Version 1 was one flat object shared by both profiles.
  const theme = storedTheme(src)
    ?? (src.darkMode === true ? 'dark' : 'light')
  return [{ theme, fontFamily: src.fontFamily }]
}

/**
 * The paper the reader will paint, or null when it cannot be known before
 * the app runs: the phone and desktop profiles disagree (which one applies is
 * the app's layout decision), the prefs are unreadable, or the device uses
 * the e-ink profile, which paints its own white.
 */
export function readerBootTheme(rawPrefs: string | null, systemDark: boolean, eink: boolean, profile?: 'phone' | 'desktop'): LabResolvedTheme | null {
  if (eink) return null
  const appearances = storedAppearances(rawPrefs)
  if (!appearances) return null
  // Version 2 keeps a phone and a desktop appearance; with the layout known
  // (readerBootProfile, the app's own rule), that one's theme is the answer.
  // Without it, both must agree (10 Oct 2026: a dark phone and a light desktop
  // left the first frame white, and the library's leave veil light paper).
  const chosen = profile && appearances.length === 2 ? [appearances[profile === 'phone' ? 0 : 1]] : appearances
  const resolved = new Set(chosen.map(({ theme }) => theme === 'system' ? (systemDark ? 'dark' : 'light') : theme))
  return resolved.size === 1 ? [...resolved][0] : null
}

/** The appearance profile the app will use, by its own surface rule (labChrome.isLabPhoneSurface); the layout override is the app's. */
export function readerBootProfile(input: { userAgent?: string; innerWidth?: number; innerHeight?: number; maxTouchPoints?: number; screenWidth?: number; matchMediaPhone?: boolean }): 'phone' | 'desktop' {
  return isLabPhoneSurface(input) ? 'phone' : 'desktop'
}
export { LAB_PHONE_QUERY }

/** Whether every profile reads in the default face (never chose, or chose Literata). */
export function readerBootUsesDefaultFace(rawPrefs: string | null): boolean {
  const appearances = storedAppearances(rawPrefs)
  if (!appearances) return false
  return appearances.every(({ fontFamily }) => fontFamily == null || fontFamily === 'literata')
}

/** Mirrors `readEinkProfile` in public/lab/display-profile.js. */
/**
 * The Android app adds this to its user agent on a known e-reader (MainActivity.java). With no display choice saved,
 * e-ink is on there (Anders, 30 Nov 2026); a reader who turned it off ('normal') keeps it off.
 */
export const EINK_DEVICE_MARKER = /\bTinctEink\//

export function readerBootEink(search: string, storedProfile: string | null, userAgent = ''): boolean {
  const query = new URLSearchParams(search).get('eink')
  if (query === '1' || query === '0') return query === '1'
  if (storedProfile === null) return EINK_DEVICE_MARKER.test(userAgent)
  return storedProfile === 'eink'
}

/**
 * The signed-in reader waits for its cloud position before the first paint.
 * The boot script starts that same request while the app bundle downloads,
 * using the stored Supabase session's access token when it is still valid
 * for at least a minute (an expiring token is left to the app to refresh).
 */
export function readerBootPositionToken(entries: Array<[string, string | null]>, nowSeconds: number): string | null {
  for (const [key, raw] of entries) {
    if (!/^sb-[a-z0-9]+-auth-token$/.test(key) || !raw) continue
    try {
      const session = JSON.parse(raw) as { access_token?: unknown; expires_at?: unknown }
      if (typeof session.access_token === 'string' && session.access_token
        && typeof session.expires_at === 'number' && session.expires_at > nowSeconds + 60) return session.access_token
    } catch { /* Not a session. */ }
  }
  return null
}

/** Set by the boot script; taken once by the reader's first cloud position read. */
export interface ReaderBootPositionPrefetch { token: string; at: number; body: Promise<unknown> }
export const READER_BOOT_POSITION_PREFETCH = '__tinctPositionPrefetch'
