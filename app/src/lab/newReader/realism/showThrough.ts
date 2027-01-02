/**
 * Show-through on the desktop two-page spread (owner feedback 18 Dec 2026: "how cool is it that on a white or mostly
 * white page you can see the letters slightly behind it"; his pick: "I like whisper", the faintest, 4.5 %; "no show
 * through on phone or scroll read - only two page").
 *
 * Each page of the spread carries a small canvas under its text (`.nr-ghost`, NrSpreadBook) with the print of the page
 * on the other side of its leaf: for the left-hand page the right-hand page of the spread before, for the right-hand
 * page the left-hand page of the spread after. The print is drawn once when the spread has settled, mirrored, at one
 * canvas pixel per CSS pixel and a little soft, in the theme's ink, and shown at 4.5 %. Before a turn the old faces retain
 * their print. The new spread and the moving back get their own print before they become visible.
 *
 * Where the print comes from:
 *   - a text page: the reverse page's own words (the paginator's page: its paragraphs' word ranges), set again in the
 *     page's type and measure, justified. The line breaks are this drawing's, not the real page's: no layout of a page
 *     that is not on screen is made or kept;
 *   - the blank page facing chapter 1: the title page, which is the other side of that leaf, as it stood when the reader
 *     saw it (its words where they stood, remembered per book for the session).
 * Where there is none: White and Paper only (not Dark, not e-ink), the spread only (not Compare, the margin reader,
 * Scroll or the phone), with an impression from the book's local text when a page crosses the measured chapter.
 */
import { copyPrint, prepareLeafPrint, pulledPrint, PRINT_CONTEXT, type Impression } from './copyPrint'
import { chapterPageSegments, segmentWordTexts, tokenizeHearingWords, type ChapterHearingPage } from '../../labHearing'
import { book3dCaughtUp, book3dOn, book3dUp } from '../../book3dSeam'
import { verseLineRanges } from '../../labVerseLines'

/** What the paginator shows on this spread: its pages, the page on the left (or, with `right`, alone on the right). */
export interface NrThrough {
  pages: ChapterHearingPage[]
  index: number
  paragraphs: string[]
  /** `pages[index]` stands on the right-hand page (a chapter opening on the right). */
  right: boolean
  /** The left-hand page is the blank one facing chapter 1: the back of the title page. */
  first: boolean
  blankReverse?: boolean
  bibleTitle?: boolean
  next?: string[]
  continuation?: { paragraphIndex: number; wordIndex: number } | null
}

/** The whisper: how strong the print shows (the review's option A). */
export const SHOW_THROUGH_ALPHA = 0.045

type Line = { text: string; x: number; y: number; font: string; spacing: string }
const titles = new Map<string, { w: number; h: number; lines: Line[] }>()

/** Words set as one block of the print: a paragraph, or one line of verse. */
type PrintRun = string[] & { verse?: true }
/** A paragraph's words from `from` on: whole, or line by line when it is verse (labVerseLines). */
function printRuns(text: string, from: number, words: string[]): PrintRun[] {
  const lines = verseLineRanges(text, from, from + words.length)
  return (lines ? lines.map(([start, end]) => Object.assign(words.slice(start - from, end - from), { verse: true as const })) : [words])
}

/** The paragraphs of one page, each its words; a verse paragraph's lines each on their own. */
export function pageWords(page: ChapterHearingPage | undefined, paragraphs: string[]): PrintRun[] {
  if (!page) return []
  return chapterPageSegments(page).flatMap(segment => {
    const text = paragraphs[segment.paragraphIndex] ?? ''
    return printRuns(text, segment.from, segmentWordTexts(tokenizeHearingWords(text), segment).map(word => word.text).filter(Boolean))
  }).filter(words => words.length > 0)
}

/** Which page lies behind each page of the spread (an index into `pages`, 'title', or null: not known, or blank). */
export function reversePages(t: NrThrough): { left: number | 'title' | null; right: number | null } {
  const has = (i: number) => (i >= 0 && i < t.pages.length ? i : null)
  if (t.right) return { left: t.first ? 'title' : null, right: has(t.index + 1) }
  return { left: has(t.index - 1), right: t.index + 1 < t.pages.length ? has(t.index + 2) : null }
}

/**
 * The print is set on a plain scratch canvas and laid on the page's canvas in one softened draw. A canvas filter set
 * while the words are drawn is applied to every fillText on its own (a page is some 300 of them): 0.5 s of the main
 * thread per page on a machine without a GPU, a long task after every turn. Blurring the finished print once gives
 * the same pixels (the words never overlap) in a few milliseconds.
 */
let scratch: HTMLCanvasElement | null = null
function context(w: number, h: number): CanvasRenderingContext2D | null {
  scratch ??= document.createElement('canvas')
  if (scratch.width !== w) scratch.width = w
  if (scratch.height !== h) scratch.height = h
  const x = scratch.getContext('2d')
  if (!x) return null
  x.setTransform(1, 0, 0, 1, 0, 0)
  x.clearRect(0, 0, w, h)
  ;(x as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px'
  // Mirrored: the print is seen from behind.
  x.setTransform(-1, 0, 0, 1, w, 0)
  return x
}

/** Lays the scratch print on the page's canvas, a little soft where the browser can (Safari has no canvas filter: there
 * the print is as sharp as one canvas pixel per CSS pixel is). */
function lay(canvas: HTMLCanvasElement, w: number, h: number): boolean {
  if (canvas.width !== w) canvas.width = w
  if (canvas.height !== h) canvas.height = h
  const x = canvas.getContext('2d', PRINT_CONTEXT)
  if (!x || !scratch) return false
  // Safari forgets the mirror set for the next print when this one is taken from the scratch with its own still on it: every
  // print after the first read the right way round.
  scratch.getContext('2d')?.setTransform(1, 0, 0, 1, 0, 0)
  x.setTransform(1, 0, 0, 1, 0, 0)
  x.clearRect(0, 0, w, h)
  try { x.filter = 'blur(0.45px)' } catch { /* no canvas filter */ }
  x.drawImage(scratch, 0, 0)
  try { x.filter = 'none' } catch { /* no canvas filter */ }
  return true
}

/**
 * Sets `paragraphs` again in `box` (CSS px in the page, as the reverse page holds it) and draws them mirrored. `type`:
 * the page's own type. `top`: how far down the block the text begins (a chapter's first page begins under its head).
 */
export function drawTextPrint(canvas: HTMLCanvasElement, size: { w: number; h: number }, box: { x: number; y: number; w: number; h: number },
  paragraphs: PrintRun[] | (() => Generator<PrintRun>), type: { font: string; lineHeight: number; indent: number; ink: string }, top = 0): boolean {
  const w = Math.round(size.w), h = Math.round(size.h)
  const x = context(w, h)
  if (!x || (Array.isArray(paragraphs) && !paragraphs.length)) return false
  x.font = type.font
  x.fillStyle = type.ink
  x.textBaseline = 'alphabetic'
  const space = x.measureText(' ').width
  let y = box.y + top + type.lineHeight * 0.74
  const foot = box.y + box.h
  let p = -1
  for (const words of typeof paragraphs === 'function' ? paragraphs() : paragraphs) {
    p++
    const verse = !!words.verse
    let line: Array<{ word: string; w: number }> = [], used = 0, first = true
    const flush = (last: boolean) => {
      if (!line.length || y > foot) return
      const indent = first && p > 0 && !verse ? type.indent : 0
      const gap = last || verse || line.length < 2 ? space : Math.min(space * 2.2, (box.w - indent - line.reduce((sum, item) => sum + item.w, 0)) / (line.length - 1))
      let at = box.x + indent
      for (const item of line) { x.fillText(item.word, at, y); at += item.w + gap }
      y += type.lineHeight
      line = []; used = 0; first = false
    }
    for (const word of words) {
      const w = x.measureText(word).width
      const indent = first && p > 0 && !verse ? type.indent : 0
      if (line.length && used + space + w > box.w - indent) flush(false)
      line.push({ word, w }); used += (line.length > 1 ? space : 0) + w
      if (y > foot) break
    }
    flush(true)
    if (y > foot) break
  }
  if (p < 0 || !lay(canvas, w, h)) return false
  canvas.dataset.print = 'text'
  canvas.style.opacity = String(SHOW_THROUGH_ALPHA)
  return true
}

/** Remembers the title page as it stands (`page`: its page's box; `title`: the element that holds its words). */
export function rememberTitlePage(bookId: string, page: HTMLElement, title: HTMLElement): void {
  const box = page.getBoundingClientRect()
  if (box.width <= 0 || box.height <= 0) return
  const lines: Line[] = []
  const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent ?? ''
    const parent = node.parentElement
    if (!text.trim() || !parent) continue
    const style = getComputedStyle(parent)
    if (style.visibility === 'hidden' || style.display === 'none' || parseFloat(style.opacity) === 0) continue
    const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    const upper = style.textTransform === 'uppercase'
    for (const match of text.matchAll(/\S+/g)) {
      range.setStart(node, match.index); range.setEnd(node, match.index + match[0].length)
      const r = range.getBoundingClientRect()
      if (r.width <= 0 || r.height <= 0) continue
      lines.push({ text: upper ? match[0].toUpperCase() : match[0], x: r.left - box.left, y: r.top - box.top + r.height / 2, font, spacing: style.letterSpacing === 'normal' ? '0px' : style.letterSpacing })
    }
  }
  if (lines.length) titles.set(bookId, { w: box.width, h: box.height, lines })
}

/** Draws the remembered title page of `bookId`, mirrored, on the blank page that is its other side. */
export function drawTitlePrint(canvas: HTMLCanvasElement, size: { w: number; h: number }, bookId: string, ink: string): boolean {
  const title = titles.get(bookId)
  if (!title || Math.abs(title.w - size.w) > 2 || Math.abs(title.h - size.h) > 2) return false
  const w = Math.round(size.w), h = Math.round(size.h)
  const x = context(w, h)
  if (!x) return false
  x.fillStyle = ink
  x.textBaseline = 'middle'
  for (const line of title.lines) {
    x.font = line.font
    ;(x as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = line.spacing
    x.fillText(line.text, line.x, line.y)
  }
  if (!lay(canvas, w, h)) return false
  canvas.dataset.print = 'title'
  canvas.style.opacity = String(SHOW_THROUGH_ALPHA)
  return true
}

/** Refresh when a new page is exposed. Never put the previous spread's print on a turning copy. */
export function attachShowThrough(book: HTMLElement, through: () => NrThrough | null,
  eligible: () => { eligible: boolean; root: HTMLElement | null; dark: boolean }): { spread: () => void; off: () => void } {
  const page = (side: 'left' | 'right', of = book) => of.querySelector<HTMLElement>(`:scope > .nr-page.is-${side}`)
  const canvasOf = (side: 'left' | 'right', of = book): HTMLCanvasElement | null => {
    const host = page(side, of)
    if (!host) return null
    let canvas = host.querySelector<HTMLCanvasElement>(':scope > .nr-ghost')
    if (!canvas) {
      canvas = document.createElement('canvas')
      canvas.className = 'nr-ghost'
      // Its whole look is set here (no stylesheet rule): under the furniture, the page's size, unseen until drawn.
      canvas.style.cssText = `position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:0`
      canvas.setAttribute('aria-hidden', 'true')
      host.querySelector(':scope > .nr-page-shade')?.after(canvas)
      if (!canvas.parentElement) host.prepend(canvas)
    }
    return canvas
  }
  let off = false, holding = false
  /** The prints of the spread last pictured under a page in the hand. */
  let shown = new Map<'left' | 'right', Element | null>()
  /** The spread a pulled page came down on: the prints seen under the leaf are that spread's for as long as it stands. */
  let landedOn = '', pictured = ''
  const spread = (t: NrThrough, of: HTMLElement, wrap: Element | null) => {
    const leaf = page('left', of), column = wrap?.querySelector(':scope > .lab-passage [data-testid="nr-text"]'), type = column && getComputedStyle(column)
    if (!leaf) return ''
    const about = [t.index - 1, t.index, t.index + 1, t.index + 2].map(i => [t.pages[i], pageWords(t.pages[i], t.paragraphs)])
    return JSON.stringify([t.index, t.right, t.pages.length, about, leaf.offsetWidth, leaf.offsetHeight, type?.fontFamily, type?.fontSize, type?.lineHeight])
  }
  const standing = () => {
    const t = through(), check = eligible()
    return t && check.eligible && !check.dark && book.dataset.nrPlate === 'ready' ? spread(t, book, book.closest('.lab-page-wrap')) : ''
  }
  const layer = book.closest('.lab-page-wrap')?.querySelector('.nr-leaf-layer')
  // One spread either way, two on smaller pages for fast consecutive
  // turns. Retain at most six million pixels. Make one impression per idle
  // callback, never during a turn, and never fetch or paginate to do it.
  // The key includes the actual words and metrics: a resize, edition
  // switch or reflow cannot put another page's ink behind this one.
  const ready = new Map<string, Impression>()
  const remember = (key: string, print: Impression) => {
    ready.delete(key)
    ready.set(key, print)
    let pixels = 0
    for (const [id, entry] of [...ready].reverse()) {
      pixels += entry instanceof HTMLImageElement ? entry.naturalWidth * entry.naturalHeight : entry.width * entry.height
      if (pixels > 6_000_000) ready.delete(id)
    }
  }
  // A full-size canvas inside a curled sheet promotes the canvas, clip
  // and overlapping text to separate compositor layers. Keep the actual
  // pixels on screen until their lossless still is decoded, then paint it
  // as ordinary page furniture. No URL leaves this document.
  const urls = new Set<string>()
  const release = () => {
    const live = new Set([...book.querySelectorAll<HTMLImageElement>('img.nr-ghost')].map(img => img.src))
    for (const entry of ready.values()) if (entry instanceof HTMLImageElement) live.add(entry.src)
    for (const url of urls) if (off || !live.has(url)) {
      URL.revokeObjectURL(url)
      urls.delete(url)
    }
  }
  const pending = new WeakSet<HTMLCanvasElement>()
  const flatten = (canvas: HTMLCanvasElement, key?: string) => {
    if (pending.has(canvas)) return
    // Under the 3D book its picture (toBlob) is taken once the leaf has landed: reading the canvas back from the graphics
    // card stalled the turn the book was drawing (1 Jan 2027).
    if (book3dUp() && document.querySelector('.lab[data-nr-b3-turn]')) { window.setTimeout(() => flatten(canvas, key), 250); return }
    pending.add(canvas)
    const current = () => !off && (canvas.isConnected || (key !== undefined && ready.get(key) === canvas))
    const take = () => canvas.toBlob(async blob => {
      if (!blob || !current()) return
      const img = new Image(canvas.width, canvas.height)
      img.className = 'nr-ghost'
      img.alt = ''
      img.draggable = false
      img.style.cssText = canvas.style.cssText
      img.dataset.print = canvas.dataset.print
      const url = URL.createObjectURL(blob)
      img.src = url
      try { await img.decode() } catch { URL.revokeObjectURL(url); return }
      if (!current()) { URL.revokeObjectURL(url); return }
      urls.add(url)
      if (canvas.isConnected) canvas.replaceWith(img)
      if (key !== undefined) remember(key, img)
      if (!layer?.firstElementChild) release()
    })
    // And once the book rests with every frame of it drawn: a canvas read back sooner waits on the main thread for the
    // frames still to be drawn (2 Jan 2027: 8 to 17 s each where drawing is slow, after every turn and every spread printed ahead).
    // Not caught up in half a minute (the book kept moving, or the card is still drawing): it stays a canvas and asks
    // again, while it is still this page's. Taken then all the same, it stopped the page for 14 to 35 s (2 Jan 2027).
    if (book3dUp()) void book3dCaughtUp().then(up => {
      if (up && current()) { take(); return }
      pending.delete(canvas)
      if (!up && current()) window.setTimeout(() => flatten(canvas, key), 1000)
    })
    else take()
  }
  const jobs: (() => void)[] = []
  let idle: number | undefined
  const prepare = () => {
    if (off || !jobs.length || idle !== undefined || layer?.firstElementChild ||
        document.hidden) return
    const next = (free: boolean) => {
      idle = undefined
      if (off || layer?.firstElementChild || document.hidden) return
      if (free) jobs.shift()?.()
      prepare()
    }
    // Safari cannot say when it is idle: there the next pages are printed one at a time, with a rest before each.
    idle = typeof window.requestIdleCallback === 'function'
      ? window.requestIdleCallback(deadline => next(deadline.timeRemaining() >= 10))
      : window.setTimeout(() => next(true), 120)
  }
  const clear = () => {
    for (const side of ['left', 'right'] as const) page(side)?.querySelector(':scope > .nr-ghost')?.remove()
  }
  /** `beside`: a spread only pictured, in a book of its own; its prints are its own copies. */
  const draw = (direction: number, beside?: { book: HTMLElement; wrap: HTMLElement; through: NrThrough }) => {
    const check = eligible(), root = check.root
    if (off || !check.eligible || !root || check.dark || book.dataset.nrPlate !== 'ready') return
    const front = book.closest<HTMLElement>('.nr-front.is-spread')
    if (!front && root.dataset.nrLayout !== 'spread') return
    const bookId = root.dataset.bookId || ''
    const pages = { left: page('left', beside?.book), right: page('right', beside?.book) }
    // The title page stands on this spread (the front matter's own book, or the landing over the reader's): nothing
    // shows through it (its other side is blank); it is remembered for the blank page behind it. Book mode's opening
    // keeps the landing's mark while the flyleaf lies turned: data-nr-fly "first" is chapter 1.
    if (front || root.dataset.nrFront === 'open' || (root.dataset.nrLanding && root.dataset.nrFly !== 'first')) {
      const title = (front ?? root).querySelector<HTMLElement>('[data-testid="nr-title-page"]')
      if (title && pages.right && title.getBoundingClientRect().width > 0 && (root.dataset.nrLanding === 'title' || front?.classList.contains('is-landing')) && (!root.dataset.nrFly || root.dataset.nrFly === 'flyleaf')) rememberTitlePage(bookId, pages.right, title)
      return
    }
    const t = beside ? beside.through : through()
    const wrap = beside ? beside.wrap : book.closest<HTMLElement>('.lab-page-wrap')
    if (!t || !wrap || !pages.left || !pages.right) return
    const ink = getComputedStyle(root).getPropertyValue('--nr-ink').trim() || '#14110d'
    const reverse = reversePages(t)
    // The text block of each page, in its page (the docked chat scales the wrap: offsets are taken unscaled).
    const scale = pages.left.getBoundingClientRect().width / (pages.left.offsetWidth || 1) || 1
    const columns = [...wrap.querySelectorAll<HTMLElement>(':scope > .lab-passage [data-testid="nr-text"]')].filter(c => c.getBoundingClientRect().width > 0)
    const blockOf = (side: 'left' | 'right') => {
      const at = pages[side]!.getBoundingClientRect()
      const column = columns.find(c => { const b = c.getBoundingClientRect(), mid = b.left + b.width / 2; return mid >= at.left && mid <= at.right })
      if (!column) return null
      const b = column.getBoundingClientRect()
      return { column, box: { x: (b.left - at.left) / scale, y: (b.top - at.top) / scale, w: b.width / scale, h: b.height / scale } }
    }
    const blocks = { left: blockOf('left'), right: blockOf('right') }
    const any = blocks.left ?? blocks.right
    if (!any) return
    const style = getComputedStyle(any.column)
    const fontSize = parseFloat(style.fontSize) || 20
    const indent = [...any.column.querySelectorAll<HTMLElement>('p, [data-paragraph-index]')].slice(0, 8).map(el => parseFloat(getComputedStyle(el).textIndent) || 0).find(v => v > 0)
    const type = { font: `${style.fontStyle} ${style.fontWeight} ${fontSize}px ${style.fontFamily}`, lineHeight: parseFloat(style.lineHeight) || fontSize * 1.45, indent: indent ?? fontSize * 1.5, ink }
    for (const side of ['left', 'right'] as const) {
      if (side === 'left' && direction === 0 && t.blankReverse) {
        pages.left.querySelector(':scope > .nr-ghost')?.remove()
        continue
      }
      const at = reverse[side], canvas = canvasOf(side, beside?.book)
      if (!canvas) continue
      const size = { w: pages[side]!.offsetWidth, h: pages[side]!.offsetHeight }
      if (at === 'title') {
        // A direct link has no captured title. Never borrow the facing
        // chapter's first paragraph to fill the back of a title leaf.
        if (t.bibleTitle || !drawTitlePrint(canvas, size, bookId, ink)) canvas.remove()
        continue
      }
      // The reverse page stands on the other hand: its text block is the facing page's, or this page's own mirrored.
      const other = blocks[side === 'left' ? 'right' : 'left']?.box
      const own = blocks[side]?.box
      const box = other ?? (own ? { ...own, x: size.w - own.x - own.w } : null)
      if (!box) continue
      // At a chapter boundary the paginator holds only the chapter in hand.
      // Prefer the actual next leaf. Use local text as a faint impression when
      // its reverse isn't measured yet, without fetching or paginating anything.
      // Include the chapter-boundary impression in the same bounded
      // cache, so reversing or turning twice reuses precisely the same ink.
      const material = (i: number | null) => {
        if (i !== null && t.pages[i]) {
          const words = pageWords(t.pages[i], t.paragraphs)
          if (words.length) return { id: JSON.stringify([bookId, size, box, type, i, words]), words, top: i === 0 ? box.h * .34 : 0, guess: false }
        }
        const next = side === 'right' ? t.next : undefined
        const anchor = next ? t.continuation : null
        const start = anchor?.paragraphIndex ?? 0
        const text = (next ?? t.paragraphs).slice(start, start + 32).map(p => p.slice(0, 4000))
        const words = function* () {
          for (const [j, p] of text.entries()) {
            const from = j === 0 ? anchor?.wordIndex ?? 0 : 0
            yield* printRuns(p, from, tokenizeHearingWords(p).slice(from).map(w => w.text))
          }
        }
        // The 3D book shows what is behind a page, or nothing: this chapter's own opening is not behind it.
        return { id: JSON.stringify([bookId, size, box, type, anchor, text]), words, top: 0, guess: !next && book3dOn() }
      }
      if (!beside && !t.right && size.w * size.h <= 1_500_000) {
        const reach = size.w * size.h <= 750_000 ? 4 : 2
        for (let delta = 2; delta <= reach; delta += 2) {
          for (const step of direction ? [direction] : [1, -1]) {
            const index = t.index + delta * step
            if (index < 0 || !t.pages[index]) continue
            jobs.push(() => {
              const { id, words, top, guess } = material(index + (side === 'left' ? -1 : 2))
              if (guess || ready.has(id)) return
              const upcoming = canvas.cloneNode(false) as HTMLCanvasElement
              if (drawTextPrint(upcoming, size, box, words, type, top)) {
                remember(id, upcoming)
                flatten(upcoming, id)
              }
            })
          }
        }
      }
      const { id, words, top, guess } = material(typeof at === 'number' ? at : null)
      if (guess) { canvas.remove(); continue }
      const prepared = ready.get(id)
      if (beside) {
        if (!prepared) drawTextPrint(canvas, size, box, words, type, top)
        else if (prepared instanceof HTMLImageElement) canvas.replaceWith(prepared.cloneNode(false))
        else {
          const twin = prepared.cloneNode(false) as HTMLCanvasElement
          twin.getContext('2d', PRINT_CONTEXT)?.drawImage(prepared, 0, 0)
          canvas.replaceWith(twin)
        }
      } else if (prepared instanceof HTMLImageElement) {
        remember(id, prepared)
        canvas.replaceWith(prepared.cloneNode(false))
      } else if (prepared) {
        ready.delete(id)
        canvas.replaceWith(prepared)
      } else if (drawTextPrint(canvas, size, box, words, type, top)) flatten(canvas, id)
    }
  }
  const refresh = (parts: Element[] = layer ? [layer] : []) => {
    jobs.length = 0
    // Move the runtime's old canvases directly into their snapshots.
    // A chapter hold hands these same nodes to the curl, so each
    // snapshot is filled only once.
    for (const part of parts) for (const leaving of part.querySelectorAll<HTMLElement>('.nr-departing')) {
      leaving.classList.remove('nr-departing')
      const host = page(leaving.classList.contains('is-left') ? 'left' : 'right')
      const source = host?.querySelector(':scope > .nr-ghost[data-print]')
      if (source) leaving.querySelector(':scope > .nr-ghost')?.replaceWith(source)
    }
    const arriving = parts.at(-1)?.querySelector<HTMLElement>('.nr-arriving')
    // An opaque chapter hold covers both pages while the new chapter
    // measures. Its provisional pages are never seen. Wait for the actual
    // turn (or a cancelled hold) before drawing the live spread.
    holding = !arriving && !!layer?.querySelector(':scope > .nr-leaf.is-left')
    if (holding) return
    if (landedOn && !arriving && landedOn === standing()) { prepare(); if (!layer?.firstElementChild) release(); return }
    landedOn = ''
    clear()
    draw(arriving ? (arriving.classList.contains('is-left') ? 1 : -1) : 0)
    prepare()
    if (!arriving && !layer?.firstElementChild) release()
    for (const canvas of book.querySelectorAll<HTMLCanvasElement>('canvas.nr-ghost[data-print]')) flatten(canvas)
    if (!arriving) return
    const source = page(arriving.classList.contains('is-left') ? 'left' : 'right')
    if (source) copyPrint(source, arriving)
  }
  // A geometry read after attaching all eight strips forces layout of
  // the entire curl. Prepare before attaching it, when copyPage has
  // already measured the live text. Holds and fades still use the observer.
  const turn = new MutationObserver(() => {
    if (!layer?.firstElementChild) {
      shown.clear()
      if (holding) refresh()
      else { release(); prepare() }
    } else if (!layer.querySelector('.nr-arriving')) refresh([...layer.children])
  })
  if (layer) {
    prepareLeafPrint.set(layer, (folding, held, unfolding) => refresh([folding, held, unfolding]))
    pulledPrint.set(layer, {
      beside: (wrap, through) => {
        const its = wrap.querySelector<HTMLElement>(':scope > .nr-book')
        if (!its) return
        draw(0, { book: its, wrap, through })
        pictured = spread(through, its, wrap)
        shown = new Map((['left', 'right'] as const).map(side => [side, page(side, its)?.querySelector(':scope > .nr-ghost') ?? null]))
      },
      // The prints that lay under the leaf stay: the reader has seen them, and knows less for a moment (the chapter
      // facing an end is laid out again after the turn).
      landed: () => {
        jobs.length = 0
        clear()
        landedOn = [...shown.values()].some(Boolean) && pictured === standing() ? pictured : ''
        if (landedOn) { for (const [side, print] of shown) if (print) page(side)?.querySelector(':scope > .nr-page-shade')?.after(print) }
        else draw(0)
        shown.clear()
        for (const canvas of book.querySelectorAll<HTMLCanvasElement>('canvas.nr-ghost[data-print]')) flatten(canvas)
      },
    })
    turn.observe(layer, { childList: true })
  }
  const plate = new MutationObserver(() => { if (book.dataset.nrPlate === 'ready') refresh() })
  plate.observe(book, { attributes: true, attributeFilter: ['data-nr-plate'] })
  const root = eligible().root
  const state = new MutationObserver(() => refresh())
  if (root) state.observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-eink', 'data-nr-layout', 'data-nr-landing', 'data-nr-front', 'data-nr-fly', 'data-nr-settled'] })
  refresh()
  return {
    // React updates the spread before mounting the curl in the same commit.
    // A curl prepares the new pages before attachment. Leave those same
    // pixels in place when the sheet lands.
    spread: () => queueMicrotask(() => {
      if (!off && !layer?.firstElementChild) refresh()
    }),
    off: () => {
      off = true
      if (idle !== undefined) (window.cancelIdleCallback ?? window.clearTimeout)(idle)
      jobs.length = 0
      ready.clear()
      release()
      if (layer) { prepareLeafPrint.delete(layer); pulledPrint.delete(layer) }
      turn.disconnect()
      plate.disconnect()
      state.disconnect()
      clear()
    },
  }
}
