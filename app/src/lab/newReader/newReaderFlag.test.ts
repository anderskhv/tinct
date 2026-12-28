import { readFileSync, readdirSync } from 'node:fs'
import { afterEach, describe, expect, it } from 'vitest'
import {
  NEW_READER_DEFAULT, newReaderCarried,
  NEW_READER_KEY,
  applyNewReaderFromUrl,
  newReaderEnabled,
  newReaderOnFor,
  resetNewReaderPageValue,
} from './newReaderFlag'

// docs/design/reader-redesign/build/FLAG.md § 3 and § 8.

class MemoryStorage {
  values = new Map<string, string>()
  getItem(key: string) { return this.values.has(key) ? this.values.get(key)! : null }
  setItem(key: string, value: string) { this.values.set(key, String(value)) }
  removeItem(key: string) { this.values.delete(key) }
}

function fakeWindow(href: string, storage: MemoryStorage | 'throws') {
  const calls: Array<{ url: string; state: unknown }> = []
  let current = new URL(href)
  const win = {
    get location() { return { href: current.href, pathname: current.pathname, search: current.search, hash: current.hash } },
    get localStorage(): Storage {
      if (storage === 'throws') throw new DOMException('blocked', 'SecurityError')
      return storage as unknown as Storage
    },
    history: {
      state: { kept: true },
      replaceState(state: unknown, _title: string, url: string) {
        calls.push({ url, state })
        current = new URL(url, current.origin)
      },
      pushState() { throw new Error('never a new history entry') },
    },
  }
  return { win: win as unknown as Window, calls, address: () => current.pathname + current.search + current.hash }
}

afterEach(() => resetNewReaderPageValue())

describe('the new reader switch', () => {
  it('is on by default, for every reader (rollout step R1, FLAG.md § 9)', () => {
    expect(NEW_READER_DEFAULT).toBe(true)
    expect(newReaderEnabled(new MemoryStorage())).toBe(true)
    expect(newReaderEnabled(null)).toBe(true)
  })

  it('newReader=1 stores "1" and strips only that parameter, keeping the rest and the hash', () => {
    const storage = new MemoryStorage()
    const page = fakeWindow('https://tinct.app/reader?book=moby-dick&newReader=1&layout=phone#scene=explain', storage)
    applyNewReaderFromUrl(page.win)
    expect(storage.getItem(NEW_READER_KEY)).toBe('1')
    expect(page.address()).toBe('/reader?book=moby-dick&layout=phone#scene=explain')
    expect(page.calls).toHaveLength(1)
    expect(page.calls[0].state).toEqual({ kept: true })
    expect(newReaderEnabled(storage)).toBe(true)
  })

  it('newReader=0 stores "0"', () => {
    const storage = new MemoryStorage()
    storage.setItem(NEW_READER_KEY, '1')
    const page = fakeWindow('https://tinct.app/reader?newReader=0', storage)
    applyNewReaderFromUrl(page.win)
    expect(storage.getItem(NEW_READER_KEY)).toBe('0')
    expect(page.address()).toBe('/reader')
    expect(newReaderEnabled(storage, true)).toBe(false)
  })

  it('any other value stores nothing and is stripped', () => {
    const storage = new MemoryStorage()
    const page = fakeWindow('https://tinct.app/reader?newReader=2&book=bible', storage)
    applyNewReaderFromUrl(page.win)
    expect(storage.values.size).toBe(0)
    expect(page.address()).toBe('/reader?book=bible')
    expect(newReaderEnabled(storage, false)).toBe(false)
  })

  it('an address without the parameter is left alone', () => {
    const storage = new MemoryStorage()
    const page = fakeWindow('https://tinct.app/reader?book=bible', storage)
    applyNewReaderFromUrl(page.win)
    expect(page.calls).toHaveLength(0)
    expect(storage.values.size).toBe(0)
  })

  it('a stored "1" wins over default off, and a stored "0" over default on', () => {
    const on = new MemoryStorage()
    on.setItem(NEW_READER_KEY, '1')
    expect(newReaderEnabled(on, false)).toBe(true)
    const off = new MemoryStorage()
    off.setItem(NEW_READER_KEY, '0')
    expect(newReaderEnabled(off, true)).toBe(false)
    expect(newReaderEnabled(new MemoryStorage(), true)).toBe(true)
  })

  it('with throwing storage, newReader=1 still applies to this page load', () => {
    const page = fakeWindow('https://tinct.app/reader?newReader=1', 'throws')
    expect(() => applyNewReaderFromUrl(page.win)).not.toThrow()
    expect(page.address()).toBe('/reader')
    const throwing = { getItem: () => { throw new DOMException('blocked', 'SecurityError') } }
    expect(() => newReaderEnabled(throwing)).not.toThrow()
    expect(newReaderEnabled(throwing)).toBe(true)
    expect(newReaderEnabled(null)).toBe(true)
  })

  it('the head script decides the same from the address and the stored value', () => {
    expect(newReaderOnFor(null, null, false)).toBe(false)
    expect(newReaderOnFor('1', null, false)).toBe(true)
    expect(newReaderOnFor('0', '1', true)).toBe(false)
    expect(newReaderOnFor('2', '1', false)).toBe(true)
    expect(newReaderOnFor(null, '0', true)).toBe(false)
    expect(newReaderOnFor(null, null, true)).toBe(true)
  })

  it('a link carries the switch only when the build leaves the reader off, so a rollback reaches every reader', () => {
    expect(newReaderCarried(true)).toBe('')
    expect(newReaderCarried(true, false)).toBe('&newReader=1')
    expect(newReaderCarried(false, false)).toBe('')
  })

  it('no page writes the switch into a link of its own', () => {
    const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter(file => /\.tsx?$/.test(file) && !/\.test\./.test(file)).map(file => 'src/' + file)
      .concat(readdirSync('public/lab/library_2').filter(file => file.endsWith('.js')).map(file => 'public/lab/library_2/' + file))
    const writes = files.flatMap(file => readFileSync(file, 'utf8').split('\n').filter(line => !/^\s*(\*|\/\/|\/\*)/.test(line)
      && /[?&]newReader=1|\.set\('newReader', ?'1'\)/.test(line) && !line.includes('newReaderCarried')).map(line => file + ': ' + line.trim().slice(0, 120)))
    expect(writes).toEqual([])
  })
})
