import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { NR_THEMES, nrThemeOf } from '../panels/themes'
import { registerNewlineVerseLines, resetVerseLines } from '../../labVerseLines'
import { pageWords, reversePages, SHOW_THROUGH_ALPHA, type NrThrough } from './showThrough'

// Owner feedback 18 Dec 2026: three themes, the paper stock, show-through on the two-page spread.

const css = (file: string) => readFileSync(resolve(__dirname, '..', file), 'utf8')

describe('the three themes', () => {
  it('are White, Paper and Dark, in that order', () => {
    expect(NR_THEMES.map(t => [t.theme, t.name])).toEqual([['white', 'sheet.themeWhite'], ['book', 'sheet.themePaper'], ['dark', 'sheet.themeDark']])
  })
  it('read every stored theme as the nearest of the three', () => {
    expect(nrThemeOf('light', false)).toBe('white')
    expect(nrThemeOf('white', false)).toBe('white')
    expect(nrThemeOf('book', true)).toBe('book')
    expect(nrThemeOf('dark', false)).toBe('dark')
    expect(nrThemeOf('system', false)).toBe('white')
    expect(nrThemeOf('system', true)).toBe('dark')
  })
  it('give a stored Light and a stored White the same tokens', () => {
    const tokens = css('tokens.css')
    const block = (theme: string) => { const at = tokens.indexOf(`[data-new-reader="1"][data-theme="${theme}"] {`); return tokens.slice(tokens.indexOf('{', at), tokens.indexOf('}', at)) }
    expect(block('white')).toBe(block('light'))
    expect(block('light')).toContain('--nr-paper: #f7f7f5;')
    // neutral: no cream left in White's surfaces
    for (const [, hex] of block('white').matchAll(/--nr-(?:paper|room-spread|room-margin|card|sheet|panel|bar): #([0-9a-f]{6});/g)) {
      const [r, g, b] = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16))
      expect([hex, Math.max(r, g, b) - Math.min(r, g, b) <= 2]).toEqual([hex, true])
    }
  })
  it('keep Dark greyscale, its highlight inks aside', () => {
    const tokens = css('tokens.css')
    const at = tokens.indexOf('[data-new-reader="1"][data-theme="dark"] {')
    const dark = tokens.slice(at, tokens.indexOf('}', at)).split('\n').filter(line => !line.includes('--nr-hl-')).map(line => line.split('/*')[0])
    for (const line of dark) {
      for (const [, hex] of line.matchAll(/#([0-9a-f]{6})\b/gi)) expect([line.trim(), new Set([hex.slice(0, 2), hex.slice(2, 4), hex.slice(4, 6)]).size]).toEqual([line.trim(), 1])
      for (const [, r, g, b] of line.matchAll(/rgba?\((\d+),\s*(\d+),\s*(\d+)/g)) expect([line.trim(), new Set([r, g, b]).size]).toEqual([line.trim(), 1])
    }
  })
})

describe('the paper stock', () => {
  const lazy = css('realism/paper.lazy.css')
  it('is drawn by rules that wait for the settled reader, in a sheet that is no part of the first page', () => {
    expect(css('newReaderStyles.ts')).not.toContain('paper.lazy')
    expect(css('realism/paperStock.ts')).toContain("import './paper.lazy.css'")
    for (const rule of lazy.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{[^{}]*paper-grain[^{}]*\}/g)) expect(rule[1]).toContain('[data-nr-settled="true"]')
    expect(css('realism/styles.css')).not.toMatch(/paper-grain[\w-]*\.webp'/)
  })
  it('gives White the neutral tile and Paper the warm one, and none to Dark or e-ink', () => {
    expect(lazy).toMatch(/:is\(\[data-theme="light"\], \[data-theme="white"\]\):not\(\[data-eink="true"\]\) \{\s*--nr-paper-lift: #[0-9a-f]{6};\s*--nr-paper-grain: url\('\.\/paper-grain-white\.webp'\);/)
    expect(lazy).toMatch(/:not\(\[data-theme="dark"\]\):not\(\[data-eink="true"\]\) \{\s*--nr-paper-lift: #[0-9a-f]{6};\s*--nr-paper-grain: url\('\.\/paper-grain-warm\.webp'\);/)
  })
})

describe('show-through', () => {
  const page = (paragraphIndex: number, from: number, to: number) => ({ paragraphIndex, from, to })
  const through = (more: Partial<NrThrough>): NrThrough => ({ pages: [page(0, 0, 3), page(0, 3, 6), page(1, 0, 2), page(1, 2, 4)], index: 0, paragraphs: ['one two three four five six', 'seven eight nine ten'], right: false, first: false, ...more })
  it('is a whisper', () => { expect(SHOW_THROUGH_ALPHA).toBe(0.045) })
  it('puts behind each page the other side of its leaf', () => {
    // pages 1 | 2 on the spread: behind the left the page before (none), behind the right the page after it
    expect(reversePages(through({ index: 0 }))).toEqual({ left: null, right: 2 })
    expect(reversePages(through({ index: 1 }))).toEqual({ left: 0, right: 3 })
    expect(reversePages(through({ index: 2 }))).toEqual({ left: 1, right: null })
    // the chapter's last page alone on the left: the right-hand page is not this chapter's
    expect(reversePages(through({ index: 3 }))).toEqual({ left: 2, right: null })
  })
  it('puts the title page behind the blank page facing chapter 1', () => {
    expect(reversePages(through({ index: 0, right: true, first: true }))).toEqual({ left: 'title', right: 1 })
    expect(reversePages(through({ index: 0, right: true, first: false }))).toEqual({ left: null, right: 1 })
  })
  it('reads a page’s words from the paginator’s page', () => {
    expect(pageWords(page(0, 3, 6), through({}).paragraphs)).toEqual([['four', 'five', 'six']])
    expect(pageWords({ paragraphIndex: 0, from: 3, to: 6, segments: [page(0, 3, 6), page(1, 0, 2)] }, through({}).paragraphs)).toEqual([['four', 'five', 'six'], ['seven', 'eight']])
    expect(pageWords(undefined, [])).toEqual([])
  })

  it('prints verse line by line', () => {
    const verse = 'One two three\nfour five\nsix seven eight'
    registerNewlineVerseLines([verse])
    const lines = pageWords({ paragraphIndex: 0, from: 1, to: 6 } as Parameters<typeof pageWords>[0], [verse])
    expect(lines.map(line => line.join(' '))).toEqual(['two three', 'four five', 'six'])
    expect(lines.every(line => line.verse)).toBe(true)
    resetVerseLines()
  })
})
