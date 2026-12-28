import { expect, it } from 'vitest'
import { pdfReadingEdition } from './pdfReadingEdition'
import type { UserBookEdition } from './userEdition'

it('raises the note numbers of text read from page images, and keeps its words and its list of notes', () => {
  const paragraphs = ['It is the wish of sailors.16 For in 1651 he wrote.', 'Of the surrounding water.17 The past,18 but not all 19 of it.', 'Notes', '16. Marlow, Letters, 139.']
  const edition = { format: 'tinct-user-edition-v1', converter: 2, source: 'ocr', title: '', author: '', language: 'en', droppedImages: 0, chapters: [{ number: 1, title: 'Pages 1–20', paragraphs, pages: [8, 8, 27, 27] }] } as UserBookEdition
  const shown = pdfReadingEdition(edition).chapters[0].paragraphs
  expect(shown).toEqual(['It is the wish of sailors.¹⁶ For in 1651 he wrote.', 'Of the surrounding water.¹⁷ The past,¹⁸ but not all 19 of it.', 'Notes', '16. Marlow, Letters, 139.'])
  expect(edition.chapters[0].paragraphs).toBe(paragraphs)
})
