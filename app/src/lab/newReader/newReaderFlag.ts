/**
 * The new reader's switch (docs/design/reader-redesign/build/FLAG.md).
 *
 * A per-device switch with a build default: `?newReader=1` turns it on for this
 * device, `?newReader=0` turns it off, and the parameter is removed from the
 * address at once. The choice is kept in `localStorage['tinct:new-reader']`.
 * With nothing stored the build default decides: on for every reader (rollout step R1).
 * `VITE_NEW_READER_DEFAULT=0` builds with it off.
 *
 * This is the only place the decision is made. `main.tsx` asks once per page
 * load and passes the answer down; nothing listens for later changes.
 */
export const NEW_READER_PARAM = 'newReader'
export const NEW_READER_KEY = 'tinct:new-reader'
export const NEW_READER_DEFAULT = import.meta.env.VITE_NEW_READER_DEFAULT !== '0'

/** The value this page's address set when storage refused it (private mode). */
let pageValue: '1' | '0' | null = null

function safeStorage(win: Window): Storage | null {
  try {
    return win.localStorage
  } catch {
    return null
  }
}

/** Reads newReader=1|0 from the address, stores it, strips it. Storage failures are ignored. */
export function applyNewReaderFromUrl(win: Window = window): void {
  let url: URL
  try {
    url = new URL(win.location.href)
  } catch {
    return
  }
  if (!url.searchParams.has(NEW_READER_PARAM)) return
  const value = url.searchParams.get(NEW_READER_PARAM)
  if (value === '1' || value === '0') {
    pageValue = value
    try {
      safeStorage(win)?.setItem(NEW_READER_KEY, value)
    } catch {
      /* the value still applies to this page load (pageValue) */
    }
  }
  url.searchParams.delete(NEW_READER_PARAM)
  try {
    win.history.replaceState(win.history.state, '', url.pathname + url.search + url.hash)
  } catch {
    /* only the address keeps the parameter */
  }
}

/**
 * The same decision from the address's value and the stored value, for the reader's head script
 * (readerBootEntry.ts), which runs before the address is stripped and never writes storage.
 * Kept this small because the head script has a size budget (readerBootEntry.test.ts).
 */
export function newReaderOnFor(param: string | null, stored: string | null, defaultOn = NEW_READER_DEFAULT): boolean {
  const value = param === '1' || param === '0' ? param : stored
  return value === '1' || (value !== '0' && defaultOn)
}

/** stored '1' → true; stored '0' → false; nothing stored → defaultOn. Never throws. */
export function newReaderEnabled(
  storage?: Pick<Storage, 'getItem'> | null,
  defaultOn = NEW_READER_DEFAULT,
): boolean {
  let stored: string | null = null
  try {
    stored = storage ? storage.getItem(NEW_READER_KEY) : null
  } catch {
    stored = null
  }
  if (stored === '1') return true
  if (stored === '0') return false
  if (pageValue === '1') return true
  if (pageValue === '0') return false
  return defaultOn
}

/**
 * What a link to another page carries: `?newReader=1` only when the build leaves the reader off. The device remembers
 * that parameter, so a link that always carried it would hold the reader in the new design after a rollback.
 */
export const newReaderCarried = (on: boolean, defaultOn = NEW_READER_DEFAULT): '&newReader=1' | '' => on && !defaultOn ? '&newReader=1' : ''

/** Test seam: forget the value an earlier address set. */
export function resetNewReaderPageValue(): void {
  pageValue = null
}
