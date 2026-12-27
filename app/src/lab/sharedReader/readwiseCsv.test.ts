import { expect, it } from 'vitest'
import { readwiseCsv, readwiseFilename, readwiseRows } from './readwiseCsv'
import type { LabHighlight } from '../labHighlights'

it('writes the columns Readwise reads, quoting commas, quotes and line breaks', () => {
  const at = Date.UTC(2026, 11, 26, 20, 5, 9)
  expect(readwiseCsv({ title: 'Report, final', author: 'A. Writer' }, [
    { text: 'He said "stop",\nthen left.', note: 'Why?', page: 12, at },
    { text: 'Plain', page: 13, at },
  ])).toBe('Highlight,Title,Author,Note,Location,Date\r\n'
    + '"He said ""stop"",\nthen left.","Report, final",A. Writer,Why?,12,2026-12-26 20:05:09\r\n'
    + 'Plain,"Report, final",A. Writer,,13,2026-12-26 20:05:09\r\n')
})
it('keeps a passage over two pages once, a note without a passage as its own entry, and says when there is nothing', () => {
  const csv = readwiseCsv({ title: 'T' }, [{ text: 'Two pages', page: 3, at: 7000 }, { text: 'Two pages', page: 4, at: 7000 }, { text: '', note: 'Margin thought', page: 5, at: 8000 }, { text: ' ', at: 1 }])!
  expect(csv.trim().split('\r\n').slice(1).map(line => line.split(',').slice(0, 5).join('|'))).toEqual(['Two pages|T|||3', 'Margin thought|T|||5'])
  expect(readwiseCsv({ title: 'T' }, [])).toBeNull()
  expect(readwiseFilename('A/B: c')).toBe('A B c readwise.csv')
})
it('lists a book in its own order, with no made-up location', () => {
  const mark = (id: string, chapterNumber: number, paragraphIndex: number, updatedAt: number) => ({ id, bookId: 'emma', editionKey: 'original-en', chapterNumber, paragraphIndex, endParagraphIndex: paragraphIndex, fromWord: 0, toWord: 2, color: 'gold', text: id, updatedAt }) as LabHighlight
  const rows = readwiseRows([mark('late', 2, 1, 1), mark('first', 1, 4, 3), mark('second', 1, 9, 2)], h => h.text ?? null)
  expect(rows.map(row => row.text)).toEqual(['first', 'second', 'late'])
  expect(rows.every(row => row.page === undefined)).toBe(true)
})
