// @vitest-environment jsdom
import { render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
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

it.each([false, true])('prints an article author on the opening only and keeps both actions (measuring=%s)', measuring => {
  const chapters = [{ number: 1, title: 'The winter ferry' }, { number: 2, title: 'Across the inlet' }]
  const value = { layout: 'phone', bookId: 'userbook-example', articleAuthor: 'Iris Lake',
    chapters, liveChapter: 1, firstParagraph: () => '', plainOpening: () => true } as unknown as NrSeam
  const head = (title: string) => <NewReaderSeamContext.Provider value={value}>
    <article aria-hidden={measuring}><NrChapterHead title={title} measuring={measuring} /></article>
  </NewReaderSeamContext.Provider>
  const { container, rerender, unmount } = render(head(chapters[0].title))
  expect(container.querySelector('.nr-article-author')?.textContent).toBe('Iris Lake')
  expect(container.querySelectorAll('.nr-primer-line button')).toHaveLength(2)
  rerender(head(chapters[1].title))
  expect(container.querySelector('.nr-article-author')).toBeNull()
  unmount()
})

it('ignores a yielded hyphenation trial when measuring the initial below a letter’s address', async () => {
  const title = 'Letter 1'
  const value = {
    layout: 'phone', liveChapter: 1, chapters: [{ number: 1, title }],
    bookId: 'frankenstein', firstParagraph: () => 'You will rejoice', addressLines: () => 2,
  } as unknown as NrSeam
  const line = (height: number, trial = false) => {
    const p = document.createElement('p')
    p.className = trial ? 'lab-hearing-line has-hyphen-plan is-hyphen-planning' : 'lab-hearing-line'
    Object.defineProperty(p, 'offsetHeight', { value: height })
    return p
  }
  // Exercise the real child-list observer between the planner's yield and the next page trial.
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  const { container, unmount } = render(<NewReaderSeamContext.Provider value={value}>
    <article aria-hidden="true"><NrChapterHead title={title} measuring /><div className="lab-hearing-stage" /></article>
  </NewReaderSeamContext.Provider>)
  try {
    const stage = container.querySelector('.lab-hearing-stage')!
    const head = container.querySelector<HTMLElement>('.nr-chapter-head')!
    const room = () => head.style.getPropertyValue('--nr-address-room')
    stage.replaceChildren(line(342, true))
    await Promise.resolve()
    expect(room()).toBe('')
    stage.replaceChildren(line(28), line(29), line(342))
    await Promise.resolve()
    expect(room()).toBe('57px')
    stage.replaceChildren(line(684, true))
    await Promise.resolve()
    expect(room()).toBe('')
  } finally {
    unmount()
    vi.unstubAllGlobals()
  }
})
