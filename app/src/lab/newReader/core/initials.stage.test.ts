import { describe, expect, it } from 'vitest'
import { initialLetter, isStageLine } from './initials'

describe('the initial skips a play\'s stage directions and speaker labels (owner ruling 11 Dec 2026)', () => {
  it('draws no initial on a stage direction', () => {
    expect(initialLetter('[Enter Chorus.]')).toBeNull()
    expect(initialLetter('[Roderigo og Iago træder ind.]')).toBeNull()
    expect(initialLetter('Enter ROMEO.')).toBeNull()
    expect(initialLetter('(Aside.)')).toBeNull()
  })
  it('draws no initial on a speaker label', () => {
    expect(initialLetter('SOCRATES. Why have you come at this hour, Crito?')).toBeNull()
    expect(initialLetter('FIRST CITIZEN.')).toBeNull()
    expect(initialLetter('KORET. (Strofe 1)')).toBeNull()
    expect(initialLetter('APOLLODOROS: Ja, ven')).toBeNull()
  })
  it('keeps the initial on prose and verse', () => {
    expect(initialLetter('Call me Ishmael. Some years ago')).toBe('C')
    expect(initialLetter('IT was the best of times')).toBe('I')
    expect(initialLetter('“Well, Prince, so Genoa and Lucca')).toBe('W')
    expect(initialLetter('MRS. Rachel Lynde lived just where')).toBe('M')
    expect(initialLetter('¹ <<A Psalm by David.>> Yahweh is my shepherd')).toBe('A')
    expect(initialLetter('I. The first part')).toBe('I')
    expect(isStageLine('Two households, both alike in dignity,')).toBe(false)
  })
})

describe('no initial on a set-apart first paragraph (owner round, 16 Dec 2026; books audit R3)', () => {
  it('skips a short all-capitals or title-cased heading line', () => {
    expect(initialLetter("A DOLL'S HOUSE")).toBeNull()
    expect(initialLetter('THE TRAGICAL HISTORY OF DOCTOR FAUSTUS')).toBeNull()
  })
  it('keeps numbered sonnet labels plain without suppressing running prose', () => {
    expect(initialLetter('Sonnet 1')).toBeNull()
    expect(initialLetter('Sonnet 153')).toBeNull()
    expect(initialLetter('Sonet 18')).toBeNull()
    expect(initialLetter('Sonnet 18 is often quoted.')).toBe('S')
  })
  it('skips the Project Gutenberg boilerplate', () => {
    expect(initialLetter('The Project Gutenberg eBook of Poems by John Keats')).toBeNull()
  })
  it('still draws an initial for running prose', () => {
    expect(initialLetter('Call me Ishmael. Some years ago—never mind how long precisely.')).toBe('C')
    expect(initialLetter('In the beginning God created the heavens and the earth.')).toBe('I')
  })
})
