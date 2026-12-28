/**
 * A device still signed in to a deleted account signs itself out (Anders's reader test, 28 Dec 2026: it went on looking
 * signed in). The server answers any request made with that account's token with 401 and `reason: 'account_deleted'`
 * (worker/lib/deletedAccounts.ts); an ordinary 401, an expired token's say, signs nobody out.
 *
 * services/supabase.ts starts this on every signed-in page, and it looks at each 401 that page gets, whoever asked:
 * the answer the caller waits for is the same promise, untouched. What signs out is loaded only then.
 */
/** Written and taken away at once: the storage event names the deleted account to the other tabs. */
const TOLD = 'tinct-account-deleted'
const INSTALLED = Symbol.for('tinct.accountDeleted')

/** The account a request was made for, read from its token; null without one. */
export function requestAccount(input: RequestInfo | URL, init?: RequestInit): string | null {
  try {
    const headers = new Headers(init?.headers ?? (typeof Request !== 'undefined' && input instanceof Request ? input.headers : undefined))
    const payload = JSON.parse(atob(/^Bearer [^.]+\.([^.]+)\./.exec(headers.get('authorization') ?? '')![1].replace(/-/g, '+').replace(/_/g, '/'))) as { sub?: unknown }
    return typeof payload.sub === 'string' ? payload.sub : null
  } catch { return null }
}

/**
 * The other tabs open on the account leave too. Their session is gone by then, so no request of theirs would be refused,
 * and one that stayed open would save its place on this device again.
 */
export function tellOtherTabs(account: string): void {
  try { localStorage.setItem(TOLD, account); localStorage.removeItem(TOLD) } catch { /* storage blocked: nothing is kept there either */ }
}

/** Only a page that is still the deleted account's leaves: one whose latest request was made as somebody else stays. */
export function watchForDeletedAccount(win: Window & typeof globalThis, leave: (account: string) => unknown = account => import('./leaveDeletedAccount').then(({ leaveDeletedAccount }) => leaveDeletedAccount(account))): void {
  const marked = win as unknown as Record<symbol, boolean>
  if (marked[INSTALLED] || typeof win.fetch !== 'function') return
  marked[INSTALLED] = true
  const ask = win.fetch
  let mine: string | null = null
  win.fetch = function (this: unknown, input: RequestInfo | URL, init?: RequestInit) {
    const account = requestAccount(input, init)
    if (account) mine = account
    const answer = ask.call(win, input, init)
    answer.then(async response => {
      if (response.status !== 401 || !account) return
      const reason = (await response.clone().json() as { reason?: unknown } | null)?.reason
      if (reason === 'account_deleted' && mine === account) await leave(account)
    }).catch(() => { /* the caller has the answer, or the error */ })
    return answer
  } as typeof fetch
  win.addEventListener('storage', async event => {
    if (event.key !== TOLD || !mine || event.newValue !== mine) return
    try { await leave(mine) } catch { /* the next answer tells it again */ }
  })
}
