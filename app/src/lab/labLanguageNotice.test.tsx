// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ACCOUNT_LANGUAGES_OPENED_FIELD,
  LANGUAGES_OPENED_KEY,
  LanguageNoticeContext,
  languageNoticeDue,
  markLanguagesOpened,
  pushLanguagesOpened,
  readAccountLanguagesOpened,
  readLanguagesOpened,
  readReadingLanguages,
  replyLanguageMenuLanguages,
  useLanguageNotice,
} from './labLanguageNotice'
import { LabChapterHeading } from './LabChapterHeading'
import { LAB_LANGUAGE_LABEL, labSuperMenuRows } from './labSuperMenu.ts'
import { LabSuperMenu } from './LabSuperMenu.tsx'
import { LabV2Sheet } from './LabV2Sheet.tsx'
import { LAB_V2_SHEET_TITLES } from './labV2Sheet.ts'
import { freeModeMenuRows } from './freeMode/freeMode'
import { DEFAULT_LAB_PREFS } from './labPrefs'
import { DANISH } from '../i18n/languages'
import { ReaderLanguageContext } from '../i18n/useReaderCopy'

afterEach(() => { cleanup(); localStorage.clear() })

const NOTICE = 'Tinct taler nu dansk her. Skift under menuen → Sprog.'

describe('the one-time line (Danish step 1, 1 Dec 2026)', () => {
  it('is due the first time an edition in another language opens, never for English, never while unknown', () => {
    expect(DANISH.notice).toBe(NOTICE)
    expect(languageNoticeDue({ language: 'da', opened: [] })).toBe(true)
    expect(languageNoticeDue({ language: 'da', opened: ['da'] })).toBe(false)
    expect(languageNoticeDue({ language: 'en', opened: [] })).toBe(false)
    expect(languageNoticeDue({ language: null, opened: [] })).toBe(false)
    expect(languageNoticeDue({ language: 'da', opened: 'unknown' })).toBe(false)
  })

  it('keeps the languages opened on this device, never unset', () => {
    expect(readLanguagesOpened()).toEqual([])
    expect(markLanguagesOpened(['da'])).toBe(true)
    expect(markLanguagesOpened(['da'])).toBe(false)
    expect(localStorage.getItem(LANGUAGES_OPENED_KEY)).toBe('["da"]')
    localStorage.setItem(LANGUAGES_OPENED_KEY, '["da","xx",3]')
    expect(readLanguagesOpened()).toEqual(['da'])
    localStorage.setItem(LANGUAGES_OPENED_KEY, 'not json')
    expect(readLanguagesOpened()).toEqual([])
    expect(readAccountLanguagesOpened({ [ACCOUNT_LANGUAGES_OPENED_FIELD]: ['da', 'nope'] })).toEqual(['da'])
    expect(readAccountLanguagesOpened(null)).toEqual([])
  })

  it('signed out: shows on the first Danish opening, stays for that page, and not on the next', () => {
    const first = renderHook(({ language }) => useLanguageNotice(null, false, language), { initialProps: { language: null as 'da' | 'en' | null } })
    expect(first.result.current.notice).toBeNull()
    first.rerender({ language: 'en' })
    expect(first.result.current.notice).toBeNull()
    first.rerender({ language: 'da' })
    expect(first.result.current.notice).toEqual({ lang: 'da', text: NOTICE })
    expect(readLanguagesOpened()).toEqual(['da'])
    // Still there on this page after the language is recorded, so the pages are laid out once with it.
    first.rerender({ language: 'da' })
    expect(first.result.current.notice).toEqual({ lang: 'da', text: NOTICE })
    expect(first.result.current.opened).toEqual(['da'])
    first.unmount()
    // The next opening (a reload, another book) has no line.
    const second = renderHook(() => useLanguageNotice(null, false, 'da'))
    expect(second.result.current.notice).toBeNull()
  })

  it('waits while sign-in is pending', () => {
    const { result } = renderHook(() => useLanguageNotice(null, true, 'da'))
    expect(result.current.notice).toBeNull()
    expect(readLanguagesOpened()).toEqual([])
  })
})

describe('the account’s preferences row', () => {
  function fakeAccount(initial: { value: Record<string, unknown> | null; rev: number } | null) {
    let row = initial
    const chain = () => {
      const q: Record<string, unknown> = {}
      for (const name of ['select', 'eq']) q[name] = () => q
      q.maybeSingle = async () => ({ data: row, error: null })
      return q
    }
    const client = {
      from: () => chain(),
      rpc: async (_name: string, args: { p_value: Record<string, unknown>; p_expected_rev: number | null }) => {
        if ((row?.rev ?? null) !== args.p_expected_rev) return { data: { applied: false, conflict: true }, error: null }
        row = { value: args.p_value, rev: (row?.rev ?? 0) + 1 }
        return { data: { applied: true, conflict: false }, error: null }
      },
    }
    return { client: client as never, row: () => row }
  }

  it('adds the language and keeps every other preference (no schema change: the existing preferences row)', async () => {
    const account = fakeAccount({ value: { aiSettings: { at: 1 }, selectionActionsUsed: true }, rev: 2 })
    await pushLanguagesOpened('u1', ['da'], account.client)
    expect(account.row()?.value).toEqual({ aiSettings: { at: 1 }, selectionActionsUsed: true, [ACCOUNT_LANGUAGES_OPENED_FIELD]: ['da'] })
    const rev = account.row()?.rev
    await pushLanguagesOpened('u1', ['da'], account.client)
    expect(account.row()?.rev).toBe(rev)
  })
})

describe('who sees Sprog', () => {
  it('a reader with Danish among their reading languages, who opened a Danish edition, who is in one, or who chose it; not English-only readers', () => {
    const none = { readingLanguages: ['en'] as const, opened: [] as const, current: 'en' as const, chosen: 'book' as const }
    expect(replyLanguageMenuLanguages({ ...none, readingLanguages: ['en'], opened: [] })).toEqual([])
    expect(replyLanguageMenuLanguages({ ...none, readingLanguages: ['en', 'da'], opened: [] })).toEqual(['da'])
    expect(replyLanguageMenuLanguages({ ...none, readingLanguages: [], opened: ['da'] })).toEqual(['da'])
    expect(replyLanguageMenuLanguages({ ...none, readingLanguages: [], opened: [], current: 'da' })).toEqual(['da'])
    expect(replyLanguageMenuLanguages({ ...none, readingLanguages: [], opened: [], chosen: 'da' })).toEqual(['da'])
  })

  it('reads the profile’s reading languages from this device’s copy', () => {
    expect(readReadingLanguages()).toEqual([])
    localStorage.setItem('tinct:reading-languages', '["en","da"]')
    expect(readReadingLanguages()).toEqual(['en', 'da'])
  })
})

describe('the line under the chapter heading', () => {
  it('is drawn the same in painted pages and the paginators’ measuring copies', () => {
    const value = { lang: 'da' as const, text: NOTICE }
    const painted = render(<LanguageNoticeContext.Provider value={value}><LabChapterHeading title="Forsvaret" /></LanguageNoticeContext.Provider>)
    const line = screen.getByTestId('lab-language-notice')
    expect(line.textContent).toBe(NOTICE)
    expect(line.getAttribute('lang')).toBe('da')
    const paintedHtml = painted.container.innerHTML
    cleanup()
    const measured = render(<LanguageNoticeContext.Provider value={value}><LabChapterHeading title="Forsvaret" measuring /></LanguageNoticeContext.Provider>)
    expect(measured.container.querySelector('.lab-language-notice')?.textContent).toBe(NOTICE)
    // Only the test ids differ: the measuring copy lays out exactly what the page paints.
    const bare = (html: string) => html.replace(/ data-testid="[^"]*"/g, '')
    expect(bare(measured.container.innerHTML)).toBe(bare(paintedHtml))
    cleanup()
    render(<LabChapterHeading title="Forsvaret" />)
    expect(screen.queryByTestId('lab-language-notice')).toBeNull()
  })
})

describe('Sprog in the t menu', () => {
  it('sits before the settings groups with a rule, named only (no detail, Anders 29 Dec 2026); absent without a language', () => {
    for (const phone of [true, false]) {
      for (const [lang, label] of [['da', 'Sprog'], ['en', 'Language']] as const) {
        const rows = labSuperMenuRows({ phone, language: true, lang })
        const at = rows.findIndex(row => row.id === 'language')
        expect(rows[at]).toEqual({ id: 'language', label, chevron: true, ruleBefore: true })
        expect(rows[at + 1].id).toBe('text')
      }
      expect(labSuperMenuRows({ phone }).some(row => row.id === 'language')).toBe(false)
    }
    expect(LAB_LANGUAGE_LABEL).toBe('Language')
    expect(LAB_V2_SHEET_TITLES.language).toBe('Language')
  })

  it('free mode (the /nudansk door) keeps it after Catch me up, as the mockup has it', () => {
    expect(freeModeMenuRows('nudansk', true).map(row => [row.id, row.label])).toEqual([
      ['summarize', 'Summarize this chapter'], ['catchup', 'Catch me up'], ['language', 'Language'], ['text', 'Appearance'], ['editions', 'Book settings'],
      ['library', 'Klassikere på nudansk'], ['account', 'Create profile'],
    ])
    expect(freeModeMenuRows('nudansk').some(row => row.id === 'language')).toBe(false)
  })

  it('the menu shows the row by name only (Anders, 29 Dec 2026), and selecting it says so', () => {
    const onSelect = vi.fn()
    render(<LabSuperMenu open phone language onSelect={onSelect} onClose={() => {}} />)
    expect(screen.getByTestId('lab-super-row-language').textContent).toContain('Language')
    expect(screen.getByTestId('lab-super-row-language').textContent).not.toContain('Dansk')
    expect(screen.queryByTestId('lab-super-row-language-detail')).toBeNull()
    fireEvent.click(screen.getByTestId('lab-super-row-language'))
    expect(onSelect).toHaveBeenCalledWith('language')
  })

  it('the Sprog sheet: Følg bogen, Dansk, English, one ✓, and a choice is reported', () => {
    const onChoose = vi.fn()
    const language = {
      choice: 'book', note: 'Sproget, Tinct svarer på.', onChoose,
      choices: [{ value: 'book', label: 'Følg bogen', detail: 'Dansk' }, { value: 'da', label: 'Dansk' }, { value: 'en', label: 'English' }],
    }
    render(<ReaderLanguageContext.Provider value="da"><LabV2Sheet layer="language" onLayer={() => {}} onClose={() => {}} prefs={DEFAULT_LAB_PREFS} onPrefs={() => {}} editions={[]} language={language} /></ReaderLanguageContext.Provider>)
    expect(screen.getByRole('heading', { name: 'Sprog' })).toBeTruthy()
    expect(screen.getByText('Sproget, Tinct svarer på.')).toBeTruthy()
    const options = [...screen.getByTestId('lab-v2-language').querySelectorAll('button')]
    expect(options.map(option => option.getAttribute('data-language'))).toEqual(['book', 'da', 'en'])
    expect(options.map(option => option.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false'])
    expect(options[0].textContent).toBe('Følg bogenDansk✓')
    act(() => { fireEvent.click(screen.getByTestId('lab-v2-language-da')) })
    expect(onChoose).toHaveBeenCalledWith('da')
  })
})
