// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { fakeIndexedDb } from './fakeIndexedDb.test-helpers'
import { adoptGuestPdf, guestPdfHex, GUEST_FILE_ID, GUEST_OWNER, GUEST_PDF_KEY } from './guestPdf'
import { adoptGuestAnnotations, PdfOriginalGeometry } from './usePdfOriginalServices'
import { loadOwnedPdfBytes, userBookOwner } from './userBookStore'
import { readOwnShelf } from './ownShelf'
import { LAB_AI_ACTIONS_KEY, LAB_FREE_AI_ACTIONS } from '../labAccountPrompt'

const HEX = 'ab'.repeat(12), ACCOUNT = '00000000-0000-4000-8000-00000000abcd', FILE = '1'.repeat(32)
const selection = { page: 3, text: 'The selected words', rects: [[3, .1, .2, .3, .04]] as [number, number, number, number, number][] }
const signIn = () => localStorage.setItem('sb-test-auth-token', JSON.stringify({ user: { id: ACCOUNT } }))
const add = () => localStorage.setItem(GUEST_PDF_KEY, JSON.stringify({ hex: HEX, title: 'Notes', at: 1 }))
let records: Map<string, Record<string, unknown>>
const put = (record: Record<string, unknown>) => records.set(String(record.key), record)
const answer = () => new Response(JSON.stringify({ content: [{ type: 'text', text: 'An answer.' }] }), { status: 200, headers: { 'content-type': 'application/json' } })
const guestService = (api: typeof fetch, onAccount = vi.fn()) => ({ onAccount,
  service: new PdfOriginalGeometry(HEX, GUEST_OWNER, GUEST_FILE_ID, async () => null, api, undefined, { title: 'Notes', author: '' }, onAccount) })

beforeEach(() => { localStorage.clear(); records = new Map(); vi.stubGlobal('indexedDB', fakeIndexedDb(records)); put({ key: 'pdf:' + HEX, kind: 'pdf', name: 'notes.pdf', title: 'Notes', owner: GUEST_OWNER, addedAt: 1, openedAt: 1, bytes: new Uint8Array([37, 80, 68, 70]).buffer }) })
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); localStorage.clear() })

it('is the owner only while a guest PDF is kept and nobody is signed in', () => {
  expect(userBookOwner()).toBeNull()
  add()
  expect([userBookOwner(), guestPdfHex()]).toEqual([GUEST_OWNER, HEX])
  signIn()
  expect(userBookOwner()).toBe(ACCOUNT)
  localStorage.clear()
  localStorage.setItem(GUEST_PDF_KEY, JSON.stringify({ removed: true }))
  expect(userBookOwner()).toBeNull()
})

it('gives the file, its place and the rights confirmation to the account that signs in, once', async () => {
  add()
  const place = JSON.stringify({ page: 7, frac: .4, at: 5 })
  localStorage.setItem('tinct-addbook:pos:pdf:' + HEX, place)
  localStorage.setItem('tinct-addbook:rights:null', '{"v":"x","at":"y"}')
  expect(await loadOwnedPdfBytes(HEX, GUEST_OWNER)).not.toBeNull()
  signIn()
  await readOwnShelf(ACCOUNT)
  expect(records.get('pdf:' + HEX)).toMatchObject({ owner: ACCOUNT, title: 'Notes' })
  expect((await loadOwnedPdfBytes(HEX, ACCOUNT, { token: null }))?.byteLength).toBe(4)
  expect(localStorage.getItem('tinct-addbook:pos:pdf:' + HEX)).toBe(place)
  expect(localStorage.getItem('tinct-addbook:rights:' + ACCOUNT)).toBe('{"v":"x","at":"y"}')
  expect(guestPdfHex()).toBeNull()
})

it('never takes a file that is another account\'s', async () => {
  put({ key: 'pdf:' + HEX, kind: 'pdf', name: 'a.pdf', title: 'A', owner: 'someone-else', bytes: new ArrayBuffer(4) })
  add(); signIn()
  await adoptGuestPdf(ACCOUNT)
  expect(await loadOwnedPdfBytes(HEX, ACCOUNT, { token: null })).toBeNull()
})

it('keeps a guest\'s highlights on the device and sends nothing', async () => {
  vi.useFakeTimers()
  add()
  const api = vi.fn(async () => answer())
  const { service } = guestService(api as typeof fetch)
  expect(service.saveHighlight(selection, 'sage')).toBe(true)
  expect(service.saveNote(selection, 'Mine')).toBe(true)
  await service.open()
  await vi.advanceTimersByTimeAsync(120_000)
  expect(api).not.toHaveBeenCalled()
  expect([service.TalkCard, service.dictation]).toEqual([undefined, undefined])
  service.dispose()
  vi.useRealTimers()
  signIn()
  adoptGuestAnnotations(HEX, ACCOUNT, FILE)
  const account = new PdfOriginalGeometry(HEX, ACCOUNT, FILE, async () => null, api as typeof fetch)
  expect(account.marks.some(mark => mark.note === 'Mine')).toBe(true)
  expect(Object.keys(localStorage).some(key => key.includes(':guest:'))).toBe(false)
  account.dispose()
})

it('asks with the guest route and allowance, then opens the account sheet', async () => {
  add()
  const api = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => answer())
  const { service, onAccount } = guestService(api as unknown as typeof fetch)
  await service.ask(selection, 'explain').catch(() => null)
  expect(String(api.mock.calls[0][0])).toContain('/api/lab-chat')
  expect(api.mock.calls[0][1]?.headers).not.toHaveProperty('Authorization')
  expect(localStorage.getItem(LAB_AI_ACTIONS_KEY)).toBe('1')
  const before = api.mock.calls.length
  localStorage.setItem(LAB_AI_ACTIONS_KEY, String(LAB_FREE_AI_ACTIONS))
  await expect(service.ask(selection, 'explain')).rejects.toMatchObject({ readerMessage: expect.stringContaining('free account') })
  expect([api.mock.calls.length, onAccount.mock.calls]).toEqual([before, [['chat']]])
  service.dispose()
})

it('says when the day\'s free questions for guests are used up, without asking again', async () => {
  add()
  const api = vi.fn(async () => new Response(JSON.stringify({ error: 'ai_resting', cause: 'guest_ceiling' }), { status: 503 }))
  const { service, onAccount } = guestService(api as typeof fetch)
  await expect(service.ask(selection, 'explain')).rejects.toMatchObject({ readerMessage: expect.stringContaining('used up for today') })
  expect([api.mock.calls.length, onAccount.mock.calls.length]).toEqual([1, 1])
  service.dispose()
})
