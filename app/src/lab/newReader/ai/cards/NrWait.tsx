/**
 * An AI answer pending (MOTION.md M-28; F094, F108, F110, F193, F196): three dots where the answer's first line will
 * be, breathing as production's (marginPhone.css), and under them at most one status line ("I’ll look that up.",
 * "Still looking, back in a moment."), each new line in the place of the last. Shared by the cards, the chat and
 * catch me up (parts a, b and c of S4).
 */
import { useReaderText } from '../../../../i18n/useReaderCopy'

export function NrWait({ line }: { line?: string | null }) {
  const t = useReaderText()
  return <div className="nr-wait" role="status" aria-label={t('card.loading')}>
    <span className="nr-wait-dots" data-testid="nr-wait-dots" aria-hidden="true"><i>·</i><i>·</i><i>·</i></span>
    {line ? <p className="nr-wait-line" data-testid="nr-wait-line">{line}</p> : null}
  </div>
}
