import { describe, expect, it } from 'vitest'
import { READER_COPY, readerNumber, readerText, type ReaderCopyKey } from './readerCopy'
import { LANGUAGES } from './languages'
import { LAB_AI_SETTINGS_LABEL, LAB_NOTEBOOK_LABEL, LAB_READING_ANGLE_LABEL, LAB_SETTINGS_GROUPS, labSuperMenuLabel } from '../lab/labSuperMenu'
import { LAB_FONT_PICKER_GROUPS, LAB_V2_SHEET_TITLES, LAB_V2_THEMES, labV2SheetTitle } from '../lab/labV2Sheet'
import { PHONE_CARD_NAMES, phoneCardName } from '../lab/marginPhone/LabPhoneCards'
import { PHONE_MORE_ROWS } from '../lab/marginPhone/LabPhoneBar'
import { DESK_MORE_ROWS } from '../components/reader/SelectionDeskBar'
import { HIGHLIGHT_COLORS } from '../types'
import { labReaderProgressLabel } from '../lab/labPrefs'

const keys = Object.keys(READER_COPY) as ReaderCopyKey[]

describe('the reader’s copy table (Danish step 2, Anders 3 Dec 2026)', () => {
  it('has an English and a Danish word for every row, and no column for a language Tinct does not have', () => {
    const codes = new Set<string>(LANGUAGES.map(language => language.code))
    for (const key of keys) {
      const row = READER_COPY[key] as Record<string, string>
      expect(row.en.trim(), key).not.toBe('')
      expect(row.da?.trim(), key).toBeTruthy()
      for (const code of Object.keys(row)) expect(codes.has(code), `${key}.${code}`).toBe(true)
    }
  })

  it('keeps every {name} of the English in the Danish', () => {
    const names = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map(match => match[1]).filter((name, index, all) => all.indexOf(name) === index).sort()
    for (const key of keys) {
      const row = READER_COPY[key] as { en: string; da: string }
      expect(names(row.da), key).toEqual(names(row.en))
    }
  })

  it('writes Danish in sentence case, with no word in capitals', () => {
    for (const key of keys) {
      const da = (READER_COPY[key] as { da: string }).da
      expect(da.replace(/\b(?:PDF|AI)\b/g, ''), key).not.toMatch(/\b[A-ZÆØÅ]{3,}\b/)
    }
  })

  it('fills its names, and falls back to English for a row with no word in the language', () => {
    expect(readerText('en', 'top.backTo', { place: 'Klassikere på nudansk' })).toBe('Back to Klassikere på nudansk')
    expect(readerText('da', 'top.backTo', { place: 'Klassikere på nudansk' })).toBe('Tilbage til Klassikere på nudansk')
    expect(readerText('da', 'card.backTo')).toBe('Tilbage til {name}')
  })

  it('writes page numbers as each language does', () => {
    expect(readerNumber('en', 1891)).toBe('1,891')
    expect(readerNumber('da', 1891)).toBe('1.891')
  })
})

describe('its English column is the words the reader shows today', () => {
  it('the t menu’s rows and the sheets’ titles', () => {
    for (const group of LAB_SETTINGS_GROUPS) expect(labSuperMenuLabel(group.id)).toBe(group.label)
    expect(labSuperMenuLabel('notebook')).toBe(LAB_NOTEBOOK_LABEL)
    expect(labSuperMenuLabel('ai')).toBe(LAB_AI_SETTINGS_LABEL)
    expect(labSuperMenuLabel('angle')).toBe(LAB_READING_ANGLE_LABEL)
    for (const layer of Object.keys(LAB_V2_SHEET_TITLES) as Array<keyof typeof LAB_V2_SHEET_TITLES>) {
      expect(labV2SheetTitle(layer)).toBe(LAB_V2_SHEET_TITLES[layer])
    }
    // The language row's page is in the menu's language, as every other (Anders, 28 Dec 2026).
    expect(labV2SheetTitle('language')).toBe('Language')
    expect(labV2SheetTitle('language', 'da')).toBe('Sprog')
    expect(labV2SheetTitle('reading', 'da')).toBe('Udseende')
  })

  it('the selection bar, its ••• rows, the highlight colours and the cards’ names', () => {
    expect(readerText('en', 'bar.ask')).toBe('Ask')
    expect(readerText('en', 'bar.explain')).toBe('Explain')
    expect(readerText('en', 'bar.simplify')).toBe('Simplify')
    for (const [id, name] of PHONE_MORE_ROWS) expect(readerText('en', `more.${id}` as ReaderCopyKey)).toBe(name)
    for (const [id, [name, hint]] of Object.entries(DESK_MORE_ROWS)) {
      expect(readerText('en', `more.${id}` as ReaderCopyKey)).toBe(name)
      expect(readerText('en', `more.${id}Hint` as ReaderCopyKey)).toBe(hint)
    }
    for (const color of HIGHLIGHT_COLORS) expect(readerText('en', `color.${color.key}`)).toBe(color.label)
    for (const [kind, name] of Object.entries(PHONE_CARD_NAMES)) expect(phoneCardName(kind as keyof typeof PHONE_CARD_NAMES)).toBe(name)
    for (const { theme, label } of LAB_V2_THEMES) expect(readerText('en', `sheet.theme${theme.charAt(0).toUpperCase()}${theme.slice(1)}` as ReaderCopyKey)).toBe(label)
    expect(LAB_FONT_PICKER_GROUPS.map(group => group.label)).toEqual([readerText('en', 'sheet.readingFont'), readerText('en', 'sheet.accessibility')])
  })
})

describe('the foot line', () => {
  const input = { currentPage: 3, totalPages: 20, chapterPercent: 15, chapterNumber: 2, chapterWordCounts: [{ number: 1, wordCount: 3000 }, { number: 2, wordCount: 3000 }], wordsPerPage: null }
  it('is byte for byte the English it was', () => {
    expect(labReaderProgressLabel({ ...input, mode: 'chapter' })).toBe('3 / 20 of chapter · 15%')
    expect(labReaderProgressLabel({ ...input, mode: 'book' })).toBe('57% of book')
    expect(labReaderProgressLabel({ ...input, mode: 'book', wordsPerPage: 150 })).toMatch(/^\d[\d,]* \/ \d[\d,]* of book · \d+%$/)
  })
  it('in Danish', () => {
    expect(labReaderProgressLabel({ ...input, mode: 'chapter', lang: 'da' })).toBe('3 / 20 i kapitlet · 15 %')
    expect(labReaderProgressLabel({ ...input, mode: 'book', lang: 'da' })).toBe('57 % af bogen')
    expect(labReaderProgressLabel({ ...input, mode: 'book', wordsPerPage: 150, lang: 'da' })).toMatch(/^\d[\d.]* \/ \d[\d.]* i bogen · \d+ %$/)
  })
})
