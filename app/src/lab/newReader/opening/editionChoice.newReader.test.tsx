// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { NrFrontMatter } from './NrFrontMatter'

vi.mock('./NrTitleEngraving', () => ({ NrTitleEngraving: () => null }))

it('keeps a long edition list in one picker without turning the title page', async () => {
  const change = vi.fn(), back = vi.fn(), finish = vi.fn()
  const editions = Array.from({ length: 12 }, (_, i) => ({ key: String(i), name: 'Edition ' + i, dots: null }))
  render(<NrFrontMatter surface="page" bookId="odyssey" title="The Odyssey" editions={editions} chosen="8"
    opening={null} wholeBook={null} offline={false} notice={null} onChoose={change} onBack={back} onFinish={finish} />)
  const picker = await screen.findByRole('combobox') as HTMLSelectElement
  expect(picker.value).toBe('8')
  expect(picker.options.length).toBe(12)
  fireEvent.click(picker)
  fireEvent.keyDown(picker, { key: 'ArrowDown' })
  fireEvent.change(picker, { target: { value: '11' } })
  expect(change).toHaveBeenCalledWith('11')
  expect(back).not.toHaveBeenCalled()
  expect(finish).not.toHaveBeenCalled()
})
