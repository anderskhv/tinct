// Readable links for books readers added (Anders, 9 Dec 2026): gives every added book that has no
// slug yet its /read/<slug>, made from its catalogue title (src/worker/lib/publicBookSlugs.ts).
//
//   node scripts/backfill-public-book-slugs.mjs                 dry run (the default): what a run would do
//   TINCT_ADMIN_TOKEN=… node scripts/backfill-public-book-slugs.mjs            dry run, worked out by the Worker
//   TINCT_ADMIN_TOKEN=… node scripts/backfill-public-book-slugs.mjs --apply    write the slugs
//   node scripts/backfill-public-book-slugs.mjs --index saved-index.json       dry run from a saved index, no network
//
// The run itself happens in the Worker (POST /api/admin/public-book-slugs, site admins only), where
// the records are: every write is conditional, a book that has a slug keeps it, and a run cut short
// takes up its own pointers again, so it is safe to run twice. Without a token, the dry run reads
// the public index (GET /api/public-books) and plans the same way here; it cannot see slug pointers
// that no record names (only a cut-short run leaves those), so the Worker's dry run is the exact one.
// TINCT_ORIGIN picks the deployment (default https://tinct.app). Nothing here reads reader data.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { checkFetch } from './lib/internalTraffic.cjs'
import { RESERVED_READ_SLUGS, planPublicBookSlugs } from '../public/lab/public-books.js'

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const flag = name => args.includes(`--${name}`)
const option = name => { const at = args.indexOf(`--${name}`); return at >= 0 ? args[at + 1] : undefined }
const apply = flag('apply')
const origin = (option('origin') || process.env.TINCT_ORIGIN || 'https://tinct.app').replace(/\/$/, '')
const token = process.env.TINCT_ADMIN_TOKEN || ''
const indexFile = option('index')

/** The registry's /read/ slugs (src/worker/lib/publicBookSlugs.ts REGISTRY_SLUGS), read from the same sources. */
async function registrySlugs() {
  const { ALL_BOOKS } = await import(pathToFileURL(path.join(APP, 'src/data/bookRegistry.ts')).href)
  const { GENERATED_BOOK_META } = await import(pathToFileURL(path.join(APP, 'src/data/bookMetaGenerated.ts')).href)
  const holds = JSON.parse(fs.readFileSync(path.join(APP, 'src/data/editionAvailability.json'), 'utf8')).editions || {}
  return new Set([...ALL_BOOKS.map(book => book.id), ...Object.keys(GENERATED_BOOK_META), ...Object.keys(holds).map(identity => identity.split('/')[0]), ...RESERVED_READ_SLUGS])
}

function print(result, source) {
  const rows = result.books || []
  const count = status => rows.filter(row => row.status === status).length
  console.log(`${result.apply ? 'Applied' : 'Dry run'} (${source}): ${rows.length} added books`)
  for (const row of rows) console.log(`  ${row.status.padEnd(8)} ${row.id.padEnd(28)} ${row.slug ? `/read/${row.slug}` : '(none)'}  ${row.title}`)
  const changed = result.apply ? count('assigned') : count('new')
  console.log(`${result.apply ? 'Assigned' : 'Would assign'} ${changed}, kept ${count('kept')}${count('failed') ? `, failed ${count('failed')}` : ''}${count('none') ? `, no free slug ${count('none')}` : ''}.`)
  return count('failed') || count('none') ? 1 : 0
}

async function main() {
  if (apply && !token) { console.error('--apply needs TINCT_ADMIN_TOKEN (a site admin\'s access token).'); return 2 }
  if (apply && indexFile) { console.error('--apply runs in the Worker; it does not take --index.'); return 2 }
  if (token && !indexFile) {
    const response = await checkFetch(`${origin}/api/admin/public-book-slugs`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ apply }),
    })
    if (!response.ok) { console.error(`The Worker answered HTTP ${response.status}.`); return 1 }
    return print(await response.json(), `${origin}, the Worker`)
  }
  let index
  if (indexFile) index = JSON.parse(fs.readFileSync(indexFile, 'utf8'))
  else {
    const response = await checkFetch(`${origin}/api/public-books`, { cache: 'no-store' })
    if (!response.ok) { console.error(`The index answered HTTP ${response.status}.`); return 1 }
    index = await response.json()
  }
  const registry = await registrySlugs()
  const books = planPublicBookSlugs(index.books || [], [...registry].map(slug => [slug, '']))
  return print({ apply: false, books }, indexFile ? `index file ${indexFile}` : `${origin}, the public index`)
}

process.exitCode = await main()
