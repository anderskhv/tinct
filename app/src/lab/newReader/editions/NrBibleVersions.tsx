/**
 * The Bible's Main version (DESIGN-RULES.md 16.2; STATES.md F293, F294): the four translations by their registry names,
 * the one being read first and ticked; a translation that has no text for the open book (WEB Catholic's Tobit in the
 * other three) is greyed, not removed, with one quiet line "Doesn’t include this book". Choosing is production's Main
 * version choice (S2's picker passes it in).
 */
import type { Edition } from '../../../types'
import { bibleEditionHasChapter } from '../../../data/bibleEditionChapters'
import { useReaderText } from '../../../i18n/useReaderCopy'

export function NrBibleVersions({ editions, selected, chapterNumber, label, onChoose }: {
  editions: readonly Edition[]
  selected: string
  chapterNumber: number | null | undefined
  label: string
  onChoose: (key: string) => void
}) {
  const t = useReaderText()
  const ordered = [...editions].sort((a, b) => Number(b.key === selected) - Number(a.key === selected))
  return <div className="nr-s-group is-editions nr-bv" role="radiogroup" aria-label={label}>
    {ordered.map(edition => {
      const on = edition.key === selected
      const missing = chapterNumber != null && !bibleEditionHasChapter(edition.key, chapterNumber)
      return <button type="button" key={edition.key} role="radio" className={`nr-s-row is-edition nr-bv-row${missing ? ' is-missing' : ''}`}
        data-testid="nr-version-row" data-edition={edition.key} aria-checked={on} aria-disabled={missing || undefined}
        onClick={() => { if (!missing) onChoose(edition.key) }}>
        <span className="nr-bv-label" data-testid="nr-version-label">{edition.label}</span>
        {missing && <span className="nr-bv-missing" data-testid="nr-version-missing">{t('sheet.missingBook')}</span>}
        <span className="nr-s-tick" {...(on ? { 'data-testid': 'nr-option-tick' } : {})}>{on ? '✓' : ''}</span>
      </button>
    })}
    <p className="nr-edition-note">{t('nr.edition.bibleLanguages')}</p>
  </div>
}
