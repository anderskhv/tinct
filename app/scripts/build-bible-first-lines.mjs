#!/usr/bin/env node
/**
 * The first line of every biblical chapter, per translation, for the new reader's Bible contents (STATES.md F117–F127:
 * a chapter row is titled by its first line). Reads public/data/editions/bible-<translation>.json and writes
 * public/data/bible-first-lines/<translation>.json: { "<chapter number>": "<first line>" }, a few dozen KB,
 * which the contents loads instead of the whole text.
 *
 *   node --experimental-strip-types scripts/build-bible-first-lines.mjs           write the four tables
 *   node --experimental-strip-types scripts/build-bible-first-lines.mjs --check   fail if a table is out of date
 *
 * The rule is `bibleFirstLine` (src/lab/newReader/editions/bibleFirstLine.ts), shared with the unit tests.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { bibleFirstLine } from '../src/lab/newReader/editions/bibleFirstLine.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dir = path.join(root, 'public/data/editions')
const check = process.argv.includes('--check')
const TRANSLATIONS = ['bsb-en', 'kjv-en', 'web-en', 'webc-en']
let stale = 0
for (const key of TRANSLATIONS) {
  const edition = JSON.parse(fs.readFileSync(path.join(dir, `bible-${key}.json`), 'utf8'))
  const lines = {}
  for (const chapter of edition.chapters) {
    const psalm = /^Psalms?\s+\d+$/.test(String(chapter.title).trim())
    const line = bibleFirstLine(chapter.paragraphs ?? [], psalm)
    if (line) lines[chapter.number] = line
  }
  const out = path.join(root, 'public/data/bible-first-lines', `${key}.json`)
  const text = JSON.stringify(lines) + '\n'
  fs.mkdirSync(path.dirname(out), { recursive: true })
  if (check) {
    const have = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : ''
    if (have !== text) { console.error(`out of date: ${path.relative(root, out)}`); stale++ }
  } else {
    fs.writeFileSync(out, text)
    console.log(`${path.relative(root, out)}: ${Object.keys(lines).length} chapters, ${text.length} bytes`)
  }
}
if (stale) process.exit(1)
