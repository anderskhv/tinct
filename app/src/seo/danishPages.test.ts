import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import availability from '../data/editionAvailability.json'
import chapterManifest from '../data/chapterPages.generated.json'
import danishManifest from '../data/danishPages.generated.json'
import { SEO_INDEX_ALLOWLIST } from '../data/seoIndexAllowlist'
import { danishTitlesFor } from '../data/danishTitles'
import { chapterPagePlans, renderChapterPages } from './chapterPages'
import {
  danishCounterpart, danishLabel, danishLabels, danishPagePlans, renderDanishPages, DANISH_PAGE_EDITION, type DanishPagePlan,
} from './danishPages'
import { nudanskBooks } from './modernEnglishPage'
import { danishSceneSlug, nudanskBookForSlug } from './nudanskLinks'
import { DA_PAGE_COPY, EN_PAGE_COPY, danishLanguageName, englishLeaksIn } from './pageCopy'
import { renderScenePages } from './scenePages'

const holds = availability.editions as Record<string, unknown>
const available = (id: string, key: string) => !holds[`${id}/${key}`] && existsSync(`public/data/editions/${id}-${key}.json`)
const edition = (id: string, key: string) => JSON.parse(readFileSync(`public/data/editions/${id}-${key}.json`, 'utf8'))
const englishPlans = chapterPagePlans({
  available, wholeHolds: availability.wholeBooks,
  publisherPermissions: JSON.parse(readFileSync('src/data/publisherPermissions.json', 'utf8')).books,
  machineMade: new Set(['fear-and-trembling/original-en']),
})
const plans = danishPagePlans({ available, englishChapters: new Map(englishPlans.map(plan => [plan.book.id, { indexable: plan.indexable }])) })
const planOf = (id: string) => plans.find(plan => plan.book.id === id)!
const render = (plan: DanishPagePlan) => renderDanishPages({
  plan, modern: edition(plan.book.id, 'modern-da'), english: edition(plan.book.id, 'modern-en'),
  original: available(plan.book.id, 'original-en') ? edition(plan.book.id, 'original-en') : null,
})
const daBooks = danishManifest.books as Record<string, { slug: string; kind: string; english: string; indexable: boolean; chapters: number }>
const enBooks = chapterManifest.books as Record<string, { indexable: boolean }>

describe('which books get Danish pages', () => {
  it('every book offered in modern Danish (the /nudansk list) gets a book page, at its /nudansk link', () => {
    const offered = nudanskBooks().map(book => book.id).sort()
    expect(offered.length).toBeGreaterThan(70)
    expect(plans.map(plan => plan.book.id).sort()).toEqual(offered)
    // The committed manifest is what the build wrote from the same plans.
    expect(Object.keys(daBooks).sort()).toEqual(offered)
    for (const plan of plans) {
      expect(nudanskBookForSlug(plan.slug), plan.book.id).toBe(plan.book.id)
      expect(daBooks[plan.book.id].slug, plan.book.id).toBe(plan.slug)
    }
    // Slugs never collide.
    expect(new Set(plans.map(plan => plan.slug)).size).toBe(plans.length)
  })

  it('indexes chapter pages only where the English chapter pages are indexed (the allowlist); scenes as the English scenes', () => {
    for (const plan of plans) {
      const english = enBooks[plan.book.id]
      if (plan.kind === 'scenes') expect(plan.indexable, plan.book.id).toBe(true)
      else expect(plan.indexable, plan.book.id).toBe(english?.indexable ?? false)
      if (plan.indexable && plan.kind === 'chapters') expect(SEO_INDEX_ALLOWLIST, plan.book.id).toContain(plan.book.id)
      expect(daBooks[plan.book.id].indexable, plan.book.id).toBe(plan.indexable)
    }
    expect(planOf('frankenstein').indexable).toBe(true)
    expect(planOf('crito').indexable).toBe(false)
    expect(planOf('hamlet')).toMatchObject({ kind: 'scenes', english: 'scenes', indexable: true })
    // King Lear has no English chapter or scene pages: Danish chapter pages, not indexed.
    expect(planOf('king-lear')).toMatchObject({ kind: 'chapters', english: 'book', indexable: false })
  })
})

describe('labels', () => {
  it('names the English pages\' units in Danish, else "Kapitel N"', () => {
    expect(danishLabel('Letter 1')).toBe('Brev 1')
    expect(danishLabel('Part 2, Chapter 3')).toBe('Del 2, kapitel 3')
    expect(danishLabel('Book One (1805), Chapter 1')).toBe('Bog 1 (1805), kapitel 1')
    expect(danishLabel('Act 3, Scene 1')).toBe('Akt 3, scene 1')
    expect(danishLabel('Prologue')).toBe('Prolog')
    expect(danishLabel('Book I: Miss Brooke, Chapter 1')).toBeNull()
    expect(danishLabels([{ number: 1, title: 'Sara' }, { number: 2, title: 'A New Pupil' }])).toEqual(new Map([[1, 'Kapitel 1'], [2, 'Kapitel 2']]))
    expect(danishSceneSlug('act-3-scene-1')).toBe('akt-3-scene-1')
    expect(danishSceneSlug('prologue')).toBe('prolog')
    expect(danishSceneSlug('act-2-prologue')).toBe('akt-2-prolog')
  })
})

describe('the pages', () => {
  const frankenstein = render(planOf('frankenstein'))
  const crito = render(planOf('crito'))
  const kingLear = render(planOf('king-lear'))
  const hamlet = renderDanishPages({
    plan: planOf('hamlet'), modern: edition('hamlet', 'modern-da'), english: edition('hamlet', 'modern-en'), original: edition('hamlet', 'original-en'),
    originalLines: existsSync('public/data/editions/hamlet-lines.json') ? JSON.parse(readFileSync('public/data/editions/hamlet-lines.json', 'utf8')) : null,
  })
  const all = [...frankenstein, ...crito, ...kingLear, ...hamlet]

  it('are in Danish: lang="da", the Danish title and author, the modern-da text, Danish hand-overs', () => {
    for (const page of all) {
      expect(page.html, page.unit).toMatch(/^<!doctype html>\n<html lang="da"/)
      expect(page.html).toContain('<div class="lab is-desktop" lang="da"')
      expect(page.html).toContain('<meta property="og:locale" content="da_DK">')
      expect(page.html).toContain(`data-reader-edition="${DANISH_PAGE_EDITION}"`)
      expect(page.html).not.toContain('edition=modern-en')
    }
    expect(crito[0].html).toContain(`<h1 class="book-head-title">${danishTitlesFor('crito')[0]}</h1>`)
    expect(crito[0].html).toContain('<p class="book-head-author">Platon</p>')
    expect(crito[0].html).toContain(`<p id="lab-p-0" class="lab-hearing-line" data-p="0">`)
    expect(frankenstein[0].html).toContain('<title>Frankenstein på nudansk, gratis | Tinct</title>')
    // Only the title and author above the text (Anders, 2 Dec 2026): no structure pill, no "Alle 28 kapitler", no
    // "Læs på engelsk" (hreflang names the English page); the book's units stay in its description.
    expect(frankenstein[0].html).toContain('4 breve og 24 kapitler')
    expect(frankenstein[0].html).not.toMatch(/book-structure|book-head-facts|Læs på engelsk|Alle 28 kapitler|lab-passage-headline/)
    expect(frankenstein[0].html).toContain('<h1 class="book-head-title">Frankenstein</h1>\n<p class="book-head-author">Mary Shelley</p>')
    expect(frankenstein[0].html).toContain('<h2 class="sr-only">Brev 1 af 4</h2>')
    expect(frankenstein[5].html).toContain('<h1 class="book-head-title">Frankenstein<span class="sr-only">: Kapitel 1 af 24</span></h1>')
    expect(frankenstein[5].html.match(/<h1\b/g)).toHaveLength(1)
    expect(frankenstein[5].html).toContain('<a class="scene-contents" href="/nudansk/frankenstein#chapters" data-scene-keep>Indhold</a>')
    expect(frankenstein[0].html).toContain('<a class="lab-v2-library-back" href="/nudansk"')
    expect(hamlet[0].html).toContain('Hamlet af William Shakespeare: 20 scener på nudansk')
    expect(hamlet[0].html).not.toContain('5 akter · 20 scener')
  })

  it('name the other text by its language in the switch (Anders, 2 Dec 2026: "Nudansk | Engelsk")', () => {
    const switches = (html: string) => [...html.matchAll(/<div class="chapter-view-switch is-(desk|phone)"[^>]*>(.*?)<\/div>/g)]
      .map(match => `${match[1]}: ${[...match[2].matchAll(/>([^<]+)<\/button>/g)].map(button => button[1]).join(' | ')}`)
    for (const page of [frankenstein[0], frankenstein[5], hamlet[3]]) {
      expect(switches(page.html)).toEqual(['desk: Engelsk | Nudansk | Begge', 'phone: Nudansk | Engelsk'])
      expect(page.html).toContain('<div class="chapter-col chapter-col-original" lang="en">\n<p class="chapter-col-head" lang="da">Engelsk</p>')
    }
    // An original in another language is named by that language, and its column carries it.
    const fear = renderDanishPages({
      plan: planOf('fear-and-trembling'), modern: edition('fear-and-trembling', 'modern-da'), english: edition('fear-and-trembling', 'modern-en'),
      original: edition('fear-and-trembling', 'original-da'), originalKey: 'original-da',
    })
    expect(switches(fear[2].html)).toEqual(['desk: Dansk | Nudansk | Begge', 'phone: Nudansk | Dansk'])
    expect(fear[2].html).toContain('<div class="chapter-col chapter-col-original" lang="da">')
    const pinocchio = renderDanishPages({
      plan: planOf('pinocchio'), modern: edition('pinocchio', 'modern-da'), english: edition('pinocchio', 'modern-en'),
      original: edition('pinocchio', 'original-it'), originalKey: 'original-it',
    })
    expect(switches(pinocchio[2].html)).toEqual(['desk: Italiensk | Nudansk | Begge', 'phone: Nudansk | Italiensk'])
    expect(danishLanguageName('ru')).toBe('Russisk')
    expect(danishLanguageName('de')).toBe('Tysk')
    expect(danishLanguageName('xx')).toBe('Original')
  })

  it('show no English interface string', () => {
    for (const page of all) expect(englishLeaksIn(page.html), `${page.bookId} ${page.unit}`).toEqual([])
    // The check finds them on an English page.
    const english = renderChapterPages({ book: planOf('crito').book, modern: edition('crito', 'modern-en'), original: edition('crito', 'original-en'), originalKey: 'original-en', note: null, indexable: false, bookPage: true })
    expect(englishLeaksIn(english[0].html)).toEqual(expect.arrayContaining(['Continue reading', 'Contents', 'Quiz me', 'Ask about this chapter']))
    // Every Danish word of the template is in the page's table.
    expect(DA_PAGE_COPY.lang).toBe('da')
    expect(EN_PAGE_COPY.lang).toBe('en')
  })

  it('say in the margin, in Danish, what a selection offers (the page script\'s selection bar)', () => {
    for (const page of all) expect(page.html, `${page.bookId} ${page.unit}`).toContain(`<div class="lab-first-hint" data-testid="margin-first-hint">\n<p class="lab-first-hint-text">${DA_PAGE_COPY.hint}</p>`)
    expect(DA_PAGE_COPY.hint).toBe('Markér et stykke tekst for at få det forklaret eller forenklet, eller for at spørge om det.')
  })

  it('carry the edition note /nudansk uses, sentence for sentence', () => {
    for (const page of all) expect(page.html).toContain('<p class="chapter-note"><strong>Sådan er udgaven lavet.</strong> Lavet med AI ud fra Tincts moderne engelske udgave. En vej ind, ikke en videnskabelig oversættelse. Originalen er altid ét tryk væk.</p>')
  })

  it('are noindex exactly where the English chapter pages are; the book page never', () => {
    const noindex = (html: string) => html.includes('<meta name="robots" content="noindex, follow">')
    for (const pages of [frankenstein, crito, kingLear, hamlet]) expect(noindex(pages[0].html)).toBe(false)
    for (const page of frankenstein.slice(1)) expect(noindex(page.html)).toBe(false)
    for (const page of crito.slice(1)) expect(noindex(page.html)).toBe(true)
    for (const page of kingLear.slice(1)) expect(noindex(page.html)).toBe(true)
    for (const page of hamlet.slice(1)) expect(noindex(page.html)).toBe(false)
  })

  it('name their English pages (hreflang) where both may be indexed, with self canonicals', () => {
    const links = (html: string) => [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map(match => `${match[1]} ${match[2]}`)
    expect(links(frankenstein[0].html)).toEqual(['en https://tinct.app/read/frankenstein', 'da https://tinct.app/nudansk/frankenstein', 'x-default https://tinct.app/read/frankenstein'])
    expect(frankenstein[0].html).toContain('<link rel="canonical" href="https://tinct.app/nudansk/frankenstein">')
    const ch5 = frankenstein.find(page => page.unit === 'kapitel-5')!
    expect(links(ch5.html)).toEqual(['en https://tinct.app/read/frankenstein/chapter-5', 'da https://tinct.app/nudansk/frankenstein/kapitel-5', 'x-default https://tinct.app/read/frankenstein/chapter-5'])
    expect(ch5.html).toContain('<link rel="canonical" href="https://tinct.app/nudansk/frankenstein/kapitel-5">')
    const scene = hamlet.find(page => page.unit === 'akt-3-scene-1')!
    expect(links(scene.html)).toContain('en https://tinct.app/read/hamlet/act-3-scene-1')
    expect(links(kingLear[0].html)).toContain('en https://tinct.app/read/king-lear')
    // Noindex pages name no pair.
    for (const page of [...crito.slice(1), ...kingLear.slice(1)]) expect(links(page.html), page.unit).toEqual([])

    // And the English pages name the Danish ones.
    const english = renderChapterPages({
      book: planOf('frankenstein').book, modern: edition('frankenstein', 'modern-en'), original: edition('frankenstein', 'original-en'), originalKey: 'original-en',
      note: null, indexable: true, bookPage: true, danish: danishCounterpart('frankenstein'),
    })
    expect(links(english[0].html)).toEqual(['en https://tinct.app/read/frankenstein', 'da https://tinct.app/nudansk/frankenstein', 'x-default https://tinct.app/read/frankenstein'])
    expect(links(english.find(page => page.chapterNumber === 5)!.html)).toContain('da https://tinct.app/nudansk/frankenstein/kapitel-5')
    const englishCrito = renderChapterPages({
      book: planOf('crito').book, modern: edition('crito', 'modern-en'), original: edition('crito', 'original-en'), originalKey: 'original-en',
      note: null, indexable: false, bookPage: true, danish: danishCounterpart('crito'),
    })
    expect(links(englishCrito[0].html)).toContain('da https://tinct.app/nudansk/kriton')
    expect(links(englishCrito[2].html)).toEqual([])
    const englishScenes = renderScenePages({ book: planOf('hamlet').book, modern: edition('hamlet', 'modern-en'), original: edition('hamlet', 'original-en'), danish: danishCounterpart('hamlet') })
    expect(links(englishScenes.find(page => page.slug === 'act-3-scene-1')!.html)).toContain('da https://tinct.app/nudansk/hamlet/akt-3-scene-1')
  })

  it('give a BreadcrumbList with Danish names', () => {
    const ld = (html: string) => JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)![1])
    const crumbs = (html: string) => ld(html)['@graph'].find((node: { '@type': string }) => node['@type'] === 'BreadcrumbList').itemListElement.map((item: { name: string; item: string }) => `${item.name} ${item.item}`)
    expect(crumbs(crito[0].html)).toEqual(['Klassikere på nudansk https://tinct.app/nudansk', 'Kriton https://tinct.app/nudansk/kriton'])
    expect(crumbs(crito[2].html)).toEqual(['Klassikere på nudansk https://tinct.app/nudansk', 'Kriton https://tinct.app/nudansk/kriton', 'Kapitel 2 https://tinct.app/nudansk/kriton/kapitel-2'])
    expect(ld(crito[0].html)['@graph'][0]).toMatchObject({ '@type': 'Book', inLanguage: 'da', name: 'Kriton' })
  })
})
