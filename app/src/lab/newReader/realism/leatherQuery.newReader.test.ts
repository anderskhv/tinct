import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { LEATHER_QUERY } from './leatherQuery'

const count = (path: string) => readFileSync(path, 'utf8').split(LEATHER_QUERY).length - 1

it('spells the leather book\'s devices alike in the reader, its styles and the library', () => {
  expect(LEATHER_QUERY).toContain('(orientation: landscape) and (min-width: 1000px)')
  expect(LEATHER_QUERY).toContain('(orientation: portrait) and (min-width: 740px)')
  expect(count('src/lab/newReader/realism/styles.css')).toBe(2)
  expect(count('src/lab/newReader/realism/paper.lazy.css')).toBe(1)
  expect(count('src/lab/newReader/core/styles.css')).toBe(1)
  expect(count('src/lab/newReader/opening/styles.css')).toBe(1)
  expect(count('public/lab/library_2/app.js')).toBe(1)
})
