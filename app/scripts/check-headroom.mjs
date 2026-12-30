#!/usr/bin/env node
// Release pre-flight: fail before a deploy when one full acceptance would not fit in what is left today of a cap
// Tinct's own checks run into (deploy.yml `gate`; the math is scripts/lib/checkHeadroom.mjs).
//
//   XAI_API_KEY=… node scripts/check-headroom.mjs [--origin https://tinct.app] [--voice-qa]
//
// Reads today's counters from GET <origin>/api/release/check-pools (counters only, signed like the release warm-up)
// and the limits from this checkout. Exit 1 names the cap without headroom. When the counters cannot be read
// because the Worker is down or does not have the endpoint yet, it warns and checks the static limits only, so a
// fix for a broken production can still ship; a refused signature (403) fails, as the pre-flight would be blind.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { releaseWarmSignature } from '../src/narration/narrationReleaseAuth.ts'
import { evaluateHeadroom, formatHeadroom, readLimits } from './lib/checkHeadroom.mjs'
import { checkHeaders } from './lib/internalTraffic.cjs'

const app = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const option = name => { const at = args.indexOf(name); return at >= 0 ? args[at + 1] : undefined }
const origin = (option('--origin') || process.env.TINCT_ORIGIN || 'https://tinct.app').replace(/\/+$/, '')
const voiceQa = args.includes('--voice-qa')
const CHECK_POOLS_PATH = '/api/release/check-pools'

const sources = Object.fromEntries(['src/worker/lib/listenTrial.ts', 'src/worker/lib/talkTrial.ts', 'src/worker/lib/aiUsage.ts',
  'src/worker/routes/narration.ts', 'wrangler.jsonc', 'scripts/check-inline-audio-loading.mjs']
  .map(file => [file, fs.readFileSync(path.join(app, file), 'utf8')]))
const limits = readLimits(sources)

async function readUsage() {
  const key = process.env.XAI_API_KEY
  if (!key) {
    console.log('::error::XAI_API_KEY is not set, so today\'s check pools cannot be read. Give the step the XAI_API_KEY Actions secret.')
    process.exit(1)
  }
  let lastProblem = ''
  for (let attempt = 1; attempt <= 3; attempt++) {
    const timestamp = String(Date.now())
    const signature = await releaseWarmSignature(key, 'GET', CHECK_POOLS_PATH, timestamp, '')
    try {
      const response = await fetch(origin + CHECK_POOLS_PATH, {
        headers: checkHeaders({ 'x-narration-release-time': timestamp, 'x-narration-release-signature': signature }),
        signal: AbortSignal.timeout(15_000),
      })
      if (response.status === 403) {
        console.log(`::error::${origin}${CHECK_POOLS_PATH} refused the release signature (403): the XAI_API_KEY Actions secret no longer matches the Worker secret. Update the Actions secret.`)
        process.exit(1)
      }
      if (response.status === 404) {
        console.log(`::warning::${origin} does not serve ${CHECK_POOLS_PATH} yet (it ships with the release that adds it); today's usage is unknown, so only the static limits are checked.`)
        return null
      }
      if (response.ok) {
        const body = await response.json()
        if (typeof body?.listen?.used === 'number' && typeof body?.talk?.used === 'number' && typeof body?.guestAi?.usedMicros === 'number') return body
        lastProblem = 'an unexpected answer'
      } else lastProblem = `HTTP ${response.status}`
    } catch (error) {
      lastProblem = error instanceof Error ? error.name : 'a network error'
    }
    await new Promise(resolve => setTimeout(resolve, 3000 * attempt))
  }
  console.log(`::warning::Could not read today's check pools from ${origin} (${lastProblem}, 3 tries); only the static limits are checked.`)
  return null
}

const usage = await readUsage()
const rows = evaluateHeadroom({ limits, usage, voiceQa })
const { summary, errors } = formatHeadroom(rows, { origin, day: usage?.day })
console.log(summary)
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n\n')
for (const line of errors) console.log(line)
if (errors.length) {
  console.log('Nothing was deployed. Fix the cap in this bundle (AGENTS.md, Smooth releases); never wait for the daily reset.')
  process.exit(1)
}
