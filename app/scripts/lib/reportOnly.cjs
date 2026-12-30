'use strict'
// Report-only findings (Anders, 29 Dec 2026; DECISIONS.md). A few named checks measure things no reader would notice:
// a shade, a few pixels, a pause of 55 ms, a title's wording. Their failure no longer stops a merge or rolls a release
// back. The check still runs every time, and a failure is shown: a warning annotation on the run, a line in the run's
// summary ($GITHUB_STEP_SUMMARY) and a line in the log.
// Only the cases on that list use this. A lost or wrong place, lost notes or highlights, pages skipped or turned twice,
// missing, clipped, cut-off or covered text (or text over the page number), something visibly broken and readers who
// cannot get in still fail their check, on every surface.
//
//   const { softCheck, softly } = require('./lib/reportOnly.cjs')     (or `import … from './lib/reportOnly.cjs'`)
//   softCheck(ok, 'the field is 30 px tall', { height })   // returns ok; reported (never failed) when false
//   await softly('the commands open', async () => { … })   // runs the steps; a throw is reported; returns whether it passed
//   node scripts/lib/reportOnly.cjs "<check>" "<detail>"   // the same from a shell script
const fs = require('node:fs')

let headed = false
const data = value => String(value).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A')
const property = value => data(value).replace(/:/g, '%3A').replace(/,/g, '%2C')
const text = detail => detail === undefined || detail === '' ? '' : typeof detail === 'string' ? detail : detail instanceof Error ? String(detail.message) : JSON.stringify(detail)

/** Records a report-only finding: a warning annotation, a line in the step summary, and a line in the log. */
function reportOnly(check, detail) {
  const said = (text(detail) ?? '').replace(/\s+/g, ' ').slice(0, 700)
  const name = String(check).replace(/\s+/g, ' ')
  console.log(`REPORT ONLY (the run goes on): ${name}${said ? ' — ' + said : ''}`)
  if (!process.env.GITHUB_ACTIONS) return
  console.log(`::warning title=${property('Report only: ' + name).slice(0, 240)}::${data(said || name)}`)
  const summary = process.env.GITHUB_STEP_SUMMARY
  if (!summary) return
  try {
    if (!headed && !fs.readFileSync(summary, 'utf8').includes('### Report-only findings')) fs.appendFileSync(summary, '\n### Report-only findings (the run went on; DECISIONS.md, 29 Dec 2026)\n\n')
    headed = true
    fs.appendFileSync(summary, `- ${name}${said ? ': `' + said.replace(/`/g, "'") + '`' : ''}\n`)
  } catch {}
}

/** A report-only check: returns whether it passed, and reports it when it did not. It never fails the run. */
function softCheck(pass, check, detail) {
  if (pass) console.log(`ok   ${String(check).replace(/\s+/g, ' ')} (report only if it fails)`)
  else reportOnly(check, detail)
  return !!pass
}

/** Runs report-only steps (waits and asserts): a throw is reported, not passed on. Resolves to whether they passed. */
async function softly(check, steps) {
  try { await steps(); return true } catch (error) { reportOnly(check, String(error?.message ?? error).split('\n')[0]); return false }
}

module.exports = { reportOnly, softCheck, softly }

if (require.main === module) {
  const [check, detail] = process.argv.slice(2)
  if (!check) { console.error('usage: node scripts/lib/reportOnly.cjs "<check>" ["<detail>"]'); process.exit(2) }
  reportOnly(check, detail)
}
