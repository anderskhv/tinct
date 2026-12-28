import { describe, expect, it } from 'vitest'
import { chunkNarrationText, narrationTokens } from '../../narration/narrationCore'
import { notesStart, readAloudText, withoutNoteMarks } from './noteMarks'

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
  /** Same number of words, said without the marks. */
  const said = (chapter: string[]) => {
    const spoken = withoutNoteMarks(chapter)
    spoken.forEach((text, i) => expect(narrationTokens(text)).toHaveLength(narrationTokens(chapter[i]).length))
    return spoken.map(text => chunkNarrationText(text).map(chunk => chunk.text).join(' '))
  }
  it('raised digits stuck to a word are note numbers; exponents are read', () => {
    expect(said(['They lived in freedom,¹ there were a “truce”¹² and he said¹³. It was politics,¹⁴,¹⁵ in 1494¹⁶ and (they say)¹⁷ so.']))
      .toEqual(['They lived in freedom, there were a “truce” and he said. It was politics, in 1494 and (they say) so.'])
    const plain = ['It is 5 m² or 10¹⁸ of them, E = mc² over 3 cm³, (x + y)² and s⁻¹, sin² x.', '¹⁴C is dated.', 'So 𝐸² it is.']
    expect(withoutNoteMarks(plain)).toBe(plain)
  })
  it('bracketed note numbers, on a word or alone, are not read; years and intervals from nought are', () => {
    expect(said(['As shown[12] before.[3] It holds [4], they say [5–7]. And more [8, 9] here [1984] in [0, 1].', '[10]']))
      .toEqual(['As shown before. It holds, they say. And more here 1984 in 0, 1.', ''])
  })
  it('note symbols are not read; grades, sums and dates of death keep theirs', () => {
    expect(said(['The letter* was lost,† he wrote.‡ A line * of it.', '* See the letter.', '†Lost at sea.']))
      .toEqual(['The letter was lost, he wrote. A line of it.', 'See the letter.', 'Lost at sea.'])
    const plain = ['A C*-algebra, an A* and 2 * 3 is 6; Bohr †1962.', '* * *', 'See § 5 or §6.']
    expect(withoutNoteMarks(plain)).toBe(plain)
  })
  it('web addresses are not read, and the sentence still ends', () => {
    expect(said(['It is at https://example.org/a/b?c=1. The next one is www.example.com/x too.', 'https://example.org/']))
      .toEqual(['It is at. The next one is too.', ''])
  })
  it('characters no reader sees are not sent to the voice', () => {
    expect(said(['An in\u00ADvisible\u200B word, the \uFB01rst \uF0B7 of \uFFFC them.'])).toEqual(['An invisible word, the first of them.'])
  })
  it('a number after an abbreviation, a letter or a name is the text\'s own', () => {
    const plain = ['See A.1 and II.3 beside Gen.1 in it.', 'From phase1 to phaser2 of it.']
    expect(withoutNoteMarks(plain)).toBe(plain)
  })
  it('numbers on plain words that begin again on each page are found on every page', () => {
    expect(said(['The first1 and second2 and third3 of them.', 'The fourth1 and fifth2 and sixth3 of them.']))
      .toEqual(['The first and second and third of them.', 'The fourth and fifth and sixth of them.'])
  })
  it('a letter with a star is a note mark too', () => {
    expect(said(['It was provided for; *f strict laws and the nation. *b If so.'])).toEqual(['It was provided for; strict laws and the nation. If so.'])
  })
  it('a scan\'s misread note numbers are not read; the text\'s own signs are', () => {
    expect(said(['For riches are but sorts of power.!® So the nature of humanity.”° It burned.”6* There are truths.*? In Christ.2° So past,!® he said. It was a defeat.”? And teach.\'* them.']))
      .toEqual(['For riches are but sorts of power. So the nature of humanity.” It burned.” There are truths. In Christ. So past, he said. It was a defeat.” And teach.\' them.'])
    // A question after an abbreviation, a cry inside a question, a temperature, a trade mark.
    const plain = ['Did he say “Stop!”? It was 25° and 30°, by Acme® and others, at five a.m.? Yes!', 'What?! No!!']
    expect(withoutNoteMarks(plain)).toBe(plain)
    // One such sign alone is no reason to look for more.
    expect(said(['It was a defeat.? So it was.'])).toEqual(['It was a defeat.? So it was.'])
  })
  it('the notes gathered at a chapter\'s end are not read, and the chapter\'s own text is', () => {
    const chapter = ['So it ended.¹', 'And they went home.²', 'Notes', '1 The council\'s book, p. 4.', '* See also the letters.', '2 Ibid.']
    expect(said(chapter)).toEqual(['So it ended.', 'And they went home.', '', '', '', ''])
    expect(notesStart(chapter)).toBe(2)
    // The conversion knows where they begin, whatever a scan made of their numbers.
    const scanned = ['So it ended.', 'Notes', 'First Principles, p. 37.', '\' See the letters.']
    expect(notesStart(scanned)).toBe(4)
    expect(withoutNoteMarks(scanned, 1).map(text => narrationTokens(text).length)).toEqual(scanned.map(text => narrationTokens(text).length))
    expect(chunkNarrationText(withoutNoteMarks(scanned, 1)[2])).toEqual([])
    // A section of the text called Notes, and a chapter that is all notes.
    expect(said(['It began.', 'Notes', 'He kept notes all his life.', 'They filled a trunk.'])[2]).toBe('He kept notes all his life.')
    expect(said(['Notes', '1 The first.', '2 The second.'])[1]).toBe('1 The first.')
  })
  it('a section called Notes whose numbers answer to nothing in the text is the chapter\'s own', () => {
    const chapter = ['He began with a plan.', 'Notes', '1 Buy the paper and the ink.', '2 Write every morning.', '3 Read it aloud.']
    expect(notesStart(chapter)).toBe(5)
    expect(said(chapter)[2]).toBe('1 Buy the paper and the ink.')
    expect(readAloudText(chapter).quietFrom).toBeUndefined()
    // Marked in the text, in any of the ways print marks them, it is the notes.
    for (const text of ['A plan.1 A morning.2 A voice.3', 'A plan[1–3] of it.', 'A plan¹ and more² of it.']) expect(notesStart([text, ...chapter.slice(1)])).toBe(1)
  })
  it('the player is given the notes\' words and where they begin', () => {
    const chapter = ['So it ended.¹', 'And they went home.²', 'Notes', '1 The council\'s book, p. 4.', '2 Ibid.']
    expect(readAloudText(chapter)).toEqual({ paragraphs: ['So it ended.', 'And they went home.', 'Notes', '1 The council\'s book, p. 4.', '2 Ibid.'], quietFrom: 2 })
  })
})
