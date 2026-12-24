import { describe, expect, it, vi } from 'vitest'
import { existsSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { bookPrimerUrl, loadBookPrimer } from './LabBookPrimerSheet'

const primer = (opening: string) => new Response(JSON.stringify({ opening, structure: [], people: [] }))

describe('the book Primer in the reader\'s language (Danish step 1, 1 Dec 2026)', () => {
  it('reads <id>.da.json for Danish answers, <id>.en.json otherwise', async () => {
    expect(bookPrimerUrl('apology')).toBe('/lab/library_2/primer-data/apology.en.json')
    expect(bookPrimerUrl('apology', 'da')).toBe('/lab/library_2/primer-data/apology.da.json')
    const fetchImpl = vi.fn(async (url: string) => primer(url.endsWith('.da.json') ? 'Dansk indledning.' : 'English opening.')) as unknown as typeof fetch
    expect((await loadBookPrimer('test-book-a', fetchImpl, 'da'))?.opening).toBe('Dansk indledning.')
    expect((await loadBookPrimer('test-book-a', fetchImpl))?.opening).toBe('English opening.')
  })

  it('falls back to English where the book has no Danish primer', async () => {
    const fetchImpl = vi.fn(async (url: string) => url.endsWith('.da.json') ? new Response('not found', { status: 404 }) : primer('English opening.')) as unknown as typeof fetch
    expect((await loadBookPrimer('test-book-b', fetchImpl, 'da'))?.opening).toBe('English opening.')
  })

  it('every English primer that ships has a Danish sibling today', () => {
    const dir = resolve(__dirname, '../../public/lab/library_2/primer-data')
    // The added books (pd-, release 2, 16 Dec 2026) ship English only: Danish is no longer a delivery requirement
    // (STRATEGY.md "Language scope", 21 Sep 2026) and the reader falls back to English (test above). Every other primer
    // keeps its Danish sibling.
    const english = readdirSync(dir).filter(name => name.endsWith('.en.json') && !name.startsWith('pd-'))
    expect(english.length).toBeGreaterThan(100)
    expect(english.filter(name => !existsSync(resolve(dir, name.replace(/\.en\.json$/, '.da.json'))))).toEqual([])
  })
})
