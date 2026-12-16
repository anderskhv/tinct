import { readStoredCompareView } from './labPrefs'
import { readEpubViewChoice } from './userBook/epubView'

export type DesktopReaderLayout = 'margin' | 'two-page' | 'compare'
const KEY = 'tinct:reader-desktop-layout'
const isLayout = (value: unknown): value is DesktopReaderLayout => value === 'margin' || value === 'two-page' || value === 'compare'
/** `?view=` also takes the 16 Dec 2026 names: `book` is two-page, `scroll` is margin. The stored ids do not change. */
const VIEW_ALIASES: Readonly<Record<string, DesktopReaderLayout>> = { book: 'two-page', scroll: 'margin' }
export function linkedDesktopReaderLayout(search: string): DesktopReaderLayout | null {
  const linked = new URLSearchParams(search).get('view')
  return isLayout(linked) ? linked : linked !== null && Object.prototype.hasOwnProperty.call(VIEW_ALIASES, linked) ? VIEW_ALIASES[linked] : null
}

/** Device-local book preference; clearLocalUserData removes this on sign-out/user change. */
export function readDesktopReaderLayout(bookId: string): DesktopReaderLayout | null {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || '{}')?.[bookId]
    return isLayout(value) ? value : null
  } catch { return null }
}

export function storeDesktopReaderLayout(bookId: string, layout: DesktopReaderLayout): void {
  try {
    let kept: unknown = {}
    try { kept = JSON.parse(localStorage.getItem(KEY) || '{}') } catch { /* Replace damaged data on an explicit choice. */ }
    localStorage.setItem(KEY, JSON.stringify({ ...(kept && typeof kept === 'object' && !Array.isArray(kept) ? kept : {}), [bookId]: layout }))
  } catch { /* A blocked device store must not prevent a layout change. */ }
}

/** What the browser says about the device, for the default layout (`desktopLayoutDevice` reads it now). */
export type DesktopLayoutDevice = { userAgent?: string; platform?: string; maxTouchPoints?: number; landscape?: boolean; width?: number; screenShortSide?: number }

/**
 * An iPad held sideways. iPadOS Safari reports a Mac user agent (and
 * `MacIntel`), so a Mac identity with more than one touch point is an iPad;
 * a Mac has no touch screen (the rule of photoAccept.isAppleTouchDevice).
 */
export function isIpadLandscape({ userAgent = '', platform = '', maxTouchPoints = 0, landscape = false }: DesktopLayoutDevice): boolean {
  if (!landscape) return false
  if (/\biPad\b/.test(userAgent)) return true
  const mac = platform === 'MacIntel' || /\bMacintosh\b/.test(userAgent)
  return mac && maxTouchPoints > 1
}

export function desktopLayoutDevice(): DesktopLayoutDevice {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return {}
  return {
    userAgent: navigator.userAgent,
    platform: navigator.platform,
    maxTouchPoints: navigator.maxTouchPoints,
    landscape: window.innerWidth > window.innerHeight,
    width: window.innerWidth,
    ...(window.screen?.width > 0 && window.screen?.height > 0 ? { screenShortSide: Math.min(window.screen.width, window.screen.height) } : {}),
  }
}

/** The kinds of device the reader's default layout is decided for (Anders, 4 Nov 2026). */
export type ReaderDeviceClass = 'desktop' | 'ipad-landscape' | 'ipad-portrait' | 'phone-landscape' | 'phone-portrait'

/**
 * A phone: an iPhone, an Android phone (an Android tablet leaves `Mobile` out
 * of its user agent), or a touch screen whose short side is a phone's (at most
 * 500 CSS px; the smallest iPad's is 744).
 */
function isPhoneDevice({ userAgent = '', maxTouchPoints = 0, screenShortSide }: DesktopLayoutDevice): boolean {
  if (/iPhone|iPod/i.test(userAgent)) return true
  if (/\bAndroid\b/.test(userAgent) && /\bMobile\b/.test(userAgent)) return true
  return maxTouchPoints > 0 && typeof screenShortSide === 'number' && screenShortSide > 0 && screenShortSide <= 500
}

export function readerDeviceClass(device: DesktopLayoutDevice): ReaderDeviceClass {
  if (isPhoneDevice(device)) return device.landscape ? 'phone-landscape' : 'phone-portrait'
  if (isIpadLandscape({ ...device, landscape: true })) return device.landscape ? 'ipad-landscape' : 'ipad-portrait'
  return 'desktop'
}

/** What the default layout knows of the book and the reader: an own PDF, and whether the new reader is on. */
export type DefaultLayoutBook = { kind?: string; newReader?: boolean }

/**
 * The layout of a reader who has made no choice (Anders, 4 Nov 2026): the
 * Margin reader (Scroll) on the desktop for every kind of book and on a phone
 * held sideways; Two-page (Book) on an iPad in landscape, where the spread is
 * the open book in the hands. A phone upright and, since 16 Dec 2026, an iPad
 * upright read the phone reader (`readsMarginOnHandheld`).
 *
 * The new reader (owner ruling, Anders, 10 Dec 2026: "make the standard desktop
 * mode two page spread if not already and standard for pdf is margin reader"):
 * on the desktop, Two-page for a library book and an own EPUB or pasted text,
 * the Margin reader for an own PDF (which opens as its original pages, with the
 * notes column beside them). E-ink on the desktop follows the same rule. The
 * handhelds keep their rules. A stored choice always wins (`chosenDesktopReaderLayout`).
 */
export function defaultDesktopReaderLayout(device: DesktopLayoutDevice = desktopLayoutDevice(), book: DefaultLayoutBook = {}): 'margin' | 'two-page' {
  const deviceClass = readerDeviceClass(device)
  if (deviceClass === 'ipad-landscape') return 'two-page'
  if (deviceClass === 'desktop' && book.newReader && book.kind !== 'pdf') return 'two-page'
  return 'margin'
}

/**
 * The narrowest window a phone sideways reads the Margin reader in: an iPhone
 * mini sideways (780 CSS px) and up. A smaller phone sideways keeps the phone reader.
 */
const HANDHELD_MARGIN_MIN_WIDTH = { 'phone-landscape': 740 } as const

/**
 * Whether a handheld whose own surface is the phone reader reads the Margin
 * reader (Scroll) instead: a phone held sideways (Anders, 4 Nov 2026, kept on
 * 16 Dec 2026), in the Margin layout only. An iPad held upright reads the phone
 * reader (Anders, 16 Dec 2026, leather-book ruling 6: "iPad upright = the phone
 * reader"; replaces the 4 Nov ruling that it reads the Margin reader). A reader
 * who chose Two-page or Compare for the book (or Compare on the phone) keeps the
 * phone reader there, as before.
 */
export function readsMarginOnHandheld(device: DesktopLayoutDevice, layout: DesktopReaderLayout, phoneCompare = false): boolean {
  const deviceClass = readerDeviceClass(device)
  if (deviceClass !== 'phone-landscape') return false
  if (typeof device.width === 'number' && device.width < HANDHELD_MARGIN_MIN_WIDTH[deviceClass]) return false
  return layout === 'margin' && !phoneCompare
}

/** An iPad upright reading the Margin reader gives the text more room (continuousReader.css). Since 16 Dec 2026 an iPad upright reads the phone reader, so this no longer arises from the device default. */
export function marginReaderRoom(device: DesktopLayoutDevice, handheldMargin: boolean): 'tablet-portrait' | undefined {
  return handheldMargin && readerDeviceClass(device) === 'ipad-portrait' ? 'tablet-portrait' : undefined
}

type DesktopLayoutInput = { bookId: string; search?: string; kind?: string; hex?: string; savedMode?: 'read' | 'compare' | null; newReader?: boolean }

/** The reader's own choice for this book, if any: a `view=` link, the stored layout, or an older explicit choice. */
export function chosenDesktopReaderLayout({ bookId, search = '', kind, hex, savedMode }: DesktopLayoutInput): DesktopReaderLayout | null {
  const linked = linkedDesktopReaderLayout(search)
  if (linked) return linked
  const kept = readDesktopReaderLayout(bookId)
  if (kept) return kept
  // Retain explicit choices made before the shared layout preference existed.
  if (hex && kind !== 'pdf') {
    const own = readEpubViewChoice(hex)
    if (own) return own === 'margin' ? 'margin' : 'two-page'
  }
  if (!hex) {
    const compare = readStoredCompareView('desktop', bookId)
    if (compare !== null) return compare ? 'compare' : 'margin'
    if (savedMode === 'compare') return 'compare'
  }
  return null
}

export function initialDesktopReaderLayout(input: DesktopLayoutInput & { device?: DesktopLayoutDevice }): DesktopReaderLayout {
  return chosenDesktopReaderLayout(input) ?? defaultDesktopReaderLayout(input.device, { kind: input.kind, newReader: input.newReader })
}
