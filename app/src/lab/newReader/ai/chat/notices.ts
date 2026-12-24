/**
 * Which quiet line a notice is (DESIGN-RULES.md 12.1; STATE-PAGE.md § 6 `nr-notice[data-notice]`). Production hands the
 * chat one notice string (`dictation.notice || ask.notice`, LabApp.tsx); the new chat draws a dictation line under the
 * field (N-40) and an answer's failure where the answer would be. The strings are production's own
 * (useLabDictation.ts DICTATION_COPY, labCompanion.ts LabChatError, labCopy.ts LAB_COPY), matched here, never re-worded.
 */
import { DICTATION_COPY } from '../../../useLabDictation'
import { LabChatError } from '../../../labCompanion'
import { READER_COPY_AI } from '../../../../i18n/readerCopyAi'
import { LAB_COPY } from '../../../labCopy'

export type NrDictationNotice = { kind: 'no-speech' | 'dictation' }

const DICTATION_LINES = new Set<string>(Object.values(DICTATION_COPY))

export function nrDictationNotice(notice: string | null | undefined): NrDictationNotice | null {
  if (!notice || !DICTATION_LINES.has(notice)) return null
  return { kind: notice === DICTATION_COPY.noSpeech ? 'no-speech' : 'dictation' }
}

/** A reader on Free: the plan's line stands where the allowance's would (LabApp.tsx askNoticeText). */
const PLAN_LINES = new Set<string>(Object.values(READER_COPY_AI['ai.planLimitAsk']))

/** Production's reader-facing failure of an answer that broke off (LabChatError's default). */
export const NR_CHAT_INTERRUPTED = new LabChatError().message

/** Every line production words for the reader: the answer's failures and the companion's own notices. */
const WORDED = new Set<string>([
  ...['interrupted', 'allowance_used', 'rate_limit_error', 'overloaded_error', 'authentication_error', 'ai_resting'].map(type => new LabChatError(type).message),
  ...(Object.values(LAB_COPY) as unknown[]).filter((value): value is string => typeof value === "string"),
])

/**
 * The line the chat shows for an answer's failure. A failure production words for the reader stands as it is; a raw
 * server reply (`{ error: "Service unavailable" }` passed through by useLabAsk) is the answer breaking off, and reads as
 * production's "The answer was interrupted. Please try again." (rule 12.1, F256).
 */
export function nrChatFailureLine(notice: string): string {
  return WORDED.has(notice) || PLAN_LINES.has(notice) || /[.!?…]$/.test(notice.trim()) ? notice : NR_CHAT_INTERRUPTED
}

/** `ai-interrupted`, `ai-busy`, `allowance`, `offline` or `ai-error` (prep-s4.md § 2, the notice names). */
export function nrChatNoticeKind(notice: string | null | undefined): string {
  const text = notice ?? ''
  if (/interrupted/i.test(text)) return 'ai-interrupted'
  if (/busy/i.test(text)) return 'ai-busy'
  if (/credits|balance|top up/i.test(text) || PLAN_LINES.has(text)) return 'allowance'
  if (/connection|offline/i.test(text)) return 'offline'
  return 'ai-error'
}
