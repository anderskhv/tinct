#!/usr/bin/env node
/**
 * The PDF layout labeller's evaluation on the fidelity corpus (addbooks/web/test/pdf-corpus), from app/:
 *   node scripts/pdf-layout-eval.mjs                          hand labels (pdf-corpus/labels/*.json): fidelity without and with, offline
 *   node scripts/pdf-layout-eval.mjs --only arxiv             only PDFs whose names contain "arxiv"
 *   node scripts/pdf-layout-eval.mjs --report out.json        also write the before/after table
 *   node scripts/pdf-layout-eval.mjs --live --max-usd 2       also label every corpus PDF with the real model and score it
 * --live calls the Anthropic API (ANTHROPIC_API_KEY): only in the `Claude (grant)` workflow, never in development, and
 * only with a spend cap. It runs app/src/lab/userBook/pdfLayoutCorpus.test.ts.
 */
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

const args = process.argv.slice(2)
const value = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined }
const env = { ...process.env }
if (value('--only')) env.PDF_FIDELITY_ONLY = value('--only')
if (value('--report')) env.PDF_LAYOUT_REPORT = resolve(value('--report'))
if (args.includes('--live')) {
  const cap = Number(value('--max-usd'))
  if (!(cap > 0)) { console.error('--live needs --max-usd <dollars>'); process.exit(2) }
  if (!env.ANTHROPIC_API_KEY) { console.error('--live needs ANTHROPIC_API_KEY'); process.exit(2) }
  env.PDF_LAYOUT_LIVE = '1'
  env.PDF_LAYOUT_MAX_USD = String(cap)
}
const run = spawnSync('npx', ['vitest', 'run', 'src/lab/userBook/pdfLayoutCorpus.test.ts', '--reporter=verbose'], { stdio: 'inherit', env })
process.exit(run.status ?? 1)
