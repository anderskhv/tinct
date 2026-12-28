/**
 * A deleted account's sign-in tokens still verify until they expire, on every device the reader used, and what those
 * devices send would be stored again. Deletion leaves a mark in the account's own place object
 * (readerPositionCoordinator.ts `markAccountDeleted`); the shared sign-in check (worker.ts) asks for it here.
 *
 * Asked every time for a request that changes something. For reads "not deleted" is remembered for a minute per isolate:
 * by then there is nothing left to return. If the answer fails or is slow the reader is let in, as before.
 */
import type { ReaderPositionCoordinator } from '../readerPositionCoordinator'
import { isValidUUID } from './security'

/** Its answer is a 401 with `reason: 'account_deleted'`; the device signs itself out (services/accountDeleted.ts). */
export class AccountDeletedError extends Error {
  constructor() { super('Account deleted') }
}

const REMEMBER_MS = 60_000
const REMEMBER_MAX = 2_000
const WAIT_MS = 1_000
const living = new Map<string, number>()

export function resetLivingAccountsForTest(): void { living.clear() }

export async function refuseDeletedAccount(env: { READER_POSITION?: DurableObjectNamespace<ReaderPositionCoordinator> }, request: Request, userId: string): Promise<void> {
  if (!env.READER_POSITION || !isValidUUID(userId)) return
  const read = request.method === 'GET' || request.method === 'HEAD', now = Date.now()
  if (read && (living.get(userId) ?? 0) > now) return
  let timer: ReturnType<typeof setTimeout> | undefined
  let deleted: boolean | null = null
  try {
    deleted = await Promise.race([
      env.READER_POSITION.getByName(userId).accountDeleted(),
      new Promise<null>(resolve => { timer = setTimeout(() => resolve(null), WAIT_MS) }),
    ])
  } catch { /* let in */ } finally { clearTimeout(timer) }
  if (deleted === true) { living.delete(userId); throw new AccountDeletedError() }
  if (deleted === null) { console.warn(JSON.stringify({ event: 'deleted_account_lookup_failed' })); return }
  if (living.size >= REMEMBER_MAX) living.delete(living.keys().next().value!)
  living.set(userId, now + REMEMBER_MS)
}
