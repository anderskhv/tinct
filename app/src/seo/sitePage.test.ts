import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { NOT_FOUND, PROFILE_NOT_FOUND, SHARE_NOT_FOUND, deadEndDocument } from './sitePage'

// The empty lit shelf (design audit, approved by Anders, 26 Dec 2026): an unknown address, a dead share link and a
// profile that is not there are one page.
const file = readFileSync('public/404.html', 'utf8')

describe('dead ends', () => {
  it('public/404.html is the page the Worker falls back to', () => {
    expect(file).toBe(deadEndDocument(NOT_FOUND))
  })

  it('each says what is missing, offers one way on, never Follow, and is not indexed', () => {
    for (const end of [NOT_FOUND, SHARE_NOT_FOUND, PROFILE_NOT_FOUND]) {
      const html = deadEndDocument(end)
      expect(html).toContain(`<h1>${end.title}</h1>`)
      expect(html.match(/class="site-pill"/g)).toHaveLength(1)
      expect(html).toContain('<a class="site-pill" href="/">Browse the library</a>')
      expect(html).toContain('<meta name="robots" content="noindex, noarchive">')
      expect(html).not.toMatch(/Follow|<script/)
    }
    // Only the not-found page lists the topic pages.
    expect(file).toContain('href="/modern-english"')
    expect(deadEndDocument(SHARE_NOT_FOUND)).not.toContain('site-more')
  })

  it('every picture the shared stylesheet names is in the build', () => {
    const css = readFileSync('public/lab/site/site.css', 'utf8')
    const pictures = [...css.matchAll(/url\(([^)]+)\)/g)].map(match => match[1])
    expect(pictures.length).toBeGreaterThan(5)
    for (const picture of pictures) expect(existsSync(`public/lab/site/${picture}`), picture).toBe(true)
  })
})
