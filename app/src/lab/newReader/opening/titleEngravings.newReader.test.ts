import { expect, it } from 'vitest'
import { engravingFit } from './NrTitleEngraving'
import { BOOKS } from '../../../data/bookRegistry'
import { engravingCatalogue } from './engravingCatalogue'
import { engraving } from './titleEngravings'

it('has one original, deterministic engraving for every live title, and none for private uploads', () => {
  expect(Object.keys(engravingCatalogue).sort()).toEqual(BOOKS.map(b => b.id).sort())
  const plates = BOOKS.map(({ id }) => {
    const svg = engraving(id)
    expect(svg, id).toMatch(/^<svg viewBox="0 0 320 147"/)
    expect(svg, id).not.toMatch(/NaN|undefined|<script|<image|href=/)
    expect(engraving(id)).toBe(svg)
    return svg
  })
  expect(new Set(plates).size).toBe(BOOKS.length)
  expect(engraving('private-upload')).toBeNull()
  expect(engraving('constructor')).toBeNull()
})

it('scales into the space above the author without moving type or crowding the edge', () => {
  for (const [room, phone] of [[80, true], [94, false], [109, false]] as const) {
    const fit = engravingFit(room, 260, phone)!
    expect(fit.width).toBeGreaterThanOrEqual(100)
    expect(fit.top).toBeGreaterThanOrEqual(phone ? 12 : 24)
    expect(fit.top + fit.width * 147 / 320).toBeLessThanOrEqual(room - 12)
  }
  expect(engravingFit(200, 320, true)?.width).toBe(172)
  expect(engravingFit(220, 560, false)?.width).toBe(210)
  expect(engravingFit(65, 320, true)).toBeNull()
  expect(engravingFit(120, 98, false)).toBeNull()
})
