// @vitest-environment node

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { bibleReferencePlace, bibleVerses, type BibleReference } from './NrBibleSearch'

const text = (edition: string) => JSON.parse(readFileSync(`public/data/editions/${edition}.json`, 'utf8')) as { chapters: Array<{ number: number; title: string; paragraphs: string[] }> }
const reference = (chapter: number, verse: number | null): BibleReference => ({ book: '', group: '', testament: '', chapters: [chapter], at: 0, verse })
const superscript = (n: number) => [...String(n)].map(digit => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(digit)]).join('')

describe('a Bible reference opens its verse (AND-7)', () => {
  it.each(['bible-bsb-en', 'bible-kjv-en', 'bible-web-en'])('%s: every numbered verse is found at its own number', edition => {
    const wrong: string[] = []
    let checked = 0
    for (const chapter of text(edition).chapters) for (const verse of bibleVerses(chapter.paragraphs)) {
      const printed = /^[⁰¹²³⁴⁵⁶⁷⁸⁹]+/.exec(verse.text)?.[0]
      if (!printed) continue
      const n = Number([...printed].map(digit => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(digit)).join(''))
      const place = bibleReferencePlace(reference(chapter.number, n), chapter.paragraphs)
      const word = place && chapter.paragraphs[place.paragraphIndex].split(/\s+/)[place.wordIndex]
      checked += 1
      if (!word?.includes(superscript(n))) wrong.push(`${chapter.title}:${n} → ${word}`)
    }
    expect(checked).toBeGreaterThan(30000)
    expect(wrong).toEqual([])
  }, 60_000)
  it('a verse the edition leaves out, or no verse at all, opens the chapter', () => {
    expect(bibleReferencePlace(reference(1, 4), ['¹ One. ² Two. ³ Three. ⁵ Five.'])).toBeNull()
    expect(bibleReferencePlace(reference(1, 5), ['A Psalm.', '¹ One. ² Two. ³ Three. ⁵ Five.'])).toEqual({ chapterNumber: 1, paragraphIndex: 1, wordIndex: 6 })
    expect(bibleReferencePlace(reference(1, null), ['¹ One.'])).toBeNull()
  })
})
