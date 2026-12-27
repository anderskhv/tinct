// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { besideGaps, besideLevel, pdfPrintPages, printSections, type PdfPrintOptions } from './pdfPrint'

const options: PdfPrintOptions = { layout: 'beside', highlights: true, notes: true, answers: false, pages: 'marked' }
const mark = (page: number, extra = {}) => ({ page, text: 'a passage', rects: [[.1, .4, .5, .02]], color: 'rose', at: page, ...extra })
const card = (own: boolean, extra = {}) => ({ page: 2, text: 'a passage', body: own ? 'mine' : '## Why\n**Because**', rects: [[2, .1, .2, .3, .02]], own, label: own ? 'Note' : 'Explain', at: 9, ...extra })

describe('a PDF printed with notes', () => {
  it('prints only the pages with something on them, or every page', () => {
    expect(pdfPrintPages(5, [mark(4), mark(2)], [], options).map(entry => entry.page)).toEqual([2, 4])
    expect(pdfPrintPages(5, [mark(4)], [], { ...options, pages: 'all' }).map(entry => entry.washes.length)).toEqual([0, 0, 0, 1, 0])
  })
  it('keeps highlights, notes and AI answers apart, in reading order', () => {
    const marks = [mark(2, { note: 'later' })], cards = [card(true), card(false, { at: 10 })]
    expect(pdfPrintPages(3, marks, cards, options)[0].notes.map(note => [note.number, note.body])).toEqual([[1, 'mine'], [2, 'later']])
    expect(pdfPrintPages(3, marks, cards, { ...options, notes: false, answers: true })[0].notes.map(note => note.body)).toEqual(['Why\nBecause'])
    expect(pdfPrintPages(3, marks, cards, { ...options, notes: false, highlights: false })).toEqual([])
  })
  it('prints the note of a passage over two pages once, and its highlight on both', () => {
    const over = pdfPrintPages(3, [mark(1, { note: 'n', at: 7 }), mark(2, { note: 'n', at: 7 })], [], options)
    expect(over.map(entry => [entry.washes.length, entry.notes.length])).toEqual([[1, 1], [1, 0]])
  })
  it('underlines the passage of a note that has no highlight printed', () => {
    const lines = (entry: { washes: Array<{ line?: boolean }> }) => entry.washes.map(wash => !!wash.line)
    expect(lines(pdfPrintPages(3, [], [card(true)], options)[0])).toEqual([true])
    expect(lines(pdfPrintPages(3, [mark(2, { note: 'n' })], [], { ...options, highlights: false })[0])).toEqual([true])
    expect(lines(pdfPrintPages(3, [mark(2, { note: 'n' })], [], options)[0])).toEqual([false])
  })
  it('leaves out a card whose page is not known or not in the file', () => {
    expect(pdfPrintPages(3, [], [card(true, { page: null }), card(true, { page: 9 })], options)).toEqual([])
  })
  it('stands each note by its passage, and stacks them when there is no room', () => {
    const note = (y: number, body = 'short') => ({ number: 1, label: 'Note', quote: '', body, y, color: '' })
    expect(besideGaps([note(.5)], 180)).toEqual([90])
    expect(besideGaps([note(.5, 'x'.repeat(1500))], 180)).toEqual([0])
  })
  it('numbers a note only when it cannot stand level with its passage', () => {
    const page = (marks: ReturnType<typeof mark>[], layout: 'beside' | 'after' = 'beside') => printSections(pdfPrintPages(1, marks, [], options)[0], 'blob:x', 1.4, layout)[0].querySelectorAll('b').length
    expect(page([mark(1, { note: 'short' })])).toBe(0)
    expect(page([mark(1, { note: 'x'.repeat(400) }), mark(1, { note: 'pushed down', at: 8 })])).toBe(4)
    expect(page([mark(1, { note: 'short' })], 'after')).toBe(1)
    expect(besideLevel([], [], 180)).toBe(true)
  })
  it('sets a note as text, never as markup', () => {
    const [entry] = pdfPrintPages(1, [mark(1, { note: '<img src=x onerror=alert(1)>' })], [], options)
    const [page, notes] = printSections(entry, 'blob:x', 1.4, 'after')
    expect(page.querySelectorAll('img').length).toBe(1)
    expect(notes.querySelector('img')).toBeNull()
    expect(notes.textContent).toContain('<img src=x')
  })
})
