/**
 * The one place that names the reading companion's Claude model, shared by
 * the Worker (`/api/chat`, `/api/lab-chat`) and the lab client. Switch here
 * and nothing else needs a code hunt.
 *
 * Request rules for this model (claude-api skill, Sonnet 5.6 migration, 1 Jan
 * 2027): thinking is always on, so never send a `thinking` field (`disabled`,
 * `between_tools` and `budget_tokens` all return a 400); depth via
 * `output_config.effort`, always set explicitly (the default is `medium`);
 * no sampling parameters; no assistant prefill; no forced `tool_choice`
 * (`any` or `tool`; `none` and `auto` are fine); content read by block type;
 * a strict tool call can end with `stop_reason: "schema_enforcement_failed"`,
 * which is discarded, never shown or run.
 */
export const COMPANION_MODEL = 'claude-sonnet-5-6'

/**
 * Catch me up's short recaps and the book reader's lookups' small model: a few
 * sentences each, many per timeline, so speed matters more than depth.
 * Every request to it sends RECAP_FAST_REQUEST.
 */
export const RECAP_FAST_MODEL = 'claude-haiku-5-5'

/**
 * The small model's request shape (claude-api skill, Haiku 5.5 migration): it
 * thinks adaptively unless told not to, and thinking counts toward
 * `max_tokens`, so the short routes that ran without thinking before keep it
 * off (`disabled` is allowed at effort high or below) at effort `low`. No
 * `budget_tokens`, no sampling parameters, no prefill.
 */
export const RECAP_FAST_REQUEST = Object.freeze({
  thinking: Object.freeze({ type: 'disabled' as const }),
  output_config: Object.freeze({ effort: 'low' as const }),
})

/**
 * The PDF layout labeller (pdfLayout.ts): a label for each block of a reader's own PDF, a few pages a request.
 * A classification, so the fast model at low effort, with structured output (no sampling parameters, no prefill).
 */
export const PDF_LAYOUT_MODEL = 'claude-haiku-5-5'

export type CompanionEffort = 'low' | 'medium' | 'high'

/** Spoken answers: latency first. */
export const COMPANION_EFFORT_VOICE: CompanionEffort = 'low'
/** Typed chat: a little more depth is worth the wait. */
export const COMPANION_EFFORT_TYPED: CompanionEffort = 'medium'

export function parseCompanionEffort(value: unknown): CompanionEffort | null {
  return value === 'low' || value === 'medium' || value === 'high' ? value : null
}
