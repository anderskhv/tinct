/**
 * Choosing what Compare sets beside the edition read (DESIGN-RULES.md 15.6, 16.1; the owner's ruling of 9 Dec 2026,
 * owner round 1 item 11, mock D2), in S2's settings panel where "Compare version" stood. "Left page" names the edition
 * read ("Modern English  your edition"); "Right page" lists every partner (comparePartners.ts), the chosen one in ink,
 * the others grey, no radio dot; one italic line when an edition is left out because its paragraphs do not line up;
 * then "Cancel" and "Compare". "Compare" stores the pair and opens Compare at the reader's paragraph.
 */
import { useState } from 'react'
import { useReaderText } from '../../../i18n/useReaderCopy'

export interface NrComparePickerProps {
  /** The edition read, as the picker names it ("Modern English"). */
  left: string
  partners: ReadonlyArray<{ key: string; name: string }>
  /** The partner chosen when the panel opens: the stored Compare edition when it is a partner, else the first. */
  initial?: string | null
  /** True when an edition of the book is left out because its paragraphs do not line up. */
  someLeftOut?: boolean
  onCancel: () => void
  onCompare: (key: string) => void
}

export function NrComparePicker({ left, partners, initial, someLeftOut = false, onCancel, onCompare }: NrComparePickerProps) {
  const t = useReaderText()
  const [chosen, setChosen] = useState(() => partners.find(partner => partner.key === initial)?.key ?? partners[0]?.key ?? '')
  return <div className="nr-cmp" data-testid="nr-compare-picker">
    <p className="nr-cmp-label">{t('nr.compare.leftPage')}</p>
    <p className="nr-cmp-left" data-testid="nr-compare-left"><span className="nr-cmp-name">{left}</span> <span className="nr-cmp-yours">{t('nr.compare.yourEdition')}</span></p>
    <p className="nr-cmp-label">{t('nr.compare.rightPage')}</p>
    <div className="nr-cmp-options" role="radiogroup" aria-label={t('nr.compare.rightPage')}>
      {partners.map(partner => <button type="button" key={partner.key} role="radio" aria-checked={partner.key === chosen}
        className={`nr-cmp-option${partner.key === chosen ? ' is-on' : ''}`} data-testid="nr-compare-option" data-option={partner.key}
        onClick={() => setChosen(partner.key)}>{partner.name}</button>)}
    </div>
    {someLeftOut && <p className="nr-cmp-note" data-testid="nr-compare-note">{t('nr.compare.leftOut')}</p>}
    <div className="nr-cmp-actions">
      <button type="button" className="nr-cmp-cancel" data-testid="nr-compare-cancel" onClick={onCancel}>{t('nr.compare.cancel')}</button>
      <button type="button" className="nr-cmp-go" data-testid="nr-compare-go" disabled={!chosen} onClick={() => { if (chosen) onCompare(chosen) }}>{t('nr.compare.go')}</button>
    </div>
  </div>
}
