// @vitest-environment jsdom
import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { NewReaderSeamContext } from '../../newReaderSeam'
import { NrChapterHead } from './NrChapterHead'
import type { NrSeam } from './seam'

it.each([false, true])('reserves the phone hint while account data loads (measuring=%s)', measuring => {
  const title = 'Pages 1–20'
  const head = (pendingPhoneHint: boolean, firstVisit: boolean) => {
    const value = {
      layout: 'phone', liveChapter: 1, chapters: [{ number: 1, title }],
      bookId: 'userbook-example', headSource: 'From your PDF', firstParagraph: () => '',
      pendingPhoneHint, firstVisit,
    } as unknown as NrSeam
    return <NewReaderSeamContext.Provider value={value}>
      <NrChapterHead title={title} measuring={measuring} />
    </NewReaderSeamContext.Provider>
  }
  const { container, rerender, unmount } = render(head(true, false))
  const hint = () => container.querySelector<HTMLElement>('.nr-first-hint.is-phone')
  const reserved = hint()
  expect(reserved?.style.visibility).toBe('hidden')
  expect(reserved?.getAttribute('aria-hidden')).toBe('true')
  expect(reserved?.hasAttribute('data-testid')).toBe(false)
  rerender(head(false, true))
  expect(hint()).toBe(reserved)
  expect(hint()?.style.visibility).toBe('')
  expect(hint()?.hasAttribute('aria-hidden')).toBe(false)
  rerender(head(false, false))
  expect(hint()).toBeNull()
  unmount()
})
