import { describe, expect, it } from 'vitest'
import { isStageDirection, paragraphKindClass } from './labParagraphStyle'

describe('typesetting classes of set-apart lines (books audit R2, R4)', () => {
  it('marks a whole-paragraph stage direction', () => {
    expect(isStageDirection('[Enter Francisco and Barnardo.]')).toBe(true)
    expect(isStageDirection('_[Exit.]_')).toBe(true)
    expect(isStageDirection('[Enter Francisco] You come most carefully upon your hour.')).toBe(false)
    expect(paragraphKindClass('[Enter Francisco, at his post.]')).toBe(' is-stage-direction')
  })
  it('marks a short heading-like line in a book that records no kinds, so it is not justified', () => {
    expect(paragraphKindClass('THE TRAGICAL HISTORY OF DOCTOR FAUSTUS')).toBe(' is-loose-heading')
    expect(paragraphKindClass('Whose heart was hot and heavy as he walked home that night, thinking it over.')).toBe('')
  })
})

describe('a line of stars', () => {
  it('is a break of its own, never a heading', () => {
    for (const line of ['* * *', '***', '•', '⁂', '* * * * * * *']) expect(paragraphKindClass(line)).toBe(' is-star-break')
    for (const line of ['* A note on the text', '...', '—']) expect(paragraphKindClass(line)).not.toContain('is-star-break')
  })
})
