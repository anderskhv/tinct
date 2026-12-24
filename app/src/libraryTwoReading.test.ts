// @vitest-environment jsdom
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { emptyLabPositionState } from './lab/labPosition'
import type { RecapLoadDeps } from './readingMemory/recapLoad'

const calls = vi.hoisted(() => ({
  membership: vi.fn(), saved: vi.fn(),
  auth: vi.fn(), memory: vi.fn(), localPositions: vi.fn(), cloudPositions: vi.fn(),
  completions: vi.fn(), readingList: vi.fn(), readMemory: vi.fn(),
  readPosition: vi.fn(), writePosition: vi.fn(), putPosition: vi.fn(), onAuth: vi.fn(),
  ownShelf: vi.fn(async () => []),
}))
// The reader's own books (their private account copies and places): an independent read, stubbed here.
vi.mock('./lab/userBook/ownSync', async original => {
  const { ownReadingNow } = await import('./lab/userBook/ownShelf')
  return {
    ...await original<typeof import('./lab/userBook/ownSync')>(), ownShelfWithAccount: calls.ownShelf,
    ownReadingNowWithAccount: async (owner: string | null) => owner ? ownReadingNow(await calls.ownShelf() ?? []) : [],
  }
})
vi.mock('./libraryTwoSaved', () => ({ loadShelfMembership: calls.membership, setSavedBook: calls.saved, loadSavedBooks: vi.fn() }))
vi.mock('./services/supabase', () => ({
  supabase: {
    auth: { getSession: calls.auth, onAuthStateChange: calls.onAuth },
    from: () => ({ select: () => ({ eq: () => ({ or: calls.completions }) }) }),
  },
  isSupabaseConfigured: () => true,
}))
vi.mock('./readingMemory/recapLoad', () => ({ loadRecap: calls.memory }))
vi.mock('./lab/labPositionStore', () => ({
  prepareLabPositionLocal: calls.localPositions, fetchLabPositionCloud: calls.cloudPositions,
  readLabPositionLocal: calls.readPosition, writeLabPositionLocal: calls.writePosition, putLabPositionCloud: calls.putPosition,
}))
vi.mock('./readingMemory/deviceStore', async original => ({
  ...await original<typeof import('./readingMemory/deviceStore')>(), readDeviceReadingMemory: calls.readMemory,
}))
vi.mock('./preReader/libraryRecap', async original => ({
  ...await original<typeof import('./preReader/libraryRecap')>(), readingList: calls.readingList,
}))
// These rows stand for books already being read: Continue's three-turn rule (preReader/continueGate.ts) is
// proved with real places in libraryTwoReadingContinue.test.ts, not here.
vi.mock('./preReader/continueGate', async original => ({
  ...await original<typeof import('./preReader/continueGate')>(), readContinueGate: () => null,
}))

function gate<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(done => { resolve = done })
  return { promise, resolve }
}

beforeEach(() => { calls.readPosition.mockReturnValue(emptyLabPositionState('device-a', null)); calls.writePosition.mockImplementation(value => value); calls.membership.mockResolvedValue({ removed: [], tableHidden: [] }); calls.saved.mockResolvedValue({ ids: [], synced: true }) })
afterEach(() => { vi.unstubAllGlobals(); vi.resetAllMocks(); vi.resetModules(); localStorage.clear() })

it('removes only shelf visibility and syncs the merged record without altering saved places', async () => {
  calls.auth.mockResolvedValue({ data: { session: { user: { id: 'viewer-a' }, access_token: 'token-a' } } })
  const state = emptyLabPositionState('device-a', 'viewer-a')
  state.books.hamlet = { bookId: 'hamlet', headerBook: 'Hamlet', chapterNumber: 3, sequentialChapter: 3, paragraphIndex: 11, wordIndex: 23, pageIndex: 4, primaryEditionKey: 'original-en', updatedAt: 100, deviceId: 'device-a', rev: 2 }
  state.finished.hamlet = [1, 2]
  state.lastSettledBookId = 'hamlet'
  state.lastSettledAt = 100
  const before = structuredClone(state)
  calls.readPosition.mockReturnValue(state)
  calls.writePosition.mockImplementation(next => ({ ...next, deviceId: 'merged-device' }))
  calls.putPosition.mockResolvedValue(true)
  localStorage.setItem('tinct:library-2-table:viewer-a', '{}')
  localStorage.setItem('tinct:library-2-table:viewer-b', '{"private":true}')
  localStorage.setItem('tinct:bookmarks:hamlet', 'unchanged')
  const { hideFromReadingNow } = await import('./libraryTwoReading')
  await hideFromReadingNow('hamlet')
  expect(calls.saved).toHaveBeenCalledWith('hamlet', true, { tableHidden: true })
  const written = calls.writePosition.mock.calls[0][0]
  expect(written.hidden.hamlet).toBeGreaterThan(100)
  expect(written.books).toEqual(before.books)
  expect(written.finished).toEqual(before.finished)
  expect(written.lastSettledBookId).toBe(before.lastSettledBookId)
  expect(written.lastSettledAt).toBe(before.lastSettledAt)
  expect(state).toEqual(before)
  expect(calls.putPosition).toHaveBeenCalledWith('token-a', { ...written, deviceId: 'merged-device' })
  expect(localStorage.getItem('tinct:library-2-table:viewer-a')).toBeNull()
  expect(localStorage.getItem('tinct:library-2-table:viewer-b')).toBe('{"private":true}')
  expect(localStorage.getItem('tinct:bookmarks:hamlet')).toBe('unchanged')
})

it('My shelf’s × takes any book off the shelf (a Tinct book or an added one) and drops only this viewer’s fast-paint snapshot, keeping places', async () => {
  calls.auth.mockResolvedValue({ data: { session: { user: { id: 'viewer-a' }, access_token: 'token-a' } } })
  const { removeFromShelf } = await import('./libraryTwoReading')
  for (const id of ['hamlet', 'pd-pg-135']) {
    localStorage.setItem('tinct:library-2-table:viewer-a', `{"reading":[{"bookId":"${id}"}]}`)
    localStorage.setItem('tinct:library-2-table:viewer-b', '{"private":true}')
    localStorage.setItem('tinct:position:' + id, 'kept')
    await removeFromShelf(id)
    expect(calls.saved).toHaveBeenLastCalledWith(id, false)
    // A refresh cannot paint the removed book back from the snapshot.
    expect(localStorage.getItem('tinct:library-2-table:viewer-a')).toBeNull()
    expect(localStorage.getItem('tinct:library-2-table:viewer-b')).toBe('{"private":true}')
    expect(localStorage.getItem('tinct:position:' + id)).toBe('kept')
  }
  expect(calls.writePosition).not.toHaveBeenCalled()
  expect(calls.putPosition).not.toHaveBeenCalled()
})

it('My shelf’s Read later and Remove from Currently reading on an own book sync its visibility, its place and notes kept (2026-10-21)', async () => {
  calls.auth.mockResolvedValue({ data: { session: { user: { id: 'viewer-a' }, access_token: 'token-a' } } })
  const hex = 'ab12cd34ef56ab12cd34ef56'
  const { hideFromReadingNow } = await import('./libraryTwoReading')
  for (const saved of [true, false]) {
    localStorage.setItem('tinct:library-2-table:viewer-a', `{"reading":[{"bookId":"userbook-${hex}"}]}`)
    localStorage.setItem(`tinct-addbook:place:${hex}`, '{"chapterNumber":2,"updatedAt":5}')
    localStorage.setItem(`tinct-addbook:highlights:${hex}`, '[{"id":"h"}]')
    await hideFromReadingNow(`userbook-${hex}`, { saved })
    expect(Number(localStorage.getItem(`tinct-addbook:table-hidden:${hex}`))).toBeGreaterThan(0)
    expect(localStorage.getItem(`tinct-addbook:table-unsaved:${hex}`) !== null).toBe(!saved)
    expect(localStorage.getItem(`tinct-addbook:place:${hex}`)).toBe('{"chapterNumber":2,"updatedAt":5}')
    expect(localStorage.getItem(`tinct-addbook:highlights:${hex}`)).toBe('[{"id":"h"}]')
    expect(localStorage.getItem('tinct:library-2-table:viewer-a')).toBeNull()
  }
  // Only membership reaches the owner-only store; no Tinct place is written.
  expect(calls.saved).toHaveBeenCalledWith(`userbook-${hex}`, true, { tableHidden: true, expectedOwner: 'viewer-a', at: expect.any(Number) })
  expect(calls.saved).toHaveBeenCalledWith(`userbook-${hex}`, false, { tableHidden: true, expectedOwner: 'viewer-a', at: expect.any(Number) })
  expect(calls.writePosition).not.toHaveBeenCalled()
  expect(calls.putPosition).not.toHaveBeenCalled()
})

it('My shelf’s Read later on a Tinct book is the desk’s hide: saved for later, its place untouched', async () => {
  calls.auth.mockResolvedValue({ data: { session: { user: { id: 'viewer-a' }, access_token: 'token-a' } } })
  const state = emptyLabPositionState('device-a', 'viewer-a')
  state.books.hamlet = { bookId: 'hamlet', headerBook: 'Hamlet', chapterNumber: 3, sequentialChapter: 3, paragraphIndex: 11, wordIndex: 23, pageIndex: 4, primaryEditionKey: 'original-en', updatedAt: 100, deviceId: 'device-a', rev: 2 }
  const before = structuredClone(state.books)
  calls.readPosition.mockReturnValue(state)
  calls.putPosition.mockResolvedValue(true)
  const { hideFromReadingNow } = await import('./libraryTwoReading')
  await hideFromReadingNow('hamlet', { saved: true })
  expect(calls.saved).toHaveBeenCalledWith('hamlet', true, { tableHidden: true })
  const written = calls.writePosition.mock.calls[0][0]
  expect(written.hidden.hamlet).toBeGreaterThan(100)
  expect(written.books).toEqual(before)
})

it('does not remove a previous account’s book after an account switch', async () => {
  calls.auth.mockResolvedValue({ data: { session: { user: { id: 'viewer-b' }, access_token: 'token-b' } } })
  calls.readPosition.mockReturnValue(emptyLabPositionState('device-a', 'viewer-a'))
  const { hideFromReadingNow } = await import('./libraryTwoReading')
  await expect(hideFromReadingNow('hamlet')).rejects.toThrow('Account changed')
  expect(calls.writePosition).not.toHaveBeenCalled()
  expect(calls.putPosition).not.toHaveBeenCalled()
})

it('a hidden Bible keeps its biblical book, sequential chapter and exact saved location', async () => {
  calls.auth.mockResolvedValue({ data: { session: null } })
  const state = emptyLabPositionState('device-a', null)
  state.books.zechariah = { bookId: 'zechariah', headerBook: 'Zechariah', chapterNumber: 8, sequentialChapter: 919, paragraphIndex: 11, wordIndex: 23, pageIndex: 4, primaryEditionKey: 'bsb', updatedAt: 100, deviceId: 'device-a', rev: 1 }
  state.hidden.bible = 200
  state.lastSettledBookId = 'zechariah'
  state.lastSettledAt = 100
  calls.localPositions.mockResolvedValue(state)
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ books: [{ id: 'bible', title: 'The Bible', author: 'Various', defaultEditionKey: 'bsb', editions: [{ key: 'bsb', language: 'en', style: 'original' }], readingStructure: { chapters: [{ number: 919, title: 'Zechariah 8', paragraphCount: 40 }] } }]}))))
  const { readerDestination } = await import('./libraryTwoReading')
  expect(await readerDestination('bible')).toBe('/reader')
  expect(JSON.parse(sessionStorage.getItem('tinct:lab-reader-handoff')!)).toMatchObject({ bookId: 'bible', primaryEditionKey: 'bsb', savedPlace: { bookId: 'bible', chapterNumber: 919, page: 4, paragraphIndex: 11, wordIndex: 23 } })
  expect(calls.writePosition).not.toHaveBeenCalled()
})

it('resolves the viewer, runs independent reads together, and builds the shelf only after every mirror is ready', async () => {
  const account = gate<{ data: { session: { user: { id: string }; access_token: string } } }>()
  const memory = gate<null>()
  const positions = gate<ReturnType<typeof emptyLabPositionState>>()
  const completions = gate<{ data: Array<{ key: string; value: unknown }>; error: null }>()
  calls.auth.mockReturnValue(account.promise)
  calls.memory.mockReturnValue(memory.promise)
  calls.localPositions.mockResolvedValue(emptyLabPositionState('device-a', 'viewer-a'))
  calls.cloudPositions.mockReturnValue(positions.promise)
  calls.completions.mockReturnValue(completions.promise)
  calls.readMemory.mockReturnValue({ version: 1, sessions: {}, updatedAt: 777 })
  calls.readingList.mockReturnValue({ readingNow: [], finished: [] })
  const fetch = vi.fn(async () => new Response(JSON.stringify({ books: [] }), { headers: { 'Content-Type': 'application/json' } }))
  vi.stubGlobal('fetch', fetch)

  const { loadReadingTable } = await import('./libraryTwoReading')
  let settled = false
  const table = loadReadingTable().then(value => { settled = true; return value })
  await vi.waitFor(() => expect(calls.auth).toHaveBeenCalled())
  expect(calls.memory).not.toHaveBeenCalled()
  expect(calls.cloudPositions).not.toHaveBeenCalled()
  expect(calls.completions).not.toHaveBeenCalled()

  account.resolve({ data: { session: { user: { id: 'viewer-a' }, access_token: 'viewer-token' } } })
  await vi.waitFor(() => {
    expect(calls.memory).toHaveBeenCalledOnce()
    expect(calls.cloudPositions).toHaveBeenCalledWith('viewer-token')
    expect(calls.completions).toHaveBeenCalledOnce()
  })
  expect(calls.readingList).not.toHaveBeenCalled()
  expect(settled).toBe(false)

  // Chapter content is irrelevant to the shelf and must not add a download or
  // accidentally enable generation while resolving its reading-memory mirror.
  const deps = calls.memory.mock.calls[0][0] as RecapLoadDeps
  expect(deps.allowSummary).toBe(false)
  expect(deps.requestSummary).toBeUndefined()
  expect(await deps.loadChapter({ bookId: 'hamlet' } as never)).toBeNull()
  expect(fetch.mock.calls).toHaveLength(1) // catalogue only

  memory.resolve(null)
  const cloud = emptyLabPositionState('cloud', 'viewer-a')
  cloud.updatedAt = 999
  positions.resolve(cloud)
  await new Promise(resolve => setTimeout(resolve, 0))
  expect(calls.readingList).not.toHaveBeenCalled()
  expect(settled).toBe(false)

  completions.resolve({ data: [{ key: 'book-completed:hamlet', value: { bookId: 'hamlet' } }], error: null })
  expect(await table).toEqual({ mode: 'new', reading: [], finished: [], shelfReading: [] })
  expect(calls.readingList).toHaveBeenCalledOnce()
  expect(calls.readingList.mock.calls[0][0]).toMatchObject({
    viewer: 'viewer-a', memory: { updatedAt: 777 }, positions: { updatedAt: 999 },
    completedBookIds: new Set(['hamlet']),
  })
})

it('shares the raw catalogue and warms account-owned artwork before a slow completion read, without exposing a partial shelf', async () => {
  const completed = gate<{ data: []; error: null }>()
  const auth = gate<{ data: { session: { user: { id: string }; access_token: string } } }>()
  calls.auth.mockReturnValue(auth.promise)
  calls.memory.mockResolvedValue(null)
  const local = emptyLabPositionState('device-a', 'viewer-a')
  local.books.hamlet = { bookId: 'hamlet', chapterNumber: 1, paragraphIndex: 0, updatedAt: 100 } as never
  calls.localPositions.mockResolvedValue(local)
  calls.cloudPositions.mockResolvedValue(emptyLabPositionState('cloud', 'viewer-a'))
  calls.completions.mockReturnValue(completed.promise)
  calls.readMemory.mockReturnValue({ version: 1, sessions: {}, updatedAt: 100 })
  calls.readingList.mockReturnValue({ readingNow: [], finished: [] })
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  const onArtwork = vi.fn()
  const books = [{ id: 'hamlet', title: 'Hamlet', author: 'William Shakespeare', discoveryAvailable: false, art: { src: '/covers/hamlet.webp', srcSet: '' }, cover: { background: '#222222' }, editions: [] }]
  const { loadReadingTable } = await import('./libraryTwoReading')
  let settled = false
  const result = loadReadingTable({ catalogue: Promise.resolve({ books }), onArtwork }).then(value => { settled = true; return value })
  await vi.waitFor(() => expect(calls.auth).toHaveBeenCalled())
  expect(onArtwork).not.toHaveBeenCalled()
  auth.resolve({ data: { session: { user: { id: 'viewer-a' }, access_token: 'token' } } })
  await vi.waitFor(() => expect(onArtwork).toHaveBeenCalledWith([{ bookId: 'hamlet', cover: '/covers/hamlet.webp', tone: '#222222' }]))
  expect(settled).toBe(false)
  expect(calls.readingList).not.toHaveBeenCalled()
  expect(fetch).not.toHaveBeenCalled()
  completed.resolve({ data: [], error: null })
  await result
  expect(calls.readingList.mock.calls[0][0].books.has('hamlet')).toBe(true)
})

it('never warms a previous account’s artwork from its local positions', async () => {
  calls.auth.mockResolvedValue({ data: { session: { user: { id: 'viewer-b' }, access_token: 'token-b' } } })
  calls.memory.mockResolvedValue(null)
  const local = emptyLabPositionState('device-a', 'viewer-a')
  local.books.hamlet = { bookId: 'hamlet', chapterNumber: 1, paragraphIndex: 0, updatedAt: 100 } as never
  calls.localPositions.mockResolvedValue(local)
  calls.cloudPositions.mockResolvedValue(emptyLabPositionState('cloud', 'viewer-b'))
  calls.completions.mockResolvedValue({ data: [], error: null })
  calls.readMemory.mockReturnValue({ version: 1, sessions: {}, updatedAt: 100 })
  calls.readingList.mockReturnValue({ readingNow: [], finished: [] })
  const onArtwork = vi.fn()
  const { loadReadingTable } = await import('./libraryTwoReading')
  await loadReadingTable({ catalogue: Promise.resolve({ books: [{ id: 'hamlet', title: 'Hamlet', author: 'William Shakespeare', art: { src: '/covers/hamlet.webp', srcSet: '' }, editions: [] }] }), onArtwork })
  expect(onArtwork.mock.calls.flatMap(([books]) => books)).toEqual([])
})

it('hands Continue the exact saved edition and location without writing a reading position', async () => {
  calls.auth.mockResolvedValue({data:{session:null}})
  calls.memory.mockResolvedValue(null)
  const positions = emptyLabPositionState('device-a', null)
  calls.localPositions.mockResolvedValue(positions)
  calls.readMemory.mockReturnValue({version:1,sessions:{},updatedAt:0})
  const target={chapterNumber:7,pageIndex:4,paragraphIndex:11,wordIndex:23,editionKey:'original-en',chapterLabel:'Chapter 7',at:Date.now()}
  calls.readingList.mockReturnValue({readingNow:[{bookId:'frankenstein',target,finishedChapters:[],progress:'middle',lastActiveAt:Date.now(),session:null}],finished:[]})
  const before = JSON.stringify(positions)
  localStorage.setItem('tinct-lab-position',before)
  const api=await import('./libraryTwoReading')
  await api.loadReadingTable({catalogue:Promise.resolve({books:[{id:'frankenstein',title:'Frankenstein',author:'Mary Shelley',defaultEditionKey:'modern-en',editions:[{key:'original-en',language:'en',style:'original'},{key:'modern-en',language:'en',style:'modern'}],readingStructure:{chapters:[{number:7,title:'Chapter 7',paragraphCount:40}]}}]})})
  expect(await api.readerDestination('frankenstein',null)).toBe('/reader')
  expect(JSON.parse(sessionStorage.getItem('tinct:lab-reader-handoff')!)).toMatchObject({bookId:'frankenstein',primaryEditionKey:'original-en',savedPlace:{bookId:'frankenstein',chapterNumber:7,page:4,paragraphIndex:11,wordIndex:23}})
  expect(localStorage.getItem('tinct-lab-position')).toBe(before)
})

it('opens a discovery cover with the in-flight catalogue, without downloading it again for the place or edition', async () => {
  const fetch = vi.fn().mockRejectedValue(new Error('unexpected download'))
  vi.stubGlobal('fetch', fetch)
  calls.auth.mockResolvedValue({ data: { session: null } })
  calls.localPositions.mockReturnValue(emptyLabPositionState('device-a', null))
  const api = await import('./libraryTwoReading')
  const catalogue = Promise.resolve({ books: [{ id: 'frankenstein', title: 'Frankenstein', author: 'Mary Shelley',
    editions: [{ key: 'original-en', language: 'en', style: 'original' }] }] })
  expect(await api.readerDestination('frankenstein', null, { catalogue })).toBe('/reader')
  expect(fetch.mock.calls.filter(([url]) => String(url).includes('catalogue.json'))).toHaveLength(0)
  expect(JSON.parse(sessionStorage.getItem('tinct:lab-reader-handoff')!)).toMatchObject({
    bookId: 'frankenstein', primaryEditionKey: 'original-en', savedPlace: { chapterNumber: 1, page: 0, paragraphIndex: 0, wordIndex: 0 },
  })
})

it('paints only the resolved viewer’s cached shelf while fresh cloud state is pending',async()=>{
 const auth=gate<{data:{session:{user:{id:string};access_token:string}}}>(),completed=gate<{data:[];error:null}>();
 calls.auth.mockReturnValue(auth.promise);calls.memory.mockResolvedValue(null);
 calls.localPositions.mockResolvedValue(emptyLabPositionState('device-b','viewer-b'));
 calls.cloudPositions.mockResolvedValue(emptyLabPositionState('cloud','viewer-b'));
 calls.completions.mockReturnValue(completed.promise);calls.readMemory.mockReturnValue({version:1,sessions:{},updatedAt:0});calls.readingList.mockReturnValue({readingNow:[],finished:[]});
 const cached={mode:'returning',reading:[{bookId:'hamlet',title:'Hamlet'}],finished:[]};
 localStorage.setItem('tinct:library-2-table:viewer-a',JSON.stringify({mode:'returning',reading:[{bookId:'private-book'}],finished:[]}));
 localStorage.setItem('tinct:library-2-table:viewer-b',JSON.stringify(cached));
 const onCached=vi.fn(),{loadReadingTable}=await import('./libraryTwoReading');
 const result=loadReadingTable({catalogue:Promise.resolve({books:[]}),onCached});expect(onCached).not.toHaveBeenCalled();
 auth.resolve({data:{session:{user:{id:'viewer-b'},access_token:'token'}}});await vi.waitFor(()=>expect(onCached).toHaveBeenCalledWith(cached));
 expect(calls.readingList).not.toHaveBeenCalled();completed.resolve({data:[],error:null});await result;
 expect(JSON.parse(localStorage.getItem('tinct:library-2-table:viewer-b')!)).toEqual({mode:'new',reading:[],finished:[],shelfReading:[]});
})

it('excludes desk removals from all active-reading lists and honours shelf removals despite old reading history', async () => {
  calls.auth.mockResolvedValue({data:{session:null}})
  const positions = emptyLabPositionState('device-a', null)
  calls.localPositions.mockResolvedValue(positions)
  calls.memory.mockResolvedValue(null)
  calls.readMemory.mockReturnValue({version:1,sessions:{},updatedAt:0})
  calls.membership.mockResolvedValue({removed:['hamlet'],tableHidden:['frankenstein']})
  const target={chapterNumber:1,pageIndex:0,paragraphIndex:0,wordIndex:0,editionKey:'original-en',chapterLabel:'Chapter 1',at:100}
  const row=(bookId:string)=>({bookId,target,finishedChapters:[],progress:'middle',lastActiveAt:100,session:null})
  calls.readingList.mockReturnValue({readingNow:[row('hamlet'),row('frankenstein'),row('crito')],finished:[]})
  const books=['hamlet','frankenstein','crito'].map(id=>({id,title:id,author:'Author',defaultEditionKey:'original-en',editions:[{key:'original-en',language:'en',style:'original'}],readingStructure:{chapters:[{number:1,title:'Chapter 1',paragraphCount:40}]}}))
  const {loadReadingTable}=await import('./libraryTwoReading')
  const table=await loadReadingTable({catalogue:Promise.resolve({books})})
  expect(table.reading.map(book=>book.bookId)).toEqual(['crito'])
  expect(table.shelfReading?.map(book=>book.bookId)).toEqual(['crito'])
  expect(calls.readingList.mock.calls[0][0].positions.hidden).toEqual({})
  expect(calls.writePosition).not.toHaveBeenCalled()
})

it('keeps all received account pins when a later library refresh returns an older subset', async () => {
  calls.auth.mockResolvedValue({data:{session:{user:{id:'viewer-a'},access_token:'token'}}})
  let device = emptyLabPositionState('device-a', 'viewer-a')
  calls.localPositions.mockImplementation(async()=>structuredClone(device))
  calls.readPosition.mockImplementation(()=>structuredClone(device))
  calls.writePosition.mockImplementation(next=>{ device=structuredClone(next);return next })
  calls.memory.mockResolvedValue(null)
  calls.completions.mockResolvedValue({data:[],error:null})
  calls.readMemory.mockReturnValue({version:1,sessions:{},updatedAt:0})
  const real = await vi.importActual<typeof import('./preReader/libraryRecap')>('./preReader/libraryRecap')
  calls.readingList.mockImplementation(real.readingList)
  vi.stubGlobal('fetch',vi.fn(async()=>new Response('{}')))
  const pin=(bookId:string,at:number)=>({bookId,headerBook:bookId,chapterNumber:1,sequentialChapter:1,paragraphIndex:3,wordIndex:7,pageIndex:1,primaryEditionKey:'original-en',updatedAt:at,deviceId:'phone',rev:1})
  const cloud=emptyLabPositionState('phone','viewer-a')
  cloud.books={confessions:pin('confessions',100),hamlet:pin('hamlet',200),'to-the-lighthouse':pin('to-the-lighthouse',300)}
  cloud.lastSettledBookId='to-the-lighthouse';cloud.lastSettledAt=300;cloud.updatedAt=300
  calls.cloudPositions.mockResolvedValueOnce(cloud)
  const books=Object.keys(cloud.books).map(id=>({id,title:id,author:'Author',defaultEditionKey:'original-en',editions:[{key:'original-en',language:'en',style:'original'}],readingStructure:{chapters:[1,2,3].map(number=>({number,title:'Chapter '+number,paragraphCount:40}))}}))
  const api=await import('./libraryTwoReading')
  expect((await api.loadReadingTable({catalogue:Promise.resolve({books})})).reading.map(book=>book.bookId)).toContain('confessions')
  expect(device.books.confessions).toEqual(cloud.books.confessions)
  expect(device.lastSettledAt).toBe(300)
  const older={...cloud,books:{hamlet:cloud.books.hamlet},lastSettledBookId:'hamlet',lastSettledAt:200}
  calls.cloudPositions.mockResolvedValueOnce(older)
  const refreshed=await api.loadReadingTable()
  expect(refreshed.reading.map(book=>book.bookId)).toHaveLength(3)
  expect(refreshed.shelfReading?.map(book=>book.bookId)).toContain('confessions')
  calls.cloudPositions.mockResolvedValueOnce(null)
  expect((await api.loadReadingTable()).reading.map(book=>book.bookId)).toHaveLength(3)
  expect(device.books.confessions).toEqual(cloud.books.confessions)
  expect(calls.putPosition).not.toHaveBeenCalled()
})

it('never mirrors a response after the account changed, or merges over another owner’s device record', async () => {
  let user='viewer-a'
  calls.auth.mockImplementation(async()=>({data:{session:{user:{id:user},access_token:'token'}}}))
  const local=emptyLabPositionState('device-a','viewer-a')
  calls.localPositions.mockResolvedValue(local)
  calls.readPosition.mockReturnValue(emptyLabPositionState('device-a','viewer-b'))
  calls.memory.mockResolvedValue(null);calls.completions.mockResolvedValue({data:[],error:null})
  calls.readMemory.mockReturnValue({version:1,sessions:{},updatedAt:0})
  calls.readingList.mockReturnValue({readingNow:[],finished:[]})
  const cloud=emptyLabPositionState('cloud','viewer-a')
  calls.cloudPositions.mockResolvedValue(cloud)
  const api=await import('./libraryTwoReading')
  await api.loadReadingTable({catalogue:Promise.resolve({books:[]})})
  expect(calls.writePosition).not.toHaveBeenCalled()
  const request=gate<typeof cloud>();calls.cloudPositions.mockReturnValue(request.promise)
  const loading=api.loadReadingTable()
  await vi.waitFor(()=>expect(calls.cloudPositions).toHaveBeenCalledTimes(2))
  user='viewer-b';request.resolve(cloud)
  await expect(loading).rejects.toThrow('Account changed')
  expect(calls.writePosition).not.toHaveBeenCalled()
})

it('returns a removed or desk-hidden book to Currently reading once it is read again after the removal', async () => {
  calls.auth.mockResolvedValue({data:{session:null}})
  calls.localPositions.mockResolvedValue(emptyLabPositionState('device-a', null))
  calls.memory.mockResolvedValue(null)
  calls.readMemory.mockReturnValue({version:1,sessions:{},updatedAt:0})
  // Removed from My shelf at 150 / moved to Saved for later at 150.
  calls.membership.mockResolvedValue({removed:['confessions','hamlet'],tableHidden:['frankenstein','crito'],removedAt:{confessions:150,hamlet:150},tableHiddenAt:{frankenstein:150,crito:150}})
  const row=(bookId:string,lastActiveAt:number)=>({bookId,target:{chapterNumber:1,pageIndex:0,paragraphIndex:0,wordIndex:0,editionKey:'original-en',chapterLabel:'Chapter 1',at:lastActiveAt},finishedChapters:[],progress:'middle',lastActiveAt,session:null})
  // Confessions and Crito were read after their removal; Hamlet and Frankenstein were not.
  calls.readingList.mockReturnValue({readingNow:[row('confessions',200),row('crito',200),row('hamlet',100),row('frankenstein',100)],finished:[]})
  const books=['confessions','crito','hamlet','frankenstein'].map(id=>({id,title:id,author:'Author',defaultEditionKey:'original-en',editions:[{key:'original-en',language:'en',style:'original'}],readingStructure:{chapters:[{number:1,title:'Chapter 1',paragraphCount:40}]}}))
  const {loadReadingTable}=await import('./libraryTwoReading')
  const table=await loadReadingTable({catalogue:Promise.resolve({books})})
  expect(table.reading.map(book=>book.bookId)).toEqual(['confessions','crito'])
  expect(table.shelfReading?.map(book=>book.bookId)).toEqual(['confessions','crito'])
})

it('keeps finished books on the shelf: an earlier removal of a finished book is ignored, a removed book being read stays hidden', async () => {
  calls.auth.mockResolvedValue({data:{session:null}})
  calls.localPositions.mockResolvedValue(emptyLabPositionState('device-a', null))
  calls.memory.mockResolvedValue(null)
  calls.readMemory.mockReturnValue({version:1,sessions:{},updatedAt:0})
  // Removed from My shelf at 150, after each was finished (100) or last read (100); one with an unknown removal time.
  calls.membership.mockResolvedValue({removed:['hamlet','crito','frankenstein'],tableHidden:[],removedAt:{hamlet:150,crito:0,frankenstein:150},tableHiddenAt:{}})
  const target={chapterNumber:1,pageIndex:0,paragraphIndex:0,wordIndex:0,editionKey:'original-en',chapterLabel:'Chapter 1',at:100}
  calls.readingList.mockReturnValue({readingNow:[{bookId:'frankenstein',target,finishedChapters:[],progress:'middle',lastActiveAt:100,session:null}],finished:[{bookId:'hamlet',finishedAt:100},{bookId:'crito',finishedAt:100}]})
  const books=['crito','hamlet','frankenstein'].map(id=>({id,title:id,author:'Author',defaultEditionKey:'original-en',editions:[{key:'original-en',language:'en',style:'original'}],readingStructure:{chapters:[{number:1,title:'Chapter 1',paragraphCount:40}]}}))
  const {loadReadingTable}=await import('./libraryTwoReading')
  const table=await loadReadingTable({catalogue:Promise.resolve({books})})
  expect(table.finished.map(book=>book.bookId)).toEqual(['hamlet','crito'])
  expect(table.reading.map(book=>book.bookId)).toEqual([])
})

it('Remove from my books takes a finished book off Finished from 2026-10-20 on, keeps it finished, and adding it again brings it back', async () => {
  const { FINISHED_REMOVAL_SINCE, removedFromFinished } = await import('./preReader/readingNow')
  const after = FINISHED_REMOVAL_SINCE + 1000
  calls.auth.mockResolvedValue({data:{session:null}})
  calls.localPositions.mockResolvedValue(emptyLabPositionState('device-a', null))
  calls.memory.mockResolvedValue(null)
  calls.readMemory.mockReturnValue({version:1,sessions:{},updatedAt:0})
  // hamlet: removed now, after it was finished. crito: removed before the rule (stays). the-awakening: finished after its removal (stays).
  calls.membership.mockResolvedValue({removed:['hamlet','crito','the-awakening'],tableHidden:[],removedAt:{hamlet:after,crito:150,'the-awakening':after},tableHiddenAt:{}})
  calls.readingList.mockReturnValue({readingNow:[],finished:[{bookId:'hamlet',finishedAt:100},{bookId:'crito',finishedAt:100},{bookId:'the-awakening',finishedAt:after+5}]})
  const books=['crito','hamlet','the-awakening'].map(id=>({id,title:id,author:'Author',defaultEditionKey:'original-en',editions:[{key:'original-en',language:'en',style:'original'}],readingStructure:{chapters:[{number:1,title:'Chapter 1',paragraphCount:40}]}}))
  const api=await import('./libraryTwoReading')
  const table=await api.loadReadingTable({catalogue:Promise.resolve({books})})
  expect(table.finished.map(book=>book.bookId)).toEqual(['crito','the-awakening'])
  // Still finished for the introduction's spoiler rule.
  expect((await api.introductionProgress('hamlet')).completed).toBe(true)
  // Added again (saved): no longer a removal, so Finished shows it.
  calls.membership.mockResolvedValue({removed:['crito','the-awakening'],tableHidden:[],removedAt:{crito:150,'the-awakening':after},tableHiddenAt:{}})
  expect((await api.loadReadingTable({catalogue:Promise.resolve({books})})).finished.map(book=>book.bookId)).toEqual(['hamlet','crito','the-awakening'])
  expect(removedFromFinished({bookId:'x',finishedAt:null},{removed:['x'],tableHidden:[],removedAt:{x:0}})).toBe(false)
  expect(removedFromFinished({bookId:'x',finishedAt:null},{removed:['x'],tableHidden:[],removedAt:{x:after}})).toBe(true)
})

it('paints each book with its stored summary so the desk never shows the position line first', async () => {
  calls.auth.mockResolvedValue({data:{session:null}})
  calls.localPositions.mockResolvedValue(emptyLabPositionState('device-a', null))
  calls.memory.mockResolvedValue(null)
  calls.readMemory.mockReturnValue({version:1,sessions:{},updatedAt:0})
  const target={chapterNumber:4,pageIndex:0,paragraphIndex:3,wordIndex:0,editionKey:'original-en',chapterLabel:'Book 4',paragraphCount:40,at:100}
  calls.readingList.mockReturnValue({readingNow:[{bookId:'confessions',target,finishedChapters:[],progress:'middle',lastActiveAt:100,session:null,recap:null}],finished:[]})
  const { recapCacheKey } = await import('./recapSummary')
  const { storeRecapSummary } = await import('./preReader/recapSummaryClient')
  storeRecapSummary(localStorage, recapCacheKey({bookId:'confessions',editionKey:'original-en',chapterNumber:4,paragraphIndex:3,paragraphCount:40,completed:false,previousChapterNumber:null}), 'Augustine recounts nine wayward years.', Date.now())
  const books=[{id:'confessions',title:'Confessions',author:'Augustine',defaultEditionKey:'original-en',editions:[{key:'original-en',language:'en',style:'original'}],readingStructure:{chapters:[{number:4,title:'Book 4',paragraphCount:40}]}}]
  const {loadReadingTable}=await import('./libraryTwoReading')
  const table=await loadReadingTable({catalogue:Promise.resolve({books})})
  expect(table.reading[0].recap).toBe('Augustine recounts nine wayward years.')
})

it('leads the first paint with the book the reader just left, before the account reads finish', async () => {
 const completed=gate<{data:[];error:null}>();
 calls.auth.mockResolvedValue({data:{session:{user:{id:'viewer-b'},access_token:'token'}}});calls.memory.mockResolvedValue(null);
 calls.localPositions.mockResolvedValue(emptyLabPositionState('device-b','viewer-b'));
 calls.cloudPositions.mockResolvedValue(emptyLabPositionState('cloud','viewer-b'));
 calls.completions.mockReturnValue(completed.promise);calls.readMemory.mockReturnValue({version:1,sessions:{},updatedAt:0});calls.readingList.mockReturnValue({readingNow:[],finished:[]});
 localStorage.setItem('tinct:library-2-table:viewer-b',JSON.stringify({mode:'returning',reading:[{bookId:'bible',title:'The Bible'},{bookId:'to-the-lighthouse',title:'To the Lighthouse'}],finished:[]}));
 localStorage.setItem('tinct:lab-library-boot',JSON.stringify({v:1,at:Date.now(),userId:'viewer-b',readingNow:2,finished:0,row:[],hero:{bookId:'confessions',title:'Confessions',chapterLabel:'Book 3',headline:'You stopped in Book 3',lastReadAt:Date.now(),coverSrc:null,coverSrcSet:null,note:null}}));
 const onCached=vi.fn(),{loadReadingTable}=await import('./libraryTwoReading');
 const result=loadReadingTable({catalogue:Promise.resolve({books:[{id:'confessions',title:'Confessions',author:'Augustine',art:{src:'/covers/confessions.webp'},editions:[]}]}),onCached});
 await vi.waitFor(()=>expect(onCached).toHaveBeenCalled());
 const first=onCached.mock.calls[0][0];
 expect(first.reading.map((book:{bookId:string})=>book.bookId)).toEqual(['confessions','bible','to-the-lighthouse']);
 // Confessions' catalogue art, as every surface draws it (book-cover.js; no painting since 1 Dec 2026).
 expect(first.reading[0]).toMatchObject({title:'Confessions',chapterLabel:'Book 3',cover:'/covers/confessions.webp'});
 expect(calls.readingList).not.toHaveBeenCalled();
 completed.resolve({data:[],error:null});await result;
})

it('an own PDF just read on the desktop leads the first paint, with no catalogue wait', async () => {
 const completed=gate<{data:[];error:null}>(),catalogue=gate<{books:[]}>();
 const own='userbook-'+'a'.repeat(24);
 calls.auth.mockResolvedValue({data:{session:{user:{id:'viewer-b'},access_token:'token'}}});calls.memory.mockResolvedValue(null);
 calls.localPositions.mockResolvedValue(emptyLabPositionState('device-b','viewer-b'));
 calls.cloudPositions.mockResolvedValue(emptyLabPositionState('cloud','viewer-b'));
 calls.completions.mockReturnValue(completed.promise);calls.readMemory.mockReturnValue({version:1,sessions:{},updatedAt:0});calls.readingList.mockReturnValue({readingNow:[],finished:[]});
 // The cached table still leads with the Tinct book read before the PDF.
 localStorage.setItem('tinct:library-2-table:viewer-b',JSON.stringify({mode:'returning',reading:[{bookId:'emma',title:'Emma',chapterLabel:'Chapter 3',lastActiveAt:Date.now()-60_000},{bookId:own,title:'A Paper',own:true,chapterLabel:'p. 2 of 8',lastActiveAt:Date.now()-3_600_000}],finished:[]}));
 localStorage.setItem('tinct:lab-library-boot',JSON.stringify({v:1,at:Date.now(),userId:'viewer-b',readingNow:2,finished:0,row:[],hero:{bookId:own,title:'A Paper',chapterLabel:'p. 5 of 8',headline:'You stopped in p. 5 of 8',lastReadAt:Date.now(),coverSrc:null,coverSrcSet:null,note:null}}));
 const onCached=vi.fn(),{loadReadingTable}=await import('./libraryTwoReading');
 const result=loadReadingTable({catalogue:catalogue.promise,onCached});
 await vi.waitFor(()=>expect(onCached).toHaveBeenCalled());
 const first=onCached.mock.calls[0][0];
 expect(first.reading.map((book:{bookId:string})=>book.bookId)).toEqual([own,'emma']);
 expect(first.reading[0]).toMatchObject({own:true,title:'A Paper',chapterLabel:'p. 5 of 8'});
 catalogue.resolve({books:[]});completed.resolve({data:[],error:null});await result;
})

it('an own book just read and not on this device\'s table yet still leads, without a cached table', async () => {
 const own='userbook-'+'b'.repeat(24);
 const {withJustRead}=await import('./libraryTwoReading');
 const justRead={bookId:own,title:'To the Lighthouse',chapterLabel:'The Window',headline:'You stopped in The Window',lastReadAt:Date.now()};
 const led=withJustRead({mode:'new',reading:[],finished:[]},justRead,null);
 expect(led.mode).toBe('returning');
 expect(led.reading).toEqual([expect.objectContaining({bookId:own,own:true,title:'To the Lighthouse',cover:null,lastActiveAt:justRead.lastReadAt})]);
 // A Tinct book the catalogue does not know is still not invented.
 expect(withJustRead({mode:'new',reading:[],finished:[]},{...justRead,bookId:'unknown-book'},null).reading).toEqual([]);
 // Another own book read later than the snapshot keeps the lead.
 const later={mode:'returning' as const,reading:[{bookId:'userbook-'+'c'.repeat(24),title:'Later',author:'',cover:null,wordCount:null,tone:null,chapterLabel:'',headline:'',percent:null,recap:null,own:true,lastActiveAt:justRead.lastReadAt+1}],finished:[]};
 expect(withJustRead(later,justRead,null)).toBe(later);
})

it('a book read on to another chapter does not keep the cached percent of its old place', async () => {
 const completed=gate<{data:[];error:null}>();
 calls.auth.mockResolvedValue({data:{session:{user:{id:'viewer-b'},access_token:'token'}}});calls.memory.mockResolvedValue(null);
 calls.localPositions.mockResolvedValue(emptyLabPositionState('device-b','viewer-b'));
 calls.cloudPositions.mockResolvedValue(emptyLabPositionState('cloud','viewer-b'));
 calls.completions.mockReturnValue(completed.promise);calls.readMemory.mockReturnValue({version:1,sessions:{},updatedAt:0});calls.readingList.mockReturnValue({readingNow:[],finished:[]});
 localStorage.setItem('tinct:library-2-table:viewer-b',JSON.stringify({mode:'returning',reading:[{bookId:'the-manual',title:'The Manual',chapterLabel:'Section 1',headline:'You\u2019re at the start of Section 1',percent:0,recap:'An old recap'}],finished:[]}));
 localStorage.setItem('tinct:lab-library-boot',JSON.stringify({v:1,at:Date.now(),userId:'viewer-b',readingNow:1,finished:0,row:[],hero:{bookId:'the-manual',title:'The Manual',chapterLabel:'Section 52',headline:'You stopped in Section 52',lastReadAt:Date.now(),coverSrc:null,coverSrcSet:null,note:null}}));
 const onCached=vi.fn(),{loadReadingTable}=await import('./libraryTwoReading');
 const result=loadReadingTable({catalogue:Promise.resolve({books:[]}),onCached});
 await vi.waitFor(()=>expect(onCached).toHaveBeenCalled());
 expect(onCached.mock.calls[0][0].reading[0]).toMatchObject({bookId:'the-manual',chapterLabel:'Section 52',headline:'You stopped in Section 52',percent:null,recap:null});
 completed.resolve({data:[],error:null});await result;
})

it('an edition picked in the introduction wins over the saved one, keeps the place, and carries the compare edition', async () => {
  calls.auth.mockResolvedValue({data:{session:null}})
  calls.memory.mockResolvedValue(null)
  calls.localPositions.mockResolvedValue(emptyLabPositionState('device-a', null))
  calls.readMemory.mockReturnValue({version:1,sessions:{},updatedAt:0})
  const target={chapterNumber:7,pageIndex:4,paragraphIndex:11,wordIndex:23,editionKey:'original-en',chapterLabel:'Chapter 7',at:Date.now()}
  calls.readingList.mockReturnValue({readingNow:[{bookId:'frankenstein',target,finishedChapters:[],progress:'middle',lastActiveAt:Date.now(),session:null}],finished:[]})
  const api=await import('./libraryTwoReading')
  await api.loadReadingTable({catalogue:Promise.resolve({books:[{id:'frankenstein',title:'Frankenstein',author:'Mary Shelley',defaultEditionKey:'modern-en',editions:[{key:'original-en',language:'en',style:'original'},{key:'modern-en',language:'en',style:'modern'}],readingStructure:{chapters:[{number:7,title:'Chapter 7',paragraphCount:40}]}}]})})
  // Not an explicit pick (the default shown): the saved edition still wins.
  await api.readerDestination('frankenstein','modern-en',{compare:null,explicit:false})
  expect(JSON.parse(sessionStorage.getItem('tinct:lab-reader-handoff')!)).toMatchObject({primaryEditionKey:'original-en'})
  expect(JSON.parse(sessionStorage.getItem('tinct:lab-reader-handoff')!).compareEditionKey).toBeUndefined()
  await api.readerDestination('frankenstein','modern-en',{compare:'original-en',explicit:true})
  expect(JSON.parse(sessionStorage.getItem('tinct:lab-reader-handoff')!)).toMatchObject({primaryEditionKey:'modern-en',compareEditionKey:'original-en',savedPlace:{chapterNumber:7,paragraphIndex:11,wordIndex:23}})
  // A compare edition equal to the reading edition is dropped.
  await api.readerDestination('frankenstein','modern-en',{compare:'modern-en',explicit:true})
  expect(JSON.parse(sessionStorage.getItem('tinct:lab-reader-handoff')!).compareEditionKey).toBeUndefined()
  // The introduction's default pair is a default; its own pick (an edition or None) is the reader's choice.
  expect(JSON.parse(sessionStorage.getItem('tinct:lab-reader-handoff')!).compareChosen).toBeUndefined()
  await api.readerDestination('frankenstein','modern-en',{compare:null,explicit:true,compareExplicit:true})
  expect(JSON.parse(sessionStorage.getItem('tinct:lab-reader-handoff')!)).toMatchObject({primaryEditionKey:'modern-en',compareChosen:true})
  expect(JSON.parse(sessionStorage.getItem('tinct:lab-reader-handoff')!).compareEditionKey).toBeUndefined()
})

// Anders, 26 Nov 2026: Danish beside English in Compare, out of the book and back in, was English beside English.
// The library's hand-off named no compare edition, so the reader fell back to the book's default pair and saved that.
describe('Compare keeps its two editions across the library', () => {
  const willows = { id: 'wind-in-the-willows', title: 'The Wind in the Willows', author: 'Kenneth Grahame', defaultEditionKey: 'modern-en', defaultCompareEditionKey: 'original-en',
    editions: [
      { key: 'original-en', language: 'en', style: 'original', aligned: true, availability: { chapterText: true, compare: true } },
      { key: 'modern-en', language: 'en', style: 'modern', aligned: true, availability: { chapterText: true, compare: true } },
      { key: 'modern-da', language: 'da', style: 'modern', aligned: true, availability: { chapterText: true, compare: true } },
      { key: 'verse-en', language: 'en', style: 'verse', aligned: false, availability: { chapterText: true, compare: false } },
    ],
    readingStructure: { chapters: [{ number: 3, title: 'The Wild Wood', paragraphCount: 80 }] } }
  const handoff = () => JSON.parse(sessionStorage.getItem('tinct:lab-reader-handoff')!)
  const withPlace = async (target: Record<string, unknown>) => {
    calls.auth.mockResolvedValue({ data: { session: null } })
    calls.memory.mockResolvedValue(null)
    calls.localPositions.mockResolvedValue(emptyLabPositionState('device-a', null))
    calls.readMemory.mockReturnValue({ version: 1, sessions: {}, updatedAt: 0 })
    calls.readingList.mockReturnValue({ readingNow: [{ bookId: 'wind-in-the-willows', target: { chapterNumber: 3, pageIndex: 2, paragraphIndex: 9, wordIndex: 4, chapterLabel: 'The Wild Wood', at: Date.now(), ...target }, finishedChapters: [], progress: 'middle', lastActiveAt: Date.now(), session: null }], finished: [] })
    const api = await import('./libraryTwoReading')
    await api.loadReadingTable({ catalogue: Promise.resolve({ books: [willows] }) })
    return api
  }
  afterEach(() => { sessionStorage.clear() })

  it('Continue opens the edition the reader left beside it, at the same place', async () => {
    const api = await withPlace({ editionKey: 'original-en', compareEditionKey: 'modern-da' })
    expect(await api.readerDestination('wind-in-the-willows', null)).toBe('/reader')
    expect(handoff()).toMatchObject({ primaryEditionKey: 'original-en', compareEditionKey: 'modern-da', savedPlace: { chapterNumber: 3, paragraphIndex: 9, wordIndex: 4 } })
    // A saved pair is where the reader left off, not a new choice of theirs: a later None in settings still holds.
    expect(handoff().compareChosen).toBeUndefined()
  })

  it('the book page shows that edition beside the saved one, and Begin reading opens it over the page default', async () => {
    const api = await withPlace({ editionKey: 'original-en', compareEditionKey: 'modern-da' })
    expect(await api.initialEdition('wind-in-the-willows')).toBe('original-en')
    expect(await api.initialCompareEdition('wind-in-the-willows')).toBe('modern-da')
    // The page's default pair, sent before it had settled.
    await api.readerDestination('wind-in-the-willows', 'modern-en', { compare: 'modern-en', explicit: false, compareExplicit: false })
    expect(handoff()).toMatchObject({ primaryEditionKey: 'original-en', compareEditionKey: 'modern-da' })
  })

  it('the reader’s own pick on the book page still wins: another edition, or None', async () => {
    const api = await withPlace({ editionKey: 'original-en', compareEditionKey: 'modern-da' })
    await api.readerDestination('wind-in-the-willows', 'original-en', { compare: 'modern-en', explicit: false, compareExplicit: true })
    expect(handoff()).toMatchObject({ primaryEditionKey: 'original-en', compareEditionKey: 'modern-en', compareChosen: true })
    await api.readerDestination('wind-in-the-willows', 'original-en', { compare: null, explicit: false, compareExplicit: true })
    expect(handoff()).toMatchObject({ primaryEditionKey: 'original-en', compareChosen: true })
    expect(handoff().compareEditionKey).toBeUndefined()
  })

  it('the pair belongs to the edition it was saved with: another reading edition gets what the page shows', async () => {
    const api = await withPlace({ editionKey: 'original-en', compareEditionKey: 'modern-da' })
    await api.readerDestination('wind-in-the-willows', 'modern-en', { compare: 'original-en', explicit: true, compareExplicit: false })
    expect(handoff()).toMatchObject({ primaryEditionKey: 'modern-en', compareEditionKey: 'original-en' })
  })

  it('a pair that cannot be compared is never handed over (the reader would refuse the whole hand-off)', async () => {
    for (const target of [
      { editionKey: 'original-en', compareEditionKey: 'verse-en' },    // does not line up
      { editionKey: 'verse-en', compareEditionKey: 'modern-da' },      // nor does the reading edition
      { editionKey: 'original-en', compareEditionKey: 'original-en' }, // the same edition twice
      { editionKey: 'original-en', compareEditionKey: 'gone-en' },     // no longer offered
      { editionKey: null, compareEditionKey: 'modern-da' },            // no edition to belong to
    ]) {
      vi.resetModules()
      const api = await withPlace(target)
      expect(await api.initialCompareEdition('wind-in-the-willows'), JSON.stringify(target)).toBeNull()
      await api.readerDestination('wind-in-the-willows', null)
      expect(handoff().compareEditionKey, JSON.stringify(target)).toBeUndefined()
      expect(handoff().savedPlace, JSON.stringify(target)).toMatchObject({ chapterNumber: 3, paragraphIndex: 9, wordIndex: 4 })
    }
  })

  it('a place saved without a pair opens as before: no compare edition named', async () => {
    const api = await withPlace({ editionKey: 'original-en' })
    expect(await api.initialCompareEdition('wind-in-the-willows')).toBeNull()
    await api.readerDestination('wind-in-the-willows', null)
    expect(handoff().primaryEditionKey).toBe('original-en')
    expect(handoff().compareEditionKey).toBeUndefined()
  })
})

it('keeps the library page signed-in class in step with Supabase and tells the page (Add to Tinct without a reload)', async () => {
  document.documentElement.classList.add('signed-in') // boot.js, from a stale cookie
  await import('./libraryTwoReading')
  expect(calls.onAuth).toHaveBeenCalledTimes(1)
  const onChange = calls.onAuth.mock.calls[0][0] as (event: string, session: unknown) => void
  const events: boolean[] = []
  const listener = (event: Event) => events.push((event as CustomEvent<{ signedIn: boolean }>).detail.signedIn)
  addEventListener('library2:auth', listener)
  try {
    onChange('INITIAL_SESSION', null)
    expect(document.documentElement.classList.contains('signed-in')).toBe(false)
    onChange('SIGNED_OUT', null) // no change, no event
    onChange('SIGNED_IN', { user: { id: 'u1' } })
    expect(document.documentElement.classList.contains('signed-in')).toBe(true)
    onChange('TOKEN_REFRESHED', { user: { id: 'u1' } })
    expect(events).toEqual([false, true])
  } finally {
    removeEventListener('library2:auth', listener)
    document.documentElement.classList.remove('signed-in')
  }
})

it('Remove from shelf and Read later hold against a place stamped ahead of this device’s clock, until the book is read again (4 Nov 2026)', async () => {
  calls.auth.mockResolvedValue({ data: { session: null } })
  calls.memory.mockResolvedValue(null)
  calls.readMemory.mockReturnValue({ version: 1, sessions: {}, updatedAt: 0 })
  // The shelf store as libraryTwoSaved keeps it: each change at its action time.
  const removedAt: Record<string, number> = {}, tableHiddenAt: Record<string, number> = {}
  calls.saved.mockImplementation(async (id: string, saved: boolean, options: { tableHidden?: boolean; at?: number } = {}) => {
    const at = options.at ?? Date.now()
    if (!saved) { removedAt[id] = at; delete tableHiddenAt[id] } else if (options.tableHidden) tableHiddenAt[id] = at
    return { ids: [], synced: true }
  })
  calls.membership.mockImplementation(async () => ({ removed: Object.keys(removedAt), tableHidden: Object.keys(tableHiddenAt), removedAt: { ...removedAt }, tableHiddenAt: { ...tableHiddenAt } }))
  let hidden: Record<string, number> = {}
  calls.localPositions.mockImplementation(async () => ({ ...emptyLabPositionState('device-a', null), hidden: { ...hidden } }))
  calls.readPosition.mockImplementation(() => ({ ...emptyLabPositionState('device-a', null), hidden: { ...hidden } }))
  calls.writePosition.mockImplementation(next => { hidden = { ...next.hidden }; return next })
  // Both read last on a device whose clock runs a minute ahead of this one.
  const ahead = Date.now() + 60000
  const row = (bookId: string, lastActiveAt: number) => ({ bookId, target: { chapterNumber: 1, pageIndex: 0, paragraphIndex: 0, wordIndex: 0, editionKey: 'original-en', chapterLabel: 'Chapter 1', at: lastActiveAt }, finishedChapters: [], progress: 'middle', lastActiveAt, session: null })
  let rows = [row('the-prince', ahead), row('hamlet', ahead)]
  calls.readingList.mockImplementation(() => ({ readingNow: rows, finished: [] }))
  const books = ['the-prince', 'hamlet'].map(id => ({ id, title: id, author: 'Author', defaultEditionKey: 'original-en', editions: [{ key: 'original-en', language: 'en', style: 'original' }], readingStructure: { chapters: [{ number: 1, title: 'Chapter 1', paragraphCount: 40 }] } }))
  const { loadReadingTable, removeFromShelf, hideFromReadingNow } = await import('./libraryTwoReading')
  const load = async () => (await loadReadingTable({ catalogue: Promise.resolve({ books }) })).reading.map(book => book.bookId)
  expect(await load()).toEqual(['the-prince', 'hamlet'])
  await removeFromShelf('the-prince')
  await hideFromReadingNow('hamlet', { saved: true })
  // The reload that follows (and every later one) keeps both off.
  expect(await load()).toEqual([])
  expect(await load()).toEqual([])
  // Reading them again (a newer place) brings them back.
  rows = [row('the-prince', ahead + 1000), row('hamlet', ahead + 2000)]
  expect(await load()).toEqual(['the-prince', 'hamlet'])
})

// "Your edition" on the book page (user test, 12 Nov 2026): the picker showed Modern English for a reader who
// chose Original under "New books open in", then Begin reading opened the original. It now asks initialEdition,
// the rule readerDestination follows, so what it shows is what opens.
describe('the introduction picker shows the edition Begin reading opens', () => {
  const books = [
    { id: 'the-prince', title: 'The Prince', author: 'Niccolò Machiavelli', defaultEditionKey: 'modern-en', editions: [{ key: 'modern-en', language: 'en', style: 'modern' }, { key: 'original-en', language: 'en', style: 'original' }], readingStructure: { chapters: [{ number: 1, title: 'Chapter 1', paragraphCount: 10 }] } },
    { id: 'frankenstein', title: 'Frankenstein', author: 'Mary Shelley', defaultEditionKey: 'modern-en', editions: [{ key: 'original-en', language: 'en', style: 'original' }, { key: 'modern-en', language: 'en', style: 'modern' }], readingStructure: { chapters: [{ number: 1, title: 'Letter 1', paragraphCount: 10 }] } },
    { id: 'jungle-book', title: 'The Jungle Book', author: 'Rudyard Kipling', defaultEditionKey: 'modern-en', editions: [{ key: 'original-en', language: 'en', style: 'original' }, { key: 'modern-en', language: 'en', style: 'modern' }, { key: 'modern-da', language: 'da', style: 'modern' }], readingStructure: { chapters: [{ number: 1, title: 'Chapter 1', paragraphCount: 10 }] } },
  ]
  let meta: HTMLMetaElement
  beforeEach(() => {
    calls.auth.mockResolvedValue({ data: { session: null } })
    calls.localPositions.mockResolvedValue(emptyLabPositionState('device-a', null))
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ books }))))
    meta = Object.assign(document.createElement('meta'), { name: 'tinct-social', content: '1' })
    document.head.append(meta)
  })
  afterEach(() => { meta.remove(); sessionStorage.clear() })
  const opened = async (api: typeof import('./libraryTwoReading'), bookId: string, main: string | null) => {
    expect(await api.readerDestination(bookId, main, { compare: null, explicit: false })).toBe('/reader')
    return JSON.parse(sessionStorage.getItem('tinct:lab-reader-handoff')!).primaryEditionKey
  }

  it('Original: a never-opened book shows and opens its original (the author’s words or a human translation)', async () => {
    localStorage.setItem('tinct:new-books-open-in', 'human')
    const api = await import('./libraryTwoReading')
    for (const id of ['the-prince', 'frankenstein']) {
      const shown = await api.initialEdition(id)
      expect(shown, id).toBe('original-en')
      expect(await opened(api, id, shown)).toBe(shown)
    }
  })

  it('Modern translation (or no choice): a never-opened book shows and opens Modern English', async () => {
    for (const choice of ['modern', null]) {
      if (choice) localStorage.setItem('tinct:new-books-open-in', choice); else localStorage.removeItem('tinct:new-books-open-in')
      const api = await import('./libraryTwoReading')
      for (const id of ['the-prince', 'frankenstein']) {
        const shown = await api.initialEdition(id)
        expect(shown, `${id} ${choice}`).toBe('modern-en')
        expect(await opened(api, id, shown)).toBe(shown)
      }
    }
  })

  // The profile column defaults to 'modern', so a stored 'modern' only counts once the reader picked it in
  // Settings on this device (tinct:new-books-open-in-chosen); otherwise the catalogue default, Original, opens.
  it('a stored Modern opens Modern only when the reader chose it on this device', async () => {
    const originalFirst = books.map(book => ({ ...book, defaultEditionKey: 'original-en' }))
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ books: originalFirst }))))
    localStorage.setItem('tinct:new-books-open-in', 'modern')
    let api = await import('./libraryTwoReading')
    expect(await api.initialEdition('frankenstein')).toBe('original-en')
    expect(await opened(api, 'frankenstein', 'original-en')).toBe('original-en')
    vi.resetModules()
    const social = await import('./social/socialClient')
    social.rememberNewBooksOpenInChosen(true)
    expect(localStorage.getItem('tinct:new-books-open-in-chosen')).toBe('1')
    api = await import('./libraryTwoReading')
    expect(await api.initialEdition('frankenstein')).toBe('modern-en')
    expect(await opened(api, 'frankenstein', 'modern-en')).toBe('modern-en')
    // Sign-out wipes the choice with the value it qualifies: the next account starts from the default.
    const { clearLocalUserData } = await import('./services/storage')
    clearLocalUserData()
    expect(localStorage.getItem('tinct:new-books-open-in-chosen')).toBeNull()
  })

  // Anders, 16 Dec 2026: "if we have existing users on modern english as their default keep that as their default".
  it('a reader from before Original became the default keeps Modern English for new books; a new reader gets Original', async () => {
    const originalFirst = books.map(book => ({ ...book, defaultEditionKey: 'original-en' }))
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ books: originalFirst }))))
    const { ORIGINAL_DEFAULT_SINCE } = await import('./social/socialClient')
    const placeAt = (updatedAt: number) => JSON.stringify({ books: { hamlet: { bookId: 'hamlet', chapterNumber: 1, sequentialChapter: 1, paragraphIndex: 0, wordIndex: 0, primaryEditionKey: 'modern-en', updatedAt, deviceId: 'd', rev: 1 } } })
    // Started after the change (anonymous, a place from today on): the catalogue default.
    localStorage.setItem('tinct-lab-position', placeAt(ORIGINAL_DEFAULT_SINCE + 1000))
    let api = await import('./libraryTwoReading')
    expect(await api.initialEdition('frankenstein')).toBe('original-en')
    expect(localStorage.getItem('tinct:read-before-original-default')).toBeNull()
    // Read here before it: Modern English, remembered even after reading on bumps the place's time.
    vi.resetModules()
    localStorage.setItem('tinct-lab-position', placeAt(ORIGINAL_DEFAULT_SINCE - 86_400_000))
    api = await import('./libraryTwoReading')
    expect(await api.initialEdition('frankenstein')).toBe('modern-en')
    expect(await opened(api, 'frankenstein', 'modern-en')).toBe('modern-en')
    localStorage.setItem('tinct-lab-position', placeAt(ORIGINAL_DEFAULT_SINCE + 1000))
    expect(await api.initialEdition('the-prince')).toBe('modern-en')
    // An explicit Original still wins for such a reader.
    localStorage.setItem('tinct:new-books-open-in', 'human')
    expect(await api.initialEdition('the-prince')).toBe('original-en')
  })

  it('an account created before the change keeps its stored Modern English as a real choice', async () => {
    const social = await import('./social/socialClient')
    const profile = (accountCreatedAt: string) => async () => new Response(JSON.stringify({ profile: { handle: 'reader', newBooksOpenIn: 'modern', readingLanguages: ['en'], accountCreatedAt } }))
    await social.fetchOwnProfile('t', null, profile(new Date(social.ORIGINAL_DEFAULT_SINCE + 1000).toISOString()) as never)
    expect(social.newBooksOpenInChosen()).toBe(false)
    expect(social.effectiveNewBooksOpenIn()).toBeNull()
    await social.fetchOwnProfile('t', null, profile('2026-03-01T10:00:00Z') as never)
    expect(social.newBooksOpenInChosen()).toBe(true)
    expect(social.effectiveNewBooksOpenIn()).toBe('modern')
  })

  it('a Danish reading language shows and opens the offered Danish edition', async () => {
    localStorage.setItem('tinct:reading-languages', JSON.stringify(['en', 'da']))
    const api = await import('./libraryTwoReading')
    expect(await api.initialEdition('jungle-book')).toBe('modern-da')
    expect(await opened(api, 'jungle-book', 'modern-da')).toBe('modern-da')
  })

  it('without the profiles marker the preference is inert, as in readerDestination', async () => {
    meta.remove()
    localStorage.setItem('tinct:new-books-open-in', 'human')
    const api = await import('./libraryTwoReading')
    expect(await api.initialEdition('frankenstein')).toBe('modern-en')
  })

  it('a saved place keeps its edition and an explicit pick still wins over the preference', async () => {
    localStorage.setItem('tinct:new-books-open-in', 'human')
    calls.memory.mockResolvedValue(null)
    calls.readMemory.mockReturnValue({ version: 1, sessions: {}, updatedAt: 0 })
    const target = { chapterNumber: 1, pageIndex: 2, paragraphIndex: 3, wordIndex: 4, editionKey: 'modern-en', chapterLabel: 'Letter 1', at: Date.now() }
    calls.readingList.mockReturnValue({ readingNow: [{ bookId: 'frankenstein', target, finishedChapters: [], progress: 'middle', lastActiveAt: Date.now(), session: null }], finished: [] })
    const api = await import('./libraryTwoReading')
    await api.loadReadingTable({ catalogue: Promise.resolve({ books }) })
    // Read before in Modern English: it shows and reopens Modern English, not the preference.
    expect(await api.initialEdition('frankenstein')).toBe('modern-en')
    expect(await opened(api, 'frankenstein', 'modern-en')).toBe('modern-en')
    // A never-opened book with an explicit Modern pick opens Modern despite "Original".
    expect(await api.readerDestination('the-prince', 'modern-en', { compare: null, explicit: true })).toBe('/reader')
    expect(JSON.parse(sessionStorage.getItem('tinct:lab-reader-handoff')!).primaryEditionKey).toBe('modern-en')
    expect(await api.initialEdition('the-prince')).toBe('original-en')
  })

  it('a reader’s own book has no catalogue edition to show', async () => {
    const api = await import('./libraryTwoReading')
    expect(await api.initialEdition('userbook-' + 'c'.repeat(24))).toBeNull()
  })
})
