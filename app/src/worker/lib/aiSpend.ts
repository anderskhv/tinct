import type { UsageEnv } from './rateLimit'

/**
 * Daily ceiling for signed-out AI, the same reservation pattern narration
 * uses: every provider call reserves its estimated cost first and is refused
 * when the day's budget would be exceeded. Units are micro-dollars.
 */
export type GuestAiSpendEnv = UsageEnv & {
  /** Whole US cents per UTC day for signed-out AI. Unset = the default below. */
  GUEST_AI_DAILY_CENTS?: string
  /** Whole US cents per UTC day for the /try page's reader (its own budget). Unset = DEFAULT_TRY_AI_DAILY_CENTS. */
  TRY_AI_DAILY_CENTS?: string
}

/**
 * Which daily budget a signed-out AI request draws on. The /try page's reader (docs/try-page/BRIEF.md) has its own,
 * so a busy day there never drains the reader's guest budget, or the other way round. Its frame marks every AI
 * request with `X-Tinct-Surface: try` (public/lab/try/reader-demo.js). A guest who sets the header by hand only
 * moves to the other capped budget; both stay bounded.
 */
export type AiSpendSurface = 'guest' | 'try'
export const TRY_SURFACE_HEADER = 'x-tinct-surface'

export function aiSpendSurface(request: Request): AiSpendSurface {
  return request.headers.get(TRY_SURFACE_HEADER)?.trim().toLowerCase() === 'try' ? 'try' : 'guest'
}

export type ReserveGuestSpend = (microDollars: number) => Promise<boolean>

export const DEFAULT_GUEST_AI_DAILY_CENTS = 500
/** The /try page's own day: $3 unless the Worker var TRY_AI_DAILY_CENTS says otherwise. */
export const DEFAULT_TRY_AI_DAILY_CENTS = 300
/** Approximate list prices per token, in micro-dollars. Operational estimate only. */
export const INPUT_MICROS_PER_TOKEN = 3
export const OUTPUT_MICROS_PER_TOKEN = 15
/** Tool-using requests re-send the (cached) prompt; charge half again for it. */
const TOOL_ROUND_FACTOR = 1.5

export function guestAiDailyMicros(env: GuestAiSpendEnv, surface: AiSpendSurface = 'guest'): number {
  const raw = surface === 'try' ? env.TRY_AI_DAILY_CENTS : env.GUEST_AI_DAILY_CENTS
  const cents = Number(raw)
  const value = Number.isFinite(cents) && cents >= 0 ? Math.floor(cents) : surface === 'try' ? DEFAULT_TRY_AI_DAILY_CENTS : DEFAULT_GUEST_AI_DAILY_CENTS
  return value * 10_000
}

/**
 * Characters are counted at four per token, rounded up. Pictures add their own
 * input tokens (`imageTokens`, see chatImages.imageTokenEstimate).
 */
export function estimateAiCostMicros(input: { inputChars: number; maxTokens: number; tools?: boolean; imageTokens?: number }): number {
  const inputTokens = Math.ceil(Math.max(0, input.inputChars) / 4) + Math.max(0, Math.ceil(input.imageTokens ?? 0))
  const inputCost = inputTokens * INPUT_MICROS_PER_TOKEN * (input.tools ? TOOL_ROUND_FACTOR : 1)
  return Math.max(1, Math.ceil(inputCost + Math.max(0, input.maxTokens) * OUTPUT_MICROS_PER_TOKEN))
}

function logCeiling(reason: string, surface: AiSpendSurface, units: number): void {
  console.warn(JSON.stringify({ event: 'guest_ai_ceiling', reason, surface, units }))
}

/**
 * A granted reservation. `settle` gives back what the call did not spend: the
 * hold minus the actual cost (never below zero, never more than the hold), so
 * the ceiling counts real spend, not worst-case estimates (9 Dec 2026: the
 * "$5" day stopped guests at about $1.30 of real cost). `release` gives back
 * all of it (the call never ran, or failed before any usage). Either runs once.
 */
export type GuestSpendHold = { release: () => Promise<void>; settle: (actualMicros: number) => Promise<void> }
/** Why a hold was refused: a full day, or no way to check one (no binding, a coordinator error). */
export type GuestCeilingCause = 'guest_ceiling' | 'ceiling_unavailable'
/** Reserve like ReserveGuestSpend; a granted reservation comes back as a hold, a refusal as null (its cause to `onRefused`). */
export type HoldGuestSpend = (microDollars: number, onRefused?: (cause: GuestCeilingCause) => void) => Promise<GuestSpendHold | null>

/** How much of a hold of `units` to give back once the call cost `actualMicros`. */
export function unspentGuestUnits(units: number, actualMicros: number): number {
  const spent = Number.isFinite(actualMicros) && actualMicros > 0 ? Math.ceil(actualMicros) : 0
  return Math.max(0, units - Math.min(units, spent))
}

/**
 * Fails closed: no binding, a coordinator error, or a full day all refuse.
 * The hold releases on the same day's row, so a request that reserved
 * alongside its rate-limit check and was then refused by the limiter leaves
 * the budget as it found it, and a finished call keeps only its real cost.
 */
export function createGuestSpendHolder(env: GuestAiSpendEnv, now: () => number = Date.now, surface: AiSpendSurface = 'guest'): HoldGuestSpend {
  return async (microDollars, onRefused) => {
    const units = Math.ceil(microDollars)
    const refuse = (reason: string, cause: GuestCeilingCause) => { logCeiling(reason, surface, units); onRefused?.(cause); return null }
    const namespace = env.USAGE_COORDINATOR
    if (!namespace) return refuse('binding_missing', 'ceiling_unavailable')
    const day = new Date(now()).toISOString().slice(0, 10)
    const name = guestSpendBudgetName(day, surface)
    let ok: boolean
    try {
      ok = await namespace.getByName(name).reserve(day, units, guestAiDailyMicros(env, surface))
    } catch {
      return refuse('coordinator_error', 'ceiling_unavailable')
    }
    if (!ok) return refuse('ceiling_reached', 'guest_ceiling')
    let done = false
    const settle = async (actualMicros: number) => {
      if (done) return
      done = true
      const back = unspentGuestUnits(units, actualMicros)
      if (!back) return
      try { await namespace.getByName(name).release(day, back) } catch { logCeiling('release_error', surface, back) }
    }
    return { settle, release: () => settle(0) }
  }
}

/** A hold, or why there is none: a missing holder, or one that throws, could not check the ceiling. */
export async function holdOrCause(hold: HoldGuestSpend | undefined, microDollars: number): Promise<{ hold: GuestSpendHold } | { cause: GuestCeilingCause }> {
  if (!hold) return { cause: 'ceiling_unavailable' }
  let cause: GuestCeilingCause = 'guest_ceiling'
  try {
    const held = await hold(microDollars, reason => { cause = reason })
    return held ? { hold: held } : { cause }
  } catch {
    return { cause: 'ceiling_unavailable' }
  }
}

/** Sums what one request's provider calls really cost (the meter's own prices), in micro-dollars. */
export function createSpendTally(): { add: (usd: number) => void; micros: () => number } {
  let total = 0
  return {
    add: usd => { if (Number.isFinite(usd) && usd > 0) total += usd * 1_000_000 },
    micros: () => total,
  }
}

/** The coordinator row a day's signed-out AI spend is reserved on (the /try page's on its own row). */
export function guestSpendBudgetName(day: string, surface: AiSpendSurface = 'guest'): string {
  return `spend:${surface === 'try' ? 'try-ai' : 'guest-ai'}:${day.slice(0, 7)}`
}

/**
 * Give back part of a reservation made on `day` (a Talk trial that ended
 * before its two reserved minutes). Best effort; never below zero.
 */
export async function releaseGuestSpend(env: GuestAiSpendEnv, day: string, microDollars: number, surface: AiSpendSurface = 'guest'): Promise<void> {
  const units = Math.floor(microDollars)
  if (!env.USAGE_COORDINATOR || !(units > 0)) return
  try { await env.USAGE_COORDINATOR.getByName(guestSpendBudgetName(day, surface)).release(day, units) } catch { logCeiling('release_error', surface, units) }
}

/** Fails closed: no binding, a coordinator error, or a full day all refuse. */
export function createGuestSpendReserver(env: GuestAiSpendEnv, now: () => number = Date.now, surface: AiSpendSurface = 'guest'): ReserveGuestSpend {
  const hold = createGuestSpendHolder(env, now, surface)
  return async (microDollars) => (await hold(microDollars)) !== null
}

/**
 * One calm, structured answer for a ceiling or a provider budget/limit error.
 * `cause` is a code from a closed list, never provider text: the client tells
 * a spent guest day (sign in to keep going) from a provider pause (resting).
 */
export const AI_RESTING_TYPE = 'ai_resting'
export const AI_RESTING_MESSAGE = 'AI is resting — try again later.'
export const GUEST_CEILING_MESSAGE = 'Free AI for guests is used up for today. Sign in to keep going.'
export const AI_RESTING_CAUSES = ['guest_ceiling', 'ceiling_unavailable', 'provider_budget', 'provider_rate_limit'] as const
export type AiRestingCause = typeof AI_RESTING_CAUSES[number]

function restingMessage(cause: AiRestingCause): string {
  return cause === 'guest_ceiling' ? GUEST_CEILING_MESSAGE : AI_RESTING_MESSAGE
}

export function aiRestingBody(cause: AiRestingCause) {
  return { type: 'error', error: { type: AI_RESTING_TYPE, message: restingMessage(cause), cause } }
}

/** The voice and dictation routes' flat shape of the same answer. */
export function aiRestingCodeBody(cause: AiRestingCause) {
  return { error: restingMessage(cause), code: AI_RESTING_TYPE, cause }
}

/** A provider's own budget (402, or a spend-limit body) versus its rate limit (429). */
export function providerRestingCause(status: number): AiRestingCause {
  return status === 429 ? 'provider_rate_limit' : 'provider_budget'
}
