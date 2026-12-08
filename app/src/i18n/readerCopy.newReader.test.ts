import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { READER_COPY } from './readerCopy'
import { NEW_READER_COPY_BY_SLICE } from './newReaderCopy'

// docs/design/reader-redesign/build/TESTS.md § 5, "Interface language", item 6, with the owner's ruling of
// 8 Dec 2026 (DECISIONS.md: "Reader redesign keeps the Danish reader interface"): every new reader string
// is a row of READER_COPY whose key starts with `nr.`. Its English is a string of the package's copy list
// (letter for letter, capitals set aside), and its Danish is a real Danish entry, as every other row has.

const pkg = resolve(__dirname, '../../../docs/design/reader-redesign')

function packageCopy(): Set<string> {
  const states = JSON.parse(readFileSync(resolve(pkg, 'states/states.json'), 'utf8')) as {
    frames: Array<{ copy?: Array<{ text: string; status: string }> }>
  }
  const strings = new Set<string>()
  for (const frame of states.frames) {
    for (const row of frame.copy ?? []) if (row.status === 'new') strings.add(row.text.toLowerCase())
  }
  return strings
}

function specText(): string {
  return readdirSync(resolve(pkg, 'spec'))
    .filter(name => name.endsWith('.md'))
    .map(name => readFileSync(resolve(pkg, 'spec', name), 'utf8'))
    .join('\n')
    .toLowerCase()
}

const newRows = Object.entries(READER_COPY).filter(([key]) => key.startsWith('nr.')) as Array<[string, Record<string, string>]>

describe('the new reader’s copy rows', () => {
  it('reads the package’s copy list', () => {
    expect(packageCopy().size).toBeGreaterThan(100)
  })

  it('words every nr. row in English as the package does', () => {
    const copy = packageCopy()
    const spec = specText()
    for (const [key, row] of newRows) {
      const en = row.en.toLowerCase()
      expect(copy.has(en) || spec.includes(en), `${key}: "${row.en}" is not in the package's copy list`).toBe(true)
    }
  })

  it('gives every nr. row a Danish entry (owner ruling, 8 Dec 2026)', () => {
    for (const [key, row] of newRows) expect(row.da?.trim(), key).toBeTruthy()
  })
})

describe('the new reader’s copy files, one per slice', () => {
  it('give every key the nr. prefix and each key to one slice only', () => {
    const seen = new Map<string, string>()
    for (const [slice, rows] of Object.entries(NEW_READER_COPY_BY_SLICE)) {
      for (const key of Object.keys(rows)) {
        expect(key.startsWith('nr.'), `${slice}: ${key}`).toBe(true)
        expect(seen.get(key), `${key} is in ${seen.get(key)} and ${slice}`).toBeUndefined()
        seen.set(key, slice)
      }
    }
    for (const key of seen.keys()) expect(Object.prototype.hasOwnProperty.call(READER_COPY, key)).toBe(true)
  })
})
