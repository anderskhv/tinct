// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// TIN-29, 28 Dec 2026: a phone still signed in to a deleted account went on looking signed in.
const KEY = 'sb-qa-auth-token'
const auth = vi.hoisted(() => ({ storageKey: 'sb-qa-auth-token', getSession: vi.fn(), signOut: vi.fn() }))
vi.mock('./supabase', () => ({ supabase: { auth } }))
import { deleteOwnAccount } from '../cards/cardsApi'
import { LAB_DEVICE_USER_KEY } from '../lab/labDeviceIdentity'
import { LAB_POSITION_STORAGE_KEY } from '../lab/labPosition'
import { LAB_PREFS_KEY } from '../lab/labPrefs'
import { tellOtherTabs, watchForDeletedAccount } from './accountDeleted'
import { leaveDeletedAccount } from './leaveDeletedAccount'
import { unsealForTests } from './signOutSeal'

const GONE = '11111111-1111-4111-8111-111111111111', NEXT = '22222222-2222-4222-8222-222222222222'
const bearer = (sub: string) => ({ Authorization: `Bearer h.${Buffer.from(JSON.stringify({ sub, name: 'Søren' })).toString('base64url')}.s` })
const deleted = () => Response.json({ error: 'Unauthorized', reason: 'account_deleted' }, { status: 401 })
const signIn = (id: string) => localStorage.setItem(KEY, JSON.stringify({ access_token: 't', refresh_token: 'r', user: { id } }))
const settle = () => new Promise(done => setTimeout(done, 20))

let storage: (event: unknown) => void = () => {}
/** What another tab's tellOtherTabs reaches this one as. */
const told = (account: string) => storage({ key: 'tinct-account-deleted', newValue: account })

function page(answer: () => Response) {
  const go = vi.fn(), asked = vi.fn(async () => answer())
  const win = { fetch: asked, addEventListener: (_type: string, heard: (event: unknown) => void) => { storage = heard } } as unknown as Window & typeof globalThis
  watchForDeletedAccount(win, account => leaveDeletedAccount(account, go))
  return { win, go, asked }
}

beforeEach(() => {
  // Supabase cannot be reached: neither call ever answers.
  auth.getSession.mockImplementation(() => new Promise(() => {}))
  auth.signOut.mockImplementation(() => new Promise(() => {}))
  signIn(GONE)
  localStorage.setItem(LAB_POSITION_STORAGE_KEY, '{"books":{}}')
  localStorage.setItem('tinct:chat', 'words')
  localStorage.setItem(LAB_DEVICE_USER_KEY, GONE)
  localStorage.setItem(LAB_PREFS_KEY, '{}')
})
afterEach(() => { unsealForTests(); localStorage.clear(); vi.clearAllMocks() })

describe('the answer that the account is deleted', () => {
  it('signs the device out with Supabase out of reach, keeps nothing of the account and opens the library', async () => {
    const { win, go, asked } = page(deleted)
    const response = await win.fetch('/api/lab-position', { headers: bearer(GONE) })
    expect(await response.json()).toMatchObject({ reason: 'account_deleted' })
    await vi.waitFor(() => expect(go).toHaveBeenCalledWith('/library'))
    expect(auth.signOut).not.toHaveBeenCalled()
    expect(Object.keys(localStorage)).toEqual([LAB_PREFS_KEY])
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, 'the save made while leaving')
    expect(localStorage.getItem(LAB_POSITION_STORAGE_KEY)).toBeNull()
    expect(asked).toHaveBeenCalledTimes(1)
  })

  it('leaves once, however many requests get it', async () => {
    const { win, go } = page(deleted)
    await Promise.all([1, 2, 3].map(() => win.fetch('/api/user-books', { headers: bearer(GONE) })))
    await settle()
    expect(go).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['an expired sign-in', () => Response.json({ error: 'Unauthorized' }, { status: 401 })],
    ['a server error', () => Response.json({ reason: 'account_deleted' }, { status: 503 })],
    ['a refusal that is no JSON', () => new Response('no', { status: 401 })],
  ])('is not read into %s', async (_name, answer) => {
    const { win, go } = page(answer)
    await win.fetch('/api/lab-position', { headers: bearer(GONE) })
    await settle()
    expect(go).not.toHaveBeenCalled()
    expect(localStorage.getItem(LAB_POSITION_STORAGE_KEY)).not.toBeNull()
  })

  it('comes late: the old page leaves, and the new reader\'s sign-in and data stay', async () => {
    const { win, go } = page(deleted)
    const asking = win.fetch('/api/lab-position', { headers: bearer(GONE) })
    signIn(NEXT)
    await asking
    await vi.waitFor(() => expect(go).toHaveBeenCalledWith('/library'))
    expect(localStorage.getItem(KEY)).toContain(NEXT)
    expect(localStorage.getItem('tinct:chat')).toBe('words')
  })

  it('comes late to a page a new reader is reading in: nothing happens', async () => {
    let first = true
    const { win, go } = page(() => { const answer = first ? deleted() : Response.json({}); first = false; return answer })
    const asking = win.fetch('/api/lab-position', { headers: bearer(GONE) })
    signIn(NEXT)
    void win.fetch('/api/lab-position', { headers: bearer(NEXT) })
    await asking
    await settle()
    expect(go).not.toHaveBeenCalled()
    expect(localStorage.getItem('tinct:chat')).toBe('words')
  })

  it('reaches the account\'s other tabs, which leave and save nothing more', async () => {
    const { win, go } = page(() => Response.json({}))
    await win.fetch('/api/lab-position', { headers: bearer(GONE) })
    localStorage.removeItem(KEY); localStorage.removeItem(LAB_DEVICE_USER_KEY) // the tab that was refused has wiped the device
    told(GONE)
    await vi.waitFor(() => expect(go).toHaveBeenCalledWith('/library'))
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, 'a page turned while leaving')
    expect(localStorage.getItem(LAB_POSITION_STORAGE_KEY)).toBeNull()
  })

  it('a tab still on the old account leaves without touching a new reader\'s sign-in and data', async () => {
    const { win, go } = page(() => Response.json({}))
    await win.fetch('/api/lab-position', { headers: bearer(GONE) })
    signIn(NEXT)
    told(GONE)
    await vi.waitFor(() => expect(go).toHaveBeenCalledWith('/library'))
    expect(localStorage.getItem(KEY)).toContain(NEXT)
    expect(localStorage.getItem('tinct:chat')).toBe('words')
  })

  it('word that comes late does nothing to a tab a new reader is reading in', async () => {
    const { win, go } = page(() => Response.json({}))
    await win.fetch('/api/lab-position', { headers: bearer(GONE) })
    signIn(NEXT)
    await win.fetch('/api/lab-position', { headers: bearer(NEXT) })
    told(GONE)
    await settle()
    expect(go).not.toHaveBeenCalled()
  })

  it('is passed on by the tab that got it, and leaves no trace of itself', async () => {
    const set = vi.spyOn(Storage.prototype, 'setItem')
    tellOtherTabs(GONE)
    expect(set).toHaveBeenCalledWith('tinct-account-deleted', GONE)
    expect(localStorage.getItem('tinct-account-deleted')).toBeNull()
    set.mockRestore()
  })

  it('goes to the other tabs of the device that deleted the account, once it is gone', async () => {
    const set = vi.spyOn(Storage.prototype, 'setItem')
    expect(await deleteOwnAccount('t', GONE, async () => Response.json({ ok: false, deleted: false }, { status: 500 }))).toBe(false)
    expect(set).not.toHaveBeenCalled()
    expect(await deleteOwnAccount('t', GONE, async () => Response.json({ ok: true, deleted: true }))).toBe(true)
    expect(set).toHaveBeenCalledWith('tinct-account-deleted', GONE)
    set.mockRestore()
  })
})
