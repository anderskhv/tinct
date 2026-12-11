import { withSignInEntry, type SignInEntry } from './signInEntry'
import { editionHold } from '../data/editionAvailability'
import type { Edition, FontFamily, ProgressDisplay, ProgressMetric, ProgressScope } from '../types'
import { BIBLE } from '../data/bookRegistry'
import { isEditionWithheld, migrateWithheldEdition } from '../data/withheldEditions'
import { LAB_COMPARE_EDITION_KEY, LAB_EDITION_KEY } from './labSource'
import { resolveAudioEditionKey } from '../utils/audioEditionSelection'
import { clampTalkSpeed } from './labTalkSpeed'
import type { LanguageCode } from '../i18n/languages'
import { readerNumber, readerText } from '../i18n/readerCopy'

/** Lab library route. Full navigation, never /app or a book id. */
export const LAB_LIBRARY_URL = '/library'
/**
 * A book's introduction in the library: library_2 opens the 3D book on its
 * introduction (view=book-detail). `preview` is an optional `?name=value` query of preview
 * flags to carry along, such as `?voiceTrial=mini`.
 */
export function labLibraryIntroductionUrl(bookId: string, editionKey?: string, preview = ''): string {
  // view=book-detail opens the 3D book on its introduction; without it the library only
  // features the book (6 Nov 2026: Contents' "Introduction" landed on the hero, whose Continue
  // went straight back into the reader).
  const params = new URLSearchParams({ book: bookId, view: 'book-detail' })
  if (editionKey) params.set('edition', editionKey)
  new URLSearchParams(preview).forEach((value, name) => { if (!params.has(name)) params.set(name, value) })
  return `${LAB_LIBRARY_URL}?${params}`
}
/**
 * Sign-in page URL. Pass the current reader path so the reader comes back to the same book after signing in,
 * and `entry` when the sheet should say why it opened (signInEntry.ts: save_place from inside a book).
 */
export function labSignInUrl(returnTo: string = LAB_LIBRARY_URL, entry: SignInEntry = 'general'): string {
  return withSignInEntry(`/sign-in?returnTo=${encodeURIComponent(returnTo || LAB_LIBRARY_URL)}`, entry)
}
/** Library defaults, for surfaces with no reader to return to. */
export const LAB_SIGN_IN_URL = labSignInUrl()

export const LAB_PREFS_KEY = 'tinct-lab-prefs'

export const LAB_MIN_FONT_SIZE = 0.8
export const LAB_MAX_FONT_SIZE = 2.2
export const LAB_FONT_SIZES = [LAB_MIN_FONT_SIZE, 1.0, 1.2, 1.5, 1.8, LAB_MAX_FONT_SIZE] as const
/**
 * The phone's text size for a reader who never set one (Anders, 14 Oct 2026:
 * "Phone text 1.0"): about 19.5px Literata. 1.3 set ~25px, five words a line.
 */
export const LAB_PHONE_DEFAULT_FONT_SIZE = 1.0
/**
 * The default every record stored before 14 Oct 2026. A stored size without
 * `fontSizeExplicit` that equals it was never chosen by the reader.
 */
export const LAB_LEGACY_DEFAULT_FONT_SIZE = 1.3
export const LAB_FONT_FAMILIES: FontFamily[] = ['garamond', 'baskerville', 'sourceserif']

/**
 * The reading faces the lab offers.
 *
 * `FontFamily` is the production type and stays exactly the three faces the
 * shipping reader knows; widening it would reach every V1 settings surface.
 * The lab's own store carries two more — Literata, the new default, and
 * Atkinson Hyperlegible, offered for a need rather than a taste.
 */
export type LabFontFamily = FontFamily | 'literata' | 'atkinson'

/** Picker order: the four reading faces, then Accessibility on its own. */
export const LAB_READING_FONTS: LabFontFamily[] = ['literata', 'garamond', 'baskerville', 'sourceserif']
export const LAB_ACCESSIBILITY_FONTS: LabFontFamily[] = ['atkinson']

export const LAB_FONT_LABELS: Record<LabFontFamily, string> = {
  literata: 'Literata',
  garamond: 'EB Garamond',
  baskerville: 'Libre Baskerville',
  sourceserif: 'Source Serif 4',
  atkinson: 'Atkinson Hyperlegible',
}

/**
 * Literata is the default reading face. A reader who has actually chosen a
 * face keeps that choice, which is what `null` is for: it is the difference
 * between "never picked" and "picked Garamond", and only the first one moves.
 */
export const LAB_DEFAULT_FONT: LabFontFamily = 'literata'

export function labReadingFont(family: LabFontFamily | null): LabFontFamily {
  return family ?? LAB_DEFAULT_FONT
}

export type LabTheme = 'system' | 'light' | 'white' | 'dark' | 'book'

/**
 * White (9 Nov 2026) is Light's page on pure white paper. It is stored as
 * `theme: 'light'` plus `paper: 'white'`, so a client that predates it (a
 * stale tab, a cached bundle, the PDF viewer's own reader) reads Light rather
 * than an unknown theme, which those clients treat as Match system.
 */
export function labStoredTheme(theme: LabTheme): { theme: Exclude<LabTheme, 'white'>; paper?: 'white' } {
  return theme === 'white' ? { theme: 'light', paper: 'white' } : { theme }
}

export type LabTextAlignment = 'left' | 'justify'
export type LabLineSpacing = 'compact' | 'comfortable' | 'open' | number
export type LabMargins = 'narrow' | 'medium' | 'wide' | number
export type LabParagraphSpacing = 'compact' | 'standard' | 'generous' | number
export type LabAppearanceProfile = 'phone' | 'desktop'

export interface LabAppearancePrefs {
  theme: LabTheme
  /** `null` is "never chosen" — see `labReadingFont`. */
  fontFamily: LabFontFamily | null
  fontSize: number
  /**
   * True once the reader set the text size themselves. Until then the
   * desktop reads at `labDesktopDefaultFontSize` for its window and the
   * phone at `LAB_PHONE_DEFAULT_FONT_SIZE`, rather than at `fontSize` (see
   * `labReadingFontSize`).
   */
  fontSizeExplicit?: boolean
  alignment: LabTextAlignment
  alignmentExplicit?: boolean
  shakespeareLayout?: 'verse' | 'flowing'
  lineSpacing: LabLineSpacing
  margins: LabMargins
  paragraphSpacing: LabParagraphSpacing
  progressDisplay: ProgressDisplay
}

/**
 * The librarian margin tab (2026-10-07) was removed on 2026-10-08: the
 * librarian opens only from the menu's Librarian row. Its stored keys
 * (`librarianTab`, `librarianTabOpens`, `librarianTabLongPress` in shared,
 * `librarianTabDock` per layout) are ignored on read and dropped on the next
 * write; nothing else depends on them.
 */

export interface LabSharedPrefs {
  primaryEdition: string
  compareEdition: string
  audioEdition: string
  /** Omitted in older preferences: narration follows the primary edition. */
  audioFollowsPrimary?: boolean
  audioSpeed: number
  /**
   * Talk's speaking speed (xAI `audio.output.speed`, 0.7-1.5). Stored only
   * once the reader changed it; absent reads as 1.
   */
  talkSpeed?: number
  /**
   * Compare is on by default (Anders, 2026-10-06): the AI/modern edition
   * reads, the human edition sits beside it. Only a reader's own choice,
   * marked by `compareChosen`, turns it off.
   */
  compareOpen: boolean
  /** True once the reader chose Compare's edition or None themselves. */
  compareChosen?: boolean
  /**
   * Fish Audio narration pilot (docs/fish-audio-pilot-2026-09-18.md). Off
   * unless the reader opted in with `?narration=fish` on a reader route; the
   * chosen voice key follows the reader across English edition switches.
   */
  narrationProvider?: 'fish' | null
  narrationVoice?: string | null
  /** Optional audiobook voice; Talk keeps the shared persona's existing voice. */
  audiobookVoice?: 'orion' | 'eve' | null
  /** Account-synced persona shared by audiobook narration and voice assistant. */
  voicePersona: 'female' | 'male'
  /**
   * True once the reader picked a voice themselves. Before 2026-10-01 the
   * default (Ara) was stored as if chosen; without this flag a stored voice is
   * the old default and reads as Helios, the default since then.
   */
  voicePersonaChosen?: boolean
}

type LabStoredShared = LabSharedPrefs

export interface LabStoredPrefs {
  version: 2
  shared: LabStoredShared
  phone: LabAppearancePrefs
  desktop: LabAppearancePrefs
  /**
   * One-shot reader introductions, keyed by who saw them: the account when
   * someone is signed in, the device when nobody is. It rides in the reader
   * prefs so it follows the same store and the same sign-out lifecycle as
   * every other reading preference.
   */
  seenOnce: Record<string, boolean>
}

// Retired keys, no longer read or written: `super-first-view` (the spin is
// now once per reader load, not once per identity) and `super-menu-opened`
// (the teal full stop on the super button is gone). Stale entries in stored
// prefs are ignored.

/**
 * Who a one-shot introduction has been shown to. Signed in, that is the
 * account, so a second device does not replay it; signed out, the device is
 * the only identity there is.
 */
export function labSeenOnceIdentity(accountId: string | null | undefined): string {
  return accountId ? `account:${accountId}` : 'device'
}

function seenOnceKey(what: string, accountId: string | null | undefined): string {
  return `${what}:${labSeenOnceIdentity(accountId)}`
}

export function labSeenOnce(what: string, accountId: string | null | undefined): boolean {
  return readLabStoredPrefs().seenOnce[seenOnceKey(what, accountId)] === true
}

export function markLabSeenOnce(what: string, accountId: string | null | undefined): void {
  if (typeof localStorage === 'undefined') return
  const key = seenOnceKey(what, accountId)
  try {
    const current = readLabStoredPrefs()
    if (current.seenOnce[key] === true) return
    const next: LabStoredPrefs = { ...current, seenOnce: { ...current.seenOnce, [key]: true } }
    localStorage.setItem(LAB_PREFS_KEY, serializeLabStoredPrefs(next))
  } catch {
    /* quota / private mode */
  }
}

export interface LabPrefs extends LabSharedPrefs, LabAppearancePrefs {
  /** Runtime compatibility mirror. The stored source of truth is `theme`. */
  darkMode: boolean
}

export const DEFAULT_LAB_PREFS: LabPrefs = {
  primaryEdition: LAB_EDITION_KEY,
  compareEdition: LAB_COMPARE_EDITION_KEY,
  audioEdition: LAB_EDITION_KEY,
  audioFollowsPrimary: true,
  audioSpeed: 1,
  darkMode: false,
  // Light for a reader who has not chosen (Anders, 30 Nov 2026; was System, which opened dark on a dark device).
  theme: 'light',
  fontFamily: null,
  fontSize: LAB_PHONE_DEFAULT_FONT_SIZE,
  fontSizeExplicit: false,
  alignment: 'justify',
  alignmentExplicit: false,
  shakespeareLayout: 'verse',
  lineSpacing: 'comfortable',
  margins: 'medium',
  paragraphSpacing: 'standard',
  progressDisplay: { metric: 'page', scope: 'chapter' },
  compareOpen: true,
  voicePersona: 'male',
}

/**
 * Stored edition choices, with any withdrawn edition rewritten to its successor.
 *
 * Reader preferences outlive the editions they name. When the Bible's
 * `modern-en` was withdrawn on 2026-09-11 the reader kept reading — the loader
 * silently substitutes a published edition for the text — but `primaryEdition`
 * itself stayed `modern-en`, and that key is what the companion sends to
 * `/api/chat` as the edition to retrieve. The request then pointed at JSON that
 * no longer exists and every in-book lookup died. Migrating here means the key
 * is corrected once, at the source, for every reader of it: text loading,
 * Compare, audio, highlights and Ask.
 */
export function migrateLabPrefsEditions(prefs: LabPrefs, bookId: string): LabPrefs {
  const primaryEdition = migrateWithheldEdition(bookId, prefs.primaryEdition)
  const compareEdition = migrateWithheldEdition(bookId, prefs.compareEdition)
  const audioEdition = migrateWithheldEdition(bookId, prefs.audioEdition)
  if (
    primaryEdition === prefs.primaryEdition
    && compareEdition === prefs.compareEdition
    && audioEdition === prefs.audioEdition
  ) return prefs
  return { ...prefs, primaryEdition, compareEdition, audioEdition }
}

/**
 * The editions a reader may choose. A withdrawn edition is never offered —
 * picking one is what writes the dead key into prefs in the first place.
 *
 * The identity of the returned array matters: it feeds React dependency arrays
 * in the lab reader, and a fresh array on every render re-runs the source
 * loader, which re-renders, which loads again. So an unfiltered list is
 * returned as itself and a filtered one is cached per book.
 */
const selectableCache = new WeakMap<Edition[], Map<string, Edition[]>>()

export function selectableLabEditions(bookId: string, editions: Edition[]): Edition[] {
  const byBook = selectableCache.get(editions) ?? new Map<string, Edition[]>()
  const cached = byBook.get(bookId)
  if (cached) return cached
  const filtered = editions.filter(edition => !isEditionWithheld(bookId, edition.key) && !editionHold(bookId, edition.key))
  const result = filtered.length === editions.length ? editions : filtered
  byBook.set(bookId, result)
  selectableCache.set(editions, byBook)
  return result
}

export function bibleEditions(): Edition[] {
  return selectableLabEditions(BIBLE.id, BIBLE.editions)
}

export function bibleAudioEditions(): Edition[] {
  return BIBLE.editions.filter(edition => edition.hasAudio)
}

/** Follow text by default; preserve an explicit, available same-language audiobook. */
export function syncLabAudioEdition(prefs: LabPrefs, editions: Edition[] = bibleEditions()): LabPrefs {
  const primary = editions.find(edition => edition.key === prefs.primaryEdition)
  const explicit = prefs.audioFollowsPrimary === false && editions.some(edition => edition.key === prefs.audioEdition && edition.hasAudio && edition.language === primary?.language)
  const audioEdition = explicit ? prefs.audioEdition : resolveAudioEditionKey(undefined, prefs.primaryEdition, editions)
  const audioFollowsPrimary = explicit ? false : true
  return audioEdition === prefs.audioEdition && prefs.audioFollowsPrimary === audioFollowsPrimary ? prefs : { ...prefs, audioEdition, audioFollowsPrimary }
}

export function effectiveLabAudioEdition(prefs: LabPrefs, editions: Edition[] = bibleEditions()): string {
  return syncLabAudioEdition(prefs, editions).audioEdition
}

export function labFontFamilyCss(family: LabFontFamily): string {
  if (family === 'baskerville') return "'Libre Baskerville', 'EB Garamond', Georgia, serif"
  if (family === 'sourceserif') return "'Source Serif 4', 'EB Garamond', Georgia, serif"
  if (family === 'literata') return "'Literata', 'EB Garamond', Georgia, serif"
  if (family === 'atkinson') return "'Atkinson Hyperlegible', 'IBM Plex Sans', system-ui, sans-serif"
  return "'EB Garamond', Georgia, 'Times New Roman', serif"
}

/**
 * The reading face's vertical metrics in em (ascent and descent of its line box, and its capital height), measured
 * with canvas in Chromium and WebKit. The new reader's drop cap is sized from them so that it spans its lines exactly:
 * top on the first line's capital height, bottom on the last line's baseline (owner ruling 11 Dec 2026).
 */
export function labFontMetrics(family: LabFontFamily): { ascent: number; descent: number; cap: number } {
  if (family === 'literata') return { ascent: 1.18, descent: 0.31, cap: 0.73 }
  if (family === 'baskerville') return { ascent: 0.97, descent: 0.27, cap: 0.77 }
  if (family === 'sourceserif') return { ascent: 1.04, descent: 0.34, cap: 0.68 }
  if (family === 'atkinson') return { ascent: 0.95, descent: 0.29, cap: 0.68 }
  return { ascent: 1.01, descent: 0.30, cap: 0.66 }
}

function isMetric(value: unknown): value is ProgressMetric {
  return value === 'percent' || value === 'time' || value === 'page' || value === 'location'
}

function isScope(value: unknown): value is ProgressScope {
  return value === 'book' || value === 'section' || value === 'chapter'
}

/**
 * Stored faces, including the two the store did not know before. A reader
 * whose prefs predate them still parses — the old three are still the old
 * three — and an unreadable value falls back to "never chosen" rather than
 * to a face nobody picked.
 */
function isFamily(value: unknown): value is LabFontFamily {
  return value === 'garamond' || value === 'baskerville' || value === 'sourceserif'
    || value === 'literata' || value === 'atkinson'
}

function isTheme(value: unknown): value is LabTheme {
  return value === 'system' || value === 'light' || value === 'white' || value === 'dark' || value === 'book'
}

/** The stored theme, White read from Light plus its paper (see `labStoredTheme`). */
function storedLabTheme(src: Record<string, unknown>): LabTheme | null {
  if (!isTheme(src.theme)) return null
  return src.theme === 'light' && src.paper === 'white' ? 'white' : src.theme
}

function parseAppearance(
  raw: unknown,
  fallback: LabAppearancePrefs,
  legacy = false,
): LabAppearancePrefs {
  const src = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {}
  const pd = src.progressDisplay && typeof src.progressDisplay === 'object'
    ? src.progressDisplay as Record<string, unknown>
    : {}
  const fontSize = typeof src.fontSize === 'number' && Number.isFinite(src.fontSize)
    ? Math.max(LAB_MIN_FONT_SIZE, Math.min(LAB_MAX_FONT_SIZE, src.fontSize))
    : fallback.fontSize
  return {
    theme: storedLabTheme(src)
      ?? (legacy && Object.keys(src).length ? (src.darkMode === true ? 'dark' : 'light') : fallback.theme),
    fontFamily: isFamily(src.fontFamily) ? src.fontFamily : fallback.fontFamily,
    fontSize,
    // Older records stored the size on every write. The old default (1.3) is
    // read as never chosen; any other stored size was the reader's own.
    fontSizeExplicit: typeof src.fontSizeExplicit === 'boolean' ? src.fontSizeExplicit : typeof src.fontSize === 'number' && src.fontSize !== LAB_LEGACY_DEFAULT_FONT_SIZE,
    alignment: src.alignment === 'left' || src.alignment === 'justify' ? src.alignment : fallback.alignment,
    // Old records did not distinguish automatic writes from user choices.
    // Preserve their alignment rather than risk erasing an explicit choice.
    alignmentExplicit: typeof src.alignmentExplicit === 'boolean' ? src.alignmentExplicit : src.alignment === 'left' || src.alignment === 'justify',
    shakespeareLayout: src.shakespeareLayout === 'flowing' ? 'flowing' : 'verse',
    lineSpacing: typeof src.lineSpacing === 'number' && Number.isFinite(src.lineSpacing) ? Math.max(1.25, Math.min(1.9, src.lineSpacing)) : src.lineSpacing === 'compact' || src.lineSpacing === 'open'
      ? src.lineSpacing
      : fallback.lineSpacing,
    margins: typeof src.margins === 'number' && Number.isFinite(src.margins) ? Math.max(.7, Math.min(1.45, src.margins)) : src.margins === 'narrow' || src.margins === 'wide' || src.margins === 'medium'
      ? src.margins
      : fallback.margins,
    paragraphSpacing: typeof src.paragraphSpacing === 'number' && Number.isFinite(src.paragraphSpacing) ? Math.max(.08, Math.min(.8, src.paragraphSpacing)) : src.paragraphSpacing === 'compact' || src.paragraphSpacing === 'generous'
      ? src.paragraphSpacing
      : fallback.paragraphSpacing,
    progressDisplay: {
      metric: isMetric(pd.metric) ? pd.metric : fallback.progressDisplay.metric,
      scope: isScope(pd.scope) ? pd.scope : fallback.progressDisplay.scope,
    },
  }
}

function parseSeenOnce(raw: unknown): Record<string, boolean> {
  if (!raw || typeof raw !== 'object') return {}
  const seen: Record<string, boolean> = {}
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (value === true) seen[key] = true
  }
  return seen
}

function parseShared(raw: unknown, fallback: LabSharedPrefs): LabStoredShared {
  const src = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {}
  const parsedSpeed = typeof src.audioSpeed === 'number' && Number.isFinite(src.audioSpeed)
    ? Math.max(0.5, Math.min(3, Math.round(src.audioSpeed * 100) / 100))
    : fallback.audioSpeed
  return {
    primaryEdition: typeof src.primaryEdition === 'string' && src.primaryEdition
      ? src.primaryEdition
      : fallback.primaryEdition,
    compareEdition: typeof src.compareEdition === 'string' && src.compareEdition
      ? src.compareEdition
      : fallback.compareEdition,
    audioEdition: typeof src.audioEdition === 'string' && src.audioEdition
      ? src.audioEdition
      : fallback.audioEdition,
    audioFollowsPrimary: src.audioFollowsPrimary !== false,
    audioSpeed: parsedSpeed,
    ...(typeof src.talkSpeed === 'number' && Number.isFinite(src.talkSpeed) ? { talkSpeed: clampTalkSpeed(src.talkSpeed) } : {}),
    ...(src.audiobookVoice === 'orion' || src.audiobookVoice === 'eve' ? { audiobookVoice: src.audiobookVoice } : {}),
    // Before 2026-10-06 Compare was off by default and that default was stored
    // as if chosen; only a marked choice keeps Compare off now.
    compareOpen: src.compareChosen === true && typeof src.compareOpen === 'boolean' ? src.compareOpen : fallback.compareOpen,
    ...(src.compareChosen === true && typeof src.compareOpen === 'boolean' ? { compareChosen: true } : {}),
    voicePersona: src.voicePersonaChosen === true && (src.voicePersona === 'male' || src.voicePersona === 'female')
      ? src.voicePersona
      : fallback.voicePersona,
    ...(src.voicePersonaChosen === true && (src.voicePersona === 'male' || src.voicePersona === 'female') ? { voicePersonaChosen: true } : {}),
    // Narration pilot keys are stored only once a reader opted in, so the
    // stored shape of every other reader's prefs is unchanged.
    ...(src.narrationProvider === 'fish' ? { narrationProvider: 'fish' as const } : {}),
    ...(typeof src.narrationVoice === 'string' && /^[a-z]$/.test(src.narrationVoice) ? { narrationVoice: src.narrationVoice } : {}),
  }
}

const DEFAULT_LAB_APPEARANCE: LabAppearancePrefs = {
  theme: DEFAULT_LAB_PREFS.theme,
  fontFamily: DEFAULT_LAB_PREFS.fontFamily,
  fontSize: DEFAULT_LAB_PREFS.fontSize,
  alignment: DEFAULT_LAB_PREFS.alignment,
  lineSpacing: DEFAULT_LAB_PREFS.lineSpacing,
  margins: DEFAULT_LAB_PREFS.margins,
  paragraphSpacing: DEFAULT_LAB_PREFS.paragraphSpacing,
  progressDisplay: DEFAULT_LAB_PREFS.progressDisplay,
}

const DEFAULT_LAB_SHARED: LabSharedPrefs = {
  primaryEdition: DEFAULT_LAB_PREFS.primaryEdition,
  compareEdition: DEFAULT_LAB_PREFS.compareEdition,
  audioEdition: DEFAULT_LAB_PREFS.audioEdition,
  audioFollowsPrimary: true,
  audioSpeed: DEFAULT_LAB_PREFS.audioSpeed,
  compareOpen: DEFAULT_LAB_PREFS.compareOpen,
  voicePersona: DEFAULT_LAB_PREFS.voicePersona,
}

/** The stored JSON: each profile's theme as `labStoredTheme` writes it. */
export function serializeLabStoredPrefs(prefs: LabStoredPrefs): string {
  const profile = (appearance: LabAppearancePrefs) => ({ ...appearance, ...labStoredTheme(appearance.theme) })
  return JSON.stringify({ ...prefs, phone: profile(prefs.phone), desktop: profile(prefs.desktop) })
}

export function parseLabStoredPrefs(raw: unknown): LabStoredPrefs {
  const src = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {}
  if (src.version === 2 && src.shared && typeof src.shared === 'object') {
    return {
      version: 2,
      shared: parseShared(src.shared, DEFAULT_LAB_SHARED),
      phone: parseAppearance(src.phone, DEFAULT_LAB_APPEARANCE),
      desktop: parseAppearance(src.desktop, DEFAULT_LAB_APPEARANCE),
      seenOnce: parseSeenOnce(src.seenOnce),
    }
  }

  // V1 was one flat object. Cloning its appearance into both profiles keeps
  // every existing choice while making the migration deterministic.
  const appearance = parseAppearance(src, DEFAULT_LAB_APPEARANCE, true)
  return {
    version: 2,
    shared: parseShared(src, DEFAULT_LAB_SHARED),
    phone: { ...appearance, progressDisplay: { ...appearance.progressDisplay } },
    desktop: { ...appearance, progressDisplay: { ...appearance.progressDisplay } },
    seenOnce: parseSeenOnce(src.seenOnce),
  }
}

function runtimeLabPrefs(stored: LabStoredPrefs, profile: LabAppearanceProfile): LabPrefs {
  const appearance = stored[profile]
  return {
    ...stored.shared,
    ...appearance,
    progressDisplay: { ...appearance.progressDisplay },
    darkMode: appearance.theme === 'dark',
  }
}

export function parseLabPrefs(raw: unknown, profile: LabAppearanceProfile = 'phone'): LabPrefs {
  return runtimeLabPrefs(parseLabStoredPrefs(raw), profile)
}

function readLabStoredPrefs(): LabStoredPrefs {
  if (typeof localStorage === 'undefined') return parseLabStoredPrefs(null)
  try {
    const raw = localStorage.getItem(LAB_PREFS_KEY)
    if (!raw) return parseLabStoredPrefs(null)
    return parseLabStoredPrefs(JSON.parse(raw))
  } catch {
    return parseLabStoredPrefs(null)
  }
}

export function readLabPrefs(profile: LabAppearanceProfile = 'phone'): LabPrefs {
  return runtimeLabPrefs(readLabStoredPrefs(), profile)
}

export function writeLabPrefs(prefs: LabPrefs, profile: LabAppearanceProfile = 'phone'): void {
  if (typeof localStorage === 'undefined') return
  try {
    const current = readLabStoredPrefs()
    const appearance: LabAppearancePrefs = {
      theme: prefs.theme,
      fontFamily: prefs.fontFamily,
      fontSize: prefs.fontSize,
      fontSizeExplicit: prefs.fontSizeExplicit ?? (prefs.fontSize !== DEFAULT_LAB_PREFS.fontSize && prefs.fontSize !== LAB_LEGACY_DEFAULT_FONT_SIZE),
      alignment: prefs.alignment,
      alignmentExplicit: prefs.alignmentExplicit ?? true,
      shakespeareLayout: prefs.shakespeareLayout ?? 'verse',
      lineSpacing: prefs.lineSpacing,
      margins: prefs.margins,
      paragraphSpacing: prefs.paragraphSpacing,
      progressDisplay: { ...prefs.progressDisplay },
    }
    const next: LabStoredPrefs = {
      version: 2,
      shared: parseShared(prefs, current.shared),
      phone: profile === 'phone' ? appearance : current.phone,
      desktop: profile === 'desktop' ? appearance : current.desktop,
      seenOnce: current.seenOnce,
    }
    localStorage.setItem(LAB_PREFS_KEY, serializeLabStoredPrefs(next))
  } catch {
    /* quota / private mode */
  }
}

export function labProgressKnobLive(metric: ProgressMetric, scope: ProgressScope): boolean {
  if (metric === 'percent' && (scope === 'chapter' || scope === 'book')) return true
  return metric === 'page' && scope === 'chapter'
}

/** Foot strip. PAGE of CHAPTER is the live default. Cheap knobs change it. */
export function labFootProgress(input: {
  chapterNumber: number
  chapterLabel?: string
  currentPage: number
  totalPages: number
  percent: number
  chapterCount?: number
  metric?: ProgressMetric
  scope?: ProgressScope
}): string {
  const metric = input.metric ?? 'page'
  const scope = input.scope ?? 'chapter'
  const chapter = (input.chapterLabel || '').trim() || `Chapter ${input.chapterNumber}`
  if (metric === 'percent' && scope === 'chapter') {
    return `${chapter} — ${input.percent}%`
  }
  if (metric === 'percent' && scope === 'book' && input.chapterCount && input.chapterCount > 0) {
    const bookPct = Math.round((input.chapterNumber / input.chapterCount) * 100)
    return `${Math.max(0, Math.min(100, bookPct))}%`
  }
  return `${chapter} — ${input.currentPage} / ${input.totalPages}`
}

/** Page index only — for the slim transport strip while audio is playing. */
export function labFootProgressPages(currentPage: number, totalPages: number): string {
  return `${currentPage} / ${totalPages}`
}

/** Mobile reader chrome already names the chapter in the header. */
export function labCompactFootProgress(progress: string): string {
  const separator = progress.lastIndexOf(' — ')
  return separator >= 0 ? progress.slice(separator + 3) : progress
}

export type LabReaderProgressMode = 'book' | 'chapter'

/** Books this long read chapter by chapter: a book-wide percent barely moves. */
export const CHAPTER_PROGRESS_FROM_WORDS = 200_000
const READER_PROGRESS_MODE_KEY = 'tinct:reader-progress-mode'

export function defaultReaderProgressMode(wordCount: number | undefined): LabReaderProgressMode {
  return (wordCount ?? 0) >= CHAPTER_PROGRESS_FROM_WORDS ? 'chapter' : 'book'
}

/** The progress mode the reader last chose for this book on this device, if any. */
export function readStoredReaderProgressMode(bookId: string): LabReaderProgressMode | null {
  try {
    const mode = JSON.parse(localStorage.getItem(READER_PROGRESS_MODE_KEY) || '{}')?.[bookId]
    return mode === 'book' || mode === 'chapter' ? mode : null
  } catch {
    return null
  }
}

const READER_WORDS_PER_PAGE_KEY = 'tinct:reader-words-per-page'

/** Words per full page last measured on this device for one layout and window
 * size, so a reader who opens straight onto a one-page chapter still gets a
 * book page count that a full page produced. */
/**
 * Whether a chapter can measure words per page: prose, its paragraphs averaging twelve words or
 * more. A printed contents, a list of dates or a title page (three words a line) measured a few
 * words a page and read 25,134 pages for a 76,000-word book (Memoirs of Victor Hugo, 2026-10-12).
 */
export function proseChapter(paragraphs: readonly unknown[]): boolean {
  const texts = paragraphs.filter((text): text is string => typeof text === 'string' && text.trim().length > 0)
  if (!texts.length) return false
  const words = texts.reduce((total, text) => total + (text.match(/\S+/g)?.length ?? 0), 0)
  return words / texts.length >= 12
}

/** Fewer words than this on a full page is a mis-measure (see proseChapter), never kept or read back. */
export const MIN_WORDS_PER_PAGE = 20

export function readStoredWordsPerPage(layout: string): number | null {
  try {
    const stored = JSON.parse(localStorage.getItem(READER_WORDS_PER_PAGE_KEY) || 'null')
    return stored?.layout === layout && Number.isFinite(stored.wordsPerPage) && stored.wordsPerPage >= MIN_WORDS_PER_PAGE ? stored.wordsPerPage : null
  } catch {
    return null
  }
}

export function storeWordsPerPage(layout: string, wordsPerPage: number): void {
  try {
    localStorage.setItem(READER_WORDS_PER_PAGE_KEY, JSON.stringify({ layout, wordsPerPage }))
  } catch { /* a device convenience only */ }
}

export function storeReaderProgressMode(bookId: string, mode: LabReaderProgressMode): void {
  try {
    const modes = JSON.parse(localStorage.getItem(READER_PROGRESS_MODE_KEY) || '{}')
    localStorage.setItem(READER_PROGRESS_MODE_KEY, JSON.stringify({ ...(modes && typeof modes === 'object' ? modes : {}), [bookId]: mode }))
  } catch { /* a device preference only */ }
}

const READER_COMPARE_VIEW_KEY = 'tinct:reader-compare-view'

/** Whether the reader last turned Compare's view on or off for this book in this layout, if they ever did. */
export function readStoredCompareView(profile: LabAppearanceProfile, bookId: string): boolean | null {
  try {
    const on = JSON.parse(localStorage.getItem(READER_COMPARE_VIEW_KEY) || '{}')?.[`${profile}:${bookId}`]
    return typeof on === 'boolean' ? on : null
  } catch {
    return null
  }
}

export function storeCompareView(profile: LabAppearanceProfile, bookId: string, on: boolean): void {
  try {
    const views = JSON.parse(localStorage.getItem(READER_COMPARE_VIEW_KEY) || '{}')
    localStorage.setItem(READER_COMPARE_VIEW_KEY, JSON.stringify({ ...(views && typeof views === 'object' ? views : {}), [`${profile}:${bookId}`]: on }))
  } catch { /* a device preference only */ }
}

/**
 * Whether a book opens with Compare's view on (Anders, 2026-10-14, option B):
 * a book this device has no place for opens on its main edition in every
 * layout, with the compare edition chosen (on a phone, behind Book settings).
 * The reader's own toggle for the book wins; a book already read keeps the
 * view its saved place was left in.
 */
export function initialLabCompareView(args: {
  profile: LabAppearanceProfile
  stored: boolean | null
  savedMode: 'read' | 'compare' | null
}): boolean {
  if (args.stored !== null) return args.stored
  if (args.savedMode) return args.savedMode === 'compare'
  return false
}

function labPageNumber(value: number): string {
  return Math.max(0, Math.round(value)).toLocaleString('en-US')
}

/**
 * How long the progress pill may hold its last measured pair while a new
 * chapter's page map is being measured. Long enough to cover the measurement
 * (~1.3s was the worst seen on a phone), short enough that a map which never
 * arrives cannot freeze the figure.
 */
export const LAB_PROGRESS_HOLD_MS = 2000

/** The page number printed at the foot of a desktop leaf. */
export function labPageFolio(value: number): string {
  return labPageNumber(value)
}

export interface LabBookPageWeight {
  number: number
  wordCount?: number
  paragraphCount?: number
}

export interface LabBookPageEstimate {
  /** Continuous page number within the whole book, 1-based. */
  page: number
  /** Estimated pages in the whole book. */
  totalPages: number
  /** Share of the book read, derived from the two figures above. */
  percent: number
  /** False when no per-chapter weights were available and the figures are a crude fallback. */
  honest: boolean
}

/**
 * Per-chapter word weights for the book-page estimate.
 *
 * A chapter that carries its own `wordCount` (every book whose chapters are
 * loaded as one document) uses it. The Bible ships 1,189 chapters as separate
 * files and its manifest carries only a paragraph count, so the catalogue's
 * whole-book `wordCount` is spread across chapters in proportion to their
 * paragraph counts. Laying out 1,189 chapters to get a true page number is
 * never worth it; this is accurate to about a page and costs nothing.
 */
export function labChapterWordWeights(
  chapters: LabBookPageWeight[],
  bookWordCount?: number,
): Array<{ number: number; wordCount: number }> {
  // Reading order is the list's order, not always the numbering (WEB Catholic
  // reads Tobit, numbered 1190, after Nehemiah 13).
  const ordered = [...chapters]
  const known = ordered.reduce((total, chapter) => total + Math.max(0, chapter.wordCount || 0), 0)
  if (known > 0) {
    const unknown = ordered.filter(chapter => !(typeof chapter.wordCount === 'number' && chapter.wordCount >= 0))
    if (!unknown.length) return ordered.map(chapter => ({ number: chapter.number, wordCount: Math.max(0, chapter.wordCount || 0) }))
    // A chapter window contains exact words only for nearby chapters. Missing
    // text is not an empty chapter: allocate the remaining volume over its
    // manifest paragraphs, falling back to observed words/paragraph.
    const knownParagraphs = ordered.filter(chapter => typeof chapter.wordCount === 'number')
      .reduce((sum, chapter) => sum + Math.max(1, chapter.paragraphCount || 0), 0)
    const unknownParagraphs = unknown.reduce((sum, chapter) => sum + Math.max(1, chapter.paragraphCount || 0), 0)
    const remainder = (bookWordCount || 0) > known ? bookWordCount! - known
      : known / Math.max(1, knownParagraphs) * unknownParagraphs
    return ordered.map(chapter => ({
      number: chapter.number,
      wordCount: typeof chapter.wordCount === 'number' && chapter.wordCount >= 0 ? chapter.wordCount
        : remainder * Math.max(1, chapter.paragraphCount || 0) / unknownParagraphs,
    }))
  }

  const paragraphs = ordered.reduce((total, chapter) => total + Math.max(0, chapter.paragraphCount || 0), 0)
  const bookWords = Math.max(0, bookWordCount || 0)
  if (paragraphs <= 0 || bookWords <= 0) return ordered.map(chapter => ({ number: chapter.number, wordCount: 0 }))
  return ordered.map(chapter => ({
    number: chapter.number,
    wordCount: (Math.max(0, chapter.paragraphCount || 0) / paragraphs) * bookWords,
  }))
}

/**
 * Where the reader's page sits in the whole volume.
 *
 * Printed books number continuously from the first page to the last, and a
 * reflowing text cannot know the true figure without laying out every chapter.
 * So the pages behind the reader are estimated from the cumulative word count
 * divided by the words-per-page this layout actually measures, and the page
 * *within* the current chapter is the real measured one. That keeps the number
 * stable: it rises by exactly one per page turn, and the two leaves of a spread
 * always read N and N+1. Change the window or the type size and the estimate
 * moves with the newly measured words-per-page.
 */
export function labBookPageEstimate(input: {
  currentPage: number
  totalPages: number
  chapterNumber: number
  chapterWeights: LabBookPageWeight[]
  wordsPerPage: number
  bookWordCount?: number
  /**
   * The book's page count as first shown in this layout on this visit: held, so the
   * count never moves under the reader at a chapter change (the page before and after
   * the current chapter are estimated, its own pages counted; Anders, 16 Oct 2026).
   */
  heldTotalPages?: number | null
}): LabBookPageEstimate {
  const weights = labChapterWordWeights(input.chapterWeights, input.bookWordCount)
  const totalWords = weights.reduce((total, chapter) => total + chapter.wordCount, 0)
  const chapterPages = Math.max(1, input.totalPages)
  const currentPage = Math.max(1, Math.min(input.currentPage, chapterPages))

  if (totalWords <= 0) {
    // No weights at all: assume every chapter runs as long as this one.
    const chapterCount = Math.max(1, weights.length)
    const index = Math.max(0, weights.findIndex(chapter => chapter.number === input.chapterNumber))
    const totalPages = Math.max(chapterPages, chapterPages * chapterCount)
    const page = Math.max(1, Math.min(totalPages, index * chapterPages + currentPage))
    return { page, totalPages, percent: clampPercent(page, totalPages), honest: false }
  }

  const capacity = Math.max(1, Math.round(input.wordsPerPage))
  const at = weights.findIndex(chapter => chapter.number === input.chapterNumber)
  const before = (at >= 0 ? weights.slice(0, at) : weights.filter(chapter => chapter.number < input.chapterNumber))
    .reduce((total, chapter) => total + chapter.wordCount, 0)
  const chapterWords = weights.find(chapter => chapter.number === input.chapterNumber)?.wordCount ?? 0
  const after = Math.max(0, totalWords - before - chapterWords)

  const pagesBefore = Math.max(0, Math.round(before / capacity))
  const pagesAfter = Math.max(0, Math.round(after / capacity))
  const held = input.heldTotalPages
  const totalPages = typeof held === 'number' && Number.isFinite(held) && held >= 1 ? Math.round(held) : pagesBefore + chapterPages + pagesAfter
  const page = Math.min(totalPages, pagesBefore + currentPage)
  return { page, totalPages, percent: clampPercent(page, totalPages), honest: true }
}

function clampPercent(page: number, totalPages: number): number {
  return Math.max(0, Math.min(100, Math.round((page / Math.max(1, totalPages)) * 100)))
}

export function labReaderProgressLabel(input: {
  mode: LabReaderProgressMode
  currentPage: number
  totalPages: number
  chapterPercent: number
  chapterNumber: number
  chapterWordCounts: LabBookPageWeight[]
  /** Null until a full page has been measured in this layout. */
  wordsPerPage: number | null
  bookWordCount?: number
  /** See labBookPageEstimate. */
  heldTotalPages?: number | null
  /** Retained for callers that still pass it; the book page is measured, not word-summed. */
  chapterWordsRead?: number
  /** The reader's interface language (i18n/readerCopy.ts foot.*); English by default. */
  lang?: LanguageCode
}): string {
  const lang = input.lang ?? 'en'
  if (input.mode === 'chapter') {
    return readerText(lang, 'foot.chapterPages', { page: readerNumber(lang, input.currentPage), total: readerNumber(lang, input.totalPages), percent: input.chapterPercent })
  }
  if (input.wordsPerPage == null) {
    // No full page to measure (a one-page chapter opened first): a page count
    // from a short page would inflate the book, so give the share of words.
    const weights = labChapterWordWeights(input.chapterWordCounts, input.bookWordCount)
    const totalWords = weights.reduce((total, chapter) => total + chapter.wordCount, 0)
    const at = weights.findIndex(chapter => chapter.number === input.chapterNumber)
    const before = (at >= 0 ? weights.slice(0, at) : weights.filter(chapter => chapter.number < input.chapterNumber))
      .reduce((total, chapter) => total + chapter.wordCount, 0)
    const chapterWords = at >= 0 ? weights[at].wordCount : 0
    const read = before + chapterWords * Math.max(1, input.currentPage) / Math.max(1, input.totalPages)
    return readerText(lang, 'foot.bookPercent', { percent: clampPercent(read, totalWords) })
  }
  const estimate = labBookPageEstimate({
    currentPage: input.currentPage,
    totalPages: input.totalPages,
    chapterNumber: input.chapterNumber,
    chapterWeights: input.chapterWordCounts,
    wordsPerPage: input.wordsPerPage,
    bookWordCount: input.bookWordCount,
    heldTotalPages: input.heldTotalPages,
  })
  return readerText(lang, 'foot.bookPages', { page: readerNumber(lang, estimate.page), total: readerNumber(lang, estimate.totalPages), percent: estimate.percent })
}

export function editionLabelFor(key: string, editions: Edition[]): string {
  return editions.find(edition => edition.key === key)?.label || key
}

/**
 * The desktop text size for a reader who never set one, for a window
 * `viewportWidth` CSS pixels wide: about 68 characters a line in the default
 * face (Literata) in each leaf of the spread, measured at 1280-1920px (Oct
 * 2026: 1.3 everywhere set ~51 characters at 1280 and ~58 at 1440). In steps
 * of the size slider (0.1), from 1.0 (1280px and narrower) to 1.4.
 */
export const LAB_DESKTOP_FONT_SIZE_RANGE = [1.0, 1.4] as const
export function labDesktopDefaultFontSize(viewportWidth: number): number {
  if (!(viewportWidth > 0)) return DEFAULT_LAB_PREFS.fontSize
  const size = Math.round(viewportWidth * 0.00077 * 10) / 10
  return Math.max(LAB_DESKTOP_FONT_SIZE_RANGE[0], Math.min(LAB_DESKTOP_FONT_SIZE_RANGE[1], size))
}

/**
 * The size the reader reads at: their own once chosen; until then the
 * window's size on the desktop and `LAB_PHONE_DEFAULT_FONT_SIZE` on the phone,
 * whatever an older record stored as `fontSize`.
 */
export function labReadingFontSize(prefs: Pick<LabPrefs, 'fontSize' | 'fontSizeExplicit'>, profile: LabAppearanceProfile, desktopDefault: number): number {
  if (prefs.fontSizeExplicit) return prefs.fontSize
  return profile === 'desktop' ? desktopDefault : LAB_PHONE_DEFAULT_FONT_SIZE
}

/** Numeric layout controls preserve the existing named presets on read. */
export function labLineHeight(value: LabLineSpacing): number {
  return typeof value === 'number' ? value : value === 'compact' ? 1.34 : value === 'open' ? 1.62 : 1.48
}
export function labMarginScale(value: LabMargins): number {
  return typeof value === 'number' ? value : value === 'narrow' ? .7 : value === 'wide' ? 1.45 : 1
}
export function labParagraphGap(value: LabParagraphSpacing): number {
  return typeof value === 'number' ? value : value === 'compact' ? .08 : value === 'generous' ? .55 : .28
}
export function restoreLabAppearance(prefs: LabPrefs): LabPrefs {
  return { ...prefs, theme: DEFAULT_LAB_PREFS.theme, darkMode: DEFAULT_LAB_PREFS.theme === 'dark',
    fontFamily: null, fontSize: DEFAULT_LAB_PREFS.fontSize, fontSizeExplicit: false, alignment: DEFAULT_LAB_PREFS.alignment, alignmentExplicit: false, shakespeareLayout: 'verse',
    lineSpacing: 'comfortable', margins: 'medium', paragraphSpacing: 'standard' }
}
