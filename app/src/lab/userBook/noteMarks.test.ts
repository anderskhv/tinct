import { describe, expect, it } from 'vitest'
import { chunkNarrationText, narrationTokens } from '../../narration/narrationCore'
import { withoutNoteMarks } from './noteMarks'

describe('withoutNoteMarks', () => {
  it('leaves footnote numbers unspoken and every word in its place', () => {
    const chapter = [
      'They lived in freedom,1 there were three:2 the first a “truce without victors,”3 he said.4',
      'It was politics5 rather than principle6, as in 1494.7 The army of 1096 had 300 men and 3.5 tons.',
      'A last word on it.”8',
    ]
    const spoken = withoutNoteMarks(chapter)
    expect(spoken).toEqual([
      'They lived in freedom, there were three: the first a “truce without victors,” he said.',
      'It was politics rather than principle, as in 1494. The army of 1096 had 300 men and 3.5 tons.',
      'A last word on it.”',
    ])
    spoken.forEach((text, i) => expect(narrationTokens(text)).toHaveLength(narrationTokens(chapter[i]).length))
  })
  it('follows numbers that begin again on each page, and one note alone', () => {
    expect(withoutNoteMarks(['One thing.1 Another.2 A new page.1 Its second.2'])).toEqual(['One thing. Another. A new page. Its second.'])
    expect(withoutNoteMarks(['The only note.1'])).toEqual(['The only note.'])
  })
  it('keeps numbers that belong to the text, and hands back the same list', () => {
    const plain = ['See p.12 and vol.2, fig.3 or No.5; H2O, MP3, CO2, B12 and Covid19.', 'In 1914–1918, at 10:30, 3.5 per cent of 1,000 in John 3:16 (n. 4).', 'Run step1 then step2 then step3.', '42', '1 3 9']
    expect(withoutNoteMarks(plain)).toBe(plain)
  })
  it('says nothing for note numbers stranded on a line of their own', () => {
    const [line] = withoutNoteMarks(['25 26'])
    expect(narrationTokens(line)).toHaveLength(2)
    expect(chunkNarrationText(line)).toEqual([])
  })
})
