import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
import { BOOKS } from '../../../../data/bookRegistry'
import { readerTextFor } from '../../../../i18n/readerCopy'
import { houseStyleChapters } from '../../../labChapterTitles'
import { chapterHeadLines, chapterParts, headerChapterLabel, phonePillLabel, repeatsNumber } from '../../core/text'
import { ownHeadLines } from '../own'
import { edgeChapterLabel, edgeHeadLines } from './heads'

const en = readerTextFor('en')
/** What the page and the phone's bar say for a library chapter, as LabApp.tsx puts them together. */
const head = (title: string, number: number) => { const { unit, name } = edgeHeadLines(title, number, '') ?? chapterHeadLines(title); return name ? `${unit} / ${name}` : unit }
const bar = (title: string, number: number) => { const pill = phonePillLabel(headerChapterLabel(edgeChapterLabel(title, number))); return pill.number ? `${pill.number} · ${pill.name}` : pill.name }

describe('a title that only repeats its chapter\'s number (Anders, 28 Dec 2026: "CHAPTER 4." over "Section 4.")', () => {
  it.each([['Section 4', 4], ['Afsnit 4', 4], ['Tavle IV', 4], ['Fjerde Bog', 4], ['Fourth Book', 4], ['Letter 4', 4], ['Canto IV', 4], ['Book IV.', 4], ['4', 4], ['IV', 4]])('%s as chapter %i stands alone', (title, number) => {
    expect(repeatsNumber(title, number)).toBe(true)
    expect(head(title, number).replace(/\.$/, '')).toBe(title.replace(/\.$/, ''))
    expect(bar(title, number)).toBe(title)
    expect(ownHeadLines(title, number, 'Mine', en)).toBeNull()
  })

  it('takes the number line off a title that brings its own', () => {
    for (const title of ['Chapter 4 — Section 4', 'Chapter 4. Section 4', 'Kapitel 4 — Afsnit 4']) {
      expect(chapterParts(title).name).toBeNull()
      expect(head(title, 4)).toMatch(/^(Section|Afsnit) 4\.$/)
      expect(bar(title, 4)).toMatch(/^(Section|Afsnit) 4$/)
    }
  })

  it.each([
    ['Chapter 4 — Loomings', 4, 'Chapter 4. / Loomings.', '4 · Loomings'], ['A Case of Identity', 3, 'Chapter 3. / A Case of Identity.', '3 · A Case of Identity'],
    ['Section 4', 8, 'Chapter 8. / Section 4.', '8 · Section 4'], ['First Episode', 3, 'Chapter 3. / First Episode.', '3 · First Episode'],
    ['Inferno, Canto 4', 4, 'Chapter 4. / Inferno, Canto 4.', '4 · Inferno, Canto 4'], ['May 4', 4, 'Chapter 4. / May 4.', '4 · May 4'], ['Mix', 1009, 'Chapter 1009. / Mix.', '1009 · Mix'],
  ])('%s as chapter %i keeps both', (title, number, page, pill) => {
    expect(head(title, number)).toBe(page)
    expect(bar(title, number)).toBe(pill)
  })

  it('in the library changes these editions and no other', () => {
    const changed: Record<string, string> = {}
    for (const book of BOOKS) for (const edition of book.editions) {
      if (book.id === 'bible') continue
      const name = `${book.id}-${edition.key}`, sharded = `public/data/editions-chapters/${name}/manifest.json`
      const { chapters } = JSON.parse(fs.readFileSync(fs.existsSync(sharded) ? sharded : `public/data/editions/${name}.json`, 'utf8')) as { chapters: Array<{ number: number; title: string }> }
      const shown = houseStyleChapters(chapters.map(({ number, title }) => ({ number, title })), edition.language)
      const alone = shown.filter(({ number, title }) => !/^(chapter|kapitel|book|bog|letter|brev|act|part|canto|scene|volume)\b/i.test(title) && !/^\d+$/.test(title) && repeatsNumber(title, number))
      if (alone.length) changed[name] = `${alone.length} of ${shown.length}: ${head(alone[0].title, alone[0].number)}`
    }
    expect(changed).toMatchInlineSnapshot(`
      {
        "gilgamesh-modern-da": "12 of 12: Tavle I.",
        "gilgamesh-modern-en": "12 of 12: Tablet 1.",
        "gilgamesh-original-en": "12 of 12: Tablet 1.",
        "paradise-lost-modern-da": "12 of 12: Første Bog.",
        "the-manual-modern-da": "52 of 52: Afsnit 1.",
        "the-manual-modern-en": "52 of 52: Section 1.",
        "the-manual-original-en": "52 of 52: Section 1.",
      }
    `)
  })
})
