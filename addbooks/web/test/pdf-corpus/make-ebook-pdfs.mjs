// The corpus's e-book PDFs (manifest.json, kind "ebook"): Standard Ebooks texts (CC0, public-domain text) printed as
// an e-book PDF is, by headless Chromium (playwright, already a devDependency of app/): a title page, the imprint, a
// dedication or epigraph, a contents page with page numbers, running heads or feet, page numbers, hyphenated or ragged.
//   1. Save each book's single-page HTML (https://standardebooks.org/ebooks/<author>/<book>/text/single-page) as
//      <se-html-dir>/<file>.html (BOOKS below names each file).
//   2. node addbooks/web/test/pdf-corpus/make-ebook-pdfs.mjs <se-html-dir> addbooks/web/test/pdf-corpus
// Needs pdftotext (poppler) to find the pages the contents names. Chromium's output can change between versions: the
// corpus keeps the files it made, with their sha256 in manifest.json.
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
const require = createRequire(fileURLToPath(new URL('../../../../app/package.json', import.meta.url)))
const { chromium } = require('@playwright/test')
const [, , SRC, OUT] = process.argv

const BOOKS = [
  { file: 'dracula', out: 'ebook-dracula.pdf', title: 'Dracula', author: 'Bram Stoker',
    front: ['titlepage', 'imprint', 'dedication', 'preface'], chapters: ['chapter-1', 'chapter-2', 'chapter-3'],
    page: { width: '5.5in', height: '8.5in' }, font: 'Bitstream Charter', size: '10.5pt', justify: true, hyphens: true,
    header: 'title', footer: 'number-centre' },
  { file: 'frankenstein', out: 'ebook-frankenstein.pdf', title: 'Frankenstein', author: 'Mary Wollstonecraft Shelley',
    front: ['titlepage', 'imprint', 'dedication', 'epigraph'], chapters: ['letter-1', 'letter-2', 'letter-3', 'letter-4', 'chapter-1'],
    page: { width: '6in', height: '9in' }, font: 'Caladea', size: '11pt', justify: false, hyphens: false,
    header: null, footer: 'title-number' },
  { file: 'middlemarch', out: 'ebook-middlemarch.pdf', title: 'Middlemarch', author: 'George Eliot',
    front: ['titlepage', 'imprint', 'dedication'], chapters: ['preface', 'chapter-1', 'chapter-2', 'chapter-3'],
    page: { format: 'A5' }, font: 'FreeSerif', size: '10.5pt', justify: true, hyphens: true,
    header: 'title-number', footer: null },
  { file: 'jane-eyre', out: 'ebook-jane-eyre-phone.pdf', title: 'Jane Eyre', author: 'Charlotte Brontë',
    front: ['titlepage', 'imprint', 'preface'], chapters: ['chapter-1', 'chapter-2'],
    page: { width: '4in', height: '6in' }, font: 'DejaVu Serif', size: '9pt', justify: false, hyphens: false,
    header: null, footer: 'number-right', margin: '0.35in' },
  { file: 'sherlock', out: 'ebook-sherlock-two-column.pdf', title: 'The Adventures of Sherlock Holmes', author: 'Arthur Conan Doyle',
    front: ['titlepage', 'imprint'], chapters: ['a-scandal-in-bohemia-1', 'a-scandal-in-bohemia-2'],
    page: { format: 'Letter' }, font: 'FreeSerif', size: '10pt', justify: true, hyphens: true, columns: 2,
    header: 'title', footer: 'number-centre' },
]

const section = (html, id) => {
  const m = new RegExp(`<section[^>]*id="${id}"[^>]*>([\\s\\S]*?)</section>`).exec(html)
  if (!m) throw new Error('no section ' + id)
  return m[1]
}
const clean = s => s
  .replace(/<img[^>]*>/g, '')
  .replace(/<a[^>]*epub:type="noteref"[^>]*>[\s\S]*?<\/a>/g, '')
  .replace(/<a [^>]*>([\s\S]*?)<\/a>/g, '$1')
  .replace(/<header>\s*<\/header>/g, '')

function chapterTitle(body) {
  const h = /<h[2-4][^>]*>([\s\S]*?)<\/h[2-4]>/.exec(body)
  const sub = /<p epub:type="[^"]*title[^"]*">([\s\S]*?)<\/p>|<p epub:type="se:bridgehead">([\s\S]*?)<\/p>/.exec(body)
  const strip = s => (s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
  return [strip(h?.[1]), strip(sub?.[1] || sub?.[2])].filter(Boolean).join(': ')
}

function html(book, src, pages = null, markers = false) {
  const parts = []
  for (const id of book.front) {
    const body = clean(section(src, id))
    parts.push(`<section class="front ${id}">${body}</section>`)
  }
  const titles = book.chapters.map(id => chapterTitle(section(src, id)))
  parts.push(`<section class="contents"><h2>Contents</h2><ol>${titles.map((t, i) => `<li><span>${t}</span>${pages ? `<span class="pg">${pages[i] ?? ''}</span>` : ''}</li>`).join('')}</ol></section>`)
  book.chapters.forEach((id, i) => parts.push(`<section class="chapter" id="${id}" style="position:relative">${markers ? `<span style="position:absolute; top:0; left:0; font-size:2px">QXMARK${i}QX</span>` : ''}${clean(section(src, id))}</section>`))
  const cols = book.columns ? `.chapter { column-count: ${book.columns}; column-gap: 0.3in; } .chapter header { column-span: all; }` : ''
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${book.title}</title><style>
  body { font-family: '${book.font}', serif; font-size: ${book.size}; line-height: 1.35; margin: 0; }
  p { margin: 0; text-indent: 1.4em; text-align: ${book.justify ? 'justify' : 'left'}; hyphens: ${book.hyphens ? 'auto' : 'manual'}; orphans: 2; widows: 2; }
  header + p, h2 + p, blockquote p:first-child, section > p:first-child { text-indent: 0; }
  section.front, section.contents, section.chapter { break-before: page; }
  section.titlepage { text-align: center; padding-top: 30%; } section.titlepage h1 { font-size: 2.2em; }
  section.titlepage p, section.dedication p, section.epigraph p { text-align: center; text-indent: 0; }
  section.dedication { padding-top: 25%; font-style: italic; }
  section.epigraph { padding-top: 20%; } section.epigraph blockquote { margin: 0 10%; }
  section.imprint { font-size: 0.85em; } section.imprint p { text-indent: 0; margin-bottom: 0.6em; }
  section.contents ol { list-style: none; padding: 0; } section.contents li { display: flex; justify-content: space-between; margin: 0.3em 0; }
  h2 { text-align: center; font-size: 1.4em; margin: 2em 0 0.4em; font-weight: normal; letter-spacing: 0.05em; }
  header p { text-align: center; text-indent: 0; font-style: italic; }
  blockquote { margin: 0.8em 1.5em; } blockquote.epigraph, [epub\\:type~="epigraph"] { font-size: 0.92em; margin-left: 25%; }
  cite { display: block; text-align: right; font-style: normal; } cite::before { content: '— '; }
  ${cols}
  </style></head><body>${parts.join('\n')}</body></html>`
}

const tpl = s => `<div style="width:100%; font-family:serif; font-size:8px; color:#333; padding:0 0.5in;">${s}</div>`
function pdfOptions(book) {
  const header = book.header === 'title' ? tpl(`<div style="text-align:center; font-style:italic">${book.title}</div>`)
    : book.header === 'title-number' ? tpl(`<div style="display:flex; justify-content:space-between"><span style="font-variant:small-caps">${book.title}</span><span class="pageNumber"></span></div>`) : tpl('')
  const footer = book.footer === 'number-centre' ? tpl('<div style="text-align:center"><span class="pageNumber"></span></div>')
    : book.footer === 'title-number' ? tpl(`<div style="text-align:right">${book.title} · <span class="pageNumber"></span></div>`)
    : book.footer === 'number-right' ? tpl('<div style="text-align:right"><span class="pageNumber"></span></div>') : tpl('')
  const m = book.margin || '0.7in'
  return { ...book.page, printBackground: false, displayHeaderFooter: true, headerTemplate: header, footerTemplate: footer, margin: { top: m, bottom: m, left: book.margin || '0.6in', right: book.margin || '0.6in' } }
}

const browser = await chromium.launch()
try {
  for (const book of BOOKS) {
    const src = readFileSync(join(SRC, book.file + '.html'), 'utf8')
    const page = await browser.newPage()
    const out = join(OUT, book.out)
    // Two passes: the second prints the contents with the pages the first found the chapters on.
    await page.setContent(html(book, src, book.chapters.map(() => '00'), true), { waitUntil: 'load' })
    await page.pdf({ path: out, ...pdfOptions(book) })
    const text = execFileSync('pdftotext', ['-layout', out, '-'], { encoding: 'utf8' }).split('\f')
    const pages = book.chapters.map((_, i) => text.findIndex(p => p.includes(`QXMARK${i}QX`)) + 1)
    await page.setContent(html(book, src, pages), { waitUntil: 'load' })
    await page.pdf({ path: out, ...pdfOptions(book) })
    await page.close()
    console.log(book.out, pages)
  }
} finally { await browser.close() }
