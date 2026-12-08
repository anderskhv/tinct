/**
 * Which quiet line a notice is (DESIGN-RULES.md 12.1; STATE-PAGE.md § 6 `nr-notice[data-notice]`). Production hands the
 * chat one notice string (`dictation.notice || ask.notice`, LabApp.tsx); the new chat draws a dictation line under the
 * field (N-40) and an answer's failure where the answer would be. The strings are production's own
 * (useLabDictation.ts DICTATION_COPY, labCompanion.ts LabChatError), so they are matched here, never re-worded.
 */
import { DICTATION_COPY } from '../../../useLabDictation'

export type NrDictationNotice = { kind: 'no-speech' | 'dictation' }

const DICTATION_LINES = new Set<string>(Object.values(DICTATION_COPY))

export function nrDictationNotice(notice: string | null | undefined): NrDictationNotice | null {
  if (!notice || !DICTATION_LINES.has(notice)) return null
  return { kind: notice === DICTATION_COPY.noSpeech ? 'no-speech' : 'dictation' }
}

/** `ai-interrupted`, `ai-busy`, `allowance`, `offline` or `ai-error` (prep-s4.md § 2, the notice names). */
export function nrChatNoticeKind(notice: string | null | undefined): string {
  const text = notice ?? ''
  if (/interrupted/i.test(text)) return 'ai-interrupted'
  if (/busy/i.test(text)) return 'ai-busy'
  if (/credits|balance|top up/i.test(text)) return 'allowance'
  if (/connection|offline/i.test(text)) return 'offline'
  return 'ai-error'
}
