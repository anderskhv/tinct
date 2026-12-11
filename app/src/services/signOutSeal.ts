import { ADD_BOOK_COVERS_IDB_NAME, ADD_BOOK_IDB_NAME, isLocalUserDataKey } from './storage'

/**
 * Sign-out seal: once a reader signs out, the page they signed out from writes no reader data again.
 *
 * Sign-out wipes the device (clearLocalUserData) and then navigates away, but the page is still alive until the
 * next one loads: the reader saves its place on pagehide and on visibilitychange (useLabPositionSync), its dwell
 * and debounce timers fire, reading memory ends its session, the library snapshot records the book being read.
 * Each of those wrote the signed-out reader's place back after the wipe (8 Dec 2026: `tinct-lab-position` still
 * held Moby-Dick after t › Profile › Settings › Sign out, and the library hero said "You stopped in Chapter 3").
 *
 * Sealing makes the wipe final for the rest of this page's life, whatever writes later and in whatever order:
 * - localStorage: a write to a key sign-out removes (`isLocalUserDataKey`) is dropped; device-level keys and
 *   Supabase's own `sb-*` keys still write.
 * - IndexedDB: the databases sign-out deletes (the reader's position mirror, Add a book's files and covers) do not
 *   open again, so nothing recreates them.
 * - A page restored from the back/forward cache reloads, so a signed-out reader is never shown, or written from,
 *   the live reader state of the person before.
 *
 * Only the sign-out paths that leave the page seal it. A user switch on a live page (labDeviceIdentity) wipes
 * without sealing, because the next reader goes on reading there.
 */

/** IndexedDB databases that hold a reader's data; sign-out deletes them (labSignOut, clearLocalUserData). */
export const READER_IDB_NAMES: ReadonlySet<string> = new Set(['tinct-lab', ADD_BOOK_IDB_NAME, ADD_BOOK_COVERS_IDB_NAME])

let undo: (() => void) | null = null

export function signOutSealed(): boolean {
  return undo !== null
}

export function sealReaderDataForSignOut(win: Window & typeof globalThis = window): void {
  if (undo) return
  const restores: Array<() => void> = []
  let local: Storage | null = null
  try { local = win.localStorage } catch { /* storage blocked: nothing to guard */ }
  try {
    const proto = win.Storage?.prototype
    if (proto && local) {
      const setItem = proto.setItem
      proto.setItem = function sealedSetItem(this: Storage, key: string, value: string) {
        if (this === local && isLocalUserDataKey(String(key))) return
        return setItem.call(this, key, value)
      }
      restores.push(() => { proto.setItem = setItem })
    }
  } catch { /* a locked-down Storage: the wipe still runs */ }
  try {
    const factory = win.IDBFactory?.prototype
    if (factory) {
      const open = factory.open
      factory.open = function sealedOpen(this: IDBFactory, name: string, version?: number) {
        if (READER_IDB_NAMES.has(String(name))) throw new DOMException('Signed out: reader data is not stored on this page', 'InvalidStateError')
        return version === undefined ? open.call(this, name) : open.call(this, name, version)
      }
      restores.push(() => { factory.open = open })
    }
  } catch { /* no IndexedDB */ }
  const onPageShow = (event: PageTransitionEvent) => { if (event.persisted) { try { win.location.reload() } catch { /* leaving anyway */ } } }
  try {
    win.addEventListener('pageshow', onPageShow)
    restores.push(() => win.removeEventListener('pageshow', onPageShow))
  } catch { /* no events */ }
  undo = () => { for (const restore of restores.reverse()) restore() }
}

/** Tests only: lift the seal. A real page is never unsealed; it is left. */
export function unsealForTests(): void {
  const lift = undo
  undo = null
  lift?.()
}
