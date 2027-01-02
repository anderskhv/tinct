// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ReaderFrameHost } from './lab/readerFrame'

type Opening = Pick<NonNullable<ReaderFrameHost['book3d']>, 'bookId' | 'rect'>
const { hostReader } = await vi.importActual<{
  hostReader(href: string, options: { shown(): void; closed(): void; book3d: Opening }): void
}>('../public/lab/library_2/reader-frame.js')

const key = 'tinct:lab-reader-handoff'
const handoff = JSON.stringify({ kind: 'open-reader', bookId: 'king-lear', primaryEditionKey: 'original-en' })
const start = () => {
  sessionStorage.setItem(key, handoff)
  const shown = vi.fn()
  hostReader('/reader?sharedReader=1', { shown, closed: vi.fn(), book3d: { bookId: 'king-lear', rect: () => null } })
  sessionStorage.removeItem(key) // the reader has consumed the one-shot handoff
  const frame = document.querySelector<HTMLIFrameElement>('[data-tinct-reader]')!
  const reader = frame.contentWindow!
  vi.spyOn(reader, 'focus').mockImplementation(() => {})
  // An iframe can stop delivering animation frames. Its parent still runs.
  reader.requestAnimationFrame = () => 1
  const ready = () => {
    reader.document.open()
    reader.document.write('<html><body><main class="lab" data-book-id="king-lear" data-reader-ready="true"></main></body></html>')
    reader.document.close()
  }
  return { shown, ready, reader, host: (window as Window & { __tinctReaderFrame?: ReaderFrameHost }).__tinctReaderFrame! }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => setTimeout(() => fn(performance.now()), 16))
  Object.defineProperty(Element.prototype, 'animate', { configurable: true, value: () => ({ finished: Promise.resolve() }) })
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(Element.prototype, 'animate')
  Reflect.deleteProperty(window, '__tinctReaderFrame')
  document.body.replaceChildren()
  sessionStorage.clear()
  history.replaceState(null, '', '/library')
})

it('a flat decision opens the same ready book without waiting for an iframe animation callback', async () => {
  const { ready, shown } = start()
  ready()
  await vi.advanceTimersByTimeAsync(250)
  expect(shown).toHaveBeenCalledOnce()
  expect(sessionStorage.getItem(key)).toBeNull()
})

it('a failed context before first render does not reveal an empty document', async () => {
  const { host, ready, shown } = start()
  host.book3d!.gone()
  await vi.advanceTimersByTimeAsync(250)
  expect(shown).not.toHaveBeenCalled()
  ready()
  await vi.advanceTimersByTimeAsync(250)
  expect(shown).toHaveBeenCalledOnce()
})

it('the independent deadline restores the exact consumed handoff before leaving a stalled frame', async () => {
  const { shown } = start()
  await vi.advanceTimersByTimeAsync(8100)
  expect(shown).not.toHaveBeenCalled()
  expect(sessionStorage.getItem(key)).toBe(handoff)
  expect(document.querySelector('[data-tinct-reader]')).toBeNull()
})

it('cancels a hung renderer in place when the selected page is ready', async () => {
  const { ready, shown, reader } = start()
  ready()
  const root = reader.document.documentElement
  root.dataset.book3d = root.dataset.book3dWait = ''
  const cancel = vi.fn(() => {
    delete root.dataset.book3d
    delete root.dataset.book3dWait
  })
  reader.addEventListener('nr-book3d-cancel', cancel)
  await vi.advanceTimersByTimeAsync(7900)
  expect(shown).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(200)
  expect(cancel).toHaveBeenCalledOnce()
  expect(shown).toHaveBeenCalledOnce()
  expect(document.querySelector('[data-tinct-reader]')).not.toBeNull()
  expect(sessionStorage.getItem(key)).toBeNull()
})

it('never reveals a different book even when the frame claims it is ready', async () => {
  const { ready, shown, reader, host } = start()
  ready()
  const lab = reader.document.querySelector<HTMLElement>('.lab')!
  lab.dataset.bookId = 'hamlet'
  lab.dataset.nrB3 = ''
  reader.document.documentElement.dataset.book3d = ''
  host.book3d!.lies()
  await vi.advanceTimersByTimeAsync(250)
  expect(shown).not.toHaveBeenCalled()
  lab.dataset.bookId = 'king-lear'
  await vi.advanceTimersByTimeAsync(250)
  expect(shown).toHaveBeenCalledOnce()
})
