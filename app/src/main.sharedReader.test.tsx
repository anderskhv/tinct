// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  render: vi.fn(),
  preview: vi.fn(() => ({ mount: null, bookId: null })),
  prepare: vi.fn(async () => null as string | null),
  migrate: vi.fn(async () => {}),
  latest: vi.fn(async () => null as string | null),
  frame: vi.fn(),
  phone: false,
}))

vi.mock('./utils/internalTraffic', () => ({}))
vi.mock('./utils/nativeBooks', () => ({ initializeNativeBooks: vi.fn() }))
vi.mock('./utils/publicBooks', () => ({ READER_HANDOFF_KEY: 'tinct:reader-handoff', preparePublicBooksForReader: mocks.prepare }))
vi.mock('./utils/nativeEntry', () => ({ nativeEntryDestination: () => null }))
vi.mock('./utils/registerReaderOffline', () => ({ registerReaderOffline: vi.fn(), registerReaderOfflineAfterFirstPage: vi.fn() }))
vi.mock('../public/lab/display-profile.js', () => ({ readEinkProfile: () => false }))
vi.mock('react-dom/client', () => ({ default: { createRoot: () => ({ render: mocks.render }) } }))
vi.mock('./lab/LabApp', () => ({ LabApp: () => null }))
vi.mock('./lab/userBook/userBookId', () => ({ userBookFromSearch: (search: string) => new URLSearchParams(search).get('userBook') }))
vi.mock('./lab/marginPreview/marginPreviewMount', () => ({ marginPreviewMountForPage: mocks.preview }))
vi.mock('./lab/labChrome', () => ({ isLabPhoneSurface: () => mocks.phone, labPhoneSurfaceInput: () => ({}) }))
vi.mock('./lab/labRoute', () => ({ labLayoutOverride: () => null }))
vi.mock('./lab/marginPreview/marginPreviewModel', () => ({ isMarginPreviewBook: () => true }))
vi.mock('./data/bookRegistry', () => ({ getBook: () => ({ id: 'frankenstein' }) }))
vi.mock('./lab/labLibraryBoot', () => ({ readCachedSupabaseUser: () => null }))
vi.mock('./utils/nativePlatform', () => ({ isNativeCapacitor: () => false }))
vi.mock('./utils/libraryPreviewWarmup', () => ({ warmLibraryPreview: vi.fn() }))
vi.mock('./cards/warmCards', () => ({ warmAccountCards: vi.fn() }))
vi.mock('./utils/readerLoadTrace', () => ({ startReaderLoadTrace: vi.fn() }))
vi.mock('./lab/labStoredContentMigrations', () => ({ storedContentMigrations: mocks.migrate }))
vi.mock('./lab/continueLatest', () => ({ continueLatestDestination: mocks.latest }))
vi.mock('./desktopCommands', () => ({ loadDesktopExperience: vi.fn() }))
vi.mock('./utils/staleChunkRecovery', () => ({ installStaleChunkRecovery: vi.fn() }))
vi.mock('./lab/marginPreview/marginPreviewFrame', () => ({ startMarginPreviewFrame: mocks.frame }))

beforeEach(() => {
  vi.resetModules()
  vi.clearAllMocks()
  mocks.phone = false
  localStorage.clear()
  sessionStorage.clear()
  document.body.innerHTML = '<div id="root"></div>'
})
afterEach(() => {
  window.history.replaceState(null, '', '/')
  localStorage.clear()
  sessionStorage.clear()
})

async function enter(search: string) {
  window.history.replaceState(null, '', `/reader${search}`)
  await import('./main')
  // The new reader is the default: its core is loaded before the first render, which a busy machine takes seconds over.
  await vi.waitFor(() => expect(mocks.render).toHaveBeenCalledTimes(1), { timeout: 15000 })
  const strict = mocks.render.mock.lastCall?.[0]
  return strict.props.children
}

it('bypasses the old preview before its sticky opt-in or chapter handoff can be consumed', async () => {
  const search = '?book=frankenstein&chapter=3&paragraph=4&word=8&margin=1&sharedReader=1'
  localStorage.setItem('tinct:margin-preview', '1')
  sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify({ kind: 'open-reader', bookId: 'frankenstein' }))
  const child = await enter(search)
  expect(mocks.prepare).toHaveBeenCalledOnce()
  expect(mocks.migrate).toHaveBeenCalledOnce()
  expect(mocks.preview).not.toHaveBeenCalled()
  expect(mocks.frame).not.toHaveBeenCalled()
  expect(child.props.sharedReader).toBe(true)
  expect(child.props.marginPhone).toBe(false)
  expect(window.location.search).toBe(search)
  expect(localStorage.getItem('tinct:margin-preview')).toBe('1')
  expect(sessionStorage.getItem('tinct:lab-reader-handoff')).not.toBeNull()
})

it('routes a shared phone through the existing compact bar, bottom cards and chapter pills', async () => {
  mocks.phone = true
  const child = await enter('?book=frankenstein&sharedReader=1&layout=phone')
  expect(child.props.sharedReader).toBe(true)
  expect(child.props.marginPhone).toBe(true)
  expect(mocks.preview).not.toHaveBeenCalled()
})

it('keeps flag-off routing through the old preview entry', async () => {
  const child = await enter('?book=frankenstein&margin=1&sharedReader=0')
  expect(mocks.preview).toHaveBeenCalledOnce()
  expect(mocks.migrate).toHaveBeenCalledOnce()
  expect(child.props.sharedReader).toBeUndefined()
})

it('keeps a flag-off phone on its existing preview mount', async () => {
  mocks.phone = true
  mocks.preview.mockReturnValueOnce({ mount: 'phone', bookId: 'frankenstein' })
  const child = await enter('?book=frankenstein&margin=1&sharedReader=0&layout=phone')
  expect(mocks.preview).toHaveBeenCalledOnce()
  expect(child.props.sharedReader).toBeUndefined()
  expect(child.props.marginPhone).toBe(true)
})

it('keeps an own-book link on the existing UserBookReader route even with the private switch', async () => {
  const child = await enter('?userBook=abcdef&sharedReader=1&pages=1')
  expect(mocks.preview).not.toHaveBeenCalled()
  expect(mocks.prepare).not.toHaveBeenCalled()
  expect(child.props.children.props.hex).toBe('abcdef')
  expect(child.props.children.props.sharedReader).toBe(true)
  expect(window.location.search).toBe('?userBook=abcdef&sharedReader=1&pages=1')
})

it('offers Continue its ordinary no-book query when the private switch is present', async () => {
  await enter('?layout=desktop&sharedReader=1')
  expect(mocks.latest).toHaveBeenCalledWith({ pathname: '/reader', search: '?layout=desktop' })
  expect(mocks.preview).not.toHaveBeenCalled()
})

it('starts the startup waits together: the added books and the migrations are asked for while Continue decides', async () => {
  let decide: (value: string | null) => void = () => {}
  mocks.latest.mockImplementationOnce(() => new Promise(resolve => { decide = resolve }))
  window.history.replaceState(null, '', '/reader?layout=desktop&sharedReader=1')
  await import('./main')
  await vi.waitFor(() => expect(mocks.latest).toHaveBeenCalledOnce())
  expect(mocks.prepare).toHaveBeenCalledOnce()
  expect(mocks.migrate).toHaveBeenCalledOnce()
  expect(mocks.render).not.toHaveBeenCalled()
  decide(null)
  await vi.waitFor(() => expect(mocks.render).toHaveBeenCalledTimes(1))
})

it('a failed reader download keeps the handoff until an explicit, one-visit choice', async () => {
  const key = 'tinct:lab-reader-handoff'
  const handoff = JSON.stringify({ kind: 'open-reader', bookId: 'frankenstein', firstOpening: true })
  sessionStorage.setItem(key, handoff)
  vi.doMock('./lab/newReader/core', () => { throw new Error('module unavailable') })
  vi.doMock('./lab/newReader/opening', () => ({}))
  try {
    const recovery = await enter('?sharedReader=1&newReader=1')
    expect(recovery.props.core).toBe(true)
    expect(sessionStorage.getItem(key)).toBe(handoff)
    expect(mocks.preview).not.toHaveBeenCalled()
    recovery.props.onContinue()
    const reader = mocks.render.mock.lastCall?.[0].props.children
    expect(reader.props.sharedReader).toBe(true)
    expect(reader.props.newReader).toBe(false)
    expect(localStorage.getItem('tinct:new-reader')).toBe('1')
    expect(sessionStorage.getItem(key)).toBe(handoff)
  } finally {
    vi.doUnmock('./lab/newReader/core')
    vi.doUnmock('./lab/newReader/opening')
    delete (window as Window & { __tinctOpeningAbortWanted?: boolean }).__tinctOpeningAbortWanted
  }
})

it('does not redirect a refreshed opening to the latest private document', async () => {
  localStorage.setItem('tinct:new-reader', '1')
  window.history.replaceState({ tinctOpening: { bookId: 'frankenstein', primaryEditionKey: 'original-en' } }, '', '/reader?sharedReader=1')
  await import('./main')
  // main waits for the real reader chunk on refresh. Its cold transform can
  // outlast waitFor's one-second default when other suites are running.
  const { loadNewReaderCore } = await import('./lab/newReaderSeam')
  await loadNewReaderCore()
  await vi.waitFor(() => expect(mocks.render).toHaveBeenCalledOnce())
  expect(mocks.latest).not.toHaveBeenCalled()
})

it.each([['a direct link loaded again before its first place is saved', 0], ['a link since read', 1]])('decides Continue only for the second: %s', async (_, since) => {
  const at = Date.now() - 1000
  localStorage.setItem('tinct-lab-position', JSON.stringify({ books: { frankenstein: { bookId: 'frankenstein', headerBook: 'Frankenstein', chapterNumber: 2, sequentialChapter: 2, paragraphIndex: 0, wordIndex: 0, pageIndex: 0, primaryEditionKey: 'original-en', updatedAt: at - 60_000 + since * 120_000, deviceId: 'd', rev: 1 } }, finished: {} }))
  window.history.replaceState({ tinctLink: { query: 'sharedReader=1&book=the-prince&chapter=4', at, ahead: {} } }, '', '/reader?sharedReader=1')
  await import('./main')
  await vi.waitFor(() => expect(mocks.render).toHaveBeenCalledOnce(), { timeout: 10000 })
  expect(mocks.latest).toHaveBeenCalledTimes(since)
})
