// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest'
import { manualClock, play, resetClockForTests } from './clock'

afterEach(resetClockForTests)

it('does nothing without ?animClock=manual; with it, frames are set exactly by __tinctAnim', async () => {
  expect(manualClock('')).toBe(false)
  expect(window.__tinctAnim).toBeUndefined()
  resetClockForTests()
  expect(manualClock('?animClock=manual')).toBe(true)
  const seen: number[] = []
  const { done } = play('open', { dur: 5200, frame: (t) => seen.push(t) })
  await done
  expect(window.__tinctAnim!.names()).toEqual(['open'])
  expect(window.__tinctAnim!.frame('open', 1234.5)).toBe(true)
  expect(window.__tinctAnim!.dur('open')).toBe(5200)
  expect(seen).toEqual([0, 1234.5])
  expect(window.__tinctAnim!.frame('nope', 1)).toBe(false)
})

it('reduced motion renders the last frame at once', async () => {
  resetClockForTests(); manualClock('')
  const seen: number[] = []
  await play('x', { dur: 200, frame: (t) => seen.push(t) }, { reducedMotion: true }).done
  expect(seen).toEqual([200])
})
