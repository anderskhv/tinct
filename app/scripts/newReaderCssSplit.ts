/**
 * The new reader's styles in two parts (V3: the switch-on first page within 10 % of switch-off), without editing the
 * slices' own style files. `./panels/styles.css?nr=first` is the file's rules that can style the first page, in their
 * order; `?nr=later` is the rest, the rules that style only what is never on a first page: a panel, a sheet, the
 * ribbon and its speed tray, a scrim, the title page and introduction. `newReaderStyles.ts` takes every "first" part
 * in the old order, so the first page keeps the same cascade; `laterStyles.ts` takes the "later" parts, in the old
 * order too, and arrives with the panels, the audio components or the front matter, before any of them draws.
 *
 * A rule is "later" only when every one of its selectors names one of the parts in LATER: anything else, whatever
 * file it sits in, stays with the first page. Comments are dropped; at-rules other than @media and @supports
 * (keyframes, font faces) stay with the first page whole.
 */
import fs from 'node:fs'
import type { Plugin } from 'vite'

/** Class names and attributes that exist only inside a panel, sheet, ribbon, tray, scrim or the front matter. */
const LATER = new RegExp([
  // Panels and their frame (S2), the T menu, Reading now, contents, settings; the audio settings panel (S5).
  String.raw`\.nr-(?:panel|scrim|catcher|rnow|tm|s|c|ai-use|voice)(?:-[\w-]+)?(?![\w-])`,
  String.raw`\.nr-sheet-grab(?![\w-])`,
  String.raw`\.nr-audio-(?:settings|head|title|body|row|chevron|section|note)(?:-[\w-]+)?(?![\w-])`,
  // The ribbon and its speed tray (S5).
  String.raw`\.nr-(?:ribbon|speed)(?:-[\w-]+)?(?![\w-])`,
  // The title page and introduction (S6, NrFrontMatter).
  String.raw`\.nr-(?:front|tp|author|intro|title-back)(?:-[\w-]+)?(?![\w-])`,
  // Set on <html> by an open panel (NrPanelFrame), and on the reader while the front matter is drawn.
  String.raw`\[data-nr-open[~|^$*]?=`,
  String.raw`\[data-nr-front[~|^$*]?=`,
].join('|'))

/** Top-level comma split of a selector list (commas inside :is(), :not(), attribute values are kept). */
function selectors(prelude: string): string[] {
  const out: string[] = []
  let depth = 0, quote = '', start = 0
  for (let i = 0; i < prelude.length; i++) {
    const c = prelude[i]
    if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; continue }
    if (c === '"' || c === "'") quote = c
    else if (c === '(' || c === '[') depth++
    else if (c === ')' || c === ']') depth--
    else if (c === ',' && depth === 0) { out.push(prelude.slice(start, i)); start = i + 1 }
  }
  out.push(prelude.slice(start))
  return out.map(s => s.trim()).filter(Boolean)
}

/** `css` without its comments (strings kept as they are). */
function uncomment(css: string): string {
  let out = '', i = 0, quote = ''
  while (i < css.length) {
    const c = css[i]
    if (quote) { out += c; if (c === '\\') { out += css[i + 1] ?? ''; i += 2; continue } if (c === quote) quote = ''; i++; continue }
    if (c === '"' || c === "'") { quote = c; out += c; i++; continue }
    if (c === '/' && css[i + 1] === '*') { const end = css.indexOf('*/', i + 2); i = end < 0 ? css.length : end + 2; continue }
    out += c
    i++
  }
  return out
}

/** The top-level blocks of comment-free `css`: { prelude, body } for a block, { statement } for `@…;`. */
function blocks(css: string): Array<{ prelude: string; body: string } | { statement: string }> {
  const out: Array<{ prelude: string; body: string } | { statement: string }> = []
  let i = 0, start = 0, quote = '', depth = 0, open = -1
  for (; i < css.length; i++) {
    const c = css[i]
    if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; continue }
    if (c === '"' || c === "'") quote = c
    else if (c === '{') { if (depth++ === 0) open = i }
    else if (c === '}') { if (--depth === 0) { out.push({ prelude: css.slice(start, open).trim(), body: css.slice(open + 1, i) }); start = i + 1 } }
    else if (c === ';' && depth === 0) { const statement = css.slice(start, i + 1).trim(); if (statement !== ';') out.push({ statement }); start = i + 1 }
  }
  return out
}

/**
 * Whether `selector` can match only while a later part is drawn: it names a LATER part outside `:not()`, and inside
 * `:is()` or `:where()` only when every alternative does.
 */
export function laterSelector(selector: string): boolean {
  let plain = '', i = 0
  while (i < selector.length) {
    const group = /^:(not|is|where)\(/.exec(selector.slice(i))
    if (!group) { plain += selector[i++]; continue }
    let depth = 1, j = i + group[0].length
    for (; j < selector.length && depth; j++) { if (selector[j] === '(') depth++; else if (selector[j] === ')') depth-- }
    const inner = selector.slice(i + group[0].length, j - 1)
    if (group[1] !== 'not' && selectors(inner).every(laterSelector)) plain += ' .nr-panel '
    plain += ' '
    i = j
  }
  return LATER.test(plain)
}

/** The rules of `css` that belong to `part` ('first' or 'later'), in their order, as CSS text. */
export function splitNewReaderCss(css: string, part: 'first' | 'later'): string {
  const want = part === 'later'
  const pieces: string[] = []
  for (const block of blocks(uncomment(css))) {
    if ('statement' in block) { if (!want) pieces.push(block.statement); continue }
    const { prelude, body } = block
    if (/^@(media|supports)\b/i.test(prelude)) {
      const inner = splitNewReaderCss(body, part)
      if (inner.trim()) pieces.push(`${prelude} {\n${inner}\n}`)
      continue
    }
    if (prelude.startsWith('@')) { if (!want) pieces.push(`${prelude} {${body}}`); continue }
    const later = selectors(prelude).every(laterSelector)
    if (later === want) pieces.push(`${prelude} {${body}}`)
  }
  return pieces.join('\n')
}

/** Every style rule of `css` (inside @media and @supports too) as "<at-rule> <selector list> {<body>}", for tests. */
export function styleRules(css: string, within = ''): string[] {
  return blocks(uncomment(css)).flatMap(block => {
    if ('statement' in block) return []
    if (/^@(media|supports)\b/i.test(block.prelude)) return styleRules(block.body, `${within}${block.prelude} `)
    if (block.prelude.startsWith('@')) return []
    return [`${within}${block.prelude.replace(/\s+/g, ' ')} {${block.body.replace(/\s+/g, ' ').trim()}}`]
  })
}

const PART =/^(.*\/src\/lab\/newReader\/[^?]+\.css)\?nr=(first|later)$/

/** Vite plugin: serves `…/newReader/…/x.css?nr=first|later` as that part of x.css, then Vite's own CSS pipeline. */
export function newReaderCssSplit(): Plugin {
  return {
    name: 'new-reader-css-split',
    enforce: 'pre',
    load(id) {
      const match = PART.exec(id.replace(/\\/g, '/'))
      if (!match) return null
      this.addWatchFile(match[1])
      return splitNewReaderCss(fs.readFileSync(match[1], 'utf8'), match[2] as 'first' | 'later')
    },
  }
}
