// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { afterLabPaint } from './labChrome'

// A hand-driven frame clock: `frame()` runs the callbacks queued for the next frame, then lets microtasks settle.
let queued: FrameRequestCallback[] = []
const frame = async () => {
  const now = queued
  queued = []
  for (const callback of now) callback(0)
  for (let i = 0; i < 5; i++) await Promise.resolve()
}

function stubFonts(ready: Promise<unknown>) {
  let reads = 0
  Object.defineProperty(document, 'fonts', { configurable: true, get: () => ({ get ready() { reads += 1; return ready } }) })
  return () => reads
}

describe('afterLabPaint', () => {
  beforeEach(() => {
    queued = []
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { queued.push(callback); return queued.length })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    delete (document as { fonts?: unknown }).fonts
  })

  it('does not read document.fonts.ready (a forced layout) in the caller\'s task', async () => {
    const reads = stubFonts(Promise.resolve())
    afterLabPaint(() => {})
    for (let i = 0; i < 5; i++) await Promise.resolve()
    expect(reads()).toBe(0)
    await frame()
    expect(reads()).toBe(1)
  })

  it('fonts already loaded: runs in the second frame, as before', async () => {
    stubFonts(Promise.resolve())
    const run = vi.fn()
    afterLabPaint(run)
    await frame()
    expect(run).not.toHaveBeenCalled()
    await frame()
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('fonts still loading: runs two frames after they arrive, never before', async () => {
    let arrive = () => {}
    stubFonts(new Promise<void>(resolve => { arrive = resolve }))
    const run = vi.fn()
    afterLabPaint(run)
    await frame()
    await frame()
    await frame()
    expect(run).not.toHaveBeenCalled()
    arrive()
    for (let i = 0; i < 5; i++) await Promise.resolve()
    await frame()
    expect(run).not.toHaveBeenCalled()
    await frame()
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('a cancelled wait never runs', async () => {
    stubFonts(Promise.resolve())
    const run = vi.fn()
    const cancel = afterLabPaint(run)
    await frame()
    cancel()
    await frame()
    await frame()
    expect(run).not.toHaveBeenCalled()
  })
})
