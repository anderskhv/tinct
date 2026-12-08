/**
 * Compare's second chapter head (DESIGN-RULES.md 16.1; F324): the modern page opens under the same head as the
 * original page, so paragraph 1 starts at the same height on both. Production draws one head over the original
 * column; this is its likeness over the modern column, for the eye only (aria-hidden, no controls): the original's
 * head keeps the links and the names.
 */
import { useReaderText } from '../../../i18n/useReaderCopy'

export function NrHeadTwin({ book, unit, name, primer, drawing }: {
  book: string | null
  unit: string
  name: string | null
  primer: boolean
  drawing: string | null
}) {
  const t = useReaderText()
  return <div className="nr-head-twin" aria-hidden="true">
    {book && <><div className="nr-head-book">{book}</div><div className="nr-head-rule" /></>}
    <div className="nr-head-chapter is-twin">{unit}</div>
    {name && <div className="nr-head-name">{name}</div>}
    {primer && <div className="nr-primer-line"><span className="nr-ast">⁂</span>{' '}<span className="nr-head-link">{t('card.primer')}</span><span className="nr-sep"> · </span><span className="nr-head-link">{t('card.summary')}</span></div>}
    {drawing && <span className="nr-initial is-twin" dangerouslySetInnerHTML={{ __html: drawing }} />}
  </div>
}
