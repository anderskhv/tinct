import { prepareLegacySymposiumRead, legacySymposiumAnnotationsReady, stampNewSymposiumRecord } from './symposiumContentMigration'

/**
 * Persistence abstraction layer.
 * Phase 1a: localStorage. Phase 1b: swap for Supabase when authenticated.
 */

export interface StorageProvider {
  get<T>(key: string): T | null
  set<T>(key: string, value: T): void
  delete(key: string): void
  getAll<T>(prefix: string): T[]
}

export type StorageWriteFailure = 'quota' | 'access' | 'write'

class LocalStorageProvider implements StorageProvider {
  private prefix = 'tinct:'

  get<T>(key: string): T | null {
    try {
      const raw = localStorage.getItem(this.prefix + key)
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  }

  set<T>(key: string, value: T): StorageWriteFailure | null {
    try {
      localStorage.setItem(this.prefix + key, JSON.stringify(value))
      return null
    } catch (e) {
      const name = e && typeof e === 'object' && 'name' in e ? e.name : ''
      const failure = name === 'QuotaExceededError' ? 'quota' : name === 'SecurityError' ? 'access' : 'write'
      // No key, value or browser exception text: those can contain reader data.
      console.warn('Storage write failed:', failure)
      return failure
    }
  }

  delete(key: string): void {
    localStorage.removeItem(this.prefix + key)
  }

  getAll<T>(prefix: string): T[] {
    const results: T[] = []
    const fullPrefix = this.prefix + prefix
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key?.startsWith(fullPrefix)) {
        try {
          results.push(JSON.parse(localStorage.getItem(key)!))
        } catch {
          // skip malformed entries
        }
      }
    }
    return results
  }

  /** Get all localStorage data for migration to Supabase */
  getAllData(): Record<string, unknown> {
    const data: Record<string, unknown> = {}
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key?.startsWith(this.prefix)) {
        try {
          const shortKey = key.slice(this.prefix.length)
          data[shortKey] = JSON.parse(localStorage.getItem(key)!)
        } catch {
          // skip
        }
      }
    }
    return data
  }
}

// Singleton localStorage provider (always available)
export const localStorageProvider = new LocalStorageProvider()

const PRESERVED_KEYS: ReadonlySet<string> = new Set([
  'tinct:device-preferences',
  'tinct-home-role-dismissed',
  'tinct-banner-dismissed',
  'tinct:last-user-id',
  // Tour-seen is device-level (about the app's UI, not user data). A returning
  // user on the same device shouldn't re-see the tour just because they signed
  // out and back in. Added 2026-05-06. Note the actual localStorage key is
  // `tinct:tinct-tour-seen` because `storage.set('tinct-tour-seen', ...)` goes
  // through localStorageProvider which adds the `tinct:` prefix.
  'tinct:tinct-tour-seen',
  // Lab reader device preferences (appearance, editions, audio speed); not
  // user data, and would otherwise be lost on the `tinct-` prefix. Added
  // 2026-09-06. The device id (`tinct-lab-device-id`) is deliberately NOT
  // kept: it also identifies analytics events, so the next person on a shared
  // device starts with a fresh one (privacy review 2026-10-02).
  'tinct-lab-prefs',
  // Tinct's own testing flag (`?internal=1`, public/lab/internal-traffic.js):
  // a property of the device, not of the reader, so signing out keeps it.
  // Added 2026-10-06.
  'tinct:internal',
  // The new reader's switch (`?newReader=1`, lab/newReader/newReaderFlag.ts):
  // a property of the device, not of the reader, so signing out keeps it.
  // Added 2026-12-08 (docs/design/reader-redesign/build/FLAG.md).
  'tinct:new-reader',
  // The 3D book's switch and its table, light and tilt (`?book3d=1`, lab/book3dSeam.ts, newReader/book3d/book3dSettings.ts):
  // properties of the device, not of the reader, so signing out keeps them. Added 2026-12-31.
  'tinct:book3d-on',
  'tinct:book3d',
  // The remote off switch, as last read (lab/book3dSwitch.ts): the same for every reader. Added 2027-01-02.
  'tinct:book3d-remote-off',
])

/**
 * Anonymous-mode write restriction (2026-05-06).
 *
 * When true, `storage.set` only allows a tiny allowlist of keys to reach
 * localStorage. Other writes are silently dropped. The allowlist:
 *   - position:{bookId}  — so anonymous users can refresh and resume reading
 *   - device-preferences — font, theme, etc. survive across sessions
 *   - last-user-id       — needed for the "sign in?" banner on returning devices
 *
 * Notes, highlights, journal, chat history, library, etc. are all dropped for
 * anonymous users. They become signed-in-only as a conversion incentive.
 *
 * Important: this gates writes through the `storage` proxy at the bottom of
 * this file. The SupabaseStorageProvider's localStorage CACHE writes go
 * through `localStorageProvider.set` directly (not through `storage.set`),
 * so they bypass this gate — which is correct, because cache mirroring for
 * a signed-in user shouldn't be restricted.
 */
let anonymousRestricted = false
const ANON_ALLOWED_KEYS: ReadonlySet<string> = new Set([
  'device-preferences',
  'last-user-id',
])
const ANON_ALLOWED_KEY_PREFIXES: readonly string[] = ['position:']

function isAnonAllowed(key: string): boolean {
  if (ANON_ALLOWED_KEYS.has(key)) return true
  return ANON_ALLOWED_KEY_PREFIXES.some(p => key.startsWith(p))
}

export function setAnonymousMode(restricted: boolean): void {
  anonymousRestricted = restricted
}

/**
 * Wipe the previous user's localStorage cache. SupabaseStorageProvider mirrors
 * every write to localStorage as a fast cache, so on sign-out / user-switch the
 * next account would otherwise inherit the previous account's library, chats,
 * and journals — and the sign-in migration would copy them into the new
 * account's cloud row. Auth tokens (`sb-*`) are owned by Supabase and untouched.
 */
/** IndexedDB database of the Add-a-book page (public/lab/addbook/js/reader.js). */
export const ADD_BOOK_IDB_NAME = 'tinct-addbook'
/** IndexedDB database of own books' covers read from the account (lab/userBook/ownCovers.ts). */
export const ADD_BOOK_COVERS_IDB_NAME = 'tinct-addbook-covers'

/** A localStorage key sign-out removes: Tinct's `tinct:` / `tinct-` namespace minus the device-level keys above. */
export function isLocalUserDataKey(key: string): boolean {
  if (PRESERVED_KEYS.has(key)) return false
  return key.startsWith('tinct:') || key.startsWith('tinct-')
}

export function clearLocalUserData(): void {
  // A library search may be waiting in this tab while the reader is open.
  try { sessionStorage.removeItem('tinct:library-search-return') } catch { /* storage disabled */ }
  // The spreads this tab turned between (lab/spreadRetreat.ts SPREAD_CROSSINGS_KEY).
  try { sessionStorage.removeItem('tinct:spread-crossings') } catch { /* storage disabled */ }
  try {
    const toRemove: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (!key) continue
      if (isLocalUserDataKey(key)) toRemove.push(key)
    }
    for (const key of toRemove) localStorage.removeItem(key)
  } catch (e) {
    console.warn('clearLocalUserData failed:', e)
  }
  // Books opened from the reader's own files on /lab/addbook/ live in IndexedDB.
  try { if (typeof indexedDB !== 'undefined') indexedDB.deleteDatabase(ADD_BOOK_IDB_NAME) } catch { /* private mode */ }
  // And the covers of those books read from the account.
  try { if (typeof indexedDB !== 'undefined') indexedDB.deleteDatabase(ADD_BOOK_COVERS_IDB_NAME) } catch { /* private mode */ }
}

// Active storage provider — starts as localStorage, can be swapped
let activeProvider: StorageProvider = localStorageProvider

export function setStorageProvider(provider: StorageProvider): void {
  activeProvider = provider
}

export const storage: StorageProvider = {
  get<T>(key: string): T | null { if (!legacySymposiumAnnotationsReady(activeProvider,key)) return null; prepareLegacySymposiumRead(activeProvider,key); return activeProvider.get<T>(key) },
  set<T>(key: string, value: T): void {
    if (!legacySymposiumAnnotationsReady(activeProvider,key)) return
    if (anonymousRestricted && !isAnonAllowed(key)) {
      // Drop the write — anonymous users only persist position + device-prefs.
      // Notes/highlights/chat-history/library etc. are signed-in-only.
      return
    }
    if (key === 'position:symposium' && value && typeof value === 'object') {
      const old = activeProvider.get<{contentRecovery?: unknown}>(key)
      if (old?.contentRecovery && !('contentRecovery' in value)) value = {...value,contentRecovery:old.contentRecovery}
    }
    if (/^(position|notes|highlights):symposium(?::|$)/.test(key)) {
      if (Array.isArray(value)) value = value.map(row => row && typeof row === 'object' ? stampNewSymposiumRecord(row) : row) as T
      else if (value && typeof value === 'object') value = stampNewSymposiumRecord(value) as T
    }
    activeProvider.set<T>(key, value)
  },
  delete(key: string): void { activeProvider.delete(key) },
  getAll<T>(prefix: string): T[] { if (!legacySymposiumAnnotationsReady(activeProvider,prefix)) return []; prepareLegacySymposiumRead(activeProvider,prefix); return activeProvider.getAll<T>(prefix) },
}
