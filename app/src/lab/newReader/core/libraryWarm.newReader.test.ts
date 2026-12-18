import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { libraryRoomAsset, libraryWarmPictures, pageModules } from './libraryWarm'

const pub = (url: string) => join(process.cwd(), 'public', url.split('?')[0])

describe('the library\'s first frame, fetched from the idle reader (owner feedback 18 Dec 2026)', () => {
  it('names the room the library\'s boot picks for the hour, and every such picture exists', () => {
    expect(libraryRoomAsset(7, true)).toBe('/lab/library_2/assets/table-morning-wide.jpg')
    expect(libraryRoomAsset(23, false)).toBe('/lab/library_2/assets/table-night-phone.jpg')
    for (const hour of [3, 8, 13, 18, 22]) for (const wide of [true, false]) expect(existsSync(pub(libraryRoomAsset(hour, wide))), libraryRoomAsset(hour, wide)).toBe(true)
    // The same rule as the library's boot: its source carries the hours and the address.
    const boot = readFileSync(join(process.cwd(), 'public/lab/library_2/boot.js'), 'utf8')
    expect(boot).toContain("hour>=6&&hour<12?'morning':hour>=12&&hour<17?'afternoon':hour>=17&&hour<21?'evening':'night'")
    expect(boot).toContain("`assets/${scene}-${wide?'wide':'phone'}.jpg`")
    expect(boot).toContain("localStorage.getItem('tinct:library-2-first-paint')")
  })
  it('adds the desk\'s first book as the last visit left it and the book being read; nothing unsafe', () => {
    const urls = libraryWarmPictures('bible', 9, true, { v: 2, current: 1, books: [{ cover: '/covers/v2/odyssey.webp' }, { cover: '/covers/v2/bible@2x.webp?v=20261201', spine: 'oxblood' }] })
    expect(urls).toEqual(['/lab/library_2/assets/table-morning-wide.jpg', '/covers/v2/bible@2x.webp?v=20261201', '/lab/library_2/assets/spines/spine-oxblood.jpg', '/covers/v2/bible.webp', '/covers/v2/bible@2x.webp'])
    expect(existsSync(pub(urls[2]))).toBe(true)
    expect(existsSync(pub(urls[3]))).toBe(true)
    expect(libraryWarmPictures('../x', 9, true, { v: 1, cover: 'https://elsewhere.example/a.png', spine: '../../etc' })).toEqual(['/lab/library_2/assets/table-morning-wide.jpg'])
    expect(libraryWarmPictures(null, 9, true, null)).toHaveLength(1)
  })
  it('reads the modules and style sheets the library\'s page names, same origin only', () => {
    const html = readFileSync(join(process.cwd(), 'public/lab/library_2/index.html'), 'utf8')
    const found = pageModules(html, 'https://tinct.app/lab/library_2/')
    expect(found.some(url => url.startsWith('/lab/library_2/app.js'))).toBe(true)
    expect(found.every(url => url.startsWith('/'))).toBe(true)
    expect(pageModules('<script src="https://other.example/x.js"></script>', 'https://tinct.app/lab/library_2/')).toEqual([])
  })
})
