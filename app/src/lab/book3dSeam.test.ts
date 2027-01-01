// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'

// Each call is a new page load at that address: the switch is read once per page.
const load = async (search = '') => {
  vi.resetModules()
  window.history.replaceState(null, '', `/reader${search}`)
  return (await import('./book3dSeam')).book3dOn()
}

describe('the 3D book\'s switch (?book3d=1)', () => {
  beforeEach(() => localStorage.clear())

  it('is off by default, and reading it stores nothing', async () => {
    expect(await load()).toBe(false)
    expect(localStorage.length).toBe(0)
  })

  it('is turned on by the address and stays on without it', async () => {
    expect(await load('?book3d=1')).toBe(true)
    expect(await load()).toBe(true)
  })

  it('is turned off by the address and stays off without it', async () => {
    await load('?book3d=1')
    expect(await load('?book3d=0')).toBe(false)
    expect(await load()).toBe(false)
  })

  it('follows what the device stored, and no other word in the address changes it', async () => {
    expect(await load('?book3d=yes')).toBe(false)
    expect(localStorage.length).toBe(0)
    localStorage.setItem('tinct:book3d-on', '1')
    expect(await load()).toBe(true)
  })
})
