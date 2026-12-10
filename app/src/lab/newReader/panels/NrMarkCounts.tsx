import { useReaderText } from '../../../i18n/useReaderCopy'

/**
 * The reader's marks in a chapter, after its title (owner ruling 10 Dec 2026, replacing the ochre dash): a
 * marker stroke for highlights and the selection bar's pencil for notes, each with its count; a zero count is not shown. AI cards are not
 * counted. Shared by contents and the Bible's contents.
 */
export function NrMarkCounts({ marks }: { marks: { highlights: number; notes: number } }) {
  const t = useReaderText()
  if (!marks.highlights && !marks.notes) return null
  return <span className="nr-c-mk" data-testid="nr-contents-row-marks">
    {marks.highlights > 0 && <span className="nr-c-mkn" data-testid="nr-contents-row-highlights" aria-label={t('nr.contents.highlightCount', { n: marks.highlights })}>
      <svg className="is-highlight" viewBox="0 0 18 18" aria-hidden="true" focusable="false"><rect x="2" y="6.5" width="14" height="5" rx="1.6" /></svg>
      <span aria-hidden="true">{marks.highlights}</span></span>}
    {marks.notes > 0 && <span className="nr-c-mkn" data-testid="nr-contents-row-notes" aria-label={t('nr.contents.noteCount', { n: marks.notes })}>
      <svg viewBox="0 0 18 18" aria-hidden="true" focusable="false"><path d="M11.6 3.4l2.9 2.9-7.6 7.6-3.6.8.8-3.6z" /><path d="M10.1 4.9l2.9 2.9" /></svg>
      <span aria-hidden="true">{marks.notes}</span></span>}
  </span>
}
