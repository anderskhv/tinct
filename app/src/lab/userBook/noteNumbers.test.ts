import { describe, expect, it } from 'vitest'
import { withRaisedNoteNumbers } from './noteNumbers'

describe('footnote numbers on the page', () => {
  it('are raised, and every word stays in its place', () => {
    const chapter = ['They lived in freedom,1 there were three:2 a “truce without victors,”3 he said.4', 'It was politics5 rather than principle6, as in 1494.7 The army of 1096 had 300 men and 3.5 tons.']
    const set = withRaisedNoteNumbers(chapter)
    expect(set).toEqual(['They lived in freedom,¹ there were three:² a “truce without victors,”³ he said.⁴', 'It was politics⁵ rather than principle⁶, as in 1494.⁷ The army of 1096 had 300 men and 3.5 tons.'])
    set.forEach((text, i) => expect(text.split(/\s+/)).toHaveLength(chapter[i].split(/\s+/).length))
  })
  it('are raised after dots that stand for words left out, not in a decimal', () => {
    expect(withRaisedNoteNumbers(['It was so.80 Has it been the case ...?81 It has.82 Or the case …83 of .5 and ...', 'So.84'])).toEqual(['It was so.⁸⁰ Has it been the case ...?⁸¹ It has.⁸² Or the case …⁸³ of .5 and ...', 'So.⁸⁴'])
  })
  it('follow numbers that begin again on each page', () => {
    expect(withRaisedNoteNumbers(['One.1 Two.2 A new page.1 Its second.2'])).toEqual(['One.¹ Two.² A new page.¹ Its second.²'])
  })
  it('leave numbers that belong to the text', () => {
    const plain = ['See p.12 and vol.2, fig.3 or No.5; H2O, MP3, CO2, B12 and Covid19.', '1914–1918, at 10:30, 3.5 per cent of 1,000 in John 3:16 (n. 4).', 'Run step1 then step2 then step3.', '1. A. Writer, Some Book (London, 1901), p. 11.']
    expect(withRaisedNoteNumbers(plain)).toBe(plain)
  })
})
