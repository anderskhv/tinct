// @vitest-environment jsdom
/**
 * The library's "so far" summary (`/api/lab-recap`, a paid AI route) is asked for when a book in progress has been
 * the desk's hero for 900 ms, under the owner's rules (preReader/recapSummaryClient.ts: away five minutes or more,
 * not straight back from its reader). Opening the book is the reader leaving: the request still waiting is not sent
 * (read-through 2, bug D, 11 Dec 2026: a recap went out as the Bible opened from the library).
 */
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../public/lab/library_2/catalogue.js?v=20261120shelf', () => ({ readingApi: async () => ({}), loadCatalogueData: async () => ({ books: [] }) }))
if (!HTMLImageElement.prototype.decode) HTMLImageElement.prototype.decode = () => Promise.resolve()

const row = (bookId: string) => ({ bookId, title: bookId, author: '', cover: `/lab/library_2/assets/${bookId}.jpg`, tone: null, chapterLabel: 'Chapter 1', headline: '', percent: 10, recap: null })

async function mount() {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 })
  window.matchMedia = ((query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia
  // @ts-expect-error -- plain browser module of the library page
  const { createReadingTable } = await import('../public/lab/library_2/reading-table.js')
  const hero = document.createElement('div')
  document.body.append(hero)
  const onOpen = vi.fn(async () => {})
  const summaryFor = vi.fn(async () => ({ status: 'none', text: null }))
  createReadingTable(hero, { table: { mode: 'returning', reading: [row('bible'), row('moby-dick')], finished: [] }, onOpen, summaryFor, enabled: () => true, initial: null })
  await vi.waitFor(() => expect(hero.querySelector('#rt-continue')).toBeTruthy())
  return { hero, onOpen, summaryFor }
}
const asked = (summaryFor: ReturnType<typeof vi.fn>) => summaryFor.mock.calls.filter(call => (call[1] as { request?: boolean })?.request === true)

afterEach(() => { document.body.innerHTML = ''; document.body.className = '' })

describe('the library hero\'s "so far" summary and opening a book', () => {
  it('a book that stays the hero asks for its summary after 900 ms (the owner\'s rule, unchanged)', async () => {
    const { summaryFor } = await mount()
    await vi.waitFor(() => expect(asked(summaryFor).length).toBe(1), { timeout: 2500 })
    expect(asked(summaryFor)[0][0]).toBe('bible')
  })

  it('Continue before then sends no recap request: the reader is leaving for the book', async () => {
    const { hero, onOpen, summaryFor } = await mount()
    ;(hero.querySelector('#rt-continue') as HTMLAnchorElement).click()
    await vi.waitFor(() => expect(onOpen).toHaveBeenCalled())
    await new Promise(resolve => setTimeout(resolve, 1300))
    expect(asked(summaryFor)).toEqual([])
  })
})
