import { describe, expect, it } from 'vitest'
import { chapterAnnouncementText } from './chapterAnnouncement'

const say = (title: string, extra: { bookId?: string; language?: string; firstParagraph?: string } = {}) =>
  chapterAnnouncementText({ bookId: extra.bookId ?? 'moby-dick', chapters: [{ number: 1, title }], chapter: 1, language: extra.language, firstParagraph: extra.firstParagraph })

describe('chapterAnnouncementText', () => {
  it('says the number and the name', () => {
    expect(say('Chapter 1 — Loomings')).toBe('Chapter 1. Loomings.')
    expect(say('Act 3, Scene 4 — Another Room in the Castle')).toBe('Act 3, Scene 4. Another Room in the Castle.')
    expect(say('Act 1, Scene 1 — Elsinore. A Platform Before the Castle')).toBe('Act 1, Scene 1. Elsinore. A Platform Before the Castle.')
  })

  it('reads Roman numerals as numbers', () => {
    expect(say('CHAPTER XLII. THE WHITENESS OF THE WHALE')).toBe('Chapter 42. The Whiteness of the Whale.')
    expect(say('ACT III. SCENE II.')).toBe('Act 3, Scene 2.')
    expect(say('BOOK IV')).toBe('Book 4.')
    expect(say('XIV. THE OLD MAN')).toBe('Chapter 14. The Old Man.')
    expect(say('XIV.')).toBe('Chapter 14.')
    expect(say('Kapitel IX', { language: 'da' })).toBe('Kapitel 9.')
  })

  it('says only the number where the title just repeats it', () => {
    expect(say('Section 4')).toBe('Section 4.')
    expect(say('Chapter 7')).toBe('Chapter 7.')
    expect(say('Part 1, Chapter 3')).toBe('Part 1, Chapter 3.')
  })

  it('keeps the chapter’s own kind of name', () => {
    expect(say('Prologue')).toBe('Prologue.')
    expect(say('Prologue in Heaven')).toBe('Prologue in Heaven.')
    expect(say('Why?')).toBe('Why?')
    expect(say('»Det er barnet!«', { language: 'da' })).toBe('»Det er barnet!«')
  })

  it('says Danish labels in Danish', () => {
    expect(say('7 — Om vrede', { language: 'da' })).toBe('Kapitel 7. Om vrede.')
    expect(say('Kapitel 1 — Filosoffernes fordomme', { language: 'da' })).toBe('Kapitel 1. Filosoffernes fordomme.')
    expect(say('Nr. 1 — Generel indledning', { language: 'da' })).toBe('Nummer 1. Generel indledning.')
  })

  it('says "Number" for No.', () => {
    expect(say('No. 10 — The Same Subject Continued')).toBe('Number 10. The Same Subject Continued.')
  })

  it('says only the number where the text already begins with the title', () => {
    expect(say('Chapter 1 — Loomings', { firstParagraph: 'LOOMINGS. Call me Ishmael.' })).toBe('Chapter 1.')
    expect(say('Chapter 1 — Loomings', { firstParagraph: 'CHAPTER I. LOOMINGS. Call me Ishmael.' })).toBe('Chapter 1.')
    expect(say('Chapter 1 — Loomings', { firstParagraph: 'Call me Ishmael.' })).toBe('Chapter 1. Loomings.')
    // A name only, and the text says it: nothing is left to say.
    expect(say('Prologue', { firstParagraph: 'PROLOGUE\nThe stage is dark.' })).toBeNull()
    // A word that only starts like the name is not the name.
    expect(say('Chapter 5 — Breakfast', { firstParagraph: 'Breakfasts at the inn were long.' })).toBe('Chapter 5. Breakfast.')
  })

  it('says the Bible chapter’s own title, and only "Chapter 1." right after "Next book: Exodus."', () => {
    const chapters = [{ number: 50, title: 'Genesis 50' }, { number: 51, title: 'Exodus 1' }, { number: 52, title: 'Exodus 2' }]
    // Jumped to straight: the title.
    expect(chapterAnnouncementText({ bookId: 'bible', chapters, chapter: 51 })).toBe('Exodus 1.')
    expect(chapterAnnouncementText({ bookId: 'bible', chapters, chapter: 52 })).toBe('Exodus 2.')
    expect(chapterAnnouncementText({ bookId: 'bible', chapters: [{ number: 1, title: '1 Kings 3' }], chapter: 1 })).toBe('1 Kings 3.')
    // After the between-books line.
    expect(chapterAnnouncementText({ bookId: 'bible', chapters, chapter: 51, afterBookTransition: true })).toBe('Chapter 1.')
    // No such line leads into a chapter inside a book: the title stays.
    expect(chapterAnnouncementText({ bookId: 'bible', chapters, chapter: 52, afterBookTransition: true })).toBe('Exodus 2.')
  })

  it('says only the number in The Manual', () => {
    expect(say('Section 4', { bookId: 'the-manual' })).toBe('Section 4.')
    expect(say('Section 4 — On Freedom', { bookId: 'the-manual' })).toBe('Section 4.')
    expect(say('Afsnit 4', { bookId: 'the-manual', language: 'da' })).toBe('Afsnit 4.')
  })

  it('says nothing for a chapter that is not in the list or has no title', () => {
    expect(chapterAnnouncementText({ bookId: 'x', chapters: [{ number: 1, title: 'Chapter 1' }], chapter: 2 })).toBeNull()
    expect(chapterAnnouncementText({ bookId: 'x', chapters: [{ number: 1, title: '' }], chapter: 1 })).toBeNull()
    expect(chapterAnnouncementText({ bookId: 'x', chapters: [{ number: 1 }], chapter: 1 })).toBeNull()
  })

  it('keeps a long name out: only the number is said', () => {
    const long = `Book 1, Chapter 1 — ${'The State of Greece from the earliest Times '.repeat(8)}`
    expect(say(long)).toBe('Book 1, Chapter 1.')
    expect(say(`Seventeenth Book — ${'Odysseus goes to the city '.repeat(12)}`)).toBe('Seventeenth Book.')
  })
})
