// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NrTMenu } from './NrTMenu'
import { ReaderLanguageContext } from '../../../i18n/useReaderCopy'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function menu(language: boolean, onSelect = vi.fn(), lang: 'en' | 'da' = 'da') {
  const host = document.body.appendChild(document.createElement('div'))
  act(() => createRoot(host).render(<ReaderLanguageContext.Provider value={lang}><NrTMenu phone={false} followRequests={0} language={language} onSelect={onSelect} onClose={() => {}} /></ReaderLanguageContext.Provider>))
  return { row: document.querySelector<HTMLElement>('[data-row="language"]'), onSelect }
}

afterEach(() => { document.body.innerHTML = '' })

describe('Sprog in the t menu (production’s row: only for a reader who reads a language besides English)', () => {
  it('names only the row, not the choice (Anders, 29 Dec 2026), and opens the language panel', () => {
    const { row, onSelect } = menu(true)
    expect(row?.textContent).toContain('Sprog')
    expect(row?.textContent).not.toContain('Følg bogen')
    expect(row?.querySelector('[data-testid="nr-row-value"]')).toBeNull()
    act(() => row!.click())
    expect(onSelect).toHaveBeenCalledWith('language')
  })
  it('is in English in an English menu (Anders, 28 Dec 2026)', () => {
    const { row } = menu(true, vi.fn(), 'en')
    expect(row?.textContent).toContain('Language')
    expect(row?.textContent).not.toContain('Sprog')
  })
  it('is not there for a reader of English only', () => {
    expect(menu(false).row).toBeNull()
  })
})

const device = (userAgent: string, platform: string, maxTouchPoints: number) => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent)
  vi.spyOn(navigator, 'platform', 'get').mockReturnValue(platform)
  Object.defineProperty(navigator, 'maxTouchPoints', { value: maxTouchPoints, configurable: true })
}

describe('Print is a computer’s, and AI use is in Profile (Anders, 28 Dec 2026)', () => {
  afterEach(() => { vi.restoreAllMocks(); Reflect.deleteProperty(navigator, 'maxTouchPoints') })
  const print = () => { menu(false); return document.querySelectorAll('[data-row="print"]').length }
  it('a Mac and a touch laptop have the Print row', () => {
    device('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15', 'MacIntel', 0)
    expect(print()).toBe(1)
    document.body.innerHTML = ''
    device('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0.0.0', 'Win32', 10)
    expect(print()).toBe(1)
  })
  it('an iPad, an iPhone and an Android tablet do not', () => {
    for (const [agent, platform] of [['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15', 'MacIntel'], ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)', 'iPhone'], ['Mozilla/5.0 (Linux; Android 15; Pixel Tablet)', 'Linux armv81']]) {
      device(agent, platform, 5)
      expect(print()).toBe(0)
      document.body.innerHTML = ''
    }
  })
  it('no menu has an AI use row', () => {
    menu(false)
    expect(document.querySelector('[data-testid="nr-ai-use"]')).toBeNull()
    expect(document.body.textContent).not.toContain('AI use')
  })
})
