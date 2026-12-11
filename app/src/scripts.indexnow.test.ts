import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'
import worker from './worker'

const require = createRequire(import.meta.url)
const { parseArgs, sitemapState, chooseUrls, listedUrls, chunks, MAX_BATCH } = require('../scripts/submit-indexnow.cjs') as {
  parseArgs(argv: string[]): Record<string, unknown>
  sitemapState(xml: string, origin: string): Record<string, string>
  chooseUrls(state: Record<string, string>, options?: { all?: boolean; previous?: Record<string, string> | null; date?: string; hashes?: Record<string, { hash: string }> | null; previousHashes?: Record<string, { hash: string }> | null }): string[]
  listedUrls(text: string, origin: string): string[]
  chunks<T>(items: T[], size: number): T[][]
  MAX_BATCH: number
}
const { readSitemapXml } = require('../scripts/lib/sitemapFiles.cjs') as { readSitemapXml(file: string): string }

const ORIGIN = 'https://tinct.app'
const xml = (entries: Array<[string, string]>) => `<urlset>${entries.map(([loc, lastmod]) => `<url>\n<loc>${loc}</loc>\n<lastmod>${lastmod}</lastmod>\n</url>`).join('')}</urlset>`

// IndexNow submits only what changed (10 Dec 2026): Bing reported "Limited crawl capacity" while every deploy resubmitted
// the whole sitemap.
describe('the IndexNow submitter (scripts/submit-indexnow.cjs)', () => {
  const state = sitemapState(xml([
    [`${ORIGIN}/`, '2026-12-01'], [`${ORIGIN}/read/odyssey`, '2026-12-10'], [`${ORIGIN}/read/odyssey/chapter-8`, '2026-12-10'],
    ['https://example.com/other', '2026-12-10'], [`${ORIGIN}/read/odyssey`, '2026-12-10'],
  ]), ORIGIN)

  it('reads each page of the origin once, with its lastmod', () => {
    expect(state).toEqual({ [`${ORIGIN}/`]: '2026-12-01', [`${ORIGIN}/read/odyssey`]: '2026-12-10', [`${ORIGIN}/read/odyssey/chapter-8`]: '2026-12-10' })
  })

  it('submits by default only the pages whose lastmod is the build day', () => {
    expect(chooseUrls(state, { date: '2026-12-10' })).toEqual([`${ORIGIN}/read/odyssey`, `${ORIGIN}/read/odyssey/chapter-8`])
    expect(chooseUrls(state, { date: '2026-12-11' })).toEqual([])
  })

  it('with the last submission\'s record, submits the pages that are new or changed since', () => {
    const previous = { [`${ORIGIN}/`]: '2026-12-01', [`${ORIGIN}/read/odyssey`]: '2026-12-02', [`${ORIGIN}/read/gone`]: '2026-11-01' }
    expect(chooseUrls(state, { previous, date: '2026-12-25' })).toEqual([`${ORIGIN}/read/odyssey`, `${ORIGIN}/read/odyssey/chapter-8`])
    expect(chooseUrls(state, { previous: { ...state } })).toEqual([])
  })

  // 10 Dec 2026: a page changed again on the day of its <lastmod> keeps that day; its content hash shows the change.
  it('with the content hashes of the last submission, also submits a page changed on the day of its lastmod', () => {
    const previous = { ...state }
    const hashes = { [`${ORIGIN}/`]: { hash: 'a' }, [`${ORIGIN}/read/odyssey`]: { hash: 'b2' }, [`${ORIGIN}/read/odyssey/chapter-8`]: { hash: 'c' } }
    const previousHashes = { [`${ORIGIN}/`]: { hash: 'a' }, [`${ORIGIN}/read/odyssey`]: { hash: 'b1' }, [`${ORIGIN}/read/odyssey/chapter-8`]: { hash: 'c' } }
    expect(chooseUrls(state, { previous, hashes, previousHashes })).toEqual([`${ORIGIN}/read/odyssey`])
    // Without either side's hashes, or for a page one side lacks, <lastmod> alone decides, as before.
    expect(chooseUrls(state, { previous, hashes })).toEqual([])
    expect(chooseUrls(state, { previous, hashes, previousHashes: { [`${ORIGIN}/`]: { hash: 'z' } } })).toEqual([`${ORIGIN}/`])
    expect(() => parseArgs(['--previous-hashes=x.json'])).toThrow()
    expect(parseArgs(['--previous=p.json', '--previous-hashes=x.json']).previousHashes).toMatch(/x\.json$/)
  })

  it('--all submits every page', () => {
    expect(chooseUrls(state, { all: true })).toEqual(Object.keys(state))
  })

  it('reads an explicit list: one URL per line, comments skipped, each once, only this origin', () => {
    expect(listedUrls(`# retired pages\n${ORIGIN}/read/odyssey/themes\n\n${ORIGIN}/read/odyssey/cast\n${ORIGIN}/read/odyssey/themes\n`, ORIGIN)).toEqual([`${ORIGIN}/read/odyssey/themes`, `${ORIGIN}/read/odyssey/cast`])
    expect(() => listedUrls('https://example.com/a\n', ORIGIN)).toThrow(/not on https:\/\/tinct\.app/)
  })

  it('never posts more than 10,000 URLs at once', () => {
    expect(MAX_BATCH).toBe(10_000)
    expect(parseArgs(['--batch-size=50000']).batchSize).toBe(10_000)
    expect(chunks(Array.from({ length: 25_000 }, (_, at) => at), MAX_BATCH).map(batch => batch.length)).toEqual([10_000, 10_000, 5_000])
  })

  it('keeps --limit and --dry-run, and refuses choices that contradict each other', () => {
    expect(parseArgs(['--limit=25', '--dry-run'])).toMatchObject({ limit: 25, dryRun: true, all: false })
    expect(parseArgs(['--all']).all).toBe(true)
    expect(() => parseArgs(['--all', '--urls-file=x.txt'])).toThrow()
    expect(() => parseArgs(['--all', '--previous=x.json'])).toThrow()
  })

  it('reads the pages out of the sitemap index\'s children', () => {
    const state = sitemapState(readSitemapXml('public/sitemap.xml'), ORIGIN)
    expect(Object.keys(state).sort()).toEqual(Object.keys(JSON.parse(readFileSync('scripts/seo/sitemap-lastmod.json', 'utf8'))).sort())
    expect(Object.values(state).every(lastmod => /^\d{4}-\d{2}-\d{2}$/.test(lastmod))).toBe(true)
  })

  it('the deploy workflow submits changed pages against the last submission\'s record', () => {
    const workflow = readFileSync('../.github/workflows/deploy.yml', 'utf8')
    expect(workflow).toContain('npm run indexnow -- --sitemap=dist/sitemap.xml --previous="$RUNNER_TEMP/indexnow-previous.json" "${hashes[@]}" --write-state="$RUNNER_TEMP/indexnow-state.json"')
    // The content hashes come from the commit the last submission was made from.
    expect(workflow).toContain('git show "$sha:app/scripts/seo/sitemap-lastmod.json" > "$RUNNER_TEMP/indexnow-previous-hashes.json"')
    expect(workflow).toContain('hashes=(--previous-hashes="$RUNNER_TEMP/indexnow-previous-hashes.json")')
    expect(workflow).toContain("--wildcards 'dist/sitemap*.xml'")
    expect(workflow).toContain('name: indexnow-state')
  })
})

// The key file IndexNow reads (https://tinct.app/{key}.txt): a static file since 10 Dec 2026, served as it is.
describe('the IndexNow key file', () => {
  const KEY = '33168f2886327b36d5285d2c6578e2ee'

  it('is committed with exactly the key', () => {
    expect(readFileSync(`public/${KEY}.txt`, 'utf8')).toBe(KEY)
  })

  it('reaches the static file: not the held-book page, a book redirect or the 404 page', async () => {
    const env = {
      ASSETS: {
        fetch: async (request: Request) => new URL(request.url).pathname === `/${KEY}.txt`
          ? new Response(KEY, { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
          : new Response('Not found', { status: 404 }),
      },
    }
    const response = await worker.fetch(new Request(`https://tinct.app/${KEY}.txt`, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)' } }), env as never, { waitUntil() {}, passThroughOnException() {} } as never)
    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toContain('text/plain')
    expect(await response.text()).toBe(KEY)
  })
})
