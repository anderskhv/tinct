#!/usr/bin/env node
/**
 * Writes src/lab/newReader/core/bindings.json: what the reader's first page needs of cloth.json, realism/cover-map.json and
 * realism/covers.json, and nothing else (how each colour was found and the notes stay out of the browser). Run it after
 * changing any of the three; core/bindings.newReader.test.ts fails until it has been.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const folder = new URL('../src/lab/newReader/', import.meta.url)
const read = name => JSON.parse(readFileSync(new URL(name, folder), 'utf8'))

export function bindings() {
  const cloth = read('cloth.json'), leatherOf = read('realism/cover-map.json').books, { covers } = read('realism/covers.json')
  const pair = ({ top, bottom }) => [top, bottom]
  const lines = Object.keys({ ...cloth.books, ...leatherOf }).sort().map(id =>
    `    ${JSON.stringify(id)}: ${JSON.stringify([...(cloth.books[id] ? pair(cloth.books[id]) : [null, null]), leatherOf[id] ?? null])}`)
  return `{
  "leathers": ${JSON.stringify(Object.fromEntries(covers.map(cover => [cover.id, pair(cover)])))},
  "cloth": ${JSON.stringify(pair(cloth.default))},
  "books": {
${lines.join(',\n')}
  }
}
`
}

if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(new URL('core/bindings.json', folder), bindings())
