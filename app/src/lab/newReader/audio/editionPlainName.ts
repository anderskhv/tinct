/**
 * An edition's plain name for a settings row (owner ruling 9 Dec 2026, owner round 1): "Audiobook · Original" and
 * "Edition · Modern English", never "Follow main version" or "main version". Tinct's Modern English is "Modern English";
 * a book's original is "Original"; any other edition is its registry label without the year ("Jowett (1871)" → "Jowett",
 * "Moderne Dansk" stays).
 */
import type { ReaderText } from '../../../i18n/readerCopy'
import type { NrEditionLike } from '../core/text'

export function nrEditionPlainName(edition: NrEditionLike | null | undefined, t: ReaderText): string {
  if (!edition) return ''
  if (edition.key === 'modern-en') return t('nr.audio.modernEnglish')
  if (edition.style === 'original' || /^original\b/i.test(edition.label.trim())) return t('edition.original')
  return edition.label.replace(/\s*\((?:[^()]*\d{3,4}[^()]*)\)\s*$/, '').trim() || edition.label
}
