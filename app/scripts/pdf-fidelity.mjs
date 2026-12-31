#!/usr/bin/env node
/**
 * The PDF word-fidelity check over the corpus (addbooks/web/test/pdf-corpus), from app/:
 *   node scripts/pdf-fidelity.mjs                     score every PDF against the baseline
 *   node scripts/pdf-fidelity.mjs --only plos         only PDFs whose names contain "plos"
 *   node scripts/pdf-fidelity.mjs --report out.json   also write each book's report (worst passages included)
 *   node scripts/pdf-fidelity.mjs --write-baseline    raise the baseline to this run (refuses to lower any score)
 * It runs app/src/lab/userBook/pdfFidelityCorpus.test.ts; no network, no AI.
 */
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

const args = process.argv.slice(2)
const value = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined }
const env = { ...process.env }
if (value('--only')) env.PDF_FIDELITY_ONLY = value('--only')
if (value('--report')) env.PDF_FIDELITY_REPORT = resolve(value('--report'))
if (args.includes('--write-baseline')) env.PDF_FIDELITY_WRITE = '1'
const run = spawnSync('npx', ['vitest', 'run', 'src/lab/userBook/pdfFidelityCorpus.test.ts', '--reporter=verbose'], { stdio: 'inherit', env })
process.exit(run.status ?? 1)
