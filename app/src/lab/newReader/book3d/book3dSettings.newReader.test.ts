import { expect, it } from 'vitest'
import { BOOK3D_DEFAULTS, BOOK_TABLES, tableOf, tablesOffered } from './book3dSettings'

// Dark is dark everywhere (Anders, 2 Jan 2027): under the dark theme only a dark table is offered or drawn.
it('offers every table by day and only Walnut and Slate at night', () => {
  expect(tablesOffered(false)).toBe(BOOK_TABLES)
  expect(tablesOffered(true).map(t => t.id)).toEqual(['walnut', 'slate'])
})

it('draws a light table kept for Dark as Slate, and leaves the day table as it was chosen', () => {
  for (const id of ['linen', 'oak', 'marble'] as const) expect(tableOf({ ...BOOK3D_DEFAULTS, darkTable: id }, true)).toBe('slate')
  for (const id of ['walnut', 'slate'] as const) expect(tableOf({ ...BOOK3D_DEFAULTS, darkTable: id }, true)).toBe(id)
  for (const { id } of BOOK_TABLES) expect(tableOf({ ...BOOK3D_DEFAULTS, table: id, darkTable: 'marble' }, false)).toBe(id)
})
