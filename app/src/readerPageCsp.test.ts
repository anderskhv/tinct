import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// The site's Content-Security-Policy (src/worker/routes/seo.ts) allows scripts from the site only: an inline script on
// the reader page is refused in production (one-shot release, 16 Dec 2026: E5's "Opening your book" line was an inline
// script, and check-byob-entry, which sends the real policy, saw it refused).
describe('the reader page and the Content-Security-Policy', () => {
  const csp = readFileSync(resolve(__dirname, 'worker/routes/seo.ts'), 'utf8').match(/'Content-Security-Policy': "([^"]+)"/)?.[1] ?? ''
  const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8')

  it('the policy refuses inline scripts', () => {
    const scriptSrc = csp.split(';').map(part => part.trim()).find(part => part.startsWith('script-src ')) ?? ''
    expect(scriptSrc).toBe("script-src 'self'")
  })

  it('index.html has no inline script', () => {
    const inline = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)].filter(([, attrs, body]) => !/\bsrc=/.test(attrs) && body.trim())
    expect(inline.map(([whole]) => whole.slice(0, 80))).toEqual([])
  })
})
