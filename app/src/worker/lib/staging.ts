/**
 * The staging rehearsal (Anders, 30 Dec 2026): the same Worker deployed as `tinct-staging` on workers.dev
 * (wrangler.jsonc `env.staging`), where every acceptance check runs before production is touched. It has its own
 * Durable Objects, rate-limit KV and private-file bucket, and shares Supabase and the public recordings with
 * production, as production's own checks do.
 *
 * So that it never holds a reader's data, only Tinct's own test accounts (reserved test addresses,
 * social/socialRules.ts isReservedTestEmail) are ever signed in there: anyone else is treated as signed out, so
 * nothing of theirs is read or written (positions, books, notes, account deletion). And every analytics event it
 * records is internal, never a reader's.
 */
import { isReservedTestEmail } from '../../social/socialRules'

export type StagingEnv = { TINCT_STAGING?: string }

export function isStaging(env: StagingEnv): boolean {
  return env.TINCT_STAGING === '1'
}

/** The verified user, except a reader who is not a test account on staging, who stays signed out. */
export function stagingAccount<T extends { email: string }>(env: StagingEnv, user: T | null): T | null {
  if (!user || !isStaging(env)) return user
  return isReservedTestEmail(user.email) ? user : null
}
