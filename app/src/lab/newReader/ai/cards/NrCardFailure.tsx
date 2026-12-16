/**
 * A card's failed answer (part c's quiet line, R-182–R-184). A used-up allowance is said once, by the allowance block
 * above the field ("AI features are paused until 1 January. …" with the top-ups, F282, F283), so the card puts no
 * second line where the answer would be.
 */
import { NrAiFailureLine } from '../states/NrQuietLine'
import type { NrAiNotice } from '../states/nrAiNotice'

export function NrCardFailure({ notice, onRetry }: { notice: NrAiNotice; onRetry?: () => void }) {
  if (notice.kind === 'allowance') return null
  return <NrAiFailureLine notice={notice} onRetry={onRetry} />
}
