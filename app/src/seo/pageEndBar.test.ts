// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
;(globalThis as { __tinctSceneNoStart?: boolean }).__tinctSceneNoStart = true
const { END_BAR_CLOSED_KEY, looksSignedIn, startScenePage } = await import('./scenePageClient')
const { renderScenePage } = await import('./scenePages')
const { renderChapterPage, chapterLabels } = await import('./chapterPages')
const { pageEndBarHtml, pageEndSignUpHref } = await import('./pageEndBar')
const { DA_PAGE_COPY, EN_PAGE_COPY } = await import('./pageCopy')
const { labSignInHref } = await import('../lab/labAccountPrompt')
const { safeLabReturnTo } = await import('../lab/labSignInReturn')
const { SIGN_IN_BOOK_KEY } = await import('../lab/signInEntry')

const edition = (id: string, key: string) => JSON.parse(readFileSync(`public/data/editions/${id}-${key}.json`, 'utf8'))
const hamlet = edition('hamlet', 'modern-en')
const scenePage = () => renderScenePage({ book: { id: 'hamlet', title: 'Hamlet', author: 'William Shakespeare' }, chapters: hamlet.chapters, chapterNumber: 8, original: null }).html

function mount(html: string, search = '') {
  window.history.replaceState(null, '', `/read/hamlet/act-3-scene-1${search}`)
  document.documentElement.innerHTML = html.replace(/^<!doctype html>\s*<html[^>]*>/i, '').replace(/<\/html>\s*$/, '')
  vi.stubGlobal('location', { ...window.location, search, pathname: '/read/hamlet/act-3-scene-1', hostname: 'localhost', origin: 'https://tinct.app', assign: vi.fn() })
  startScenePage(document)
  return document.querySelector<HTMLElement>('[data-end-bar]')
}

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
  sessionStorage.clear()
  document.cookie = 'tinct_auth=; Max-Age=0; Path=/'
})

describe('the chapter-end card (served)', () => {
  it('stands hidden at the end of a scene page, after Recap and Quiz me and before the turns, in English', () => {
    const html = scenePage()
    expect(html).toContain('<section class="page-end-bar" data-end-bar aria-labelledby="page-end-bar-title" hidden>')
    expect(html.indexOf('class="lab-chapter-end"')).toBeLessThan(html.indexOf('class="page-end-bar"'))
    expect(html.indexOf('class="page-end-bar"')).toBeLessThan(html.indexOf('class="scene-turns"'))
    expect(html).toContain('<p class="page-end-bar-title" id="page-end-bar-title">Ask about any line</p>')
    expect(html).toContain('It can read the text aloud too.')
    expect(html).toContain('Free to try. With a free account, your place is kept on every device.')
    expect(html.match(/<h1\b/g)).toHaveLength(1)
  })

  it('opens the reader at the chapter\'s end, and signs up back to that place (the reader\'s own sign-in address)', () => {
    const last = hamlet.chapters[7].paragraphs.length - 1
    const reader = `/reader?book=hamlet&chapter=8&edition=modern-en&paragraph=${last}`
    expect(scenePage()).toContain(`href="${reader.replace(/&/g, '&amp;')}" data-scene-keep data-end-bar-go="reader">Keep reading in the reader</a>`)
    expect(pageEndSignUpHref(reader)).toBe(labSignInHref('create', reader, 'save_place'))
    // The sign-in page honours the return: the reader at this place.
    expect(safeLabReturnTo(new URL(pageEndSignUpHref(reader), 'https://tinct.app').searchParams.get('returnTo'), 'https://tinct.app')).toBe(reader)
  })

  it('is on chapter pages, and in Danish on the Danish pages (modern-da hand-over)', () => {
    const moby = edition('moby-dick', 'modern-en')
    const page = renderChapterPage({
      book: { id: 'moby-dick', title: 'Moby Dick', author: 'Herman Melville' }, chapters: moby.chapters, labels: chapterLabels(moby.chapters),
      chapterNumber: 2, original: null, originalLabel: null, originalLang: 'en', modernLabel: 'Modern English', note: null, indexable: true,
    }).html
    expect(page).toContain('Ask about any line')
    expect(page.indexOf('class="page-end-bar"')).toBeLessThan(page.indexOf('class="scene-turns"'))
    const danish = pageEndBarHtml({ copy: DA_PAGE_COPY, readerHref: '/reader?book=crito&chapter=2&edition=modern-da&paragraph=9' })
    expect(danish).toContain('>Spørg om enhver linje<')
    expect(danish).toContain('Tinct kan også læse teksten højt.')
    expect(danish).toContain('aria-label="Luk"')
    expect(danish).toContain('>Læs videre i læseren</a>')
    expect(danish).toContain('>Opret en gratis konto</a>')
    expect(danish).toContain('returnTo=%2Freader%3Fbook%3Dcrito%26chapter%3D2%26edition%3Dmodern-da%26paragraph%3D9')
    expect(Object.keys(DA_PAGE_COPY.endBar)).toEqual(Object.keys(EN_PAGE_COPY.endBar))
  })
})

describe('the chapter-end card (page script)', () => {
  it('shows to a signed-out visitor, its links keeping utm and gclid', () => {
    const bar = mount(scenePage(), '?utm_source=google&utm_term=hamlet%20act%203&gclid=abc')!
    expect(bar.hidden).toBe(false)
    const signUp = new URL(bar.querySelector<HTMLAnchorElement>('[data-end-bar-go="signup"]')!.getAttribute('href')!, 'https://tinct.app')
    expect(signUp.pathname).toBe('/sign-in')
    expect(signUp.searchParams.get('from')).toBe('save_place')
    expect(signUp.searchParams.get('utm_term')).toBe('hamlet act 3')
    expect(signUp.searchParams.get('gclid')).toBe('abc')
    const reader = new URL(bar.querySelector<HTMLAnchorElement>('[data-end-bar-go="reader"]')!.getAttribute('href')!, 'https://tinct.app')
    expect(reader.searchParams.get('utm_source')).toBe('google')
    expect(reader.searchParams.get('edition')).toBe('modern-en')
    // The account sheet names the book (this tab only).
    bar.querySelector<HTMLAnchorElement>('[data-end-bar-go="signup"]')!.addEventListener('click', event => event.preventDefault())
    bar.querySelector<HTMLAnchorElement>('[data-end-bar-go="signup"]')!.click()
    expect(JSON.parse(sessionStorage.getItem(SIGN_IN_BOOK_KEY)!).title).toBe('Hamlet')
  })

  it('stays closed once closed, on every page of this device', () => {
    const bar = mount(scenePage())!
    bar.querySelector<HTMLButtonElement>('[data-end-bar-close]')!.click()
    expect(document.querySelector('[data-end-bar]')).toBeNull()
    expect(localStorage.getItem(END_BAR_CLOSED_KEY)).toBe('1')
    expect(mount(scenePage())).toBeNull()
  })

  it('never shows to a reader who looks signed in (the cookie, or a Supabase session)', () => {
    document.cookie = 'tinct_auth=1; Path=/'
    expect(mount(scenePage())).toBeNull()
    document.cookie = 'tinct_auth=; Max-Age=0; Path=/'
    localStorage.setItem('sb-yazjyiqsxjystvpkyouk-auth-token', '{"access_token":"x"}')
    expect(mount(scenePage())).toBeNull()
  })

  it('tells signed in as landing.html does', () => {
    const store = (entries: Record<string, string>) => ({ length: Object.keys(entries).length, key: (i: number) => Object.keys(entries)[i] ?? null, getItem: (key: string) => entries[key] ?? null })
    expect(looksSignedIn('a=1; tinct_auth=1', null)).toBe(true)
    expect(looksSignedIn('', store({ 'sb-ref-auth-token.0': 'chunk' }))).toBe(true)
    expect(looksSignedIn('', store({ 'sb-ref-auth-token': 'null' }))).toBe(false)
    expect(looksSignedIn('', store({ 'sb-ref-auth-token-code-verifier': 'x' }))).toBe(false)
    expect(looksSignedIn('tinct_auth=0', store({}))).toBe(false)
  })
})
