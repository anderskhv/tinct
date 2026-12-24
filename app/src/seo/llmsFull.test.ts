import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { BOOKS } from '../data/bookRegistry'
import availability from '../data/editionAvailability.json'
import danishPages from '../data/danishPages.generated.json'
import { llmsStructure } from './llmsFull'

/** What `npm run build` writes to public/llms-full.txt (scripts/seo/build-llms-txt.mjs), from the committed inputs. */
let full = ''
beforeAll(() => {
  full = execFileSync(process.execPath, ['scripts/seo/build-llms-txt.mjs', '--stdout'], { encoding: 'utf8' })
}, 60_000)

const bookUrls = (text: string) => [...text.matchAll(/^- URL: (https:\/\/tinct\.app\/read\/[a-z0-9-]+)$/gm)].map(match => match[1])

describe('llms-full.txt (src/seo/llmsFull.ts)', () => {
  it('lists the live books, each with its author, address and editions', () => {
    for (const id of ['fear-and-trembling', 'the-manual', 'gilgamesh', 'odyssey', 'hamlet', 'war-and-peace']) {
      expect(full).toContain(`- URL: https://tinct.app/read/${id}\n`)
    }
    const manual = full.slice(full.indexOf('### The Manual'), full.indexOf('### ', full.indexOf('### The Manual') + 4))
    expect(manual).toContain('- Author: Epictetus')
    expect(manual).toContain('- Structure: 52 sections')
    expect(manual).toContain("- Modern English drafted from: George Long's public-domain translation (1877)")
    expect(manual).toContain('- Modern English (modern-en): yes')
    expect(manual).toContain(`- Modern Danish (modern-da): yes, https://tinct.app/nudansk/${danishPages.books['the-manual'].slug}`)
    expect(manual).toContain('- Audio narration: English, Danish')
    expect(full).toContain('- Structure: 5 acts · 20 scenes')
  })

  it('leaves out wholly held books and the country-restricted book, whose address answers 451 in some countries', () => {
    expect(availability.wholeBooks.length).toBeGreaterThan(0)
    for (const id of [...availability.wholeBooks, 'master-and-margarita']) expect(full).not.toContain(`/read/${id}`)
    expect(full).not.toContain(`nudansk/${danishPages.books['master-and-margarita'].slug}`)
  })

  it('names exactly the book pages the sitemap lists, once each, in a stable order', () => {
    const urls = bookUrls(full)
    expect(new Set(urls).size).toBe(urls.length)
    // The book pages are in sitemap-core.xml, the Danish pages in sitemap-nudansk.xml (the sitemap index's children).
    const sitemap = readFileSync('public/sitemap-core.xml', 'utf8') + readFileSync('public/sitemap-nudansk.xml', 'utf8')
    const listed = [...sitemap.matchAll(/<loc>(https:\/\/tinct\.app\/read\/[a-z0-9-]+)<\/loc>/g)].map(match => match[1])
    expect([...urls].sort()).toEqual([...new Set(listed)].sort())
    for (const url of urls) expect(BOOKS.some(book => url.endsWith(`/read/${book.id}`))).toBe(true)
    // Every Danish link is a /nudansk page the sitemap lists.
    for (const [, slug] of full.matchAll(/https:\/\/tinct\.app\/nudansk\/([a-z0-9-]+)/g)) {
      expect(sitemap).toContain(`<loc>https://tinct.app/nudansk/${slug}</loc>`)
    }
    expect(execFileSync(process.execPath, ['scripts/seo/build-llms-txt.mjs', '--stdout'], { encoding: 'utf8' })).toBe(full)
  }, 60_000)

  it('keeps the approved edition-note wording and never claims human review', () => {
    expect(full).toContain('drafted with AI from a public-domain translation')
    expect(full).toContain('then checked by a separate AI review against that source')
    expect(full).not.toMatch(/human (?:review|editor|check)|reviewed by (?:a )?human|proofread/i)
  })

  it('counts a play without scene pages by its acts and scenes', () => {
    const chapters = ['Act 1, Scene 1 — A heath', 'Act 1, Scene 2 — A camp', 'Act 2, Scene 1 — A hall', 'Epilogue'].map((title, index) => ({ number: index + 1, title }))
    expect(llmsStructure({ chapters, scenes: false })).toBe('2 acts · 3 scenes + epilogue')
    expect(llmsStructure({ chapters: [], scenes: false })).toBeNull()
  })
})

describe('llms.txt', () => {
  it('stays short, links the full catalogue and keeps the hub pages', () => {
    const short = readFileSync('public/llms.txt', 'utf8')
    expect(short).toContain('https://tinct.app/llms-full.txt')
    for (const path of ['/modern-english', '/nudansk', '/shakespeare', '/read/{book}/chapter-N']) expect(short).toContain(`https://tinct.app${path}`)
    expect(short.split('\n').length).toBeLessThan(60)
  })
})
