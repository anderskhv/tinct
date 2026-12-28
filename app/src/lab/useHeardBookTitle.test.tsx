// @vitest-environment jsdom
import { cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { useHeardBookTitle } from './useHeardBookTitle'

afterEach(cleanup)

it('names the edition heard: the Danish title for a Danish edition, the book\'s own otherwise', async () => {
  const h = renderHook(({ language, book, title }) => useHeardBookTitle(book, language, title), { initialProps: { language: 'da' as string | null, book: 'pinocchio', title: 'The Adventures of Pinocchio' } })
  await waitFor(() => expect(h.result.current).toBe('Pinocchios eventyr'))
  h.rerender({ language: 'en', book: 'pinocchio', title: 'The Adventures of Pinocchio' })
  expect(h.result.current).toBe('The Adventures of Pinocchio')
  h.rerender({ language: 'da', book: 'no-such-book', title: 'A title' })
  expect(h.result.current).toBe('A title')
  h.rerender({ language: null, book: 'userbook-1', title: 'My own book' })
  expect(h.result.current).toBe('My own book')
})
