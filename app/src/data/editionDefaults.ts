import { editionHold, isOfferedDanishEdition } from './editionAvailability'
import { editionDifficulty } from '../lab/editionDifficulty'
import type { Edition } from '../types'

/**
 * Default editions, Anders 16 Dec 2026 (replaces the 25 Sep 2026 ruling of
 * Modern English). One policy for every entry point: the library, handoffs,
 * the reader and the legacy app.
 *
 * - Read: the book's original English (`original-en`; for a translated work
 *   the classic public-domain English translation, e.g. Butler's Odyssey,
 *   never a non-English text). The Bible reads the Berean Standard Bible.
 *   A machine-made "original" is never a default; a book with no human
 *   English original reads Tinct Modern English. The audiobook follows the
 *   main edition.
 * - Compare: Tinct Modern English where the book has one. Otherwise (the
 *   Bible, or a book read in Modern English) the original for more recent
 *   English works (1700 on); else the easiest-to-read human translation, by
 *   the reviewed difficulty ratings.
 *
 * These are defaults only. A reader's saved edition for a book always wins.
 */
type EditionLike = Pick<Edition, 'key' | 'style' | 'language'> & { aligned?: boolean }

const DIFFICULTY_RANK = { Easy: 0, Medium: 1, Hard: 2 } as const
const RECENT_ENGLISH_FROM = 1700

/**
 * Machine-made editions that carry style 'original' and are never a default.
 * Fear and Trembling original-en is an AI translation labelled "Original
 * (English)" (b76fa564); no public-domain human English translation exists
 * (package PROVENANCE.md). It is retired with the R2 structure change.
 */
const MACHINE_MADE_ORIGINALS: ReadonlySet<string> = new Set(['fear-and-trembling/original-en'])
/** Books whose default Compare is none; readers choose one explicitly. */
const NO_DEFAULT_COMPARE: ReadonlySet<string> = new Set(['fear-and-trembling'])

export function isMachineMadeOriginal(bookId: string, editionKey: string): boolean {
  return MACHINE_MADE_ORIGINALS.has(`${bookId}/${editionKey}`)
}

export function defaultPrimaryEditionKey(bookId: string, allEditions: readonly EditionLike[]): string | undefined {
  const editions = allEditions.filter(edition => !editionHold(bookId, edition.key) && !isMachineMadeOriginal(bookId, edition.key))
  const byKey = (key: string) => editions.find(edition => edition.key === key)?.key
  return (bookId === 'bible' ? byKey('bsb-en') : undefined)
    ?? byKey('original-en')
    ?? byKey('modern-en')
    ?? editions.find(edition => edition.style === 'modern' && edition.language === 'en')?.key
    ?? byKey('original-en')
    ?? editions.find(edition => edition.language === 'en')?.key
    ?? editions[0]?.key
}

export function defaultCompareEditionKey(
  bookId: string,
  editions: readonly EditionLike[],
  primaryKey: string | undefined,
  year?: number | null,
): string | undefined {
  if (NO_DEFAULT_COMPARE.has(bookId)) return undefined
  const comparable = editions.filter(edition => !editionHold(bookId, edition.key) && edition.key !== primaryKey && edition.aligned !== false && !isMachineMadeOriginal(bookId, edition.key))
  // Read in the original: compare with Tinct Modern English where there is one (16 Dec 2026).
  const modern = comparable.find(edition => edition.key === 'modern-en')
  if (modern && primaryKey === 'original-en') return modern.key
  const human = comparable.filter(edition => edition.style !== 'modern' && edition.language === 'en')
  // An English work has no non-English original in the catalogue.
  const englishWork = !editions.some(edition => edition.style === 'original' && edition.language !== 'en')
  const original = human.find(edition => edition.key === 'original-en')
  if (englishWork && original && typeof year === 'number' && year >= RECENT_ENGLISH_FROM) return original.key
  const rank = (edition: EditionLike) => {
    const rated = editionDifficulty(bookId, edition as Edition)
    return rated ? DIFFICULTY_RANK[rated] : DIFFICULTY_RANK.Medium
  }
  // Stable: equal ratings keep registry order.
  const easiest = human.map((edition, index) => ({ edition, index }))
    .sort((a, b) => rank(a.edition) - rank(b.edition) || a.index - b.index)[0]?.edition
  return easiest?.key ?? comparable[0]?.key
}

/**
 * The edition for a saved place or continuation that carries no edition key.
 * Those predate edition keys, when the original was the default, so they keep
 * reading it rather than switching to the new-reader default; a machine-made
 * "original" is never chosen.
 */
export function savedPlaceFallbackEditionKey(bookId: string, editions: readonly EditionLike[]): string | undefined {
  return editions.find(edition => edition.style === 'original' && edition.language === 'en' && !isMachineMadeOriginal(bookId, edition.key))?.key
    ?? defaultPrimaryEditionKey(bookId, editions)
    ?? editions[0]?.key
}

/**
 * "New books open in: Human translations" (profiles, social ship 2, Anders
 * 2026-10-07): a book written in English opens as written (its English
 * original); a translated work opens in the easiest-to-read human English
 * translation, by the reviewed difficulty ratings. The Bible keeps the BSB,
 * and a book with no human English edition keeps the approved default.
 * A reader's saved edition for a book always wins over this.
 */
export function humanPrimaryEditionKey(bookId: string, allEditions: readonly EditionLike[]): string | undefined {
  const editions = allEditions.filter(edition => !editionHold(bookId, edition.key) && !isMachineMadeOriginal(bookId, edition.key))
  if (bookId === 'bible') return defaultPrimaryEditionKey(bookId, allEditions)
  const human = editions.filter(edition => edition.style !== 'modern' && edition.language === 'en')
  const englishWork = !editions.some(edition => edition.style === 'original' && edition.language !== 'en')
  const original = human.find(edition => edition.key === 'original-en') ?? human.find(edition => edition.style === 'original')
  if (englishWork && original) return original.key
  const rank = (edition: EditionLike) => {
    const rated = editionDifficulty(bookId, edition as Edition)
    return rated ? DIFFICULTY_RANK[rated] : DIFFICULTY_RANK.Medium
  }
  const easiest = human.map((edition, index) => ({ edition, index }))
    .sort((a, b) => rank(a.edition) - rank(b.edition) || a.index - b.index)[0]?.edition
  return easiest?.key ?? defaultPrimaryEditionKey(bookId, allEditions)
}

/** The edition a book opens in the first time, under the reader's "New books open in" choice. */
export function newBookPrimaryEditionKey(bookId: string, editions: readonly EditionLike[], openIn: 'modern' | 'human' | null, languages: readonly string[] = ['en']): string | undefined {
  if (languages.includes('da')) {
    const danish = editions.find(edition => edition.language === 'da' && isOfferedDanishEdition(bookId, edition.key) && !editionHold(bookId, edition.key))
    if (danish) return danish.key
  }
  if (openIn === 'human') return humanPrimaryEditionKey(bookId, editions)
  if (openIn === 'modern') return modernPrimaryEditionKey(bookId, editions)
  return defaultPrimaryEditionKey(bookId, editions)
}

/** "New books open in: Modern English": Tinct Modern English where the book has it (the Bible keeps the BSB). */
export function modernPrimaryEditionKey(bookId: string, allEditions: readonly EditionLike[]): string | undefined {
  const editions = allEditions.filter(edition => !editionHold(bookId, edition.key) && !isMachineMadeOriginal(bookId, edition.key))
  if (bookId === 'bible') return defaultPrimaryEditionKey(bookId, allEditions)
  return editions.find(edition => edition.key === 'modern-en')?.key
    ?? editions.find(edition => edition.style === 'modern' && edition.language === 'en')?.key
    ?? defaultPrimaryEditionKey(bookId, allEditions)
}
