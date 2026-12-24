// @vitest-environment jsdom
/**
 * The one speed control (DESIGN-RULES.md 13.2 as amended by the owner ruling of 9 Dec 2026, owner round 1): one slider
 * with its value as text, the chosen speed in the pill and its neighbours either side, arrow keys stepping, Home and
 * End at the ends; the edition's plain name for "Audiobook · Original".
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ReaderLanguageContext } from '../../../i18n/useReaderCopy'
import { readerTextFor } from '../../../i18n/readerCopy'
import { NrSpeedControl } from './NrSpeedControl'
import { nrEditionPlainName } from './editionPlainName'

afterEach(cleanup)

describe('the speed control (rule 13.2, owner round 1)', () => {
  it('is one slider over production’s eleven speeds, with its value as text', () => {
    render(<NrSpeedControl speed={1.25} onSpeed={() => {}} />)
    const slider = screen.getByRole('slider', { name: 'Speed' })
    expect(slider.getAttribute('aria-valuemin')).toBe('0.5')
    expect(slider.getAttribute('aria-valuemax')).toBe('3')
    expect(slider.getAttribute('aria-valuenow')).toBe('1.25')
    expect(slider.getAttribute('aria-valuetext')).toBe('1.25 times')
    const steps = screen.getAllByTestId('nr-speed-step').map(step => step.textContent)
    expect(steps).toEqual(['0.5×', '0.75×', '1×', '1.25×', '1.5×', '1.75×', '2×', '2.25×', '2.5×', '2.75×', '3×'])
    const on = screen.getAllByTestId('nr-speed-step').filter(step => step.classList.contains('is-on')).map(step => step.textContent)
    expect(on).toEqual(['1.25×'])
    expect(screen.getByTestId('nr-speed-row-label').textContent).toBe('Speed')
  })

  it('steps with the arrow keys and goes to the ends with Home and End', () => {
    const onSpeed = vi.fn()
    render(<NrSpeedControl speed={1} onSpeed={onSpeed} />)
    const slider = screen.getByRole('slider')
    fireEvent.keyDown(slider, { key: 'ArrowRight' })
    fireEvent.keyDown(slider, { key: 'ArrowUp' })
    fireEvent.keyDown(slider, { key: 'ArrowLeft' })
    fireEvent.keyDown(slider, { key: 'ArrowDown' })
    fireEvent.keyDown(slider, { key: 'Home' })
    fireEvent.keyDown(slider, { key: 'End' })
    expect(onSpeed.mock.calls.map(call => call[0])).toEqual([1.25, 1.25, 0.75, 0.75, 0.5, 3])
  })

  it('does not step past the ends', () => {
    const onSpeed = vi.fn()
    const { rerender } = render(<NrSpeedControl speed={3} onSpeed={onSpeed} />)
    fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowRight' })
    rerender(<NrSpeedControl speed={0.5} onSpeed={onSpeed} />)
    fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowLeft' })
    expect(onSpeed).not.toHaveBeenCalled()
  })

  it('reads its value in Danish with a decimal comma', () => {
    render(<ReaderLanguageContext.Provider value="da"><NrSpeedControl speed={1.25} onSpeed={() => {}} /></ReaderLanguageContext.Provider>)
    const slider = screen.getByRole('slider')
    expect(slider.getAttribute('aria-label')).toBe('Hastighed')
    expect(slider.getAttribute('aria-valuetext')).toBe('1,25 gange')
  })
})

describe('the edition’s plain name (owner round 1: "Audiobook · Original")', () => {
  const en = readerTextFor('en')
  const da = readerTextFor('da')
  it('names Tinct’s Modern English, the original, and any other edition without its year', () => {
    expect(nrEditionPlainName({ key: 'modern-en', label: 'Modern English', style: 'modern' }, en)).toBe('Modern English')
    expect(nrEditionPlainName({ key: 'modern-en', label: 'Modern English', style: 'modern' }, da)).toBe('Moderne engelsk')
    expect(nrEditionPlainName({ key: 'original-en', label: 'Original (1851)', style: 'original' }, en)).toBe('Original')
    expect(nrEditionPlainName({ key: 'jowett-en', label: 'Jowett (1871)', style: 'verse' }, en)).toBe('Jowett')
    expect(nrEditionPlainName({ key: 'modern-da', label: 'Moderne Dansk', style: 'modern' }, da)).toBe('Moderne Dansk')
    expect(nrEditionPlainName(null, en)).toBe('')
  })
})
