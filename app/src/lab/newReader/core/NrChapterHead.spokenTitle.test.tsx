// @vitest-environment jsdom
// The chapter's title while the voice reads it (owner, 9 Dec 2026: "yes chapters should be read aloud"; NEW-BEHAVIOUR.md
// N-45, F236, F246): the head's words take the trail and the wash as they are spoken; nothing else changes.
import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { NewReaderSeamContext } from '../../newReaderSeam'
import { NrChapterHead } from './NrChapterHead'
import type { NrSeam } from './seam'

afterEach(() => cleanup())

function seam(spokenTitle: NrSeam['spokenTitle']): NrSeam {
  return {
    layout: 'margin', bookId: 'moby-dick', bookTitle: 'Moby-Dick',
    chapters: [{ number: 1, title: 'Chapter 1 — Loomings' }, { number: 2, title: 'Chapter 2 — The Carpet-Bag' }],
    liveChapter: 2, firstVisit: false, accountLine: false, nextFacing: false, freeMode: false,
    firstParagraph: () => 'I stuffed a shirt or two into my old carpet-bag.', onPrimer: () => {}, onSummary: () => {},
    spokenTitle,
  }
}
const head = (value: NrSeam) => render(<NewReaderSeamContext.Provider value={value}><NrChapterHead title="Chapter 2 — The Carpet-Bag" /></NewReaderSeamContext.Provider>)

it('washes the word being said and puts the words said in the trail', () => {
  const { getByTestId, getAllByTestId } = head(seam({ chapter: 2, text: 'Chapter 2. The Carpet-Bag.', word: 2 }))
  expect(getAllByTestId('nr-audio-word')).toHaveLength(1)
  expect(getByTestId('nr-audio-word').textContent).toBe('The')
  const spoken = Array.from(getByTestId('nr-head-chapter').querySelectorAll('.nr-title-word.is-spoken')).map(word => word.textContent)
  expect(spoken).toEqual(['Chapter', '2.'])
  // The printed words are unchanged.
  expect(getByTestId('nr-head-chapter').textContent).toBe('Chapter 2.')
  expect(getByTestId('nr-head-name').textContent).toBe('The Carpet-Bag.')
})

it('paints nothing when no title is being read, or another chapter\'s is', () => {
  for (const value of [null, { chapter: 1, text: 'Chapter 1. Loomings.', word: 0 }]) {
    const { queryByTestId, getByTestId, unmount } = head(seam(value))
    expect(queryByTestId('nr-audio-word')).toBeNull()
    expect(getByTestId('nr-head-chapter').querySelector('.nr-title-word')).toBeNull()
    unmount()
  }
})

it('paints nothing when the spoken words do not match the printed ones', () => {
  const { queryByTestId } = head(seam({ chapter: 2, text: 'Chapter two, the carpet bag, again.', word: 1 }))
  expect(queryByTestId('nr-audio-word')).toBeNull()
})
