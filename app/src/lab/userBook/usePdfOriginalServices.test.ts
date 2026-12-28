// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { PdfOriginalGeometry } from './usePdfOriginalServices'
import type { PdfOriginalSelection } from '../sharedReader/pdf/PdfOriginalSurface'
import { buildMarginSystemParts, parseCompanionRequest } from '../../companion/companionRequest'
import { appendLabChatTurnTo } from '../labChatHistory'
import { userBookId } from './userBookId'

const HEX = 'ab'.repeat(12), OWNER = 'owner-a', FILE = '1'.repeat(32), NEXT = '2'.repeat(32)
const selection: PdfOriginalSelection = { page: 3, text: 'The selected original words', rects: [[3, .1, .2, .3, .04]] }
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status })
const auth = (owner: string) => localStorage.setItem('sb-test-auth-token', JSON.stringify({ user: { id: owner } }))
beforeEach(() => { localStorage.clear(); auth(OWNER) })
afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); vi.useRealTimers() })

it('keeps four-coordinate page marks and five-coordinate cards separate, preserving recap turns and tombstones', async () => {
  const api = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    if (String(url) === '/api/user-books') return json({ books: [{ id: FILE, type: 'pdf', sha256: HEX + '0'.repeat(40) }] })
    if (init?.method === 'GET') return json({ [String(url).includes('/marks/') ? 'marks' : 'cards']: [], rev: 0, fileId: FILE })
    return json({ rev: 1, fileId: FILE })
  })
  const service = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => 'test-token', api as typeof fetch)
  expect(service.saveHighlight(selection, 'sage')).toBe(true)
  expect(service.marks[0].rects).toEqual([[.1, .2, .3, .04]])
  expect(service.saveNote(selection, 'A page note')).toBe(true)
  expect(service.saveCard(selection, 'recap', 'This is the summary.', { question: 'Summarize this page.', turns: [
    { role: 'user', content: 'Summarize this page.' }, { role: 'assistant', content: 'This is the summary.' },
  ] })).toBe(true)
  expect(service.cards[0].kind).toBe('recap')
  const id = service.marks[0].id
  const undo = service.removeMark(id)
  expect(service.marks.some(mark => mark.id === id)).toBe(false)
  await service.open()
  const writes = api.mock.calls.filter(([, init]) => init?.method === 'PUT').map(([, init]) => JSON.parse(String(init!.body)))
  expect(writes).toHaveLength(2)
  expect(writes.every(body => body.expectedFileId === FILE && body.rev === 0)).toBe(true)
  expect(writes.find(body => body.cards)?.cards[0]).toMatchObject({ kind: 'ask', page: 3,
    rects: [[3, .1, .2, .3, .04]], turns: [{ role: 'user', content: 'Summarize this page.' }, { role: 'assistant', content: 'This is the summary.' }], data: { action: 'recap' } })
  expect(writes.find(body => body.marks)?.marks).toContainEqual(expect.objectContaining({ id, gone: true }))
  undo?.()
  expect(service.marks.some(mark => mark.id === id)).toBe(true)
  service.dispose()
})

it('merges a revision conflict without losing remote marks and refuses an old generation', async () => {
  let active = FILE, marks: unknown[] = [], rev = 0, conflicts = 0
  const api = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    if (String(url) === '/api/user-books') return json({ books: [{ id: active, type: 'pdf', sha256: HEX + '0'.repeat(40) }] })
    if (init?.method === 'GET') return json({ marks, rev, fileId: active })
    const body = JSON.parse(String(init?.body)) as { marks: unknown[]; rev: number; expectedFileId: string }
    if (body.expectedFileId !== active) return json({ error: 'generation_conflict', fileId: active }, 409)
    if (!conflicts++) {
      marks = [{ id: 'other123', page: 4, rects: [[.2, .3, .1, .04]], text: 'Other device', color: 'sky', at: 100, u: 100 }]
      rev = 1
      return json({ marks, rev, fileId: active }, 409)
    }
    marks = body.marks; rev++
    return json({ rev, fileId: active })
  })
  const service = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => 'test-token', api as typeof fetch)
  expect(service.saveHighlight(selection, 'gold')).toBe(true)
  await service.sync('marks')
  expect(service.marks.map(mark => mark.text)).toEqual(['The selected original words', 'Other device'])
  expect(marks).toHaveLength(2)
  active = NEXT
  expect(service.saveHighlight(selection, 'rose')).toBe(true) // its old-generation local copy stays offline
  const prior = api.mock.calls.filter(([, init]) => init?.method === 'PUT').length
  await service.sync('marks')
  expect(api.mock.calls.filter(([, init]) => init?.method === 'PUT')).toHaveLength(prior)
  expect(marks).toHaveLength(2)
  service.dispose()
  const replacement = new PdfOriginalGeometry(HEX, OWNER, NEXT, async () => null, api as typeof fetch)
  expect(replacement.marks).toEqual([])
  replacement.dispose()
})

it('hides a stale PDF geometry journal when deletion races after its account-list ownership check', async () => {
  const api = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    if (String(url) === '/api/user-books') return json({ books: [{ id: FILE, type: 'pdf', sha256: HEX + '0'.repeat(40) }] })
    if (init?.method === 'GET') return json({ error: 'not_found' }, 404)
    throw new Error('A deleted generation must not be rewritten')
  })
  const service = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => 'token', api as typeof fetch)
  expect(service.saveHighlight(selection, 'gold')).toBe(true)
  const raw = localStorage.getItem(`tinct-addbook:pdf-original-marks:${OWNER}:${FILE}:${HEX}`)
  await service.sync('marks')
  expect(api.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(false)
  expect(service.marks).toEqual([])
  expect(service.saveHighlight(selection, 'rose')).toBe(false)
  expect(localStorage.getItem(`tinct-addbook:pdf-original-marks:${OWNER}:${FILE}:${HEX}`)).toBe(raw)
  service.dispose()
})

it('does not reveal or mutate a prior owner’s same-hash journals after an account switch', async () => {
  const api = vi.fn(async () => json({ books: [] }))
  const old = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => 'token', api as typeof fetch)
  old.saveHighlight(selection, 'gold')
  auth('owner-b')
  expect(old.marks).toEqual([])
  expect(old.saveNote(selection, 'No cross-owner note')).toBe(false)
  expect(old.removeMark('anything')).toBeNull()
  await old.open()
  expect(api).not.toHaveBeenCalled()
  old.dispose()
  const other = new PdfOriginalGeometry(HEX, 'owner-b', FILE, async () => null, api as typeof fetch)
  expect(other.marks).toEqual([])
  other.dispose()
})

it('preserves a new local annotation while an older PUT awaits, then sends both', async () => {
  let release!: () => void
  const barrier = new Promise<void>(resolve => { release = resolve })
  let puts = 0, received: Array<{ marks: Array<{ text?: string }> }> = []
  const api = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    if (String(url) === '/api/user-books') return json({ books: [{ id: FILE, type: 'pdf', sha256: HEX + '0'.repeat(40) }] })
    if (init?.method === 'GET') return json({ marks: [], rev: 0, fileId: FILE })
    const body = JSON.parse(String(init?.body)) as { marks: Array<{ text?: string }> }
    received.push(body)
    if (++puts === 1) await barrier
    return json({ rev: puts, fileId: FILE })
  })
  const service = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => 'token', api as typeof fetch)
  service.saveHighlight(selection, 'gold')
  const syncing = service.sync('marks')
  await vi.waitFor(() => expect(puts).toBe(1))
  service.saveNote({ ...selection, text: 'Later words' }, 'A second note')
  release()
  await syncing
  expect(service.marks.map(mark => mark.text).sort()).toEqual(['Later words', 'The selected original words'])
  expect(received[received.length - 1]?.marks.map(mark => mark.text).sort()).toEqual(['Later words', 'The selected original words'])
  service.dispose()
})

it('retries a transient failed PUT from its owner journal without requiring another edit', async () => {
  vi.useFakeTimers()
  let puts = 0, server: unknown[] = []
  const api = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    if (String(url) === '/api/user-books') return json({ books: [{ id: FILE, type: 'pdf', sha256: HEX + '0'.repeat(40) }] })
    if (init?.method === 'GET') return json({ marks: server, rev: 0, fileId: FILE })
    puts++
    if (puts === 1) return json({ error: 'temporary' }, 503)
    server = JSON.parse(String(init?.body)).marks
    return json({ rev: 1, fileId: FILE })
  })
  const service = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => 'token', api as typeof fetch)
  expect(service.saveHighlight(selection, 'gold')).toBe(true)
  await service.sync('marks')
  expect(puts).toBe(1)
  await vi.advanceTimersByTimeAsync(1500)
  expect(puts).toBe(2)
  expect(server).toContainEqual(expect.objectContaining({ text: selection.text }))
  service.dispose()
})

it('fails closed on a malformed canonical record without replacing its bytes', () => {
  const key = `tinct-addbook:pdf-original-cards:${OWNER}:${FILE}:${HEX}`
  const broken = JSON.stringify({ items: [{}], rev: 3, dirty: true })
  localStorage.setItem(key, broken)
  expect(() => new PdfOriginalGeometry(HEX, OWNER, FILE, async () => null)).toThrow('unreadable')
  expect(localStorage.getItem(key)).toBe(broken)
})

it('keeps an oversized local card journal untouched instead of accepting a Worker-truncated sync', () => {
  const storageKey = `tinct-addbook:pdf-original-cards:${OWNER}:${FILE}:${HEX}`
  const card = { id: 'original123', kind: 'ask', page: 3, rects: [[3, .1, .2, .3, .04]], text: 'Source',
    turns: [{ role: 'assistant', content: 'A'.repeat(12_001) }], at: 100, u: 100 }
  const raw = JSON.stringify({ items: [card], rev: 0, dirty: true })
  localStorage.setItem(storageKey, raw)
  expect(() => new PdfOriginalGeometry(HEX, OWNER, FILE, async () => null)).toThrow('unreadable')
  expect(localStorage.getItem(storageKey)).toBe(raw)
  localStorage.setItem(storageKey, JSON.stringify({ items: [{ ...card, turns: [{ role: 'assistant', content: 'Saved' }], text: 'A'.repeat(2001) }], rev: 0, dirty: true }))
  expect(() => new PdfOriginalGeometry(HEX, OWNER, FILE, async () => null)).toThrow('unreadable')
})

it('sends only the selected private page with its citation marker in a valid Worker companion request', async () => {
  const requests: unknown[] = []
  const api = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    if (String(url) === '/api/user-books') return json({ books: [{ id: FILE, type: 'pdf', sha256: HEX + '0'.repeat(40) }] })
    const body = JSON.parse(String(init?.body)) as { companion: unknown }
    requests.push(body.companion)
    return json({ content: [{ text: 'The page explains this point.' }], stop_reason: 'end_turn' })
  })
  const service = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => 'token', api as typeof fetch,
    undefined, { title: 'My annotated original', author: 'Its author' })
  expect(await service.ask(selection, 'factcheck')).toContain('page')
  expect(requests[0]).toMatchObject({ context: { bookTitle: 'My annotated original', bookAuthor: 'Its author' } })
  const parsed = parseCompanionRequest(requests[0])
  expect(parsed).toMatchObject({ intent: 'factcheck', pdf: true, context: { pageNumber: 3 } })
  expect(parsed?.context?.paragraphs).toEqual(['<page n="3">\nThe selected original words\n</page>'])
  expect(await service.askQuizCheck?.(selection, { question: 'What?', expected: 'A point.', answer: 'A point.' })).toContain('page')
  expect(parseCompanionRequest(requests[1])).toMatchObject({ intent: 'quiz_check', pdf: true, quizCheck: { answer: 'A point.' } })
  const crossPage = { ...selection, text: 'Last words First words', rects: [[3, .1, .9, .3, .04], [4, .1, .1, .3, .04]] as PdfOriginalSelection['rects'], pages: [{ n: 3, text: 'Last words' }, { n: 4, text: 'First words' }] }
  await service.askQuizCheck(crossPage, { question: 'What?', expected: 'A point.', answer: 'A point.' })
  expect(requests[2]).toMatchObject({ context: { pages: crossPage.pages } })
  service.setBookMetadata({ title: 'Renamed original', author: 'Edited author' })
  expect(await service.ask(selection, 'define')).toContain('page')
  expect(requests[3]).toMatchObject({ context: { bookTitle: 'Renamed original', bookAuthor: 'Edited author' } })
  service.dispose()
})

it('hands real visible page text to the existing own-book narration player without changing PDF place', async () => {
  const play = vi.fn(), snapshot = vi.fn(() => ({ available: true }))
  let source: { chapters: () => Array<{ number: number }>; chapter: (page: number) => Promise<{ paragraphs: string[] } | null> } | undefined
  const player = { attachOwn: vi.fn(value => { source = value }), play, snapshot }
  const service = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => null, vi.fn() as typeof fetch, player as never)
  service.setPdfPageText(1, 'Printed first page.', 2)
  service.setPdfPageText(2, '', 2)
  expect(source?.chapters().map(chapter => chapter.number)).toEqual([1, 2])
  expect(await source?.chapter(1)).toMatchObject({ paragraphs: ['Printed first page.'] })
  service.listen?.(1, 'Printed first page.')
  expect(play).toHaveBeenCalledWith({ chapterNumber: 1, paragraphIndex: 0, wordIndex: 0 })
  service.listen?.(2, '')
  expect(play).toHaveBeenCalledTimes(1)
  auth('owner-b')
  service.listen?.(1, 'Printed first page.')
  expect(play).toHaveBeenCalledTimes(1)
  service.dispose()
})

it('a Play that finds nothing to read says so; the voice reaching the end of the book does not', async () => {
  let source: { chapter: (page: number) => Promise<unknown> } | undefined
  const play = vi.fn()
  const player = { attachOwn: vi.fn(value => { source = value }), play, prime: vi.fn(), snapshot: () => ({ available: true }) }
  const service = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => null, vi.fn() as typeof fetch, player as never)
  for (const page of [1, 2, 3]) service.setPdfPageText(page, '', 3)
  expect(await source?.chapter(3)).toBeNull()
  expect(service.audio?.problem).toBeUndefined()
  await service.listenAt(1, null)
  expect(player.prime).toHaveBeenCalled()
  expect(play).toHaveBeenCalledWith({ chapterNumber: 2, paragraphIndex: 0, wordIndex: 0 })
  expect(await source?.chapter(2)).toBeNull()
  expect(service.audio?.problem).toMatch(/no text to read aloud/)
  await service.listenAt(1, null)
  expect(service.audio?.problem).toBeUndefined()
  service.dispose()
})

it('reads aloud only the main text of a PDF page, and the follow highlight lands only on words it reads', async () => {
  let snap: Record<string, unknown> = { available: true, playing: false }
  let source: { chapter: (page: number) => Promise<{ number: number; paragraphs: string[] } | null> } | undefined
  const player = { attachOwn: vi.fn(value => { source = value }), play: vi.fn(), snapshot: vi.fn(() => snap) }
  const service = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => null, vi.fn() as typeof fetch, player as never)
  const view = { width: 600, height: 800, transform: [1, 0, 0, -1, 0, 800] }
  const item = (str: string, x: number, top: number, size = 10) => ({ str, transform: [size, 0, 0, size, x, 800 - top], width: str.length * size * 0.5 })
  const foot = (n: number) => [item('THE REPORT | ITS TITLE', 50, 780, 7), item(String(n), 540, 780, 7)]
  const layouts = new Map([1, 2, 3].map(n => [n, { view, graphics: [], items: n === 2
    // Page 2 holds only a table of short cells: nothing on it is read aloud.
    ? [...foot(2), ...['Method', 'Focus', 'Users', 'ROSI', 'Return', 'Retail', 'VBA', 'Accounting', 'Industry', 'TCA', 'Full cost', 'Food']
      .map((cell, i) => item(cell, 60 + (i % 3) * 170, 200 + Math.floor(i / 3) * 30, 9))]
    : [...foot(n), item(`Page ${n} opens here and`, 50, 100), item('carries on below.', 50, 113)] }]))
  const asked: number[][] = []
  service.readNarrationPages = async pages => { asked.push(pages); return new Map(pages.flatMap(n => layouts.has(n) ? [[n, layouts.get(n)!] as const] : [])) }
  const extraction = (n: number) => layouts.get(n)!.items.map(it => it.str).join(' ').trim()
  for (const n of [1, 2, 3]) service.setPdfPageText(n, extraction(n), 3)
  expect(await source?.chapter(1)).toMatchObject({ number: 1, paragraphs: ['Page 1 opens here and carries on below.'] })
  // The page's own text for the companion is untouched.
  expect(await service.getPageText(1)).toBe('THE REPORT | ITS TITLE 1 Page 1 opens here and carries on below.')
  expect(await source?.chapter(2)).toMatchObject({ number: 3, paragraphs: ['Page 3 opens here and carries on below.'] })
  expect(asked.flat().sort()).toEqual([1, 2, 3])
  // The heard word 0 ("Page") is rendered word 6, after the footer's five words and its number.
  snap = { available: true, playing: true, chapterNumber: 1, follow: { paragraphIndex: 0, wordIndex: 0 } }
  expect(service.follow).toEqual({ page: 1, wordIndex: 6, text: extraction(1) })
  snap = { ...snap, follow: { paragraphIndex: 0, wordIndex: 7 } }
  expect(service.follow).toMatchObject({ wordIndex: 13 })
  snap = { ...snap, follow: { paragraphIndex: 0, wordIndex: 8 } }
  expect(service.follow).toBeNull()
  // A lone "_" leaves the narrator's text: the page is still read, the highlight would no longer line up and is off.
  layouts.get(3)!.items.push(item('Post _ Feed _ LinkedIn', 50, 126))
  service.setPdfPageText(3, extraction(3), 3)
  const fresh = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => null, vi.fn() as typeof fetch, player as never)
  fresh.readNarrationPages = service.readNarrationPages
  for (const n of [1, 2, 3]) fresh.setPdfPageText(n, extraction(n), 3)
  expect(await source?.chapter(3)).toMatchObject({ paragraphs: ['Page 3 opens here and carries on below. Post _ Feed _ LinkedIn'] })
  snap = { available: true, playing: true, chapterNumber: 3, follow: { paragraphIndex: 0, wordIndex: 0 } }
  expect(fresh.follow).toBeNull()
  fresh.dispose()
  service.dispose()
})

it('starts the voice at a selected word, or at the first sentence that begins on screen (Listen from here)', async () => {
  const play = vi.fn()
  const player = { attachOwn: vi.fn(), play, snapshot: vi.fn(() => ({ available: true })) }
  const service = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => null, vi.fn() as typeof fetch, player as never)
  const view = { width: 600, height: 800, transform: [1, 0, 0, -1, 0, 800] }
  const item = (str: string, x: number, top: number, size = 10, width = str.length * size * 0.5) => ({ str, transform: [size, 0, 0, size, x, 800 - top], width })
  const foot = (n: number) => [item('THE REPORT | ITS TITLE', 50, 780, 7), item(String(n), 540, 780, 7)]
  // Each page: footer (rendered words 0–5), then "First sentence here. Second one starts" (6–11) / "on this line, Feb" "ruary." (12–16).
  const layouts = new Map([1, 2, 3].map(n => [n, { view, graphics: [], items: [...foot(n), item('First sentence here. Second one starts', 50, 100, 10, 190),
    item('on this line, Feb', 50, 113, 10, 85), item('ruary.', 135, 113, 10, 30)] }]))
  service.readNarrationPages = async pages => new Map(pages.flatMap(n => layouts.has(n) ? [[n, layouts.get(n)!] as const] : []))
  const extraction = (n: number) => layouts.get(n)!.items.map(it => it.str).join(' ').trim()
  for (const n of [1, 2, 3]) service.setPdfPageText(n, extraction(n), 3)
  // "Second" is rendered word 9 and spoken word 3.
  expect(await service.listenAt(1, 9)).toBe(true)
  expect(play).toHaveBeenLastCalledWith({ chapterNumber: 1, paragraphIndex: 0, wordIndex: 3 })
  // "Feb" (rendered 15) and its piece "ruary." (16) are the one spoken word "February.", spoken word 9.
  await service.listenAt(1, 15)
  expect(play).toHaveBeenLastCalledWith({ chapterNumber: 1, paragraphIndex: 0, wordIndex: 9 })
  await service.listenAt(1, 16)
  expect(play).toHaveBeenLastCalledWith({ chapterNumber: 1, paragraphIndex: 0, wordIndex: 9 })
  // A footer word is not read: the voice starts at the first word read after it ("First").
  await service.listenAt(1, 2)
  expect(play).toHaveBeenLastCalledWith({ chapterNumber: 1, paragraphIndex: 0, wordIndex: 0 })
  // On screen: the second line of page 2 only; no sentence begins there, so its first word read ("on").
  await service.listenFromScreen([{ page: 2, words: [12, 13, 14, 15] }])
  expect(play).toHaveBeenLastCalledWith({ chapterNumber: 2, paragraphIndex: 0, wordIndex: 6 })
  // Both lines of page 3 on screen: "First" begins a sentence.
  await service.listenFromScreen([{ page: 3, words: [6, 7, 8, 9, 10, 11, 12, 13, 14, 15] }])
  expect(play).toHaveBeenLastCalledWith({ chapterNumber: 3, paragraphIndex: 0, wordIndex: 0 })
  // From the middle of the first line: the sentence that begins at "Second".
  await service.listenFromScreen([{ page: 3, words: [8, 9, 10, 11] }])
  expect(play).toHaveBeenLastCalledWith({ chapterNumber: 3, paragraphIndex: 0, wordIndex: 3 })
  // Only page 1's footer on screen, or a sheet whose words are not there: the next words after it, or that sheet's own.
  expect(await service.listenFromScreen([{ page: 1, words: [0, 1, 2, 3, 4, 5] }])).toBe(true)
  expect(play).toHaveBeenLastCalledWith({ chapterNumber: 2, paragraphIndex: 0, wordIndex: 0 })
  // Two pages on screen, neither drawn yet: the page the reader is on, not the one below it.
  expect(await service.listenFromScreen([{ page: 1, words: [], here: true }, { page: 2, words: [] }])).toBe(true)
  expect(play).toHaveBeenLastCalledWith({ chapterNumber: 1, paragraphIndex: 0, wordIndex: 0 })
  service.dispose()
})

it('reads the page as before when its layout cannot be read', async () => {
  let source: { chapter: (page: number) => Promise<{ paragraphs: string[] } | null> } | undefined
  let snap: Record<string, unknown> = { available: true }
  const player = { attachOwn: vi.fn(value => { source = value }), play: vi.fn(), snapshot: vi.fn(() => snap) }
  const service = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => null, vi.fn() as typeof fetch, player as never)
  service.readNarrationPages = async () => { throw new Error('no engine') }
  service.setPdfPageText(1, 'HEADER 1 Printed first page.', 1)
  expect(await source?.chapter(1)).toMatchObject({ paragraphs: ['HEADER 1 Printed first page.'] })
  snap = { available: true, playing: true, chapterNumber: 1, follow: { paragraphIndex: 0, wordIndex: 2 } }
  expect(service.follow).toEqual({ page: 1, wordIndex: 2, text: 'HEADER 1 Printed first page.' })
  service.dispose()
})

it('tells the shell when read aloud is starting, and when this PDF cannot be read aloud at all', () => {
  let snap: Record<string, unknown> = { available: true, playing: false, pending: true, speed: 1 }
  const player = { attachOwn: vi.fn(), play: vi.fn(), snapshot: vi.fn(() => snap) }
  const service = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => null, vi.fn() as typeof fetch, player as never)
  expect(service.audio).toMatchObject({ available: true, pending: true })
  expect(service.audio?.unavailable).toBeUndefined()
  snap = { available: null, playing: false, pending: false, speed: 1 }
  expect(service.audio?.unavailable).toBeUndefined()
  snap = { available: false, playing: false, pending: false, speed: 1 }
  expect(service.audio).toMatchObject({ available: false, unavailable: true })
  expect(service.listen).toBeUndefined()
  service.dispose()
})

it('saves a page recap without invented geometry and rejects oversize source or answer intact', () => {
  const service = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => null)
  const page = { page: 3, text: 'Printed page content.', rects: [] }
  expect(service.saveCard(page, 'recap', 'A concise summary.')).toBe(true)
  expect(service.cards[0]).toMatchObject({ page: 3, rects: [], kind: 'recap' })
  expect(service.saveCard(selection, 'explain', 'x'.repeat(12_001))).toBe(false)
  expect(service.saveCard({ ...selection, text: 'x'.repeat(2_001) }, 'explain', 'Short answer')).toBe(false)
  expect(service.cards).toHaveLength(1)
  service.dispose()
})

it('stamps delete and undo after a saved item from a device with a future clock', () => {
  const service = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => null)
  expect(service.saveHighlight(selection, 'sky')).toBe(true)
  const mark = service.marks[0], future = Date.now() + 86_400_000
  localStorage.setItem(`tinct-addbook:pdf-original-marks:${OWNER}:${FILE}:${HEX}`,
    JSON.stringify({ items: [{ ...mark, u: future }], rev: 0, dirty: true }))
  service.dispose()
  const reopened = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => null)
  const undo = reopened.removeMark(mark.id)
  expect(reopened.marks).toHaveLength(0)
  expect(undo?.()).toBe(true)
  expect(reopened.marks[0].u).toBeGreaterThan(future + 1)
  expect(reopened.saveCard(selection, 'explain', 'An answer.')).toBe(true)
  const card = reopened.cards[0]
  reopened.dispose()
  const cardKey = `tinct-addbook:pdf-original-cards:${OWNER}:${FILE}:${HEX}`
  const saved = JSON.parse(localStorage.getItem(cardKey)!)
  saved.items[0].u = future
  localStorage.setItem(cardKey, JSON.stringify(saved))
  const final = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => null)
  const restore = final.removeCard(card.id)
  expect(final.cards).toHaveLength(0)
  expect(restore?.()).toBe(true)
  const finalState = JSON.parse(localStorage.getItem(cardKey)!)
  expect(finalState.items[0].u).toBeGreaterThan(future + 1)
  final.dispose()
})

it('shares owner-qualified local Talk history with the private text reader without cloud projection', async () => {
  const service = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => 'token', vi.fn() as typeof fetch)
  const turn = { id: 'voice-one', role: 'user' as const, content: 'What is on this PDF page?', timestamp: Date.now(),
    bookId: userBookId(HEX), chapterNumber: 3, source: 'voice' as const }
  const conversation = appendLabChatTurnTo([], userBookId(HEX), turn, 3)[0]
  expect(service.chat?.persist([{ ...conversation, id: 'pdf-original-test-conversation' }])).toBe(true)
  expect(service.talkConversations).toMatchObject([{ page: 3, localOnly: true, turns: [{ role: 'user', content: turn.content }] }])
  service.dispose()
  const reopened = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => null)
  expect(reopened.talkConversations[0].turns[0].content).toBe(turn.content)
  reopened.dispose()
  auth('owner-b')
  const other = new PdfOriginalGeometry(HEX, 'owner-b', FILE, async () => null)
  expect(other.talkConversations).toEqual([])
  other.dispose()
})

it('keeps hash-only legacy Talk unassigned until this owner explicitly claims it', () => {
  const message = { id: 'legacy-voice', role: 'user' as const, content: 'My older PDF question',
    timestamp: Date.now(), bookId: userBookId(HEX), chapterNumber: 2, source: 'voice' as const }
  const legacy = appendLabChatTurnTo([], userBookId(HEX), message, 2)
  localStorage.setItem(`tinct:chat-history:${userBookId(HEX)}`, JSON.stringify(legacy))
  const service = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => null)
  expect(service.talkConversations).toEqual([])
  expect(service.recoverableTalkCount).toBe(1)
  expect(service.adoptRecoverableTalk()).toBe(true)
  expect(service.talkConversations).toMatchObject([{ page: null, turns: [{ content: message.content }] }])
  expect(service.recoverableTalkCount).toBe(0)
  service.dispose()
  auth('owner-b')
  const other = new PdfOriginalGeometry(HEX, 'owner-b', FILE, async () => null)
  expect(other.talkConversations).toEqual([])
  expect(other.recoverableTalkCount).toBe(1)
  other.dispose()
})

it('keeps working PDF geometry when the separate legacy Talk archive is unreadable', () => {
  const raw = '{broken private legacy chat'
  const legacyKey = `tinct:chat-history:${userBookId(HEX)}`
  localStorage.setItem(legacyKey, raw)
  const service = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => null)
  expect(service.TalkCard).toBeUndefined()
  expect(service.saveHighlight(selection, 'sage')).toBe(true)
  expect(service.marks).toHaveLength(1)
  expect(localStorage.getItem(legacyKey)).toBe(raw)
  service.dispose()
})

it('asks a bounded unit with actual extracted page text and saves a truthful page-only primer', async () => {
  const requests: unknown[] = []
  const api = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    if (String(url) === '/api/user-books') return json({ books: [{ id: FILE, type: 'pdf', sha256: HEX + '0'.repeat(40) }] })
    requests.push(JSON.parse(String(init?.body)).companion)
    return json({ content: [{ text: 'A grounded orientation.' }], stop_reason: 'end_turn' })
  })
  const service = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => 'token', api as typeof fetch)
  service.setPdfPageText(2, 'Actual second page.', 3)
  service.setPdfPageText(3, 'Actual third page.', 3)
  const source = { unit: { key: 'outline-1', title: 'The author’s chapter', from: 2, to: 3 },
    pages: [{ n: 2, text: 'Actual second page.' }, { n: 3, text: 'Actual third page.' }], atPage: 3 }
  expect(await service.askUnit(source, 'primer')).toBe('A grounded orientation.')
  expect(parseCompanionRequest(requests[0])).toMatchObject({ intent: 'chapter', pdf: true, chapter: { action: { kind: 'primer', unitKey: 'outline-1' } } })
  expect(service.saveUnitCard(source, 'primer', 'A grounded orientation.')).toBe(true)
  expect(service.cards).toMatchObject([{ kind: 'primer', page: 3, rects: [], data: {
    action: 'primer', unit: source.unit, source: { from: 2, to: 3 },
  } }])
  expect(service.saveUnitCard(source, 'primer', 'Changed answer.')).toBe(false)
  const invented = { ...source, pages: [{ n: 2, text: 'Invented source.' }, source.pages[1]] }
  expect(await service.askUnit(invented, 'primer')).toBeNull()
  service.setPdfPageText(2, 'D'.repeat(200001), 3)
  expect(await service.askUnit({ ...source, pages: [{ n: 2, text: 'D'.repeat(200001) }, source.pages[1]] }, 'primer')).toBeNull()
  expect(requests).toHaveLength(1)
  service.dispose()
})

it('grounds a full-unit quiz and marking in extracted pages, then preserves quiz and note without fake boxes', async () => {
  const requests: unknown[] = []
  const api = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    if (String(url) === '/api/user-books') return json({ books: [{ id: FILE, type: 'pdf', sha256: HEX + '0'.repeat(40) }] })
    const companion = JSON.parse(String(init?.body)).companion
    requests.push(companion)
    return json({ content: [{ text: companion.intent === 'quiz' ? 'What is the key claim?' : 'You identified the claim.' }], stop_reason: 'end_turn' })
  })
  const service = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => 'token', api as typeof fetch)
  service.setPdfPageText(2, 'Actual second page.', 3)
  service.setPdfPageText(3, 'Actual third page.', 3)
  const source = { unit: { key: 'chapter-2', title: 'Actual chapter', from: 2, to: 3 },
    pages: [{ n: 2, text: 'Actual second page.' }, { n: 3, text: 'Actual third page.' }], atPage: 3 }
  expect(await service.askUnitQuiz(source)).toBe('What is the key claim?')
  expect(parseCompanionRequest(requests[0])).toMatchObject({ intent: 'quiz', pdf: true, context: { pageNumber: 3 } })
  expect(await service.askUnitQuizCheck(source, { question: 'What?', expected: 'The claim.', answer: 'The claim.' })).toBe('You identified the claim.')
  expect(parseCompanionRequest(requests[1])).toMatchObject({ intent: 'quiz_check', pdf: true, context: { pageNumber: 3 },
    quizCheck: { answer: 'The claim.' } })
  const quizId = service.saveUnitQuizCardWithId(source, 'I identified the claim.', 'What is the key claim?')
  expect(quizId).toMatch(/^[0-9a-z]{24}$/)
  expect(service.cards.find(card => card.id === quizId)).toMatchObject({ kind: 'quiz', page: 3, rects: [], data: {
    action: 'quiz', unit: source.unit, source: { from: 2, to: 3 },
  }, turns: [{ role: 'assistant', content: 'What is the key claim?' }, { role: 'assistant', content: 'I identified the claim.' }] })
  expect(service.saveUnitQuizCardWithId(source, 'A changed summary.', 'What is the key claim?')).toBeNull()
  const noteId = service.saveUnitNote({ unit: source.unit, atPage: 3, source: { from: 2, to: 3 } }, 'My full-unit observation.')
  expect(noteId).toMatch(/^[0-9a-z]{24}$/)
  expect(service.cards.find(card => card.id === noteId)).toMatchObject({ kind: 'note', page: 3, rects: [],
    turns: [{ role: 'user', content: 'My full-unit observation.' }], data: { action: 'note' } })
  expect(service.saveUnitNote({ unit: source.unit, atPage: 3, source: { from: 2, to: 3 } }, 'x'.repeat(4001))).toBeNull()
  expect(requests).toHaveLength(2)
  service.dispose()
  const reopened = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => null)
  expect(reopened.cards.find(card => card.id === quizId)?.turns).toEqual([
    { role: 'assistant', content: 'What is the key claim?' }, { role: 'assistant', content: 'I identified the claim.' },
  ])
  expect(reopened.cards.find(card => card.id === noteId)?.turns[0].content).toBe('My full-unit observation.')
  reopened.dispose()
})

it('does not ask or save a unit quiz when a page is invented or too dense', async () => {
  const api = vi.fn(async () => json({ books: [{ id: FILE, type: 'pdf', sha256: HEX + '0'.repeat(40) }] }))
  const service = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => 'token', api as typeof fetch)
  service.setPdfPageText(1, 'Actual words.', 2)
  service.setPdfPageText(2, 'D'.repeat(200001), 2)
  const unit = { key: 'unit-1', title: 'The unit', from: 1, to: 2 }
  expect(await service.askUnitQuiz({ unit, pages: [{ n: 1, text: 'Invented.' }], atPage: 2 })).toBeNull()
  expect(await service.askUnitQuiz({ unit, pages: [{ n: 1, text: 'Actual words.' }, { n: 2, text: 'D'.repeat(200001) }], atPage: 2 })).toBeNull()
  expect(api).not.toHaveBeenCalled()
  expect(service.saveUnitQuizCardWithId({ unit, pages: [{ n: 1, text: 'Actual words.' }], atPage: 2 }, 'Summary', 'Quiz')).toBeNull()
  service.dispose()
})

it('keeps a follow-up under the original saved card ID with ordered private turns', async () => {
  const requests: Array<Record<string, unknown>> = []
  const api = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    if (String(url) === '/api/user-books') return json({ books: [{ id: FILE, type: 'pdf', sha256: HEX + '0'.repeat(40) }] })
    requests.push(JSON.parse(String(init?.body)))
    return json({ content: [{ text: 'A second grounded answer.' }], stop_reason: 'end_turn' })
  })
  const service = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => 'token', api as typeof fetch)
  service.setPdfPageText(3, 'The actual page containing the selection.', 3)
  const id = service.saveCardWithId(selection, 'ask', 'The first answer.', { question: 'First question?' })
  expect(id).toMatch(/^[0-9a-z]{24}$/)
  expect(await service.askCardFollow(id!, 'What follows?')).toBe('A second grounded answer.')
  expect(parseCompanionRequest(requests[0].companion)).toMatchObject({ intent: 'ask', pdf: true, context: { pageNumber: 3 } })
  expect(requests[0].messages).toEqual([
    { role: 'user', content: 'First question?' }, { role: 'assistant', content: 'The first answer.' }, { role: 'user', content: 'What follows?' },
  ])
  expect(service.appendCardTurn(id!, 'What follows?', 'A second grounded answer.')).toBe(true)
  expect(service.cards).toMatchObject([{ id, turns: [
    { role: 'user', content: 'First question?' }, { role: 'assistant', content: 'The first answer.' },
    { role: 'user', content: 'What follows?' }, { role: 'assistant', content: 'A second grounded answer.' },
  ] }])
  expect(service.appendCardTurn(id!, 'Too long?', 'x'.repeat(12_001))).toBe(false)
  expect(service.cards[0].turns).toHaveLength(4)
  service.dispose()
})

it('grounds a saved unit follow-up in every cited page and refuses incomplete source before sending', async () => {
  const requests: Array<Record<string, unknown>> = []
  const api = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    if (String(url) === '/api/user-books') return json({ books: [{ id: FILE, type: 'pdf', sha256: HEX + '0'.repeat(40) }] })
    requests.push(JSON.parse(String(init?.body)))
    return json({ content: [{ text: 'Grounded answer.' }], stop_reason: 'end_turn' })
  })
  const service = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => 'token', api as typeof fetch)
  service.setPdfPageText(2, 'The claim starts here.', 3)
  service.setPdfPageText(3, 'The claim ends here.', 3)
  const source = { unit: { key: 'unit-2', title: 'The whole chapter', from: 2, to: 3 },
    pages: [{ n: 2, text: 'The claim starts here.' }, { n: 3, text: 'The claim ends here.' }], atPage: 3 }
  expect(await service.askUnit(source, 'recap')).toBe('Grounded answer.')
  const id = service.saveUnitCardWithId(source, 'recap', 'Grounded answer.')
  expect(id).toMatch(/^[0-9a-z]{24}$/)
  expect(await service.askCardFollow(id!, 'What began on page two?')).toBe('Grounded answer.')
  const parsed = parseCompanionRequest(requests[1].companion)
  expect(parsed).toMatchObject({ intent: 'ask', pdf: true, context: { pageNumber: 3 } })
  expect(parsed?.context?.paragraphs).toEqual([
    '<page n="2">\nThe claim starts here.\n</page>', '<page n="3">\nThe claim ends here.\n</page>',
  ])
  expect(requests[1].companion).toMatchObject({ context: { chapterLabel: 'The whole chapter' } })
  service.setPdfPageText(2, 'D'.repeat(200001), 3)
  await expect(service.askCardFollow(id!, 'What began on page two?')).rejects.toMatchObject({ code: 'pdf_original_incomplete_source' })
  expect(requests).toHaveLength(2)
  service.dispose()
})

it('edits and reloads free margin notes without inventing passage rectangles, then removes an empty note', () => {
  const api = vi.fn(async () => json({ rev: 1, fileId: FILE }))
  const service = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => 'test-token', api as typeof fetch)
  const id = service.saveMarginNote(3, .42, 'First observation')!
  expect(id).toBeTruthy()
  expect(service.cards[0]).toMatchObject({ id, page: 3, rects: [], data: { action: 'note', free: { y: .42 } } })
  expect(service.appendCardTurn(id, 'Why?', 'A useful response.')).toBe(true)
  expect(service.saveMarginNote(3, .42, 'Edited observation', id)).toBe(id)
  expect(service.cards[0].turns).toEqual([{ role: 'user', content: 'Edited observation' }, { role: 'user', content: 'Why?' }, { role: 'assistant', content: 'A useful response.' }])
  const reloaded = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => 'test-token', api as typeof fetch)
  expect(reloaded.cards).toEqual(service.cards)
  expect(reloaded.saveMarginNote(3, -.1, 'Invalid')).toBeNull()
  expect(reloaded.saveMarginNote(3, .42, '', id)).toBeNull()
  expect(reloaded.cards).toHaveLength(0)
  auth('owner-b')
  expect(service.saveMarginNote(3, .42, 'Wrong owner')).toBeNull()
  service.dispose(); reloaded.dispose()
})

it('sends a figure image only in the latest user turn and redraws it for a saved follow-up', async () => {
  const requests: Array<{ messages: Array<{ role: string; content: unknown }>; companion: unknown }> = []
  const api = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    if (String(url) === '/api/user-books') return json({ books: [{ id: FILE, type: 'pdf', sha256: HEX + '0'.repeat(40) }] })
    requests.push(JSON.parse(String(init?.body)))
    return json({ content: [{ text: 'An image-grounded fixture response.' }], stop_reason: 'end_turn' })
  })
  const image = { src: 'data:image/png;base64,aW1hZ2U=', block: { type: 'image' as const, source: { type: 'base64' as const, media_type: 'image/png', data: 'aW1hZ2U=' } } }
  const service = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => 'token', api as typeof fetch)
  service.setPdfPageText(3, 'A page with the named figure.', 5)
  const capture = vi.fn(async () => image)
  service.setPdfRegionCapture(capture)
  const figure = { ...selection, text: 'Figure 1. A diagram.', region: { kind: 'figure' as const, label: 'Figure 1', caption: 'Figure 1. A diagram.', image: async () => image } }
  expect(service.saveHighlight(figure, 'sage')).toBe(true)
  expect(service.marks[0]).toMatchObject({ box: true, kind: 'figure', rects: [[.1, .2, .3, .04]] })
  await service.ask(figure, 'explain')
  expect(requests[0].messages[0].content).toEqual([image.block, { type: 'text', text: 'Explain this figure.' }])
  const id = service.saveCardWithId(figure, 'figure', 'A prior response.', { data: { region: 'figure', label: 'Figure 1' } })!
  expect(service.cards[0].data).not.toHaveProperty('image')
  await service.askCardFollow(id, 'Why this arrow?')
  expect(capture).toHaveBeenCalledWith(3, { x: .1, y: .2, w: .3, h: .04 })
  expect(requests[1].messages.at(-1)?.content).toEqual([image.block, { type: 'text', text: 'Why this arrow?' }])
  expect(requests[1].messages.slice(0, -1).every(turn => typeof turn.content === 'string')).toBe(true)
  service.setPdfPageText(3, '', 5)
  await service.askCardFollow(id, 'What about an image-only page?')
  expect(requests[2].messages.at(-1)?.content).toEqual([image.block, { type: 'text', text: 'What about an image-only page?' }])
  expect(requests[2].companion).toMatchObject({ context: { pages: [{ n: 3, text: '' }] } })
  expect(parseCompanionRequest(requests[2].companion)).not.toBeNull()
  const textId = service.saveCardWithId(selection, 'explain', 'A plain text answer.')!
  const beforeText = requests.length
  expect(await service.askCardFollow(textId, 'No page text?')).toBeNull()
  expect(requests).toHaveLength(beforeText)
  service.setPdfRegionCapture(async () => null)
  const count = requests.length
  await expect(service.askCardFollow(id, 'No picture?')).rejects.toThrow('No question was sent')
  expect(requests).toHaveLength(count)
  service.dispose()
})

it('sends every page of a long chapter through the complete document context', async () => {
  const requests: unknown[] = []
  const api = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    if (String(url) === '/api/user-books') return json({ books: [{ id: FILE, type: 'pdf', sha256: HEX + '0'.repeat(40) }] })
    requests.push(JSON.parse(String(init?.body)).companion)
    return json({ content: [{ text: 'Complete chapter summary.' }], stop_reason: 'end_turn' })
  })
  const service = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => 'token', api as typeof fetch)
  const pages = Array.from({length:35},(_,i)=>({n:i+1,text:`Source page ${i+1}. `+'Actual chapter text. '.repeat(400)+` End of page ${i+1}.`}))
  for(const page of pages) service.setPdfPageText(page.n,page.text,40)
  const source = {unit:{key:'chapter-1',title:'Long chapter',from:1,to:35},pages,atPage:18}
  expect(await service.askUnit(source,'recap')).toBe('Complete chapter summary.')
  const parsed = parseCompanionRequest(requests[0])
  expect(parsed?.document?.units).toEqual(pages.map(page => ({label:String(page.n),text:page.text})))
  expect(parsed?.document?.cut).toBe(false)
  expect(parsed?.document?.units[34].text).toContain('End of page 35.')
  service.dispose()
})

it('sends a whole-file Summarize as the whole document, not as a part of a longer one (9 Nov 2026)', async () => {
  const requests: unknown[] = []
  const api = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    if (String(url) === '/api/user-books') return json({ books: [{ id: FILE, type: 'pdf', sha256: HEX + '0'.repeat(40) }] })
    requests.push(JSON.parse(String(init?.body)).companion)
    return json({ content: [{ text: 'Whole paper summary.' }], stop_reason: 'end_turn' })
  })
  const service = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => 'token', api as typeof fetch)
  const pages = Array.from({ length: 12 }, (_, i) => ({ n: i + 1, text: `Paper page ${i + 1}.` }))
  for (const page of pages) service.setPdfPageText(page.n, page.text, 12)
  const whole = { unit: { key: 'document-1-12', title: 'A research paper', from: 1, to: 12 }, pages, atPage: 1 }
  expect(await service.askUnit(whole, 'recap')).toBe('Whole paper summary.')
  const parsed = parseCompanionRequest(requests[0])!
  expect(parsed.document?.units.map(unit => unit.label)).toEqual(pages.map(page => String(page.n)))
  expect(parsed.document?.part).toBeUndefined()
  const system = buildMarginSystemParts(parsed)!
  expect(system.stable).toContain('Paper page 12.')
  expect(system.stable).not.toContain('too long to include whole')
  expect(service.saveUnitCard(whole, 'recap', 'Whole paper summary.')).toBe(true)
  const section = { unit: { key: 'outline-1', title: '2 Method', from: 4, to: 12 }, pages: pages.slice(3), atPage: 4 }
  expect(await service.askUnit(section, 'recap')).toBe('Whole paper summary.')
  expect(parseCompanionRequest(requests[1])?.document?.part).toMatchObject({ total: 12 })
  service.dispose()
})

it('marks a figure Explain as a figure, so the Worker asks for its point rather than a description (2 Nov 2026)', async () => {
  const requests: Array<{ companion: Record<string, unknown> }> = []
  const api = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    if (String(url) === '/api/user-books') return json({ books: [{ id: FILE, type: 'pdf', sha256: HEX + '0'.repeat(40) }] })
    requests.push(JSON.parse(String(init?.body)))
    return json({ content: [{ text: 'October fell to 51 million.' }], stop_reason: 'end_turn' })
  })
  const image = { src: 'data:image/png;base64,aW1hZ2U=', block: { type: 'image' as const, source: { type: 'base64' as const, media_type: 'image/png', data: 'aW1hZ2U=' } } }
  const service = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => 'token', api as typeof fetch)
  service.setPdfPageText(3, 'Loans published per month.', 5)
  const region = (kind: 'figure' | 'equation') => ({ ...selection, text: 'Figure', region: { kind, label: '', caption: '', image: async () => image } })
  await service.ask(region('figure'), 'explain')
  await service.ask(region('equation') as never, 'explain')
  await service.ask(selection, 'explain')
  expect(requests[0].companion.figure).toBe(true)
  expect(parseCompanionRequest(requests[0].companion)).toMatchObject({ figure: true })
  expect(requests[1].companion).not.toHaveProperty('figure')
  expect(requests[2].companion).not.toHaveProperty('figure')
  service.dispose()
})

it('says why a question failed instead of returning nothing, and retries a dropped connection once', async () => {
  let chat: (attempt: number) => Response | Promise<Response> = () => json({})
  let attempts = 0
  const api = vi.fn(async (url: RequestInfo | URL) => {
    if (String(url) === '/api/user-books') return json({ books: [{ id: FILE, type: 'pdf', sha256: HEX + '0'.repeat(40) }] })
    return chat(attempts++)
  })
  const service = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => 'token', api as typeof fetch)
  service.setPdfPageText(3, 'A page.', 5)
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const reason = (promise: Promise<unknown>) => promise.then(() => '', (error: { readerMessage?: string }) => error.readerMessage ?? 'no words')

  chat = n => { if (n === 0) throw new TypeError('Failed to fetch'); return json({ content: [{ text: 'Recovered.' }], stop_reason: 'end_turn' }) }
  attempts = 0
  expect(await service.ask(selection, 'explain')).toBe('Recovered.')

  chat = () => json({ error: 'Give it a few seconds.' }, 429)
  expect(await reason(service.ask(selection, 'explain'))).toBe('Give it a few seconds.')

  chat = () => json({ error: 'Invalid message content' }, 400)
  expect(await reason(service.ask(selection, 'explain'))).toBe('Tinct could not answer this time (error 400). Try again.')

  // The Worker refused the picture: the reason, not a bare status (a second try sends the same picture).
  chat = () => json({ error: 'image_rejected' }, 400)
  expect(await reason(service.ask(selection, 'explain'))).toBe('This figure could not be sent as a picture. Select a smaller part of it.')

  chat = () => json({ content: [], stop_reason: 'end_turn' })
  expect(await reason(service.ask(selection, 'explain'))).toBe('The answer stopped before it was finished. Try again.')

  chat = () => { throw new TypeError('Failed to fetch') }
  expect(await reason(service.ask(selection, 'explain'))).toBe('The connection dropped. Try again.')
  expect(await reason(service.ask({ ...selection, text: 'x'.repeat(9001) }, 'explain'))).toBe('This selection is too long to explain. Select a shorter passage.')
  service.dispose()
})

it('skips inside a page, and back over its top into the page before', async () => {
  const play = vi.fn(), skip = vi.fn(), pause = vi.fn()
  let snap: Record<string, unknown> = { available: true, playing: true, open: true, status: 'playing', chapterNumber: 2, chapterTime: 50, chapterDuration: 90 }
  const player = { attachOwn: vi.fn(), play, skip, pause, snapshot: vi.fn(() => snap) }
  const service = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => null, vi.fn() as typeof fetch, player as never)
  service.readNarrationPages = async () => new Map()
  service.setPdfPageText(1, Array.from({ length: 200 }, (_, i) => 'word' + i).join(' '), 3)
  service.setPdfPageText(2, 'The second page.', 3)
  expect(service.audio).toMatchObject({ open: true, page: 2, paused: false, time: 50, duration: 90 })
  service.audio!.skip!(-30)
  await vi.waitFor(() => expect(skip).toHaveBeenLastCalledWith(-30))
  snap = { ...snap, chapterTime: 10 }
  service.audio!.skip!(-30)
  // 20 s are left over: 52 words up from page 1's end.
  await vi.waitFor(() => expect(play).toHaveBeenLastCalledWith({ chapterNumber: 1, paragraphIndex: 0, wordIndex: 148 }))
  // Paused, a skip never starts the voice.
  snap = { ...snap, playing: false, status: 'paused' }
  service.audio!.skip!(-30)
  await vi.waitFor(() => expect(skip).toHaveBeenCalledTimes(2))
  expect(play).toHaveBeenCalledOnce()
  expect(service.audio!.paused).toBe(true)
  service.dispose()
})

it('a pause while a page\'s text is being read for Play takes that Play back', async () => {
  const play = vi.fn(), pause = vi.fn()
  const player = { attachOwn: vi.fn(), play, pause, prime: vi.fn(), snapshot: () => ({ available: true }) }
  const service = new PdfOriginalGeometry(HEX, OWNER, FILE, async () => null, vi.fn() as typeof fetch, player as never)
  let layouts: (pages: Map<number, never>) => void = () => {}
  service.readNarrationPages = () => new Promise(resolve => { layouts = resolve })
  service.setPdfPageText(1, 'Printed first page.', 2)
  const started = service.listenAt(1, null)
  expect(service.audio?.pending).toBe(true)
  service.audio?.pause()
  expect(service.audio?.pending).toBe(false)
  layouts(new Map())
  expect(await started).toBe(false)
  expect(play).not.toHaveBeenCalled()
  service.dispose()
})
