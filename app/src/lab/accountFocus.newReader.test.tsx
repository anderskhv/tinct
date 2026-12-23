// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { LabAccountSheet } from './LabAccountPrompt.tsx'
import { NrAudioSettings } from './newReader/audio/NrAudioSettings'

afterEach(cleanup)

it.each([true, false])('keeps focus in the account dialog and returns it after the voice row unmounts (desktop %s)', desktop => {
  const close = vi.fn()
  const view = (open: boolean) => <main className="lab" data-new-reader="1">
    <button data-testid="nr-header-t">Menu</button>
    <button data-testid="lab-page-next">Next</button>
    {!open && <button>Orion</button>}
    <LabAccountSheet open={open} desktop={desktop} onClose={close} action="audio" returnTo="/reader" />
  </main>
  const { rerender } = render(view(false))
  screen.getByText('Orion').focus()
  rerender(view(true))
  const first = screen.getByTestId('lab-account-dismiss')
  const last = screen.getByTestId('lab-account-sign-in')
  expect(document.activeElement).toBe(first)
  fireEvent.keyDown(first, { key: 'Tab', shiftKey: true })
  expect(document.activeElement).toBe(last)
  fireEvent.keyDown(last, { key: 'Tab' })
  expect(document.activeElement).toBe(first)
  screen.getByTestId('lab-page-next').focus()
  expect(document.activeElement).toBe(first)
  fireEvent.keyDown(first, { key: 'Escape' })
  expect(close).toHaveBeenCalledOnce()
  rerender(view(false))
  expect(document.activeElement).toBe(screen.getByTestId('nr-header-t'))
})

it('leaves focus handling alone outside the new reader', () => {
  render(<LabAccountSheet open onClose={vi.fn()} action="audio" returnTo="/reader" />)
  expect(document.activeElement).toBe(document.body)
})

it('offers account-only voices as dialog buttons and selectable voices as radio choices', () => {
  const onVoice = vi.fn()
  const view = (locked: boolean) => <NrAudioSettings phone windowWidth={390} locked={locked} voice="m"
    voices={[{ key: 'm', label: 'Helios', persona: 'male' }, { key: 'orion', label: 'Orion', persona: 'male' },
      { key: 'eve', label: 'Eve', persona: 'female' }]}
    onVoice={onVoice} audiobookVersion={null} onAudiobookVersion={vi.fn()} speed={1} onSpeed={vi.fn()} onBack={null} onClose={vi.fn()} />
  const { rerender } = render(view(true))
  expect(screen.getByRole('radio', { name: /Helios/ }).getAttribute('aria-checked')).toBe('true')
  for (const name of ['Orion', 'Eve']) {
    const button = screen.getByRole('button', { name: new RegExp(name) })
    expect(button.getAttribute('aria-haspopup')).toBe('dialog')
    expect(button.hasAttribute('aria-disabled')).toBe(false)
    fireEvent.click(button)
    expect(onVoice).toHaveBeenLastCalledWith(name.toLowerCase())
  }
  rerender(view(false))
  expect(screen.getAllByRole('radio')).toHaveLength(3)
})
