// @vitest-environment jsdom
/**
 * Conversion rules 13 (userEdition.ts USER_EDITION_CONVERTER), on synthetic EPUBs set the way a modern trade
 * non-fiction EPUB is set (Anders's own copy of one, 2 Dec 2026, kept local): part title pages ("Part I" over its
 * name and one line), section title pages over the contents entries under them, a dedication page before the first
 * contents entry. Each case also converts under rules 12, which must stay exactly what a book converted before
 * rules 13 was: its chapters, paragraphs and places never move.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
// @ts-expect-error -- plain .mjs test helper shared with the Add-a-book e2e tests
import { zip } from '../../../../addbooks/web/test/make-epub.mjs'
import { epubToEdition, USER_EDITION_CONVERTER } from './epubEdition'
import { USER_EDITION_FORMAT, type UserBookEdition } from './userEdition'
import { conversionRules } from './userBookStore'
import { publicChapters } from './publicChapters'
import { registerUserBook } from './userBookSource'
import { resetParagraphStyles } from '../labParagraphStyle'
import { LabChapterHeading } from '../LabChapterHeading'

const CONTAINER = '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'
const page = (body: string) => `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>x</title></head><body>${body}</body></html>`

/** A contents entry: label, href, and the entries under it. */
type Entry = [string, string, Entry[]?]

/** An EPUB 3 with a nav contents, its documents in spine order. */
function epub({ title = 'The Field Guide to Making', nav, docs }: { title?: string; nav: Entry[]; docs: Array<[string, string]> }): Uint8Array {
  const list = (entries: Entry[]): string => `<ol>${entries.map(([label, href, under]) => `<li><a href="${href}">${label}</a>${under ? list(under) : ''}</li>`).join('')}</ol>`
  const opf = `<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">t</dc:identifier><dc:title>${title}</dc:title><dc:creator>Sam Example</dc:creator><dc:language>en</dc:language></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${docs.map(([name], i) => `<item id="d${i}" href="${name}" media-type="application/xhtml+xml"/>`).join('')}</manifest><spine>${docs.map((_, i) => `<itemref idref="d${i}"/>`).join('')}</spine></package>`
  return zip([
    ['mimetype', 'application/epub+zip'],
    ['META-INF/container.xml', CONTAINER],
    ['OEBPS/content.opf', opf],
    ['OEBPS/nav.xhtml', page(`<nav epub:type="toc">${list(nav)}</nav>`)],
    ...docs.map(([name, body]): [string, string] => [`OEBPS/${name}`, body]),
  ])
}

/** Running prose, long enough that no chapter reads as a contents page or a title page. */
const prose = (seed: string, n = 6) => Array.from({ length: n }, (_, i) => `<p>The ${seed} workshop opened early on day ${i + 1}, and everyone who came stayed long after the light had gone from the long windows of the hall.</p>`).join('')
const outline = (edition: UserBookEdition) => edition.chapters.map(chapter => chapter.title)

/**
 * A trade non-fiction book: a dedication page (untitled, its paragraph classed as one), an introduction, "Part I"
 * over its name and one line in a contents without depth, a section page ("Building Things" over its motto) whose
 * entry holds its chapters, a short chapter of its own ("A Short Note") and "Part II" the same way.
 */
function tradeBook(dedication = '<p class="scribe_dedication">For my parents, who taught me to make things.</p>') {
  return epub({
    nav: [
      ['Introduction', 'intro.xhtml#intro'],
      ['Part I: Making', 'part1.xhtml#p1'],
      ['Building Things', 'build.xhtml#build', [['Start Small', 'build.xhtml#small'], ['Finish Things', 'build.xhtml#finish']]],
      ['A Short Note', 'note.xhtml#note'],
      ['Part II: Keeping', 'part2.xhtml#p2'],
      ['Keeping Things', 'keep.xhtml#keep'],
    ],
    docs: [
      ['ded.xhtml', page(`<div>${dedication}</div>`)],
      ['intro.xhtml', page(`<h1 id="intro">Introduction</h1>${prose('opening')}`)],
      ['part1.xhtml', page('<h1 class="part-number">Part I</h1><h1 id="p1" class="part-title"><span class="hide">Part I: </span>Making</h1><p class="callout">How to make things without waiting for luck.</p>')],
      ['build.xhtml', page(`<h1 id="build">Building Things</h1><p class="callout">Making is not a thing you do, it is a skill you learn.</p><h2 id="small">Start Small</h2>${prose('small')}<h2 id="finish">Finish Things</h2>${prose('finish')}`)],
      ['note.xhtml', page('<h1 id="note">A Short Note</h1><p>Keep the bench clear.</p>')],
      ['part2.xhtml', page('<h1 id="p2">Part II: Keeping</h1><p>What you make, keep.</p>')],
      ['keep.xhtml', page(`<h1 id="keep">Keeping Things</h1>${prose('keeping')}`)],
    ],
  })
}

afterEach(() => resetParagraphStyles())

describe('conversion rules 13: part and section title pages', () => {
  it('folds a part page and a section page into the chapter after them, drawn above its heading; rules 12 is unchanged', async () => {
    const bytes = tradeBook()
    const now = await epubToEdition(bytes)
    const before = await epubToEdition(bytes, { rules: 12 })
    expect(USER_EDITION_CONVERTER).toBe(13)
    expect(now.converter).toBe(13)
    // Rules 12, as books converted before keep it: each title page a chapter of one line.
    expect(outline(before)).toEqual(['Introduction', 'Part 1: Making', 'Building Things', 'Start Small', 'Finish Things', 'A Short Note', 'Part 2: Keeping', 'Keeping Things'])
    expect(before.chapters[1].paragraphs).toEqual(['How to make things without waiting for luck.'])
    expect(before.chapters.some(chapter => chapter.dividers)).toBe(false)
    // Rules 13: no chapter of one line; the part and the section stand above "Start Small", outermost first.
    expect(outline(now)).toEqual(['Introduction', 'Start Small', 'Finish Things', 'A Short Note', 'Keeping Things'])
    const small = now.chapters[1]
    expect(small.dividers).toEqual([
      { title: 'Part I: Making', lines: ['How to make things without waiting for luck.'] },
      { title: 'Building Things', lines: ['Making is not a thing you do, it is a skill you learn.'] },
    ])
    expect(small.paragraphs[0]).toMatch(/^The small workshop opened early/)
    expect(small.paragraphs.join(' ')).not.toMatch(/Making is not a thing|without waiting for luck/)
    // A part named "Part" with its line: above the chapter after it, whatever the contents' depth.
    expect(now.chapters[4].dividers).toEqual([{ title: 'Part II: Keeping', lines: ['What you make, keep.'] }])
    // A short chapter that is neither a part nor over the entries after it stays a chapter.
    expect(now.chapters[3]).toMatchObject({ title: 'A Short Note', paragraphs: ['Keep the bench clear.'] })
    expect(now.chapters[3].dividers).toBeUndefined()
    // Only the three title pages' lines and the dedication left the paragraphs (into the dividers and the front).
    expect(now.chapters.reduce((sum, chapter) => sum + chapter.paragraphs.length, 0)).toBe(before.chapters.reduce((sum, chapter) => sum + chapter.paragraphs.length, 0) - 4)
  })

  it('keeps a page with a heading and 25 words or more, or a picture, as a chapter', async () => {
    const long = 'This part gathers the essays written over a decade of teaching evening classes, each one revised for this book and set in the order the classes were taught.'
    const bytes = epub({
      nav: [['Introduction', 'intro.xhtml'], ['Part One', 'part.xhtml'], ['Chapter 1', 'c1.xhtml'], ['Part Two', 'part2.xhtml'], ['Chapter 2', 'c2.xhtml']],
      docs: [
        ['intro.xhtml', page(`<h1>Introduction</h1>${prose('intro')}`)],
        ['part.xhtml', page(`<h1>Part One</h1><p>${long}</p>`)],
        ['c1.xhtml', page(`<h1>Chapter 1</h1>${prose('first')}`)],
        ['part2.xhtml', page('<h1>Part Two</h1><p>A short line.</p><figure><img src="map.png" alt="A map"/></figure>')],
        ['c2.xhtml', page(`<h1>Chapter 2</h1>${prose('second')}`)],
      ],
    })
    const now = await epubToEdition(bytes)
    expect(outline(now)).toEqual(outline(await epubToEdition(bytes, { rules: 12 })))
    expect(now.chapters.some(chapter => chapter.dividers)).toBe(false)
  })
})

describe('conversion rules 13: a dedication before the first contents entry', () => {
  it('sets a dedication apart from the first chapter, which opens on its own text; rules 12 keeps it as paragraph 0', async () => {
    const bytes = tradeBook()
    const now = await epubToEdition(bytes)
    const before = await epubToEdition(bytes, { rules: 12 })
    expect(before.chapters[0].paragraphs[0]).toBe('For my parents, who taught me to make things.')
    expect(before.chapters[0].front).toBeUndefined()
    expect(now.chapters[0].title).toBe('Introduction')
    expect(now.chapters[0].front).toEqual({ kind: 'dedication', lines: ['For my parents, who taught me to make things.'] })
    expect(now.chapters[0].paragraphs[0]).toMatch(/^The opening workshop opened early/)
    expect(now.chapters[0].paragraphs).toEqual(before.chapters[0].paragraphs.slice(1))
  })

  it('reads a dedication or an epigraph from epub:type, and an untitled short page as a dedication', async () => {
    const typed = await epubToEdition(tradeBook('<section epub:type="dedication"><p>To Ada.</p><p>And to Ben.</p></section>'))
    expect(typed.chapters[0].front).toEqual({ kind: 'dedication', lines: ['To Ada.', 'And to Ben.'] })
    const epigraph = await epubToEdition(tradeBook('<section epub:type="epigraph"><p>Make the thing you wish existed.</p></section>'))
    expect(epigraph.chapters[0].front).toEqual({ kind: 'epigraph', lines: ['Make the thing you wish existed.'] })
    const untitled = await epubToEdition(tradeBook('<p>For everyone at the Tuesday workshop.</p>'))
    expect(untitled.chapters[0].front).toEqual({ kind: 'dedication', lines: ['For everyone at the Tuesday workshop.'] })
  })

  it('keeps a titled note before the first contents entry as the first chapter\'s opening, as before', async () => {
    const bytes = tradeBook('<h2>A Note on Sources</h2><p>Every quotation is from the workshop recordings.</p>')
    const now = await epubToEdition(bytes)
    expect(now.chapters[0].front).toBeUndefined()
    expect(now.chapters[0].paragraphs.slice(0, 2)).toEqual((await epubToEdition(bytes, { rules: 12 })).chapters[0].paragraphs.slice(0, 2))
    expect(now.chapters[0].paragraphs[0]).toBe('A Note on Sources')
  })
})

describe('conversion rules 13: books converted before', () => {
  it('converts a book already converted under rules 12 again under rules 12, so its chapters and places stay', () => {
    const stored = { format: USER_EDITION_FORMAT, converter: 12, title: 'T', author: '', language: 'en', droppedImages: 0, chapters: [{ number: 1, title: 'One', paragraphs: ['Text.'] }] }
    expect(conversionRules(stored, undefined)).toBe(12)
    expect(conversionRules(undefined, 12)).toBe(12)
    expect(conversionRules(undefined, undefined)).toBe(13)
  })
})

describe('conversion rules 13: drawn and published', () => {
  it('draws the dedication between the book opening and the first heading, and the part line above a chapter heading', async () => {
    const edition = await epubToEdition(tradeBook())
    registerUserBook('userbook-0123456789abcdef01234567', edition)
    const first = render(<LabChapterHeading title="Introduction" />)
    const header = first.container.querySelector('header')!
    const order = [...header.children].map(node => node.getAttribute('data-testid'))
    expect(order.slice(0, 3)).toEqual(['lab-book-opening', 'lab-book-front', 'lab-passage-headline'])
    expect(first.getByTestId('lab-book-front').className).toContain('is-dedication')
    expect(first.getByTestId('lab-book-front').textContent).toBe('For my parents, who taught me to make things.')
    first.unmount()
    const small = render(<LabChapterHeading title="Start Small" />)
    const children = [...small.container.querySelector('header')!.children].map(node => node.getAttribute('data-testid'))
    expect(children.indexOf('lab-chapter-dividers')).toBeLessThan(children.indexOf('lab-passage-headline'))
    expect([...small.container.querySelectorAll('.lab-chapter-divider-title')].map(node => node.textContent)).toEqual(['Part I: Making', 'Building Things'])
    expect(small.container.querySelector('.lab-chapter-divider-line')?.textContent).toBe('How to make things without waiting for luck.')
    // Measuring copies draw the same lines (the paginators lay the page out with them), without test ids.
    small.unmount()
    const measured = render(<LabChapterHeading title="Start Small" measuring />)
    expect(measured.container.querySelectorAll('.lab-chapter-divider')).toHaveLength(2)
    expect(measured.container.querySelector('[data-testid]')).toBeNull()
  })

  it('publishes the dedication and the title pages as the chapters\' opening paragraphs, a part\'s title a heading', async () => {
    const edition = await epubToEdition(tradeBook())
    const [intro, small] = publicChapters(edition.chapters)
    expect(intro.paragraphs[0]).toBe('For my parents, who taught me to make things.')
    expect(small.paragraphs.slice(0, 4)).toEqual(['Part I: Making', 'How to make things without waiting for luck.', 'Building Things', 'Making is not a thing you do, it is a skill you learn.'])
    expect(small.kinds?.slice(0, 4)).toEqual(['heading', null, 'heading', null])
  })
})
