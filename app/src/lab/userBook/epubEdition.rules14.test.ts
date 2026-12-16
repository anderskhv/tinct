// @vitest-environment jsdom
/**
 * Conversion rules 14 (userEdition.ts USER_EDITION_CONVERTER), on EPUBs set the way Project Gutenberg sets them, with
 * their own words: Marlowe's Doctor Faustus (pg:779, the play in <pre>, a printed contents table linking to its
 * headings, a producer's note in a document of its own), a novel with footnotes, a poem set in <br/> lines and a list
 * of illustrations. Rules 14 only changes structure (a <pre>'s lines and paragraphs) and leaves out a producer's note
 * and a printed contents; every other word is kept, and the novel and the poem convert exactly as under rules 13.
 * Each case also converts under rules 13, which must stay what a book converted before rules 14 was.
 */
import { describe, expect, it } from 'vitest'
// @ts-expect-error -- plain .mjs test helper shared with the Add-a-book e2e tests
import { zip } from '../../../../addbooks/web/test/make-epub.mjs'
import { epubToEdition, USER_EDITION_CONVERTER } from './epubEdition'
import { publicChapters } from './publicChapters'

const CONTAINER = '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'
const page = (body: string) => `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>x</title></head><body>${body}</body></html>`

type Entry = [string, string]
function epub({ title, creator, nav, docs }: { title: string; creator: string; nav: Entry[]; docs: Array<[string, string]> }): Uint8Array {
  const opf = `<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">t</dc:identifier><dc:title>${title}</dc:title><dc:creator>${creator}</dc:creator><dc:language>en</dc:language></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${docs.map(([name], i) => `<item id="d${i}" href="${name}" media-type="application/xhtml+xml"/>`).join('')}</manifest><spine>${docs.map((_, i) => `<itemref idref="d${i}"/>`).join('')}</spine></package>`
  return zip([
    ['mimetype', 'application/epub+zip'],
    ['META-INF/container.xml', CONTAINER],
    ['OEBPS/content.opf', opf],
    ['OEBPS/nav.xhtml', page(`<nav epub:type="toc"><ol>${nav.map(([label, href]) => `<li><a href="${href}">${label}</a></li>`).join('')}</ol></nav>`)],
    ...docs.map(([name, body]): [string, string] => [`OEBPS/${name}`, body]),
  ])
}

const words = (text: string) => text.split(/\s+/).filter(Boolean)
const allWords = (edition: { chapters: Array<{ title: string; paragraphs: string[] }> }) => edition.chapters.flatMap(chapter => [chapter.title, ...chapter.paragraphs]).flatMap(words)
/** The multiset difference a − b, as a sorted list. */
function minus(a: string[], b: string[]): string[] {
  const left = new Map<string, number>()
  for (const word of a) left.set(word, (left.get(word) ?? 0) + 1)
  for (const word of b) left.set(word, (left.get(word) ?? 0) - 1)
  return [...left].flatMap(([word, count]) => Array(Math.max(0, count)).fill(word)).sort()
}

const CONTENTS = ['DRAMATIS PERSONAE.', 'THE TRAGICAL HISTORY OF DOCTOR FAUSTUS', 'FOOTNOTES']

/** Doctor Faustus as Gutenberg's EPUB sets it (pg:779): the contents as a table, the play and its persons in <pre>. */
function faustus(): Uint8Array {
  const front = `<h1>THE TRAGICAL HISTORY OF DOCTOR FAUSTUS</h1>
<table><tbody>${CONTENTS.map((label, i) => `<tr><td> <a href="play.xhtml#h${i}" class="pginternal">${label}</a></td></tr>`).join('\n')}</tbody></table>
<hr/>
<p class="letter">THE TRAGICALL HISTORY OF D. FAUSTUS. AS IT HATH BENE ACTED BY THE RIGHT HONORABLE THE EARLE OF NOTTINGHAM HIS SERUANTS. WRITTEN BY CH. MARL.</p>
<h2><a id="h0"/>DRAMATIS PERSONAE.</h2>
<pre>     THE POPE.
     CARDINAL OF LORRAIN.
     FAUSTUS.
     VALDES,    ] friends to FAUSTUS.
     CORNELIUS, ]
     WAGNER, servant to FAUSTUS.
     Spirits in the shapes of ALEXANDER THE GREAT, of his Paramour
          and of HELEN.

     Chorus.
</pre>
<h2><a id="h1"/>THE TRAGICAL HISTORY OF DOCTOR FAUSTUS</h2>
<pre>FROM THE QUARTO OF 1604.


          Enter CHORUS.

     CHORUS. Not marching now in fields of Thrasymene,
     Where Mars did mate<a href="play.xhtml#note-1" id="noteref-1" class="pginternal">1</a> the Carthaginians;
     Nor sporting in the dalliance of love,
     In courts of kings where state is overturn’d;
     And this the man that in his study sits.
          [Exit.]

          FAUSTUS discovered in his study.

     FAUSTUS. Settle thy studies, Faustus, and begin
     To sound the depth of that thou wilt profess:
     Bid Economy farewell, and Galen come,
     Seeing, Ubi desinit philosophus, ibi incipit medicus:
     Be a physician, Faustus; heap up gold,
     And be eterniz’d for some wondrous cure.

          Enter two SCHOLARS.

     FIRST SCHOLAR. I wonder what’s become of Faustus, that was wont to
     make our schools ring with sic probo.

     SECOND SCHOLAR. That shall we know, for see, here comes his boy.

     WAGNER. That follows not necessary by force of argument, that you,
     being licentiates, should stand upon: therefore acknowledge your
     error, and be attentive.

     FIRST SCHOLAR. Why, didst thou not say thou knewest?

     VALDES. Then haste thee to some solitary grove,
     And bear wise Bacon’s and Albertus’ works.

     CORNELIUS. Valdes, first let him know the words of art;
     And then, all other ceremonies learn’d,
     Faustus may try his cunning by himself.
</pre>
<h2><a id="h2"/>FOOTNOTES:</h2>
<p><a id="note-1"/>[ mate— i.e. confound, defeat.]</p>
<p>[ vaunt— So the later 4tos.—2to 1604 “daunt.”]</p>
<p>[ cunning— i.e. knowledge.]</p>`
  const notes = `<div class="mynote"><p>Original Comments on the preparation of the E-Text:</p>
<p class="center">SQUARE BRACKETS:</p>
<p>The square brackets are copied from the printed book,
without change.</p>
<p>For this E-Text version of the book, the footnotes have been
consolidated at the end of the play.</p></div>
<div style="margin-top: 5%;"><div style="font-size: large; text-align: center;"><b>Transcriber’s Notes</b></div><ul><li>New original cover art included with this eBook is granted to the public domain.</li></ul></div>`
  return epub({
    title: 'The Tragical History of Doctor Faustus',
    creator: 'Christopher Marlowe',
    nav: [['THE TRAGICAL HISTORY OF DOCTOR FAUSTUS', 'play.xhtml'], ['DRAMATIS PERSONAE.', 'play.xhtml#h0'], ['THE TRAGICAL HISTORY OF DOCTOR FAUSTUS', 'play.xhtml#h1'], ['FOOTNOTES', 'play.xhtml#h2']],
    docs: [['play.xhtml', page(front)], ['notes.xhtml', page(notes)]],
  })
}

describe('conversion rules 14: a play set in <pre> (Doctor Faustus, pg:779)', () => {
  it('keeps the lines and speeches of the play; rules 13 still runs each <pre> into one paragraph', async () => {
    const bytes = faustus()
    const now = await epubToEdition(bytes, { sourceTitles: true })
    const before = await epubToEdition(bytes, { sourceTitles: true, rules: 13 })
    expect(USER_EDITION_CONVERTER).toBe(14)
    expect(now.converter).toBe(14)
    expect(before.converter).toBe(13)

    const play = now.chapters.find(chapter => chapter.paragraphs.includes('Enter CHORUS.'))!
    const playBefore = before.chapters.find(chapter => chapter.paragraphs.some(text => text.includes('Enter CHORUS.')))!
    // Rules 13: the whole <pre> is one paragraph, speakers, verse and stage directions run together.
    expect(playBefore.paragraphs.some(text => text.includes('Enter CHORUS. CHORUS. Not marching now'))).toBe(true)
    // Rules 14: a verse speech keeps its lines; a stage direction stands alone.
    const verse = play.paragraphs.indexOf('CHORUS. Not marching now in fields of Thrasymene,')
    expect(verse).toBeGreaterThan(0)
    expect(play.paragraphs.slice(verse, verse + 6)).toEqual([
      'CHORUS. Not marching now in fields of Thrasymene,',
      'Where Mars did mate the Carthaginians;',
      'Nor sporting in the dalliance of love,',
      'In courts of kings where state is overturn’d;',
      'And this the man that in his study sits.',
      '[Exit.]',
    ])
    expect(play.kinds?.[verse]).toBe('line')
    // "Seeing, Ubi …" after a comma is the next verse line, not a name running the speech into prose.
    expect(play.paragraphs).toContain('Seeing, Ubi desinit philosophus, ibi incipit medicus:')
    expect(play.paragraphs).toContain('FAUSTUS discovered in his study.')
    // A prose speech wrapped by the print is one paragraph, and the next speech is its own.
    expect(play.paragraphs).toContain('FIRST SCHOLAR. I wonder what’s become of Faustus, that was wont to make our schools ring with sic probo.')
    expect(play.paragraphs).toContain('WAGNER. That follows not necessary by force of argument, that you, being licentiates, should stand upon: therefore acknowledge your error, and be attentive.')
    expect(play.paragraphs).toContain('FIRST SCHOLAR. Why, didst thou not say thou knewest?')
    // The persons of the play, one to a line; a name continued on an indented line stays with it.
    const persons = now.chapters.find(chapter => chapter.paragraphs.includes('THE POPE.'))!
    expect(persons.paragraphs).toContain('Spirits in the shapes of ALEXANDER THE GREAT, of his Paramour and of HELEN.')
    expect(persons.paragraphs).toContain('Chorus.')
    // Each speech opens on its speaker, as Tinct's own plays are set (isPlayText reads them; this excerpt is too short to count).
    expect(play.paragraphs.filter(text => /^[A-Z][A-Z ]+\. \S/.test(text)).length).toBe(8)
    // No paragraph near the Worker's split size.
    expect(Math.max(...now.chapters.flatMap(chapter => chapter.paragraphs.map(text => text.length)))).toBeLessThan(400)
  })

  it('leaves out the producer’s note and the printed contents, and keeps every other word', async () => {
    const bytes = faustus()
    const now = await epubToEdition(bytes, { sourceTitles: true })
    const before = await epubToEdition(bytes, { sourceTitles: true, rules: 13 })
    const text = now.chapters.flatMap(chapter => chapter.paragraphs).join('\n')
    expect(text).not.toMatch(/E-Text|Transcriber|cover art/)
    expect(before.chapters.flatMap(chapter => chapter.paragraphs).join('\n')).toMatch(/E-Text/)
    // The contents table's three links went to the play's own headings: the reader's chapter menu has them.
    const opening = now.chapters[0].paragraphs
    for (const label of CONTENTS) expect(opening).not.toContain(label)
    // The footnotes stay, as the book's last chapter.
    expect(now.chapters[now.chapters.length - 1].paragraphs).toContain('[ cunning— i.e. knowledge.]')
    // Word for word: rules 14 lost exactly the producer's note and the contents table, and gained nothing.
    const lost = minus(allWords(before), allWords(now))
    const gained = minus(allWords(now), allWords(before))
    expect(gained).toEqual([])
    const expected = [
      ...words('Original Comments on the preparation of the E-Text: SQUARE BRACKETS: The square brackets are copied from the printed book, without change. For this E-Text version of the book, the footnotes have been consolidated at the end of the play.'),
      ...words('Transcriber’s Notes New original cover art included with this eBook is granted to the public domain.'),
      ...CONTENTS.flatMap(words),
    ].sort()
    expect(lost).toEqual(expected)
  })

  it('publishes the play to Add to Tinct as lines with their kinds in step', async () => {
    const chapters = publicChapters((await epubToEdition(faustus(), { sourceTitles: true })).chapters)
    for (const chapter of chapters) expect(chapter.kinds?.length ?? chapter.paragraphs.length).toBe(chapter.paragraphs.length)
    expect(chapters.flatMap(chapter => chapter.paragraphs)).toContain('Where Mars did mate the Carthaginians;')
  })
})

/** Running prose with a numbered note call, and the notes at the end. */
function novel(): Uint8Array {
  const chapter = (n: number) => `<h2 id="c${n}">CHAPTER ${n}.</h2><p>Sir Walter Elliot, of Kellynch Hall, in Somersetshire, was a man who, for his own amusement, never took up any book but the Baronetage;<a href="novel.xhtml#fn${n}" class="pginternal">${n}</a> there he found occupation for an idle hour, and consolation in a distressed one.</p><p>This was the page at which the favourite volume always opened, and it was a page he read with pleasure, over and over again, every winter evening.</p>`
  return epub({
    title: 'Persuasion', creator: 'Jane Austen',
    nav: [['Contents', 'novel.xhtml#toc'], ['CHAPTER 1.', 'novel.xhtml#c1'], ['CHAPTER 2.', 'novel.xhtml#c2'], ['NOTES', 'novel.xhtml#notes']],
    docs: [['novel.xhtml', page(`<h2 id="toc">Contents</h2><table><tr><td><a href="#c1">CHAPTER 1.</a></td></tr><tr><td><a href="#c2">CHAPTER 2.</a></td></tr></table>${chapter(1)}${chapter(2)}<h2 id="notes">NOTES</h2><p id="fn1">1. The Baronetage, a register of the titled families of England.</p><p id="fn2">2. Kellynch is an invented name.</p>`)]],
  })
}

/** A poem in <br/> lines, and a list of plates linking to pictures (not headings). */
function poems(): Uint8Array {
  const plates = ['HOMER INVOKING THE MUSE', 'MARS', 'MINERVA REPRESSING THE FURY OF ACHILLES']
  return epub({
    title: 'Poems', creator: 'John Keats',
    nav: [['Illustrations', 'poems.xhtml#ill'], ['TO HOPE.', 'poems.xhtml#hope']],
    docs: [['poems.xhtml', page(`<h2 id="ill">Illustrations</h2><ul>${plates.map((plate, i) => `<li><a href="#plate${i}">${plate}</a></li>`).join('')}</ul>${plates.map((_, i) => `<p id="plate${i}">Plate ${i + 1}, after Flaxman.</p>`).join('')}<h2 id="hope">TO HOPE.</h2><p>When by my solitary hearth I sit,<br/>And hateful thoughts enwrap my soul in gloom;<br/>When no fair dreams before my "mind's eye" flit,<br/>And the bare heath of life presents no bloom;<br/>Sweet Hope, ethereal balm upon me shed,<br/>And wave thy silver pinions o'er my head.</p>`)]],
  })
}

describe('conversion rules 14: books without <pre>', () => {
  it('converts a novel with footnotes word for word as rules 13 did, less its printed contents', async () => {
    const bytes = novel()
    const now = await epubToEdition(bytes, { sourceTitles: true })
    const before = await epubToEdition(bytes, { sourceTitles: true, rules: 13 })
    // Rules 13 kept the printed contents ("Contents": two links to the chapters' headings) as a chapter of its own;
    // rules 14 leaves it out. Every chapter after it is the same, word for word, footnotes included.
    expect(before.chapters[0]).toMatchObject({ title: 'Contents', paragraphs: ['CHAPTER 1.', 'CHAPTER 2.'] })
    expect(now.chapters.map(({ title, paragraphs, kinds }) => ({ title, paragraphs, kinds }))).toEqual(before.chapters.slice(1).map(({ title, paragraphs, kinds }) => ({ title, paragraphs, kinds })))
    expect(minus(allWords(before), allWords(now))).toEqual(['CHAPTER', 'CHAPTER', '1.', '2.', 'Contents'].sort())
    expect(now.chapters[now.chapters.length - 1].paragraphs).toEqual(['1. The Baronetage, a register of the titled families of England.', '2. Kellynch is an invented name.'])
  })

  it('converts verse set in <br/> lines as rules 13 did, and keeps a list of plates (links to pictures, not headings)', async () => {
    const bytes = poems()
    const now = await epubToEdition(bytes, { sourceTitles: true })
    const before = await epubToEdition(bytes, { sourceTitles: true, rules: 13 })
    expect(now.chapters).toEqual(before.chapters)
    const text = now.chapters.flatMap(chapter => chapter.paragraphs)
    expect(text).toContain('MINERVA REPRESSING THE FURY OF ACHILLES')
    expect(text).toContain('And hateful thoughts enwrap my soul in gloom;')
  })

  it('keeps a sonnet in <br/> lines whose lines open on a capitalised word after a comma (Keats, pg:8209); rules 13 ran it into prose', async () => {
    const sonnet = ['Woman! when I behold thee flippant, vain,', 'Inconstant, childish, proud, and full of fancies;', 'Without that modest softening that enhances', 'The downcast eye, repentant of the pain', 'That its mild light creates to heal again:']
    const bytes = epub({ title: 'Poems 1817', creator: 'John Keats', nav: [['IMITATION OF SPENSER.', 'a.xhtml']], docs: [['a.xhtml', page(`<h2>IMITATION OF SPENSER.</h2><blockquote><div><p>${sonnet.join('<br/>\n')}</p></div></blockquote>`)]] })
    const now = await epubToEdition(bytes, { sourceTitles: true })
    const before = await epubToEdition(bytes, { sourceTitles: true, rules: 13 })
    expect(before.chapters[0].paragraphs).toEqual([sonnet.join(' ')])
    expect(now.chapters[0].paragraphs).toEqual(sonnet)
    expect(now.chapters[0].kinds).toEqual(sonnet.map(() => 'line'))
    // A short address broken by the print still runs on, as before.
    const credits = epub({ title: 'Credits', creator: 'A. Writer', nav: [['One', 'b.xhtml']], docs: [['b.xhtml', page('<h1>One</h1><p>Major support for this volume<br/>was provided by the Foundation.</p>')]] })
    expect((await epubToEdition(credits)).chapters[0].paragraphs).toEqual(['Major support for this volume was provided by the Foundation.'])
  })

  it('keeps a long box that only opens like a producer’s note (never the book’s text)', async () => {
    const long = Array.from({ length: 60 }, () => 'The transcriber of these letters, a clerk in the counting-house, kept every word as it was written.').join(' ')
    const bytes = epub({ title: 'Letters', creator: 'A. Writer', nav: [['Letters', 'a.xhtml']], docs: [['a.xhtml', page(`<h1>Letters</h1><div><p>Transcriber’s notes, kept by the clerk:</p><p>${long}</p></div>`)]] })
    const now = await epubToEdition(bytes)
    expect(now.chapters.flatMap(chapter => chapter.paragraphs).join(' ')).toContain('Transcriber’s notes, kept by the clerk:')
  })
})
