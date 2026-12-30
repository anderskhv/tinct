// @vitest-environment jsdom

// Slice S1 (core reading): the pure parts of the new reader's core — initials, cloth, the bar's and the foot's words,
// the display pin. docs/design/reader-redesign/build/TESTS.md § 7, S1 row.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { readerTextFor } from '../../../i18n/readerCopy'
import { BOOKS } from '../../../data/bookRegistry'
import cloth from '../cloth.json'
import { clothFor, DEFAULT_CLOTH } from './cloth'
import { initialIsWord, initialLetter, initialMotif, initialSvg, loadInitials, printedChapterNumber } from './initials'
import {
  ARGUMENT_CHARS, chapterHeadLines, chapterParts, localizedUnit, desktopFootText, headerChapterLabel, nrEditionLabel, nrEditionName, nrHeaderEditionName, phoneFootText,
  phonePillLabel, pinnedFoot, runningHeadName, type NrFootNumbers,
} from './text'
import { nrDisplayPin } from '../nrDisplayPin'
import { BOOK_STACK_STEPS, bookStackProgress } from './bookProgress'

const en = readerTextFor('en')
const da = readerTextFor('da')

describe('initials (rule 17; F346 – F349)', () => {
  it('gives Moby-Dick the six motifs of the specimen sheet', () => {
    expect([1, 2, 3, 4, 9, 12].map(chapter => initialMotif('moby-dick', chapter))).toEqual(['waves', 'rope', 'harpoons', 'patchwork', 'rigging', 'shells'])
  })

  it('takes the first letter of the text, past opening quotes and brackets', () => {
    expect(initialLetter('Call me Ishmael.')).toBe('C')
    expect(initialLetter('“Queequeg was a native')).toBe('Q')
    expect(initialLetter(undefined)).toBeNull()
  })

  it('knows when the initial is the whole first word ("I stuffed…")', () => {
    expect(initialIsWord('I stuffed a shirt or two')).toBe(true)
    expect(initialIsWord('“I am off')).toBe(true)
    expect(initialIsWord('Call me Ishmael.')).toBe(false)
    expect(initialIsWord('I, Ishmael')).toBe(false)
    expect(initialIsWord('I')).toBe(false)
    expect(initialIsWord(undefined)).toBe(false)
  })

  it('reads the printed number from the title, else the fallback', () => {
    expect(printedChapterNumber('Chapter 12 — Biographical', 3)).toBe(12)
    expect(printedChapterNumber('Epilogue', 136)).toBe(136)
  })

  it('draws every letter in every motif with ids unique to the copy', async () => {
    await loadInitials()
    const a = initialSvg('C', 'waves', 'one')!
    const b = initialSvg('C', 'waves', 'two')!
    expect(a).toContain('<svg')
    expect(a).not.toBe(b)
    expect(initialSvg('Q', 'shells', 'x')).toContain('<svg')
  })
})

describe('the S1 words in English and Danish (owner ruling, QUESTIONS.md Q-001)', () => {
  it('shows only English with Sprog = English, and real Danish with Sprog = Danish', async () => {
    const { NR_COPY_S1 } = await import('../../../i18n/newReaderCopy/s1')
    for (const [key, row] of Object.entries(NR_COPY_S1) as Array<[Parameters<typeof en>[0], { en: string; da: string }]>) {
      expect(en(key), key).toBe(row.en.replace(/\{\w+\}/g, match => match))
      expect(row.da.trim(), key).not.toBe('')
      expect(da(key), key).toBe(row.da)
    }
  })
})

describe('the data the package ships (build/DATA.md § 1, § 2)', () => {
  const pkg = join(process.cwd(), '../docs/design/reader-redesign/build/data')
  it('ships the initials and the cloth table byte for byte', () => {
    expect(readFileSync(join(process.cwd(), 'src/lab/newReader/initials/initials.json'), 'utf8')).toBe(readFileSync(join(pkg, 'initials/initials.json'), 'utf8'))
    expect(readFileSync(join(process.cwd(), 'src/lab/newReader/cloth.json'), 'utf8')).toBe(readFileSync(join(pkg, 'cloth/cloth.json'), 'utf8'))
  })
})

describe('cloth (rule 2.7; F350, F351)', () => {
  it('has the six books of the specimen sheet at the derived values', () => {
    expect(clothFor('moby-dick')).toEqual({ top: '#2b392a', bottom: '#212c21' })
    expect(clothFor('frankenstein').top).toBe('#39534f')
    expect(clothFor('pride-and-prejudice').top).toBe('#5e592f')
    expect(clothFor('odyssey').top).toBe('#493c36')
    expect(clothFor('crime-and-punishment').top).toBe('#413823')
    expect(clothFor('bible').top).toBe('#541c1c')
  })

  it('gives a book with no cover, and a reader’s own book, the default cloth', () => {
    expect(clothFor(null)).toEqual(DEFAULT_CLOTH)
    expect(clothFor('own:anything')).toEqual(DEFAULT_CLOTH)
  })

  it('has a cloth for every book in the registry that has a cover (public/covers/v2, scripts/cloth/cloth.py)', () => {
    const books = (cloth as { books: Record<string, unknown> }).books
    const covers = new Set(readdirSync(join(process.cwd(), 'public/covers/v2')).filter(file => file.endsWith('.webp')).map(file => file.replace(/(@2x)?\.webp$/, '')))
    const covered = BOOKS.map(book => book.id).filter(id => covers.has(id))
    expect(covered.length).toBeGreaterThan(50)
    expect(covered.filter(id => !books[id])).toEqual([])
  })
})

describe('the bar, the head and the pill (rules 9.1, 7.1a, 16.3)', () => {
  it('names the edition as style · year', () => {
    expect(nrEditionName({ key: 'original-en', label: 'Original (1851)' })).toBe('original · 1851')
    expect(nrEditionName({ key: 'butler', label: 'Butler (Prose, 1900)' })).toBe('Butler · 1900')
    expect(nrEditionName({ key: 'original', label: 'Original Text' })).toBe('original')
    expect(nrEditionName({ key: 'modern-en', label: 'Modern English' }, en)).toBe(en('nr.editionModern'))
  })

  it('marks Moderne dansk as AI, as Modern English is, and never an original (Anders, 30 Dec 2026)', () => {
    const modernDa = { key: 'modern-da', label: 'Moderne Dansk', language: 'da', style: 'modern' }
    const originalDa = { key: 'original-da', label: 'Original (1843)', language: 'da', style: 'original' }
    expect(nrEditionLabel({ key: 'modern-en', label: 'Modern English', style: 'modern' }, en)).toBe('Modern English · AI')
    expect(nrEditionName(modernDa, en)).toBe('Moderne dansk · AI')
    expect(nrEditionLabel(modernDa, en)).toBe('Moderne dansk · AI')
    expect(nrEditionLabel(modernDa, da)).toBe('Moderne dansk · AI')
    expect(nrEditionLabel({ key: 'modern-da', label: 'Moderne dansk' })).toBe('Moderne dansk · AI')
    // The header names both without the mark.
    expect(nrHeaderEditionName(modernDa, en)).toBe('Moderne dansk')
    expect(nrEditionLabel(originalDa, en)).toBe('Original · 1843 · Dansk')
    expect(nrEditionLabel(originalDa, en)).not.toMatch(/\bAI\b/)
    expect(nrHeaderEditionName(originalDa, en)).not.toMatch(/\bAI\b/)
  })

  it('names an added book\'s edition from its record, old and corrected (16 Dec 2026)', () => {
    // Corrected records (books/wip/added-books-new-design-20261216/content/edition-credits.json, the `pill` column).
    expect(nrEditionName({ key: 'original-en', label: 'Hapgood (1887)', translator: 'Isabel F. Hapgood', year: 1887 })).toBe('Hapgood · 1887')
    expect(nrEditionName({ key: 'original-en', label: 'Cotton/Hazlitt (1877)', translator: 'Charles Cotton, ed. W. Carew Hazlitt', year: 1877 })).toBe('Cotton/Hazlitt · 1877')
    expect(nrEditionName({ key: 'original-en', label: 'Wace & Buchheim (1883)', translator: null, year: 1883 })).toBe('Wace · 1883')
    expect(nrEditionName({ key: 'original-en', label: 'Original (1925)', translator: null, year: 1925 })).toBe('original · 1925')
    expect(nrEditionName({ key: 'original-en', label: 'Translation', translator: null, year: null })).toBe('translation')
    expect(nrEditionName({ key: 'original-en', label: 'Translation (1920)', translator: null, year: 1920 })).toBe('translation · 1920')
    // A first word that names no one: an unnamed translation, an article opening a title.
    expect(nrEditionName({ key: 'original-en', label: 'Authorized translation (1920)', year: 1920 })).toBe('translation · 1920')
    expect(nrEditionName({ key: 'original-en', label: 'The Wind in the Willows (1908)', style: 'original' })).toBe('original · 1908')
    // Names keep their letters (bug fix, 16 Dec 2026); a label makes only the first letter upper case.
    expect(nrEditionName({ key: 'original-en', label: 'McKechnie (1914)' })).toBe('McKechnie · 1914')
    expect(nrEditionLabel({ key: 'original-en', label: 'L’Estrange (1882)', translator: 'Sir Roger L’Estrange', year: 1882 })).toBe('L’Estrange · 1882')
    expect(nrEditionLabel({ key: 'original-en', label: 'Original (1925)' })).toBe('Original · 1925')
    // Records as R2 has them before the upload: the Worker's "Translated by <name>" and the work's year.
    expect(nrEditionName({ key: 'original-en', label: 'Translated by Isabel Florence Hapgood', translator: 'Isabel Florence Hapgood', year: 1880 })).toBe('Hapgood')
    expect(nrEditionName({ key: 'original-en', label: 'Translated by Benjamin Jowett', translator: 'Benjamin Jowett', year: -353 })).toBe('Jowett')
    expect(nrEditionName({ key: 'original-en', label: 'Translated by R. Farquharson (Robert Farquharson) Sharp', translator: 'R. Farquharson (Robert Farquharson) Sharp', year: 1923 })).toBe('Sharp')
    expect(nrEditionName({ key: 'original-en', label: "Translated by Roger, Sir L'Estrange", translator: "Roger, Sir L'Estrange", year: 60 })).toBe("L'Estrange")
    expect(nrEditionName({ key: 'original-en', label: 'Translated by Henry Wace, C. A. Buchheim', translator: 'Henry Wace, C. A. Buchheim' })).toBe('Wace')
    // Only "Translated by X", no translator field: the name in the label.
    expect(nrEditionName({ key: 'original-en', label: 'Translated by Charles Cotton' })).toBe('Cotton')
    expect(nrEditionName({ key: 'original-en', label: 'Original', translator: null, year: 1740 })).toBe('original · 1740')
    expect(nrEditionName({ key: 'original-en', label: 'Original', translator: null, year: null })).toBe('original')
    expect(nrEditionName({ key: 'original-en', label: 'Original', year: -400 })).toBe('original')
  })

  it('names every registry edition by its label: a name as spelled, a common word in lower case', () => {
    // The record fallbacks apply to "Translated by …" and a bare "Original" only; no curated label is either.
    for (const book of BOOKS) for (const edition of book.editions) {
      // Tinct's AI modernisations carry the AI mark instead (Anders, 30 Dec 2026: Moderne dansk as Modern English).
      if (edition.style === 'modern') {
        expect(nrEditionName(edition, en), `${book.id} ${edition.key}`).toMatch(/ · AI$/)
        continue
      }
      const label = edition.label.trim()
      const first = label.split(/[\s(,]+/)[0]
      const word = /^(the|a|an|il|lo|la|le|les|el|der|die|das)$/i.test(first) ? edition.style : first
      const style = /^(original|translation|verse|prose|modern|moderne)$/i.test(word) ? word.toLowerCase() : word
      const year = label.match(/\b(\d{3,4})\b/g)?.at(-1)
      expect(nrEditionName(edition), `${book.id} ${edition.key}`).toBe(year ? `${style} · ${year}` : style)
    }
  })

  it('splits a chapter title into its head lines and its pill', () => {
    expect(chapterParts('Chapter 1. In which Phileas Fogg meets Mr. Fix')).toEqual({ unit: 'Chapter 1', name: 'In which Phileas Fogg meets Mr. Fix', number: '1' })
    expect(chapterParts('Mr. Fix').name).toBeNull()
    expect(chapterParts('Chapter 1 — Loomings')).toEqual({ unit: 'Chapter 1', name: 'Loomings', number: '1' })
    expect(chapterHeadLines('Chapter 1 — Loomings')).toEqual({ unit: 'Chapter 1.', name: 'Loomings.' })
    expect(phonePillLabel('Chapter 1 — Loomings')).toEqual({ number: '1', name: 'Loomings' })
  })

  it('uses the unit alone where the chapter name is a long argument', () => {
    const argument = 'Book 17 — Telemachus and his mother meet—Ulysses and Eumaeus come down to the town'
    expect(argument.length - 'Book 17 — '.length).toBeGreaterThan(ARGUMENT_CHARS)
    expect(headerChapterLabel(argument)).toBe('Book 17')
    expect(runningHeadName(argument)).toBe('Book 17')
    expect(headerChapterLabel('Chapter 1 — Loomings')).toBe('Chapter 1 — Loomings')
    // A play's scene by its unit alone, as F177 draws it (Q-S7-44); other names-only units keep the whole name.
    expect(headerChapterLabel('Act 1, Scene 1 — Elsinore. A Platform Before the Castle')).toBe('Act 1, Scene 1')
    expect(headerChapterLabel('Epilogue — The Drama’s Done')).toBe('Epilogue — The Drama’s Done')
    expect(runningHeadName('Chapter 1 — Loomings')).toBe('Loomings')
  })
})

describe('the foot line (rules 5.8, 7.3)', () => {
  const numbers: NrFootNumbers = { mode: 'chapter', page: 1, pages: 20, chapterPercent: 0, bookPage: 3, bookPages: 1314, bookPercent: 0, chapterTitle: 'Chapter 1 — Loomings' }
  const plain = (value: number) => String(value)

  it('says "page 1 of 20 · 0% of chapter" on the phone and "0% of chapter" under the book', () => {
    expect(phoneFootText(numbers, en, plain)).toBe('page 1 of 20 · 0% of chapter')
    expect(desktopFootText(numbers, en)).toBe('0% of chapter')
  })

  it('has a Danish line too (owner ruling, Q-001)', () => {
    expect(phoneFootText(numbers, da, plain)).toBe('side 1 af 20 · 0 % af kapitlet')
  })

  it('takes the pinned numbers over the reader’s own', () => {
    expect(pinnedFoot(numbers, { page: 20, pages: 20, chapterPercent: 100 })).toMatchObject({ page: 20, pages: 20, chapterPercent: 100 })
    expect(pinnedFoot(numbers, null)).toBe(numbers)
  })
})

describe('the display pin (STATE-PAGE.md § 2)', () => {
  afterEach(() => { delete (globalThis as { __nrDisplayPin?: unknown }).__nrDisplayPin })

  it('is absent unless the state page sets it', () => {
    expect(nrDisplayPin()).toBeNull()
  })

  it('reads what the state page sets', () => {
    (globalThis as { __nrDisplayPin?: unknown }).__nrDisplayPin = { folio: 11 }
    expect(nrDisplayPin()).toEqual({ folio: 11 })
  })
})

describe('book progress for the page stacks (owner round 1, item 1)', () => {
  afterEach(() => { delete (globalThis as { __nrDisplayPin?: unknown }).__nrDisplayPin })

  it('runs from 0 on the first page to 1 on the last, in steps of 1/26', () => {
    expect(bookStackProgress(1, 500)).toBe(0)
    expect(bookStackProgress(500, 500)).toBe(1)
    expect(Math.round(bookStackProgress(250, 500) * BOOK_STACK_STEPS)).toBe(13)
    for (const page of [2, 37, 123, 401]) {
      const steps = bookStackProgress(page, 500) * BOOK_STACK_STEPS
      expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-9)
    }
  })

  it('changes at most 26 times over a whole book, so the board is rarely painted again', () => {
    const values = new Set(Array.from({ length: 900 }, (_, index) => bookStackProgress(index + 1, 900)))
    expect(values.size).toBe(BOOK_STACK_STEPS + 1)
  })

  it('is 0 for a book of one page or unknown length, and stays inside 0…1', () => {
    expect(bookStackProgress(1, 1)).toBe(0)
    expect(bookStackProgress(1, 0)).toBe(0)
    expect(bookStackProgress(9, 4)).toBe(1)
    expect(bookStackProgress(Number.NaN, 10)).toBe(0)
  })

  it('takes the state page’s pinned book percentage', () => {
    (globalThis as { __nrDisplayPin?: unknown }).__nrDisplayPin = { bookPercent: 50 }
    expect(bookStackProgress(1, 500)).toBe(.5)
  })
})

describe('Danish chapter labels', () => {
  it('localizes numbered units without rewriting the book text', () => {
    expect(localizedUnit('Chapter 35 — Kloge Else', 'da')).toBe('Kapitel 35 — Kloge Else')
    expect(localizedUnit('Grimms eventyr · Chapter 35', 'da')).toBe('Grimms eventyr · Kapitel 35')
    expect(localizedUnit('A Book of Stories', 'da')).toBe('A Book of Stories')
    expect(localizedUnit('Chapter 35 — Kloge Else', 'en')).toBe('Chapter 35 — Kloge Else')
  })
})
