/**
 * The states every AI surface of the new reader shares (slice S4, part c): what a card, chat or Talk shows while an
 * answer is on its way, when it does not come, at a guest's limit and at the allowance's; and catch me up's timeline.
 * Cards (part a) and chat and Talk (part b) draw these; nothing here opens a surface of its own.
 *
 * How the parts fit (for the integrator, branch reader-redesign/s4-ai):
 * - Waiting: render `<NrWait />` where the answer's first line will be, until the first text arrives (M-28); pass
 *   `line` for production's own status line (a `tinct_status` lookup). Streaming: `<NrStreamCaret />` after the
 *   answer's last word until it ends (M-29).
 * - A failure: `nrAiNotice({ error, surface, action, online: nrReadOnline(), guestLimited, allowanceUsedUp })`, then
 *   `<NrAiFailureLine notice={…} onRetry={resend the kept question} place="card" | "chat" />` where the answer would
 *   be. A card offline shows only that line (no field, no retry: N-37); chat keeps its thread and disables its field.
 * - A guest's eleventh action: before sending, `nrGuestLimited(signedIn)`; if true keep the field's text
 *   (`nrKeepQuestion(cardId, text)`), render `<NrGuestLimitLine {...nrGuestLimitHrefs()} />` under the field, and after
 *   the return from sign-in send `nrTakeKeptQuestion(cardId)` once.
 * - Allowance: `const allowance = useNrAllowance({ signedIn, getToken })` when a card or chat opens; render
 *   `<NrAllowanceBlock allowance={allowance} getToken={getToken} />` above the ask field. Used up (`allowance.state ===
 *   'used_up'`): leave the ask field out (F285) and pass `allowanceUsedUp` to `nrAiNotice`.
 * - Kept on this device only: `<NrKeptOnDeviceLine onRetrySaving onCopy />` under the answer while the account write
 *   has failed (N-36).
 * - Catch me up: `<NrCatchUp placement="panel" | "margin" | "phone" … />` as the body of the AI card of kind
 *   `catch-up` (label "⁂ catch me up"; on the spread with – and × in the desktop panel shell; foot: the ask field
 *   "Ask a follow-up" fed by `onShown`).
 */
export { NrQuietLine, NrAiFailureLine, NrGuestLimitLine, NrKeptOnDeviceLine, type NrQuietLink, type NrQuietLineProps } from './NrQuietLine'
export { NrWait, NrWaitDots, NrStars, NrStreamCaret, type NrWaitProps } from './NrWait'
export { NrAiUseRow, NrAllowanceBlock, useNrAllowance, type NrAllowanceBlockProps } from './NrAllowance'
export { NrCatchUp, type NrCatchUpProps, type NrCatchUpPlacement } from './NrCatchUp'
export { nrAiNotice, nrOfflineNotice, nrNoticeWords, nrReadOnline, nrAiErrorType, NR_ACTION_NAME_KEYS, type NrAiNotice, type NrNoticeKind, type NrAiSurface, type NrAiAction } from './nrAiNotice'
export { nrAllowanceShown, nrAllowanceUsedUp, nrAllowanceDate, nrAllowanceNote, nrAllowancePausedLine, nrTopUpPacks, nrAllowanceFill, NR_TOP_UP_PRICE } from './allowanceModel'
export { nrGuestLimited, nrKeepQuestion, nrTakeKeptQuestion, nrGuestLimitHrefs, NR_KEPT_QUESTION_PREFIX } from './nrGuestLimit'
export { nrCatchUpEntryLabel, nrCatchUpPlace } from './catchUpModel'
