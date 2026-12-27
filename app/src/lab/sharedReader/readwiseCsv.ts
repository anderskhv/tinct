import type { LabHighlight } from '../labHighlights'
import { compareHighlightsInBookOrder, highlightCreatedAt } from '../labHighlightOrder'

/**
 * A book's highlights and notes as the CSV file Readwise imports (readwise.io/import_bulk; Anders, 26 Dec 2026).
 * Only `Highlight` is required there. `Location` is a whole number: a PDF's page; a book without pages leaves it empty
 * and Readwise keeps the file's order. `Date` is read as UTC. AI answers are not the reader's highlights, so they stay
 * in the Notebook's Markdown file. Made on the device; nothing is sent anywhere.
 */
export interface ReadwiseRow { text: string; note?: string; page?: number | null; at: number }

const COLUMNS = ['Highlight', 'Title', 'Author', 'Note', 'Location', 'Date']
const cell = (value: string) => /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
const utc = (at: number) => Number.isFinite(at) && at > 0 ? new Date(at).toISOString().slice(0, 19).replace('T', ' ') : ''

/** The file, or null when there is nothing of the reader's own to export. */
export function readwiseCsv(book: { title: string; author?: string }, rows: ReadwiseRow[]): string | null {
  const seen = new Set<string>(), lines: string[] = []
  for (const row of rows) {
    const text = row.text.trim(), note = row.note?.trim() ?? ''
    // A note with no passage (a margin or chapter note) is its own entry: Readwise has no note without a highlight.
    const highlight = text || note
    if (!highlight) continue
    // A PDF passage over two pages is kept once per page, with the same words and moment.
    const key = JSON.stringify([highlight, row.at])
    if (seen.has(key)) continue
    seen.add(key)
    lines.push([highlight, book.title.trim(), book.author?.trim() ?? '', text ? note : '', row.page ? String(row.page) : '', utc(row.at)].map(cell).join(','))
  }
  return lines.length ? [COLUMNS.join(','), ...lines].join('\r\n') + '\r\n' : null
}

/** A book's marks in book order, as rows. */
export function readwiseRows(marks: LabHighlight[], quote: (highlight: LabHighlight) => string | null, chapterPlace?: (chapter: number) => number): ReadwiseRow[] {
  return [...marks].sort(compareHighlightsInBookOrder(chapterPlace))
    .map(mark => ({ text: mark.kind === 'chapter' ? '' : quote(mark)?.trim() || mark.text?.trim() || '', note: mark.note, at: highlightCreatedAt(mark) }))
}

export function readwiseFilename(title: string): string {
  return `${title.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Notebook'} readwise.csv`
}

export function downloadReadwiseCsv(title: string, csv: string): void {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url; link.download = readwiseFilename(title); document.body.append(link); link.click(); link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}
