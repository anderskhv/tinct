/**
 * The 3D book's remote off switch (AGENTS.md, "3D book remote off switch"; Worker: routes/readerSwitches.ts).
 * Asked only where the 3D book would be shown, never before the first paint: only the 3D stage waits for the answer.
 * An answer that cannot be read (offline, an error, slower than ASK_MS) is the default: the 3D book where supported.
 * "Off" is kept on this device, so the next visit is flat from the start and fetches nothing of the 3D book; each such
 * visit asks again, and "on" clears it.
 */
export const BOOK3D_REMOTE_KEY = 'tinct:book3d-remote-off'
const ASK_MS = 3000

export function book3dRemoteOff(): boolean {
  try { return window.localStorage.getItem(BOOK3D_REMOTE_KEY) === '1' } catch { return false }
}

function keep(off: boolean) {
  try { if (off) window.localStorage.setItem(BOOK3D_REMOTE_KEY, '1'); else window.localStorage.removeItem(BOOK3D_REMOTE_KEY) } catch { /* this visit only */ }
}

let asked: Promise<boolean | null> | null = null
/** True: on. False: switched off for everyone. Null: not known (the default holds). Asked once a page. */
export function askBook3dSwitch(): Promise<boolean | null> {
  return asked ??= (async () => {
    const stop = typeof AbortController === 'function' ? new AbortController() : null
    const late = window.setTimeout(() => stop?.abort(), ASK_MS)
    try {
      const response = await Promise.race([
        fetch('/api/reader-switches', { credentials: 'omit', signal: stop?.signal }),
        new Promise<null>(resolve => window.setTimeout(() => resolve(null), ASK_MS)),
      ])
      if (!response || !response.ok) return null
      const answer = (await response.json() as { book3d?: unknown }).book3d
      if (answer !== 'on' && answer !== 'off') return null
      keep(answer === 'off')
      return answer === 'on'
    } catch {
      return null
    } finally {
      window.clearTimeout(late)
    }
  })()
}
