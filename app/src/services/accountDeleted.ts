/**
 * A device still signed in to a deleted account signs itself out (Anders's reader test, 28 Dec 2026: it went on looking
 * signed in). The server answers any request made with that account's token with 401 and `reason: 'account_deleted'`
 * (worker/lib/deletedAccounts.ts); an ordinary 401, an expired token's say, signs nobody out.
 *
 * Every signed-in page loads this with services/supabase.ts, and it looks at each 401 that page gets, whoever asked:
 * the answer the caller waits for is the same promise, untouched. What signs out is loaded only then.
 */
const INSTALLED = Symbol.for('tinct.accountDeleted')

/** The account a request was made for, read from its token; null without one. */
export function requestAccount(input: RequestInfo | URL, init?: RequestInit): string | null {
  try {
    const headers = new Headers(init?.headers ?? (typeof Request !== 'undefined' && input instanceof Request ? input.headers : undefined))
    const payload = JSON.parse(atob(/^Bearer [^.]+\.([^.]+)\./.exec(headers.get('authorization') ?? '')![1].replace(/-/g, '+').replace(/_/g, '/'))) as { sub?: unknown }
    return typeof payload.sub === 'string' ? payload.sub : null
  } catch { return null }
}

export function watchForDeletedAccount(win: Window & typeof globalThis, leave: (account: string) => unknown): void {
  const marked = win as unknown as Record<symbol, boolean>
  if (marked[INSTALLED] || typeof win.fetch !== 'function') return
  marked[INSTALLED] = true
  const ask = win.fetch
  win.fetch = function (this: unknown, input: RequestInfo | URL, init?: RequestInit) {
    const answer = ask.call(win, input, init)
    answer.then(async response => {
      if (response.status !== 401) return
      const account = requestAccount(input, init)
      if (account && (await response.clone().json() as { reason?: unknown } | null)?.reason === 'account_deleted') await leave(account)
    }).catch(() => { /* the caller has the answer, or the error */ })
    return answer
  } as typeof fetch
}

if (typeof window !== 'undefined') watchForDeletedAccount(window, account => import('./leaveDeletedAccount').then(({ leaveDeletedAccount }) => leaveDeletedAccount(account)))
