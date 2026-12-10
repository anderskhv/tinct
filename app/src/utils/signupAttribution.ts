/**
 * The link or campaign that brought a new account (Google Ads brief, 10 Dec 2026): its utm tags, click id and
 * landing page, saved once on the new account as `attr_*` user metadata, as privacy.html already says ("which
 * link or campaign brought you to Tinct, if any"). The touch is the device's last one (utils/attribution.ts),
 * else its first. An account that already holds `attr_*` keys is left as it is.
 */
import { flattenAttributionForMetadata, readAttributionPayload, TRACKED_PARAMS, type AttributionSnapshot } from './attribution'

/** The touch fields an account keeps: the campaign tags and click ids, and where the visitor landed. */
const KEPT = new Set<string>([...TRACKED_PARAMS, 'landing_path', 'landing_referrer'])

/** Pure: the `attr_*` metadata to save on a new account, or null when there is nothing to save or it is saved. */
export function signupAttributionMetadata(
  payload: { first_touch: AttributionSnapshot | null; last_touch: AttributionSnapshot | null },
  existing: Record<string, unknown> | null | undefined,
): Record<string, string> | null {
  if (existing && Object.keys(existing).some(key => key.startsWith('attr_'))) return null
  const touch = payload.last_touch || payload.first_touch
  if (!touch) return null
  const kept: AttributionSnapshot = {}
  for (const [key, value] of Object.entries(touch)) if (KEPT.has(key) && typeof value === 'string' && value) (kept as Record<string, string>)[key] = value
  const metadata = flattenAttributionForMetadata(kept)
  return Object.keys(metadata).length ? metadata : null
}

type UpdateUser = (attributes: { data: Record<string, string> }) => Promise<{ error: unknown }>

/** Save it on the signed-in new account; bounded, never throws, never blocks the sign-in for long. */
export async function recordSignupAttribution(
  update: UpdateUser,
  existing: Record<string, unknown> | null | undefined,
  payload = readAttributionPayload(),
  waitMs = 3_000,
): Promise<boolean> {
  const data = signupAttributionMetadata(payload, existing)
  if (!data) return false
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<false>(resolve => { timer = setTimeout(() => resolve(false), waitMs) })
  try {
    return await Promise.race([update({ data }).then(result => !result.error), timeout])
  } catch {
    return false
  } finally {
    clearTimeout(timer)
  }
}
