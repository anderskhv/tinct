/**
 * A guest's eleventh AI action (DESIGN-RULES.md 12.3; NEW-BEHAVIOUR.md N-34; INTERACTION.md R-185): pure helpers.
 *
 * The test stays production's: `decideLabAiAction` / `gateLabAiAction` (labAccountPrompt.ts, ten actions per device
 * under `tinct:lab-ai-actions`). On a refusal the card or chat stays open with the typed question in its field, and the
 * quiet line offers an account. The question is kept in sessionStorage under a `tinct:` key with the card's id
 * (designer default), sent once after the return from sign-in, then deleted.
 */
import { decideLabAiAction, labCurrentPath, labSignInHref, type LabPromptStorage } from '../../../labAccountPrompt'

export const NR_KEPT_QUESTION_PREFIX = 'tinct:nr-kept-question:'

function sessionStore(): LabPromptStorage | null {
  try { return typeof sessionStorage === 'undefined' ? null : sessionStorage } catch { return null }
}

/** Would this guest's next AI action be refused? Counts nothing (the gate itself counts when the action is sent). */
export function nrGuestLimited(signedIn: boolean, storage?: LabPromptStorage | null): boolean {
  return !decideLabAiAction({ signedIn, storage }).allowed
}

/** Keep the unsent question of a card (or of chat: id `chat:<bookId>`) across the trip to sign-in. */
export function nrKeepQuestion(id: string, text: string, storage: LabPromptStorage | null = sessionStore()): void {
  const kept = text.trim()
  try {
    if (kept) storage?.setItem(NR_KEPT_QUESTION_PREFIX + id, kept)
    else storage?.removeItem(NR_KEPT_QUESTION_PREFIX + id)
  } catch { /* private mode */ }
}

/** The kept question, once: reading it deletes it, so it is sent once. */
export function nrTakeKeptQuestion(id: string, storage: LabPromptStorage | null = sessionStore()): string | null {
  try {
    const key = NR_KEPT_QUESTION_PREFIX + id
    const text = storage?.getItem(key) ?? null
    if (text != null) storage?.removeItem(key)
    return text && text.trim() ? text : null
  } catch {
    return null
  }
}

/** The two links of the line: production's sign-in page, returning to this place (signInEntry.ts). */
export function nrGuestLimitHrefs(returnTo: string = labCurrentPath()): { create: string; signIn: string } {
  return { create: labSignInHref('create', returnTo), signIn: labSignInHref('signin', returnTo) }
}
