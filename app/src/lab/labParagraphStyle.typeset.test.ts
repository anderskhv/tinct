import { describe, expect, it } from 'vitest'
import { isStageDirection, paragraphKindClass, sectionHeadings } from './labParagraphStyle'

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

describe('section headings in a book that records none', () => {
  const prose = 'The political consequences of such a social condition as this are easily deducible from what was said before.'
  const found = (...paragraphs: string[]) => (sectionHeadings(paragraphs) ?? []).flatMap((kind, index) => kind ? [paragraphs[index]] : [])
  it('finds the lines that stand over text of their own', () => {
    expect(found(prose, 'Limits Of The Township', prose, 'COMPLEMENTAL VERSES', 'The Pretensions of Poverty', prose, 'SONNET', prose, 'PART TWO'))
      .toEqual(['Limits Of The Township', 'COMPLEMENTAL VERSES', 'The Pretensions of Poverty', 'SONNET', 'PART TWO'])
  })
  it('leaves greetings, signatures, date lines, entrances and star lines', () => {
    expect(found('Dear Henry', prose, 'JULIE', prose, 'MOSCOW, OCTOBER 30, 1812', prose, 'Enter ORLANDO and ADAM', prose, '* * *', prose, 'R. Walton')).toEqual([])
    expect(sectionHeadings([prose, prose])).toBeUndefined()
  })
  it('sets a bracketed quotation as text, not as a stage direction', () => {
    expect(isStageDirection('[“Petrified with her misfortunes.”—Ovid, Met., vi. 304.]')).toBe(false)
    expect(isStageDirection('[Enter Francisco and Barnardo]')).toBe(true)
  })
})
