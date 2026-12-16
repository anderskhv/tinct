import { describe, expect, it } from 'vitest'
import { firstWords, lengthScore, namesWithoutIntroduction, runScore, trigramOverlap, wordCount } from './primerEvalScores'

const beats = (...pairs: Array<[string, string]>) => pairs.map(([title, text]) => ({ title, text }))

describe('primer eval scores: one card', () => {
  it('counts words and flags a beat over its length\'s limit', () => {
    expect(wordCount('Verses 1–5: a greeting — "not from men".')).toBe(7)
    const card = beats(["Why it's here", 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty twentyone twentytwo twentythree twentyfour twentyfive twentysix'], ["How it's built", 'a b c'], ['Watch for', 'd'])
    const score = lengthScore(card, 'v5', 'brief')
    expect(score.total).toBe(30)
    expect(score.over).toEqual(["Why it's here: 26 words, limit 25"])
    expect(lengthScore(card, 'v5', 'standard').over).toEqual([])
  })

  it('counts the Words terms against the length\'s range', () => {
    const one = beats(["Why it's here", 'a'], ['In X', 'b'], ["How it's built", 'c'], ['Watch for', 'd'], ['Words', '*tutor* a slave who minded a boy'])
    expect(lengthScore(one, 'v5', 'standard').terms).toEqual({ count: 1, outside: true })
    expect(lengthScore(one, 'v5', 'standard').over).toEqual(['Words: 1 terms, asked 2–3'])
    expect(lengthScore(one, 'v5', 'detailed').terms).toEqual({ count: 1, outside: false })
  })

  it('flags names whose first mention has no identifying phrase', () => {
    const card = beats(
      ["Why it's here", 'Tolstoy brings Prince Andrei, a young officer, into the party. Andrei is bored. Hélène leaves with Prince Vasili.'],
      ['Watch for', 'How Pierre, the awkward young man, looks at Princess Drubetskaya.'],
      ['Words', '*Kutuzov* a Russian general'],
    )
    expect(namesWithoutIntroduction(card, ['War and Peace', 'Leo Tolstoy'])).toEqual(['Hélène', 'Prince Vasili', 'Princess Drubetskaya'])
    expect(namesWithoutIntroduction(beats(['In War and Peace', 'War and Peace opens in July 1805.']), ['War and Peace'])).toEqual([])
  })
})

describe('primer eval scores: a run of consecutive chapters', () => {
  it('compares openings, neighbouring overlap and the premise phrase after the first chapter', () => {
    const why = (text: string) => beats(["Why it's here", text], ['Watch for', 'x'])
    const run = [
      { chapterNumber: 1, beats: why('War and Peace opens at one evening party in Petersburg, in July 1805.') },
      { chapterNumber: 2, beats: why('War and Peace opens at one evening party in Petersburg and adds guests.') },
      { chapterNumber: 3, beats: why('A new guest arrives, and the talk turns to Napoleon.') },
      { chapterNumber: 4, beats: null },
    ]
    const score = runScore(run, ['evening party', 'July 1805'])
    expect(score.sameOpenings).toEqual([{ chapters: [1, 2], words: 'war and peace' }])
    expect(score.overlaps[0]).toMatchObject({ chapters: [1, 2], over: true })
    expect(score.overlaps[1]).toMatchObject({ chapters: [2, 3], overlap: 0, over: false })
    expect(score.overlaps).toHaveLength(2)
    expect(score.premise).toEqual([{ chapterNumber: 2, phrase: 'evening party' }])
  })

  it('measures overlap as the share of the later beat\'s trigrams already in the earlier one', () => {
    expect(trigramOverlap('a b c d', 'a b c x y')).toBeCloseTo(1 / 3)
    expect(trigramOverlap('a b c', 'x y')).toBe(0)
    expect(firstWords('“Now,” the chapter turns')).toBe('now the chapter')
  })
})
