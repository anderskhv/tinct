import { expect, it } from 'vitest'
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
