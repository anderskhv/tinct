// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { clearLocalUserData } from './storage'

// docs/design/reader-redesign/build/FLAG.md § 3 and § 8: the new reader's switch is a property of the
// device, so signing out (clearLocalUserData) keeps it while reading data goes.
describe('sign-out and the new reader switch', () => {
  beforeEach(() => localStorage.clear())

  it('keeps tinct:new-reader and removes reading data', () => {
    localStorage.setItem('tinct:new-reader', '1')
    localStorage.setItem('tinct-lab-highlights', '[{"id":"h1"}]')
    localStorage.setItem('tinct:lab-position:moby-dick', '{"chapterNumber":1}')
    clearLocalUserData()
    expect(localStorage.getItem('tinct:new-reader')).toBe('1')
    expect(localStorage.getItem('tinct-lab-highlights')).toBeNull()
    expect(localStorage.getItem('tinct:lab-position:moby-dick')).toBeNull()
  })

  it('drops the tab’s pending library search on sign-out without clearing unrelated session data', () => {
    sessionStorage.setItem('tinct:library-search-return', JSON.stringify({ query: 'Moby' }))
    sessionStorage.setItem('unrelated', 'keep')
    clearLocalUserData()
    expect(sessionStorage.getItem('tinct:library-search-return')).toBeNull()
    expect(sessionStorage.getItem('unrelated')).toBe('keep')
    sessionStorage.removeItem('unrelated')
  })

  it('keeps an off switch too', () => {
    localStorage.setItem('tinct:new-reader', '0')
    clearLocalUserData()
    expect(localStorage.getItem('tinct:new-reader')).toBe('0')
  })

  it('keeps the 3D book’s switch and its table, light and tilt', () => {
    localStorage.setItem('tinct:book3d-on', '1')
    localStorage.setItem('tinct:book3d', '{"table":"oak"}')
    localStorage.setItem('tinct:book3d-remote-off', '1')
    clearLocalUserData()
    expect(localStorage.getItem('tinct:book3d-on')).toBe('1')
    expect(localStorage.getItem('tinct:book3d')).toBe('{"table":"oak"}')
    expect(localStorage.getItem('tinct:book3d-remote-off')).toBe('1')
  })
})
