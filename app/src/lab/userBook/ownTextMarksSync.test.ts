// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readLabHighlights, writeLabHighlights, type LabHighlight } from '../labHighlights'
import { adoptUnassignedOwnTextMarks, guardOwnTextMarks, mergeIncomingLabMarks, mergeTextItems, OwnTextMarksSync, ownTextMarksBelongTo, ownTextMarksCanonical, readOwnedTextMarks, releaseOwnTextMarksGuard, startOwnTextMarksSync, textMarkOf, unassignedOwnTextMarkCount, type TextItem } from './ownTextMarksSync'
import { userBookId } from './userBookId'
import { useLabHighlights } from '../useLabHighlights'
import type { UserBookEdition } from './userEdition'

const HEX = 'ab'.repeat(12)
const OWNER = 'owner-a'
const edition: UserBookEdition = { format: 'tinct-user-edition-v1', converter: 7, title: 'Own', author: '', language: 'en', droppedImages: 0,
  chapters: [{ number: 1, title: 'Opening', paragraphs: ['These words are the exact source passage.'] }] }
const mark = (id = 'hl-1000-abcdef', updatedAt = 1000): LabHighlight => ({ id, bookId: userBookId(HEX), editionKey: 'own-en', chapterNumber: 1,
  paragraphIndex: 0, fromWord: 0, endParagraphIndex: 0, toWord: 2, text: 'These words', color: 'gold', updatedAt })
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const trust = () => localStorage.setItem(`tinct-addbook:text-marks-local:${OWNER}:${HEX}`, JSON.stringify(readLabHighlights().filter(mark => mark.bookId === userBookId(HEX))))
beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('sb-test-auth-token', JSON.stringify({ user: { id: OWNER } }))
  localStorage.setItem(`tinct-addbook:text-marks-owner:${HEX}`, OWNER)
  trust()
})
afterEach(() => { localStorage.clear(); vi.restoreAllMocks() })

describe('owned EPUB text marks', () => {
  it('calls a Window-brand-checked fetch with the global receiver for GET and PUT', async () => {
    const fileId = 'f'.repeat(32), methods: string[] = []
    const strict = async function (this: typeof globalThis, _url: RequestInfo | URL, init?: RequestInit) {
      if (this !== globalThis) throw new TypeError('Illegal invocation')
      methods.push(init?.method ?? 'GET')
      return init?.method === 'PUT' ? json({ rev: 1, fileId }) : json({ marks: [], rev: 0, fileId })
    }
    const controller = new OwnTextMarksSync(HEX, OWNER, edition, async () => 'token', strict as typeof fetch, fileId)
    expect(controller.changed([mark()])).toBe(true)
    await controller.open()
    await controller.sync()
    expect(methods).toContain('GET')
    expect(methods).toContain('PUT')
    controller.dispose()
  })
  it('sends a mark made just before the page is left, in a request that outlives it', async () => {
    for (const fileId of ['f'.repeat(32), undefined]) {
      const calls: Array<{ method: string; keepalive?: boolean; body?: { rev: number; marks: TextItem[]; expectedFileId?: string } }> = []
      const fetchImpl = async (_url: RequestInfo | URL, init?: RequestInit) => {
        calls.push({ method: init?.method ?? 'GET', keepalive: init?.keepalive, ...(init?.body ? { body: JSON.parse(String(init.body)) } : {}) })
        return init?.method === 'PUT' ? json({ rev: 5, fileId }) : json({ marks: [], rev: 4, fileId })
      }
      const controller = new OwnTextMarksSync(HEX, OWNER, edition, async () => 'token', fetchImpl as typeof fetch, fileId)
      await controller.open()
      controller.leaving()
      expect(calls.filter(call => call.method === 'PUT')).toEqual([])
      expect(controller.changed([mark()])).toBe(true)
      controller.leaving()
      expect(calls.filter(call => call.method === 'PUT')).toEqual([{ method: 'PUT', keepalive: true, body: { marks: [expect.objectContaining({ id: mark().id })], rev: 4, ...(fileId ? { expectedFileId: fileId } : {}) } }])
      await controller.sync()
      expect(calls[calls.length - 1]).toMatchObject({ method: 'PUT', body: { rev: 4 } })
      controller.dispose()
    }
  })
  it('hides hash-only marks when the owner file generation is missing', () => {
    writeLabHighlights([mark()]); trust()
    guardOwnTextMarks(HEX)
    expect(ownTextMarksCanonical(HEX)).toBe(true)
    expect(ownTextMarksBelongTo(HEX, OWNER)).toBe(false)
    expect(readOwnedTextMarks(HEX, OWNER)).toEqual([])
    releaseOwnTextMarksGuard(HEX)
  })
  it('keeps generation-bound marks in one owner record without touching hash-only global marks', async () => {
    const fileId = 'a'.repeat(32), nextId = 'b'.repeat(32), mine = mark(), catalogue = { ...mark('hl-1300-catalogue'), bookId: 'frankenstein' }
    writeLabHighlights([catalogue])
    const calls: Array<{ method: string; body?: { expectedFileId?: string; marks: TextItem[] } }> = []
    const fetchImpl = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ method: init?.method ?? 'GET', ...(init?.body ? { body: JSON.parse(String(init.body)) } : {}) })
      return init?.method === 'PUT' ? json({ rev: 1, fileId }) : json({ rev: 0, marks: [], fileId })
    })
    const first = new OwnTextMarksSync(HEX, OWNER, edition, async () => 'token', fetchImpl as typeof fetch, fileId)
    expect(first.importMarks([mine])).toBe(true)
    await first.open()
    expect(first.read()).toContainEqual(mine)
    expect(readLabHighlights()).toEqual([catalogue])
    expect(calls.find(call => call.method === 'PUT')?.body?.expectedFileId).toBe(fileId)
    first.dispose()
    const another = new OwnTextMarksSync(HEX, OWNER, edition, async () => null, fetchImpl as typeof fetch, nextId)
    expect(another.read()).toEqual([])
    expect(localStorage.getItem(`tinct-addbook:text-marks-canonical:${OWNER}:${HEX}:${fileId}`)).toContain(mine.id)
    another.dispose()
  })
  it('fences a mounted marks generation after a confirmed account 404 without erasing its raw record', async () => {
    const fileId = 'd'.repeat(32), fetchImpl = vi.fn(async () => json({ error: 'not_found' }, 404))
    const sync = new OwnTextMarksSync(HEX, OWNER, edition, async () => 'token', fetchImpl as typeof fetch, fileId)
    expect(sync.changed([mark()])).toBe(true)
    const raw = localStorage.getItem(`tinct-addbook:text-marks-canonical:${OWNER}:${HEX}:${fileId}`)
    await sync.open()
    expect(sync.isTrusted()).toBe(false)
    expect(readOwnedTextMarks(HEX, OWNER)).toEqual([])
    expect(sync.changed([mark('hl-2000-another')])).toBe(false)
    await sync.sync()
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    expect(localStorage.getItem(`tinct-addbook:text-marks-canonical:${OWNER}:${HEX}:${fileId}`)).toBe(raw)
    sync.dispose()
  })

  it('does not journal a deletion if its single canonical storage write fails', async () => {
    const fileId = 'c'.repeat(32), mine = mark()
    const controller = new OwnTextMarksSync(HEX, OWNER, edition, async () => null, undefined, fileId)
    expect(controller.importMarks([mine])).toBe(true)
    const original = Storage.prototype.setItem
    const quota = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === `tinct-addbook:text-marks-canonical:${OWNER}:${HEX}:${fileId}`) throw new DOMException('Quota', 'QuotaExceededError')
      return original.call(this, key, value)
    })
    controller.changed([])
    quota.mockRestore()
    expect(controller.read()).toEqual([mine])
    expect(JSON.parse(localStorage.getItem(`tinct-addbook:text-marks-canonical:${OWNER}:${HEX}:${fileId}`)!).items).not.toContainEqual(expect.objectContaining({ gone: true }))
    controller.dispose()
  })

  it('restores above a future-dated tombstone rather than reporting a false Undo', () => {
    const fileId = 'd'.repeat(32), future = Date.now() + 100_000, mine = mark('hl-1000-future', future)
    const controller = new OwnTextMarksSync(HEX, OWNER, edition, async () => null, undefined, fileId)
    expect(controller.importMarks([mine])).toBe(true)
    expect(controller.changed([])).toBe(true)
    const key = `tinct-addbook:text-marks-canonical:${OWNER}:${HEX}:${fileId}`
    const deleted = JSON.parse(localStorage.getItem(key)!)
    const tombstone = deleted.items.find((item: { id: string }) => item.id === mine.id)
    expect(tombstone).toMatchObject({ gone: true })
    expect(controller.importMarks([{ ...mine, updatedAt: Date.now() + 1 }])).toBe(true)
    const live = JSON.parse(localStorage.getItem(key)!).items.find((item: { id: string }) => item.id === mine.id)
    expect(live.gone).toBeUndefined()
    expect(live.u).toBeGreaterThan(tombstone.u)
    controller.dispose()
  })

  it('replaces only a verified same-ID original page mark; a newer changed note stays unresolved', () => {
    const fileId = 'd'.repeat(32), mine = mark('hl-1000-page', 1000)
    const controller = new OwnTextMarksSync(HEX, OWNER, edition, async () => null, undefined, fileId)
    const page = { v: 'epub-page-v1' as const, id: mine.id, page: 1, text: mine.text!, color: mine.color, at: 1000 }
    expect(controller.importPageMarks([page])).toBe(true)
    expect(controller.importMarks([mine])).toBe(true)
    expect(JSON.parse(localStorage.getItem(`tinct-addbook:text-marks-canonical:${OWNER}:${HEX}:${fileId}`)!).items).toContainEqual(expect.objectContaining({ id: mine.id, v: 'text-v1' }))
    controller.dispose()
    const changed = new OwnTextMarksSync(HEX, OWNER, edition, async () => null, undefined, 'e'.repeat(32))
    expect(changed.importPageMarks([{ ...page, note: 'Edited later', u: 2000 }])).toBe(true)
    expect(changed.importMarks([mine])).toBe(false)
    expect(changed.pageMarks()).toContainEqual(expect.objectContaining({ id: mine.id, note: 'Edited later' }))
    changed.dispose()
  })

  it('retains a deletion made while PUT is in flight and sends its tombstone at the next revision', async () => {
    const fileId = 'e'.repeat(32), mine = mark(), requests: Array<{ marks: TextItem[]; expectedFileId: string }> = []
    let release!: () => void, sent!: () => void
    const firstAck = new Promise<void>(resolve => { release = resolve })
    const firstSent = new Promise<void>(resolve => { sent = resolve })
    const fetchImpl = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method !== 'PUT') return json({ marks: [], rev: 0, fileId })
      requests.push(JSON.parse(String(init.body)))
      if (requests.length === 1) { sent(); await firstAck }
      return json({ rev: requests.length, fileId })
    })
    const controller = new OwnTextMarksSync(HEX, OWNER, edition, async () => 'token', fetchImpl as typeof fetch, fileId)
    controller.importMarks([mine])
    const pending = controller.open()
    await firstSent
    expect(controller.changed([])).toBe(true)
    release()
    await pending
    expect(requests).toHaveLength(2)
    expect(requests[0].marks).toContainEqual(expect.objectContaining({ id: mine.id, v: 'text-v1' }))
    expect(requests[1].marks).toContainEqual(expect.objectContaining({ id: mine.id, gone: true }))
    expect(requests[1].expectedFileId).toBe(fileId)
    controller.dispose()
  })

  it('fails closed and preserves malformed owner canonical bytes intact', () => {
    const fileId = 'a'.repeat(32), key = `tinct-addbook:text-marks-canonical:${OWNER}:${HEX}:${fileId}`
    for (const bad of [{ marks: [{ ...mark(), color: 'invalid' }], items: [], rev: 0, dirty: false },
      { marks: [], items: [null], rev: 0, dirty: true }]) {
      const raw = JSON.stringify(bad)
      localStorage.setItem(key, raw)
      expect(() => new OwnTextMarksSync(HEX, OWNER, edition, async () => 'token', vi.fn() as typeof fetch, fileId)).toThrow('canonical unreadable')
      expect(localStorage.getItem(key)).toBe(raw)
    }
  })
  it('keeps exact chapter/range/group anchors and refuses oversized records rather than truncating them', () => {
    const grouped = { ...mark(), groupId: 'hg-1234', groupText: 'These words', note: 'A note' }
    expect(textMarkOf(grouped, HEX, edition)).toMatchObject({ v: 'text-v1', id: grouped.id, groupId: 'hg-1234',
      anchor: { kind: 'range', editionKey: 'own-en', converter: 7, chapterNumber: 1, paragraphIndex: 0, fromWord: 0, endParagraphIndex: 0, toWord: 2 } })
    expect(textMarkOf({ ...grouped, kind: 'chapter' }, HEX, edition)?.anchor).toEqual({ kind: 'chapter', editionKey: 'own-en', converter: 7, chapterNumber: 1 })
    expect(textMarkOf({ ...grouped, note: 'x'.repeat(4001) }, HEX, edition)).toBeNull()
    expect(textMarkOf({ ...grouped, endParagraphIndex: 99 }, HEX, edition)).toBeNull()
  })

  it('merges by timestamp and keeps tombstones through a stale conflict', async () => {
    const local = mark()
    writeLabHighlights([local])
    trust()
    const old = textMarkOf(local, HEX, edition)!
    const remote = { ...old, id: 'hl-900-other', at: 900 }
    const deleted = { id: local.id, gone: true as const, u: 3000 }
    const calls: Array<{ method: string; body?: { marks: TextItem[]; rev: number } }> = []
    let writes = 0
    const fetchImpl = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      const method = init?.method ?? 'GET', body = init?.body ? JSON.parse(String(init.body)) : undefined
      calls.push({ method, body })
      if (method === 'GET') return json({ marks: [remote], rev: 1 })
      if (++writes === 1) return json({ marks: [remote, deleted], rev: 2, error: 'conflict' }, 409)
      return json({ rev: 3 })
    })
    const sync = new OwnTextMarksSync(HEX, OWNER, edition, async () => 'synthetic', fetchImpl as typeof fetch)
    await sync.open()
    expect(calls.map(c => c.method)).toEqual(['GET', 'PUT', 'PUT'])
    expect(calls[1].body?.rev).toBe(1)
    expect(calls[2].body?.rev).toBe(2)
    expect(calls[2].body?.marks).toContainEqual(deleted)
    expect(readLabHighlights().some(h => h.id === local.id)).toBe(false)
    expect(readLabHighlights().some(h => h.id === remote.id)).toBe(true)
    const saved = JSON.parse(localStorage.getItem(`tinct-addbook:text-marks-sync:${OWNER}:${HEX}`)!)
    expect(saved.rev).toBe(3)
    expect(saved.items).toContainEqual(deleted)
    sync.dispose()
  })

  it('creates a tombstone for a deliberate local removal without deleting unrelated books', async () => {
    const mine = mark()
    const other = { ...mark('hl-1100-other'), bookId: userBookId('cd'.repeat(12)) }
    writeLabHighlights([mine, other])
    trust()
    const fetchImpl = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => init?.method === 'PUT' ? json({ rev: 1 }) : json({ marks: [], rev: 0 }))
    const sync = new OwnTextMarksSync(HEX, OWNER, edition, async () => 'synthetic', fetchImpl as typeof fetch)
    await sync.open()
    sync.changed([other])
    const saved = JSON.parse(localStorage.getItem(`tinct-addbook:text-marks-sync:${OWNER}:${HEX}`)!)
    expect(saved.items).toContainEqual(expect.objectContaining({ id: mine.id, gone: true }))
    expect(readLabHighlights()).toContainEqual(other)
    sync.dispose()
  })

  // 16 Nov 2026: a note made in the blank margin (a point, toWord === fromWord) could not be represented, so no
  // highlight or note of Anders's own EPUB was kept anywhere but memory, and all were gone after a reload.
  it('keeps and uploads a blank-margin note (a point) with the other marks of an own book', async () => {
    const fileId = 'e'.repeat(32)
    const point: LabHighlight = { ...mark('hl-1400-margin'), fromWord: 3, toWord: 3, text: '', note: 'A margin note' }
    const start: LabHighlight = { ...mark('hl-1401-start'), fromWord: 0, toWord: 0, text: '', note: 'At the first word' }
    expect(textMarkOf(point, HEX, edition)?.anchor).toMatchObject({ kind: 'range', paragraphIndex: 0, fromWord: 3, endParagraphIndex: 0, toWord: 4 })
    // It comes back from the account as the same point, on another device too.
    expect(mergeIncomingLabMarks([], [textMarkOf(point, HEX, edition)!], HEX, edition)).toEqual([expect.objectContaining({ id: point.id, fromWord: 3, toWord: 3, note: 'A margin note' })])
    // A selected one-word highlight keeps its word.
    expect(mergeIncomingLabMarks([], [textMarkOf({ ...mark('hl-1403-word'), toWord: 1, text: 'These' }, HEX, edition)!], HEX, edition)).toEqual([expect.objectContaining({ toWord: 1 })])
    expect(textMarkOf(start, HEX, edition)).not.toBeNull()
    expect(textMarkOf({ ...mark('hl-1402-back'), fromWord: 3, toWord: 2 }, HEX, edition)).toBeNull()
    const puts: TextItem[][] = []
    const fetchImpl = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === 'PUT') { puts.push(JSON.parse(String(init.body)).marks); return json({ rev: 1, fileId }) }
      return json({ rev: 0, marks: [], fileId })
    })
    const controller = new OwnTextMarksSync(HEX, OWNER, edition, async () => 'token', fetchImpl as typeof fetch, fileId)
    expect(controller.changed([point, mark()])).toBe(true)
    await controller.sync()
    expect(controller.read().map(m => m.id).sort()).toEqual([mark().id, point.id].sort())
    expect(puts.at(-1)?.map(item => item.id)).toEqual(expect.arrayContaining([point.id, mark().id]))
    controller.dispose()
  })

  it('keeps every mark on this device when one cannot be uploaded, and uploads the others', async () => {
    const fileId = 'e'.repeat(32), tooLong = { ...mark('hl-1500-long'), note: 'x'.repeat(4001) }
    let stored: TextItem[] = [], rev = 0
    const fetchImpl = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === 'PUT') { stored = JSON.parse(String(init.body)).marks; return json({ rev: ++rev, fileId }) }
      return json({ rev, marks: stored, fileId })
    })
    const controller = new OwnTextMarksSync(HEX, OWNER, edition, async () => 'token', fetchImpl as typeof fetch, fileId)
    expect(controller.changed([mark(), tooLong])).toBe(true)
    await controller.sync()
    expect(stored.map(item => item.id)).toEqual([mark().id])
    const again = new OwnTextMarksSync(HEX, OWNER, edition, async () => null, undefined, fileId)
    expect(again.read().map(m => m.id).sort()).toEqual([mark().id, tooLong.id].sort())
    controller.dispose(); again.dispose()
  })

  it('a note that grew too long for the account keeps its new text here, and is not deleted there', async () => {
    const fileId = 'e'.repeat(32), short = { ...mark(), note: 'Short' }, long = { ...short, note: 'x'.repeat(4001), updatedAt: 5000 }
    let stored: TextItem[] = [], rev = 0
    const fetchImpl = async (_url: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === 'PUT') { stored = JSON.parse(String(init.body)).marks; return json({ rev: ++rev, fileId }) }
      return json({ rev, marks: stored, fileId })
    }
    const controller = new OwnTextMarksSync(HEX, OWNER, edition, async () => 'token', fetchImpl as typeof fetch, fileId)
    controller.changed([short]); await controller.sync()
    controller.changed([long, mark('hl-1600-later')]); await controller.sync()
    expect(stored.find(item => item.id === short.id)).toMatchObject({ note: 'Short' })
    expect(stored.map(item => item.id)).toContain('hl-1600-later')
    expect(controller.read().find(item => item.id === short.id)?.note).toBe(long.note)
    expect(mergeIncomingLabMarks([long], stored, HEX, edition).filter(item => item.id === long.id)).toEqual([long])
    controller.dispose()
  })

  it('a note on blank paper beside a two-page spread, and every mark after it, are kept and sent', async () => {
    const fileId = 'e'.repeat(32), puts: TextItem[][] = []
    const paper = { ...mark('hl-1700-paper'), fromWord: 3, toWord: 3, text: '', note: 'In the margin', spreadPoint: { x: .73, dy: -.12, facing: true as const } }
    const moved = { ...mark('hl-1701-moved'), spreadPoint: undefined }
    const fetchImpl = async (_url: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === 'PUT') { puts.push(JSON.parse(String(init.body)).marks); return json({ rev: puts.length, fileId }) }
      return json({ rev: 0, marks: [], fileId })
    }
    const controller = new OwnTextMarksSync(HEX, OWNER, edition, async () => 'token', fetchImpl as typeof fetch, fileId)
    expect(controller.changed([paper, moved, mark('hl-1702-after')])).toBe(true)
    await controller.sync()
    const again = new OwnTextMarksSync(HEX, OWNER, edition, async () => null, undefined, fileId)
    expect(again.read().map(item => [item.id, item.note])).toEqual(expect.arrayContaining([[paper.id, 'In the margin'], [moved.id, undefined], ['hl-1702-after', undefined]]))
    expect(puts.at(-1)).toHaveLength(3)
    expect(localStorage.getItem(`tinct-addbook:text-marks-canonical:${OWNER}:${HEX}:${fileId}`)).not.toContain('spreadPoint')
    controller.dispose(); again.dispose()
  })

  it('a broken mark stays on this device beside the record, and the others are saved and sent', async () => {
    const fileId = 'e'.repeat(32), key = `tinct-addbook:text-marks-refused:${OWNER}:${HEX}:${fileId}`, puts: TextItem[][] = []
    const broken = { ...mark('hl-1800-broken'), color: 'teal', note: 'Still mine' } as unknown as LabHighlight
    const fetchImpl = async (_url: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === 'PUT') { puts.push(JSON.parse(String(init.body)).marks); return json({ rev: puts.length, fileId }) }
      return json({ rev: 0, marks: [], fileId })
    }
    const controller = new OwnTextMarksSync(HEX, OWNER, edition, async () => 'token', fetchImpl as typeof fetch, fileId)
    expect(controller.changed([broken, mark()])).toBe(true)
    await controller.sync()
    expect(puts.at(-1)?.map(item => item.id)).toEqual([mark().id])
    expect(localStorage.getItem(key)).toContain('Still mine')
    controller.dispose()
    const again = new OwnTextMarksSync(HEX, OWNER, edition, async () => null, undefined, fileId)
    expect(again.read().map(item => item.id)).toEqual([mark().id])
    again.changed([mark(), mark('hl-1801-next')])
    expect(localStorage.getItem(key)).toContain('Still mine')
    again.changed([mark(), broken]); again.changed([mark()])
    expect(localStorage.getItem(key)).toBeNull()
    again.dispose()
  })

  const accountOf = (fileId: string, items: LabHighlight[]) => {
    const state = { marks: items.map(item => textMarkOf(item, HEX, edition)!) as TextItem[], rev: 1 }
    const fetchImpl = (async (_url: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === 'PUT') { state.marks = JSON.parse(String(init.body)).marks; return json({ rev: ++state.rev, fileId }) }
      return json({ rev: state.rev, marks: state.marks, fileId })
    }) as typeof fetch
    const add = (item: LabHighlight) => { state.marks = [...state.marks, textMarkOf(item, HEX, edition)!]; state.rev++ }
    return { state, add, gone: () => state.marks.filter(item => 'gone' in item).map(item => item.id), fetchImpl,
      open: () => new OwnTextMarksSync(HEX, OWNER, edition, async () => 'token', fetchImpl, fileId) }
  }
  for (const note of ['An edit', 'x'.repeat(4001)]) it(`a mark that came while a note of ${note.length} characters was saved from an older list is not deleted; removed later, it is`, async () => {
    const other = mark('hl-1900-elsewhere'), account = accountOf('e'.repeat(32), [mark()]), sync = account.open()
    await sync.open()
    const stale = sync.read().map(item => ({ ...item, note, updatedAt: 5200 }))
    sync.changed(stale)
    account.add(other); await sync.sync()
    // Read for another purpose: the reader's own list still lacks it.
    expect(sync.read()).toHaveLength(2)
    expect(sync.changed(stale)).toBe(true); sync.changed(stale); await sync.sync()
    expect(account.gone()).toEqual([])
    expect(sync.read().map(item => [item.id, item.note]).sort()).toEqual([[mark().id, note], [other.id, undefined]].sort())
    sync.changed(sync.read()); sync.changed(sync.read().filter(item => item.id !== other.id)); await sync.sync()
    expect(account.gone()).toEqual([other.id])
    expect(sync.read().map(item => [item.id, item.note])).toEqual([[mark().id, note]])
    sync.dispose()
  })
  it('a mark that came as the reader undid a deletion is not deleted by the list they had', async () => {
    const other = mark('hl-1904-elsewhere'), account = accountOf('e'.repeat(32), [mark()]), sync = account.open()
    await sync.open(); sync.changed(sync.read()); sync.changed([])
    account.add(other); await sync.sync()
    const back = { ...mark(), updatedAt: Date.now() + 1000 }
    expect(sync.importMarks([back])).toBe(true)
    sync.changed([back]); await sync.sync()
    expect(account.gone()).toEqual([])
    sync.dispose()
  })
  for (const length of [4000, 4001]) it(`a note edited to ${length} characters after another device deleted it keeps the edit`, async () => {
    const account = accountOf('e'.repeat(32), [mark()]), sync = account.open()
    await sync.open(); sync.changed(sync.read())
    account.state.marks = [{ id: mark().id, gone: true, u: 3000 }]; account.state.rev++
    const edited = { ...mark(), note: 'x'.repeat(length), updatedAt: 5000 }
    expect(sync.changed([edited])).toBe(true); await sync.sync()
    expect(sync.read().map(item => item.note?.length)).toEqual([length])
    expect(mergeIncomingLabMarks([edited], account.state.marks, HEX, edition).map(item => item.note?.length)).toEqual([length])
    sync.dispose()
  })
  it('a mark a full device could not write down is not deleted from the account', async () => {
    const fileId = 'e'.repeat(32), other = mark('hl-1901-full'), account = accountOf(fileId, [mark(), other])
    const elsewhere = new OwnTextMarksSync(HEX, OWNER, { ...edition, converter: 99 }, async () => 'token', account.fetchImpl, fileId)
    await elsewhere.open(); elsewhere.dispose()
    const write = Storage.prototype.setItem
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (value.length > (this.getItem(key)?.length ?? 0) && key.includes('canonical')) throw new DOMException('Quota', 'QuotaExceededError')
      write.call(this, key, value)
    })
    const sync = account.open()
    await sync.open(); sync.changed(sync.read()); full.mockRestore(); sync.changed([]); await sync.sync()
    expect(account.gone()).toEqual([])
    sync.dispose()
  })
  it('in the open reader, one mark removed while another comes from the account deletes that one only', async () => {
    const fileId = 'e'.repeat(32), kept = mark(), target = mark('hl-1902-target'), other = mark('hl-1903-coming')
    const account = accountOf(fileId, [kept, target]), sync = startOwnTextMarksSync(HEX, OWNER, edition, fileId)
    Object.assign(sync, { fetchImpl: account.fetchImpl, token: async () => 'token' })
    await sync.open()
    const hook = renderHook(() => useLabHighlights(1, { bookId: userBookId(HEX), editionKey: 'own-en', paragraphs: edition.chapters[0].paragraphs }))
    act(() => hook.result.current.setNote(kept.id, 'x'.repeat(4001)))
    await act(async () => { account.add(other); await sync.sync(); expect(hook.result.current.remove(target.id)).toBe(true) })
    await act(async () => { await sync.sync() })
    expect(account.gone()).toEqual([target.id])
    expect(hook.result.current.allHighlights.map(item => [item.id, item.note?.length]).sort()).toEqual([[kept.id, 4001], [other.id, undefined]].sort())
    act(() => { expect(hook.result.current.remove(other.id)).toBe(true) }); await sync.sync()
    expect(account.gone().sort()).toEqual([target.id, other.id].sort())
    hook.unmount(); sync.dispose(); releaseOwnTextMarksGuard(HEX)
  })

  it('refuses to upload a partial set when a local mark cannot be represented', async () => {
    writeLabHighlights([mark(), { ...mark('hl-1200-other'), note: 'x'.repeat(4001) }])
    trust()
    const fetchImpl = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => json({ marks: [], rev: 0 }))
    const sync = new OwnTextMarksSync(HEX, OWNER, edition, async () => 'synthetic', fetchImpl as typeof fetch)
    await sync.open()
    expect(fetchImpl).not.toHaveBeenCalled()
    expect(readLabHighlights()).toHaveLength(2)
    sync.dispose()
  })

  it('a newer deletion wins, and the older local mark cannot resurrect it', () => {
    const live = textMarkOf(mark(), HEX, edition)!
    expect(mergeTextItems([live], [{ id: live.id, gone: true, u: 2000 }])).toEqual([{ id: live.id, gone: true, u: 2000 }])
  })

  it('sends PDF Tinct text marks to the PDF source-word route, never page geometry', async () => {
    const pdfEdition = { ...edition, source: 'pdf' as const }
    const mine = mark()
    writeLabHighlights([mine]); trust()
    const fetchImpl = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => init?.method === 'PUT' ? json({ rev: 1 }) : json({ marks: [], rev: 0 }))
    const sync = new OwnTextMarksSync(HEX, OWNER, pdfEdition, async () => 'token', fetchImpl as typeof fetch)
    await sync.open()
    expect(fetchImpl).toHaveBeenCalledWith(`/api/user-books/text-marks/${HEX}`, expect.objectContaining({ method: 'GET' }))
    expect(fetchImpl).toHaveBeenCalledWith(`/api/user-books/text-marks/${HEX}`, expect.objectContaining({ method: 'PUT' }))
    sync.dispose()
  })

  it('keeps marks from another account on the same bytes isolated and restores the first owner later', async () => {
    const a = mark()
    writeLabHighlights([a])
    trust()
    const fetchImpl = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => init?.method === 'PUT' ? json({ rev: 1 }) : json({ marks: [], rev: 0 }))
    const first = new OwnTextMarksSync(HEX, OWNER, edition, async () => 'a', fetchImpl as typeof fetch)
    await first.open()
    first.dispose()
    fetchImpl.mockClear()
    localStorage.setItem('sb-test-auth-token', JSON.stringify({ user: { id: 'owner-b' } }))
    const second = new OwnTextMarksSync(HEX, 'owner-b', edition, async () => 'b', fetchImpl as typeof fetch)
    await second.open()
    expect(readLabHighlights()).not.toContainEqual(a)
    expect(fetchImpl.mock.calls.filter(([, init]) => init?.method === 'PUT')).toHaveLength(0)
    second.dispose()
    localStorage.setItem('sb-test-auth-token', JSON.stringify({ user: { id: OWNER } }))
    const again = new OwnTextMarksSync(HEX, OWNER, edition, async () => 'a', fetchImpl as typeof fetch)
    expect(readLabHighlights()).toContainEqual(a)
    again.dispose()
  })

  it('archives owner-unknown marks without attributing them to the currently signed-in account', async () => {
    localStorage.removeItem(`tinct-addbook:text-marks-owner:${HEX}`)
    writeLabHighlights([mark()])
    const fetchImpl = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => json({ marks: [], rev: 0 }))
    const sync = new OwnTextMarksSync(HEX, OWNER, edition, async () => 'a', fetchImpl as typeof fetch)
    await sync.open()
    expect(readLabHighlights()).toEqual([])
    expect(JSON.parse(localStorage.getItem(`tinct-addbook:text-marks-unassigned:${HEX}`)!)).toContainEqual(mark())
    expect(fetchImpl.mock.calls.filter(([, init]) => init?.method === 'PUT')).toHaveLength(0)
    sync.dispose()
  })

  it('a failed account switch preserves every existing local highlight atomically', () => {
    const a = mark(), catalogue = { ...mark('hl-1300-catalogue'), bookId: 'frankenstein' }
    writeLabHighlights([a, catalogue])
    trust()
    localStorage.setItem('sb-test-auth-token', JSON.stringify({ user: { id: 'owner-b' } }))
    const original = Storage.prototype.setItem
    const quota = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === 'tinct-lab-highlights') throw new DOMException('Quota exceeded', 'QuotaExceededError')
      return original.call(this, key, value)
    })
    expect(() => new OwnTextMarksSync(HEX, 'owner-b', edition, async () => 'b', vi.fn() as typeof fetch)).toThrow()
    quota.mockRestore()
    expect(readLabHighlights()).toEqual([a, catalogue])
    expect(localStorage.getItem(`tinct-addbook:text-marks-owner:${HEX}`)).toBe(OWNER)
    expect(JSON.parse(localStorage.getItem(`tinct-addbook:text-marks-local:${OWNER}:${HEX}`)!)).toEqual([a])
  })

  it('a failed final owner marker cannot expose the new owner projection to the old owner', () => {
    const a = mark(), b = { ...mark('hl-2000-bbbbbb'), text: 'Other words' }
    writeLabHighlights([a]); trust()
    localStorage.setItem(`tinct-addbook:text-marks-local:owner-b:${HEX}`, JSON.stringify([b]))
    localStorage.setItem('sb-test-auth-token', JSON.stringify({ user: { id: 'owner-b' } }))
    const original = Storage.prototype.setItem
    const failing = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === `tinct-addbook:text-marks-owner:${HEX}`) throw new DOMException('Quota exceeded', 'QuotaExceededError')
      return original.call(this, key, value)
    })
    const switched = new OwnTextMarksSync(HEX, 'owner-b', edition, async () => 'b', vi.fn() as typeof fetch)
    failing.mockRestore()
    expect(readLabHighlights()).toEqual([b])
    switched.dispose()
    localStorage.setItem('sb-test-auth-token', JSON.stringify({ user: { id: OWNER } }))
    const reopened = new OwnTextMarksSync(HEX, OWNER, edition, async () => 'a', vi.fn() as typeof fetch)
    expect(readLabHighlights()).toEqual([a])
    expect(unassignedOwnTextMarkCount(HEX, OWNER)).toBe(0)
    expect(adoptUnassignedOwnTextMarks(HEX, OWNER)).toBe(false)
    expect(localStorage.getItem(`tinct-addbook:text-marks-local:owner-b:${HEX}`)).toBe(JSON.stringify([b]))
    reopened.dispose()
  })

  it('a failed owner backup write leaves the previous owner projection intact', () => {
    const a = mark()
    writeLabHighlights([a]); trust()
    localStorage.setItem('sb-test-auth-token', JSON.stringify({ user: { id: 'owner-b' } }))
    const original = Storage.prototype.setItem
    const failing = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === `tinct-addbook:text-marks-local:owner-b:${HEX}`) throw new DOMException('Quota exceeded', 'QuotaExceededError')
      return original.call(this, key, value)
    })
    expect(() => new OwnTextMarksSync(HEX, 'owner-b', edition, async () => 'b', vi.fn() as typeof fetch)).toThrow()
    failing.mockRestore()
    expect(readLabHighlights()).toEqual([a])
    expect(localStorage.getItem(`tinct-addbook:text-marks-owner:${HEX}`)).toBe(OWNER)
  })
})
