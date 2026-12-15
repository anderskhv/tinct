import { JSDOM } from 'jsdom'
import { beforeAll, describe, expect, it } from 'vitest'
import { buildReaderBootScript } from '../../../scripts/readerBootScript'

// docs/design/reader-redesign/build/FLAG.md § 3: the reader's head script marks <html> with data-new-reader="1"
// before the first paint when the switch is on and the shared reader is on. It reads the address and the stored
// value with newReaderFlag.ts's rules and writes nothing. The shipped script is tested, as readerBootEntry.test.ts does.

let offByDefault = ''
let onByDefault = ''
beforeAll(() => {
  offByDefault = buildReaderBootScript('v-test').source
  onByDefault = buildReaderBootScript('v-test', process.cwd(), { sharedReader: true, newReader: true }).source
})

function boot(script: string, path: string, stored?: string) {
  const dom = new JSDOM('<!doctype html><html lang="en" data-theme="light"><head></head><body></body></html>', { url: `https://tinct.test${path}`, runScripts: 'outside-only' })
  if (stored !== undefined) dom.window.localStorage.setItem('tinct:new-reader', stored)
  dom.window.eval(script)
  return {
    mark: dom.window.document.documentElement.getAttribute('data-new-reader'),
    stored: dom.window.localStorage.getItem('tinct:new-reader'),
    search: dom.window.location.search,
  }
}

describe('the head script and the new reader switch', () => {
  it('leaves <html> unmarked with the switch off (production: both defaults off)', () => {
    expect(boot(offByDefault, '/reader').mark).toBeNull()
    expect(boot(offByDefault, '/reader?sharedReader=1').mark).toBeNull()
    expect(boot(offByDefault, '/reader?sharedReader=1', '0').mark).toBeNull()
  })

  it('marks <html> when the address or the stored value turns it on and the shared reader is on', () => {
    expect(boot(offByDefault, '/reader?sharedReader=1&newReader=1').mark).toBe('1')
    expect(boot(offByDefault, '/reader?sharedReader=1', '1').mark).toBe('1')
  })

  it('needs the shared reader', () => {
    expect(boot(offByDefault, '/reader?newReader=1').mark).toBeNull()
    expect(boot(offByDefault, '/reader', '1').mark).toBeNull()
    expect(boot(offByDefault, '/reader?sharedReader=0&newReader=1').mark).toBeNull()
  })

  it('lets the address win over the stored value, and never writes or strips anything', () => {
    const off = boot(offByDefault, '/reader?sharedReader=1&newReader=0', '1')
    expect(off.mark).toBeNull()
    expect(off.stored).toBe('1')
    expect(off.search).toBe('?sharedReader=1&newReader=0')
    const on = boot(offByDefault, '/reader?sharedReader=1&newReader=1')
    expect(on.stored).toBeNull()
  })

  it('follows the build defaults baked in (the Android review build has both on)', () => {
    expect(boot(onByDefault, '/reader').mark).toBe('1')
    expect(boot(onByDefault, '/reader', '0').mark).toBeNull()
  })

  it('marks only the reader page', () => {
    expect(boot(offByDefault, '/library?sharedReader=1&newReader=1').mark).toBeNull()
  })
})
