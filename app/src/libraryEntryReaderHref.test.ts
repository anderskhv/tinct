import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

// Every way from the library into the reader carries the new reader's sharedReader=1 when its switch is on, and
// leaves the address exactly as it was when the switch is off (library_2/app.js readerHref; bookshelf.js).
const app = readFileSync('public/lab/library_2/app.js', 'utf8')
const shelf = readFileSync('public/lab/library_2/bookshelf.js', 'utf8')

function readerHrefWith(on: boolean, sharedDefault = false): (href: string) => string {
  const newReaderHref = app.match(/const newReaderHref=href=>\{[^\n]*\};/)![0]
  const readerHref = app.match(/const readerHref=href=>[^\n]*;/)![0]
  // eslint-disable-next-line no-new-func
  return new Function('newReaderOn', 'SHARED_READER_DEFAULT', 'location', `${newReaderHref}\n${readerHref}\nreturn readerHref`)(() => on, sharedDefault, { origin: 'https://tinct.app' })
}

it('adds sharedReader=1 to a reader address only with the new reader on', () => {
  expect(readerHrefWith(true)('/reader')).toBe('/reader?sharedReader=1')
  expect(readerHrefWith(true)('/reader?userBook=ab12')).toBe('/reader?userBook=ab12&sharedReader=1')
  expect(readerHrefWith(true)('/lab/addbook/?userBook=ab12')).toBe('/lab/addbook/?userBook=ab12')
  expect(readerHrefWith(true, true)('/reader')).toBe('/reader')
  for (const href of ['/reader', '/reader?userBook=ab12', '/lab/addbook/?userBook=ab12']) expect(readerHrefWith(false)(href)).toBe(href)
})

it('carries the preview through a completed catalogue add and its book-detail fallback', () => {
  const add = app.slice(app.indexOf('async function addWork('), app.indexOf('// Add your own book from the search field'))
  const destination = add.match(/location\.assign\((href\.startsWith[^\n]+)\);/)![1]
  const libraryReturn = app.slice(app.indexOf('function libraryReturn('), app.indexOf('const premiumReturn='))
  const detail = '/library?book=pd-pg-1673&view=book-detail'
  for (const enabled of [false, true]) {
    const route = new Function('href', 'readerHref', 'newReaderOn', 'SHARED_READER_DEFAULT', 'location', libraryReturn + '\nreturn ' + destination)
    const open = (href: string) => route(href, readerHrefWith(enabled), () => enabled, false, { origin: 'https://tinct.app' })
    expect(open('/reader')).toBe(enabled ? '/reader?sharedReader=1' : '/reader')
    expect(open(detail)).toBe(enabled ? detail + '&sharedReader=1' : detail)
  }
})

it('the four library entry points go through it: Continue, the featured book, Start reading and the reading shelf', () => {
  expect(app).toMatch(/async function openInReader\(book\)\{[^\n]*location\.assign\(readerHref\(href\)\)/)
  const featured = app.match(/async function openFeatured\(\)\{[\s\S]*?\n\}/)?.[0]
  expect(featured).toContain('location.assign(readerHref(href))')
  expect(app).toMatch(/async function startReading\(\)\{[^\n]*location\.assign\(readerHref\(href\)\)/)
  expect(app).toMatch(/mountBookshelf\(\{hero:\$\('hero'\),readerHref:href=>\{stopReaderWarm\(\);return readerHref\(href\);\}/)
  expect(shelf).toMatch(/rememberVisit\(\{mode:'shelf'\}\);location\.assign\(readerHref\(href\)\)/)
})
