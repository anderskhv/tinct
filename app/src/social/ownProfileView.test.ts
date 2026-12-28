// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { headerViewFor } from '../cards/libraryCards'
import { newDesignChosen, ownName, ownPicture } from './ownProfileView'
import { openNewReaderQuestions, NEW_READER_COPY } from './newReaderQuestions'
import type { OwnProfile } from './socialClient'

const fresh = { name: 'Reader', setUp: false, socialEnabled: false, picture: { kind: 'initial', value: null, url: null, review: 'none' }, readingLanguages: ['en'], askNewReader: true, googlePhoto: null } as unknown as OwnProfile
const settle = () => new Promise(resolve => setTimeout(resolve, 0))
afterEach(() => { delete document.documentElement.dataset.nrLibrary; vi.unstubAllGlobals(); document.body.innerHTML = '' })

describe('a new reader’s name and picture (Anders, 26 Dec 2026)', () => {
  it('is asked on a device with nothing stored: the new design is the default, unless this device went back', () => {
    localStorage.removeItem('tinct:new-reader'); expect(newDesignChosen()).toBe(true)
    localStorage.setItem('tinct:new-reader', '0'); expect(newDesignChosen()).toBe(false)
    localStorage.removeItem('tinct:new-reader')
  })

  it('without a name there is no letter "R": a painting, in the new design only', () => {
    expect(ownName(fresh)).toBe('')
    expect(ownPicture(fresh)).toMatchObject({ kind: 'cover', value: 'frankenstein' })
    expect(headerViewFor(fresh, null)).toEqual({ kind: 'initial', initial: '' })
    document.documentElement.dataset.nrLibrary = '1'
    expect(headerViewFor(fresh, null)).toMatchObject({ kind: 'image' })
    expect(headerViewFor({ ...fresh, name: 'Nora' }, null)).toEqual({ kind: 'initial', initial: 'N' })
  })

  function open(answer: (body: Record<string, unknown>) => Response) {
    vi.stubGlobal('HTMLDialogElement', Object.assign(HTMLElement, {}))
    Object.assign(HTMLElement.prototype, { showModal() {}, close() {} })
    const posts: Record<string, unknown>[] = []
    vi.stubGlobal('fetch', vi.fn(async (_: string, init: RequestInit) => { const body = JSON.parse(String(init.body)); posts.push(body); return answer(body) }))
    const done = vi.fn()
    const dialog = openNewReaderQuestions({ token: () => 't', profile: fresh, signedIn: () => true, done, toBook: true })
    return { posts, done, dialog }
  }

  it('a save that fails keeps the screen, the name and the way on', async () => {
    const { dialog, done } = open(() => Response.json({ error: 'no' }, { status: 500 }))
    expect(dialog).toBeTruthy()
    const name = dialog!.querySelector<HTMLInputElement>('.nq-name')!
    name.value = 'Nora'; name.dispatchEvent(new Event('input'))
    dialog!.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await settle(); await settle()
    expect(done).not.toHaveBeenCalled()
    expect(name.value).toBe('Nora')
    expect(dialog!.querySelector('.nq-status')!.textContent).toBeTruthy()
    expect(dialog!.querySelector('.nq-go')!.textContent).toBe(NEW_READER_COPY.toBook)
    dialog!.querySelector<HTMLElement>('[data-testid="nq-skip"]')!.click()
    await settle(); await settle()
    expect(done).toHaveBeenCalledOnce()
  })
})
