import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Speed pass (10 Dec 2026): attributes the reader flips on its root while reading (`data-nr-open` on <html> at every
 * panel open and close, `data-nr-leaf` on the reader at every phone page turn) must not restyle the whole page.
 * A selector that tests one of them and ends in a bare universal (`… > *`) makes the browser restyle every element
 * under the root (about 70 ms a panel on a throttled phone), and an inherited custom property declared on the root
 * under one of them does the same (about 90 ms a phone page turn). Name the elements instead.
 */
const HOT = ['data-nr-open', 'data-nr-leaf']

function cssFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(dir, entry.name)
    return entry.isDirectory() ? cssFiles(file) : entry.name.endsWith('.css') ? [file] : []
  })
}

function rules(css: string): Array<{ selector: string; body: string }> {
  const out: Array<{ selector: string; body: string }> = []
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const pattern = /([^{}]+)\{([^{}]*)\}/g
  for (const match of clean.matchAll(pattern)) out.push({ selector: match[1].trim(), body: match[2] })
  return out
}

describe('the new reader\'s styles keep root attribute flips cheap', () => {
  const files = cssFiles(path.resolve(__dirname))
  it('finds the stylesheets', () => expect(files.length).toBeGreaterThan(5))
  it('no selector on a hot root attribute ends in a bare universal', () => {
    const offenders = files.flatMap(file => rules(fs.readFileSync(file, 'utf8'))
      .flatMap(rule => rule.selector.split(/,(?![^(]*\))/).map(part => part.trim()))
      .filter(part => HOT.some(attr => part.includes(`[${attr}`)))
      .filter(part => /(?:^|[\s>+~(,])\*(?=\s*(?:$|[),:\[]))/.test(part))
      .map(part => `${path.basename(file)}: ${part}`))
    expect(offenders).toEqual([])
  })
  it('no custom property is declared on the reader\'s root under a hot attribute', () => {
    const offenders = files.flatMap(file => rules(fs.readFileSync(file, 'utf8'))
      .filter(rule => /--[\w-]+\s*:/.test(rule.body))
      .flatMap(rule => rule.selector.split(/,(?![^(]*\))/).map(part => part.trim()))
      .filter(part => HOT.some(attr => part.includes(`[${attr}`)) && /\.lab(?:\[[^\]]*\]|:not\([^)]*\))*$/.test(part))
      .map(part => `${path.basename(file)}: ${part}`))
    expect(offenders).toEqual([])
  })
})
