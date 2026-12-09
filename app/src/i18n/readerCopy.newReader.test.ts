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
    // A production string the new reader shows in a language production does not yet speak (Danish for a string
    // production hard-codes in English: the owner's Danish rule of 8 Dec 2026) is an nr. row too: its English is the
    // copy list's production string (slice S7).
    // Slice S5: a production string the package lists (status "production") that production writes inline, with no
    // copy row of its own (LabApp's narration errors), is routed through an nr. row too, so a Danish reader reads it.
    for (const row of frame.copy ?? []) if (row.status === 'new' || row.status === 'production') strings.add(row.text.toLowerCase())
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

// Slice S6: rows whose words the package gives outside the copy list. Each names the one file and the exact string,
// figures and names filled in as that file shows them; nothing else is matched.
const S6_SOURCES: Record<string, { file: string; text: string; vars?: Record<string, string> }> = {
  'nr.title.theAuthor': { file: 'states/states.json', text: 'the author' }, // the title page's content (F002, F009)
  'nr.title.peopleIdeas': { file: 'DESIGN-RULES.md', text: 'people & ideas' }, // rule 15.5
  'nr.title.accountLine': { file: 'states/states.json', text: 'an account keeps your place on every device' },
  'nr.title.offline': { file: 'states/states.json', text: 'offline · this book opens when you’re connected' },
  'nr.place.continueFrom': { file: 'states/states.json', text: 'continue from chapter 5', vars: { place: 'chapter 5' } },
  'nr.place.chapter': { file: 'states/states.json', text: 'moved to your latest place · chapter 1', vars: { n: '1' } },
  'nr.end.begun': { file: 'states/states.json', text: 'begun 14 november', vars: { date: '14 november' } },
  'nr.end.finished': { file: 'states/states.json', text: 'finished 7 december', vars: { date: '7 december' } },
  'nr.end.readOn': { file: 'build/DATA.md', text: 'read on 7 december', vars: { date: '7 december' } },
  'nr.end.chapter': { file: 'build/DATA.md', text: '1 chapter' },
  'nr.end.highlights': { file: 'states/states.json', text: '41 highlights', vars: { n: '41' } },
  'nr.end.highlight': { file: 'build/DATA.md', text: '1 highlight' },
  'nr.end.note': { file: 'build/DATA.md', text: '1 note' },
  'nr.end.hours': { file: 'states/states.json', text: '9 hours listened', vars: { n: '9' } },
  'nr.end.hour': { file: 'build/DATA.md', text: '1 hour listened' },
  'nr.end.share': { file: 'build/DATA.md', text: 'share: finished moby-dick', vars: { title: 'moby-dick' } },
}
function sourcedExactly(key: string, en: string): boolean {
  const source = S6_SOURCES[key]
  if (!source) return false
  const filled = en.replace(/\{(\w+)\}/g, (whole, name: string) => source.vars?.[name] ?? whole)
  // 'chapter {n}' is the action of the phone's late line: its source is the whole line, which ends with the row.
  const fits = filled === source.text || (key === 'nr.place.chapter' && source.text.endsWith(` · ${filled}`))
  return fits && readFileSync(resolve(pkg, source.file), 'utf8').toLowerCase().includes(source.text)
}

describe('the new reader’s copy rows', () => {
  it('reads the package’s copy list', () => {
    expect(packageCopy().size).toBeGreaterThan(100)
  })

  it('words every nr. row in English as the package does', () => {
    const copy = packageCopy()
    const spec = specText()
    const rules = readFileSync(resolve(pkg, 'DESIGN-RULES.md'), 'utf8').toLowerCase()
    const missing: string[] = []
    for (const [key, row] of newRows) {
      const en = row.en.toLowerCase()
      // A row with placeholders ("page {page} of {total} · …") is the form of strings the copy list gives with their
      // figures filled in ("page 1 of 20 · 0% of chapter"): a placeholder stands for any figure (slice S1).
      // A placeholder for words ("No matches for “{query}”.", slice S2) stands for any words the copy list fills in.
      const form = /\{\w+\}/.test(en)
        ? new RegExp(`^${en.split(/(\{\w+\})/).map((part, index) => index % 2
          ? (/^\{(query|word|title)\}$/.test(part) ? '.+' : '[\\d.,  ●○]+')
          : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('')}$`)
        : null
      const formListed = (pattern: RegExp | null) => pattern !== null && [...copy].some(text => pattern.test(text))
      // The phone foot's unit word: DESIGN-RULES.md 7.3 gives the one form and names the other units ("of letter",
      // "of act"); a row that is the chapter's listed form with a unit the rule names is the package's wording.
      const unit = /% of (\w+)$/.exec(en)?.[1]
      const unitForm = form && unit && unit !== 'chapter' && rules.includes(`"of ${unit}"`)
        ? new RegExp(form.source.replace(new RegExp(`of ${unit}\\$$`), 'of chapter$')) : null
      const listed = copy.has(en) || spec.includes(en) || formListed(form) || formListed(unitForm) || sourcedExactly(key, en)
      if (!listed) missing.push(`${key}: "${row.en}"`)
    }
    expect(missing, 'nr. rows whose English is not in the copy list').toEqual([])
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
