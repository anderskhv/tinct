/** One bounded recovery before any answer has reached the reader. Keep the
 * original abort signal/deadline; never retry an allowance or auth rejection.
 * `retry: false` (a speculative Explain nobody has opened) asks once: a failed
 * speculation is asked again only when the reader taps (read-through 2, bug C).
 * A function is asked at the moment of failure (a speculation the reader opened
 * meanwhile recovers as a tapped Explain does). */
export async function fetchExplainResponse(url: string, init: RequestInit, options: { retry?: boolean | (() => boolean) } = {}): Promise<Response> {
  const mayRetry = () => (typeof options.retry === 'function' ? options.retry() : options.retry !== false)
  for (let attempt = 0; ; attempt++) {
    let response: Response
    try {
      response = await fetch(url, attempt ? { ...init, headers: { ...Object.fromEntries(new Headers(init.headers)), 'x-tinct-retry': '1' } } : init)
    } catch (error) {
      if (attempt === 0 && mayRetry() && error instanceof TypeError && !init.signal?.aborted) continue
      throw error
    }
    if (attempt === 0 && mayRetry() && (response.status === 502 || response.status === 504) && !init.signal?.aborted) {
      await response.body?.cancel().catch(() => {})
      continue
    }
    return response
  }
}
