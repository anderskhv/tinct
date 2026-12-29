import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error a plain .mjs script, no types
import { bindings } from '../../../../scripts/make-bindings.mjs'
import cloth from '../cloth.json'
import covers from '../realism/covers.json'
import coverMap from '../realism/cover-map.json'
import { clothFor, DEFAULT_CLOTH, leatherFor } from './cloth'

describe('the colours a book is bound in', () => {
  it('bindings.json is what its three tables give (node scripts/make-bindings.mjs)', () => {
    expect(readFileSync(join(process.cwd(), 'src/lab/newReader/core/bindings.json'), 'utf8')).toBe(bindings())
  })
  it('every book has its cloth and its leather from the tables', () => {
    const leathers = new Map(covers.covers.map(({ id, top, bottom }) => [id, { top, bottom }]))
    for (const [id, { top, bottom }] of Object.entries(cloth.books)) expect(clothFor(id), id).toEqual({ top, bottom })
    for (const [id, leather] of Object.entries(coverMap.books)) expect(leatherFor(id), id).toEqual(leathers.get(leather))
  })
  it('a book in no table has the default cloth and the shelf\'s green', () => {
    const { top, bottom } = covers.covers.find(cover => cover.id === 'forest')!
    for (const id of [null, undefined, 'my-own-book']) {
      expect(clothFor(id)).toEqual(DEFAULT_CLOTH)
      expect(leatherFor(id)).toEqual({ top, bottom })
    }
    expect(DEFAULT_CLOTH).toEqual(cloth.default)
  })
})
