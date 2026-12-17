import { describe, expect, it } from 'vitest'
import { scrollReadFrame } from './motion'
import { ScrollBar, scrollReadReplay } from './scrollBar'

const times = (dur: number, n = 60) => Array.from({ length: n }, (_, i) => Math.round((i * dur) / (n - 1) * 1000) / 1000)

describe('Scroll mode top bar (delight.js S.scrollread)', () => {
  it('replaying the reference reading study through the bar gives its bar, controls and rise at 60 timestamps (1e-6)', () => {
    const path = (t: number) => scrollReadFrame(t).y
    for (const t of [...times(4800), 319, 320, 321, 440, 560, 2919, 2920, 2921, 3040, 3160]) {
      const ref = scrollReadFrame(t), got = scrollReadReplay(t, path)
      expect(Math.abs(got.y - ref.y), `y @${t}`).toBeLessThan(1e-6)
      expect(Math.abs(got.bar - ref.bar), `bar @${t}`).toBeLessThan(1e-6)
      expect(Math.abs(got.modes - ref.modes), `modes @${t}`).toBeLessThan(1e-6)
      expect(Math.abs(got.lift - ref.lift), `lift @${t}`).toBeLessThan(1e-6)
    }
  })
  it('ignores a trackpad\'s jitter (one-shot E6): small reversals while reading never flip the bar', () => {
    const bar = new ScrollBar('quiet')
    let y = 0, t = 0, flips = 0
    for (const dy of [14, 14, 14, 14, 14, 14]) { y += dy; t += 30; if (bar.sample(y, t)) flips++ }
    t += 700
    expect(bar.state).toBe('away')
    flips = 0
    for (let i = 0; i < 30; i++) { for (const dy of [22, 20, 18, -3, -4, -4, 20, 22, -3]) { y += dy; t += 24; if (bar.sample(y, t)) flips++ } t += 80 }
    expect(flips).toBe(0)
    for (let i = 0; i < 10; i++) { y -= 12; t += 40; bar.sample(y, t) }
    expect(bar.state).toBe('full')
    t += 700; y += 200; bar.sample(y, t)
    expect(bar.state).toBe('away')
  })
  it('a flip waits 500 ms after the last one', () => {
    const bar = new ScrollBar('quiet')
    bar.sample(0, 0); bar.sample(30, 10)
    expect(bar.state).toBe('away')
    bar.sample(0, 100)
    expect(bar.state).toBe('away')
    bar.sample(-5, 520)
    expect(bar.state).toBe('full')
  })
})
