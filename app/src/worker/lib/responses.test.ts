import { describe, expect, it } from 'vitest'
import { corsHeaders, handleOptions, isAppOrigin } from './responses'

const at = (origin?: string, method = 'GET') =>
  new Request('https://tinct.app/api/user-books/abc', { method, headers: origin ? { origin } : {} })

// The website's answer, exactly as it was before the apps needed more (29 Dec 2026).
const WEBSITE = {
  'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Tinct-Check',
  'Access-Control-Max-Age': '86400',
}

describe('CORS for the website', () => {
  it('is unchanged for tinct.app, the workers.dev address, other origins and no origin', () => {
    expect(corsHeaders(at('https://tinct.app'))).toEqual({ 'Access-Control-Allow-Origin': 'https://tinct.app', ...WEBSITE })
    expect(corsHeaders(at('https://tinct.ahvelplund.workers.dev'))).toEqual({ 'Access-Control-Allow-Origin': 'https://tinct.ahvelplund.workers.dev', ...WEBSITE })
    expect(corsHeaders(at('https://elsewhere.example'))).toEqual({ 'Access-Control-Allow-Origin': 'https://tinct.app', ...WEBSITE })
    expect(corsHeaders(at())).toEqual({ 'Access-Control-Allow-Origin': '*', ...WEBSITE })
    expect(corsHeaders(at('http://localhost:3001'))).toEqual({ 'Access-Control-Allow-Origin': '*', ...WEBSITE })
  })

  it('never offers DELETE or PATCH to a website origin', () => {
    for (const origin of ['https://tinct.app', 'https://elsewhere.example', 'https://localhost.evil.example', 'capacitor://localhost.evil']) {
      expect(isAppOrigin(origin), origin).toBe(false)
      expect(corsHeaders(at(origin))['Access-Control-Allow-Methods'], origin).not.toMatch(/DELETE|PATCH/)
    }
  })
})

describe('CORS for the native apps', () => {
  for (const origin of ['https://localhost', 'capacitor://localhost']) {
    it(`lets ${origin} delete and rename an own book, upload one and read the share headers`, async () => {
      const headers = corsHeaders(at(origin))
      expect(headers['Access-Control-Allow-Origin']).toBe(origin)
      expect(headers['Access-Control-Allow-Methods'].split(', ').sort()).toEqual(['DELETE', 'GET', 'OPTIONS', 'PATCH', 'POST', 'PUT'])
      expect(headers['Access-Control-Allow-Headers'].split(', ')).toEqual(expect.arrayContaining(['Content-Type', 'Authorization', 'X-Tinct-Check', 'X-Book-Name', 'X-Book-Title', 'X-Book-Author', 'X-Rights-Version', 'X-Rights-At', 'X-Tinct-Retry']))
      expect(headers['Access-Control-Expose-Headers'].split(', ')).toEqual(['X-Card-Link', 'X-Card-Line', 'X-Share-Cards', 'X-File-Name', 'X-File-Url'])
      const preflight = handleOptions(at(origin, 'OPTIONS'))
      expect(preflight.status).toBe(204)
      expect(preflight.headers.get('Access-Control-Allow-Methods')).toContain('DELETE')
    })
  }
})
