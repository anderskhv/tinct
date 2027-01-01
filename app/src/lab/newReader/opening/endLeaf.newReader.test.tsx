// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { NrEndLeaf } from './NrEndLeaf'
import { useKeptNote } from './keptNote'

afterEach(cleanup)

it('the final note is kept while it is written, not only when it is left', () => {
  const onSave = vi.fn(), leaf = render(<NrEndLeaf note="" onSave={onSave} />)
  fireEvent.click(screen.getByTestId('nr-end-leaf'))
  const field = screen.getByRole('textbox')
  fireEvent.change(field, { target: { value: 'A' } })
  fireEvent.change(field, { target: { value: 'At last' } })
  leaf.unmount() // no blur: the tab is closed, the chapter changed
  expect(onSave.mock.calls).toEqual([['A', false], ['At last', true]]) // one writing is one step to undo
})

it("a box only looked at never puts its old text over another device's note", () => {
  const onSave = vi.fn(), leaf = render(<NrEndLeaf note="" onSave={onSave} />)
  fireEvent.click(screen.getByTestId('nr-end-leaf'))
  leaf.rerender(<NrEndLeaf note="From the phone" onSave={onSave} />)
  const field = screen.getByRole('textbox') as HTMLTextAreaElement
  expect(field.value).toBe('From the phone')
  fireEvent.blur(field)
  expect(onSave).not.toHaveBeenCalled()
})

it('where both were written both are kept, and its own saves coming back change nothing', () => {
  const onSave = vi.fn(), { result, rerender } = renderHook(({ note }) => useKeptNote(note, onSave), { initialProps: { note: 'Old' } })
  act(() => result.current.write('Old, and mine'))
  act(() => result.current.write('Old, and mine too'))
  rerender({ note: 'Old, and mine' }) // the first save, late
  expect(result.current.text).toBe('Old, and mine too')
  rerender({ note: 'From the phone' })
  expect(result.current.text).toBe('From the phone\n\nOld, and mine too')
  expect(onSave.mock.lastCall).toEqual(['From the phone\n\nOld, and mine too', true])
  const saves = onSave.mock.calls.length
  rerender({ note: 'From the phone\n\nOld, and mine too' })
  expect(onSave.mock.calls.length).toBe(saves)
})

it('emptied by the reader it is taken away; deleted elsewhere it is not put back', () => {
  const onSave = vi.fn(), { result, rerender } = renderHook(({ note }) => useKeptNote(note, onSave), { initialProps: { note: 'Old' } })
  act(() => result.current.write(''))
  expect(onSave.mock.lastCall).toEqual(['', false])
  act(() => result.current.rest())
  rerender({ note: '' })
  expect(onSave).toHaveBeenCalledTimes(1)
})
