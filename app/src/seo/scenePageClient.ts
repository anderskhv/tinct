/**
 * The scene page's script (built to /read/scene-page.js, a module). The page is static; this only does what a
 * static page cannot: show the reader's selection bar over a selection, send a typed question, and hand every
 * reader-only action over to /reader at this scene with the visitor's attribution (utm tags and click ids) kept.
 * It never imports or hydrates the reader and never reads or writes the reader's reading position. Since 19 Nov
 * 2026 (docs/seo-brief-2026-11-19.md §2) it runs the page's text switch (remembered per book) and keeps the
 * visitor's place in this book's pages on this device only (READ_PLACE_KEY), shown again on the book page.
 */
import { isInternal } from '../../public/lab/internal-traffic.js'
import { captureAttribution, readAttributionPayload, TRACKED_PARAMS } from '../utils/attribution'
import { READ_VIEW_KEY, resolveReadView, type ReadView } from './sceneLayout'
import { SCENE_QUESTION_MAX, sceneHandoffEdition, sceneHandoffHash, type SceneHandoffAction, type SceneSelection } from '../lab/labSceneHandoff'
import { rememberSignInBook } from '../lab/signInEntry'
import { hasSignedInCookie } from '../utils/authCookie'

/** Character spans of the words in a paragraph's text, as the reader counts words (/\S+/). */
export function wordSpans(text: string): Array<[number, number]> {
  const spans: Array<[number, number]> = []
  const re = /\S+/g
  let match: RegExpExecArray | null
  while ((match = re.exec(text))) spans.push([match.index, match.index + match[0].length])
  return spans
}

/** The campaign parameters of `search` that an attribution touch records, in order. */
export function attributionParams(search: string): Array<[string, string]> {
  const params = new URLSearchParams(search)
  const kept: Array<[string, string]> = []
  for (const key of TRACKED_PARAMS) {
    const value = params.get(key)
    if (value) kept.push([key, value.slice(0, 250)])
  }
  return kept
}

/** `href` with the visitor's attribution parameters added to its query (before any hash), never twice. */
export function withAttribution(href: string, search: string, origin = 'https://tinct.app'): string {
  const kept = attributionParams(search)
  if (!kept.length) return href
  const url = new URL(href, origin)
  for (const [key, value] of kept) if (!url.searchParams.has(key)) url.searchParams.set(key, value)
  return url.pathname + url.search + url.hash
}

/** The editions a page may hand over in: the English pages' modern-en, the Danish pages' modern-da (danishPages.ts). */
export function handoffEdition(value: string | undefined): string {
  return sceneHandoffEdition(value)
}

/** The reader at this scene doing `action`; a selection opens the reader at its first word. */
export function readerHandoffHref(input: {
  bookId: string; chapterNumber: number; action: SceneHandoffAction; search: string
  selection?: SceneSelection; question?: string; atParagraph?: number; edition?: string
}): string {
  const query = new URLSearchParams({ book: input.bookId, chapter: String(input.chapterNumber), edition: handoffEdition(input.edition) })
  const at = input.selection ? { paragraph: input.selection.paragraphIndex, word: input.selection.wordIndex } : input.atParagraph ? { paragraph: input.atParagraph, word: 0 } : null
  if (at) {
    query.set('paragraph', String(at.paragraph))
    if (at.word) query.set('word', String(at.word))
  }
  for (const [key, value] of attributionParams(input.search)) query.set(key, value)
  return `/reader?${query.toString()}${sceneHandoffHash({ action: input.action, selection: input.selection, question: input.question?.slice(0, SCENE_QUESTION_MAX) })}`
}

/**
 * A DOM selection as reader words: the first word it touches to the last, within the scene's modern text only
 * (`p[data-p]` in the stage). A selection that starts or ends inside a word takes the whole word, as the reader's
 * own selection does. Null for anything else (the original text, the heading, the margin).
 */
export function selectionToWords(range: Range, stage: Element): SceneSelection | null {
  const paragraphs = [...stage.querySelectorAll<HTMLElement>('p[data-p]')].filter(p => range.intersectsNode(p))
  if (!paragraphs.length) return null
  const offsetIn = (p: Element, node: Node, offset: number) => {
    const before = p.ownerDocument.createRange()
    before.setStart(p, 0)
    before.setEnd(node, offset)
    return before.toString().length
  }
  type Place = { paragraphIndex: number; wordIndex: number }
  let start: Place | null = null
  for (const p of paragraphs) {
    const from = p.contains(range.startContainer) ? offsetIn(p, range.startContainer, range.startOffset) : 0
    const index = wordSpans(p.textContent || '').findIndex(([, end]) => end > from)
    if (index >= 0) { start = { paragraphIndex: Number(p.dataset.p), wordIndex: index }; break }
  }
  let end: Place | null = null
  for (const p of [...paragraphs].reverse()) {
    const text = p.textContent || ''
    const to = p.contains(range.endContainer) ? offsetIn(p, range.endContainer, range.endOffset) : text.length
    const spans = wordSpans(text)
    let index = -1
    spans.forEach(([begin], at) => { if (begin < to) index = at })
    if (index >= 0) { end = { paragraphIndex: Number(p.dataset.p), wordIndex: index }; break }
  }
  if (!start || !end) return null
  if (end.paragraphIndex < start.paragraphIndex || (end.paragraphIndex === start.paragraphIndex && end.wordIndex < start.wordIndex)) return null
  return { paragraphIndex: start.paragraphIndex, wordIndex: start.wordIndex, endParagraphIndex: end.paragraphIndex, endWordIndex: end.wordIndex }
}

// ===== First-party analytics (the library funnel's wire format, surface "scene") =====

const DEVICE_KEY = 'tinct-lab-device-id'
const SESSION_KEY = 'tinct-funnel-session'
function newId(): string {
  try { if (crypto.randomUUID) return crypto.randomUUID() } catch { /* older browsers */ }
  return `${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`.padEnd(16, '0')
}
function stored(storage: () => Storage, key: string): string {
  try {
    const store = storage()
    let value = store.getItem(key)
    if (!value) { value = newId(); store.setItem(key, value) }
    return value
  } catch { return newId() }
}
function analyticsOn(): boolean {
  return !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && !navigator.webdriver
}
function send(events: Array<{ name: string; props?: Record<string, string | number | boolean> }>): void {
  try {
    if (!analyticsOn()) return
    const internal = (() => { try { return isInternal() } catch { return false } })()
    const body = JSON.stringify({
      deviceId: stored(() => localStorage, DEVICE_KEY).replace(/[^A-Za-z0-9_-]/g, ''),
      sessionId: stored(() => sessionStorage, SESSION_KEY).replace(/-/g, ''),
      surface: 'scene', path: location.pathname, referrer: document.referrer,
      attribution: readAttributionPayload(),
      events: events.map(event => internal ? { ...event, props: { ...event.props, internal: true } } : event),
    })
    if (typeof navigator.sendBeacon === 'function' && navigator.sendBeacon('/api/events', new Blob([body], { type: 'text/plain;charset=UTF-8' }))) return
    void fetch('/api/events', { method: 'POST', keepalive: true, body, headers: { 'Content-Type': 'text/plain;charset=UTF-8' } }).catch(() => {})
  } catch { /* analytics never blocks the page */ }
}

/** Visible time goes up every 5 minutes and in full on hide/pagehide, as the reader and library send it. */
export const SCENE_BEAT_MS = 5 * 60_000

/**
 * page_duration for the static scene and chapter pages, with the reader's rules (src/utils/funnel.ts): only
 * time the page is visible counts, a beat under a second is dropped, and each report starts the clock again.
 */
export function createSceneDuration(deps: {
  now: () => number
  visible: () => boolean
  report: (durationMs: number) => void
  every: (fn: () => void, ms: number) => unknown
}): { visibility: (visible: boolean) => void } {
  let since: number | null = deps.visible() ? deps.now() : null
  const take = () => {
    if (since === null) return
    const now = deps.now(), ms = now - since
    since = now
    if (ms >= 1000) deps.report(Math.round(ms))
  }
  deps.every(take, SCENE_BEAT_MS)
  return {
    visibility(visible) {
      if (visible) { if (since === null) since = deps.now(); return }
      take()
      since = null
    },
  }
}

// ===== The text switch and the saved place =====

/** The visitor's place in a book's public pages, on this device only; the Danish pages keep their own (`da:`). */
export const READ_PLACE_KEY = (bookId: string, lang = 'en') => `tinct-read-place:${lang === 'da' ? 'da:' : ''}${bookId}`
export interface ReadPlace { chapter: number; path: string; label: string; anchor: string | null }

/** The words the page script writes itself, per page language (the page's own words are in its HTML, pageCopy.ts). */
export const CLIENT_WORDS: Record<'en' | 'da', { continueAt: string; selection: string; ask: string; explain: string; simplify: string; more: string }> = {
  en: { continueAt: 'Continue at', selection: 'Selection', ask: 'Ask', explain: 'Explain', simplify: 'Simplify', more: 'More' },
  da: { continueAt: 'Læs videre ved', selection: 'Markering', ask: 'Spørg', explain: 'Forklar', simplify: 'Forenkl', more: 'Mere' },
}

export function parseReadPlace(raw: string | null, lang = 'en'): ReadPlace | null {
  try {
    const value = raw ? JSON.parse(raw) : null
    if (!value || !Number.isInteger(value.chapter) || typeof value.path !== 'string' || !value.path.startsWith(lang === 'da' ? '/nudansk/' : '/read/')) return null
    const anchor = typeof value.anchor === 'string' && /^(?:lab|orig)-p-\d{1,5}$/.test(value.anchor) ? value.anchor : null
    return { chapter: value.chapter, path: value.path, label: typeof value.label === 'string' ? value.label.slice(0, 120) : '', anchor }
  } catch { return null }
}

/** The first paragraph of the shown text whose bottom is below the top bar: where the visitor is reading. */
export function topParagraph(root: HTMLElement, headerBottom: number): HTMLElement | null {
  for (const p of root.querySelectorAll<HTMLElement>('.chapter-pairs p[id^="lab-p-"], .chapter-pairs p[id^="orig-p-"]')) {
    const box = p.getBoundingClientRect()
    if (!box.height) continue
    if (box.bottom > headerBottom + 8) return p
  }
  return null
}

function startTextAndPlace(doc: Document, root: HTMLElement, bookId: string, chapterNumber: number, lang: 'en' | 'da'): void {
  const storage = (() => { try { const store = localStorage; store.setItem('tinct-read-probe', '1'); store.removeItem('tinct-read-probe'); return store } catch { return null } })()
  const phone = root.classList.contains('is-phone')
  const show = (view: ReadView) => {
    root.dataset.view = view
    for (const button of root.querySelectorAll<HTMLButtonElement>('.chapter-view-switch button[data-view]')) {
      button.setAttribute('aria-pressed', String(button.dataset.view === view || (phone && view === 'both' && button.dataset.view === 'modern')))
    }
  }
  if (root.dataset.view) show(resolveReadView(root.dataset.view, root.dataset.defaultView, phone))
  for (const button of root.querySelectorAll<HTMLButtonElement>('.chapter-view-switch button[data-view]')) {
    button.addEventListener('click', () => {
      const anchor = topParagraph(root, root.querySelector('.lab-header')?.getBoundingClientRect().bottom ?? 0)
      const view = resolveReadView(button.dataset.view || null, root.dataset.defaultView, phone)
      show(view)
      try { storage?.setItem(READ_VIEW_KEY(bookId), view) } catch { /* storage is optional */ }
      // Keep the place: the matching paragraph of the other text when there is one, else the same paragraph.
      const index = anchor?.id.match(/-p-(\d+)$/)?.[1]
      const target = index ? (doc.getElementById(`${view === 'original' ? 'orig' : 'lab'}-p-${index}`) ?? anchor) : null
      if (target && target.getBoundingClientRect().height) target.scrollIntoView({ block: 'start' })
    })
  }
  if (!storage) return
  // The place is saved only when the browser keeps it, and only then does the page say so.
  for (const note of root.querySelectorAll<HTMLElement>('[data-place-note]')) note.hidden = false
  const key = READ_PLACE_KEY(bookId, lang)
  const saved = parseReadPlace(storage.getItem(key), lang)
  const label = root.dataset.chapterLabel || ''
  const path = location.pathname
  const firstVisit = saved?.chapter === chapterNumber && saved.anchor && !location.hash
  const navigation = (performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined)?.type
  if (firstVisit && navigation !== 'back_forward' && navigation !== 'reload') {
    const target = doc.getElementById(saved!.anchor!)
    if (target && target.getBoundingClientRect().height) target.scrollIntoView({ block: 'start' })
  }
  // On the book page: the way back to a place in another chapter.
  const resume = root.querySelector<HTMLAnchorElement>('[data-place-resume]')
  if (resume && saved && saved.chapter !== chapterNumber && saved.label) {
    resume.href = `${saved.path}${saved.anchor ? `#${saved.anchor}` : ''}`
    resume.textContent = `${CLIENT_WORDS[lang].continueAt} ${saved.label} →`
    resume.hidden = false
  }
  let pending = 0
  const save = () => {
    window.clearTimeout(pending)
    const anchor = topParagraph(root, root.querySelector('.lab-header')?.getBoundingClientRect().bottom ?? 0)
    // Before the first paragraph is passed, a visit that only looked at the top keeps the earlier place in another chapter.
    if (!anchor) return
    const place: ReadPlace = { chapter: chapterNumber, path, label, anchor: anchor.id }
    if (anchor.id.endsWith('-p-0') && window.scrollY < 40 && saved && saved.chapter !== chapterNumber) return
    try { storage.setItem(key, JSON.stringify(place)) } catch { /* full or blocked */ }
  }
  window.addEventListener('scroll', () => { window.clearTimeout(pending); pending = window.setTimeout(save, 400) }, { passive: true })
  window.addEventListener('pagehide', save)
  doc.addEventListener('visibilitychange', () => { if (doc.visibilityState === 'hidden') save() })
}

// ===== The chapter-end card (pageEndBar.ts) =====

/** Set when a visitor closes the chapter-end card: it stays closed on every page, on this device. */
export const END_BAR_CLOSED_KEY = 'tinct-read-end-bar-closed'

type KeyedStorage = Pick<Storage, 'length' | 'key' | 'getItem'>

/**
 * Whether this browser looks signed in to Tinct, as landing.html tells: the `tinct_auth` cookie, or a non-empty
 * Supabase session (`sb-<ref>-auth-token`, or one of its chunks). Permissive on purpose: a signed-in reader should
 * never be offered an account.
 */
export function looksSignedIn(cookie: string, storage: KeyedStorage | null): boolean {
  if (hasSignedInCookie(cookie)) return true
  if (!storage) return false
  try {
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i)
      if (!key || !key.startsWith('sb-') || !/-auth-token(?:\.\d+)?$/.test(key)) continue
      const raw = storage.getItem(key)
      if (raw && raw !== 'null' && raw !== '""') return true
    }
  } catch { /* storage unavailable */ }
  return false
}

/** Shows the card to a visitor who does not look signed in and has not closed it; Close remembers that. */
function startEndBar(doc: Document, root: HTMLElement, bookId: string, chapterNumber: number): void {
  const bar = root.querySelector<HTMLElement>('[data-end-bar]')
  if (!bar) return
  const storage = (() => { try { return localStorage } catch { return null } })()
  let cookie = ''
  try { cookie = doc.cookie } catch { /* sandboxed */ }
  let closed = false
  try { closed = storage?.getItem(END_BAR_CLOSED_KEY) === '1' } catch { /* blocked */ }
  if (closed || looksSignedIn(cookie, storage)) { bar.remove(); return }
  bar.hidden = false
  const props = { moment: 'page_end', book: bookId, chapter: chapterNumber }
  if (typeof IntersectionObserver === 'function') {
    const seen = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return
      seen.disconnect()
      send([{ name: 'save_place_prompt_shown', props }])
    }, { threshold: 0.5 })
    seen.observe(bar)
  }
  bar.querySelector('[data-end-bar-close]')?.addEventListener('click', () => {
    try { storage?.setItem(END_BAR_CLOSED_KEY, '1') } catch { /* full or blocked: closed for this page only */ }
    send([{ name: 'save_place_prompt_clicked', props: { ...props, target: 'close' } }])
    bar.remove()
  })
  for (const link of bar.querySelectorAll<HTMLAnchorElement>('[data-end-bar-go]')) {
    link.addEventListener('click', () => {
      const target = link.dataset.endBarGo || ''
      // The account sheet names the book (signInEntry.ts: this tab only, never the URL).
      if (target === 'signup') rememberSignInBook(root.querySelector('.lab-header-book')?.textContent)
      send([{ name: 'save_place_prompt_clicked', props: { ...props, target } }])
    })
  }
}

// ===== The page =====

const MORE_ICON = '<svg viewBox="0 0 18 18" aria-hidden="true" focusable="false" class="lab-picon"><circle cx="4" cy="9" r=".9"></circle><circle cx="9" cy="9" r=".9"></circle><circle cx="14" cy="9" r=".9"></circle></svg>'

export function startScenePage(doc: Document = document): void {
  const root = doc.querySelector<HTMLElement>('[data-scene-page]')
  const stage = root?.querySelector<HTMLElement>('[data-scene-modern]')
  if (!root || !stage) return
  const bookId = root.dataset.bookId || ''
  const chapterNumber = Number(root.dataset.chapter)
  const search = location.search
  // A Danish page (danishPages.ts): its own saved place, its edition in every hand-over (a selection too), its own words.
  const lang = root.getAttribute('lang') === 'da' ? 'da' : 'en'
  const edition = handoffEdition(root.dataset.readerEdition)
  try { startTextAndPlace(doc, root, bookId, chapterNumber, lang) } catch { /* the page stays as served */ }
  try { startEndBar(doc, root, bookId, chapterNumber) } catch { /* the card stays hidden */ }
  // The visitor's first touch is this page (a search result, a shared link), as it would have been the reader.
  try { captureAttribution() } catch { /* storage is optional */ }

  const go = (action: SceneHandoffAction, extra: { selection?: SceneSelection; question?: string; atParagraph?: number } = {}) => {
    send([{ name: 'scene_handoff', props: { action, book: bookId, chapter: chapterNumber } }])
    location.assign(readerHandoffHref({ bookId, chapterNumber, action, search, edition, ...extra }))
  }

  // Links keep the visitor's attribution: into the reader, to the library, to the neighbouring scenes.
  for (const link of root.querySelectorAll<HTMLAnchorElement>('a[data-scene-action], a[data-scene-keep]')) {
    link.setAttribute('href', withAttribution(link.getAttribute('href') || '/', search, location.origin))
    const action = link.dataset.sceneAction as SceneHandoffAction | undefined
    if (action) link.addEventListener('click', () => send([{ name: 'scene_handoff', props: { action, book: bookId, chapter: chapterNumber } }]))
  }
  for (const button of root.querySelectorAll<HTMLButtonElement>('button[data-scene-action]')) {
    button.addEventListener('click', () => go(button.dataset.sceneAction as SceneHandoffAction))
  }
  // The reader's ask field (PhoneFollow): it grows with the question, Enter sends, Shift+Enter breaks the line.
  for (const form of root.querySelectorAll<HTMLFormElement>('form[data-scene-ask]')) {
    const field = form.querySelector('textarea')!
    const sendButton = form.querySelector<HTMLButtonElement>('button[type="submit"]')!
    const size = () => { field.style.height = 'auto'; field.style.height = `${Math.max(24, Math.min(96, field.scrollHeight))}px` }
    const submit = () => {
      const question = field.value.trim()
      if (question) go('ask', { question })
    }
    field.addEventListener('input', () => { sendButton.disabled = !field.value.trim(); size() })
    field.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); submit() }
    })
    form.addEventListener('submit', event => { event.preventDefault(); submit() })
    size()
  }

  // The reader's selection bar over a selection in the modern text.
  const words = CLIENT_WORDS[lang]
  const bar = doc.createElement('div')
  bar.className = 'selection-popup is-lab is-desk-bar lab-pbar is-desk scene-selection-bar'
  bar.setAttribute('role', 'toolbar')
  bar.setAttribute('aria-label', words.selection)
  bar.hidden = true
  bar.innerHTML = `<button type="button" class="lab-pbar-item is-ask" data-act="ask">${words.ask}</button><span class="lab-pbar-sep" aria-hidden="true"></span>`
    + `<button type="button" class="lab-pbar-item is-text" data-act="explain">${words.explain}</button><button type="button" class="lab-pbar-item is-text" data-act="simplify">${words.simplify}</button>`
    + `<button type="button" class="lab-pbar-item" data-act="more" aria-label="${words.more}">${MORE_ICON}</button>`
  root.appendChild(bar)
  let picked: SceneSelection | null = null
  const hide = () => { bar.hidden = true; picked = null }
  const place = () => {
    const selection = doc.getSelection()
    if (!selection || selection.isCollapsed || !selection.rangeCount || !selection.toString().trim()) { hide(); return }
    const range = selection.getRangeAt(0)
    if (!stage.contains(range.commonAncestorContainer) && !range.intersectsNode(stage)) { hide(); return }
    if (!stage.contains(range.startContainer) || !stage.contains(range.endContainer)) { hide(); return }
    picked = selectionToWords(range, stage)
    if (!picked) { hide(); return }
    bar.hidden = false
    const rect = range.getBoundingClientRect()
    const box = root.getBoundingClientRect()
    const header = root.querySelector('.lab-header')?.getBoundingClientRect().bottom ?? 0
    const width = bar.offsetWidth
    const height = bar.offsetHeight
    const left = Math.min(Math.max(rect.left + rect.width / 2 - width / 2, 8), window.innerWidth - width - 8)
    const above = rect.top - height - 10
    const top = above >= header + 4 ? above : rect.bottom + 10
    // Important: the app's phone rule docks `.selection-popup` at the bottom (top: auto, left: 10px, both !important),
    // which on a long static page put the bar after the last paragraph, off screen. Here it stays at the selection.
    bar.style.setProperty('left', `${left - box.left}px`, 'important')
    bar.style.setProperty('top', `${top - box.top}px`, 'important')
    bar.style.setProperty('right', 'auto', 'important')
    bar.style.setProperty('bottom', 'auto', 'important')
  }
  let timer = 0
  doc.addEventListener('selectionchange', () => { window.clearTimeout(timer); timer = window.setTimeout(place, 120) })
  window.addEventListener('resize', () => { if (!bar.hidden) place() })
  doc.addEventListener('keydown', event => { if (event.key === 'Escape') hide() })
  // Keep the selection while the bar is pressed.
  bar.addEventListener('mousedown', event => event.preventDefault())
  bar.addEventListener('click', event => {
    const action = (event.target as Element | null)?.closest<HTMLElement>('[data-act]')?.dataset.act as SceneHandoffAction | undefined
    if (action && picked) go(action, { selection: picked })
  })
  startAnalytics(doc, bookId, chapterNumber)
}

function startAnalytics(doc: Document, bookId: string, chapterNumber: number): void {
  send([{ name: 'pageview', props: { book: bookId, chapter: chapterNumber } }])
  if (analyticsOn()) {
    const duration = createSceneDuration({
      now: () => Date.now(),
      visible: () => doc.visibilityState !== 'hidden',
      report: ms => send([{ name: 'page_duration', props: { duration_ms: ms } }]),
      every: (fn, ms) => window.setInterval(fn, ms),
    })
    doc.addEventListener('visibilitychange', () => duration.visibility(doc.visibilityState !== 'hidden'))
    window.addEventListener('pagehide', () => duration.visibility(false))
  }
}

if (typeof document !== 'undefined' && !(globalThis as { __tinctSceneNoStart?: boolean }).__tinctSceneNoStart) {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => startScenePage())
  else startScenePage()
}
