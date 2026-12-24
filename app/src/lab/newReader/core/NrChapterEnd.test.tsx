// @vitest-environment jsdom
import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { NewReaderSeamContext } from '../../newReaderSeam'
import type { NrSeam } from './seam'
import { NrChapterEnd } from './NrChapterEnd'

it('keeps the measured ending stable when a facing opening replaces the Next link', () => {
  const end = (nextFacing: boolean, measuring: boolean, hasNext = true) =>
    <NewReaderSeamContext.Provider value={{ layout: 'spread', nextFacing } as NrSeam}>
      <NrChapterEnd hasNext={hasNext} measuring={measuring} />
    </NewReaderSeamContext.Provider>
  const { container, rerender, unmount } = render(end(false, true))
  const baseline = container.innerHTML
  expect(container.querySelector('.is-next')).toBeTruthy()
  rerender(end(true, true))
  expect(container.innerHTML).toBe(baseline)
  rerender(end(true, false))
  expect(container.querySelector('.is-next')).toBeNull()
  rerender(end(false, true, false))
  expect(container.querySelector('.is-next')).toBeNull()
  unmount()
})
