import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// docs/design/reader-redesign/build/TESTS.md § 6, row S0: every custom property of the package's
// tokens/tokens.css exists in the app's new-reader CSS with the same value, per theme.

const repo = resolve(__dirname, '../../../..')
const packageTokens = resolve(repo, 'docs/design/reader-redesign/tokens/tokens.css')
const appTokens = resolve(__dirname, 'tokens.css')

type Blocks = Map<string, Map<string, string>>

function tokenBlocks(css: string): Blocks {
  const blocks: Blocks = new Map()
  const code = css.replace(/\/\*[\s\S]*?\*\//g, '')
  for (const match of code.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = match[1].trim().replace(/\s+/g, ' ')
    const props = blocks.get(selector) ?? new Map<string, string>()
    for (const declaration of match[2].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
      props.set(declaration[1], declaration[2].trim().replace(/\s+/g, ' '))
    }
    blocks.set(selector, props)
  }
  return blocks
}

describe('the new reader’s tokens', () => {
  const expected = tokenBlocks(readFileSync(packageTokens, 'utf8'))
  const actual = tokenBlocks(readFileSync(appTokens, 'utf8'))

  it('reads the package file: Book, Light, White, Dark and e-ink', () => {
    expect([...expected.keys()]).toEqual([
      '[data-new-reader="1"]',
      '[data-new-reader="1"][data-theme="light"]',
      '[data-new-reader="1"][data-theme="white"]',
      '[data-new-reader="1"][data-theme="dark"]',
      '[data-new-reader="1"][data-eink="true"]',
    ])
    expect(expected.get('[data-new-reader="1"]')!.size).toBeGreaterThan(150)
  })

  for (const [selector, props] of tokenBlocks(readFileSync(packageTokens, 'utf8'))) {
    it(`has every token of ${selector} with the same value`, () => {
      const got = actual.get(selector)
      expect(got, `missing block ${selector}`).toBeDefined()
      for (const [name, value] of props) expect([name, got!.get(name)]).toEqual([name, value])
    })
  }

  it('scopes every rule to the switch', () => {
    for (const selector of actual.keys()) expect(selector.startsWith('[data-new-reader="1"]')).toBe(true)
  })

  it('names fonts the reader already self-hosts', () => {
    const base = actual.get('[data-new-reader="1"]')!
    expect(base.get('--nr-font-book')).toMatch(/^'EB Garamond'/)
    expect(base.get('--nr-font-ui')).toMatch(/^system-ui/)
    const faces = readFileSync(resolve(__dirname, '../../../public/fonts/tinct-fonts.css'), 'utf8')
    expect(faces).toMatch(/font-family:\s*'EB Garamond'/)
    const readerHtml = readFileSync(resolve(__dirname, '../../../index.html'), 'utf8')
    expect(readerHtml).toMatch(/fonts\/tinct-fonts\.css/)
  })
})
