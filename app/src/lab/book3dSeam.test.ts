// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Each call is a new page load at that address: the switch is read once per page.
const load = async (search = '') => {
  vi.resetModules()
  window.history.replaceState(null, '', `/reader${search}`)
  return (await import('./book3dSeam')).book3dOn()
}
let reduced = false
const supported = () => {
  vi.stubGlobal('WebGL2RenderingContext', function WebGL2RenderingContext() {})
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduced-motion') && reduced }))
}

describe('the 3D book\'s switch: on by default where supported, ?book3d=0 / ?book3d=1 per device', () => {
  beforeEach(() => { localStorage.clear(); reduced = false; supported() })
  afterEach(() => vi.unstubAllGlobals())

  it('is on by default where WebGL 2 is there, and reading it stores nothing', async () => {
    expect(await load()).toBe(true)
    expect(localStorage.length).toBe(0)
  })

  it('is off by default without WebGL 2, and with reduced motion', async () => {
    vi.unstubAllGlobals()
    expect(await load()).toBe(false)
    supported(); reduced = true
    expect(await load()).toBe(false)
    expect(await load('?book3d=1')).toBe(true) // asked for, it is shown (calmed)
  })

  it('is off by default in a browser driven by automation (Tinct\'s checks draw in software), on when asked for', async () => {
    Object.defineProperty(navigator, 'webdriver', { value: true, configurable: true })
    try {
      expect(await load()).toBe(false)
      expect(await load('?book3d=1')).toBe(true)
    } finally { Object.defineProperty(navigator, 'webdriver', { value: false, configurable: true }) }
  })

  it('is turned off by the address and stays off without it', async () => {
    expect(await load('?book3d=0')).toBe(false)
    expect(await load()).toBe(false)
  })

  it('is turned on again by the address and stays on without it', async () => {
    await load('?book3d=0')
    expect(await load('?book3d=1')).toBe(true)
    expect(await load()).toBe(true)
  })

  it('follows what the device stored, and no other word in the address changes it', async () => {
    localStorage.setItem('tinct:book3d-on', '0')
    expect(await load('?book3d=yes')).toBe(false)
    expect(localStorage.getItem('tinct:book3d-on')).toBe('0')
    localStorage.setItem('tinct:book3d-on', '1')
    reduced = true
    expect(await load()).toBe(true) // chosen on this device before
  })

  it('is never on for a phone, whatever was asked', async () => {
    vi.stubGlobal('screen', { width: 390, height: 844 })
    Object.defineProperty(navigator, 'maxTouchPoints', { value: 5, configurable: true })
    try {
      expect(await load()).toBe(false)
      expect(await load('?book3d=1')).toBe(false)
    } finally { Object.defineProperty(navigator, 'maxTouchPoints', { value: 0, configurable: true }) }
  })

  it('the remote switch, kept off, beats the default and the device\'s own choice; only ?book3d=1 in the address beats it', async () => {
    localStorage.setItem('tinct:book3d-remote-off', '1')
    expect(await load()).toBe(false)
    localStorage.setItem('tinct:book3d-on', '1')
    expect(await load()).toBe(false)
    expect(await load('?book3d=1')).toBe(true)
  })
})
