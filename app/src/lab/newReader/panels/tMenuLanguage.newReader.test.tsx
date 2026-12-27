// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NrTMenu } from './NrTMenu'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function menu(language: string | null, onSelect = vi.fn()) {
  const host = document.body.appendChild(document.createElement('div'))
  act(() => createRoot(host).render(<NrTMenu phone={false} followRequests={0} language={language} getToken={null} onSelect={onSelect} onClose={() => {}} />))
  return { row: document.querySelector<HTMLElement>('[data-row="language"]'), onSelect }
}

afterEach(() => { document.body.innerHTML = '' })

describe('Sprog in the t menu (production’s row: only for a reader who reads a language besides English)', () => {
  it('names the choice and opens the language panel', () => {
    const { row, onSelect } = menu('Følg bogen')
    expect(row?.textContent).toContain('Sprog')
    expect(row?.textContent).toContain('Følg bogen')
    act(() => row!.click())
    expect(onSelect).toHaveBeenCalledWith('language')
  })
  it('is not there for a reader of English only', () => {
    expect(menu(null).row).toBeNull()
  })
})
