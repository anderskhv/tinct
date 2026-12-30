/**
 * The phone opening's shelf record and leather picture, split from phoneOpening.ts (release 3, 16 Dec 2026) so a lazy
 * module can read them without importing the cloth table: importing it there split the cloth into a request of its own
 * before the first page (S1 V9). The reader's way back that read them (phoneReturn.ts) was removed on 30 Dec 2026:
 * leaving a book goes straight to the library.
 */
/** The leather's grain tile (a copy of realism/leather-grain.webp at a stable address, for this classic script). */
export const PHONE_LEATHER_SRC = '/lab/delight/leather-grain.webp'

/** What the library keeps of the shelf at a phone's tap (library_2/app.js): its picture without the tapped cover, the cover. */
export interface PhoneShelf { v: 1; bookId: string; rect: { x: number; y: number; w: number; h: number }; cover: string; picture: string | null; tone?: string | null; card: string | null; vw: number; vh: number; at: number }
export const PHONE_SHELF_KEY = 'tinct:phone-shelf'
/** How much taller or shorter the reader's window may be than the library's for the opening to use its picture: Safari's
 *  toolbar, shown on the new page and collapsed on the scrolled shelf (sg4, 17 Dec 2026). */
export const PHONE_SHELF_SLACK = 160
export function readPhoneShelf(bookId: string, W: number, H: number, slack = 1): PhoneShelf | null {
  try {
    const shelf = JSON.parse(sessionStorage.getItem(PHONE_SHELF_KEY) || 'null') as PhoneShelf | null
    return shelf && shelf.v === 1 && shelf.bookId === bookId && Math.abs(shelf.vw - W) < 1 && Math.abs(shelf.vh - H) < slack && shelf.rect ? shelf : null
  } catch { return null }
}

/** The shelf picture's mean colour (shelf-picture.js), shown in its place until the picture is decoded; null when the
 *  library gave none or it is not a plain colour. */
export function phoneShelfTone(shelf: PhoneShelf | null): string | null {
  const tone = shelf?.tone
  return typeof tone === 'string' && /^rgb\(\d{1,3},\d{1,3},\d{1,3}\)$/.test(tone) ? tone : null
}
