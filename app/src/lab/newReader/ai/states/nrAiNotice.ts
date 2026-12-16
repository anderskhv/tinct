/**
 * What an AI surface of the new reader says when an answer does not come (slice S4, part c): pure, no React.
 *
 * Every failure is one quiet line where the answer would have been (DESIGN-RULES.md 12.1, 12.2; INTERACTION.md
 * R-182–R-184, R-188). The wording is production's, chosen as production chooses it: a card shows the companion's own
 * message for a typed failure (labCompanion.ts LabChatError) and "could not be loaded" for anything else
 * (marginPhone/LabPhoneCards.tsx PhoneStreamAnswer); chat always shows the companion's message (LabAskPane.tsx). The
 * frames agree: an explain card that got a 500 says "could not be loaded" (F252), a chat that got the same 500 says
 * "was interrupted" (F256).
 *
 * The kinds are the `data-notice` names the assertion files use (progress/prep-s4.md § 2).
 */
import { AI_RESTING_ERROR_TYPE, LabChatError } from '../../../labCompanion'
import type { ReaderCopyKey, ReaderText } from '../../../../i18n/readerCopy'

export type NrNoticeKind =
  | 'ai-error'
  | 'ai-busy'
  | 'ai-interrupted'
  | 'offline'
  | 'guest-limit'
  | 'allowance'
  | 'kept-on-device'

/** Where the answer was asked for. */
export type NrAiSurface = 'card' | 'chat'

/** The AI actions that can be refused offline (NEW-BEHAVIOUR.md N-37: "the action's name changes"). */
export type NrAiAction = 'explain' | 'ask' | 'evaluate' | 'counterpoint' | 'define' | 'primer' | 'summary' | 'catch-up' | 'chat'

export interface NrAiNotice {
  kind: NrNoticeKind
  /** The line's words: a READER_COPY key; `action` names the row that fills its `{action}` (nrNoticeWords). */
  text: { key: ReaderCopyKey; action?: ReaderCopyKey }
  /** "try again" follows the line (R-184). Offline, the allowance and AI resting have none (N-37; production). */
  retry: boolean
}

/** The companion's error types (labCompanion.ts LabChatError). */
const BUSY_CHAT = 'rate_limit_error'
const BUSY_SERVICE = 'overloaded_error'
const ALLOWANCE = new Set(['allowance_used', 'insufficient_balance'])
const UNAVAILABLE = new Set(['authentication_error', 'permission_error'])

/** The error's type when it is the companion's own, else null. */
export function nrAiErrorType(error: unknown): string | null {
  return error instanceof LabChatError ? error.type : null
}

/**
 * The quiet line for a failed answer. `online` is the browser's view when the answer was asked for
 * (readOnline / navigator.onLine); `guestLimited` is the guest gate's refusal (labAccountPrompt.ts
 * decideLabAiAction); `allowanceUsedUp` is the allowance's state from /api/ai-allowance (production's own test for
 * "used up", labAiAllowance.ts), which takes precedence over the Worker's 402 for the wording.
 */
export function nrAiNotice(input: {
  error: unknown
  surface: NrAiSurface
  action: NrAiAction
  online?: boolean
  guestLimited?: boolean
  allowanceUsedUp?: boolean
}): NrAiNotice {
  if (input.guestLimited) return { kind: 'guest-limit', text: { key: 'nr.ai.guestLimit' }, retry: false }
  if (input.online === false) return nrOfflineNotice(input.action)
  const type = nrAiErrorType(input.error)
  if (input.allowanceUsedUp || (type && ALLOWANCE.has(type))) return { kind: 'allowance', text: { key: 'ai.usePaused' }, retry: false }
  if (type === AI_RESTING_ERROR_TYPE) return { kind: 'ai-busy', text: { key: 'ai.resting' }, retry: false }
  if (type === BUSY_CHAT) return { kind: 'ai-busy', text: { key: 'ai.busyChat' }, retry: true }
  if (type === BUSY_SERVICE) return { kind: 'ai-busy', text: { key: 'ai.busyService' }, retry: true }
  if (type && UNAVAILABLE.has(type)) return { kind: 'ai-error', text: { key: 'ai.unavailable' }, retry: true }
  // A stream that began and broke off is "interrupted" everywhere; in chat every other failure is too (production's
  // LabChatError message). A card that never got an answer says it could not be loaded.
  if (input.surface === 'chat' || type === 'interrupted') return { kind: 'ai-interrupted', text: { key: 'ai.interrupted' }, retry: true }
  return { kind: 'ai-error', text: { key: 'card.loadFailed' }, retry: true }
}

/** The action's offline line (N-37): its own row where the package words one, else the shared form. */
export function nrOfflineNotice(action: NrAiAction): NrAiNotice {
  if (action === 'explain') return { kind: 'offline', text: { key: 'nr.ai.explainOffline' }, retry: false }
  if (action === 'chat') return { kind: 'offline', text: { key: 'nr.ai.chatOffline' }, retry: false }
  return { kind: 'offline', text: { key: 'ai.offlineAction', action: NR_ACTION_NAME_KEYS[action] }, retry: false }
}

/** The READER_COPY row of each action's name, for `ai.offlineAction`. */
export const NR_ACTION_NAME_KEYS: Record<NrAiAction, ReaderCopyKey> = {
  explain: 'bar.explain',
  ask: 'bar.ask',
  evaluate: 'nr.more.factcheck' as ReaderCopyKey,
  counterpoint: 'more.counterpoint',
  define: 'more.define',
  primer: 'card.primer',
  summary: 'card.summary',
  'catch-up': 'card.catchUp',
  chat: 'menu.chat',
}

/** The line's words in the reader's language. */
export function nrNoticeWords(t: ReaderText, notice: NrAiNotice): string {
  return notice.text.action ? t(notice.text.key, { action: t(notice.text.action) }) : t(notice.text.key)
}

/** Production's read of the connection (useLabAsk.ts checks navigator.onLine before a turn). */
export function nrReadOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false
}
