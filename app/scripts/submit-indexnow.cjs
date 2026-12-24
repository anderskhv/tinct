#!/usr/bin/env node
/**
 * Submit URLs to IndexNow (Bing, and the AI search that reads Bing's index).
 *
 * By default only the pages that changed are submitted (10 Dec 2026: Bing reported "Limited crawl capacity" while every
 * deploy resubmitted the whole sitemap). "Changed" is read from the sitemap's <lastmod>, which generate-sitemap.cjs
 * moves only when a page's content hash does (scripts/seo/sitemap-lastmod.json):
 *
 *   --previous=FILE   the { url: lastmod } record of the last submission (--write-state wrote it): pages that are new
 *                     or whose <lastmod> differs are submitted. This is what the deploy workflow uses.
 *   --previous-hashes=FILE  with --previous: sitemap-lastmod.json as committed where the last submission was made.
 *                     A page whose content hash differs from it is submitted too, though its <lastmod> may not have
 *                     moved: <lastmod> is a day, so a page changed again on the day it last changed keeps it.
 *   --hashes=FILE     the current hashes to compare (default scripts/seo/sitemap-lastmod.json).
 *   (neither)         pages whose <lastmod> is today's date (UTC; --date=YYYY-MM-DD for another day).
 *   --all             every sitemap URL: a manual full run or backfill.
 *   --urls-file=FILE  exactly the URLs in FILE (one per line, # comments), instead of the sitemap: for addresses the
 *                     sitemap does not list, such as retired pages that now redirect or answer 410.
 *
 * Usage:
 *   INDEXNOW_KEY=... npm run indexnow
 *   INDEXNOW_KEY=... npm run indexnow -- --all --dry-run
 *   INDEXNOW_KEY=... npm run indexnow -- --urls-file=scripts/seo/legacy-urls.txt
 *
 * The key file must answer at https://tinct.app/{INDEXNOW_KEY}.txt (a static file in public/, or the Worker secret
 * INDEXNOW_KEY; src/worker/routes/seo.ts): it is checked before anything is posted.
 */

const fs = require('fs')
const path = require('path')
const { checkHeaders } = require('./lib/internalTraffic.cjs')
const { readSitemapXml, urlEntries } = require('./lib/sitemapFiles.cjs')

const APP_DIR = path.resolve(__dirname, '..')
const SITEMAP = path.join(APP_DIR, 'public/sitemap.xml')
const DEFAULT_ENDPOINT = 'https://api.indexnow.org/indexnow'
const DEFAULT_HOST = 'tinct.app'
const DEFAULT_ORIGIN = `https://${DEFAULT_HOST}`
const KEY_RE = /^[A-Za-z0-9-]{8,128}$/
/** IndexNow accepts at most this many URLs in one POST. */
const MAX_BATCH = 10_000

function loadEnvValue(name) {
  if (process.env[name]) return process.env[name]

  const envPath = path.join(APP_DIR, '.env')
  if (!fs.existsSync(envPath)) return ''

  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/)
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const match = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/)
    if (!match || match[1] !== name) continue
    const raw = match[2].trim()
    return raw.replace(/^(['"])([\s\S]*)\1$/, '$2')
  }

  return ''
}

function usage() {
  console.log(`Usage: INDEXNOW_KEY=... node scripts/submit-indexnow.cjs [options]

Which URLs (default: the sitemap's pages whose <lastmod> is today):
  --previous=PATH      Submit the pages that are new or changed since this { url: lastmod } record
  --all                Submit every sitemap URL (manual full run or backfill)
  --urls-file=PATH     Submit exactly the URLs in this file (one per line), not the sitemap
  --previous-hashes=PATH  With --previous: also submit pages whose content hash differs from this sitemap-lastmod.json
  --hashes=PATH        The current sitemap-lastmod.json (default: scripts/seo/sitemap-lastmod.json)
  --date=YYYY-MM-DD    The day "today" means without --previous (default: today, UTC)

Options:
  --sitemap=PATH       Sitemap or sitemap index (default: public/sitemap.xml)
  --write-state=PATH   After submitting, write the sitemap's { url: lastmod } record for the next --previous
  --endpoint=URL       IndexNow endpoint (default: ${DEFAULT_ENDPOINT})
  --host=HOST          Host in the IndexNow payload (default: ${DEFAULT_HOST})
  --origin=URL         URL origin allowed in submissions (default: ${DEFAULT_ORIGIN})
  --limit=N            Submit only the first N chosen URLs
  --batch-size=N       URLs per POST, max ${MAX_BATCH} (default: ${MAX_BATCH})
  --dry-run            Print what would be submitted without posting
  --skip-key-check     Do not preflight the live key file
  --help               Show this help
`)
}

function parseArgs(argv) {
  const args = {
    sitemap: SITEMAP,
    endpoint: DEFAULT_ENDPOINT,
    host: DEFAULT_HOST,
    origin: DEFAULT_ORIGIN,
    limit: 0,
    batchSize: MAX_BATCH,
    dryRun: false,
    skipKeyCheck: false,
    all: false,
    previous: '',
    previousHashes: '',
    hashes: path.join(APP_DIR, 'scripts/seo/sitemap-lastmod.json'),
    writeState: '',
    urlsFile: '',
    date: new Date().toISOString().slice(0, 10),
  }

  for (const arg of argv) {
    if (arg === '--help' || arg === '-h') {
      usage()
      process.exit(0)
    } else if (arg === '--dry-run') {
      args.dryRun = true
    } else if (arg === '--skip-key-check') {
      args.skipKeyCheck = true
    } else if (arg === '--all') {
      args.all = true
    } else if (arg.startsWith('--previous-hashes=')) {
      args.previousHashes = path.resolve(APP_DIR, arg.slice('--previous-hashes='.length))
    } else if (arg.startsWith('--hashes=')) {
      args.hashes = path.resolve(APP_DIR, arg.slice('--hashes='.length))
    } else if (arg.startsWith('--previous=')) {
      args.previous = path.resolve(APP_DIR, arg.slice('--previous='.length))
    } else if (arg.startsWith('--write-state=')) {
      args.writeState = path.resolve(APP_DIR, arg.slice('--write-state='.length))
    } else if (arg.startsWith('--urls-file=')) {
      args.urlsFile = path.resolve(APP_DIR, arg.slice('--urls-file='.length))
    } else if (arg.startsWith('--date=')) {
      args.date = arg.slice('--date='.length)
      if (!/^\d{4}-\d{2}-\d{2}$/.test(args.date)) throw new Error(`--date must be YYYY-MM-DD: ${args.date}`)
    } else if (arg.startsWith('--sitemap=')) {
      args.sitemap = path.resolve(APP_DIR, arg.slice('--sitemap='.length))
    } else if (arg.startsWith('--endpoint=')) {
      args.endpoint = arg.slice('--endpoint='.length)
    } else if (arg.startsWith('--host=')) {
      args.host = arg.slice('--host='.length)
    } else if (arg.startsWith('--origin=')) {
      args.origin = arg.slice('--origin='.length).replace(/\/+$/, '')
    } else if (arg.startsWith('--limit=')) {
      args.limit = Math.max(0, Number(arg.slice('--limit='.length)) || 0)
    } else if (arg.startsWith('--batch-size=')) {
      args.batchSize = Math.max(1, Math.min(MAX_BATCH, Number(arg.slice('--batch-size='.length)) || MAX_BATCH))
    } else {
      throw new Error(`Unknown argument: ${arg}`)
    }
  }
  if (args.urlsFile && (args.all || args.previous)) throw new Error('--urls-file submits its own list: do not combine it with --all or --previous')
  if (args.all && args.previous) throw new Error('--all and --previous are different choices: pass one')
  if (args.previousHashes && !args.previous) throw new Error('--previous-hashes compares with the last submission: pass --previous too')

  return args
}

const onOrigin = (url, origin) => url.startsWith(`${origin}/`) || url === origin

/** The sitemap's pages on `origin`, { url: lastmod }, in the sitemap's order and once each. */
function sitemapState(xml, origin) {
  const state = {}
  for (const { loc, lastmod } of urlEntries(xml)) if (onOrigin(loc, origin) && !(loc in state)) state[loc] = lastmod
  return state
}

/**
 * The URLs to submit from a sitemap: all of them (`all`), those new or with another <lastmod> than `previous` records
 * ({ url: lastmod }, the last submission), else those whose <lastmod> is `date`. With `hashes` and `previousHashes`
 * (sitemap-lastmod.json now and where the last submission was made, { url: { hash } }), a page whose content hash
 * moved is submitted too: a page changed twice in one day keeps its <lastmod> (10 Dec 2026).
 */
function chooseUrls(state, { all = false, previous = null, date = '', hashes = null, previousHashes = null } = {}) {
  const urls = Object.keys(state)
  if (all) return urls
  const moved = url => !!(hashes && previousHashes && hashes[url]?.hash && previousHashes[url]?.hash && hashes[url].hash !== previousHashes[url].hash)
  if (previous) return urls.filter(url => previous[url] !== state[url] || moved(url))
  return urls.filter(url => state[url] === date)
}

/** A sitemap-lastmod.json ({ url: { hash, lastmod } }), or null where it is missing or unreadable. */
function readHashes(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')) } catch { return null }
}

/** The URLs of a list file: one per line; blank lines and # comments are skipped; only `origin`'s, once each. */
function listedUrls(text, origin) {
  const urls = text.split(/\r?\n/).map(line => line.trim()).filter(line => line && !line.startsWith('#'))
  const foreign = urls.filter(url => !onOrigin(url, origin))
  if (foreign.length) throw new Error(`${foreign.length} listed URL${foreign.length === 1 ? ' is' : 's are'} not on ${origin}: ${foreign.slice(0, 3).join(', ')}`)
  return [...new Set(urls)]
}

function chunks(items, size) {
  const out = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

async function verifyKeyFile(key, keyLocation) {
  // The key file is on Tinct; the submission itself goes to IndexNow and carries no Tinct header.
  const resp = await fetch(keyLocation, {
    headers: checkHeaders({ 'User-Agent': 'Tinct IndexNow submitter' }),
  })
  if (resp.status !== 200) {
    throw new Error(`IndexNow key file returned HTTP ${resp.status}: ${keyLocation}`)
  }
  const body = (await resp.text()).trim()
  if (body !== key) {
    throw new Error(`IndexNow key file did not contain the configured key: ${keyLocation}`)
  }
}

async function submitBatch(endpoint, payload) {
  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'User-Agent': 'Tinct IndexNow submitter',
    },
    body: JSON.stringify(payload),
  })
  const text = await resp.text()
  if (!resp.ok) {
    throw new Error(`IndexNow POST failed with HTTP ${resp.status}: ${text || resp.statusText}`)
  }
  return { status: resp.status, body: text }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const key = loadEnvValue('INDEXNOW_KEY')
  if (!KEY_RE.test(key)) {
    throw new Error('INDEXNOW_KEY must be 8-128 characters and contain only letters, numbers, or hyphens.')
  }

  let urls
  let state = null
  let source
  if (args.urlsFile) {
    urls = listedUrls(fs.readFileSync(args.urlsFile, 'utf8'), args.origin)
    source = `listed in ${path.relative(APP_DIR, args.urlsFile)}`
  } else {
    state = sitemapState(readSitemapXml(args.sitemap), args.origin)
    const total = Object.keys(state).length
    if (total === 0) throw new Error(`No URLs found for ${args.origin} in ${args.sitemap}`)
    let previous = null
    if (args.previous) {
      if (fs.existsSync(args.previous)) previous = JSON.parse(fs.readFileSync(args.previous, 'utf8'))
      else console.log(`[indexnow] no record at ${path.relative(APP_DIR, args.previous)}: every URL counts as new`)
    }
    let hashes = null
    let previousHashes = null
    if (args.previousHashes) {
      previousHashes = readHashes(args.previousHashes)
      hashes = previousHashes && readHashes(args.hashes)
      if (!previousHashes || !hashes) console.log('[indexnow] no content hashes to compare: changes are read from <lastmod> alone')
    }
    urls = chooseUrls(state, { all: args.all || (!!args.previous && !previous), previous, date: args.date, hashes, previousHashes })
    source = `of ${total} in ${path.relative(APP_DIR, args.sitemap)} (${args.all ? 'all' : args.previous ? 'new or changed since the last submission' : `lastmod ${args.date}`})`
  }
  if (args.limit > 0) urls = urls.slice(0, args.limit)

  const keyLocation = `${args.origin}/${key}.txt`
  console.log(`[indexnow] ${urls.length} URL${urls.length === 1 ? '' : 's'} ${source}`)
  console.log(`[indexnow] keyLocation: ${keyLocation}`)

  if (urls.length && !args.dryRun && !args.skipKeyCheck) {
    await verifyKeyFile(key, keyLocation)
    console.log('[indexnow] key file verified')
  }

  const batches = chunks(urls, args.batchSize)
  for (let i = 0; i < batches.length; i++) {
    const payload = {
      host: args.host,
      key,
      keyLocation,
      urlList: batches[i],
    }

    if (args.dryRun) {
      console.log(`[indexnow] dry run batch ${i + 1}/${batches.length}: ${payload.urlList.length} URLs`)
      continue
    }

    const result = await submitBatch(args.endpoint, payload)
    console.log(`[indexnow] submitted batch ${i + 1}/${batches.length}: ${payload.urlList.length} URLs (HTTP ${result.status})`)
  }
  if (!urls.length) console.log('[indexnow] nothing changed: nothing submitted')

  // The record for the next run: written only once everything was accepted, so a failed run submits again. A run cut
  // short by --limit leaves the record alone, since the rest was not submitted.
  if (args.writeState && state && !args.dryRun && !args.limit) {
    fs.mkdirSync(path.dirname(args.writeState), { recursive: true })
    fs.writeFileSync(args.writeState, JSON.stringify(state))
    console.log(`[indexnow] wrote the submission record: ${path.relative(APP_DIR, args.writeState)}`)
  }
}

if (require.main === module) {
  main().catch(err => {
    console.error(`[indexnow] FAILED: ${err.message}`)
    process.exit(1)
  })
}

module.exports = { parseArgs, sitemapState, chooseUrls, listedUrls, chunks, MAX_BATCH }
