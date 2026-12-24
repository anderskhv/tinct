import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { tokenizeHearingWords } from './labHearing'
import { clampPlace, mapPlaceByVerse, nearestPlace, placeInText, repairPlaceByVerse } from './labVersePlace'

const psalm = (edition: string, chapter = 501) => (JSON.parse(readFileSync(resolve(__dirname, `../../public/data/editions-chapters/bible-${edition}/ch${String(chapter).padStart(4, '0')}.json`), 'utf8')) as { paragraphs: string[] }).paragraphs
const BSB = psalm('bsb-en'), KJV = psalm('kjv-en'), WEB = psalm('web-en')

/** The verse a place is in, and the word there. */
function verseAt(paragraphs: readonly string[], place: { paragraphIndex: number; wordIndex: number }) {
  let verse: string | null = null
  for (let p = 0; p <= place.paragraphIndex; p += 1) {
    tokenizeHearingWords(paragraphs[p]).forEach((word, w) => {
      if (p === place.paragraphIndex && w > place.wordIndex) return
      if (/^[¹²³⁴⁵⁶⁷⁸⁹⁰]+$/.test(word.text)) verse = word.text
    })
  }
  return { verse, word: tokenizeHearingWords(paragraphs[place.paragraphIndex])[place.wordIndex]?.text }
}

describe('Psalm 23 across Bible editions (read-through bug 4)', () => {
  it('the texts divide the Psalm differently', () => {
    expect(BSB.length).toBe(20)
    expect(KJV.length).toBe(2)
    expect(WEB.length).toBe(2)
  })

  it('BSB 9:3 is verse 4, and does not exist in the King James', () => {
    expect(verseAt(BSB, { paragraphIndex: 9, wordIndex: 3 })).toEqual({ verse: '⁴', word: 'no' })
    expect(placeInText(BSB, { paragraphIndex: 9, wordIndex: 3 })).toBe(true)
    expect(placeInText(KJV, { paragraphIndex: 9, wordIndex: 3 })).toBe(false)
  })

  it('BSB → KJV keeps verse 4, at the same words', () => {
    const place = mapPlaceByVerse(BSB, KJV, { paragraphIndex: 9, wordIndex: 3 })!
    expect(placeInText(KJV, place)).toBe(true)
    const at = verseAt(KJV, place)
    expect(at.verse).toBe('⁴')
    // "I will fear no evil" in the King James too.
    expect(['fear', 'no', 'evil:']).toContain(at.word)
  })

  it('BSB → KJV → WEB → BSB stays on verse 4, and the round trip comes home', () => {
    const start = { paragraphIndex: 9, wordIndex: 3 }
    const kjv = mapPlaceByVerse(BSB, KJV, start)!
    const web = mapPlaceByVerse(KJV, WEB, kjv)!
    const back = mapPlaceByVerse(WEB, BSB, web)!
    expect(verseAt(WEB, web).verse).toBe('⁴')
    expect(verseAt(BSB, back).verse).toBe('⁴')
    expect(back.paragraphIndex).toBe(9)
    expect(mapPlaceByVerse(KJV, BSB, mapPlaceByVerse(BSB, KJV, start)!)).toEqual(start)
  })

  it('every place of every verse lands in the same verse, in every direction', () => {
    const texts = { BSB, KJV, WEB }
    for (const [fromName, from] of Object.entries(texts)) for (const [toName, to] of Object.entries(texts)) {
      if (fromName === toName) continue
      from.forEach((paragraph, paragraphIndex) => tokenizeHearingWords(paragraph).forEach((_, wordIndex) => {
        const place = { paragraphIndex, wordIndex }
        const mapped = mapPlaceByVerse(from, to, place)
        expect(mapped, `${fromName} ${paragraphIndex}:${wordIndex} → ${toName}`).not.toBeNull()
        expect(placeInText(to, mapped!)).toBe(true)
        expect(verseAt(to, mapped!).verse, `${fromName} ${paragraphIndex}:${wordIndex} → ${toName}`).toBe(verseAt(from, place).verse)
      }))
    }
  })

  it('the start of the chapter stays the start', () => {
    expect(mapPlaceByVerse(BSB, KJV, { paragraphIndex: 0, wordIndex: 0 })).toEqual({ paragraphIndex: 0, wordIndex: 0 })
    expect(mapPlaceByVerse(KJV, BSB, { paragraphIndex: 0, wordIndex: 0 })).toEqual({ paragraphIndex: 0, wordIndex: 0 })
  })

  it('a verse the target lacks lands on the nearest verse before it', () => {
    const source = ['¹ one two', '² three four', '³ five six']
    const target = ['¹ uno dos ³ cinco seis']
    expect(verseAt(target, mapPlaceByVerse(source, target, { paragraphIndex: 1, wordIndex: 1 })!).verse).toBe('¹')
  })

  it('no verse numbers: nothing to carry by', () => {
    expect(mapPlaceByVerse(['one two'], ['uno dos'], { paragraphIndex: 0, wordIndex: 1 })).toBeNull()
    expect(mapPlaceByVerse(BSB, KJV, { paragraphIndex: 40, wordIndex: 0 })).toBeNull()
  })
})

describe('an invalid place already synced (read-through bug 4)', () => {
  it('KJV 9:3 (from the Berean Standard) reads as verse 4, not verse 1', () => {
    const repaired = repairPlaceByVerse(KJV, { paragraphIndex: 9, wordIndex: 3 }, [BSB, WEB])
    expect(placeInText(KJV, repaired)).toBe(true)
    expect(verseAt(KJV, repaired).verse).toBe('⁴')
  })

  it('BSB 0:39 (from the King James) reads as the verse 39 words into the King James', () => {
    const repaired = repairPlaceByVerse(BSB, { paragraphIndex: 0, wordIndex: 39 }, [KJV, WEB])
    expect(placeInText(BSB, repaired)).toBe(true)
    expect(verseAt(BSB, repaired).verse).toBe(verseAt(KJV, { paragraphIndex: 0, wordIndex: 39 }).verse)
  })

  it('a valid place is kept as it is', () => {
    expect(repairPlaceByVerse(BSB, { paragraphIndex: 9, wordIndex: 3 }, [KJV])).toEqual({ paragraphIndex: 9, wordIndex: 3 })
  })

  it('valid nowhere: a word past its paragraph stays in its paragraph, as the reader has always shown it', () => {
    expect(repairPlaceByVerse(['¹ one two'], { paragraphIndex: 0, wordIndex: 50 }, [['¹ uno dos']])).toEqual({ paragraphIndex: 0, wordIndex: 50 })
    expect(nearestPlace(KJV, { paragraphIndex: 0, wordIndex: 500 })).toEqual({ paragraphIndex: 0, wordIndex: 500 })
  })

  it('valid nowhere: a paragraph past the end opens at the nearest place that exists', () => {
    expect(repairPlaceByVerse(KJV, { paragraphIndex: 99, wordIndex: 3 }, [BSB])).toEqual({ paragraphIndex: 1, wordIndex: 3 })
    expect(clampPlace(BSB, { paragraphIndex: 0, wordIndex: 39 })).toEqual({ paragraphIndex: 0, wordIndex: tokenizeHearingWords(BSB[0]).length - 1 })
  })
})

describe('a Bible place is saved only where it exists (read-through bug 4)', () => {
  it('BSB 9:3 is not saved against the King James text, and is against the Berean Standard', async () => {
    const { biblePlaceWritable } = await import('./labVersePlace')
    expect(biblePlaceWritable({ bookId: 'bible', paragraphs: KJV }, { paragraphIndex: 9, wordIndex: 3 })).toBe(false)
    expect(biblePlaceWritable({ bookId: 'bible', paragraphs: BSB }, { paragraphIndex: 9, wordIndex: 3 })).toBe(true)
    // The phone's Compare reads the compare column's numbering.
    expect(biblePlaceWritable({ bookId: 'bible', paragraphs: KJV, compareParagraphs: BSB }, { paragraphIndex: 9, wordIndex: 3 })).toBe(true)
  })
  it('other books are not judged here', async () => {
    const { biblePlaceWritable } = await import('./labVersePlace')
    expect(biblePlaceWritable({ bookId: 'moby-dick', paragraphs: ['one'] }, { paragraphIndex: 9, wordIndex: 3 })).toBe(true)
  })
})
