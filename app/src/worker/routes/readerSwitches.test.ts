import { expect, it, vi } from 'vitest'
import { BOOK3D_SWITCH_KEY, handleReaderSwitches, readBook3dSwitch } from './readerSwitches'

const kv = (value: string | null | Error) => ({ get: vi.fn(async () => { if (value instanceof Error) throw value; return value }) })
const memoryCache = () => {
  const kept = new Map<string, Response>()
  return { kept, match: vi.fn(async (key: Request) => kept.get(key.url)?.clone()), put: vi.fn(async (key: Request, response: Response) => { kept.set(key.url, response) }) }
}
const get = (path = '/api/reader-switches') => new Request(`https://tinct.app${path}`)

it('is off only while the key holds "off"; anything else, no key, no namespace or a failed read is on', async () => {
  expect(await readBook3dSwitch({ RATE_LIMIT: kv('off') as never })).toBe('off')
  expect(await readBook3dSwitch({ RATE_LIMIT: kv(' OFF\n') as never })).toBe('off')
  for (const value of [null, 'on', '0', 'false', '']) expect(await readBook3dSwitch({ RATE_LIMIT: kv(value) as never })).toBe('on')
  expect(await readBook3dSwitch({})).toBe('on')
  expect(await readBook3dSwitch({ RATE_LIMIT: kv(new Error('KV down')) as never })).toBe('on')
})

it('reads the key with KV\'s 60 s edge cache, and answers JSON the browser keeps 60 s', async () => {
  const store = kv('off')
  const response = await handleReaderSwitches(get(), { RATE_LIMIT: store as never }, undefined, null)
  expect(store.get).toHaveBeenCalledWith(BOOK3D_SWITCH_KEY, { cacheTtl: 60 })
  expect(await response.json()).toEqual({ book3d: 'off' })
  expect(response.headers.get('Cache-Control')).toBe('public, max-age=60')
})

it('keeps one answer per data centre for every visitor: KV is read once, whatever the query', async () => {
  const store = kv(null), cache = memoryCache()
  expect(await (await handleReaderSwitches(get(), { RATE_LIMIT: store as never }, undefined, cache)).json()).toEqual({ book3d: 'on' })
  expect(await (await handleReaderSwitches(get('/api/reader-switches?x=1'), { RATE_LIMIT: store as never }, undefined, cache)).json()).toEqual({ book3d: 'on' })
  expect(store.get).toHaveBeenCalledTimes(1)
})

it('answers only GET', async () => {
  const response = await handleReaderSwitches(new Request('https://tinct.app/api/reader-switches', { method: 'POST' }), {}, undefined, null)
  expect(response.status).toBe(405)
})

it('is served by the Worker at /api/reader-switches', async () => {
  const { default: worker } = await import('../../worker')
  const ctx = { waitUntil: () => {}, passThroughOnException: () => {} }
  const response = await worker.fetch(new Request('https://tinct.app/api/reader-switches'), { RATE_LIMIT: kv('off') } as never, ctx as never)
  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({ book3d: 'off' })
})
