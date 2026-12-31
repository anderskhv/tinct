// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { NrHeader } from './NrHeader'

// Over the 3D book the quiet bar is unseen: the touch that brings it does only that. A device with the switch on whose
// reader is flat (an upright iPad, a failed 3D book) keeps today's single press.
afterEach(() => { cleanup(); document.body.innerHTML = '' })
const header = (onBack: () => void) => render(<NrHeader layout="spread" title="Frankenstein" chapter="Letter 1" edition={null} controlsLit={false}
  panelOpen={false} phoneLit={false} onBack={onBack} t={{ open: false, spin: false, onToggle: () => {} }} />)
const touch = (el: Element) => { fireEvent.pointerDown(el, { pointerType: 'touch' }); fireEvent.pointerUp(el, { pointerType: 'touch' }); fireEvent.click(el) }

it('a touch on the quiet bar presses Back when the reader is flat, though the switch is on', () => {
  localStorage.setItem('tinct:book3d-on', '1')
  const onBack = vi.fn()
  header(onBack)
  touch(screen.getByTestId('nr-header-back'))
  expect(onBack).toHaveBeenCalledTimes(1)
})

it('over the 3D book the first touch only brings the bar', () => {
  localStorage.setItem('tinct:book3d-on', '1')
  const lab = document.createElement('div'); lab.className = 'lab'; lab.dataset.nrB3 = 'light'; document.body.append(lab)
  const onBack = vi.fn()
  header(onBack)
  expect(screen.getByTestId('nr-header').dataset.quiet).toBe('true')
  touch(screen.getByTestId('nr-header-back'))
  expect(onBack).not.toHaveBeenCalled()
})
