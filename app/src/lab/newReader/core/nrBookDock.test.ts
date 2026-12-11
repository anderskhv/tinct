import { describe, expect, it } from 'vitest'
import { NR_DOCK_GAP, NR_DOCK_WIDTH, nrDockGeometry } from './nrBookDock'
import { nrChatPlace } from '../ai/chat/NrChatPanel'

describe('the spread beside the docked chat (rule 10.4a)', () => {
  it('shrinks the book into the room left of a 280 px column with 28 px beside it', () => {
    const { scale, dx } = nrDockGeometry(64, 1312, 1440)
    expect(NR_DOCK_WIDTH).toBe(280)
    expect(scale).toBeCloseTo((1440 - 280 - 2 * NR_DOCK_GAP) / 1312, 6)
    expect(scale).toBeCloseTo(0.8415, 3)
    expect(dx).toBe(28 - 64)
    expect(28 + 1312 * scale).toBeCloseTo(1440 - 280 - 28, 6)
  })
  it('never grows the book', () => {
    expect(nrDockGeometry(10, 600, 2400).scale).toBe(1)
  })
})

describe('where the desktop chat stands', () => {
  it('docks on the spread, takes the notes column in the margin reader, hangs from the t elsewhere', () => {
    expect(nrChatPlace('spread', false)).toBe('dock')
    expect(nrChatPlace('margin', false)).toBe('margin')
    expect(nrChatPlace('compare', false)).toBe('panel')
    expect(nrChatPlace('sideways', false)).toBe('panel')
    expect(nrChatPlace('spread', true)).toBe('phone')
  })
})
