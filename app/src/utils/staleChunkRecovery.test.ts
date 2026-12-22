import { expect, it } from 'vitest'
import { staleReloadAllowed, STALE_RELOAD_KEY } from './staleChunkRecovery'

function memory() { const map = new Map<string, string>(); return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v) } } }

it('reloads at most twice in two minutes, then lets the error show', () => {
  const storage = memory()
  expect(staleReloadAllowed(storage, 1_000)).toBe(true)
  expect(staleReloadAllowed(storage, 2_000)).toBe(true)
  expect(staleReloadAllowed(storage, 3_000)).toBe(false)
  expect(staleReloadAllowed(storage, 1_000 + 2 * 60_000 + 1)).toBe(true)
  expect(JSON.parse(storage.getItem(STALE_RELOAD_KEY)!)).toHaveLength(2)
})

it('never reloads without storage to remember it by', () => {
  expect(staleReloadAllowed(null, 1)).toBe(false)
})

it('an explicit reader recovery supersedes the queued reload only for the affected attempt', async () => {
  const { installStaleChunkRecovery } = await import('./staleChunkRecovery')
  const target = new EventTarget()
  const timers: Array<() => void> = []
  let retries = 0, reloads = 0
  const win = Object.assign(target, {
    sessionStorage: memory(),
    setTimeout: (callback: () => void) => timers.push(callback),
    location: { reload: () => { reloads++ } },
  }) as unknown as Window
  installStaleChunkRecovery(win, () => retries)
  target.dispatchEvent(new Event('vite:preloadError', { cancelable: true }))
  retries++
  timers.shift()!()
  expect(reloads).toBe(0)
  target.dispatchEvent(new Event('vite:preloadError', { cancelable: true }))
  timers.shift()!()
  expect(reloads).toBe(1)
})
