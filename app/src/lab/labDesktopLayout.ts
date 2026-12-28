import { isUnfoldedIphone } from './labChrome'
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
export type DesktopLayoutDevice = { userAgent?: string; platform?: string; maxTouchPoints?: number; landscape?: boolean; width?: number; height?: number; screenShortSide?: number }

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
    height: window.innerHeight,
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
  // Opened flat and sideways, an iPhone Duo is the open book in the hands, as an iPad is.
  if (isUnfoldedIphone(device)) return 'ipad-landscape'
  if (isPhoneDevice(device)) return device.landscape ? 'phone-landscape' : 'phone-portrait'
  if (isIpadLandscape({ ...device, landscape: true })) return device.landscape ? 'ipad-landscape' : 'ipad-portrait'
  return 'desktop'
}

/**
 * Whether the t menu holds Print (Anders, 28 Dec 2026: "Print is for computers only"). A phone and an iPad have it in
 * the Notebook, beside Copy all and Download. A computer with a touch screen is a computer, whatever its window's width.
 */
export function printsFromMenu(device: DesktopLayoutDevice = desktopLayoutDevice()): boolean {
  return readerDeviceClass(device) === 'desktop' && !/\bAndroid\b/.test(device.userAgent ?? '')
}

/** What the default layout knows of the book and the reader: an own PDF, and whether the new reader is on. */
export type DefaultLayoutBook = { pasted?: boolean; kind?: string; newReader?: boolean }

/**
 * The layout of a reader who has made no choice (Anders, 4 Nov 2026): the
 * Margin reader (Scroll) on the desktop for every kind of book and on a phone
 * held sideways; Two-page (Book) on an iPad in landscape, where the spread is
 * the open book in the hands. An iPad upright reads the Margin reader; a phone
 * upright the phone reader (`readsMarginOnHandheld`).
 *
 * The new reader (owner ruling, Anders, 10 Dec 2026: "make the standard desktop
 * mode two page spread if not already and standard for pdf is margin reader"):
 * on the desktop, Two-page for a library book and an own EPUB,
 * Scroll for pasted articles and uploaded PDFs, including landscape iPad.
 * PDFs open as their original pages with the
 * notes column beside them. E-ink on the desktop follows the same rule. The
 * handhelds keep their rules. A stored choice always wins (`chosenDesktopReaderLayout`).
 */
export function defaultDesktopReaderLayout(device: DesktopLayoutDevice = desktopLayoutDevice(), book: DefaultLayoutBook = {}): 'margin' | 'two-page' {
  const deviceClass = readerDeviceClass(device)
  if (book.newReader && (book.pasted || book.kind === 'pdf')) return 'margin'
  if (deviceClass === 'ipad-landscape') return 'two-page'
  if (deviceClass === 'desktop' && book.newReader) return 'two-page'
  return 'margin'
}

/**
 * The narrowest window a phone sideways reads the Margin reader in: an iPhone
 * mini sideways (780 CSS px) and up. A smaller phone sideways keeps the phone reader.
 */
const HANDHELD_MARGIN_MIN_WIDTH = { 'phone-landscape': 740, 'ipad-portrait': 740 } as const

/**
 * Whether a handheld whose own surface is the phone reader reads the Margin
 * reader (Scroll) instead: a phone held sideways (Anders, 4 Nov 2026, kept on
 * 16 Dec 2026), in the Margin layout only, and an iPad held upright (744 px and
 * up; Anders, 4 Nov 2026, and again on his own iPad, 25 Dec 2026: "vertical it
 * opens the mobile reader.. prolly better to go scroll"; the ruling of 16 Dec
 * that it reads the phone reader is withdrawn). A reader who chose Two-page or
 * Compare for the book (or Compare on the phone) keeps the phone reader there.
 */
export function readsMarginOnHandheld(device: DesktopLayoutDevice, layout: DesktopReaderLayout, phoneCompare = false): boolean {
  const deviceClass = readerDeviceClass(device)
  if (deviceClass !== 'phone-landscape' && deviceClass !== 'ipad-portrait') return false
  if (typeof device.width === 'number' && device.width < HANDHELD_MARGIN_MIN_WIDTH[deviceClass]) return false
  return layout === 'margin' && !phoneCompare
}

/** An iPad upright reading the Margin reader gives the text more room (continuousReader.css). */
export function marginReaderRoom(device: DesktopLayoutDevice, handheldMargin: boolean): 'tablet-portrait' | undefined {
  return handheldMargin && readerDeviceClass(device) === 'ipad-portrait' ? 'tablet-portrait' : undefined
}

type DesktopLayoutInput = DefaultLayoutBook & { bookId: string; search?: string; hex?: string; savedMode?: 'read' | 'compare' | null }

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
  return chosenDesktopReaderLayout(input) ?? defaultDesktopReaderLayout(input.device, input)
}

/** A word of the text: its paragraph and its word in that paragraph. */
export type LayoutSwitchPlace = { paragraphIndex: number; wordIndex: number }

const WORD_SELECTOR = '[data-testid="lab-word"][data-paragraph-index][data-word-index]'

/**
 * The first word of the first line the Margin reader shows whole, in the reader's own chapter, read from the page at
 * the moment of a layout switch (UX audit 16 Dec 2026, A1). The Margin reader's place is the word at its reading line,
 * a quarter of the screen down, and it holds that word while it stays above the line (BookScrollReader), so after a
 * scroll back up it named a word below the top of the screen. The spread then opened at the page of that word and
 * the lines above it, the first the reader saw, were on the spread before: the reader turned back to find them.
 * Taking the first whole line on screen, the spread opens on the page holding what the reader was reading.
 *
 * The words stand in reading order, so their tops only grow: a binary search finds the first that starts inside the
 * reader's box with one rect read per step, the same in every engine (no scroll offsets, no observer timing).
 * The reader's box runs under the top bar, which covers the lines scrolled beneath it: the first line counted is the
 * first below whatever covers the top of the text column (uncoveredTop).
 * Null when the Margin reader is not on screen or shows no whole line of its chapter (its heading, a card, the end).
 */
export function marginReaderFirstLine(root: ParentNode | null | undefined, chapterNumber: number): LayoutSwitchPlace | null {
  const host = root?.querySelector<HTMLElement>('[data-testid="continuous-reader"]')
  if (!host) return null
  const scope = host.querySelector<HTMLElement>(`[data-book-scroll-chapter="${chapterNumber}"]`) ?? (host.querySelector('[data-book-scroll-chapter]') ? null : host)
  if (!scope) return null
  const words = scope.querySelectorAll<HTMLElement>(WORD_SELECTOR)
  const box = host.getBoundingClientRect()
  if (!words.length || box.height <= 0) return null
  // Half a pixel of slack: engines round a line's box to their own fractions of a pixel.
  const top = uncoveredTop(host, scope, box) - 0.5
  const bottom = box.bottom + 0.5
  let low = 0
  let high = words.length
  while (low < high) {
    const middle = (low + high) >> 1
    const rect = words[middle].getBoundingClientRect()
    // A word with no box (a collapsed fragment) counts by its neighbours: step past it.
    if (rect.height > 0 && rect.top >= top) high = middle
    else low = middle + 1
  }
  for (let index = low; index < words.length && index < low + 64; index++) {
    const word = words[index]
    const rect = word.getBoundingClientRect()
    if (rect.height <= 0) continue
    if (rect.top > bottom || rect.bottom > bottom) return null
    const paragraphIndex = Number(word.dataset.paragraphIndex)
    const wordIndex = Number(word.dataset.wordIndex)
    return Number.isInteger(paragraphIndex) && Number.isInteger(wordIndex) && paragraphIndex >= 0 && wordIndex >= 0 ? { paragraphIndex, wordIndex } : null
  }
  return null
}

/**
 * Where the text column of the Margin reader stops being covered from above: below the top bar (and anything else
 * laid over the text there; panels and full-screen layers excepted), else the reader's own top. Asked of the page at the column's middle, so it holds for
 * whichever bar is drawn and whether it is shown or hidden at the moment.
 */
function uncoveredTop(host: HTMLElement, scope: HTMLElement, box: DOMRect): number {
  const doc = host.ownerDocument
  if (typeof doc?.elementsFromPoint !== 'function') return box.top
  const column = scope.getBoundingClientRect()
  const x = column.width > 0 ? column.left + column.width / 2 : box.left + box.width / 2
  let y = Math.max(box.top, 0)
  for (let step = 0; step < 6 && y < box.bottom; step++) {
    // The panel the layout was chosen in (Aa), and a layer over the whole screen behind it, close with the switch: they
    // cover nothing the reader goes on to read. A bar is what is left: short, over the top of the text.
    const cover = doc.elementsFromPoint(x, y + 1).find(node => !node.closest('[role="dialog"]') && (host.contains(node) || node.contains(host) || node.getBoundingClientRect().height < box.height / 2))
    if (!cover || host.contains(cover) || cover.contains(host)) return y
    const below = cover.getBoundingClientRect().bottom
    if (!(below > y)) return y
    y = below
  }
  return y
}

/**
 * Whether the Margin reader's text stands where it stood: its box moved by as much as it scrolled. The top bar coming
 * or going does exactly that (the reader grows or shrinks at the top and scrolls by the same amount), so the line
 * seen before it is still the line on the page where it was read.
 */
export function marginTextStayed(seen: { boxTop: number; scrollTop: number }, boxTop: number, scrollTop: number): boolean {
  return Math.abs((scrollTop - seen.scrollTop) - (boxTop - seen.boxTop)) < 1
}
