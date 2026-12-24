// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ReaderLanguageContext } from '../../../../i18n/useReaderCopy'
import { readAiSettings } from '../../../labAiPrefs'
import { readReadingAngle } from '../../../labReadingAngle'
import { NrAiSettings, nrPerActionParts, nrSettingsTabFromProduction, nrSettingsTabs } from '.'

const text = (element: Element | null) => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const BOOK = { id: 'moby-dick', title: 'Moby-Dick' }

beforeEach(() => localStorage.clear())
afterEach(cleanup)

// F171–F176; DESIGN-RULES.md 8.5; the copy lists of F171 and F173.
describe('AI settings on the phone: Appearance\'s card (Anders, 19 Dec 2026)', () => {
  it('draws a row per action with its lengths as one segmented choice in words, no column heads, no dot boxes', () => {
    render(<NrAiSettings book={BOOK} tab="general" phone />)
    expect(screen.queryAllByTestId('nr-length-head')).toHaveLength(0)
    const rows = screen.getAllByTestId('nr-length-row')
    expect(rows.every(row => row.classList.contains('nr-s-row'))).toBe(true)
    expect(screen.getAllByTestId('nr-length-name').map(text)).toEqual(['Explain', 'Ask', 'Primer', 'Summary'])
    expect(screen.getAllByTestId('nr-length-seg')).toHaveLength(4)
    expect([...rows[0].querySelectorAll('[data-testid="nr-length-choice"]')].map(text)).toEqual(['Brief', 'Standard', 'Detailed'])
    expect(screen.getAllByTestId('nr-settings-label').every(label => label.classList.contains('nr-s-label'))).toBe(true)
    expect(screen.getByTestId('nr-settings-reset').classList.contains('nr-s-restore')).toBe(true)
    fireEvent.click(rows[0].querySelector('[data-length="detailed"]')!)
    expect(readAiSettings().length.explain).toBe('detailed')
  })
})

describe('AI settings: General', () => {
  it('draws the Length grid with production’s defaults chosen (F173, F176)', () => {
    render(<NrAiSettings book={BOOK} tab="general" />)
    const tabs = screen.getAllByTestId('nr-settings-tab')
    expect(tabs.map(tab => [tab.getAttribute('data-tab'), tab.textContent, tab.getAttribute('aria-selected')]))
      .toEqual([['general', 'General', 'true'], ['this-book', 'This book', 'false']])
    expect(screen.getAllByTestId('nr-settings-label').map(text)).toEqual(['Length', 'Your instructions'])
    expect(screen.getAllByTestId('nr-length-head').map(text)).toEqual(['Brief', 'Standard', 'Detailed'])
    const rows = screen.getAllByTestId('nr-length-row')
    expect(rows.map(row => [row.getAttribute('data-row'), text(row)])).toEqual([['explain', 'Explain'], ['ask', 'Ask'], ['primer', 'Primer'], ['summary', 'Summary']])
    for (const row of rows) {
      const checked = [...row.querySelectorAll('[data-testid="nr-length-choice"]')].map(cell => cell.getAttribute('aria-checked'))
      expect(checked).toEqual(['false', 'true', 'false'])
    }
    expect(text(screen.getByTestId('nr-settings-reset'))).toBe('Reset to defaults')
    expect(text(screen.getByTestId('nr-settings-upload'))).toBe('Upload .md')
    expect(text(screen.getByTestId('nr-settings-hint'))).toBe('Loaded as context in every AI interaction: answers, explanations, summaries and Talk.')
    const per = screen.getByTestId('nr-settings-per-action')
    expect(text(per)).toBe('▸ Per action (optional): Explain, Ask, Primer, Summary, Counterpoint')
    expect(per.getAttribute('aria-expanded')).toBe('false')
    expect(per.querySelector('b')?.textContent).toBe('Per action')
  })

  it('keeps every change as production keeps it (labAiPrefs.ts)', () => {
    render(<NrAiSettings book={BOOK} tab="general" />)
    const briefExplain = screen.getAllByTestId('nr-length-row')[0].querySelector('[data-length="brief"]')!
    fireEvent.click(briefExplain)
    expect(readAiSettings().length.explain).toBe('brief')
    expect(briefExplain.getAttribute('aria-checked')).toBe('true')
    fireEvent.change(screen.getByTestId('nr-settings-input'), { target: { value: 'Answer in plain words.' } })
    expect(readAiSettings().instructions).toBe('Answer in plain words.')
    fireEvent.click(screen.getByTestId('nr-settings-reset'))
    expect(readAiSettings().length.explain).toBe('standard')
    expect(readAiSettings().instructions).toBe('Answer in plain words.')
  })

  it('opens the per-action fields without Recap and Quiz me (rule 8.5), and keeps what was stored for them', () => {
    render(<NrAiSettings book={BOOK} tab="general" />)
    fireEvent.click(screen.getByTestId('nr-settings-per-action'))
    expect(screen.getByTestId('nr-settings-per-action').getAttribute('aria-expanded')).toBe('true')
    expect(text(screen.getByTestId('nr-settings-per-action'))).toMatch(/^▾ /)
    for (const action of ['explain', 'ask', 'primer', 'summary', 'counterpoint']) expect(screen.getByTestId(`nr-settings-action-${action}`)).toBeTruthy()
    expect(screen.queryByTestId('nr-settings-action-quiz')).toBeNull()
    expect(screen.queryByTestId('nr-settings-action-recap')).toBeNull()
    fireEvent.change(screen.getByTestId('nr-settings-action-counterpoint'), { target: { value: 'Be brief.' } })
    expect(readAiSettings().perAction.counterpoint).toBe('Be brief.')
  })
})

describe('AI settings: This book', () => {
  it('shows the scope line, the reading angle and its field (F171, F175)', () => {
    render(<NrAiSettings book={BOOK} tab="this-book" />)
    expect(screen.getAllByTestId('nr-settings-tab').map(tab => tab.getAttribute('aria-selected'))).toEqual(['false', 'true'])
    expect(screen.getAllByTestId('nr-settings-hint').map(text)).toEqual([
      'Moby-Dick. Anything set here applies to this book only.',
      'Why you are reading this book, or what you want to get out of it. Every Explain, Ask, Primer and Summary in this book is written with it in mind.',
    ])
    expect(screen.getAllByTestId('nr-settings-label').map(text)).toEqual(['Reading angle'])
    const field = screen.getByTestId('nr-settings-input')
    expect(field.getAttribute('placeholder')).toBe('For example: I’m preparing a seminar on this book. Or: I want to follow how the main character changes.')
    fireEvent.change(field, { target: { value: 'A seminar on obsession.' } })
    expect(readReadingAngle('moby-dick')).toBe('A seminar on obsession.')
  })

  it('switches tabs', () => {
    render(<NrAiSettings book={BOOK} tab="this-book" />)
    fireEvent.click(screen.getAllByTestId('nr-settings-tab')[0])
    expect(screen.getAllByTestId('nr-length-row')).toHaveLength(4)
  })

  it('has General only without a book', () => {
    expect(nrSettingsTabs(false)).toEqual(['general'])
    render(<NrAiSettings book={null} tab="this-book" />)
    expect(screen.getAllByTestId('nr-settings-tab').map(tab => tab.getAttribute('data-tab'))).toEqual(['general'])
  })
})

describe('AI settings in Danish (owner ruling, 8 Dec 2026)', () => {
  it('shows every word in Danish with Sprog = Danish', () => {
    render(<ReaderLanguageContext.Provider value="da"><NrAiSettings book={BOOK} tab="general" /></ReaderLanguageContext.Provider>)
    expect(screen.getAllByTestId('nr-settings-tab').map(text)).toEqual(['Generelt', 'Denne bog'])
    expect(screen.getAllByTestId('nr-length-head').map(text)).toEqual(['Kort', 'Standard', 'Uddybende'])
    expect(screen.getAllByTestId('nr-length-row').map(text)).toEqual(['Forklar', 'Spørg', 'Introduktion', 'Resumé'])
    expect(text(screen.getByTestId('nr-settings-per-action'))).toBe('▸ Pr. handling (valgfrit): Forklar, Spørg, Introduktion, Resumé, Modargument')
  })
})

describe('pure parts', () => {
  it('splits the per-action line and maps production’s tab names', () => {
    expect(nrPerActionParts('Per action (optional): Explain')).toEqual({ head: 'Per action', rest: ' (optional): Explain' })
    expect(nrSettingsTabFromProduction('book')).toBe('this-book')
    expect(nrSettingsTabFromProduction('general')).toBe('general')
  })
})
