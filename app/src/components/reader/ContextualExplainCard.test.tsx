// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ContextualExplainCard } from './ContextualExplainCard'
import { LabChatError } from '../../lab/labCompanion'

afterEach(cleanup)

it('requests once across parent rerenders and opens an unsent follow-up', async () => {
  const first = vi.fn(async (onDelta: (text: string) => void) => {
    onDelta('A partial thought')
    return 'A complete explanation.'
  })
  const onAsk = vi.fn()
  const { rerender } = render(<ContextualExplainCard passage="The passage." request={first} onAsk={onAsk} onClose={vi.fn()} />)
  await screen.findByText('A complete explanation.')
  rerender(<ContextualExplainCard passage="The passage." request={vi.fn(first)} onAsk={onAsk} onClose={vi.fn()} />)
  expect(first).toHaveBeenCalledTimes(1)
  fireEvent.click(screen.getByRole('button', { name: /Chat about this explanation/ }))
  expect(onAsk).toHaveBeenCalledOnce()
})

it('omits the duplicate quote on failure and retries only when asked', async () => {
  const request = vi.fn()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce('Recovered explanation.')
  render(<ContextualExplainCard passage="Still visible." request={request} onAsk={vi.fn()} onClose={vi.fn()} />)
  expect(screen.queryByText('Still visible.')).toBeNull()
  await screen.findByText(/couldn’t be loaded/)
  expect(request).toHaveBeenCalledTimes(1)
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  await waitFor(() => expect(screen.getByText('Recovered explanation.')).toBeTruthy())
  expect(request).toHaveBeenCalledTimes(2)
})

it('shows the opener whole, keeps the rest behind More, and passes the exact answer to Chat', async () => {
  const rest = 'A long explanation. '.repeat(70).trim()
  const answer = '**Bold** and ***emphasised***.\n\n' + rest
  const onAsk = vi.fn()
  const { container } = render(<ContextualExplainCard passage="Selected text" request={async () => answer} onAsk={onAsk} onClose={vi.fn()} />)
  await screen.findByText('Bold')
  expect(container.querySelector('strong em')?.textContent).toBe('emphasised')
  // Collapsed: the opener is never clipped and the detail is not on screen.
  expect(container.textContent).not.toContain(rest)
  expect(container.querySelector('.lab-contextual-explain.is-expanded')).toBeNull()
  const more = screen.getByRole('button', { name: 'More' })
  expect(more.getAttribute('aria-expanded')).toBe('false')
  expect(more.classList.contains('is-busy')).toBe(false)
  fireEvent.click(more)
  expect(container.textContent).toContain(rest)
  expect(container.querySelector('.lab-contextual-explain.is-expanded')).not.toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Less' }))
  expect(container.textContent).not.toContain(rest)
  // Chat and Talk carry the whole answer, both stages, whatever is showing.
  fireEvent.click(screen.getByRole('button', { name: 'Chat about this explanation' }))
  expect(onAsk).toHaveBeenCalledWith(answer)
})

it('offers no More for a one-paragraph answer', async () => {
  render(<ContextualExplainCard passage="A name" request={async () => 'Gennesaret is a plain on the north-west shore of the Sea of Galilee.'} onAsk={vi.fn()} />)
  await screen.findByText(/Gennesaret is a plain/)
  expect(screen.queryByRole('button', { name: 'More' })).toBeNull()
})

it('marks More busy until a second paragraph has streamed in', async () => {
  let stream!: (text: string) => void
  let finish!: (text: string) => void
  const request = (delta: (text: string) => void) => { stream = delta; return new Promise<string>(resolve => { finish = resolve }) }
  render(<ContextualExplainCard passage="Quote" request={request} onAsk={vi.fn()} />)
  expect(document.querySelector('.lab-contextual-explain-skeleton')).not.toBeNull()
  await act(async () => stream('The opener.\n\nSecond unfinished'))
  expect(screen.getByRole('button', { name: 'More' }).classList.contains('is-busy')).toBe(true)
  await act(async () => stream('The opener.\n\nSecond done.\n\nThird unfinished'))
  expect(screen.getByRole('button', { name: 'More' }).classList.contains('is-busy')).toBe(false)
  await act(async () => finish('The opener.\n\nSecond done.\n\nThird done.'))
  fireEvent.click(screen.getByRole('button', { name: 'More' }))
  expect(screen.getByText('Third done.')).toBeTruthy()
})

it('reveals complete paragraphs and offers the same answer to Talk', async () => {
  let stream!: (text: string) => void
  const onTalk = vi.fn()
  const request = (delta: (text: string) => void) => { stream = delta; return new Promise<string>(() => {}) }
  render(<ContextualExplainCard passage="Quote" request={request} onAsk={vi.fn()} onTalk={onTalk} />)
  await act(async () => stream('First paragraph.\n\nSecond unfinished'))
  expect(screen.getByText('First paragraph.')).toBeTruthy()
  expect(screen.queryByText('Second unfinished')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Talk about this explanation' }))
  expect(onTalk).toHaveBeenCalledWith('First paragraph.')
})

it('records displayed prose quietly when dismissed before the stream completes', async () => {
 const onReady = vi.fn()
 const request = (delta: (text: string) => void) => {
   delta('The visible opening.\n\nUnfinished detail')
   return new Promise<string>(() => {})
 }
 const { unmount } = render(<ContextualExplainCard passage="A passage" request={request} onAsk={() => {}} onReady={onReady} />)
 await screen.findByText('The visible opening.')
 unmount()
 expect(onReady).toHaveBeenCalledWith('The visible opening.')
})

it('keeps close available after expansion and opens highlights without a new explanation', async () => {
  const request = vi.fn().mockResolvedValue('Opening.\n\nDetail.')
  const onClose = vi.fn(), onHighlight = vi.fn()
  render(<ContextualExplainCard passage="A passage" request={request} onAsk={vi.fn()} onClose={onClose} onHighlight={onHighlight} />)
  await screen.findByText('Opening.')
  fireEvent.click(screen.getByRole('button', { name: 'Expand explanation' }))
  expect(screen.getByText('Detail.')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Highlight this passage' }))
  expect(onHighlight).toHaveBeenCalledOnce()
  fireEvent.click(screen.getByRole('button', { name: 'Close explanation' }))
  expect(onClose).toHaveBeenCalledOnce()
  expect(request).toHaveBeenCalledOnce()
})

it('shows the calm resting message when AI is paused', async () => {
  render(<ContextualExplainCard passage="The passage." request={vi.fn().mockRejectedValue(new LabChatError('ai_resting'))} onAsk={vi.fn()} onClose={vi.fn()} />)
  await screen.findByText('AI is resting — try again later.')
  expect(screen.queryByText(/couldn’t be loaded/)).toBeNull()
})

it('a guest\'s spent day asks them to sign in; a signed-in reader at zero gets the allowance line (Explain, Simplify, quiz)', async () => {
  render(<ContextualExplainCard passage="The passage." request={vi.fn().mockRejectedValue(new LabChatError('ai_resting', 'guest_ceiling'))} onAsk={vi.fn()} onClose={vi.fn()} />)
  const line = await screen.findByTestId('lab-explain-refusal')
  expect(line.textContent).toBe('Free AI for guests is used up for today. Sign in to keep going.')
  expect(line.querySelector('a')?.getAttribute('href')).toMatch(/^\/sign-in\?returnTo=/)
  expect(screen.queryByText('AI is resting — try again later.')).toBeNull()
  cleanup()
  render(<ContextualExplainCard passage="The passage." request={vi.fn().mockRejectedValue(new LabChatError('allowance_used'))} onAsk={vi.fn()} onClose={vi.fn()} />)
  expect((await screen.findByTestId('lab-explain-refusal')).textContent).toBe('Your AI chat balance is empty. Top up to continue.')
  expect(screen.queryByText('Try again')).toBeNull()
  cleanup()
  render(<ContextualExplainCard passage="The passage." request={vi.fn().mockRejectedValue(new LabChatError('ai_resting', 'provider_budget'))} onAsk={vi.fn()} onClose={vi.fn()} />)
  expect((await screen.findByTestId('lab-explain-refusal')).textContent).toBe('AI is resting — try again later.')
})
