import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  isNewlineVerse,
  registerNewlineVerseLines,
  registerVerseLines,
  resetVerseLines,
  verseLineRanges,
  verseLineStarts,
  verseSpeakerWords,
  wordIndexAtOffset,
  type VerseLineSidecar,
} from './labVerseLines'
import { tokenizeHearingWords } from './labHearing'

const EDITIONS = resolve(__dirname, '../../public/data/editions')

function readJson<T>(name: string): T {
  return JSON.parse(readFileSync(resolve(EDITIONS, name), 'utf8')) as T
}

interface Edition {
  chapters: Array<{ number: number; paragraphs: string[] }>
}

const PLAYS = ['macbeth', 'hamlet'] as const

afterEach(resetVerseLines)

describe('wordIndexAtOffset', () => {
  it('counts the words before an offset', () => {
    const text = 'FIRST WITCH. When shall we three meet again? In thunder, lightning, or in rain?'
    expect(wordIndexAtOffset(text, 0)).toBe(0)
    expect(wordIndexAtOffset(text, 45)).toBe(8)
    expect(text.slice(45).startsWith('In thunder')).toBe(true)
  })
})

describe('registerVerseLines', () => {
  it('lineates a speech and leaves the speaker label on the first line', () => {
    const text = 'FIRST WITCH. When shall we three meet again? In thunder, lightning, or in rain?'
    registerVerseLines([text], { 0: [45] })
    expect([...verseLineStarts(text)!]).toEqual([8])
    expect(verseLineRanges(text, 0, 14)).toEqual([[0, 8], [8, 14]])
  })

  it('leaves prose alone', () => {
    registerVerseLines(['Here is a prose speech.'], {})
    expect(verseLineStarts('Here is a prose speech.')).toBeUndefined()
    expect(verseLineRanges('Here is a prose speech.', 0, 5)).toBeNull()
  })

  it('refuses an offset that does not land on a word boundary', () => {
    const text = 'FIRST WITCH. When shall we three meet again? In thunder.'
    registerVerseLines([text], { 0: [46] })
    expect(verseLineStarts(text)).toBeUndefined()
  })

  it('drops the lineation when one text is registered two different ways', () => {
    const text = 'One two three four'
    registerVerseLines([text], { 0: [8] })
    registerVerseLines([text], { 0: [4] })
    expect(verseLineStarts(text)).toBeUndefined()
  })

  it('splits a range that starts mid-line, as a page boundary does', () => {
    const text = 'FIRST WITCH. When shall we three meet again? In thunder, lightning, or in rain?'
    registerVerseLines([text], { 0: [45] })
    expect(verseLineRanges(text, 4, 14)).toEqual([[4, 8], [8, 14]])
  })
})

describe.each(PLAYS)('%s lineation sidecar', (bookId) => {
  const sidecar = readJson<VerseLineSidecar>(`${bookId}-lines.json`)
  const edition = readJson<Edition>(`${bookId}-original-en.json`)

  it('is built against the edition that is served', () => {
    expect(sidecar.bookId).toBe(bookId)
    expect(sidecar.edition).toBe('original-en')
  })

  it('reproduces every lineated paragraph byte for byte', () => {
    let lineated = 0
    for (const [number, paragraphs] of Object.entries(sidecar.chapters)) {
      const chapter = edition.chapters.find(item => item.number === Number(number))
      expect(chapter, `chapter ${number}`).toBeDefined()
      for (const [index, offsets] of Object.entries(paragraphs)) {
        const text = chapter!.paragraphs[Number(index)]
        expect(text, `${bookId} ch${number} p${index}`).toBeDefined()
        const pieces: string[] = []
        let previous = 0
        for (const offset of offsets) {
          pieces.push(text.slice(previous, offset - 1))
          previous = offset
        }
        pieces.push(text.slice(previous))
        // The whole point of a sidecar: removing the recovered breaks gives
        // back the served bytes, so cards, audio and positions cannot drift.
        expect(pieces.join(' ')).toBe(text)
        for (const piece of pieces) expect(piece.trim()).toBe(piece)
        lineated += 1
      }
    }
    expect(lineated).toBeGreaterThan(300)
  })

  it('breaks only between words, never inside one', () => {
    for (const [number, paragraphs] of Object.entries(sidecar.chapters)) {
      const chapter = edition.chapters.find(item => item.number === Number(number))!
      for (const [index, offsets] of Object.entries(paragraphs)) {
        const text = chapter.paragraphs[Number(index)]
        registerVerseLines(chapter.paragraphs, { [index]: offsets })
        const starts = verseLineStarts(text)
        expect(starts, `${bookId} ch${number} p${index}`).toBeDefined()
        const words = tokenizeHearingWords(text)
        for (const start of starts!) {
          expect(start).toBeGreaterThan(0)
          expect(start).toBeLessThan(words.length)
        }
      }
    }
  })

  it('never breaks a stage direction', () => {
    for (const [number, paragraphs] of Object.entries(sidecar.chapters)) {
      const chapter = edition.chapters.find(item => item.number === Number(number))!
      for (const index of Object.keys(paragraphs)) {
        const text = chapter.paragraphs[Number(index)]
        expect(text.startsWith('[') && text.endsWith(']')).toBe(false)
      }
    }
  })
})

describe('Hamlet prose', () => {
  it('leaves "What a piece of work is a man" unlineated', () => {
    const edition = readJson<Edition>('hamlet-original-en.json')
    const sidecar = readJson<VerseLineSidecar>('hamlet-lines.json')
    const found = edition.chapters.flatMap((chapter, chapterIndex) => chapter.paragraphs
      .map((text, index) => ({ chapter, chapterIndex, text, index }))
      .filter(item => item.text.includes('What a piece of work is man')))
    expect(found).toHaveLength(1)
    const { chapter, text, index } = found[0]
    expect(sidecar.chapters[String(chapter.number)]?.[String(index)]).toBeUndefined()
    registerVerseLines(chapter.paragraphs, sidecar.chapters[String(chapter.number)])
    expect(verseLineStarts(text)).toBeUndefined()
  })
})

describe('verse editions lineated by their own newlines', () => {
  afterEach(() => resetVerseLines())

  it('starts a line at the word after each newline, without touching the text', () => {
    const text = 'The man for wisdom’s various arts renown’d,\nLong exercised in woes, O Muse! resound;\nWho, when his arms'
    registerNewlineVerseLines([text])
    expect([...verseLineStarts(text)!]).toEqual([7, 14])
    expect(verseLineRanges(text, 0, 18)).toEqual([[0, 7], [7, 14], [14, 18]])
    expect(tokenizeHearingWords(text)).toHaveLength(18)
  })

  it('leaves a paragraph without newlines as prose', () => {
    const text = 'Telemachus in the assembly of the lords of Ithaca.'
    registerNewlineVerseLines([text])
    expect(verseLineStarts(text)).toBeUndefined()
  })

  it('keeps a long-lined prose argument flowing', () => {
    const text = `${'Telemachus with Pisistratus arriving at Sparta, is hospitably received by Menelaus. '.repeat(3)}\nIn the meantime the suitors consult to destroy Telemachus.`
    registerNewlineVerseLines([text])
    expect(verseLineStarts(text)).toBeUndefined()
  })

  it('lineates every Pope verse paragraph line for line', () => {
    const chapter = JSON.parse(readFileSync(resolve(__dirname, '../../public/data/editions-chapters/odyssey-verse-en/ch0001.json'), 'utf8')) as { paragraphs: string[] }
    registerNewlineVerseLines(chapter.paragraphs)
    expect(verseLineStarts(chapter.paragraphs[0])).toBeUndefined()
    for (const text of chapter.paragraphs.slice(1).filter(p => p.includes('\n'))) {
      const lines = text.split('\n').filter(line => line.trim()).length
      expect(verseLineStarts(text)!.size + 1).toBe(lines)
    }
  })
})

describe('verse told from a chapter\'s own line breaks', () => {
  // Every edition file in the library: what the rule makes of each, so a new verse book needs no flag and a wrapped
  // prose source is never cut into lines.
  const editions = readdirSync(EDITIONS)
    .filter(name => /-(?:original|modern|verse|[a-z]+)-[a-z]{2}\.json$/.test(name))
    .map(name => ({ name: name.replace('.json', ''), chapters: readJson<Partial<Edition>>(name).chapters ?? [] }))
  const verseChapters = new Map(editions.map(({ name, chapters }) =>
    [name, chapters.filter(chapter => isNewlineVerse(chapter.paragraphs)).map(chapter => chapter.number)] as const))

  it('finds the verse editions, whole, and one poem that is a chapter of a prose book', () => {
    const count = (name: string) => editions.find(edition => edition.name === name)!.chapters.length
    const found = [...verseChapters].filter(([, numbers]) => numbers.length)
    const whole = found.filter(([name, numbers]) => numbers.length === count(name)).map(([name]) => name)
    expect(whole).toEqual(expect.arrayContaining(['beowulf-modern-da', 'beowulf-modern-en', 'beowulf-original-en',
      'divine-comedy-original-en', 'gilgamesh-original-en', 'odyssey-verse-en', 'oresteia-original-en',
      'paradise-lost-original-en', 'sonnets-original-en', 'the-aeneid-original-en']))
    // Faust's one prose scene ("Trüber Tag. Feld") stays prose.
    expect(count('faust-part-1-original-de') - verseChapters.get('faust-part-1-original-de')!.length).toBe(1)
    expect(verseChapters.get('faust-part-1-original-de')).not.toContain(27)
    // Nietzsche's closing poem, "From the Heights".
    expect(verseChapters.get('beyond-good-and-evil-original-en')).toEqual([11])
  })

  it('leaves prose with its source\'s hard wraps, and novels with songs in them, flowing', () => {
    for (const name of ['odyssey-original-en', 'ulysses-original-en', 'alice-in-wonderland-original-en',
      'alice-in-wonderland-modern-en', 'grimms-fairy-tales-original-en', 'middlemarch-original-en',
      'jungle-book-original-en', 'divine-comedy-modern-en', 'antigone-modern-en']) {
      expect(verseChapters.get(name), name).toEqual([])
    }
  })

  it('sets every line of every verse chapter apart, and only at the text\'s own breaks', () => {
    for (const { name, chapters } of editions) {
      for (const number of verseChapters.get(name)!) {
        const { paragraphs } = chapters.find(chapter => chapter.number === number)!
        resetVerseLines()
        registerNewlineVerseLines(paragraphs)
        for (const text of paragraphs) {
          const starts = verseLineStarts(text)
          if (!starts) continue
          let words = 0
          const own = new Set(text.split('\n').map(line => (words += line.split(/\s+/).filter(Boolean).length)))
          for (const start of starts) expect(own.has(start), `${name} ${number}`).toBe(true)
        }
      }
    }
  })

  it('keeps a speaker on a line of their own as the label of the first line', () => {
    const text = 'CHORUS.\nTen livelong years have rolled away,\nSince the twin lords of sceptred sway,'
    registerNewlineVerseLines([text])
    expect([...verseLineStarts(text)!]).toEqual([7])
    expect(verseSpeakerWords(text)).toBe(1)
  })

  it('needs more than a stray break', () => {
    expect(isNewlineVerse(['Most respectfully,\nJohannes de silentio.'])).toBe(false)
    expect(isNewlineVerse([])).toBe(false)
  })
})
