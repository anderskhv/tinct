import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'

const require = createRequire(import.meta.url)
const { fontCssTag, stampFontCss } = require('../scripts/stamp-font-css-tag.cjs') as {
  fontCssTag: (source: string | Buffer) => string
  stampFontCss: (html: string, tag: string) => string
}

describe('stamp-font-css-tag', () => {
  it('tags the fonts\' stylesheet with 10 hex of its content, a new file a new tag', () => {
    expect(fontCssTag('@font-face{}')).toMatch(/^[0-9a-f]{10}$/)
    expect(fontCssTag('@font-face{}')).not.toBe(fontCssTag('@font-face{ }'))
  })
  it('rewrites every quoted reference, an earlier tag included, and nothing else', () => {
    const html = '<link rel="stylesheet" href="/fonts/tinct-fonts.css"><link href=\'/fonts/tinct-fonts.css?v=old\'><a href="/fonts/tinct-fonts.css.map">'
    expect(stampFontCss(html, 'abcdef0123')).toBe('<link rel="stylesheet" href="/fonts/tinct-fonts.css?v=abcdef0123"><link href=\'/fonts/tinct-fonts.css?v=abcdef0123\'><a href="/fonts/tinct-fonts.css.map">')
  })
})
