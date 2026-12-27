// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { LabPassage } from './LabPassage'
import { labMeasureParagraphInto } from './labMeasureParagraph'
import { tokenizeHearingWords, type ChapterHearingPage } from './labHearing'
import { registerNewlineVerseLines, registerVerseLines, resetVerseLines, verseDashTail, verseLineStarts } from './labVerseLines'

/** Macbeth I.i as served, and as `macbeth-lines.json` lineates it. */
const WITCHES = 'FIRST WITCH. When shall we three meet again? In thunder, lightning, or in rain?'
const HURLYBURLY = 'SECOND WITCH. When the hurlyburly’s done, When the battle’s lost and won.'
const DIRECTION = '[Thunder and Lightning. Enter three Witches.]'
const PARAGRAPHS = [DIRECTION, WITCHES, HURLYBURLY]
const OFFSETS = { 1: [45], 2: [42] }

afterEach(() => {
  cleanup()
  resetVerseLines()
})

function passageProps(readingPage: ChapterHearingPage) {
  return {
    chapterTitle: 'Act 1, Scene 1 — A Desert Place',
    paragraphs: PARAGRAPHS,
    compareParagraphs: [],
    compare: false,
    mode: 'reading' as const,
    follow: { kind: 'none' as const },
    followParagraphs: PARAGRAPHS.map((text, index) => ({ index, text })),
    markedIndexes: new Set<number>(),
    readingPage,
  }
}

const wholeChapter: ChapterHearingPage = {
  paragraphIndex: 0,
  from: 0,
  to: tokenizeHearingWords(DIRECTION).length,
  segments: PARAGRAPHS.map((text, paragraphIndex) => ({
    paragraphIndex,
    from: 0,
    to: tokenizeHearingWords(text).length,
  })),
}

describe('verse lines on the painted page', () => {
  it('paints one block per verse line, with the speaker label on the first', () => {
    registerVerseLines(PARAGRAPHS, OFFSETS)
    render(<LabPassage {...passageProps(wholeChapter)} />)
    const paragraphs = [...screen.getByTestId('lab-reading-stage').querySelectorAll('.lab-hearing-line')]
    const lines = paragraphs.map(p => [...p.querySelectorAll('.lab-verse-line')].map(line => line.textContent?.trim()))
    expect(lines).toEqual([
      [],
      ['FIRST WITCH. When shall we three meet again?', 'In thunder, lightning, or in rain?'],
      ['SECOND WITCH. When the hurlyburly’s done,', 'When the battle’s lost and won.'],
    ])
  })

  it('changes nothing about which words are painted, or their word indexes', () => {
    const withoutLines = render(<LabPassage {...passageProps(wholeChapter)} />)
    const before = [...screen.getByTestId('lab-reading-stage').querySelectorAll('[data-testid="lab-word"]')]
      .map(word => `${word.getAttribute('data-paragraph-index')}:${word.getAttribute('data-word-index')}:${word.textContent?.trim()}`)
    withoutLines.unmount()

    registerVerseLines(PARAGRAPHS, OFFSETS)
    render(<LabPassage {...passageProps(wholeChapter)} />)
    const after = [...screen.getByTestId('lab-reading-stage').querySelectorAll('[data-testid="lab-word"]')]
      .map(word => `${word.getAttribute('data-paragraph-index')}:${word.getAttribute('data-word-index')}:${word.textContent?.trim()}`)
    // Audio word-following addresses words by these indexes.
    expect(after).toEqual(before)
  })

  it('leaves a stage direction and a prose paragraph as one block', () => {
    registerVerseLines(PARAGRAPHS, OFFSETS)
    render(<LabPassage {...passageProps(wholeChapter)} />)
    const paragraphs = [...screen.getByTestId('lab-reading-stage').querySelectorAll('.lab-hearing-line')]
    expect(paragraphs[0].querySelectorAll('.lab-verse-line')).toHaveLength(0)
    expect(paragraphs[0].textContent?.trim()).toBe(DIRECTION)
  })
})

describe('verse lines in the hidden measurement copy', () => {
  it('reaches the measured paragraph too, so pagination sees the real shape', () => {
    registerVerseLines(PARAGRAPHS, OFFSETS)
    const words = tokenizeHearingWords(WITCHES)
    const measured = labMeasureParagraphInto(document.createElement('p'), words, { text: WITCHES, from: 0 })
    const lines = [...measured.querySelectorAll('.lab-verse-line')].map(line => line.textContent?.trim())
    expect(lines).toEqual([
      'FIRST WITCH. When shall we three meet again?',
      'In thunder, lightning, or in rain?',
    ])
    expect(measured.textContent?.replace(/\s+/g, ' ').trim()).toBe(WITCHES)
  })

  it('measures a page-tail slice from the line it actually starts on', () => {
    registerVerseLines(PARAGRAPHS, OFFSETS)
    const words = tokenizeHearingWords(WITCHES)
    const measured = labMeasureParagraphInto(document.createElement('p'), words.slice(8), { text: WITCHES, from: 8 })
    const lines = [...measured.querySelectorAll('.lab-verse-line')].map(line => line.textContent?.trim())
    expect(lines).toEqual(['In thunder, lightning, or in rain?'])
  })

  it('is untouched for prose', () => {
    const words = tokenizeHearingWords(WITCHES)
    const measured = labMeasureParagraphInto(document.createElement('p'), words, { text: WITCHES, from: 0 })
    expect(measured.querySelectorAll('.lab-verse-line')).toHaveLength(0)
  })
})

it('uses identical decorative boundaries for measurement and painting without changing text or word indices', () => {
  registerVerseLines(PARAGRAPHS, OFFSETS)
  render(<LabPassage {...passageProps(wholeChapter)} />)
  const painted = screen.getByTestId('lab-reading-stage')
  expect([...painted.querySelectorAll('.lab-verse-speaker')].map(n => n.textContent)).toEqual(['FIRST WITCH.', 'SECOND WITCH.'])
  expect(painted.querySelectorAll('.lab-verse-break')).toHaveLength(2)
  const words = tokenizeHearingWords(WITCHES)
  const measured = labMeasureParagraphInto(document.createElement('p'), words, { text: WITCHES, from: 0 })
  expect(measured.querySelectorAll('.lab-verse-break')).toHaveLength(1)
  expect(measured.textContent).toBe(WITCHES)
  expect(measured.querySelector('.lab-verse-break')?.getAttribute('aria-hidden')).toBe('true')
  expect(measured.querySelectorAll('.lab-hearing-word')).toHaveLength(words.length)
  // A page ending at a real source break owns its marker; the next page
  // never opens with a marker or repeats the character label.
  const tail = labMeasureParagraphInto(document.createElement('p'), words.slice(0, 8), { text: WITCHES, from: 0 })
  const next = labMeasureParagraphInto(document.createElement('p'), words.slice(8), { text: WITCHES, from: 8 })
  expect(tail.querySelectorAll('.lab-verse-break')).toHaveLength(1)
  expect(next.querySelectorAll('.lab-verse-break, .lab-verse-speaker')).toHaveLength(0)
})

describe('a verse word that closes on a dash', () => {
  const SHOWS = 'The lords of light, whose kingly aspect shows—\nWhat time they set or climb the sky in turn—\nThe year’s divisions, bringing frost or fire.'
  const page = { ...wholeChapter, to: tokenizeHearingWords(SHOWS).length, segments: [{ paragraphIndex: 0, from: 0, to: tokenizeHearingWords(SHOWS).length }] }
  const tails = (root: ParentNode) => [...root.querySelectorAll('.lab-dash-tail')].map(piece => piece.textContent)

  it('keeps the dash with its word on the page and in the measured copy, the text and word indexes unchanged', () => {
    registerNewlineVerseLines([SHOWS])
    render(<LabPassage {...passageProps(page)} paragraphs={[SHOWS]} />)
    const stage = screen.getByTestId('lab-reading-stage')
    expect(tails(stage)).toEqual(['shows—', 'turn—'])
    const words = [...stage.querySelectorAll('[data-testid="lab-word"]')]
    expect(words.map(word => word.textContent?.trim())).toEqual(tokenizeHearingWords(SHOWS).map(word => word.text))
    expect(words.map(word => Number(word.getAttribute('data-word-index')))).toEqual(words.map((_, index) => index))
    const measured = labMeasureParagraphInto(document.createElement('p'), tokenizeHearingWords(SHOWS), { text: SHOWS, from: 0 })
    expect(tails(measured)).toEqual(['shows—', 'turn—'])
  })

  it('sets a speech of one verse line as verse, and the same words in a prose chapter as they were', () => {
    const speech = 'AGAMEMNON.\nKnow, I have said, and will not mar my word—'
    const one = { ...wholeChapter, to: tokenizeHearingWords(speech).length, segments: [{ paragraphIndex: 0, from: 0, to: tokenizeHearingWords(speech).length }] }
    const lines = () => {
      const view = render(<LabPassage {...passageProps(one)} paragraphs={[speech]} />)
      const painted = [...screen.getByTestId('lab-reading-stage').querySelectorAll('.lab-verse-line')].map(line => line.textContent?.trim())
      const measured = labMeasureParagraphInto(document.createElement('p'), tokenizeHearingWords(speech), { text: speech, from: 0 })
      view.unmount()
      return [painted.length, measured.querySelectorAll('.lab-verse-line').length, tails(measured)]
    }
    expect(lines()).toEqual([0, 0, []])
    registerNewlineVerseLines([speech])
    expect(lines()).toEqual([1, 1, ['word—']])
    expect(verseLineStarts(speech)).toBeUndefined()
  })

  it('leaves prose, a dash inside a word and a very long piece to the browser', () => {
    expect(verseDashTail('shows—', SHOWS)).toBeUndefined()
    registerNewlineVerseLines([SHOWS])
    expect(verseDashTail('shows—', SHOWS)).toBe(0)
    expect(verseDashTail('flame—”', SHOWS)).toBe(0)
    expect(verseDashTail('signal-flame—', SHOWS)).toBe(7)
    expect(verseDashTail('him—and', SHOWS)).toBeUndefined()
    expect(verseDashTail('Superillustrans—', SHOWS)).toBeUndefined()
  })
})
