/**
 * One PDF without an account (Anders, 25 Dec 2026: "not signed in users can add one pdf w/o an account").
 *
 * A signed-out reader's PDF is kept in this browser as every own file is (IndexedDB `tinct-addbook`), tagged
 * with the owner Add a book gives a signed-out reader ('guest', add-engine.js `owner`), and nothing of it goes to
 * an account. This marker names it: written by /preparing when the PDF is added (public/lab/library_2/guest-pdf.js),
 * it is what allows the owner 'guest' at all, so a signed-out page without it behaves as it always has. Its place
 * is kept by the file's hash, as a signed-in reader's is, so it needs no move at sign-up; the file is given to the
 * account's owner here, and its highlights and cards in usePdfOriginalServices.ts once the account copy exists.
 */
import { ADD_BOOK_IDB_NAME } from '../../services/storage'

export const GUEST_OWNER = 'guest'
/** The generation a guest's highlights and cards are kept under: there is no account copy to name one. */
export const GUEST_FILE_ID = '0'.repeat(32)
/** Under `tinct-addbook:`, so signing out clears it with the rest. */
export const GUEST_PDF_KEY = 'tinct-addbook:guest-pdf'

/** The guest PDF this browser keeps, by its hash; null when none was added, or it was removed or taken into an account. */
export function guestPdfHex(): string | null {
  try {
    const kept = JSON.parse(localStorage.getItem(GUEST_PDF_KEY) || 'null') as { hex?: unknown; removed?: unknown } | null
    return kept && !kept.removed && typeof kept.hex === 'string' && /^[0-9a-f]{24}$/.test(kept.hex) ? kept.hex : null
  } catch { return null }
}

const RIGHTS = 'tinct-addbook:rights:'
/** Settled moves by owner and book, so the reader and the shelf on one page share the one move. */
const moves = new Map<string, Promise<void>>()

/**
 * Signed in now: the guest's PDF becomes this account's on this device (its account copy is sent when it opens, as for
 * any PDF not saved yet). The file, its title and its place are untouched. A failure leaves it the guest's, to be tried
 * again on the next open.
 */
export function adoptGuestPdf(owner: string | null | undefined): Promise<void> {
  const hex = owner && owner !== GUEST_OWNER ? guestPdfHex() : null
  if (!hex || !owner || typeof indexedDB === 'undefined') return Promise.resolve()
  const id = owner + ':' + hex
  const running = moves.get(id)
  if (running) return running
  const task = move(hex, owner).catch(() => {}).finally(() => { moves.delete(id) })
  moves.set(id, task)
  return task
}

async function move(hex: string, owner: string): Promise<void> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(ADD_BOOK_IDB_NAME, 1)
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains('books')) request.result.createObjectStore('books', { keyPath: 'key' }) }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('books', 'readwrite'), store = tx.objectStore('books')
      const request = store.get('pdf:' + hex)
      request.onsuccess = () => {
        const record = request.result as { owner?: string } | undefined
        if (record?.owner === GUEST_OWNER) store.put({ ...record, owner })
      }
      tx.oncomplete = () => resolve()
      tx.onerror = tx.onabort = () => reject(tx.error)
    })
  } finally { db.close() }
  try {
    // The reader's confirmation that they may read this file, given when it was added.
    const given = localStorage.getItem(RIGHTS + 'null')
    if (given && !localStorage.getItem(RIGHTS + owner)) localStorage.setItem(RIGHTS + owner, given)
    localStorage.removeItem(RIGHTS + 'null')
    localStorage.removeItem(GUEST_PDF_KEY)
  } catch { /* the file is the account's; the marker is cleared at the next open */ }
}
