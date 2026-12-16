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
