/**
 * Word fidelity of a PDF's Tinct text: every body word of the PDF's own text layer kept, once, in order.
 *
 * The reference is the text layer as pdf.js gives it (page by page, in the order the file draws it), read with a
 * few explicit furniture rules and nothing of the converter's own (pdf-text.js): a check must not grade the
 * converter by itself. The candidate is any Tinct text in the edition format (userEdition.ts): today's
 * converter, or a later structure pass, is scored by the same check.
 *
 * Furniture (may be dropped; kept in the running text it counts as an extra word), FURNITURE_RULES:
 *   page-number   a line in the page's top or foot band (BAND of its height) that is only a page number
 *                 ("12", "xiv", "— 3 —", "Page 3 of 10").
 *   running-line  a line in the top or foot band, at most 12 words, whose letters (numbers left out) recur in a
 *                 band on RUNNING_PAGES pages or more (2 in a document of 3 pages or fewer), exactly or nearly
 *                 (a scan's misread "MIDDLEMAECH"): a running head or foot, a stamp such as "Digitized by Google".
 *                 A line among a page's two outer lines but outside its band must recur on a quarter of the pages
 *                 too. And a line in the band that repeats a line set larger (on its page or another): a short
 *                 chapter's head, repeating the chapter's title.
 *   margin-stamp  turned text (not upright): arXiv's identifier down the margin, a journal's side stamp.
 *   contents      a printed contents page: a page whose "Contents" heading stands in its top third, and the
 *                 pages after it that go on listing (a "Contents" head, or most lines ending in a page number).
 *
 * Words are compared without case, accents kept, letters and digits only: hyphens go (a word broken at a line's
 * end, "lit-" + "erary", is one word; "well-known" equals "wellknown"), and digits stand apart from letters
 * (a raised note number "freedom¹²" and the layer's "freedom" "12" are the same words).
 *
 * Self-contained (no imports) so that a plain Node script can load it as well as the reader and the tests.
 */

/** 2 (31 Dec 2026): a space item narrower than a tenth of its type is no word space ("J" " " "USTICE" is "JUSTICE"). */
export const PDF_FIDELITY_VERSION = 2

/** The top and foot band of a page, as a share of its height, where furniture is looked for. */
export const BAND = 0.12
/** Pages a running line must recur on (in a document of more than 3 pages). */
export const RUNNING_PAGES = 3


export const FURNITURE_RULES = ['page-number', 'running-line', 'margin-stamp', 'contents'] as const
export type Furniture = typeof FURNITURE_RULES[number]

/** A pdf.js text item (getTextContent().items). */
export interface LayerItem { str: string; transform: number[]; width?: number; height?: number; hasEOL?: boolean }
/** A page of the text layer: its number, its box (page.view) and its items. */
export interface LayerPage { n: number; view: number[]; items: LayerItem[] }

/** A line of the text layer, in the order the file draws it. */
export interface LayerLine { page: number; text: string; band: 'top' | 'foot' | null; turned: boolean; size: number; y: number; /** In the page's BAND itself, not only one of its two outer lines. */ edge: boolean }

/** A word of the reference. */
export interface RefWord { key: string; text: string; page: number; line: number; furniture: Furniture | null; band: 'top' | 'foot' | null; small: boolean }
/** A word of the Tinct text. `structural`: the converter's own label (a chapter's title, "Notes", the book's title above the text). */
export interface TextWord { key: string; text: string; chapter: number; paragraph: number; structural: boolean; notes: boolean }

/** The Tinct text as the check reads it: the edition format's chapters (userEdition.ts UserBookEdition). */
export interface FidelityEdition {
  title?: string
  author?: string
  chapters: Array<{
    title?: string
    paragraphs: string[]
    kinds?: Array<string | null>
    notes?: number
    figures?: Array<{ caption?: string; alt?: string; label?: string }>
    dividers?: Array<{ title: string; lines?: string[] }>
    front?: { lines: string[] }
  }>
}

export interface FidelityPassage {
  kind: 'dropped' | 'moved' | 'duplicated' | 'extra'
  words: number
  /** The page it is on (the reference's page; for extra and duplicated words, the page of the paragraph). */
  page: number | null
  /** Where in the Tinct text: chapter number (1-based index) and paragraph index. */
  chapter?: number
  paragraph?: number
  text: string
  /** Dropped words only: what they are, by where they stand (see `dropTags`). */
  tags?: string[]
}

export interface FidelityReport {
  version: number
  /** Body words of the reference (furniture left out). */
  bodyWords: number
  furnitureWords: number
  furniture: Record<Furniture, number>
  /** Body words in the Tinct text once, in order (notes collected after their chapter count as in order). */
  kept: number
  /** Body words in the Tinct text, out of order. */
  moved: number
  /** Body words missing from the Tinct text. */
  dropped: number
  /** Words of the Tinct text that repeat body words already kept. */
  duplicated: number
  /** Words of the Tinct text found nowhere in the body (furniture kept as text, words run together or split). */
  extra: number
  /** Extra words that are the reference's furniture (a running head left in the text). */
  furnitureKept: number
  /** Words collected into a chapter's notes (in order by rule). */
  notes: number
  /** (kept + moved) / body words. */
  coverage: number
  /** kept / (body words + duplicated + extra): 1 is every body word, once, in order, and nothing else. */
  score: number
  /** Dropped words by where they stand (dropTags): small type, top or foot band, a caption, the first page. */
  droppedBy: Record<string, number>
  /** The longest passages of each kind, the worst first. */
  worst: FidelityPassage[]
}

/* ---------- Words ---------- */

const INVISIBLE = /[\u00AD\u200B\u200C\u200D\u2060\uFEFF]/g
const RAISED: Record<string, string> = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' }
/** A word's comparison keys: letters and digits, lower case, hyphens gone, digits apart from letters. */
export function wordKeys(word: string): string[] {
  const plain = word.replace(INVISIBLE, '').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, run => ' ' + [...run].map(d => RAISED[d]).join('')).normalize('NFKC').toLowerCase()
  const out: string[] = []
  for (const part of plain.split(/\s+/)) {
    const letters = part.replace(/[^\p{L}\p{N}]+/gu, '')
    if (!letters) continue
    for (const piece of letters.split(/(?<=\p{L})(?=\p{N})|(?<=\p{N})(?=\p{L})/u)) if (piece) out.push(piece)
  }
  return out
}
/** A text's words, split at spaces and dashes; U+FFFC and the picture id after it (an inline figure) are no words. */
export function textWords(text: string): string[] {
  return text.replace(/\uFFFC\S*/g, ' ').replace(INVISIBLE, '').split(/[\s—–―]+|(?<=\p{L})\/(?=\p{L})/u).filter(Boolean)
}

/* ---------- The reference: the text layer in lines ---------- */

/** Turned text: rotated off the horizontal (an italic's slant is no turn). */
const turnedItem = (t: number[]) => !(t[0] > 0) || Math.abs(t[1]) > 0.01 * Math.abs(t[0])

/**
 * A page's items as lines, in the order drawn: a new line at a line end, or where the baseline moves by more than
 * 0.6 of the type. A line is in the top (foot) band when it stands in the page's top (foot) BAND, or is one of the
 * two highest (lowest) lines of the page: a court's slip opinion sets its running head well inside the page.
 */
export function layerLines(page: LayerPage): LayerLine[] {
  const [, y0, , y1] = page.view
  const h = Math.max(1, y1 - y0)
  const lines: LayerLine[] = []
  let cur: { parts: string[]; y: number; size: number; end: number; turned: boolean; space: boolean } | null = null
  let eol = true
  const close = () => {
    if (cur) {
      const text = cur.parts.join('').replace(/\s+/g, ' ').trim()
      if (text) {
        const fromTop = (y1 - cur.y) / h
        const band = cur.turned ? null : fromTop < BAND ? 'top' : fromTop > 1 - BAND ? 'foot' : null
        lines.push({ page: page.n, text, turned: cur.turned, size: cur.size, y: cur.y, band, edge: !!band })
      }
    }
    cur = null
  }
  for (const item of page.items) {
    if (!item || typeof item.str !== 'string' || !Array.isArray(item.transform)) continue
    const t = item.transform
    if (!item.str.trim()) {
      // A space drawn without width is no word space: a court sets a name's capital and its small-caps tail with one
      // between them ("J" " " "USTICE", 0.01 wide at 11 pt), and the page shows "JUSTICE".
      const em = Math.hypot(t[2], t[3]) || item.height || 1
      if (cur && !(typeof item.width === 'number' && item.width < 0.1 * em)) cur.space = true
      if (item.hasEOL) eol = true
      continue
    }
    const size = Math.hypot(t[2], t[3]) || item.height || 1
    const turned = turnedItem(t)
    const x = t[4], y = t[5]
    const sameLine = cur && !eol && cur.turned === turned && Math.abs(y - cur.y) <= 0.6 * Math.max(size, cur.size) && x >= cur.end - Math.max(size, cur.size) * 2
    if (!sameLine) {
      close()
      cur = { parts: [item.str], y, size, end: x + (item.width || 0), turned, space: false }
    } else if (cur) {
      const gap = x - cur.end
      const spaced = cur.space || gap > 0.15 * Math.min(size, cur.size) || /\s$/.test(cur.parts[cur.parts.length - 1]) || /^\s/.test(item.str)
      cur.parts.push((spaced ? ' ' : '') + item.str)
      // The line sits on its largest type's baseline (a raised note number does not move it).
      if (size > cur.size) { cur.size = size; cur.y = y }
      cur.end = x + (item.width || 0)
      cur.space = false
    }
    eol = !!item.hasEOL
  }
  close()
  const levels = [...new Set(lines.filter(l => !l.turned).map(l => Math.round(l.y)))].sort((a, b) => b - a)
  if (levels.length >= 4) {
    const top = new Set(levels.slice(0, 2)), foot = new Set(levels.slice(-2))
    for (const line of lines) if (!line.turned && !line.band) line.band = top.has(Math.round(line.y)) ? 'top' : foot.has(Math.round(line.y)) ? 'foot' : null
  }
  return lines
}

const PAGE_NUMBER = /^[\s[(—–-]*(?:page\s+)?(?:\d{1,4}|[ivxlcdm]{1,7})(?:\s+of\s+\d{1,4})?[\s\])—–-]*$/i
const ROMAN = /^[ivxlcdm]{1,7}$/i
/** A band line's letters without its numbers (the page number beside a running head). */
const runningKey = (text: string) => text.toLowerCase().split(/\s+/).filter(w => !/^\W*\d+\W*$/.test(w) && !ROMAN.test(w.replace(/\W/g, ''))).join(' ').replace(/[^\p{L}]+/gu, '')
const bigrams = (s: string) => { const out = new Map<string, number>(); for (let i = 0; i < s.length - 1; i++) { const k = s.slice(i, i + 2); out.set(k, (out.get(k) || 0) + 1) } return out }
/** Dice likeness of two strings' letter pairs, 0..1. */
export function likeness(a: string, b: string): number {
  if (a === b) return 1
  if (a.length < 2 || b.length < 2) return 0
  const x = bigrams(a), y = bigrams(b)
  let both = 0
  for (const [k, n] of x) both += Math.min(n, y.get(k) || 0)
  return (2 * both) / (a.length - 1 + b.length - 1)
}
const contentsHead = (text: string) => { const k = text.toLowerCase().replace(/[^\p{L}]+/gu, ''); return k === 'contents' || k === 'tableofcontents' || (k.startsWith('contents') && text.split(/\s+/).length <= 6) }
const endsInNumber = (text: string) => /(?:\d{1,4}|\b[ivxlcdm]{1,7})\s*$/i.test(text)

/** Each line's furniture (FURNITURE_RULES), or null for a body line. */
export function furnitureOf(pages: LayerLine[][]): Array<Array<Furniture | null>> {
  const need = pages.length <= 3 ? 2 : RUNNING_PAGES
  const seen = new Map<string, Set<number>>()
  pages.forEach((lines, p) => {
    for (const line of lines) {
      if (!line.band || line.text.split(/\s+/).length > 12) continue
      const key = runningKey(line.text)
      if (key.length >= 3) (seen.get(key) || seen.set(key, new Set()).get(key)!).add(p)
    }
  })
  // A line recurring only among a page's two outer lines, not in its band, must recur on a quarter of the pages:
  // a letter's heading opening each letter ("To Mrs. Saville, England.") is no running head.
  const running = [...seen].filter(([, on]) => on.size >= need)
  const isRunning = (key: string, edge: boolean) => key.length >= 3 && running.some(([k, on]) => (edge || on.size >= pages.length * 0.25) && (k === key || (k.length >= 5 && likeness(k, key) >= 0.8)))
  // A short chapter's head in the band of its page or two repeats the chapter's title, set larger on its page or another.
  const titles = new Map<string, Array<{ p: number; size: number }>>()
  pages.forEach((lines, p) => { for (const line of lines) if (line.text.split(/\s+/).length <= 12) { const key = runningKey(line.text); if (key.length >= 5) (titles.get(key) || titles.set(key, []).get(key)!).push({ p, size: line.size }) } })
  const repeatsTitle = (line: LayerLine) => (titles.get(runningKey(line.text)) ?? []).some(t => t.size > line.size * 1.1)
  // Contents pages: the page with its "Contents" heading in its top third, and the pages after it that go on listing.
  const contents = new Set<number>()
  let listing = false
  pages.forEach((lines, p) => {
    const height = lines.length ? Math.max(...lines.map(l => l.y)) - Math.min(...lines.map(l => l.y)) : 0
    const top = lines.length ? Math.max(...lines.map(l => l.y)) : 0
    const opens = lines.some(l => contentsHead(l.text) && (top - l.y) <= height / 3 + l.size)
    const body = lines.filter(l => !l.band && !l.turned && /\p{L}/u.test(l.text))
    const goesOn = listing && (lines.some(l => l.band === 'top' && runningKey(l.text).startsWith('contents')) || (body.length >= 3 && body.filter(l => endsInNumber(l.text)).length >= body.length * 0.5))
    listing = opens || goesOn
    if (listing) contents.add(p)
  })
  return pages.map((lines, p) => lines.map(line => {
    if (line.turned) return 'margin-stamp'
    if (contents.has(p)) return 'contents'
    if (!line.band) return null
    if (PAGE_NUMBER.test(line.text)) return 'page-number'
    if (line.text.split(/\s+/).length <= 12 && (isRunning(runningKey(line.text), line.edge) || (line.edge && repeatsTitle(line)))) return 'running-line'
    return null
  }))
}

/**
 * The reference words of a text layer, from its pages' lines (layerLines): in the order drawn, a word broken at a
 * body line's end joined to the first word of the next body line, each with its furniture.
 */
export function referenceWords(pages: LayerLine[][]): RefWord[] {
  const furniture = furnitureOf(pages)
  const out: RefWord[] = []
  let line = 0
  let carry: string | null = null
  let lastPage = 1
  pages.forEach((lines, p) => {
    const sizes = lines.filter(l => !l.band && !l.turned).map(l => l.size).sort((a, b) => a - b)
    const usual = sizes.length ? sizes[Math.floor(sizes.length / 2)] : 0
    lines.forEach((l, i) => {
      line++
      lastPage = l.page
      const f = furniture[p][i]
      const words = textWords(l.text)
      words.forEach((word, k) => {
        let text = word
        if (carry !== null && !f && k === 0) { text = carry + word; carry = null }
        if (!f && k === words.length - 1 && /\p{L}[-‐\u00AD]$/u.test(text)) { carry = text.replace(/[-‐\u00AD]$/u, ''); return }
        for (const key of wordKeys(text)) out.push({ key, text, page: l.page, line, furniture: f, band: l.band, small: usual > 0 && l.size < usual * 0.88 })
      })
    })
  })
  if (carry !== null) for (const key of wordKeys(carry)) out.push({ key, text: carry, page: lastPage, line, furniture: null, band: null, small: false })
  return out
}

/* ---------- The Tinct text ---------- */

/** The words of a Tinct text in reading order: the book's title and author above it, each chapter's title, its paragraphs, its pictures' captions. */
export function editionWords(edition: FidelityEdition): TextWord[] {
  const out: TextWord[] = []
  const push = (text: string | undefined, chapter: number, paragraph: number, structural: boolean, notes = false) => {
    for (const word of textWords(text || '')) for (const key of wordKeys(word)) out.push({ key, text: word, chapter, paragraph, structural, notes })
  }
  push(edition.title, 0, -1, true)
  push(edition.author, 0, -1, true)
  edition.chapters.forEach((chapter, c) => {
    const n = c + 1
    for (const divider of chapter.dividers || []) { push(divider.title, n, -1, true); for (const line of divider.lines || []) push(line, n, -1, true) }
    for (const line of chapter.front?.lines || []) push(line, n, -1, true)
    push(chapter.title, n, -1, true)
    const notesFrom = Number.isInteger(chapter.notes) ? chapter.notes! : Infinity
    chapter.paragraphs.forEach((text, i) => {
      // The "Notes" heading the converter sets over a chapter's collected notes is its label, not the PDF's words.
      const label = i === notesFrom && chapter.kinds?.[i] === 'heading' && /^notes$/i.test(text.trim())
      push(text, n, i, label, i >= notesFrom)
    })
    for (const figure of chapter.figures || []) { push(figure.caption, n, -1, true); push(figure.alt, n, -1, true) }
  })
  return out
}

/* ---------- Alignment ---------- */

/** Pairs (i, j) of equal keys, in order in both: exact (a longest common subsequence) in small stretches; in long ones a patience diff (unique words, else unique runs of three, as anchors). */
export function alignInOrder(a: string[], b: string[]): Array<[number, number]> {
  const pairs: Array<[number, number]> = []
  const stack: Array<[number, number, number, number]> = [[0, a.length, 0, b.length]]
  while (stack.length) {
    let [a0, a1, b0, b1] = stack.pop()!
    // Common head and tail.
    while (a0 < a1 && b0 < b1 && a[a0] === b[b0]) pairs.push([a0++, b0++])
    while (a0 < a1 && b0 < b1 && a[a1 - 1] === b[b1 - 1]) pairs.push([--a1, --b1])
    if (a0 >= a1 || b0 >= b1) continue
    // Small enough: exactly.
    if ((a1 - a0) * (b1 - b0) <= 1_000_000) { for (const p of lcs(a, b, a0, a1, b0, b1)) pairs.push(p); continue }
    // Anchors: words found once on each side, the longest run of them in order in both; failing those (a long
    // stretch of common words), runs of three words found once on each side.
    let chain: Array<[number, number]> = []
    for (const width of [1, 3]) {
      if (a1 - a0 < width || b1 - b0 < width) break
      const key = (s: string[], i: number) => width === 1 ? s[i] : s[i] + ' ' + s[i + 1] + ' ' + s[i + 2]
      const once = (s: string[], from: number, to: number) => {
        const count = new Map<string, number>(), at = new Map<string, number>()
        for (let i = from; i + width <= to; i++) { const k = key(s, i); count.set(k, (count.get(k) || 0) + 1); at.set(k, i) }
        return { count, at }
      }
      const A = once(a, a0, a1), B = once(b, b0, b1)
      const anchors: Array<[number, number]> = []
      for (let i = a0; i + width <= a1; i++) { const k = key(a, i); if (A.count.get(k) === 1 && B.count.get(k) === 1) anchors.push([i, B.at.get(k)!]) }
      chain = longestIncreasing(anchors)
      if (chain.length) {
        let pa = a0, pb = b0
        for (const [i, j] of chain) {
          // A run's three words, where the last run left room.
          if (i < pa || j < pb) continue
          stack.push([pa, i, pb, j])
          for (let w = 0; w < width; w++) pairs.push([i + w, j + w])
          pa = i + width; pb = j + width
        }
        stack.push([pa, a1, pb, b1])
        break
      }
    }
    if (chain.length) continue
    if ((a1 - a0) * (b1 - b0) <= 4_000_000) { for (const p of lcs(a, b, a0, a1, b0, b1)) pairs.push(p); continue }
    // Very large and without anchors (rare): exact alignments of windows along the way, each kept to its first half.
    let i = a0, j = b0
    const W = 600
    while (i < a1 && j < b1) {
      const ia = Math.min(a1, i + W), jb = Math.min(b1, j + W)
      const found = lcs(a, b, i, ia, j, jb)
      const last = ia === a1 || jb === b1
      const kept = last ? found : found.filter(([x, y]) => x < i + W / 2 && y < j + W / 2)
      for (const p of kept) pairs.push(p)
      if (last) break
      if (kept.length) { i = kept[kept.length - 1][0] + 1; j = kept[kept.length - 1][1] + 1 } else { i += W / 2; j += W / 2 }
    }
  }
  return pairs.sort((p, q) => p[0] - q[0])
}

function longestIncreasing(items: Array<[number, number]>): Array<[number, number]> {
  // Items are in increasing first index; the longest chain with increasing second index.
  const tails: number[] = [], prev = new Array<number>(items.length).fill(-1)
  items.forEach(([, j], k) => {
    let lo = 0, hi = tails.length
    while (lo < hi) { const mid = (lo + hi) >> 1; if (items[tails[mid]][1] < j) lo = mid + 1; else hi = mid }
    if (lo > 0) prev[k] = tails[lo - 1]
    tails[lo] = k
  })
  const out: Array<[number, number]> = []
  for (let k = tails.length ? tails[tails.length - 1] : -1; k >= 0; k = prev[k]) out.push(items[k])
  return out.reverse()
}

function lcs(a: string[], b: string[], a0: number, a1: number, b0: number, b1: number): Array<[number, number]> {
  const n = a1 - a0, m = b1 - b0
  const dp = new Uint32Array((n + 1) * (m + 1))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
    dp[i * (m + 1) + j] = a[a0 + i] === b[b0 + j] ? dp[(i + 1) * (m + 1) + j + 1] + 1 : Math.max(dp[(i + 1) * (m + 1) + j], dp[i * (m + 1) + j + 1])
  }
  const out: Array<[number, number]> = []
  let i = 0, j = 0
  while (i < n && j < m) {
    if (a[a0 + i] === b[b0 + j]) { out.push([a0 + i, b0 + j]); i++; j++ }
    else if (dp[(i + 1) * (m + 1) + j] >= dp[i * (m + 1) + j + 1]) i++
    else j++
  }
  return out
}

/* ---------- The check ---------- */

/** What a dropped word is, by where it stands: small type (a note, a caption), the top or foot band, a caption's run, the first page. */
function dropTags(run: RefWord[]): string[] {
  const tags: string[] = []
  if (run.filter(w => w.small).length > run.length / 2) tags.push('small-type')
  if (run.filter(w => w.band).length > run.length / 2) tags.push('band')
  if (/^(?:fig(?:ure)?|table|tab|plate|chart)\.?$/i.test(run[0].text) || /^(?:fig(?:ure)?|table)\.?\s*\d/i.test(run.slice(0, 2).map(w => w.text).join(' '))) tags.push('caption')
  if (run[0].page === 1) tags.push('first-page')
  return tags.length ? tags : ['body']
}

const sample = (words: Array<{ text: string }>, max = 24) => {
  const texts: string[] = []
  for (const w of words) if (texts[texts.length - 1] !== w.text || texts.length === 0) texts.push(w.text)
  return texts.length > max ? texts.slice(0, max).join(' ') + ' …' : texts.join(' ')
}

/** Every body word of `reference` kept in `text`, once, in order: the counts, the score and the worst passages. */
export function compareWords(reference: RefWord[], text: TextWord[], options: { worst?: number } = {}): FidelityReport {
  const body = reference.filter(w => !w.furniture)
  const furnitureWords = reference.length - body.length
  const furniture = Object.fromEntries(FURNITURE_RULES.map(f => [f, 0])) as Record<Furniture, number>
  for (const w of reference) if (w.furniture) furniture[w.furniture]++
  const R = body.map(w => w.key), T = text.map(w => w.key)
  const rMatch = new Int32Array(R.length).fill(-1), tMatch = new Int32Array(T.length).fill(-1)
  const tState = new Array<'' | 'kept' | 'moved' | 'duplicated' | 'extra' | 'structural'>(T.length).fill('')
  // The running text first, then each chapter's notes, collected after it (in order by rule), against the words
  // the running text left: a note's own words must not anchor the text around it out of place.
  const running = text.flatMap((w, j) => w.notes ? [] : [j])
  for (const [i, j] of alignInOrder(R, running.map(j => T[j]))) { rMatch[i] = running[j]; tMatch[running[j]] = i; tState[running[j]] = 'kept' }
  const noted = text.flatMap((w, j) => w.notes ? [j] : [])
  if (noted.length) {
    const left = R.flatMap((_, i) => rMatch[i] < 0 ? [i] : [])
    for (const [i, j] of alignInOrder(left.map(i => R[i]), noted.map(j => T[j]))) { rMatch[left[i]] = noted[j]; tMatch[noted[j]] = left[i]; tState[noted[j]] = 'kept' }
  }
  // Out of order: a run of three or more words still unmatched on both sides.
  const runs = new Map<string, number[]>()
  for (let i = 0; i + 2 < R.length; i++) if (rMatch[i] < 0 && rMatch[i + 1] < 0 && rMatch[i + 2] < 0) {
    const k = R[i] + ' ' + R[i + 1] + ' ' + R[i + 2]
    ;(runs.get(k) || runs.set(k, []).get(k)!).push(i)
  }
  const moved = new Uint8Array(R.length)
  for (let j = 0; j + 2 < T.length; j++) {
    if (tMatch[j] >= 0 || text[j].structural) continue
    const at = runs.get(T[j] + ' ' + T[j + 1] + ' ' + T[j + 2])?.find(i => rMatch[i] < 0 && rMatch[i + 1] < 0 && rMatch[i + 2] < 0)
    if (at === undefined || tMatch[j + 1] >= 0 || tMatch[j + 2] >= 0) continue
    let k = 0
    while (j + k < T.length && at + k < R.length && tMatch[j + k] < 0 && rMatch[at + k] < 0 && T[j + k] === R[at + k]) {
      rMatch[at + k] = j + k; tMatch[j + k] = at + k
      // A chapter's notes, collected after it, are in order by rule.
      if (text[j + k].notes) tState[j + k] = 'kept'
      else { tState[j + k] = 'moved'; moved[at + k] = 1 }
      k++
    }
    j += k - 1
  }
  // A word of the text left over: the converter's own label; a repeat of kept body words (a pair of words the body has); else extra.
  const pairsOfBody = new Set<string>()
  for (let i = 0; i + 1 < R.length; i++) pairsOfBody.add(R[i] + ' ' + R[i + 1])
  const furnitureKeys = new Set(reference.filter(w => w.furniture).map(w => w.key))
  let furnitureKept = 0
  for (let j = 0; j < T.length; j++) {
    if (tState[j]) continue
    if (text[j].structural) { tState[j] = 'structural'; continue }
    const free = (k: number) => k >= 0 && k < T.length && (tState[k] === '' || tState[k] === 'duplicated' || tState[k] === 'extra')
    const repeat = (free(j + 1) && pairsOfBody.has(T[j] + ' ' + T[j + 1])) || (free(j - 1) && pairsOfBody.has(T[j - 1] + ' ' + T[j]))
    tState[j] = repeat ? 'duplicated' : 'extra'
    if (!repeat && furnitureKeys.has(T[j])) furnitureKept++
  }
  let kept = 0, movedCount = 0, dropped = 0
  for (let i = 0; i < R.length; i++) { if (rMatch[i] < 0) dropped++; else if (moved[i]) movedCount++; else kept++ }
  const duplicated = tState.filter(s => s === 'duplicated').length, extra = tState.filter(s => s === 'extra').length
  const notes = text.filter((w, j) => w.notes && tMatch[j] >= 0).length
  // The worst passages: runs of dropped or moved body words; runs of duplicated or extra words of the text.
  const passages: FidelityPassage[] = []
  const droppedBy: Record<string, number> = {}
  for (let i = 0; i < R.length;) {
    const kind = rMatch[i] < 0 ? 'dropped' : moved[i] ? 'moved' : null
    if (!kind) { i++; continue }
    let k = i
    while (k < R.length && (kind === 'dropped' ? rMatch[k] < 0 : moved[k] === 1)) k++
    const run = body.slice(i, k)
    const tags = kind === 'dropped' ? dropTags(run) : undefined
    if (tags) for (const tag of tags) droppedBy[tag] = (droppedBy[tag] || 0) + run.length
    passages.push({ kind, words: run.length, page: run[0].page, text: sample(run), ...(tags ? { tags } : {}) })
    i = k
  }
  const pageOfText = (j: number) => { for (let k = j; k >= 0; k--) if (tMatch[k] >= 0) return body[tMatch[k]].page; return null }
  for (let j = 0; j < T.length;) {
    const kind = tState[j] === 'duplicated' || tState[j] === 'extra' ? tState[j] as 'duplicated' | 'extra' : null
    if (!kind) { j++; continue }
    let k = j
    while (k < T.length && tState[k] === kind) k++
    const run = text.slice(j, k)
    passages.push({ kind, words: run.length, page: pageOfText(j), chapter: run[0].chapter, paragraph: run[0].paragraph, text: sample(run) })
    j = k
  }
  passages.sort((p, q) => q.words - p.words)
  const total = R.length + duplicated + extra
  return {
    version: PDF_FIDELITY_VERSION, bodyWords: R.length, furnitureWords, furniture,
    kept, moved: movedCount, dropped, duplicated, extra, furnitureKept, notes,
    coverage: R.length ? round((kept + movedCount) / R.length) : 1,
    score: total ? round(kept / total) : 1,
    droppedBy, worst: passages.slice(0, options.worst ?? 8),
  }
}

const round = (x: number) => Math.round(x * 10000) / 10000

/** The check: the text layer's pages (as pdf.js gives them, or already in lines) against a Tinct text. */
export function pdfFidelity(layer: Array<LayerPage | LayerLine[]>, edition: FidelityEdition, options: { worst?: number } = {}): FidelityReport {
  const pages = layer.map(page => Array.isArray(page) ? page : layerLines(page))
  return compareWords(referenceWords(pages), editionWords(edition), options)
}
