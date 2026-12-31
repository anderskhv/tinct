/**
 * GET /api/release/check-pools: how much of today's pools Tinct's own checks (`x-tinct-check: 1`) have used, read by
 * the release pre-flight (scripts/check-headroom.mjs, deploy.yml `gate`) before a deploy, so a release never runs
 * its acceptance into one of our own caps (30 Dec 2026: two rollbacks, the narration rate and the check listening
 * pool). Read-only: nothing is counted or reserved.
 *
 * Counters only: the check pools are shared by every check, never per reader, and the guest AI row is a day's total.
 * No reader, account, IP or hashed key is read or returned. The limits are not returned either: the pre-flight takes
 * them from the code it is about to deploy, which may raise or lower them.
 *
 * Authorized like the release warm-up (narration/narrationReleaseAuth.ts): a five-minute, method- and path-bound HMAC
 * of the Worker's xAI secret, which the deploy workflow already holds. Anyone else gets 403.
 */
import { verifyReleaseWarmRequest } from '../../narration/narrationReleaseAuth'
import { listenTrialSlot } from '../lib/listenTrial'
import { talkTrialSlot, utcDay } from '../lib/talkTrial'
import { guestSpendBudgetName } from '../lib/aiSpend'
import { jsonResponse } from '../lib/responses'
import type { UsageCoordinator } from '../usageCoordinator'

export const CHECK_POOLS_PATH = '/api/release/check-pools'

export type CheckPoolsEnv = {
  USAGE_COORDINATOR?: DurableObjectNamespace<UsageCoordinator>
  XAI_API_KEY?: string
  AI_LEDGER_SALT?: string
}

export interface CheckPoolsBody {
  day: string
  /** Seconds of recorded narration served to checks today (rl:listen-trial:<day>:check). */
  listen: { used: number; resetAt: number | null }
  /** Guest Talk trials taken by checks today (rl:talk-trial:<day>:check). */
  talk: { used: number; resetAt: number | null }
  /** Micro-dollars reserved today on the signed-out AI ceiling (all guests and checks together). */
  guestAi: { usedMicros: number }
}

export async function handleCheckPools(request: Request, env: CheckPoolsEnv, now: () => number = Date.now): Promise<Response> {
  if (request.method !== 'GET') return jsonResponse({ error: 'Method not allowed' }, 405, request)
  if (!await verifyReleaseWarmRequest(request, env.XAI_API_KEY, now())) return jsonResponse({ error: 'Forbidden' }, 403, request)
  const namespace = env.USAGE_COORDINATOR
  if (!namespace) return jsonResponse({ error: 'Usage coordinator unavailable' }, 503, request)
  const day = utcDay(now())
  // The check slots never hash an IP (`check: true`), so no address is involved.
  const slotEnv = env as Parameters<typeof listenTrialSlot>[0] & Parameters<typeof talkTrialSlot>[0]
  const listen = await listenTrialSlot(slotEnv, { ip: '', check: true, day })
  const talk = await talkTrialSlot(slotEnv, { ip: '', check: true, day })
  try {
    const [listenWindow, talkWindow, guestRows] = await Promise.all([
      namespace.getByName(listen.name).peek(),
      namespace.getByName(talk.name).peek(),
      namespace.getByName(guestSpendBudgetName(day, 'guest')).usage(),
    ])
    const body: CheckPoolsBody = {
      day,
      listen: { used: listenWindow.count, resetAt: listenWindow.resetAt },
      talk: { used: talkWindow.count, resetAt: talkWindow.resetAt },
      guestAi: { usedMicros: guestRows.find(row => row.day === day)?.units ?? 0 },
    }
    return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
  } catch {
    return jsonResponse({ error: 'Usage coordinator unavailable' }, 503, request)
  }
}
