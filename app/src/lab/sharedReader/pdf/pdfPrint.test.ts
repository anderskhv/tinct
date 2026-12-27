// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { pdfPrintPages, printSheet } from './pdfPrint'

const notes = { notes: true, answers: false }, whole = { from: 1, to: 99 }
const mark = (page: number, extra = {}) => ({ page, text: 'a passage', rects: [[.1, .4, .5, .02]], color: 'rose', at: page, ...extra })
const card = (own: boolean, extra = {}) => ({ page: 2, body: own ? 'mine' : '## Why\n**Because**', rects: [[2, .1, .2, .3, .02]], own, label: own ? 'Note' : 'Explain', at: 9, ...extra })

describe('a PDF printed with notes', () => {
  it('prints every page, one chapter, or only the pages with something on them', () => {
    expect(pdfPrintPages(5, [mark(4)], [], notes, whole).map(entry => entry.washes.length)).toEqual([0, 0, 0, 1, 0])
    expect(pdfPrintPages(5, [mark(4)], [], notes, { from: 3, to: 4 }).map(entry => entry.page)).toEqual([3, 4])
    expect(pdfPrintPages(5, [mark(4), mark(2)], [], notes, 'marked').map(entry => entry.page)).toEqual([2, 4])
  })
  it('keeps highlights, notes and AI answers apart, in reading order', () => {
    const marks = [mark(2, { note: 'later' })], cards = [card(true), card(false, { at: 10 })]
    expect(pdfPrintPages(3, marks, cards, notes, 'marked')[0].notes.map(note => note.body)).toEqual(['mine', 'later'])
    expect(pdfPrintPages(3, marks, cards, { notes: false, answers: true }, 'marked')[0].notes).toMatchObject([{ label: 'Explain', body: '**Why**\n**Because**' }])
    // The highlight itself always prints.
    expect(pdfPrintPages(3, marks, cards, { notes: false, answers: false }, 'marked')[0].washes).toHaveLength(1)
  })
  it('prints the note of a passage over two pages once, and its highlight on both', () => {
    const over = pdfPrintPages(3, [mark(1, { note: 'n', at: 7 }), mark(2, { note: 'n', at: 7 })], [], notes, 'marked')
    expect(over.map(entry => [entry.washes.length, entry.notes.length])).toEqual([[1, 1], [1, 0]])
  })
  it('leaves out a card whose page is not known or not in the file', () => {
    expect(pdfPrintPages(3, [], [card(true, { page: null }), card(true, { page: 9 })], notes, 'marked')).toEqual([])
  })
  it('sets each note where its passage starts, and the page keeps its height', () => {
    const [entry] = pdfPrintPages(1, [mark(1, { note: 'low' }), mark(1, { note: 'high', at: 8, rects: [[.1, .1, .5, .02]] })], [], notes, whole)
    const sheet = printSheet(entry, 'blob:x', 1.4)
    expect([...sheet.querySelectorAll('.pr-note')].map(node => node.textContent)).toEqual(['high', 'low'])
    const pieces = [...sheet.querySelectorAll<HTMLElement>(':scope > div')].map(node => parseFloat(node.style.paddingTop))
    expect(pieces[0]).toBeCloseTo(14); expect(pieces[1]).toBeCloseTo(42); expect(pieces.reduce((a, b) => a + b)).toBeCloseTo(140)
  })
  it('keeps a note’s bullets and bold, and sets it as text, never as markup', () => {
    const [entry] = pdfPrintPages(1, [mark(1, { note: '<img src=x onerror=alert(1)>\n- **one**' })], [], notes, whole)
    const note = printSheet(entry, 'blob:x', 1.4).querySelector('.pr-note')!
    expect(note.querySelector('img')).toBeNull()
    expect(note.textContent).toContain('<img src=x')
    expect(note.querySelector('li strong')?.textContent).toBe('one')
  })
})
