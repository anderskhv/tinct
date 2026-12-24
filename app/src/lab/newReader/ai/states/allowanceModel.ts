/**
 * The AI allowance where the reader is asking (slice S4, part c; DESIGN-RULES.md 12.4; NEW-BEHAVIOUR.md N-35;
 * INTERACTION.md R-187): pure helpers, no React. Presentation only: the allowance is read and bought through
 * production's own calls (labAiAllowance.ts fetchAiAllowance, startTopUpCheckout) and enforced by the Worker as today.
 * Nothing here changes billing or what Stripe sees.
 */
import type { AiAllowance, TopUpPack } from '../../../labAiAllowance'
import type { ReaderText } from '../../../../i18n/readerCopy'
import type { LanguageCode } from '../../../../i18n/languages'

/** The row shows only when it matters: running low or used up (rule 12.4; "absent above the low level", N-35). */
export function nrAllowanceShown(allowance: AiAllowance | null | undefined): allowance is AiAllowance {
  return !!allowance && allowance.hasAllowance !== false && (allowance.state === 'low' || allowance.state === 'used_up')
}

/**
 * The reset day as the frames print it, "1 January" (F281–F286); in Danish "1. januar". Production's account cards
 * print "Jan 1" (labAiAllowance.ts aiAllowanceDate); the reading surfaces use the design's form. UTC, as the Worker
 * counts the period, so the day never shifts with the reader's time zone.
 */
export function nrAllowanceDate(iso: string | null | undefined, lang: LanguageCode = 'en'): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (!Number.isFinite(date.getTime())) return null
  return date.toLocaleDateString(lang === 'da' ? 'da-DK' : 'en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })
}

/**
 * The words at the right of the row: "Running low. Resets 1 January" (F281, F284), "Resets 1 January" when used up
 * (F282, F283, F285, F286). Production's parts (aiUsageNote): low, then a bought top-up, then the reset day; the
 * design prints the reset without production's closing full stop.
 */
export function nrAllowanceNote(t: ReaderText, allowance: AiAllowance, lang: LanguageCode = 'en'): string {
  const date = nrAllowanceDate(allowance.resetsAt, lang)
  const parts: string[] = []
  if (allowance.state === 'low') parts.push(t('ai.useLow'))
  if (allowance.hasTopUp && allowance.state !== 'used_up') parts.push(t('ai.useIncludesTopUp'))
  if (date) parts.push(t('ai.useResets', { date }))
  return parts.join(' ')
}

/**
 * A month of Premium AI use that is spent: the ask field steps aside for the top-ups. A reader on Free has no month to
 * spend: their field stays, and asking says what Premium is (lab/planNotes.ts; an empty chat without it, 24 Dec 2026).
 */
export function nrAllowanceUsedUp(allowance: AiAllowance | null | undefined): boolean {
  return allowance?.state === 'used_up' && allowance.hasAllowance !== false
}

/** The quiet line at zero (production's usedUpUntil / usedUp). */
export function nrAllowancePausedLine(t: ReaderText, allowance: AiAllowance, lang: LanguageCode = 'en'): string {
  const date = nrAllowanceDate(allowance.resetsAt, lang)
  return date ? t('ai.usePausedUntil', { date }) : t('ai.usePaused')
}

/** The pills at zero, $5 first: the packs the Worker has on sale (production's offersTopUps reads the same list). */
export function nrTopUpPacks(allowance: AiAllowance): TopUpPack[] {
  return allowance.state === 'used_up' ? allowance.topUps : []
}

export const NR_TOP_UP_PRICE: Record<TopUpPack, string> = { chat_pack_200: '$5', top_up_10: '$10' }

/** The bar's filled share, 0–100 (the used fraction; the Worker sends no amounts, DATA.md § 8). */
export function nrAllowanceFill(allowance: AiAllowance): number {
  return Math.round(Math.min(1, Math.max(0, allowance.usedFraction)) * 1000) / 10
}
