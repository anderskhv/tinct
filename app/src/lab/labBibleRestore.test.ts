import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { bibleRestoreRepair } from './labBibleRestore'
import { noteChapterEdition } from './labEditionSwitch'

const psalm = (edition: string) => (JSON.parse(readFileSync(resolve(__dirname, `../../public/data/editions-chapters/bible-${edition}/ch0501.json`), 'utf8')) as { paragraphs: string[] }).paragraphs

describe('a synced Bible place the edition read does not have (read-through bug 4)', () => {
  const texts: Record<string, string[]> = { 'bsb-en': psalm('bsb-en'), 'kjv-en': psalm('kjv-en'), 'web-en': psalm('web-en'), 'webc-en': psalm('web-en') }
  const load = vi.fn(async ({ editionKey }: { editionKey: string }) => ({ title: 'Psalm 23', paragraphs: texts[editionKey] }))

  it('psalms 23:9:3 read in the King James opens at verse 4, not verse 1', async () => {
    const kjv = [...texts['kjv-en']]
    noteChapterEdition(kjv, 'kjv-en')
    const target = { paragraphIndex: 9, wordIndex: 3 }
    const repair = await bibleRestoreRepair({ bookId: 'bible', chapterNumber: 501, paragraphs: kjv }, target, load as never)
    expect(repair?.target).toBe(target)
    expect(repair!.place.paragraphIndex).toBe(0)
    // "⁴ Yea, though I walk …": the place lies past verse 4's number and before verse 5's.
    const tokens = kjv[0].split(/\s+/)
    expect(repair!.place.wordIndex).toBeGreaterThan(tokens.indexOf('⁴'))
    expect(repair!.place.wordIndex).toBeLessThan(tokens.indexOf('⁵'))
    // The edition on screen is never asked for.
    expect(load.mock.calls.map(([input]) => input.editionKey)).not.toContain('kjv-en')
  })

  it('a place that exists needs nothing, and other books are not touched', async () => {
    load.mockClear()
    expect(await bibleRestoreRepair({ bookId: 'bible', chapterNumber: 501, paragraphs: texts['bsb-en'] }, { paragraphIndex: 9, wordIndex: 3 }, load as never)).toBeNull()
    expect(await bibleRestoreRepair({ bookId: 'moby-dick', chapterNumber: 1, paragraphs: ['one'] }, { paragraphIndex: 9, wordIndex: 3 }, load as never)).toBeNull()
    expect(load).not.toHaveBeenCalled()
  })

  it('no other edition can be read: the nearest place there is', async () => {
    const kjv = [...texts['kjv-en']]
    const repair = await bibleRestoreRepair({ bookId: 'bible', chapterNumber: 501, paragraphs: kjv }, { paragraphIndex: 9, wordIndex: 3 }, (async () => { throw new Error('offline') }) as never)
    expect(repair!.place).toEqual({ paragraphIndex: 1, wordIndex: 3 })
  })
})
