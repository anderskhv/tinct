import './index'
import { afterEach, describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { bibleChapterLabel, bibleHeadLines, bibleTitleParts, BIBLE_SHORT_NAMES } from './bible'
import { ownHeadLines, ownHeadNumber, ownPdfSource } from './own'
import { difficultyDots } from './NrEditionPanel'
import { bibleBookOf, bibleFullTitle, opensBibleBook } from './halfTitle'
import { ownPhoneTitle } from './NrPdfPages'
import { readerEditionChoices } from '../../../social/readingLanguages'
import { nrComparePartners, nrEditionTitle } from './comparePartners'
import { clauseStarts, narrowByClause } from './crossClause'
import { isPoetryChapter, poetryLineKind, proseJoins, registerLoadedChapter, setPoetryAsLines } from '../../labPoetry'
import { readerTextFor } from '../../../i18n/readerCopy'

const en = readerTextFor('en')
const da = readerTextFor('da')

describe('the Bible in the new reader (N-57)', () => {
  it('splits a chapter title at its last space', () => {
    expect(bibleTitleParts('John 3')).toEqual({ book: 'John', number: 3 })
    expect(bibleTitleParts('1 Kings 3')).toEqual({ book: '1 Kings', number: 3 })
    expect(bibleTitleParts('Song of Songs 2')).toEqual({ book: 'Song of Songs', number: 2 })
    expect(bibleTitleParts('Preface')).toBeNull()
  })
  it('names a psalm in the singular in the bar and the pill, every other chapter as the edition titles it', () => {
    expect(bibleChapterLabel('Psalms 23', en)).toBe('Psalm 23')
    expect(bibleChapterLabel('John 3', en)).toBe('John 3')
  })
  it('heads a chapter with the biblical book over "Chapter n." ("Psalm n." in Psalms), the book\'s own words in any interface', () => {
    expect(bibleHeadLines('John 3', en)).toEqual({ book: 'John', unit: 'Chapter 3.', name: null })
    expect(bibleHeadLines('Psalms 23', da)).toEqual({ book: 'Psalms', unit: 'Psalm 23.', name: null })
  })
  it('has a short name for each translation the header shows', () => {
    expect(BIBLE_SHORT_NAMES['bsb-en']).toBe('Berean Standard')
    expect(Object.keys(BIBLE_SHORT_NAMES).sort()).toEqual(['bsb-en', 'kjv-en', 'web-en', 'webc-en'])
  })
})

it('opens Berean Proverbs 30 in prose without rewriting the source half-lines', () => {
  const text: string[] = JSON.parse(readFileSync(join(process.cwd(), 'public/data/editions-chapters/bible-bsb-en/ch0658.json'), 'utf8')).paragraphs
  const source = text.slice()
  registerLoadedChapter('bsb-en', text)
  expect(isPoetryChapter(text)).toBe(true)
  expect(proseJoins(text).slice(0, 7)).toEqual([false, true, true, true, true, true, true])
  expect(text.every((_, i) => poetryLineKind(text, i) === null)).toBe(true)
  expect(text).toEqual(source)
})

describe('poetry set as lines (rule 16.2)', () => {
  afterEach(() => setPoetryAsLines(false))
  const psalm = ['¹ A Psalm of David.', 'The LORD is my shepherd;', 'I shall not want.', '² He makes me lie down in green pastures;', 'He leads me beside quiet waters.']
  const prose = ['¹ In the beginning God created the heavens and the earth.', '² Now the earth was formless and void, and darkness was over the surface of the deep.']
  it('tells a poetry chapter from prose by its continuation lines', () => {
    registerLoadedChapter('bsb-en', psalm)
    registerLoadedChapter('bsb-en', prose)
    expect(isPoetryChapter(psalm)).toBe(true)
    expect(isPoetryChapter(prose)).toBe(false)
  })
  it('joins nothing in a poetry chapter with the switch on, and joins as production does with it off', () => {
    const lines = [...psalm]
    registerLoadedChapter('bsb-en', lines)
    setPoetryAsLines(false)
    expect(proseJoins(lines).some(Boolean)).toBe(true)
    expect(poetryLineKind(lines, 1)).toBeNull()
    setPoetryAsLines(true)
    expect(proseJoins(lines).some(Boolean)).toBe(false)
    expect(lines.map((_, i) => poetryLineKind(lines, i))).toEqual(['start', 'line', 'line', 'start', 'line'])
  })
})

describe('prose with quoted verse is not a poetry chapter (owner feedback 18 Dec)', () => {
  afterEach(() => setPoetryAsLines(false))
  const peter = JSON.parse(readFileSync(join(process.cwd(), 'public/data/editions-chapters/bible-bsb-en/ch1153.json'), 'utf8')).paragraphs as string[]
  const psalm = JSON.parse(readFileSync(join(process.cwd(), 'public/data/editions-chapters/bible-bsb-en/ch0501.json'), 'utf8')).paragraphs as string[]
  it('1 Peter 2 in the Berean is set as prose: no paragraph hangs under its verse number', () => {
    registerLoadedChapter('bsb-en', peter)
    setPoetryAsLines(true)
    expect(peter[1]).toContain('As you come to Him')
    expect(isPoetryChapter(peter)).toBe(false)
    expect(peter.map((_, i) => poetryLineKind(peter, i)).every(kind => kind === null)).toBe(true)
    expect(proseJoins(peter).some(Boolean)).toBe(true)
  })
  it('a psalm stays a poem, and a long prose paragraph inside a poetry chapter is an ordinary paragraph', () => {
    registerLoadedChapter('bsb-en', psalm)
    setPoetryAsLines(true)
    expect(isPoetryChapter(psalm)).toBe(true)
    const framed = ['¹ The word came:', 'Hear this,', 'you who listen,', '² and answer,', 'you who hear.',
      '³ ' + Array.from({ length: 24 }, () => 'word').join(' ') + '.', 'A last line of the poem that is longer,', 'and one more line of it besides,', 'and then the end of the whole poem.']
    registerLoadedChapter('bsb-en', framed)
    expect(isPoetryChapter(framed)).toBe(true)
    expect(poetryLineKind(framed, 5)).toBeNull()
    expect(poetryLineKind(framed, 6)).toBe('line')
    expect(poetryLineKind(framed, 3)).toBe('start')
  })
})

describe('a reader\'s own PDF (N-63)', () => {
  it('heads a named section "Chapter n." over its name, and leaves a numbered title as it is', () => {
    expect(ownHeadLines('Pages 1–20', 1, 'Essay', en)).toEqual({ book: 'Essay', unit: 'Pages 1–20', name: null })
    expect(ownHeadLines('The Gathering', 1, 'Symposium', en)).toEqual({ book: 'Symposium', unit: 'Chapter 1.', name: 'The Gathering.' })
    expect(ownHeadLines('Chapter 3 — The Spouter-Inn', 3, 'X', en)).toBeNull()
  })
  it('a title that is only the unit\'s word ("Chapter", a contents read without its numbers) is no subtitle', () => {
    expect(ownHeadLines('Chapter', 2, 'Novel', en)).toEqual({ book: 'Novel', unit: 'Chapter 2.', name: null })
    expect(ownHeadLines('Chapter.', 7, 'Novel', en)).toEqual({ book: 'Novel', unit: 'Chapter 7.', name: null })
    expect(ownHeadLines('PART', 3, 'Novel', en)).toEqual({ book: 'Novel', unit: 'Part 3.', name: null })
    // A name that begins with the word is a name.
    expect(ownHeadLines('Chapterhouse', 2, 'Novel', en)).toEqual({ book: 'Novel', unit: 'Chapter 2.', name: 'Chapterhouse.' })
  })
  it('front and back matter ("Dedication", "Preface", "Epilogue") is named alone, without a number', () => {
    expect(ownHeadLines('Dedication', 2, 'Novel', en)).toEqual({ book: 'Novel', unit: 'Dedication.', name: null })
    expect(ownHeadLines('Preface', 1, 'Novel', en)).toEqual({ book: 'Novel', unit: 'Preface.', name: null })
    expect(ownHeadLines('About the e-Book', 58, 'Novel', en)).toEqual({ book: 'Novel', unit: 'About the e-Book.', name: null })
    expect(ownHeadLines('A Preface to Gardens', 1, 'Novel', en)).toEqual({ book: 'Novel', unit: 'Chapter 1.', name: 'A Preface to Gardens.' })
  })
  it('chapters are numbered among those that are not front matter: the one after a dedication is chapter 1', () => {
    const chapters = [{ number: 1, title: 'Dedication' }, { number: 2, title: 'The Gathering' }, { number: 3, title: 'Preface' }, { number: 4, title: 'The Feast' }]
    expect(chapters.map(chapter => ownHeadNumber(chapters, chapter.number))).toEqual([1, 1, 2, 2])
    expect(ownHeadNumber([{ number: 1, title: 'One' }, { number: 2, title: 'Two' }], 2)).toBe(2)
  })
  it('names its source in the primer line\'s place, in the reader\'s language', () => {
    expect(ownPdfSource({ title: 'Symposium', author: 'Plato' }, en)).toBe('From your PDF · Plato, Symposium')
    expect(ownPdfSource({ title: 'Symposium', author: '' }, da)).toBe('Fra din PDF · Symposium')
    expect(ownPdfSource({ title: '' }, en)).toBeNull()
  })
})

describe('the edition panel (F295; rule 15.3)', () => {
  it('draws production\'s three levels as dots', () => {
    expect(difficultyDots('Easy')).toBe('●●○○○')
    expect(difficultyDots('Medium')).toBe('●●●○○')
    expect(difficultyDots('Hard')).toBe('●●●●○')
    expect(difficultyDots(undefined)).toBeNull()
  })
})

describe('a biblical book\'s half-title (N-58)', () => {
  const sections = [
    { title: 'Old Testament', sections: [{ title: 'The Prophets', sections: [{ title: 'Malachi', chapters: [926, 927, 928, 929] }] }] },
    { title: 'New Testament', sections: [{ title: 'The Gospels', sections: [{ title: 'Matthew', chapters: [930, 931, 932] }, { title: 'Mark', chapters: [958, 959] }] }] },
  ]
  it('finds the book, its chapter 1 and its chapter count in the sections tree', () => {
    expect(bibleBookOf(sections, 931)).toEqual({ name: 'Matthew', testament: 'The New Testament', chapters: 3, first: 930 })
    expect(bibleBookOf(sections, 959)).toEqual({ name: 'Mark', testament: null, chapters: 2, first: 958 })
    expect(bibleBookOf(sections, 5000)).toBeNull()
    expect(bibleBookOf(undefined, 930)).toBeNull()
  })
  it('opens only at the book\'s chapter 1', () => {
    expect(opensBibleBook(bibleBookOf(sections, 930), 930)).toBe(true)
    expect(opensBibleBook(bibleBookOf(sections, 931), 931)).toBe(false)
  })
  it('names a book in full, and no other', () => {
    expect(bibleFullTitle('Matthew')).toBe('The Gospel according to Matthew')
    expect(bibleFullTitle('Not a book')).toBeNull()
  })
  // Anders, 1 Jan 2027 ("1 yes"): the italic line only where it adds something beyond the book's name.
  it('shortens the books of Moses to their place among them', () => {
    expect(['Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy'].map(bibleFullTitle)).toEqual([
      'The First Book of Moses', 'The Second Book of Moses', 'The Third Book of Moses', 'The Fourth Book of Moses', 'The Fifth Book of Moses'])
  })
  it('keeps a line that names an author or a kind, cut to its core', () => {
    expect(bibleFullTitle('John')).toBe('The Gospel according to John')
    expect(bibleFullTitle('Romans')).toBe('The Epistle of Paul to the Romans')
    expect(bibleFullTitle('James')).toBe('The General Epistle of James')
    expect(bibleFullTitle('Acts')).toBe('The Acts of the Apostles')
    expect(bibleFullTitle('Revelation')).toBe('The Revelation of John')
    expect(bibleFullTitle('Lamentations')).toBe('The Lamentations of Jeremiah')
  })
  it('drops a line that only repeats the name', () => {
    for (const name of ['Ruth', 'Isaiah', '1 Samuel', '2 Kings', 'Psalms', 'Proverbs', 'Song of Solomon', 'Malachi']) expect(bibleFullTitle(name)).toBeNull()
  })
  it('gives every one of the 66 books a line that is not its name alone, or none', () => {
    const books = ['Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy', 'Joshua', 'Judges', 'Ruth', '1 Samuel', '2 Samuel', '1 Kings', '2 Kings',
      '1 Chronicles', '2 Chronicles', 'Ezra', 'Nehemiah', 'Esther', 'Job', 'Psalms', 'Proverbs', 'Ecclesiastes', 'Song of Solomon', 'Isaiah', 'Jeremiah',
      'Lamentations', 'Ezekiel', 'Daniel', 'Hosea', 'Joel', 'Amos', 'Obadiah', 'Jonah', 'Micah', 'Nahum', 'Habakkuk', 'Zephaniah', 'Haggai', 'Zechariah',
      'Malachi', 'Matthew', 'Mark', 'Luke', 'John', 'Acts', 'Romans', '1 Corinthians', '2 Corinthians', 'Galatians', 'Ephesians', 'Philippians',
      'Colossians', '1 Thessalonians', '2 Thessalonians', '1 Timothy', '2 Timothy', 'Titus', 'Philemon', 'Hebrews', 'James', '1 Peter', '2 Peter',
      '1 John', '2 John', '3 John', 'Jude', 'Revelation']
    expect(books).toHaveLength(66)
    const lines = books.map(bibleFullTitle)
    expect(lines.filter(Boolean)).toHaveLength(33)
    for (const line of lines) if (line) expect(line).not.toMatch(/^The Book of |, called /)
  })
  it('counts the chapters in both languages', () => {
    expect(en('nr.halfTitle.chapters', { n: 28 })).toBe('28 chapters')
    expect(da('nr.halfTitle.chapters', { n: 28 })).toBe('28 kapitler')
  })
})

describe('an own PDF\'s original pages (F333, F334)', () => {
  it('names a scan without its "(scan)" in the phone\'s bar', () => {
    expect(ownPhoneTitle('Survey 1911 (scan)')).toBe('Survey 1911')
    expect(ownPhoneTitle('Symposium')).toBe('Symposium')
  })
  it('says the rotate line in both languages', () => {
    expect(en('nr.pdf.rotate')).toBe('Turn your phone sideways to read the original PDF.')
  })
})

describe('Compare partners and edition names (the owner\'s rulings of 9 Dec 2026, items 10 and 11)', () => {
  const kierkegaard = [
    { key: 'modern-en', label: 'Modern English', style: 'modern', language: 'en', aligned: true },
    { key: 'original-da', label: 'Original (1843)', style: 'original', language: 'da', aligned: true },
    { key: 'modern-da', label: 'Moderne dansk', style: 'modern', language: 'da', aligned: true },
    { key: 'original-en', label: 'Original (English)', style: 'original', language: 'en', aligned: false },
  ]
  it('uses the profile before browser language, retains saved leaves and still checks alignment', () => {
    const choices = (languages: string[], browser: string[], partner?: string) =>
      readerEditionChoices(kierkegaard, languages, browser, 'modern-en', partner)
    expect(choices(['en'], ['da-DK']).map(e => e.key)).toEqual(['modern-en', 'original-en'])
    expect(choices([], ['da-DK'])).toEqual(kierkegaard)
    expect(choices([], ['en'], 'original-da').map(e => e.key)).toEqual(['modern-en', 'original-da', 'original-en'])
    expect(readerEditionChoices(kierkegaard, ['en'], [], 'modern-da')).toContain(kierkegaard[2])
    const { partners, unaligned } = nrComparePartners(choices(['en', 'da'], ['en']), 'modern-en', null)
    expect(partners.map(e => e.key)).toEqual(['original-da', 'modern-da'])
    expect(unaligned.map(e => e.key)).toEqual(['original-en'])
    expect(nrEditionTitle(kierkegaard[2], en)).toBe('Moderne dansk')
    expect(nrEditionTitle({ ...kierkegaard[2], label: 'Moderne Dansk' }, en)).toBe('Moderne dansk')
  })
  it('offers nothing when the edition read does not line up', () => {
    expect(nrComparePartners(kierkegaard, 'original-en', null).partners).toEqual([])
  })
  it('names editions in sentence case', () => {
    expect(nrEditionTitle(kierkegaard[0], en)).toBe('Modern English')
    expect(nrEditionTitle(kierkegaard[1], en)).toBe('Original · 1843 · Dansk')
    expect(nrEditionTitle({ key: 'butler-en', label: 'Butler (Prose, 1900)' }, en)).toBe('Butler · 1900')
  })
})

describe('a mark made in another edition, by clause (rule 15.9; F296, F297)', () => {
  const original = 'But look! here come more crowds, pacing straight for the water, and seemingly bound for a dive. Strange! Nothing will content them but the extremest limit of the land; loitering under the shady lee of yonder warehouses will not suffice.'
  const modern = 'But look! Here come more crowds, pacing straight for the water, seemingly bound for a dive. Strange! Nothing will satisfy them but the very outermost edge of the land; loitering in the shady lee of those warehouses over there won\'t do.'
  it('finds where each clause starts', () => {
    expect(clauseStarts('One. Two words; three').starts).toEqual([0, 1, 3])
  })
  it('lays the clause of the original on the same clause of the modern text', () => {
    const words = original.split(' ')
    const from = words.indexOf('Nothing'), to = words.indexOf('land;') + 1
    const modernWords = modern.split(' ')
    expect(narrowByClause(original, modern, from, to)).toEqual({ fromWord: modernWords.indexOf('Nothing'), toWord: modernWords.indexOf('land;') + 1 })
  })
  it('keeps the paragraph when the clauses do not line up', () => {
    expect(narrowByClause('One. Two.', 'One two three.', 0, 1)).toBeNull()
  })
})
