import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

// The library's reader warm-up (library_2/app.js warmReader), the new reader only.
const app = readFileSync('public/lab/library_2/app.js', 'utf8')

it('warms the reader\'s code before the covers, and stops at the tap (the new reader only)', () => {
  const warm = app.slice(app.indexOf('function warmReader(){'), app.indexOf('function stopReaderWarm(){'))
  expect(warm).toContain('if(readerWarmed||!newReaderOn())return')
  expect(warm).toMatch(/const urls=\[\.\.\.new Set\(\[\.\.\.\(list\?\.files\|\|\[\]\),\.\.\.\(newReaderOn\(\)\?list\?\.newReader\|\|\[\]:\[\]\),\.\.\.covers\.slice\(0,12\)\]\)\]/)
  expect(warm).toContain('!stop.signal.aborted')
  expect(app).toMatch(/async function openNewReaderBook\(book,canvas\)\{\n[^\n]*\n[^\n]*\n stopReaderWarm\(\);/)
})
