/**
 * Catch me up as a card (INTERACTION.md R-104; NEW-BEHAVIOUR.md N-33; F181, F182, F186, F187, F191, F192): the shared
 * card shell of part a around part c's timeline (`../states/NrCatchUp`). On the spread a panel from the t ("⁂ catch me
 * up" with – and ×, joined to the bar), in the margin reader a card in the notes column at the reader's place, on the
 * phone a bottom card. Its foot is the ask field, fed by what the timeline shows (production's Chat from the sheet).
 */
import { useRef, useState, type ReactNode } from 'react'
import { useReaderText } from '../../../../i18n/useReaderCopy'
import type { NrCardPlacement } from '../seam'
import { NrCatchUp, type NrCatchUpProps } from '../states/NrCatchUp'
import { NrAiCard, type NrCardAnchor } from './NrAiCard'

/** Widths: the spread's panel 450 with chapters before the place (F187), 420 with only "you are here" (F186); the
 * notes column's card is the column's. */
const PANEL_WIDTH = 450
const PANEL_WIDTH_HERE = 420

export function NrCatchUpCard({ placement, anchor, onClose, field, thread, ...body }: Omit<NrCatchUpProps, 'placement' | 'onShown'> & {
  placement: NrCardPlacement
  anchor?: NrCardAnchor
  onClose: () => void
  /** The ask field, given a reader of what the timeline shows. */
  field: (shown: () => string) => ReactNode
  /** The follow-ups asked from the card and their answers, above the field (as the Primer's and Summary's). */
  thread?: ReactNode
}) {
  const t = useReaderText()
  const shown = useRef('')
  const where = placement === 'sheet' ? 'phone' : placement === 'column' ? 'margin' : 'panel'
  const [entries, setEntries] = useState<number | null>(null)
  // On the spread the card stands once what it first asks for has come (NrAiCard `hold`). The spread's
  // panel is drawn anew then, so the timeline is handed what it already holds.
  const [filling, setFilling] = useState(true)
  const kept = useRef<NrCatchUpProps['seed']>(undefined)
  return <NrAiCard kind="catch-up" placement={placement === 'page' ? 'panel' : placement} label={t('card.catchUp')} mark
    anchor={anchor} width={entries === 0 ? PANEL_WIDTH_HERE : PANEL_WIDTH} onClose={onClose} minimise={placement === 'page' || placement === 'panel'}
    field={field(() => shown.current)} hold={filling && !body.own} loading={filling && !!body.own} answerSheet={placement === 'sheet'}>
    <div className="nr-card-answer is-catch-up" data-testid="nr-card-answer">
      <NrCatchUp {...body} placement={where} onShown={text => { shown.current = text }} onEntries={setEntries}
        seed={kept.current} onStates={states => { kept.current = states }} onFilling={setFilling} />
    </div>
    {thread}
  </NrAiCard>
}
