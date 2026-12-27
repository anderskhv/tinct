// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { pullEdge, releaseSpeed, turnsOver } from './leafPull'

const page = { width: 660, distance: 0, speed: 0, back: 0 }

describe('a page let go', () => {
  it('goes back from the middle and turns a little past it', () => {
    expect(turnsOver({ ...page, distance: 330 })).toBe(false)
    expect(turnsOver({ ...page, distance: 356 })).toBe(false)
    expect(turnsOver({ ...page, distance: 357 })).toBe(true)
  })
  it('turns with a flick inward, once it is a pull at all', () => {
    expect(turnsOver({ ...page, distance: 40, speed: .6 })).toBe(true)
    expect(turnsOver({ ...page, distance: 21, speed: 2 })).toBe(false)
    expect(turnsOver({ ...page, distance: 200, speed: .5 })).toBe(false)
  })
  it('goes back when flicked back or taken back, unless flicked in again', () => {
    expect(turnsOver({ ...page, distance: 600, speed: -.4 })).toBe(false)
    expect(turnsOver({ ...page, distance: 500, back: 66 })).toBe(false)
    expect(turnsOver({ ...page, distance: 500, back: 64 })).toBe(true)
    expect(turnsOver({ width: 400, distance: 300, speed: 0, back: 49 })).toBe(false)
    expect(turnsOver({ ...page, distance: 500, back: 200, speed: .7 })).toBe(true)
  })
})

describe('the speed of the hand', () => {
  const trail = [{ at: 0, x: 500 }, { at: 40, x: 460 }, { at: 80, x: 420 }]
  it('is taken over its last stretch, and lost by a hand held still', () => {
    expect(releaseSpeed(trail, { at: 90, x: 410 })).toBeCloseTo(-1)
    expect(releaseSpeed(trail, { at: 181, x: 420 })).toBe(0)
  })
  it('does not take the drawing of the first frame for a rest', () => {
    expect(releaseSpeed(trail, { at: 240, x: 420 }, 200)).not.toBe(0)
    expect(releaseSpeed(trail, { at: 320, x: 420 }, 200)).toBe(0)
  })
})

describe('a pull waiting for its page', () => {
  let off = () => {}
  afterEach(() => { off(); document.body.replaceChildren() })
  function book() {
    document.body.innerHTML = '<div class="wrap"><div class="nr-book"><div class="nr-page is-left"></div><div class="nr-page is-right"></div></div><div class="nr-leaf-layer"></div></div>'
    const place = (selector: string, left: number) => { document.querySelector(selector)!.getBoundingClientRect = () => ({ left, right: left + 600, top: 0, bottom: 800, width: 600, height: 800, x: left, y: 0, toJSON: () => '' }) }
    place('.is-left', 0)
    place('.is-right', 600)
    const now = { moves: 0 }, turn = vi.fn()
    off = pullEdge(document.querySelector('.nr-leaf-layer')!, { free: () => true, moves: () => now.moves, lift: () => 'wait', turn, settle: () => {}, cancel: () => false })
    const hand = (type: string, clientX: number, buttons = 1) => document.querySelector('.nr-book')!.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, pointerType: 'mouse', button: 0, buttons, clientX, clientY: 400 }))
    return { now, turn, hand }
  }

  it('turns once when it is let go past the turn', () => {
    const { turn, hand } = book()
    hand('pointerdown', 1180); hand('pointermove', 1000); hand('pointermove', 700); hand('pointerup', 700, 0)
    expect(turn.mock.calls).toEqual([[1]])
  })
  it('turns nothing when the reader has gone elsewhere meanwhile', () => {
    const { now, turn, hand } = book()
    hand('pointerdown', 1180); hand('pointermove', 1000)
    now.moves++
    hand('pointerup', 700, 0)
    hand('pointerdown', 1180); hand('pointermove', 1000)
    now.moves++
    hand('pointermove', 700); hand('pointerup', 700, 0)
    expect(turn).not.toHaveBeenCalled()
  })
  it('is over when the button came up where nothing told us', () => {
    const { turn, hand } = book()
    hand('pointerdown', 1180); hand('pointermove', 1000, 0); hand('pointermove', 700, 0); hand('pointerup', 700, 0)
    expect(turn).not.toHaveBeenCalled()
  })
})
