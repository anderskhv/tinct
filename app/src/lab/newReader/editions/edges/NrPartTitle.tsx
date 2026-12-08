/**
 * A part's title page (NEW-BEHAVIOUR.md N-60; STATES.md F342): on the spread, the left page facing the part's first
 * chapter: the part's number in spaced capitals ("BOOK I"), a tapered rule 38 % of the measure wide, the part's name in
 * italic, and "{n} chapters · about {time}" in small caps. Values: the reference's `.part` (F342).
 *
 * The part comes from the edition's own sections tree (production's contentsTree reads the same).
 */
import type { Section } from '../../../../types'
import { useReaderText } from '../../../../i18n/useReaderCopy'
import { partLength, partName, partUnit, romanUnit } from './heads'

export interface NrPart { title: string; chapters: number[] }

/** The innermost section holding the chapter, with the chapter numbers it holds directly or below it. */
export function partOf(sections: readonly Section[] | undefined, chapterNumber: number): NrPart | null {
  if (!sections?.length) return null
  const chaptersOf = (section: Section): number[] => [...(section.chapters ?? []), ...(section.sections ?? []).flatMap(chaptersOf)]
  const walk = (list: readonly Section[]): NrPart | null => {
    for (const section of list) {
      const all = chaptersOf(section)
      if (!all.includes(chapterNumber)) continue
      return (section.sections?.length ? walk(section.sections) : null) ?? { title: section.title, chapters: all }
    }
    return null
  }
  return walk(sections)
}

/** The first chapter of a part opens facing its part title. */
export function opensPart(part: NrPart | null, chapterNumber: number): boolean {
  return !!part && part.chapters.length > 0 && Math.min(...part.chapters) === chapterNumber
}

const SMALL_WORDS = new Set(['a', 'an', 'and', 'as', 'at', 'by', 'for', 'from', 'in', 'into', 'of', 'on', 'or', 'the', 'to', 'with'])

/** "The History Of A Family" → "The History of a Family" (the frame's setting of a part's name). */
function headlineCase(name: string): string {
  return name.split(/(\s+)/).map((word, index) => index > 0 && SMALL_WORDS.has(word.toLowerCase()) ? word.toLowerCase() : word).join('')
}

export function NrPartTitle({ part, words }: { part: NrPart; words: number | null }) {
  const t = useReaderText()
  const name = partName(part.title)
  return <div className="nr-part-title" data-testid="nr-part-title">
    <div className="nr-part-title-unit">{romanUnit(partUnit(part.title))}</div>
    <div className="nr-part-title-rule" aria-hidden="true" />
    {name && <div className="nr-part-title-name">{headlineCase(name.replace(/\.$/, ''))}.</div>}
    <div className="nr-part-title-count" data-testid="nr-part-title-count">{partLength(part.chapters.length, words, t)}</div>
  </div>
}
