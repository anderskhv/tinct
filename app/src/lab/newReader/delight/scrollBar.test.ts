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
  it('the page putting the held word back is not the reader scrolling: only the reader\'s own movement counts', () => {
    // E6 on CI, 17 Dec 2026: a line left the text above while the reader scrolled down; the reader moved its scroll
    // 32 px up to keep the words in place, 140 ms after a wheel, and the bar came back.
    const bar = new ScrollBar('quiet')
    bar.sample(1900, 0); bar.sample(1992, 600)
    expect(bar.state).toBe('away')
    bar.shift(-32)
    expect(bar.sample(1960, 1200)).toBe(false)
    expect(bar.state).toBe('away')
    // The same scroll event carries a wheel's 20 px too: those 20 px are the reader's.
    bar.shift(-32)
    bar.sample(1948, 1300)
    expect(bar.state).toBe('away')
    // And a real 32 px up still brings it back.
    bar.sample(1916, 1400)
    expect(bar.state).toBe('full')
  })
})
