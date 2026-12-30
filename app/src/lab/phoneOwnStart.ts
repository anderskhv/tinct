/**
 * The reader's own book opens first on phones and in the native app (Anders, 30 Dec 2026: "yes, lets also open
 * personal books first on phones"; desktop does this already, continueLatest.ts).
 *
 * `/reader` with no book on a phone: when this device's newest own-book place (this account's books only, as
 * readOwnShelf reads them) was read after the registered book this device would resume, the page opens that own
 * book instead, at its own place. Only this device's records decide, and nothing waits for the network: the phone
 * paints as fast as before.
 *
 * A newer own-book place from another device (the account's private places, /api/user-books/places) never moves
 * the page. Once the reader is open, it is offered as one quiet line, "Continue your book" (LabApp). That check
 * starts here, in the background, with the same token the reader uses, and reads the account's registered-book
 * position the reader's head script already asked for (no second request when that answer is still fresh).
 *
 * Nothing is written anywhere. An own book's id is only ever the address opened: it never goes into the shared
 * position record, reading memory or analytics.
 */
import { readOwnShelf, ownSavedAt, type OwnShelfBook } from './userBook/ownShelf'
import { fetchAccountPlaceSets, ownBookToken } from './userBook/ownAccount'
import { readCachedSupabaseUser } from './labLibraryBoot'
import {
  continueChoice,
  fetchAccountLabPosition,
  newestOwnBook,
  readerNamesNoBook,
  registeredReadAt,
  type AccountOwnPlaces,
  type OwnContinue,
} from './continueLatest'
import type { LabPositionState } from './labPosition'

/** Longest the phone's first paint waits for this device's own books (IndexedDB, no network). */
export const PHONE_OWN_LOCAL_WAIT_MS = 800
/** Longest the background check waits for the account before giving up (it never holds the page). */
export const PHONE_OWN_ACCOUNT_WAIT_MS = 8000

export interface PhoneOwnStartOptions {
  pathname: string
  search: string
  owner?: string | null
  online?: boolean
  session?: Pick<Storage, 'getItem'> | null
  /** When this device's record last read the registered book it resumes; registeredReadAt() by default. */
  registeredAt?: () => number
  readLocal?: (owner: string) => Promise<OwnShelfBook[]>
  readAccount?: () => Promise<AccountOwnPlaces | null>
  readAccountPosition?: () => Promise<LabPositionState | null>
  savedAt?: (hex: string) => number | null
  localWaitMs?: number
  accountWaitMs?: number
}

function browserSession(): Pick<Storage, 'getItem'> | null {
  try { return typeof sessionStorage === 'undefined' ? null : sessionStorage } catch { return null }
}

const within = <T>(work: Promise<T>, ms: number, fallback: T): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined
  return Promise.race([work.catch(() => fallback), new Promise<T>(resolve => { timer = setTimeout(() => resolve(fallback), ms) })])
    .finally(() => clearTimeout(timer))
}

let elsewhere: Promise<OwnContinue | null> | null = null

/** The own book read on another device after what this phone opened, once the background check has answered; else null. */
export function phoneOwnElsewhere(): Promise<OwnContinue | null> | null {
  return elsewhere
}

/** Tests only. */
export function resetPhoneOwnElsewhere(): void {
  elsewhere = null
}

/**
 * Where a phone's `/reader` with no book goes instead of resuming the registered book: this device's own book read
 * later, or null (the reader opens as always). Pages that name a book and signed-out readers get null at once. When
 * the answer is null, the check for a newer own place from another device starts in the background
 * (phoneOwnElsewhere).
 */
/** The reader's own preview switches name no book: home forwards them (library_2/boot.js). */
function withoutReaderSwitches(search: string): string {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
  params.delete('newReader')
  params.delete('sharedReader')
  const rest = params.toString()
  return rest ? `?${rest}` : ''
}

export async function phoneOwnStartDestination(options: PhoneOwnStartOptions): Promise<string | null> {
  if (!readerNamesNoBook(options.pathname, withoutReaderSwitches(options.search), options.session !== undefined ? options.session : browserSession())) return null
  const owner = options.owner !== undefined ? options.owner : readCachedSupabaseUser()?.id ?? null
  // Own books belong to an account (readOwnShelf): signed out, there are none.
  if (!owner) return null
  const savedAt = options.savedAt ?? (hex => ownSavedAt(hex))
  // Read before the reader writes anything: the place this phone is about to resume.
  const registered = (options.registeredAt ?? (() => registeredReadAt()))()
  const local = await within((options.readLocal ?? readOwnShelf)(owner), options.localWaitMs ?? PHONE_OWN_LOCAL_WAIT_MS, [] as OwnShelfBook[])
  const here = newestOwnBook(local, null, savedAt)
  const chosen = continueChoice(registered, here)
  if (chosen) return chosen.href
  const online = options.online ?? (typeof navigator === 'undefined' || navigator.onLine !== false)
  if (online) {
    const token = (!options.readAccount || !options.readAccountPosition) ? ownBookToken().catch(() => null) : Promise.resolve(null)
    const account = (options.readAccount ?? (async () => { const t = await token; return t ? fetchAccountPlaceSets(t) : null }))()
    const position = (options.readAccountPosition ?? (async () => fetchAccountLabPosition(await token)))()
    const wait = options.accountWaitMs ?? PHONE_OWN_ACCOUNT_WAIT_MS
    // This device's books read in full this time: a slow store that missed the first paint must not make this
    // device's own place look like another device's.
    const allHere = within((options.readLocal ?? readOwnShelf)(owner), wait, null)
    elsewhere = Promise.all([within(account, wait, null), within(position, wait, null), allHere]).then(([places, accountPosition, books]) => {
      if (!places || !books) return null
      const mine = newestOwnBook(books, null, savedAt)
      const newest = newestOwnBook(books, places, savedAt)
      // Only a place read elsewhere: newer than this device's own place in that book.
      if (!newest) return null
      const localAt = books.find(book => book.hex === newest.hex)?.reading?.lastActiveAt ?? 0
      if (newest.at <= localAt || (mine && newest.hex === mine.hex && newest.at <= mine.at)) return null
      return continueChoice(Math.max(registered, registeredReadAt(accountPosition)), newest)
    }).catch(() => null)
  }
  return null
}
