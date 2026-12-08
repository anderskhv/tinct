/**
 * Catch me up as a card (INTERACTION.md R-104; NEW-BEHAVIOUR.md N-33; F181, F182, F186, F187, F191, F192): the shared
 * card shell of part a around part c's timeline (`../states/NrCatchUp`). On the spread a panel from the t ("⁂ catch me
 * up" with – and ×, joined to the bar), in the margin reader a card in the notes column at the reader's place, on the
 * phone a bottom card. Its foot is the ask field, fed by what the timeline shows (production's Chat from the sheet).
 */
import { useRef, type ReactNode } from 'react'
import { useReaderText } from '../../../../i18n/useReaderCopy'
import type { NrCardPlacement } from '../seam'
import { NrCatchUp, type NrCatchUpProps } from '../states/NrCatchUp'
import { NrAiCard, type NrCardAnchor } from './NrAiCard'

/** Widths: the spread's panel 450 (measurements.md § 2, F187); the notes column's card is the column's. */
const PANEL_WIDTH = 450

export function NrCatchUpCard({ placement, anchor, onClose, field, ...body }: Omit<NrCatchUpProps, 'placement' | 'onShown'> & {
  placement: NrCardPlacement
  anchor?: NrCardAnchor
  onClose: () => void
  /** The ask field, given a reader of what the timeline shows. */
  field: (shown: () => string) => ReactNode
}) {
  const t = useReaderText()
  const shown = useRef('')
  const where = placement === 'sheet' ? 'phone' : placement === 'column' ? 'margin' : 'panel'
  return <NrAiCard kind="catch-up" placement={placement === 'page' ? 'panel' : placement} label={t('card.catchUp')} mark
    anchor={anchor} width={PANEL_WIDTH} onClose={onClose} minimise={placement === 'page' || placement === 'panel'}
    field={field(() => shown.current)}>
    <div className="nr-card-answer is-catch-up" data-testid="nr-card-answer">
      <NrCatchUp {...body} placement={where} onShown={text => { shown.current = text }} />
    </div>
  </NrAiCard>
}
