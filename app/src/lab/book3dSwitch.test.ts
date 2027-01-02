// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const ask = async (answer: () => Promise<Response>) => {
  vi.resetModules()
  vi.stubGlobal('fetch', vi.fn(answer))
  return (await import('./book3dSwitch')).askBook3dSwitch()
}
beforeEach(() => localStorage.clear())
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

it('keeps "off" on this device, and "on" clears it', async () => {
  expect(await ask(async () => Response.json({ book3d: 'off' }))).toBe(false)
  expect(localStorage.getItem('tinct:book3d-remote-off')).toBe('1')
  expect((await import('./book3dSwitch')).book3dRemoteOff()).toBe(true)
  expect(await ask(async () => Response.json({ book3d: 'on' }))).toBe(true)
  expect(localStorage.getItem('tinct:book3d-remote-off')).toBeNull()
})

it('an answer it cannot read is not known (the default holds), and changes nothing kept', async () => {
  localStorage.setItem('tinct:book3d-remote-off', '1')
  expect(await ask(async () => { throw new TypeError('offline') })).toBeNull()
  expect(await ask(async () => new Response('nope', { status: 503 }))).toBeNull()
  expect(await ask(async () => new Response('<html>', { status: 200 }))).toBeNull()
  expect(await ask(async () => Response.json({ book3d: 'maybe' }))).toBeNull()
  expect(localStorage.getItem('tinct:book3d-remote-off')).toBe('1')
})

it('does not wait more than three seconds', async () => {
  vi.useFakeTimers()
  const answer = ask(() => new Promise<Response>(() => {}))
  await vi.advanceTimersByTimeAsync(3001)
  expect(await answer).toBeNull()
})

it('is asked once a page', async () => {
  vi.resetModules()
  const fetcher = vi.fn(async () => Response.json({ book3d: 'on' }))
  vi.stubGlobal('fetch', fetcher)
  const { askBook3dSwitch } = await import('./book3dSwitch')
  await Promise.all([askBook3dSwitch(), askBook3dSwitch()])
  expect(fetcher).toHaveBeenCalledTimes(1)
  expect(fetcher).toHaveBeenCalledWith('/api/reader-switches', expect.objectContaining({ credentials: 'omit' }))
})
