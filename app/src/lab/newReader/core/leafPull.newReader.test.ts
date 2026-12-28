// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { handSpeed } from '../../labChrome'
import { pullEdge, turnsOver } from './leafPull'

const page = { width: 660, distance: 0, speed: 0, back: 0 }

describe('a page let go', () => {
  it('goes back from a third of a page and turns from two fifths', () => {
    expect(turnsOver({ ...page, distance: 231 })).toBe(false)
    expect(turnsOver({ ...page, distance: 263 })).toBe(false)
    expect(turnsOver({ ...page, distance: 264 })).toBe(true)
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
    expect(turnsOver({ ...page, distance: 270, speed: -.4 })).toBe(false)
    expect(turnsOver({ ...page, distance: 270, back: 66 })).toBe(false)
    expect(turnsOver({ ...page, distance: 500, back: 200, speed: .7 })).toBe(true)
  })
})

describe('the speed of the hand', () => {
  const trail = [{ at: 0, x: 500 }, { at: 40, x: 460 }, { at: 80, x: 420 }]
  it('is taken over its last stretch, and lost by a hand held still', () => {
    expect(handSpeed(trail, { at: 90, x: 410 }, 100)).toBeCloseTo(-1)
    expect(handSpeed(trail, { at: 181, x: 420 }, 100)).toBe(0)
  })
  it('is taken since it last turned round, not over the whole trail', () => {
    const point = (at: number, x: number) => ({ at, x })
    // Drawn in 360, then back 130, the last 70 of it in 10 ms: outward, whatever came before.
    expect(handSpeed([point(0, 500), point(30, 300), point(60, 140), point(80, 200)], point(90, 270), 100)).toBeGreaterThan(3)
    expect(handSpeed([point(0, 140), point(30, 250), point(60, 200)], point(90, 160), 100)).toBeCloseTo(-1.5)
    // Rested first, creeping a little: the way out is what counts.
    expect(handSpeed([point(15, 282), point(90, 280), point(95, 289)], point(105, 300), 100)).toBeCloseTo(20 / 15)
    // A few pixels of shaking at the end are not turning round.
    expect(handSpeed([point(0, 500), point(30, 450), point(60, 420)], point(68, 424), 100)).toBeCloseTo(-76 / 68)
  })
  it('is not lost to a page busy drawing, which hears of the moves late but with their own times', () => {
    expect(handSpeed([{ at: 0, x: 500 }, { at: 30, x: 470 }, { at: 60, x: 440 }], { at: 70, x: 430 }, 100)).toBeCloseTo(-1)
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
    const now = { moves: 0, ready: false }, turn = vi.fn(), draw = vi.fn(), letGo = vi.fn(), lift = vi.fn(() => now.ready ? { draw, letGo } : 'wait' as const)
    off = pullEdge(document.querySelector('.nr-leaf-layer')!, { free: () => true, moves: () => now.moves, lift, turn, cancel: () => false })
    const hand = (type: string, clientX: number, buttons = 1) => document.querySelector('.nr-book')!.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, pointerType: 'mouse', button: 0, buttons, clientX, clientY: 400 }))
    return { now, turn, hand, draw, letGo, lift }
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
  it('is over when the book has changed its size under the hand', () => {
    const { turn, hand } = book()
    hand('pointerdown', 1180); hand('pointermove', 1000); hand('pointermove', 700)
    document.querySelector('.is-right')!.getBoundingClientRect = () => ({ left: 700, right: 1400, top: 0, bottom: 800, width: 700, height: 800, x: 700, y: 0, toJSON: () => '' })
    hand('pointerup', 700, 0)
    expect(turn).not.toHaveBeenCalled()
  })
  it('never lifts a page of a book that changed its size between the press and the pull', () => {
    const { hand, lift } = book()
    hand('pointerdown', 1180)
    document.querySelector('.is-right')!.getBoundingClientRect = () => ({ left: 700, right: 1400, top: 0, bottom: 800, width: 700, height: 800, x: 700, y: 0, toJSON: () => '' })
    hand('pointermove', 1000)
    expect(lift).not.toHaveBeenCalled()
  })
  it('is over when the button came up where nothing told us', () => {
    const { turn, hand } = book()
    hand('pointerdown', 1180); hand('pointermove', 1000, 0); hand('pointermove', 700, 0); hand('pointerup', 700, 0)
    expect(turn).not.toHaveBeenCalled()
  })
  const frames = () => new Promise(done => setTimeout(done, 60))
  it('lifts under a hand held still, once its page has come', async () => {
    const { now, turn, hand, draw, letGo } = book()
    hand('pointerdown', 1180); hand('pointermove', 1000)
    await frames()
    expect(draw).not.toHaveBeenCalled()
    now.ready = true
    await frames()
    expect(draw).toHaveBeenCalled()
    hand('pointerup', 1000, 0)
    expect(letGo.mock.calls).toEqual([[false]])
    expect(turn).not.toHaveBeenCalled()
  })
  it.each([
    ['let go', (hand: (type: string, x: number, buttons?: number) => void) => hand('pointerup', 1000, 0)],
    ['called off', () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))],
    ['left behind by the reader', (_: unknown, now: { moves: number }) => { now.moves++ }],
  ])('never lifts once it is %s', async (_, end) => {
    const { now, turn, hand, draw } = book()
    hand('pointerdown', 1180); hand('pointermove', 1000)
    // Long enough to be no flick.
    await frames(); await frames()
    end(hand, now)
    now.ready = true
    await frames()
    expect(draw).not.toHaveBeenCalled()
    expect(turn).not.toHaveBeenCalled()
  })
  it('never lifts a page of a chapter that came between the press and the pull', () => {
    const { now, hand, lift } = book()
    hand('pointerdown', 1180)
    now.moves++
    hand('pointermove', 1000)
    expect(lift).not.toHaveBeenCalled()
  })
  it('lays the page back for a key, but not for Shift', async () => {
    const { now, hand, letGo } = book()
    now.ready = true
    hand('pointerdown', 1180); hand('pointermove', 1000)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift' }))
    expect(letGo).not.toHaveBeenCalled()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
    expect(letGo.mock.calls).toEqual([[false]])
  })
  it('counts a hand taken back within one move of a busy page', async () => {
    const { now, hand, letGo } = book()
    now.ready = true
    hand('pointerdown', 1180); hand('pointermove', 1100)
    const move = new PointerEvent('pointermove', { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, pointerType: 'mouse', buttons: 1, clientX: 795, clientY: 400 })
    move.getCoalescedEvents = () => [700, 795].map(clientX => new PointerEvent('pointermove', { clientX }))
    document.querySelector('.nr-book')!.dispatchEvent(move)
    await frames(); await frames()
    hand('pointerup', 795, 0)
    expect(letGo.mock.calls).toEqual([[false]])
  })
  it('lies back down when it is let go as it comes up under a still hand', async () => {
    const { now, hand, draw, letGo } = book()
    hand('pointerdown', 1180); hand('pointermove', 1000)
    await frames(); await frames()
    now.ready = true
    // One clock for both, as in a browser.
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => new Event('tick').timeStamp)
    draw.mockImplementationOnce(() => hand('pointerup', 1000, 0))
    await frames()
    clock.mockRestore()
    expect(letGo.mock.calls).toEqual([[false]])
  })
})
