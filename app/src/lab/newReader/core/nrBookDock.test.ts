import { describe, expect, it } from 'vitest'
import { NR_DOCK_GAP, NR_DOCK_WIDTH, nrDockGeometry } from './nrBookDock'
import { nrChatPlace } from '../ai/chat/NrChatPanel'

describe('the spread beside the docked chat (rule 10.4a; owner feedback 18 Dec 2026: the book set again at the narrower width)', () => {
  it('sets the book in the room left of a 280 px column with 28 px on either side', () => {
    const { width, left } = nrDockGeometry(1440)
    expect(NR_DOCK_WIDTH).toBe(280)
    expect(width).toBe(1440 - 280 - 2 * NR_DOCK_GAP)
    expect(left).toBe(28)
    expect(left + width).toBe(1440 - 280 - 28)
  })
  it('never sets the book wider than at rest (1712), centred in the room', () => {
    expect(nrDockGeometry(2400)).toEqual({ width: 1712, left: (2400 - 280 - 1712) / 2 })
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
