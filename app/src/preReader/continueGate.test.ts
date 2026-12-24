// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  CONTINUE_GATE_ROW, CONTINUE_PAGE_TURNS, continueListed, keepContinueListing, mergeContinueGate, noteContinueTurn,
  ownPlaceAt, parseContinueGate, readContinueGate, reconcileContinueGate, resetContinueGateMemory,
} from './continueGate'

afterEach(() => { localStorage.clear(); resetContinueGateMemory() })

const T0 = Date.UTC(2026, 11, 10, 12)

describe('Continue lists a book after three page turns (Anders, 10 Dec 2026)', () => {
  it('is three turns', () => {
    expect(CONTINUE_PAGE_TURNS).toBe(3)
  })

  it('opening a book lists nothing; two turns list nothing; the third lists it', () => {
    const gate = readContinueGate(null, T0)
    expect(gate.since).toBe(T0)
    expect(continueListed(readContinueGate(null), 'moby-dick', [T0 + 10])).toBe(false)
    expect(noteContinueTurn('moby-dick', null, T0 + 20)).toBe(false)
    expect(noteContinueTurn('moby-dick', null, T0 + 30)).toBe(false)
    expect(continueListed(readContinueGate(null), 'moby-dick', [T0 + 30])).toBe(false)
    expect(noteContinueTurn('moby-dick', null, T0 + 40)).toBe(true)
    expect(readContinueGate(null).books['moby-dick']).toBe(T0 + 40)
    expect(continueListed(readContinueGate(null), 'moby-dick', [T0 + 40])).toBe(true)
    // Listed once: later turns change nothing.
    expect(noteContinueTurn('moby-dick', null, T0 + 50)).toBe(false)
    expect(readContinueGate(null).books['moby-dick']).toBe(T0 + 40)
  })

  it('counts each book on its own', () => {
    readContinueGate(null, T0)
    noteContinueTurn('moby-dick', null, T0 + 1)
    noteContinueTurn('moby-dick', null, T0 + 2)
    noteContinueTurn('hamlet', null, T0 + 3)
    expect(readContinueGate(null).books).toEqual({})
    noteContinueTurn('hamlet', null, T0 + 4)
    noteContinueTurn('hamlet', null, T0 + 5)
    expect(Object.keys(readContinueGate(null).books)).toEqual(['hamlet'])
  })

  it('keeps every book read before the rule: reading older than the gate lists it', () => {
    const gate = readContinueGate(null, T0)
    expect(continueListed(gate, 'hamlet', [T0 - 86_400_000])).toBe(true)
    // A book only opened after the gate began is not listed.
    expect(continueListed(gate, 'hamlet', [T0 + 1])).toBe(false)
  })

  it('marks a book read before the rule as listed before a newer place is written for it', () => {
    readContinueGate(null, T0)
    expect(keepContinueListing('hamlet', T0 - 5000, null, T0 + 100)).toBe(true)
    expect(readContinueGate(null).books.hamlet).toBe(T0 - 5000)
    // Its place renewed now: still listed.
    expect(continueListed(readContinueGate(null), 'hamlet', [T0 + 100])).toBe(true)
    // A place from after the rule (or none) marks nothing.
    expect(keepContinueListing('candide', T0 + 1, null, T0 + 100)).toBe(false)
    expect(keepContinueListing('candide', null, null, T0 + 100)).toBe(false)
    expect(readContinueGate(null).books.candide).toBeUndefined()
  })

  it('begins the gate before a first place is written, so that place is not reading from before the rule', () => {
    expect(keepContinueListing('moby-dick', null, null, T0)).toBe(false)
    expect(readContinueGate(null, T0 + 500).since).toBe(T0)
    expect(continueListed(readContinueGate(null), 'moby-dick', [T0 + 1])).toBe(false)
  })

  it('as a device’s gate begins, the books that device was reading stay listed; another device’s places are left to it', () => {
    localStorage.setItem('tinct-lab-device-id', 'this-device')
    localStorage.setItem('tinct-lab-position', JSON.stringify({ owner: null, books: {
      genesis: { bookId: 'genesis', updatedAt: T0 - 50, deviceId: 'this-device' },
      hamlet: { bookId: 'hamlet', updatedAt: T0 - 40, deviceId: 'phone' },
    } }))
    localStorage.setItem('tinct-addbook:place:aa11bb22cc33dd44ee55ff66', JSON.stringify({ updatedAt: T0 - 30 }))
    expect(readContinueGate(null, T0).books).toEqual({ genesis: T0 - 50, 'userbook-aa11bb22cc33dd44ee55ff66': T0 - 30 })
    // Another account's (here: no account's) record on this device is not this account's reading.
    readContinueGate('reader-a', T0)
    expect(JSON.parse(localStorage.getItem('tinct:continue-gate:reader-a')!).books).toEqual({ 'userbook-aa11bb22cc33dd44ee55ff66': T0 - 30 })
  })

  it('names the Bible as listed when one of its biblical books is', () => {
    const gate = { since: T0, books: { genesis: T0 + 1 } }
    expect(continueListed(gate, 'bible', [T0 + 1], ['genesis'])).toBe(true)
    expect(continueListed(gate, 'bible', [T0 + 1], ['exodus'])).toBe(false)
  })

  it('keeps each account apart, and a guest’s books count for the account the device signs in to', () => {
    readContinueGate(null, T0)
    for (let i = 0; i < 3; i++) noteContinueTurn('candide', null, T0 + i)
    readContinueGate('reader-a', T0)
    for (let i = 0; i < 3; i++) noteContinueTurn('hamlet', 'reader-b', T0 + i)
    expect(Object.keys(readContinueGate('reader-a').books)).toEqual(['candide'])
    expect(Object.keys(readContinueGate('reader-b').books).sort()).toEqual(['candide', 'hamlet'])
    expect(readContinueGate(null).books.hamlet).toBeUndefined()
  })

  it('stores book ids and times only', () => {
    readContinueGate(null, T0)
    for (let i = 0; i < 3; i++) noteContinueTurn('userbook-aa11bb22cc33dd44ee55ff66', null, T0 + i)
    const stored = JSON.parse(localStorage.getItem('tinct:continue-gate:guest')!)
    expect(stored).toEqual({ v: 1, since: T0, books: { 'userbook-aa11bb22cc33dd44ee55ff66': T0 + 2 }, turns: {} })
  })

  it('reads an own book’s latest place on this device, whichever reader kept it', () => {
    const hex = 'aa11bb22cc33dd44ee55ff66'
    expect(ownPlaceAt(hex)).toBe(0)
    localStorage.setItem(`tinct-addbook:place:${hex}`, JSON.stringify({ chapterNumber: 1, paragraphIndex: 0, wordIndex: 0, updatedAt: 50 }))
    localStorage.setItem(`tinct-addbook:pos:pdf:${hex}`, JSON.stringify({ page: 2, frac: 0, at: 70 }))
    expect(ownPlaceAt(hex)).toBe(70)
  })
})

describe('the account’s row', () => {
  it('merges: the earlier start, each book at its earliest time', () => {
    expect(mergeContinueGate({ since: 20, books: { a: 30, b: 40 } }, { since: 10, books: { b: 35, c: 50 } }))
      .toEqual({ since: 10, books: { a: 30, b: 35, c: 50 } })
    expect(mergeContinueGate(null, { since: 5, books: {} })).toEqual({ since: 5, books: {} })
  })

  it('rejects what is not a gate', () => {
    expect(parseContinueGate(null)).toBeNull()
    expect(parseContinueGate({ books: {} })).toBeNull()
    expect(parseContinueGate({ since: 5, books: { ok: 3, bad: 'x', '': 4 } })).toEqual({ since: 5, books: { ok: 3 } })
  })

  it('writes this device’s books to the account and takes the account’s in (a book read on the phone is on the laptop)', async () => {
    readContinueGate('reader-a', T0)
    for (let i = 0; i < 3; i++) noteContinueTurn('hamlet', 'reader-a', T0 + i)
    const rpc = vi.fn(async (_name: string, args: { p_value: unknown }) => ({ data: [{ key: CONTINUE_GATE_ROW, value: args.p_value, rev: 4, applied: true, conflict: false }], error: null }))
    const merged = await reconcileContinueGate('reader-a', { key: CONTINUE_GATE_ROW, value: { since: T0 - 100, books: { candide: T0 - 50 } }, rev: 3 }, { rpc } as never)
    expect(merged).toEqual({ since: T0 - 100, books: { candide: T0 - 50, hamlet: T0 + 2 } })
    expect(rpc).toHaveBeenCalledWith('commit_user_data', { p_user_id: 'reader-a', p_key: CONTINUE_GATE_ROW, p_value: merged, p_expected_rev: 3 })
    expect(readContinueGate('reader-a')).toEqual(merged)
  })

  it('writes nothing when the account already knows everything', async () => {
    readContinueGate('reader-a', T0)
    const rpc = vi.fn()
    await reconcileContinueGate('reader-a', { key: CONTINUE_GATE_ROW, value: { since: T0, books: {} }, rev: 1 }, { rpc } as never)
    expect(rpc).not.toHaveBeenCalled()
  })

  it('retries a conflicting write with the server’s row merged in', async () => {
    readContinueGate('reader-a', T0)
    for (let i = 0; i < 3; i++) noteContinueTurn('hamlet', 'reader-a', T0 + i)
    const rpc = vi.fn()
      .mockResolvedValueOnce({ data: [{ key: CONTINUE_GATE_ROW, value: { since: T0, books: { odyssey: T0 + 9 } }, rev: 2, applied: false, conflict: true }], error: null })
      .mockImplementationOnce(async (_name: string, args: { p_value: unknown }) => ({ data: [{ key: CONTINUE_GATE_ROW, value: args.p_value, rev: 3, applied: true, conflict: false }], error: null }))
    const merged = await reconcileContinueGate('reader-a', null, { rpc } as never)
    expect(rpc).toHaveBeenCalledTimes(2)
    expect(rpc.mock.calls[1][1]).toMatchObject({ p_expected_rev: 2 })
    expect(merged.books).toEqual({ hamlet: T0 + 2, odyssey: T0 + 9 })
  })
})
