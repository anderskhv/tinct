import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { COMPANION_MODEL } from './companionModel'
import { CHAPTER_NOTES_MAX_TOKENS, CHAPTER_NOTES_SYSTEM, chapterNotesSystem, chapterNotesUserTurn, primerPassage } from './worker/routes/labChapterNotes'
import {
  PRIMER_V5_LENGTH_LINES,
  PRIMER_V5_SYSTEM,
  previousPrimerBlock,
  primerPositionFacts,
  primerV5Passage,
  primerV5Payload,
  primerV5System,
} from './worker/routes/labChapterNotesPrimerV5'

const chapter = (number: number, title: string, text = `Text of ${title}.`) => ({ number, title, paragraphs: [text] })
const novel = {
  chapters: [1, 2, 3, 4, 29, 30].map(n => ({ number: n, title: `${n < 29 ? 'Book One (1805)' : 'Book Two (1805)'} — Chapter ${n < 29 ? n : n - 28}` })),
}
const bible = {
  chapters: [1092, 1093, 1094, 1095, 1096, 1097, 1098].map(n => ({ number: n, title: n < 1098 ? `Galatians ${n - 1091}` : 'Ephesians 1' })),
  sections: [{ title: 'New Testament', sections: [{ title: 'Galatians', chapters: [1092, 1093, 1094, 1095, 1096, 1097] }, { title: 'Ephesians', chapters: [1098] }] }],
}
const play = {
  chapters: [1, 2, 3, 4, 5, 6].map(n => ({ number: n, title: `Scene ${n}` })),
  sections: [{ title: 'Act 1', chapters: [1, 2, 3] }, { title: 'Act 2', chapters: [4, 5, 6] }],
}

describe('primer v5 (draft): the prompt', () => {
  it('carries the proposal\'s beats, rules and JSON shape', () => {
    expect(PRIMER_V5_SYSTEM).toMatch(/^You write the primer a reader sees just before starting a chapter\./)
    expect(PRIMER_V5_SYSTEM).toContain('BEAT 1, "Why it\'s here" ("Why it opens this way" for a book\'s first chapter).')
    expect(PRIMER_V5_SYSTEM).toContain('BEAT 2, "In <book>".')
    expect(PRIMER_V5_SYSTEM).toContain('BEAT 3, "How it\'s built". Two to four parts, in order.')
    expect(PRIMER_V5_SYSTEM).toContain('BEAT 4, "Watch for".')
    expect(PRIMER_V5_SYSTEM).toContain('BEAT 5, "Words".')
    expect(PRIMER_V5_SYSTEM).toContain('Never use the verbs list, record, document, establish, detail, reveal, examine, explore or delve.')
    expect(PRIMER_V5_SYSTEM).toContain('English only: no word from any other language unless it is the term being glossed.')
    expect(PRIMER_V5_SYSTEM).toContain('Introduce every person, group or place on first mention')
    expect(PRIMER_V5_SYSTEM).toContain('Never say who leaves, what anyone asks for, decides, gets or learns, or how a scene ends.')
    expect(PRIMER_V5_SYSTEM).toContain('{"beats":[{"title":"Why it\'s here","text":"…"},{"title":"In …","text":"…"},{"title":"How it\'s built","text":"…"},{"title":"Watch for","text":"…"},{"title":"Words","text":"…"}]}')
    // v4's ban on motives is gone; invention is still banned.
    expect(PRIMER_V5_SYSTEM).not.toContain('Do not invent meaning, motives or symbolism')
    expect(PRIMER_V5_SYSTEM).toContain('Never invent a motive, a symbol or a fact.')
  })

  it('tells the model not to repeat the previous primer or restate the book after its first chapter', () => {
    expect(PRIMER_V5_SYSTEM).toContain('The reader has very likely read the previous chapter\'s primer. Restate what the book is only in its first chapter, or in the first chapter of a new book or part')
    expect(PRIMER_V5_SYSTEM).toContain('Never begin with the book\'s title or the words "This chapter".')
    expect(PRIMER_V5_SYSTEM).toContain('When a PREVIOUS PRIMER is given, do not repeat its points or its wording.')
  })

  it('adds one length line per setting, Detailed included', () => {
    expect(primerV5System('brief')).toBe(`${PRIMER_V5_SYSTEM}\n${PRIMER_V5_LENGTH_LINES.brief}`)
    expect(PRIMER_V5_LENGTH_LINES.brief).toContain('Three beats only: "Why it\'s here", "How it\'s built", "Watch for". Each one sentence; at most 25, 20 and 15 words.')
    expect(PRIMER_V5_LENGTH_LINES.standard).toContain('All five beats. Why at most 45 words; In at most 25; How it\'s built at most 30; Watch for at most 25; Words two or three terms.')
    expect(PRIMER_V5_LENGTH_LINES.detailed).toContain('All five beats. Why at most 65 words; In at most 40; How it\'s built at most 50; Watch for at most 40; Words up to five terms.')
    expect(primerV5System('detailed').endsWith(PRIMER_V5_LENGTH_LINES.detailed)).toBe(true)
  })
})

describe('primer v5 (draft): position facts', () => {
  it('a biblical book\'s chapter is placed in that book, and its first chapter opens the book', () => {
    const first = primerPositionFacts(bible, 1092, 'The Bible', 'bible')
    expect(first).toContain('- Chapter 1 of 6 in Galatians.')
    expect(first).toContain('It is the first chapter of Galatians: say what the book is and why it begins this way. Title the first beat "Why it opens this way".')
    const third = primerPositionFacts(bible, 1094, 'The Bible', 'bible')
    expect(third).toContain('- Chapter 3 of 6 in Galatians.')
    expect(third).toContain('do not restate what the book is')
    expect(third).not.toContain('in its part')
  })

  it('a novel without sections takes its part from the chapter titles ("Book One (1805) — Chapter 4")', () => {
    const facts = primerPositionFacts(novel, 4, 'War and Peace', 'war-and-peace')
    expect(facts).toContain('- Chapter 4 of 6 in War and Peace.')
    expect(facts).toContain('- Chapter 4 of 4 in its part, "Book One (1805)".')
    expect(facts).toContain('do not restate what the book is')
    const newPart = primerPositionFacts(novel, 29, 'War and Peace', 'war-and-peace')
    expect(newPart).toContain('It is the first chapter of a new part, "Book Two (1805)"')
  })

  it('a play\'s scene is placed in its act', () => {
    expect(primerPositionFacts(play, 4, 'Hamlet', 'hamlet')).toContain('- Chapter 1 of 3 in its part, "Act 2".')
    expect(primerPositionFacts(play, 4, 'Hamlet', 'hamlet')).toContain('first chapter of a new part, "Act 2"')
    expect(primerPositionFacts(play, 1, 'Hamlet', 'hamlet')).toContain('It is the first chapter of Hamlet')
  })

  it('a book with neither sections nor titled parts gives only its place in the book', () => {
    const plain = { chapters: [1, 2, 3].map(n => ({ number: n, title: `Section ${n}` })) }
    const facts = primerPositionFacts(plain, 3, 'The Manual', 'the-manual')
    expect(facts).toBe('POSITION:\n- Chapter 3 of 3 in The Manual.\n- It is not the first chapter of the book or of its part: do not restate what the book is. Open with what is specific to this chapter.')
  })
})

describe('primer v5 (draft): the request', () => {
  const sources = { previous: chapter(3, 'Book One (1805) — Chapter 3'), index: novel }
  const coming = chapter(4, 'Book One (1805) — Chapter 4')
  const book = { chapterNumber: 4, bookTitle: 'War and Peace', bookId: 'war-and-peace' }

  it('is v4\'s passage with POSITION after WHERE THIS CHAPTER SITS', () => {
    const v4 = primerPassage(sources, coming, book)
    const v5 = primerV5Passage(sources, coming, book)
    const [place, ...rest] = v4.split('\n\n')
    expect(v5.startsWith(`${place}\n\nPOSITION:\n`)).toBe(true)
    expect(v5.endsWith(rest.join('\n\n'))).toBe(true)
    expect(v5).not.toContain('PREVIOUS PRIMER')
  })

  it('sends the previous primer, when one is given, before the previous chapter', () => {
    const previousPrimer = [{ title: "Why it's here", text: 'An evening party gathers the families.' }, { title: 'Watch for', text: 'The hostess.' }]
    const v5 = primerV5Passage(sources, coming, book, previousPrimer)
    expect(v5).toContain(`${previousPrimerBlock(previousPrimer)}\n\nPREVIOUS CHAPTER (what the reader has read):`)
    expect(previousPrimerBlock(previousPrimer)).toBe('PREVIOUS PRIMER (the card the reader very likely saw before the previous chapter; do not repeat its points or wording):\nWhy it\'s here: An evening party gathers the families.\nWatch for: The hostess.')
    expect(primerV5Passage(sources, coming, book, [])).not.toContain('PREVIOUS PRIMER')
  })

  it('goes to production\'s model with production\'s output bound and effort; only the system prompt and passage differ', () => {
    const payload = primerV5Payload({ sources, chapter: coming, book, length: 'standard' })
    expect(payload).toMatchObject({ model: COMPANION_MODEL, max_tokens: CHAPTER_NOTES_MAX_TOKENS.primer, output_config: { effort: 'low' } })
    expect(payload.system).toBe(primerV5System('standard'))
    expect(payload.messages).toEqual([{ role: 'user', content: chapterNotesUserTurn('War and Peace', coming, primerV5Passage(sources, coming, book)) }])
    expect((payload.messages as Array<{ content: string }>)[0].content).toMatch(/^Location: War and Peace, Book One \(1805\) — Chapter 4\.\n\n/)
  })
})

describe('primer v5 (draft) is not live', () => {
  it('production still serves prompt v4', () => {
    expect(chapterNotesSystem('primer', { length: 'standard' })).toContain(CHAPTER_NOTES_SYSTEM.primer)
    expect(CHAPTER_NOTES_SYSTEM.primer).not.toContain('Why it\'s here')
  })

  it('no source file outside the eval and tests imports the v5 builder or the strict checks', () => {
    const files: string[] = []
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name)
        if (statSync(path).isDirectory()) walk(path)
        else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name)) files.push(path)
      }
    }
    walk(join(__dirname))
    const importers = files.filter(file => /labChapterNotesPrimerV5|primerCardChecks|primerEvalScores/.test(readFileSync(file, 'utf8').replace(/^\s*(?:\*|\/\/).*$/gm, '')))
      .map(file => file.slice(__dirname.length + 1))
      .filter(file => !['worker/routes/labChapterNotesPrimerV5.ts', 'primerCardChecks.ts', 'primerEvalScores.ts'].includes(file))
    expect(importers).toEqual([])
  })
})
