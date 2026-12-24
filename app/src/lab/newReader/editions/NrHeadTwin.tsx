/**
 * Compare's second chapter head (DESIGN-RULES.md 16.1; F324): the modern page opens under the same head as the
 * original page, so paragraph 1 starts at the same height on both. Production draws one head over the original
 * column; this is its likeness over the modern column, for the eye only (aria-hidden, no controls): the original's
 * head keeps the links and the names. As every head, it carries no book title, and its short rule stands under the
 * chapter line and name (rules 5.3a, 8.1; owner ruling 9 Dec 2026, owner round 1, item 3, option A).
 */
import { isArgument } from './NrChapterArgument'
import { useReaderText } from '../../../i18n/useReaderCopy'

export function NrHeadTwin({ unit, name, primer, drawing }: {
  unit: string
  name: string | null
  primer: boolean
  drawing: string | null
}) {
  const t = useReaderText()
  return <div className="nr-head-twin" aria-hidden="true">
    <div className="nr-head-chapter is-twin"><span>{unit}</span></div>
    {name && (isArgument(name)
      ? <div className="nr-chapter-argument"><span className="nr-chapter-argument-text">{name.replace(/\.$/, '')}</span></div>
      : <div className="nr-head-name"><span>{name}</span></div>)}
    {primer && <div className="nr-primer-line"><span className="nr-ast">⁂</span>{' '}<span className="nr-head-link">{t('card.primer')}</span><span className="nr-sep"> · </span><span className="nr-head-link">{t('card.summary')}</span></div>}
    {drawing && <span className="nr-initial is-twin" dangerouslySetInnerHTML={{ __html: drawing }} />}
  </div>
}
