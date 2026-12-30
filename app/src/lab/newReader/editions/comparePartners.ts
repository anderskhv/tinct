/**
 * Which editions can stand on Compare's right-hand page, and how the edition picker and Compare name editions
 * (DESIGN-RULES.md 15.6, 15.6a, 16.1; the owner's rulings of 9 Dec 2026, owner round 1 items 10 and 11).
 *
 * One filter for the Aa › Layout offer and for the Compare picker, so Compare is offered only when the picker has a
 * partner to choose. A partner is any other edition of the book whose paragraphs line up with the edition read (the
 * registry's `aligned`), and for the Bible one that has this chapter with the same verse numbers. The caller supplies the editions visible in the reading profile. Pure; the switch off never calls it.
 */
import type { ReaderText } from '../../../i18n/readerCopy'
import { nrEditionLabel, nrModernEditionName } from '../core/text'
import { isAiEdition } from '../../../data/aiEditions'
import { BIBLE_SHORT_NAMES } from './bible'

export interface NrCompareEdition { key: string; label: string; style?: string; language?: string; aligned?: boolean }

export interface NrBibleChapterCheck {
  /** The translation has this chapter. */
  has: (editionKey: string) => boolean
  /** Its verse numbers correspond with the edition read. */
  corresponds: (editionKey: string) => boolean
}

export function nrComparePartners<E extends NrCompareEdition>(editions: readonly E[], mainKey: string, bible: NrBibleChapterCheck | null): { partners: E[]; unaligned: E[] } {
  const main = editions.find(edition => edition.key === mainKey)
  const others = editions.filter(edition => edition.key !== mainKey)
  if (main?.aligned === false) return { partners: [], unaligned: others }
  const partners: E[] = [], unaligned: E[] = []
  for (const edition of others) {
    const fits = edition.aligned !== false && (!bible || (bible.has(edition.key) && bible.corresponds(edition.key)))
    ;(fits ? partners : unaligned).push(edition)
  }
  return { partners, unaligned }
}

/**
 * Aa › Layout offers Compare whenever the book has two editions whose paragraphs line up, whichever edition is read
 * (the owner's ruling of 10 Dec 2026, item 4). Outside the Bible; the Bible's offer stays per chapter and per edition.
 */
export function nrBookHasComparePair<E extends NrCompareEdition>(editions: readonly E[]): boolean {
  return editions.some(edition => nrComparePartners(editions, edition.key, null).partners.length > 0)
}

/**
 * An edition's name in the edition picker and the Compare picker: sentence case, style · year ("Original · 1851",
 * "Butler · 1900"); Tinct's Modern English is "Modern English"; a Bible translation its short name.
 */
export function nrEditionTitle(edition: NrCompareEdition | null | undefined, t: ReaderText, bible = false): string {
  if (!edition) return ''
  if (bible && BIBLE_SHORT_NAMES[edition.key]) return BIBLE_SHORT_NAMES[edition.key]
  if (edition.key === 'modern-en') return t('nr.edition.modernTitle')
  // Here Modern English is named without its AI mark, and so is Moderne dansk.
  if (isAiEdition(edition)) return nrModernEditionName(edition)
  if (edition.language === 'da' || edition.key.endsWith('-da') || edition.label === 'Original (English)') return nrEditionLabel(edition, t)
  const label = edition.label.trim()
  const style = (label.split(/[\s(,]+/)[0] || edition.style || '').toLowerCase()
  const years = label.match(/\b(\d{3,4})\b/g)
  const year = years ? years[years.length - 1] : null
  const name = style ? style.charAt(0).toUpperCase() + style.slice(1) : ''
  return year ? `${name} · ${year}` : name
}
