import { useReaderText } from '../../../i18n/useReaderCopy'

/**
 * The reader's marks in a chapter, after its title, in words: "3 highlights · 1 note" (owner ruling 11 Dec 2026, in
 * place of the glyphs with bare counts, which did not say what they counted; before 10 Dec an ochre dash). A zero
 * count is not shown; AI cards are not counted. Shared by contents and the Bible's contents.
 */
export function NrMarkCounts({ marks }: { marks: { highlights: number; notes: number } }) {
  const t = useReaderText()
  if (!marks.highlights && !marks.notes) return null
  return <span className="nr-c-mk" data-testid="nr-contents-row-marks">
    {marks.highlights > 0 && <span className="nr-c-mkn" data-testid="nr-contents-row-highlights">
      {marks.highlights === 1 ? t('nr.contents.highlightOne') : t('nr.contents.highlightCount', { n: marks.highlights })}</span>}
    {marks.highlights > 0 && marks.notes > 0 && <span className="nr-c-mk-sep" aria-hidden="true"> · </span>}
    {marks.notes > 0 && <span className="nr-c-mkn" data-testid="nr-contents-row-notes">
      {marks.notes === 1 ? t('nr.contents.noteOne') : t('nr.contents.noteCount', { n: marks.notes })}</span>}
  </span>
}
