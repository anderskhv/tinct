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
    frames: Array<{ copy?: Array<{ text: string; status: string }>; content?: string[] }>
  }
  const strings = new Set<string>()
  const add = (text: string) => {
    const lower = text.toLowerCase()
    strings.add(lower)
    // A quiet line is one string in the list and two rows here, its statement and its action (slice S6): each part
    // between " · " is the package's wording too.
    const parts = lower.split(' · ')
    for (const part of parts) if (part.trim()) strings.add(part.trim())
    for (let end = 2; end < parts.length; end++) strings.add(parts.slice(0, end).join(' · '))
  }
  for (const frame of states.frames) {
    for (const row of frame.copy ?? []) if (row.status === 'new') add(row.text)
    // The words a frame shows that its Copy table leaves to the content (the title page's "the author", slice S6).
    for (const text of frame.content ?? []) add(text)
  }
  return strings
}

function specText(): string {
  return readdirSync(resolve(pkg, 'spec'))
    .filter(name => name.endsWith('.md'))
    .map(name => readFileSync(resolve(pkg, 'spec', name), 'utf8'))
    // build/DATA.md words the forms the frames do not draw (The End's singulars, "read on 7 December"; slice S6).
    .concat(readFileSync(resolve(pkg, 'build/DATA.md'), 'utf8'))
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
    const rules = readFileSync(resolve(pkg, 'DESIGN-RULES.md'), 'utf8').toLowerCase()
    for (const [key, row] of newRows) {
      const en = row.en.toLowerCase()
      // A row with placeholders ("page {page} of {total} · …") is the form of strings the copy list gives with their
      // figures filled in ("page 1 of 20 · 0% of chapter"): a placeholder stands for any figure (slice S1).
      // A place, a title or a date (slice S6: "continue from {place}", "share: finished {title}", "begun {date}") stands
      // for the book's own words: any text.
      const form = /\{\w+\}/.test(en)
        ? new RegExp(`^${en.split(/(\{\w+\})/).map(part => /^\{(place|title|date)\}$/.test(part) ? '.+'
          : /^\{\w+\}$/.test(part) ? '[\\d.,  ]+' : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('')}$`)
        : null
      const formListed = (pattern: RegExp | null) => pattern !== null && [...copy].some(text => pattern.test(text))
      // The phone foot's unit word: DESIGN-RULES.md 7.3 gives the one form and names the other units ("of letter",
      // "of act"); a row that is the chapter's listed form with a unit the rule names is the package's wording.
      const unit = /% of (\w+)$/.exec(en)?.[1]
      const unitForm = form && unit && unit !== 'chapter' && rules.includes(`"of ${unit}"`)
        ? new RegExp(form.source.replace(new RegExp(`of ${unit}\\$$`), 'of chapter$')) : null
      // DESIGN-RULES.md names some words itself ("People & ideas", rule 15.5; slice S6).
      const listed = copy.has(en) || spec.includes(en) || rules.includes(en) || (form !== null && new RegExp(form.source.slice(1, -1).replace(/\.\+/g, "[^`|\\n]+")).test(spec)) || formListed(form) || formListed(unitForm)
      expect(listed, `${key}: "${row.en}" is not in the package's copy list`).toBe(true)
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
