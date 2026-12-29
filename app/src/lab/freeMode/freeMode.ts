/**
 * The reader's free reading mode (`/reader?book={id}&mode=free`, docs/modern-english/BUILD-BRIEF.md): the reader
 * with everything that asks for something taken away. The /modern-english page links every book here.
 *
 * - Only Original and Modern English, and on the desktop Both (the reader's own Compare view). Opened from the Danish
 *   page (`ref=nudansk`, Anders 26 Nov 2026), the modern edition is the modern Danish instead, and the back arrow
 *   goes to /nudansk.
 * - A guest's AI actions on a selection (Ask, Explain, Simplify, Define and the rest), as the signed-out reader
 *   offers them, on the same device allowance (labAccountPrompt.ts LAB_FREE_AI_ACTIONS, shared with the normal
 *   reader); the next one shows the account sheet, the one prompt free mode shows (Anders, 26 Nov 2026: "give them
 *   10 free basically?"). They go to the guest companion route only, with no account attached.
 * - The t menu's two AI rows (Anders, 27 Nov 2026): "Summarize this chapter" (the chapter's Summary card) and "Catch
 *   me up" (the recap of what came before). Each card made is one of the same free AI actions (freeModeAiRows.ts);
 *   once they are used the rows open the account sheet. They go to the two routes a signed-out reader's cards use
 *   (chapter notes, catch-up), which the Worker meters for guests as it does the companion, with no account attached.
 * - No narration, Talk, dictation, Primer or "so far" recap: the reader offers none, and the guard below answers any
 *   such request on the device, so nothing reaches those routes even if a code path forgets the mode.
 * - No account: the reader runs as if signed out (main.tsx passes `authToken={null}`), so the place is kept on this
 *   device only, by the reader's own local position store, and is never written to the account. Any other write to
 *   Tinct's API or the database is answered here and never sent. Sign-in and token refresh are left alone. Once the
 *   visitor opens the normal reader, it takes over as it does for any guest place on the device.
 * - Free mode is for guests: a visitor with a Tinct session on this device gets the normal reader at the same
 *   address without `mode=free` (their account, place sync and AI allowance), rewritten here before any other
 *   module reads the address.
 *
 * Decided once per page, from the address and this device's session, before the app runs.
 */
import { editionSource } from '../../data/editionSources'
import { API_BASE } from '../../utils/apiUrl'
import { readCachedSupabaseUser } from '../labLibraryBoot'
import type { Book, Edition } from '../../types'
// The extension is spelled out: the page builds bundle this module with esbuild, which otherwise takes
// LabSuperMenu.tsx (the menu's component) for this name.
import { labSuperMenuRows, type LabSuperMenuId, type LabSuperMenuRow } from '../labSuperMenu.ts'
import type { LanguageCode } from '../../i18n/languages'
import { readerText } from '../../i18n/readerCopy'

export const FREE_MODE_PARAM = 'mode'
export const FREE_MODE_VALUE = 'free'
/**
 * The pages that open free mode, by their `ref`: where the back arrow goes, and the modern edition it reads.
 * /shakespeare (`ref=shakespeare`, 27 Nov 2026) reads the Modern English, as the English page does.
 */
export const FREE_MODE_HUBS = {
  'modern-english': { home: '/modern-english', modern: 'modern-en' },
  nudansk: { home: '/nudansk', modern: 'modern-da' },
  shakespeare: { home: '/shakespeare', modern: 'modern-en' },
} as const
export type FreeModeRef = keyof typeof FREE_MODE_HUBS
export type FreeModeHub = typeof FREE_MODE_HUBS[FreeModeRef]
/**
 * What the reader calls each page on the way back to it (the t menu's back row, the back arrow's label), after the
 * page's own title: "Classics in modern English", "De største klassikere på nudansk" (seo/modernEnglishPage.ts).
 */
export const FREE_MODE_HUB_NAMES: Readonly<Record<FreeModeRef, string>> = {
  'modern-english': 'Modern English classics',
  nudansk: 'Klassikere på nudansk',
  shakespeare: 'Shakespeare',
}
export type FreeModeModernEdition = FreeModeHub['modern']
/** The two editions free mode reads (from the English page). Both is the desktop Compare view of these two. */
export const FREE_MODE_EDITIONS = ['original-en', 'modern-en'] as const
export type FreeModeEdition = 'original-en' | FreeModeModernEdition

/** The page a free-mode address says it came from: its `ref` when it names one of the hubs, else null. */
export function freeModeRefFor(search: string): FreeModeRef | null {
  const ref = new URLSearchParams(search).get('ref')
  return ref !== null && Object.prototype.hasOwnProperty.call(FREE_MODE_HUBS, ref) ? ref as FreeModeRef : null
}

/** The hub a free-mode address came from: its `ref` when it is a known one, else the English page. */
export function freeModeHubFor(search: string): FreeModeHub {
  return FREE_MODE_HUBS[freeModeRefFor(search) ?? 'modern-english']
}

/** `/reader?…&mode=free`, never a reader's own book (`userBook`). */
export function isFreeModeLocation(pathname: string, search: string): boolean {
  if (pathname !== '/reader') return false
  const params = new URLSearchParams(search)
  return params.get(FREE_MODE_PARAM) === FREE_MODE_VALUE && !params.has('userBook')
}

/**
 * The normal reader's address for a free-mode address (`mode=free` dropped, `book`, `ref` and the rest kept), for a
 * visitor who is signed in on this device. Null when the address is not free mode.
 */
export function freeModeSignedInAddress(pathname: string, search: string, hash = ''): string | null {
  if (!isFreeModeLocation(pathname, search)) return null
  const params = new URLSearchParams(search)
  params.delete(FREE_MODE_PARAM)
  const rest = params.toString()
  return `${pathname}${rest ? `?${rest}` : ''}${hash}`
}

/**
 * Free mode for this page. A signed-in visitor (a Tinct session kept on this device) is moved to the normal reader
 * first: the address is replaced, not navigated, so the page loads once and the reader opens the book's place on
 * this device as the normal reader does for a guest place (labReaderHandoff.ts modernReturnHandoff).
 */
function decideFreeMode(): boolean {
  if (typeof window === 'undefined') return false
  const { pathname, search, hash } = window.location
  if (!isFreeModeLocation(pathname, search)) return false
  if (!readCachedSupabaseUser()) return true
  const normal = freeModeSignedInAddress(pathname, search, hash)
  try {
    if (normal) window.history.replaceState(window.history.state, '', normal)
  } catch {
    // The address could not be changed: stay free rather than run the normal reader on a free-mode address.
    return true
  }
  return false
}

export const FREE_MODE = decideFreeMode()
/** The page this one says it came from (a known `ref`), or null; decided once from the address as FREE_MODE is. */
export const FREE_MODE_REF: FreeModeRef | null = freeModeRefFor(typeof window !== 'undefined' ? window.location.search : '')
/** This page's hub, decided once from the address as FREE_MODE is. */
export const FREE_MODE_HUB: FreeModeHub = FREE_MODE_HUBS[FREE_MODE_REF ?? 'modern-english']
/** The name of the page the back arrow goes to. */
export const FREE_MODE_HOME_NAME: string = FREE_MODE_HUB_NAMES[FREE_MODE_REF ?? 'modern-english']
/** Where the desktop back arrow goes: the page the reader came from. */
export const FREE_MODE_HOME: string = FREE_MODE_HUB.home
/** The modern edition this page's free mode reads: Modern English, or modern Danish from /nudansk. */
export const FREE_MODE_MODERN: FreeModeModernEdition = FREE_MODE_HUB.modern

/** The account sheet free mode shows: only once the device's free AI actions are used (labAccountPrompt.ts). */
export function freeModeAllowsAccountPrompt(action: string): boolean {
  return action === 'chat'
}

/** Keep `mode=free` on a reader address the mode navigates to itself (the book picker). */
export function withFreeMode(destination: string): string {
  if (!destination.startsWith('/') || destination.startsWith('//')) return destination
  const url = new URL(destination, 'https://tinct.app')
  if (url.pathname !== '/reader') return destination
  url.searchParams.set(FREE_MODE_PARAM, FREE_MODE_VALUE)
  return `${url.pathname}${url.search}${url.hash}`
}

/** The editions free mode offers of a book: Original and the modern edition (English, or Danish), where it has them. */
export function freeModeEditions<T extends Pick<Edition, 'key'>>(editions: T[], modern: FreeModeModernEdition = FREE_MODE_MODERN): T[] {
  return editions.filter(edition => edition.key === 'original-en' || edition.key === modern)
}

/**
 * The edition free mode opens a book in: the edition of the place saved on this device when it is one of the two,
 * else the modern edition (else the original, for a book without one).
 */
export function freeModeEditionFor(available: Array<Pick<Edition, 'key'>>, saved?: string | null, modern: FreeModeModernEdition = FREE_MODE_MODERN): FreeModeEdition | null {
  const keys = new Set(freeModeEditions(available, modern).map(edition => edition.key))
  if (saved && keys.has(saved)) return saved as FreeModeEdition
  if (keys.has(modern)) return modern
  return keys.has('original-en') ? 'original-en' : null
}

/**
 * The main edition of Both, where the page the reader came from sets one: from /shakespeare the original, so it is the
 * left column and the modern the right (Anders, 30 Nov 2026: "the original on left, translation on right"). Null
 * keeps the reader's current main edition (the other pages).
 */
export function freeModeBothMain(ref: FreeModeRef | null): FreeModeEdition | null {
  return ref === 'shakespeare' ? 'original-en' : null
}

/** The other of the two: the Compare edition behind Both, and the one the switch goes to. */
export function otherFreeModeEdition(key: string, modern: FreeModeModernEdition = FREE_MODE_MODERN): FreeModeEdition {
  return key === 'original-en' ? modern : 'original-en'
}

/**
 * The t menu in free mode (approved mockup, Anders 27 Nov 2026), made of the normal menu's own rows (labSuperMenu.ts),
 * so each keeps its icon and chevron:
 * - Summarize this chapter and Catch me up, each one of the device's free AI actions (freeModeAiRows.ts);
 * - Sprog (Danish step 1, 1 Dec 2026), for a reader in a Danish edition or who reads Danish: /nudansk opens free mode;
 * - Appearance and Book settings;
 * - the way back to the page the reader came from, named for it ("Modern English classics"; the row's icon is the
 *   back arrow), or Library when the address names no such page; then Create profile, where a signed-in reader has
 *   Profile: the sign-up sheet, which returns to this address.
 * No counter and no selling line.
 */
export function freeModeMenuRows(ref: FreeModeRef | null = FREE_MODE_REF, language?: string, lang: LanguageCode = 'en'): LabSuperMenuRow[] {
  const normal = labSuperMenuRows({ phone: true, summarize: true, language, lang })
  const row = (id: LabSuperMenuId, change: Partial<LabSuperMenuRow> = {}): LabSuperMenuRow => {
    const own = { ...normal.find(item => item.id === id)! }
    delete own.ruleBefore
    return { ...own, ...change }
  }
  return [
    row('summarize', { label: readerText(lang, 'menu.summarizeChapter') }),
    row('catchup'),
    // Sprog, for a reader in a Danish edition (the /nudansk door) or who reads Danish (labLanguageNotice.ts).
    ...(language !== undefined ? [row('language', { ruleBefore: true })] : []),
    row('text', { ruleBefore: true }),
    row('editions'),
    row('library', { label: ref ? FREE_MODE_HUB_NAMES[ref] : readerText(lang, 'menu.library'), ruleBefore: true }),
    row('account', { label: readerText(lang, 'menu.createProfile') }),
  ]
}

/** The reader's keyboard commands free mode keeps: reading, moving, the editions, Contents and the library. */
export const FREE_MODE_COMMANDS: ReadonlySet<string> = new Set([
  'read', 'next', 'previous', 'next-chapter', 'previous-chapter', 'contents', 'editions', 'original', 'modern', 'compare',
  'books', 'library', 'settings', 'fullscreen',
])

/**
 * The line under the chapter heading in Original and Modern (not in Both, where the column labels say it):
 * "Modern English made with AI from George Long's 1862 translation". From the registry, as the edition notes are.
 */
export function freeModeSourceLine(book: Pick<Book, 'id' | 'author' | 'editions'>, modern: FreeModeModernEdition = FREE_MODE_MODERN): string {
  // The modern Danish is made from the book's Modern English (danishEditionSources.json).
  if (modern === 'modern-da') return 'Nudansk lavet med AI ud fra Tincts moderne engelske udgave'
  const source = editionSource(book)
  if (source?.kind === 'translation') return `Modern English made with AI from ${source.translator}’s ${source.year} translation`
  if (source?.kind === 'english-original') return `Modern English made with AI from ${source.author}’s original`
  const translator = book.editions.find(edition => edition.key === 'original-en')?.translator
  return translator ? `Modern English made with AI from ${translator}’s translation` : 'Modern English made with AI from the original'
}

// ---- The guard ---------------------------------------------------------------------------------------------------

/**
 * Tinct's AI and narration routes. Free mode sends nothing to any of them, by any method, except the guest routes
 * below: the account's chat and its history, the "so far" recap, an own book's recap, Talk, dictation, narration
 * and recorded audio, and the AI allowance.
 */
const AI_ROUTE = /^\/api\/(?:chat|lab-chat|lab-recap|lab-chapter-notes|lab-catch-up|lab-voice|voice|narration|audio|dictation|own-catch-up|own-text-repair|recap|ai-allowance|define|explain)(?:[/-]|$)/
/**
 * The guest routes, POST only: each use is counted on the device against LAB_FREE_AI_ACTIONS before it is sent, and
 * it is sent with no account attached. The Worker meters all three for guests the same way, by a rate limit per
 * address and the signed-out daily AI ceiling (worker/lib/aiSpend.ts), and serves a card it has already made from
 * its cache.
 * - the guest companion: a signed-out reader's Ask, Explain, Simplify, Define and the rest (useLabAsk.ts);
 * - chapter notes: the t menu's Summarize this chapter (worker/routes/labChapterNotes.ts);
 * - catch-up: the t menu's Catch me up, one request per earlier part or chapter (worker/routes/labCatchUp.ts).
 */
// api-path-ok: route names matched against a request's pathname, not called.
const GUEST_AI_ROUTES: ReadonlySet<string> = new Set(['/api/lab-chat', '/api/lab-chapter-notes', '/api/lab-catch-up'])
/** The anonymous funnel events (with no account attached): the page's `ref` is counted by them. */
const EVENTS_ROUTE = '/api/events' // api-path-ok: matched, not called

export type FreeModeVerdict = 'ai' | 'guest-ai' | 'write' | 'events' | 'pass'

/**
 * What free mode does with a request: `ai` is answered on the device (403), `write` is answered on the device (204),
 * `guest-ai` and `events` go out without an account, `pass` goes out as it is (reads of text, covers, the catalogue;
 * sign-in). `apiOrigin`: in the native apps, where the API is tinct.app rather than the page's own
 * origin (src/utils/apiUrl.ts); the website passes none.
 */
export function freeModeVerdict(rawUrl: string, method: string, origin: string, apiOrigin?: string): FreeModeVerdict {
  let url: URL
  try { url = new URL(rawUrl, origin) } catch { return 'pass' }
  const write = !/^(?:GET|HEAD|OPTIONS)$/i.test(method || 'GET')
  const sameOrigin = url.origin === origin || (!!apiOrigin && url.origin === apiOrigin)
  if (sameOrigin && GUEST_AI_ROUTES.has(url.pathname) && /^POST$/i.test(method || 'GET')) return 'guest-ai'
  if (sameOrigin && AI_ROUTE.test(url.pathname)) return 'ai'
  if (sameOrigin && url.pathname === EVENTS_ROUTE) return 'events'
  if (sameOrigin && url.pathname.startsWith('/api/')) return write ? 'write' : 'pass' // api-path-ok: matched, not called
  // The database: reads pass; every write is answered here, except sign-in and token refresh (a refresh rotates the
  // session, which must reach the device's real store).
  if (/\.supabase\.co$/.test(url.hostname) && write && !url.pathname.startsWith('/auth/')) return 'write'
  return 'pass'
}

interface GuardWindow {
  location: { origin: string }
  fetch: typeof fetch
  navigator: Navigator
}

const GUARD_MARK = '__TINCT_FREE_MODE_GUARD__'

/** Wrap `fetch` and `sendBeacon` so free mode reaches no AI but the guest routes, no narration and no account. Idempotent. */
export function installFreeModeGuard(win: GuardWindow = window): void {
  const slot = win as unknown as Record<string, unknown>
  if (slot[GUARD_MARK]) return
  slot[GUARD_MARK] = true
  const realFetch = win.fetch.bind(win)
  win.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : (input as Request).url
    const method = init?.method || (typeof input === 'object' && 'method' in input ? (input as Request).method : 'GET')
    const verdict = freeModeVerdict(raw, method, win.location.origin, API_BASE || undefined)
    if (verdict === 'ai') {
      return Promise.resolve(new Response(JSON.stringify({ error: 'Not offered in free reading.' }), { status: 403, headers: { 'Content-Type': 'application/json' } }))
    }
    if (verdict === 'write') return Promise.resolve(new Response(null, { status: 204 }))
    if (verdict === 'events' || verdict === 'guest-ai') {
      const headers = new Headers(init?.headers || (typeof input === 'object' && 'headers' in input ? (input as Request).headers : undefined))
      headers.delete('Authorization')
      return realFetch(input, { ...(init || {}), headers })
    }
    return realFetch(input, init)
  }) as typeof fetch
  const beacon = win.navigator?.sendBeacon?.bind(win.navigator)
  if (beacon) {
    try {
      Object.defineProperty(win.navigator, 'sendBeacon', {
        configurable: true,
        value: (url: string | URL, data?: BodyInit | null) => {
          const verdict = freeModeVerdict(String(url), 'POST', win.location.origin, API_BASE || undefined)
          return verdict === 'events' || verdict === 'pass' ? beacon(url, data) : true
        },
      })
    } catch { /* left as is: fetch is still guarded */ }
  }
}
