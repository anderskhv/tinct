import { LAB_COPY } from './labCopy'
import { labCurrentPath, labSignInHref } from './labAccountPrompt'
import type { AiRefusal } from './labCompanion'
import { useReaderText } from '../i18n/useReaderCopy'

/**
 * The line a refused recap, chapter note or Catch me up entry shows at zero
 * (LAB_COPY.balanceEmpty). With `onTopUp` (the reader opens the account
 * cards, where You offers the top-ups) the line is that link.
 */
export function LabBalanceEmptyLine({ onTopUp, testId }: { onTopUp?: () => void; testId: string }) {
  return onTopUp
    ? <button type="button" className="lab-catch-up-balance is-link" data-testid={testId} onClick={onTopUp}>{LAB_COPY.balanceEmpty}</button>
    : <p className="lab-catch-up-balance" data-testid={testId}>{LAB_COPY.balanceEmpty}</p>
}

/**
 * A guest's spent free AI for today (503 ai_resting, cause guest_ceiling), in the reader's language, with the
 * sign-in link (production's save-place link style), as the chat's notice shows it.
 */
export function LabGuestAiUsedUpLine({ testId, className = 'lab-catch-up-balance' }: { testId: string; className?: string }) {
  const t = useReaderText()
  return <p className={className} data-testid={testId}>{t('card.guestAiUsedUp')} <a className="lab-save-place-link" data-testid="lab-guest-ai-sign-in"
    href={labSignInHref('signin', labCurrentPath())} onClick={event => { event.currentTarget.href = labSignInHref('signin', labCurrentPath()) }}>{t('card.guestAiSignIn')}</a></p>
}

/**
 * The one line an AI surface shows for a refusal (labCompanion.ts AiRefusal): a guest's spent day asks them to sign
 * in, a signed-in reader at zero gets the allowance line (a top-up link with `onTopUp`), anything else is resting.
 */
export function LabAiRefusalLine({ refusal, testId, onTopUp, className = 'lab-catch-up-balance' }: { refusal: AiRefusal; testId: string; onTopUp?: () => void; className?: string }) {
  if (refusal === 'guest') return <LabGuestAiUsedUpLine testId={testId} className={className} />
  if (refusal === 'allowance') return <LabBalanceEmptyLine onTopUp={onTopUp} testId={testId} />
  return <p className={className} data-testid={testId}>{LAB_COPY.aiResting}</p>
}
