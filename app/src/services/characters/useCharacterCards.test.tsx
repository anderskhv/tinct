// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useCharacterCards } from './useCharacterCards'
import { loadCharacters, type VerifiedCharacters } from './characterCards'
vi.mock('./characterCards', () => ({ loadCharacters: vi.fn() }))
afterEach(() => { cleanup(); vi.resetAllMocks() })
it('rejects a late preload after switching book and never carries the old edition', async () => {
  let release!: (data: VerifiedCharacters) => void
  vi.mocked(loadCharacters).mockImplementation(book => book === 'the-awakening' ? new Promise(resolve => { release = resolve }) : Promise.resolve(null))
  const hook = renderHook(({ book, edition }) => useCharacterCards(book, edition), { initialProps: { book: 'the-awakening', edition: 'original-en' } })
  expect(hook.result.current).toBeNull()
  hook.rerender({ book: 'odyssey', edition: 'original-en' })
  await act(async () => { release({ edition: {} as VerifiedCharacters['edition'], paragraphs: {} }) })
  expect(hook.result.current).toBeNull()
})
it('immediately hides old edition data before the next effect completes', async () => {
  const data = { edition: {} as VerifiedCharacters['edition'], paragraphs: {} }
  vi.mocked(loadCharacters).mockResolvedValue(data)
  const hook = renderHook(({ edition }) => useCharacterCards('the-awakening', edition), { initialProps: { edition: 'original-en' } })
  await act(async () => {})
  expect(hook.result.current).toBe(data)
  vi.mocked(loadCharacters).mockImplementation(() => new Promise(() => {}))
  hook.rerender({ edition: 'modern-en' })
  expect(hook.result.current).toBeNull()
})
it('the new reader checks the cards at idle or at the first selection, not with the first page', async () => {
  const data = { edition: {} as VerifiedCharacters['edition'], paragraphs: {} }
  vi.mocked(loadCharacters).mockResolvedValue(data)
  let idle: (() => void) | null = null
  vi.stubGlobal('requestIdleCallback', (fn: () => void) => { idle = fn; return 1 })
  vi.stubGlobal('cancelIdleCallback', () => { idle = null })
  try {
    const hook = renderHook(() => useCharacterCards('the-awakening', 'original-en', true))
    await act(async () => {})
    expect(loadCharacters).not.toHaveBeenCalled()
    await act(async () => { idle?.() })
    expect(loadCharacters).toHaveBeenCalledWith('the-awakening', 'original-en', true)
    expect(hook.result.current).toBe(data)
    hook.unmount()
    vi.mocked(loadCharacters).mockClear()
    const selecting = renderHook(() => useCharacterCards('the-awakening', 'modern-en', true))
    await act(async () => { document.dispatchEvent(new Event('selectionchange')) })
    expect(loadCharacters).toHaveBeenCalledTimes(1)
    expect(idle).toBeNull()
    selecting.unmount()
  } finally { vi.unstubAllGlobals() }
})
