// @vitest-environment jsdom
import { render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { NewReaderSeamContext } from '../../newReaderSeam'
import { NrChapterHead } from './NrChapterHead'
import type { NrSeam } from './seam'

it.each([false, true])('gives no instructions under the head, on a first visit or any other (measuring=%s)', measuring => {
  const value = { layout: 'phone', liveChapter: 1, chapters: [{ number: 1, title: 'Pages 1–20' }],
    bookId: 'frankenstein', firstParagraph: () => '', plainOpening: () => true, firstVisit: true, pendingPhoneHint: true } as unknown as NrSeam
  const { container, unmount } = render(<NewReaderSeamContext.Provider value={value}><NrChapterHead title="Pages 1–20" measuring={measuring} /></NewReaderSeamContext.Provider>)
  expect(container.querySelector('.nr-primer-line')).toBeTruthy()
  expect(container.textContent).not.toMatch(/hold any passage|highlight or ask/)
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

it('sets the whole book’s line under the title and the chapter’s own line, on an own book’s first chapter only', () => {
  const chapters = [{ number: 1, title: 'The Lamp' }, { number: 2, title: 'The Shade' }]
  const value = { layout: 'spread', bookId: 'userbook-example', chapters, liveChapter: 1, firstParagraph: () => '', plainOpening: () => true,
    creditLines: (chapter: number) => chapter === 1 ? 1 : 0, headAids: (chapter: number) => chapter === 1 ? <div className="nr-primer-line nr-own-whole" /> : null } as unknown as NrSeam
  const head = (title: string) => <NewReaderSeamContext.Provider value={value}><article><NrChapterHead title={title} /></article></NewReaderSeamContext.Provider>
  const { container, rerender, unmount } = render(head(chapters[0].title))
  const first = container.querySelector('.nr-chapter-head')!
  expect([...first.children].map(child => child.className.trim())).toEqual(['lab-passage-headline nr-head-chapter', 'nr-primer-line', 'nr-primer-line nr-own-whole'])
  expect(first.getAttribute('data-nr-credits')).toBe('2')
  rerender(head(chapters[1].title))
  expect(container.querySelector('.nr-own-whole')).toBeNull()
  expect(container.querySelector('.nr-chapter-head')!.hasAttribute('data-nr-credits')).toBe(false)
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
