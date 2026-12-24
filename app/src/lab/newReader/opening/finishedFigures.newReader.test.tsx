// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useEndFigures } from './NrEndPage'
import { fetchReadingTime, readPending, type ReadingTimeSummary } from '../../labReadingTime'

vi.mock('../../labReadingTime', async importOriginal => ({
  ...await importOriginal<typeof import('../../labReadingTime')>(),
  fetchReadingTime: vi.fn(),
  readPending: vi.fn(() => ({})),
}))
afterEach(() => { cleanup(); vi.clearAllMocks() })

const source = { signedIn: true, owner: 'A', token: 'token-A', privateBook: false, bookId: 'frankenstein', chapters: 28 }
const row = { day: '2026-12-17', bookId: source.bookId, read: 120, listen: 3600 }

it('keeps the closing page available and rejects stale account results', async () => {
  let settle!: (data: ReadingTimeSummary) => void
  vi.mocked(fetchReadingTime).mockReturnValueOnce(new Promise(resolve => { settle = resolve })).mockResolvedValueOnce(null)
  const { result, rerender } = renderHook(props => useEndFigures(props, []), { initialProps: source })
  expect(result.current.pending).toBe(true)
  expect(result.current.figures.chapters).toBe(28)
  rerender({ ...source, owner: 'B', token: 'token-B' })
  await waitFor(() => expect(result.current.pending).toBe(false))
  await act(async () => { settle({ rows: [row] }) })
  expect(result.current.ledger).toBeNull()
  expect(result.current.figures.minutes).toBe(0)
  expect(readPending).not.toHaveBeenCalled()
})

it('counts active reading separately from listening, filtering other books and duplicate days', async () => {
  vi.mocked(readPending).mockReturnValueOnce({ [row.day]: { frankenstein: { read: 61, listen: 0 } } })
  vi.mocked(fetchReadingTime).mockResolvedValueOnce({ rows: [row, { ...row, bookId: 'iliad' }, { ...row, day: '2026-12-19', read: 0 }] })
  const { result } = renderHook(() => useEndFigures(source, []))
  await waitFor(() => expect(result.current.pending).toBe(false))
  expect(readPending).toHaveBeenCalledWith('A')
  expect(result.current.figures).toMatchObject({ minutes: 3, days: 1, hours: 2 })
})

it('excludes the account ledger from private books and pending authentication', () => {
  renderHook(() => useEndFigures({ ...source, privateBook: true }, []))
  renderHook(() => useEndFigures({ ...source, owner: null }, []))
  expect(fetchReadingTime).not.toHaveBeenCalled()
  expect(readPending).not.toHaveBeenCalled()
})
