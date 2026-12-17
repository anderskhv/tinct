import { describe, expect, it } from 'vitest'
import { cutTitleText } from './NrHeader'

/** A box that holds `chars` characters, as the canvas would measure them. */
const box = (chars: number) => (candidate: string) => candidate.length <= chars

describe('cutTitleText (owner ruling, Anders, 16 Dec 2026: never a lone article and "…")', () => {
  it('cuts a title with no leading article to the longest start that fits', () => {
    expect(cutTitleText('Great Expectations', box(10))).toBe('Great Exp…')
  })
  it('keeps the first meaningful word after a leading "The"', () => {
    expect(cutTitleText('The Brothers Karamazov', box(5))).toBe('Brothers…')
    expect(cutTitleText('The Brothers Karamazov', box(9))).toBe('Brothers…')
    expect(cutTitleText('The Divine Comedy', box(5))).toBe('Divine…')
    expect(cutTitleText('The Bible', box(5))).toBe('Bible…')
  })
  it('keeps the article when the first word fits beside it', () => {
    expect(cutTitleText('The Brothers Karamazov', box(15))).toBe('The Brothers K…')
  })
  it('keeps the first meaningful word after a leading "A"', () => {
    expect(cutTitleText('A Vindication of the Rights of Woman', box(4))).toBe('Vindication…')
  })
  it('never ends on a lone article or a cut inside the first word', () => {
    for (const title of ['The Bible', 'The Brothers Karamazov', 'A Vindication of the Rights of Woman', 'An Enemy of the People', 'The Divine Comedy']) {
      for (let chars = 2; chars < 30; chars++) {
        const cut = cutTitleText(title, box(chars))
        expect(cut).not.toMatch(/^(the|a|an)…$/i)
        expect(cut).not.toMatch(/^(the|a|an) \S{0,3}…$/i)
      }
    }
  })
})
