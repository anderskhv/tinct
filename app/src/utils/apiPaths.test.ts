/**
 * Every call to Tinct's API from app code goes through apiUrl() (src/utils/apiUrl.ts, or the
 * one-line copy in the /lab scripts that cannot import it). On the website it returns the path
 * unchanged; inside the native apps the pages are local files, so a bare `/api/…` would ask the
 * app itself instead of tinct.app.
 *
 * This fails on a `/api/` string written anywhere in client code unless it is passed straight
 * to apiUrl(), and on a route constant (FOO_ROUTE, FOO_PATH, FOO_URL) handed straight to fetch.
 * A line that is not a call (a route name, a comparison, a website-only page) says why with an
 * `api-path-ok:` comment on that line or the line above.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const APP = join(__dirname, '..', '..')

/** Server code (the Worker) and tests may name /api/ paths freely. */
const SKIP = [
  /^src\/worker\//,
  /^src\/worker\.ts$/,
  /^src\/test\//,
  /\.(test|spec)\.[cm]?[jt]sx?$/,
  /^public\/lab\/.*\/vendor\//,
  // Text the Worker serves (llms-full.txt), naming /api/ in its robots policy.
  /^src\/seo\/llmsFull\.ts$/,
  // The website's scripted demo (/lab/try) answers its own /api/ requests; it is not in the apps.
  /^public\/lab\/try\//,
]

function files(dir: string, exts: RegExp): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) out.push(...files(full, exts))
    else if (exts.test(name)) out.push(full)
  }
  return out
}

const LITERAL = /['"`]\/api\//g
/** Constants named for an /api/ path anywhere in app code (`FOO_ROUTE = '/api/foo'`). */
const ROUTE_CONSTANT = /\b([A-Z][A-Z0-9_]*)\s*=\s*['"`]\/api\//g
const FETCH_CALL = /\b(?:fetch|fetchImpl|fetcher|sendBeacon)\(\s*([A-Z][A-Z0-9_]*)\b/g

/** Whether `before` ends inside an open apiUrl( … call. */
function insideApiUrl(before: string): boolean {
  const at = before.lastIndexOf('apiUrl(')
  if (at < 0) return false
  const rest = before.slice(at + 'apiUrl('.length)
  return (rest.match(/\(/g)?.length ?? 0) >= (rest.match(/\)/g)?.length ?? 0)
}

/** The bare `/api/` uses in one file's text, as "line: text". `routes`: constants that hold /api/ paths. */
export function bareApiCalls(text: string, routes: ReadonlySet<string> = routeConstants(text)): string[] {
  const lines = text.split('\n')
  const found: string[] = []
  lines.forEach((line, i) => {
    const trimmed = line.trim()
    if (/^(\/\/|\*|\/\*)/.test(trimmed)) return
    if (line.includes('api-path-ok') || (lines[i - 1] ?? '').includes('api-path-ok')) return
    for (const match of line.matchAll(LITERAL)) {
      const before = line.slice(0, match.index)
      if (insideApiUrl(before)) continue
      // Inside a trailing comment on the same line.
      if (/(^|[^:])\/\/[^'"`]*$/.test(before)) continue
      found.push(`${i + 1}: ${trimmed.slice(0, 160)}`)
      return
    }
    for (const call of line.matchAll(FETCH_CALL)) {
      if (routes.has(call[1])) { found.push(`${i + 1}: ${trimmed.slice(0, 160)}`); return }
    }
  })
  return found
}

export function routeConstants(text: string): Set<string> {
  return new Set([...text.matchAll(ROUTE_CONSTANT)].map(match => match[1]))
}

describe('API paths in app code', () => {
  it('flags a bare call and passes a routed one', () => {
    expect(bareApiCalls("await fetch('/api/chat', init)")).toHaveLength(1)
    expect(bareApiCalls('await fetch(`/api/user-books/${id}`)')).toHaveLength(1)
    expect(bareApiCalls('await fetchImpl(CATCH_UP_ROUTE, init)', new Set(['CATCH_UP_ROUTE']))).toHaveLength(1)
    expect(bareApiCalls('await fetch(CATALOGUE_URL)', new Set(['CATCH_UP_ROUTE']))).toHaveLength(0)
    expect(bareApiCalls("fetch(apiUrl(token ? '/api/chat' : '/api/lab-chat'), init)")).toHaveLength(0)
    expect(bareApiCalls("await fetch(apiUrl('/api/chat'), init)")).toHaveLength(0)
    expect(bareApiCalls('await fetchImpl(apiUrl(CATCH_UP_ROUTE), init)')).toHaveLength(0)
    expect(bareApiCalls(" * calls `/api/chat` when signed in")).toHaveLength(0)
    expect(bareApiCalls("export const ROUTE = '/api/x' // api-path-ok: route name")).toHaveLength(0)
  })

  it('every /api/ call in src and public/lab goes through apiUrl()', () => {
    const all = [
      ...files(join(APP, 'src'), /\.(ts|tsx)$/),
      ...files(join(APP, 'public', 'lab'), /\.(js|mjs|html)$/),
    ]
    const sources = all
      .map(file => ({ rel: relative(APP, file).split('\\').join('/'), text: readFileSync(file, 'utf8') }))
      .filter(({ rel }) => !SKIP.some(pattern => pattern.test(rel)))
    const routes = new Set(sources.flatMap(({ text }) => [...routeConstants(text)]))
    const offenders: string[] = []
    for (const { rel, text } of sources) {
      for (const hit of bareApiCalls(text, routes)) offenders.push(`${rel}:${hit}`)
    }
    expect(offenders).toEqual([])
  })
})
