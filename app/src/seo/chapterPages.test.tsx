import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { BOOKS } from '../data/bookRegistry'
import availability from '../data/editionAvailability.json'
import manifest from '../data/chapterPages.generated.json'
import notes from '../data/editionNotes.generated.json'
import { SEO_INDEX_ALLOWLIST } from '../data/seoIndexAllowlist'
import { editionNoteText, editionSource } from '../data/editionSources'
import {
  chapterLabels, chapterOwnLabel, chapterPagePlans, chapterPageTitle, chapterPageTitles, chapterUnitAndHeading, ownLabelCounts, renderChapterPages, renderShelfHubs, shelfHubDescription,
} from './chapterPages'
import { paragraphPlainText } from './scenePages'
import { chapterPositions, curlyQuotes, headingCase } from './bookStructure'
import { JSDOM } from 'jsdom'

const edition = (id: string, key: string) => JSON.parse(readFileSync(`public/data/editions/${id}-${key}.json`, 'utf8'))
const book = (id: string) => BOOKS.find(entry => entry.id === id)!
const plans = chapterPagePlans({
  available: (id, key) => !(availability.editions as Record<string, unknown>)[`${id}/${key}`] && existsSync(`public/data/editions/${id}-${key}.json`),
  wholeHolds: availability.wholeBooks,
  publisherPermissions: JSON.parse(readFileSync('src/data/publisherPermissions.json', 'utf8')).books,
  machineMade: new Set(['fear-and-trembling/original-en']),
})
const planOf = (id: string) => plans.find(plan => plan.book.id === id)

describe('which books get chapter pages', () => {
  it('every book with an unheld Modern English edition, except the Shakespeare plays, held and in-copyright books', () => {
    expect(planOf('moby-dick')).toBeTruthy()
    expect(planOf('odyssey')).toBeTruthy()
    for (const id of ['hamlet', 'king-lear', 'the-tempest']) expect(planOf(id), id).toBeUndefined()
    for (const id of availability.wholeBooks) expect(planOf(id), id).toBeUndefined()
    expect(planOf('bible')).toBeUndefined()
    expect(planOf('the-sovereign-child')).toBeUndefined()
    for (const plan of plans) expect(plan.book.author, plan.book.id).not.toBe('William Shakespeare')
    // The committed manifest is what the build wrote from the same plan.
    expect(Object.keys(manifest.books).sort()).toEqual(plans.map(plan => plan.book.id).sort())
  })

  it('indexes only the allowlist, and only a book whose source the registry names', () => {
    // Wave 2 (Anders, 19 Nov 2026): the Odyssey, the Oresteia and Beowulf; the Histories left on 1 Dec 2026.
    // Wave 3 (Anders, 1 Dec 2026): nine books already getting page-1 impressions.
    // Wave 4 (Anders, 10 Dec 2026): seven books with Bing and Copilot demand, and The Manual for his book club, each with
    // a public-domain source and note.
    expect(SEO_INDEX_ALLOWLIST).toHaveLength(35)
    for (const id of ['iliad', 'the-republic', 'divine-comedy', 'symposium', 'meditations', 'jungle-book', 'a-little-princess', 'the-manual']) {
      expect(plans.find(plan => plan.book.id === id)?.indexable, id).toBe(true)
      expect((notes.books as Record<string, string>)[id], id).toBeTruthy()
    }
    expect(SEO_INDEX_ALLOWLIST).not.toContain('the-histories')
    expect(SEO_INDEX_ALLOWLIST).not.toContain('master-and-margarita')
    const indexable = plans.filter(plan => plan.indexable).map(plan => plan.book.id).sort()
    expect(indexable).toEqual(SEO_INDEX_ALLOWLIST.slice().sort())
    // The Maudes' Ivan Ilyich has its year since 1 Dec 2026 (the 1935 World's Classics edition), so it is indexed.
    expect(editionSource(book('ivan-ilyich'))).toEqual({ kind: 'translation', translator: 'Louise & Aylmer Maude', year: 1935 })
    expect(planOf('ivan-ilyich')!.indexable).toBe(true)
    // The Histories keeps its chapter pages, noindex, follow; its book page stays indexed (renderChapterPages).
    expect(planOf('the-histories')!.indexable).toBe(false)
    for (const plan of plans) expect((manifest.books as Record<string, { indexable: boolean }>)[plan.book.id].indexable, plan.book.id).toBe(plan.indexable)
  })

  it('sets the original beside the Modern English: original-en, else the book\'s own-language original', () => {
    expect(planOf('moby-dick')!.originalKey).toBe('original-en')
    expect(planOf('master-and-margarita')!.originalKey).toBe('original-ru')
    // Fear and Trembling's "original-en" is machine-made: never shown as an original.
    expect(planOf('fear-and-trembling')!.originalKey).toBe('original-da')
  })
})

describe('the edition note', () => {
  it('uses Anders\'s exact wording, filled from the registry', () => {
    expect(editionNoteText(editionSource(book('crime-and-punishment'))!)).toBe("Tinct's modern English is drafted with AI from Constance Garnett's public-domain translation (1914), then checked by a separate AI review against that translation. The original is one tap away, and if you spot a mistake, tell us.")
    expect(editionNoteText(editionSource(book('moby-dick'))!)).toBe("Tinct's modern English is drafted with AI from Herman Melville's original text, then checked by a separate AI review against it. The original is one tap away, and if you spot a mistake, tell us.")
    expect((notes.books as Record<string, string>)['moby-dick']).toBe("<strong>How this edition was made.</strong> Tinct's modern English is drafted with AI from Herman Melville's original text, then checked by a separate AI review against it. The original is one tap away, and if you spot a mistake, tell us.")
    // Federalist Papers: several authors, named as in ENGLISH_ORIGINAL_AUTHORS (1 Dec 2026, a draft for Anders).
    expect(editionNoteText(editionSource(book('federalist-papers'))!)).toBe("Tinct's modern English is drafted with AI from Hamilton, Madison and Jay's original text, then checked by a separate AI review against it. The original is one tap away, and if you spot a mistake, tell us.")
    // Every note is one of the two sentences with only the registry's values filled in.
    const translated = /^<strong>How this edition was made\.<\/strong> Tinct's modern English is drafted with AI from (.+)'s public-domain translation \((\d{3,4})\), then checked by a separate AI review against that translation\. The original is one tap away, and if you spot a mistake, tell us\.$/
    const english = /^<strong>How this edition was made\.<\/strong> Tinct's modern English is drafted with AI from (.+)'s original text, then checked by a separate AI review against it\. The original is one tap away, and if you spot a mistake, tell us\.$/
    for (const [id, note] of Object.entries(notes.books as Record<string, string>)) {
      const source = editionSource(book(id))!
      const match = note.match(source.kind === 'translation' ? translated : english)
      expect(match, id).toBeTruthy()
      expect(match![1].replace(/&amp;/g, '&'), id).toBe(source.kind === 'translation' ? source.translator : source.author)
    }
  })

  it('has no note for a book whose source is unknown', () => {
    for (const id of ['imitation-of-christ', 'fear-and-trembling', 'master-and-margarita', 'pinocchio', 'grimms-fairy-tales', 'arabian-nights']) {
      expect(editionSource(book(id)), id).toBeNull()
      expect((notes.books as Record<string, string>)[id], id).toBeUndefined()
    }
  })
})

describe('chapter titles', () => {
  it.each([
    ['Chapter 1 — Loomings', 'Chapter 1'],
    ['Book One (1805) — Chapter 1', 'Book One (1805), Chapter 1'],
    ['Part 1, Chapter 1', 'Part 1, Chapter 1'],
    ['Epilogue, Chapter 2', 'Epilogue, Chapter 2'],
    ['Book I: Miss Brooke — Chapter I', 'Book I: Miss Brooke, Chapter I'],
    ['Book 1 — The gods in council—Athena’s visit to Ithaca', 'Book 1'],
    ["Epilogue — The Drama's Done", 'Epilogue'],
    ['Letter 1', 'Letter 1'],
    ['Chapter XXXIV', 'Chapter XXXIV'],
    ['Chapter 1. Of Sense', 'Chapter 1'],
    ['Inferno, Canto 1', 'Inferno, Canto 1'],
    ['Sara', null],
    ['I. Fyodor Pavlovitch Karamazov', null],
    ['1. Never talk to strangers', null],
  ])('%s → %s', (title, label) => expect(chapterOwnLabel(title)).toBe(label))

  it('uses the book\'s own labels only when every chapter has a distinct one, else Chapter N', () => {
    expect(chapterLabels(edition('moby-dick', 'modern-en').chapters).get(136)).toBe('Epilogue')
    // Anna Karenina numbers its chapters within each part: "Chapter 19" twice.
    expect(chapterLabels(edition('anna-karenina', 'modern-en').chapters).get(239)).toBe('Chapter 239')
    // War and Peace's books carry their years, some a span ("Book Five (1806 - 07)"), and "Fourteen" is not "Four".
    const warAndPeace = chapterLabels(edition('war-and-peace', 'modern-en').chapters)
    expect(warAndPeace.get(1)).toBe('Book One (1805), Chapter 1')
    expect(new Set(warAndPeace.values()).size).toBe(365)
    expect([...warAndPeace.values()].filter(label => label.startsWith('Book Fourteen (1812), '))).toHaveLength(19)
    expect(warAndPeace.get(365)).toBe('Second Epilogue, Chapter 12')
  })

  // Anders, 10 Dec 2026: the book, its own unit and number, then the edition's heading; at most 60 characters.
  it('titles a chapter by its unit and the edition\'s heading, cutting the heading and never the unit', () => {
    const odyssey = { id: 'odyssey', title: 'The Odyssey', author: 'Homer' }
    expect(chapterPageTitle(odyssey, 'Book 8', 'Banquet in the house of Alcinous—the games')).toBe('Odyssey Book 8: Banquet in the house of Alcinous | Tinct')
    const federalist = { id: 'federalist-papers', title: 'The Federalist Papers', author: 'Hamilton, Madison and Jay' }
    expect(chapterPageTitle(federalist, 'No. 47', 'The Particular Structure of the New Government and the Distribution of Power Among Its Different Parts. (Madison)')).toBe('Federalist No. 47: The Particular Structure… | Tinct')
    // Anders, 10 Dec 2026: "Divine Comedy, Inferno Canto N: {heading} | Tinct"; the heading is cut, never the book or unit.
    const comedy = { id: 'divine-comedy', title: 'The Divine Comedy', author: 'Dante Alighieri' }
    expect(chapterPageTitle(comedy, 'Inferno, Canto 27')).toBe('Divine Comedy, Inferno Canto 27 in modern English | Tinct')
    expect(chapterPageTitle(comedy, 'Purgatorio, Canto 33')).toBe('Divine Comedy, Purgatorio Canto 33 in modern English | Tinct')
    expect(chapterPageTitle(comedy, 'Inferno, Canto 3', 'The gate of Hell and the souls of the neutral who lived without praise or blame')).toBe('Divine Comedy, Inferno Canto 3: The gate of Hell… | Tinct')
    expect(chapterPageTitle({ id: 'moby-dick', title: 'Moby Dick', author: 'Herman Melville' }, 'Chapter 1', 'Loomings')).toBe('Moby Dick Chapter 1: Loomings | Tinct')
    // No heading in the edition: none is made.
    expect(chapterPageTitle({ id: 'jane-eyre', title: 'Jane Eyre', author: 'Charlotte Brontë' }, 'Chapter 5')).toBe('Jane Eyre, Chapter 5 in modern English | Tinct')
    const warAndPeace = { id: 'war-and-peace', title: 'War and Peace', author: 'Leo Tolstoy' }
    expect(chapterPageTitle(warAndPeace, 'Book One (1805), Chapter 1')).toBe('War and Peace, Book 1, Chapter 1 in modern English | Tinct')
    expect(chapterPageTitle(warAndPeace, 'Book Fifteen (1812 - 13), Chapter 20')).toBe('War and Peace, Book 15, Chapter 20 in modern English | Tinct')
    expect(chapterPageTitle(warAndPeace, 'First Epilogue (1813 - 20), Chapter 16')).toBe('War and Peace, First Epilogue, Chapter 16 | Tinct')
    // A heading too long to leave 16 characters of itself is left out; a chapter with no unit is named by its heading.
    expect(chapterPageTitle({ id: 'brothers-karamazov', title: 'The Brothers Karamazov', author: 'Fyodor Dostoevsky' }, 'Chapter 36', 'V. The Grand Inquisitor')).toBe('The Brothers Karamazov, Chapter 36 in modern English | Tinct')
    expect(chapterPageTitle({ id: 'the-prince', title: 'The Prince', author: 'Niccolò Machiavelli' }, null, "Dedication: To Lorenzo de' Medici")).toBe("The Prince, Dedication: To Lorenzo de' Medici | Tinct")
    expect(chapterPageTitle({ id: 'antigone', title: 'Antigone', author: 'Sophocles' }, null, 'Parodos')).toBe('Antigone, Parodos in modern English | Tinct')
    const long = chapterPageTitle({ id: 'x', title: 'The Story of King Arthur and His Knights of the Round Table Retold', author: 'A' }, 'Part 1, Chapter 3')
    expect(long.length).toBeLessThanOrEqual(60)
    expect(long.endsWith(', Part 1, Chapter 3 | Tinct')).toBe(true)
  })

  it('sets a heading in capitals in title case, with the same words, and leaves any other heading as it is', () => {
    expect(headingCase('PRELIMINARY RECKONING')).toBe('Preliminary Reckoning')
    expect(headingCase('THE ATTACK BY STRATAGEM')).toBe('The Attack by Stratagem')
    expect(headingCase('THE EMPLOYMENT OF SPIES')).toBe('The Employment of Spies')
    expect(headingCase('GROUND')).toBe('Ground')
    expect(headingCase('OF THE RISE AND PROGRESS OF CITIES AND TOWNS, AFTER THE FALL OF THE ROMAN EMPIRE.')).toBe('Of the Rise and Progress of Cities and Towns, After the Fall of the Roman Empire.')
    expect(headingCase('BOOK II: THE WAY TO GO IN')).toBe('Book II: The Way to Go In')
    expect(headingCase('A SELF-EVIDENT TRUTH')).toBe('A Self-Evident Truth')
    expect(headingCase('Banquet in the house of Alcinous—the games')).toBe('Banquet in the house of Alcinous—the games')
    expect(headingCase('Act 1, Scene 5')).toBe('Act 1, Scene 5')
  })

  it('takes the unit and the heading from the chapter\'s own title', () => {
    const of = (id: string, number: number) => {
      const chapters = edition(id, 'modern-en').chapters
      const label = chapterPositions(chapterLabels(chapters)).get(number)!.label
      return chapterUnitAndHeading(chapters.find((chapter: { number: number }) => chapter.number === number).title, label, ownLabelCounts(chapters))
    }
    expect(of('odyssey', 8)).toEqual({ unit: 'Book 8', heading: 'Banquet in the house of Alcinous—the games' })
    expect(of('beowulf', 2)).toEqual({ unit: 'Fitt II', heading: "Scyld's Successors — Hrothgar's Great Mead-hall" })
    expect(of('jane-eyre', 5)).toEqual({ unit: 'Chapter 5', heading: null })
    expect(of('jane-eyre', 38)).toEqual({ unit: 'Chapter 38', heading: 'Conclusion' })
    // The Prince opens with its dedication, so its "Chapter 1" is the edition's second chapter.
    expect(of('the-prince', 1)).toEqual({ unit: null, heading: "Dedication: To Lorenzo de' Medici" })
    expect(of('the-prince', 2)).toEqual({ unit: 'Chapter 1', heading: 'How Many Kinds of Principalities There Are' })
    // Anna Karenina's "Chapter 1" opens each of its eight parts: the page's own number stays the unit.
    expect(of('anna-karenina', 35)).toEqual({ unit: 'Chapter 35', heading: null })
    // The edition sets the Art of War's headings in capitals ("OPERATIONS OF WAR"): title case, the same words (Anders, 10 Dec 2026).
    expect(of('the-art-of-war', 2)).toEqual({ unit: 'Chapter 2', heading: 'Operations of War' })
    expect(of('the-art-of-war', 3)).toEqual({ unit: 'Chapter 3', heading: 'The Attack by Stratagem' })
    expect(of('descartes-meditations', 2)).toEqual({ unit: null, heading: 'Preface to the Reader' })
    expect(of('descartes-meditations', 5)).toEqual({ unit: 'Meditation 2', heading: 'Of the Nature of the Human Mind, And That It Is More Easily Known Than the Body' })
  })

  it('gives every page of every book its own title, within 60 characters', () => {
    for (const id of Object.keys((manifest as { books: Record<string, unknown> }).books)) {
      const chapters = edition(id, 'modern-en').chapters
      const titles = [...chapterPageTitles(book(id), chapters, chapterPositions(chapterLabels(chapters))).values()]
      expect(titles).toHaveLength(chapters.length)
      expect(new Set(titles).size, id).toBe(titles.length)
      for (const title of titles) {
        expect(title.length, title).toBeLessThanOrEqual(60)
        expect(title.endsWith(' | Tinct'), title).toBe(true)
      }
    }
  })
})

describe('a chapter page', () => {
  const moby = renderChapterPages({ book: book('moby-dick'), modern: edition('moby-dick', 'modern-en'), original: edition('moby-dick', 'original-en'), originalKey: 'original-en', note: (notes.books as Record<string, string>)['moby-dick'], indexable: true })
  // A book that is not on the allowlist and whose source is unknown (the Art of War was this fixture until Wave 3).
  const unlisted = renderChapterPages({ book: book('imitation-of-christ'), modern: edition('imitation-of-christ', 'modern-en'), original: edition('imitation-of-christ', 'original-en'), originalKey: 'original-en', note: null, indexable: false })

  // Since 19 Nov 2026 (docs/seo-brief-2026-11-19.md): "of N" titles, the first chapter's canonical is the book page,
  // curly quotes in the Modern English, Modern English alone by default with the original in the HTML behind a switch.
  it('is the whole chapter in both versions as HTML, indexable, the first chapter pointing at the book page', () => {
    const page = moby[0].html
    expect(moby).toHaveLength(136)
    expect(page).toContain('<title>Moby Dick Chapter 1: Loomings | Tinct</title>')
    expect(page).toContain('<link rel="canonical" href="https://tinct.app/read/moby-dick">')
    expect(moby[1].html).toContain('<link rel="canonical" href="https://tinct.app/read/moby-dick/chapter-2">')
    expect(page).toContain('data-view="modern"')
    expect(page).not.toMatch(/name="robots"/)
    const modern = edition('moby-dick', 'modern-en').chapters[0].paragraphs as string[]
    const original = edition('moby-dick', 'original-en').chapters[0].paragraphs as string[]
    const text = page.replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&')
    for (const paragraph of [...modern.map(curlyQuotes), ...original]) expect(text).toContain(paragraphPlainText(paragraph).slice(0, 80))
    expect(page).toContain('<p class="chapter-col-head">Modern English</p>')
    expect(page).toContain('<p class="chapter-col-head" lang="en">Original (1851)</p>')
    expect(page).toContain("How this edition was made.</strong> Tinct's modern English is drafted with AI from Herman Melville's original text")
  })

  it('numbers only the Modern English paragraphs, as the reader counts them (selections hand over in its words)', () => {
    const page = moby[2].html
    const modern = edition('moby-dick', 'modern-en').chapters[2].paragraphs as string[]
    expect(page.match(/ data-p="/g)).toHaveLength(modern.length)
    expect(page).toContain(`id="lab-p-${modern.length - 1}" class="lab-hearing-line" data-p="${modern.length - 1}"`)
    expect(page).toMatch(/id="orig-p-0" class="lab-hearing-line">/)
  })

  it('navigates previous, next and contents, and hands over to the reader with Primer, Recap and the ask field', () => {
    const page = moby[1].html
    expect(page).toContain('<a href="/read/moby-dick" rel="prev" data-scene-keep>← Chapter 1</a>')
    expect(page).toContain('<a class="chapter-continue-link" href="/read/moby-dick/chapter-3" rel="next" data-scene-keep>Continue reading: Chapter 3 of 135 <span aria-hidden="true">→</span></a>')
    expect(page).toContain('<p class="chapter-saved" data-place-note hidden>Your place is saved on this device. No account needed.</p>')
    expect(page.indexOf('class="chapter-continue"')).toBeLessThan(page.indexOf('class="lab-chapter-end"'))
    expect(page).toContain('<a href="/read/moby-dick/chapter-3" rel="next" data-scene-keep>Chapter 3 →</a>')
    expect(page).toContain('<a class="scene-contents" href="/read/moby-dick#chapters" data-scene-keep>Contents</a>')
    expect(page).toContain('href="/reader?book=moby-dick&amp;chapter=2&amp;edition=modern-en#scene=primer" data-scene-action="primer"')
    expect(page).toContain('Primer for Chapter 2')
    expect(page).toContain('Highlight any passage to have it explained, simplified, or to ask about it.')
    expect(page).toContain('data-scene-ask')
    expect(page).toContain('<script type="module" src="__TINCT_SCENE_ASSET_scene-page.js__"></script>')
  })

  it('is noindex, follow for a book not on the allowlist, and has no note when the source is unknown', () => {
    expect(SEO_INDEX_ALLOWLIST).not.toContain('imitation-of-christ')
    expect(unlisted[1].html).toContain('<meta name="robots" content="noindex, follow">')
    expect(unlisted[1].html).toContain('<link rel="canonical" href="https://tinct.app/read/imitation-of-christ/chapter-2">')
    expect(unlisted[1].html).not.toContain('How this edition was made.')
  })
})

describe('shelf hubs', () => {
  const hubs = renderShelfHubs({
    books: [
      { id: 'crime-and-punishment', title: 'Crime and Punishment', modern: true, cover: '/covers/v2/crime-and-punishment.webp' },
      { id: 'master-and-margarita', title: 'The Master and Margarita', modern: true, cover: null },
      { id: 'the-sovereign-child', title: 'The Sovereign Child', modern: false, cover: null },
      { id: 'meditations', title: 'Meditations', modern: true, cover: null },
    ],
    indexableBooks: new Set(['crime-and-punishment']),
  })
  const hub = (id: string) => hubs.find(entry => entry.shelfId === id)!

  it('are a one-line heading, the shelf\'s line and its books (title, cover, author, year, blurb, link), nothing new written', () => {
    const russians = hub('russian-novels')
    expect(russians.heading).toBe('The Russians in modern English')
    expect(russians.bookIds).toEqual(['crime-and-punishment', 'master-and-margarita'])
    const body = russians.html.slice(russians.html.indexOf('<body>'))
    // Since 1 Dec 2026 (SEO audit): the shelf's sub line and each book's author, year and blurb, all from libraryTaxonomy.ts.
    expect(body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()).toBe('tinct Every classic in modern English Library The Russians in modern English Dostoevsky, Tolstoy and Bulgakov Crime and Punishment Fyodor Dostoevsky · 1866 A student commits a murder, then has to live with it. The Master and Margarita Mikhail Bulgakov · 1928–1940 The devil comes to 1930s Moscow; a procurator cannot forget a prisoner.')
    // Every shelf page links the listed /modern-english page (23 Nov 2026).
    expect(body).toContain('<a href="/modern-english">Every classic in modern English</a>')
    expect(body).toContain('<a href="/read/crime-and-punishment"><img src="/covers/v2/crime-and-punishment.webp"')
  })

  it('each have their own meta description, from the shelf\'s line and its books, and a breadcrumb', () => {
    const descriptions = hubs.map(entry => new JSDOM(entry.html).window.document.querySelector('meta[name="description"]')!.getAttribute('content')!)
    expect(new Set(descriptions).size).toBe(hubs.length)
    for (const description of descriptions) expect(description.length).toBeLessThanOrEqual(155)
    // The Master and Margarita is not offered in every country: it is not named, and the count is left out.
    expect(descriptions[hubs.indexOf(hub('russian-novels'))]).toBe('Dostoevsky, Tolstoy and Bulgakov. Books to read free on Tinct in modern English: Crime and Punishment and more.')
    expect(shelfHubDescription('Doubles, monsters, dark houses', [{ id: 'frankenstein', title: 'Frankenstein' }, { id: 'dracula', title: 'Dracula' }], true)).toBe('Doubles, monsters, dark houses. 2 books to read free on Tinct in modern English: Frankenstein and Dracula.')
    const graph = JSON.parse(new JSDOM(hub('russian-novels').html).window.document.querySelector('script[type="application/ld+json"]')!.textContent!)['@graph']
    expect(graph.map((node: { '@type': string }) => node['@type'])).toEqual(['CollectionPage', 'BreadcrumbList'])
    expect(graph[1].itemListElement.map((item: { item: string }) => item.item)).toEqual(['https://tinct.app/read/', 'https://tinct.app/read/shelf/russian-novels'])
  })

  it('are indexable only when they list an allowlisted book', () => {
    expect(hub('russian-novels').indexable).toBe(true)
    expect(hub('russian-novels').html).not.toMatch(/name="robots"/)
    expect(hub('stoics').indexable).toBe(false)
    expect(hub('stoics').html).toContain('<meta name="robots" content="noindex, follow">')
    // "in modern English" only when every book listed has it.
    expect(hub('critical-rationalism').heading).toBe('Critical Rationalism')
  })
})

describe('the book page', () => {
  const pages = renderChapterPages({ book: book('jane-eyre'), modern: edition('jane-eyre', 'modern-en'), original: edition('jane-eyre', 'original-en'), originalKey: 'original-en', note: (notes.books as Record<string, string>)['jane-eyre'], indexable: true, bookPage: true })
  const doc = new JSDOM(pages[0].html).window.document

  it('is the first chapter under the book\'s header, with the plain chapter list below (docs/seo-brief-2026-11-19.md §1, §3, §4)', () => {
    expect(pages[0].chapterNumber).toBe(0)
    expect(pages).toHaveLength(39)
    expect(doc.title).toBe('Read Jane Eyre online free, in modern English | Tinct')
    expect(doc.querySelector('meta[name="description"]')!.getAttribute('content')).toBe("Jane Eyre has 38 chapters. Read the full text free online in modern English, with Charlotte Brontë's original one tap away. No sign-up, no ads.")
    expect(doc.querySelector('link[rel="canonical"]')!.getAttribute('href')).toBe('https://tinct.app/read/jane-eyre')
    expect(doc.querySelector('h1')!.textContent).toBe('Jane Eyre')
    expect(doc.querySelector('.book-head-author')!.textContent).toBe('Charlotte Brontë')
    // Only the title and author above the text (Anders, 2 Dec 2026): no structure pill, no "All 38 chapters", the
    // chapter named in a hidden h2; the list is reached by the end-of-chapter Contents link.
    expect(doc.querySelector('#book-structure')).toBeNull()
    expect(doc.querySelector('.book-head-facts:not(.book-head-shelves)')).toBeNull()
    expect(doc.querySelector('.book-head h2.sr-only')!.textContent).toBe('Chapter 1 of 38')
    expect(doc.querySelector('.scene-contents')!.getAttribute('href')).toBe('/read/jane-eyre#chapters')
    expect(doc.querySelectorAll('.chapter-col-modern p[data-p]').length).toBe(edition('jane-eyre', 'modern-en').chapters[0].paragraphs.length)
    expect(doc.querySelectorAll('.chapter-col-original p[id^="orig-p-"]').length).toBe(edition('jane-eyre', 'original-en').chapters[0].paragraphs.length)
    const list = [...doc.querySelectorAll('#chapters ol > li > a')]
    expect(list).toHaveLength(38)
    expect(list[0].getAttribute('href')).toBe('/read/jane-eyre')
    expect(list[25].getAttribute('href')).toBe('/read/jane-eyre/chapter-26')
  })

  it('puts no prompt before the text and offers the switch on desktop and phone', () => {
    expect([...doc.querySelectorAll('.chapter-view-switch.is-desk button')].map(b => `${b.textContent}:${b.getAttribute('aria-pressed')}`)).toEqual(['Original:false', 'Modern:true', 'Both:false'])
    expect([...doc.querySelectorAll('.chapter-view-switch.is-phone button')].map(b => b.textContent)).toEqual(['Modern English', 'Original'])
    expect(doc.querySelector('.lab-header-controls')!.firstElementChild!.classList.contains('chapter-view-switch')).toBe(true)
    expect(pages[0].html).not.toMatch(/reading angle|sign up|onboarding/i)
  })

  it('counts chapter 26 of 38', () => {
    const page = new JSDOM(pages[26].html).window.document
    expect(page.title).toBe('Jane Eyre, Chapter 26 in modern English | Tinct')
    // The book's title and author above the text, then the page's own h1 (Anders, 10 Dec 2026): it shows the chapter
    // and reads "Jane Eyre, Chapter 26" whole, the book's title standing above it.
    expect(page.querySelectorAll('h1')).toHaveLength(1)
    expect(page.querySelector('h1')!.textContent).toBe('Jane Eyre, Chapter 26')
    expect(page.querySelector('h1')!.outerHTML).toBe('<h1 class="chapter-name"><span class="sr-only">Jane Eyre, </span>Chapter 26</h1>')
    expect(page.querySelector('.book-head')!.firstElementChild!.outerHTML).toBe('<p class="book-head-title">Jane Eyre</p>')
    expect(page.querySelector('.book-head-author')!.textContent).toBe('Charlotte Brontë')
    // A chapter the edition gives a heading shows it after the unit, whole.
    const last = new JSDOM(pages[38].html).window.document
    expect(last.title).toBe('Jane Eyre Chapter 38: “Reader, I married him” | Tinct')
    expect(last.querySelector('h1')!.textContent).toBe('Jane Eyre, Chapter 38: Conclusion')
    expect(page.querySelector('.book-head .chapter-view-switch.is-phone')).not.toBeNull()
    expect(page.querySelector('#book-structure, .book-head-facts, .lab-passage-headline')).toBeNull()
    // The shared footer, at the very bottom.
    expect([...page.querySelectorAll('footer.site-foot a')].map(a => a.getAttribute('href'))).toEqual(['/about', '/read/', '/modern-english', '/shakespeare', '/privacy', '/terms', '/credits', '/copyright', 'mailto:contact@tinct.app'])
    expect(page.querySelector('.lab-header-chapter-label')!.textContent).toBe('Chapter 26 of 38')
    // The description is the chapter's own first words in Modern English, cut at a word within 150 characters.
    const description = page.querySelector('meta[name="description"]')!.getAttribute('content')!
    const text = curlyQuotes((edition('jane-eyre', 'modern-en').chapters[25].paragraphs as string[]).join(' '))
    expect(description.endsWith('…')).toBe(true)
    expect(description.length).toBeLessThanOrEqual(151)
    expect(description.length).toBeGreaterThan(120)
    expect(text.startsWith(description.slice(0, -1))).toBe(true)
    expect(text[description.length - 1]).toMatch(/[\s,;:—–-]/)
    expect(page.querySelector('meta[property="og:description"]')!.getAttribute('content')).toBe(description)
    expect(page.querySelector('meta[property="og:title"]')!.getAttribute('content')).toBe('Jane Eyre, Chapter 26 in modern English')
    expect(JSON.parse(page.querySelector('script[type="application/ld+json"]')!.textContent!)['@graph'][0]).toMatchObject({ '@type': 'WebPage', name: 'Jane Eyre, Chapter 26 in modern English', description })
  })

  it('names related books on the book page only, after the text and the chapter list (2 Dec 2026)', () => {
    expect(doc.querySelector('.book-related')).toBeNull()
    const related = [{ id: 'pride-and-prejudice', title: 'Pride and Prejudice' }, { id: 'wuthering-heights', title: 'Wuthering Heights' }]
    const withRelated = renderChapterPages({ book: book('jane-eyre'), modern: edition('jane-eyre', 'modern-en'), original: null, originalKey: null, note: null, indexable: true, bookPage: true, related })
    const page = new JSDOM(withRelated[0].html).window.document
    const nav = page.querySelector('nav.book-related')!
    expect(nav.textContent).toBe('Related books:Pride and PrejudiceWuthering Heights')
    expect([...nav.querySelectorAll('a')].map(a => a.getAttribute('href'))).toEqual(['/read/pride-and-prejudice', '/read/wuthering-heights'])
    expect(nav.previousElementSibling!.id).toBe('chapters')
    expect(withRelated.slice(1).every(chapter => !chapter.html.includes('book-related'))).toBe(true)
  })
})
