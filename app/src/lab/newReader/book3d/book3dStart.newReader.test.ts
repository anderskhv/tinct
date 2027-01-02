// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest'

// The 3D book is fetched beside the reader, and a reader that cannot have it goes on without.
const book = vi.fn((): object => ({}))
let switchOn: boolean | null = true

beforeEach(() => {
  vi.resetModules(); book.mockReset(); book.mockReturnValue({})
  vi.doMock('./attach', () => book()) // for each test anew: a mock once made is kept through resetModules
  switchOn = true
  vi.doMock('../../book3dSwitch', () => ({ askBook3dSwitch: () => Promise.resolve(switchOn), book3dRemoteOff: () => false }))
  localStorage.setItem('tinct:book3d-on', '1'); delete document.documentElement.dataset.book3dWait
  document.documentElement.dataset.book3d = ''
  document.body.innerHTML = '<div class="lab" data-nr-layout="spread"></div>'
})
const lab = () => document.querySelector<HTMLElement>('.lab')!
const pause = () => new Promise(done => setTimeout(done, 350))

it('is fetched beside the reader, the flat book unseen until it stands', async () => {
  await import('./book3dStart')
  await vi.waitFor(() => expect(book).toHaveBeenCalledTimes(1))
  expect(document.documentElement.dataset.book3dWait).toBe('')
  const { book3dStands } = await import('../../book3dSeam')
  book3dStands()
  expect(document.documentElement.dataset.book3dWait).toBeUndefined()
})

it('is never fetched for a phone', async () => {
  lab().dataset.nrLayout = 'phone'; lab().dataset.readerReady = 'true'
  await import('./book3dStart')
  await pause()
  expect(book).not.toHaveBeenCalled()
})

it('leaves the flat reader, laid out for its own page and not loaded again, where the file is missing', async () => {
  book.mockImplementation(() => { throw new Error('404') })
  const { readerRecoveryCount } = await import('../../newReaderSeam'), { book3dOn } = await import('../../book3dSeam')
  const before = readerRecoveryCount(), resized = vi.fn()
  window.addEventListener('resize', resized)
  expect(book3dOn()).toBe(true)
  lab().dataset.readerReady = 'true'
  await import('./book3dStart')
  await vi.waitFor(() => expect(book3dOn()).toBe(false))
  expect(document.documentElement.dataset.book3d).toBeUndefined()
  expect(document.documentElement.dataset.book3dWait).toBeUndefined()
  expect(readerRecoveryCount()).toBe(before + 1)
  expect(resized).toHaveBeenCalled()
})

it('does not keep a reader\'s own book waiting: a PDF has no 3D book', async () => {
  history.replaceState(null, '', '/reader?userBook=ab12')
  try {
    await import('./book3dStart')
    await vi.waitFor(() => expect(book).toHaveBeenCalledTimes(1))
    expect(document.documentElement.dataset.book3dWait).toBeUndefined()
  } finally { history.replaceState(null, '', '/') }
})

it('does not ask the remote switch when the address asks for it (?book3d=1)', async () => {
  switchOn = false
  history.replaceState(null, '', '/reader?book3d=1')
  try {
    await import('../../book3dSeam')
    await import('./book3dStart')
    await vi.waitFor(() => expect(book).toHaveBeenCalledTimes(1))
  } finally { history.replaceState(null, '', '/') }
})

it('is never fetched while the remote switch is off: the flat book, unveiled', async () => {
  switchOn = false
  const { book3dOn } = await import('../../book3dSeam')
  await import('./book3dStart')
  await vi.waitFor(() => expect(book3dOn()).toBe(false))
  await pause()
  expect(book).not.toHaveBeenCalled()
  expect(document.documentElement.dataset.book3dWait).toBeUndefined()
})

it('is fetched when the switch cannot be read: the default holds', async () => {
  switchOn = null
  await import('./book3dStart')
  await vi.waitFor(() => expect(book).toHaveBeenCalledTimes(1))
})
