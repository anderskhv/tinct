/** The small part of the plan notes every page carries: a refusal at zero says so, and planNotes.ts decides the rest. */
export interface PlanLimitDetail {
  feature: 'ask' | 'talk' | 'listen' | 'other'
  /** What the reader asked, shown in the note; their question also stays in its card. */
  question?: string
}
export type PlanNote =
  /** `date`: when free Premium ends (ISO). */
  | { kind: 'welcome'; date: string }
  | { kind: 'ending'; date: string }
  | { kind: 'ended' }
  | ({ kind: 'limit' } & PlanLimitDetail)

export const PLAN_LIMIT_EVENT = 'tinct:plan-limit'

export function announcePlanLimit(detail: PlanLimitDetail): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent<PlanLimitDetail>(PLAN_LIMIT_EVENT, { detail }))
}

/**
 * A press on a plan note is the note's own. Every open card, chat and menu closes on a press outside itself and swallows
 * the click ("Not now" over the chat did nothing), each with a capture listener on the window; this one is added as the
 * reader's code loads, before any of theirs, so none of them hears it. The click that follows goes to the button.
 */
if (typeof window !== 'undefined') window.addEventListener('pointerdown', event => {
  if (event.target instanceof Element && event.target.closest('.lab-plan-note')) event.stopImmediatePropagation()
}, true)
