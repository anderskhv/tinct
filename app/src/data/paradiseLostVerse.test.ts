import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { getBook } from './bookRegistry'
import { setsNewlineVerse, type EditionData } from '../types'
import { registerNewlineVerseLines, resetVerseLines, verseLineStarts } from '../lab/labVerseLines'

const edition = (key: string) => JSON.parse(readFileSync(resolve(__dirname, '../../public/data/editions', `paradise-lost-${key}.json`), 'utf8')) as EditionData

// Paradise Lost's original keeps Milton's lines (30 Nov 2026), as Gilgamesh does; the text is unchanged.
describe('Paradise Lost verse lines', () => {
  afterEach(() => resetVerseLines())

  it('sets the 1674 original as verse while it stays the book original; the other editions flow', () => {
    const editions = getBook('paradise-lost')!.editions
    const original = editions.find(item => item.key === 'original-en')!
    expect(original.style).toBe('original')
    expect(setsNewlineVerse(original)).toBe(true)
    expect(editions.filter(item => item.key !== 'original-en').some(setsNewlineVerse)).toBe(false)
  })

  it('starts a line at every newline of the opening, and nowhere else', () => {
    const paragraphs = edition('original-en').chapters.flatMap(chapter => chapter.paragraphs)
    registerNewlineVerseLines(paragraphs)
    const opening = paragraphs[0]
    const lines = opening.split('\n')
    expect(lines[0]).toBe('Of Man’s first disobedience, and the fruit')
    const starts = verseLineStarts(opening)!
    expect(starts.size).toBe(lines.length - 1)
    let words = 0
    const expected = lines.slice(0, -1).map(line => (words += line.split(/\s+/).filter(Boolean).length))
    expect([...starts].sort((a, b) => a - b)).toEqual(expected)
    // Every paragraph of the poem is lineated: none has a line long enough to read as prose.
    expect(paragraphs.filter(text => text.includes('\n') && !verseLineStarts(text))).toEqual([])
  })
})
