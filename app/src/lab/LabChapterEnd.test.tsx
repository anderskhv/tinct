// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { LabChapterEnd } from './LabChapterEnd'
import { LabChapterHeading } from './LabChapterHeading'
afterEach(cleanup)
// The chapter Note pill was removed (Anders, 1 Dec 2026).
it('offers the recap at the book end, with no automatic action or end heading', () => {
  const onContinue = vi.fn(), onDiscuss = vi.fn()
  render(<LabChapterEnd hasNext={false} onContinue={onContinue} onDiscuss={onDiscuss} />)
  expect(screen.queryByRole('heading')).toBeNull()
  expect(screen.getAllByRole('button').map(button => button.getAttribute('aria-label'))).toEqual(['Summary of this chapter'])
  expect(onContinue).not.toHaveBeenCalled()
  expect(onDiscuss).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Summary of this chapter' }))
  expect(onDiscuss).toHaveBeenCalledTimes(1)
})
it('keeps Next available while chat is busy and isolates controls from reader gestures', () => {
  const onContinue = vi.fn(), onDiscuss = vi.fn(), onReaderClick = vi.fn(), onReaderPointer = vi.fn()
  render(<div onClick={onReaderClick} onPointerDown={onReaderPointer}>
    <LabChapterEnd hasNext busy onContinue={onContinue} onDiscuss={onDiscuss} />
  </div>)
  const next = screen.getByRole('button', { name: 'Next chapter' })
  fireEvent.pointerDown(next); fireEvent.click(next)
  fireEvent.click(screen.getByRole('button', { name: 'Summary of this chapter' }))
  expect(onContinue).toHaveBeenCalledTimes(1)
  expect(onReaderClick).not.toHaveBeenCalled()
  expect(onReaderPointer).not.toHaveBeenCalled()
  expect(onDiscuss).not.toHaveBeenCalled()
})
it('opens Preview only on an explicit click without triggering book gestures', () => {
  const onPreview = vi.fn(), onReader = vi.fn()
  render(<div onClick={onReader}><LabChapterHeading title="Chapter One" preview onPreview={onPreview} /></div>)
  expect(onPreview).not.toHaveBeenCalled()
  expect(screen.getByRole('heading').textContent).toBe('Chapter One')
  fireEvent.click(screen.getByRole('button', { name: 'Primer for Chapter One' }))
  expect(onPreview).toHaveBeenCalledTimes(1)
  expect(onReader).not.toHaveBeenCalled()
})
