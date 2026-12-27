/**
 * What the reader prints (approved drawing, Anders, 27 Dec 2026): the page as Scroll sets it, with each note standing
 * beside the words it was written on. Laid out in the page itself, unseen, and handed to the browser's own print window.
 * Nothing is sent anywhere.
 *
 * A note is a float set just before its passage: the browser puts it level with those words, pushes it down when the
 * note above is still running, and carries a long one on to the next sheet.
 */
import { noteHtml } from '../notes/noteMarkdown'
import type { HighlightColor } from '../../types'

export interface PrintChoices { notes: boolean; answers: boolean }

/** The wash behind the words, and the line beside the note: print inks, the same in every theme. */
export const PRINT_INK: Record<string, { wash: string; line: string }> = {
  gold: { wash: '#f6e3a1', line: '#d9ab35' }, rose: { wash: '#f3cdd3', line: '#d9798b' }, sage: { wash: '#cfe3c6', line: '#6fae6b' },
  sky: { wash: '#cfe0f3', line: '#5f9fd8' }, lavender: { wash: '#dfd3f1', line: '#a07fd0' },
} satisfies Record<HighlightColor, { wash: string; line: string }>
export const PRINT_NEUTRAL = '#b9b2a3'
// A PDF keeps the first colour as "amber".
export const printInk = (color: string) => PRINT_INK[color] ?? PRINT_INK.gold

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text) node.textContent = text
  return node
}

export interface PrintNote { /** What an AI answer is; the reader's own words need no name. */ label?: string; body: string; line: string }

/** An answer's Markdown as a note's: its headings as bold lines. */
export const answerMarkdown = (text: string) => text.trim().replace(/^#{1,6}\s+(.+?)\s*#*$/gm, (_, title: string) => `**${title.replace(/\*\*/g, '')}**`).replace(/^[ \t]*\*\s+/gm, '- ').replace(/\n{2,}/g, '\n')

export function noteNode({ label, body, line }: PrintNote): HTMLElement {
  // A span, so it may stand inside a paragraph; every character of the note is escaped (noteHtml).
  const node = element('span', 'pr-note')
  node.style.setProperty('--line', line)
  if (label) node.append(element('i', 'pr-note-kind', label))
  node.insertAdjacentHTML('beforeend', noteHtml(body.trim()))
  return node
}

const CSS = `
@media screen { .tinct-print { display: none } }
@media print {
  @page { margin: 19mm 14mm 20mm 21mm; @bottom-center { content: counter(page); color: #6b6253; font: 10pt 'EB Garamond', Georgia, serif } }
  html, body { position: static !important; inset: auto !important; width: auto !important; height: auto !important; min-height: 0 !important; margin: 0 !important; padding: 0 !important; overflow: visible !important; transform: none !important; background: #fff !important }
  /* A dark page paints the sheet's own margins too, and a browser in dark draws them black. */
  html { color-scheme: light !important; background: #fff !important }
  body > :not(.tinct-print, #root) { display: none !important }
  /* The reader keeps the size it has on the screen, unseen and above the first sheet. Taken away, it would measure its
     pages as nothing and come back at another chapter. */
  #root { position: absolute !important; left: 0 !important; top: calc(var(--pr-high, 1000px) * -1 - 200px) !important; width: var(--pr-wide, 1000px) !important; height: var(--pr-high, 1000px) !important; min-height: 0 !important; max-height: none !important; overflow: clip !important; contain: strict; visibility: hidden !important }
  #root * { visibility: hidden !important; animation-play-state: paused !important }
}
.tinct-print { color: #1c1813; font: 12pt/1.5 'EB Garamond', Georgia, serif; font-kerning: normal; text-align: left; letter-spacing: 0; print-color-adjust: exact; -webkit-print-color-adjust: exact }
.tinct-print * { box-sizing: border-box }
/* The notes' column. With nothing beside the text, the text stands in the middle of the sheet. */
.tinct-print .pr-chapter { display: flow-root; padding-right: 52mm }
.tinct-print.is-bare .pr-chapter { padding: 0 13mm 0 6mm }
.tinct-print .pr-chapter + .pr-chapter { break-before: page }
.tinct-print header { margin: 8mm 0 10mm; text-align: center; break-after: avoid; break-inside: avoid }
.tinct-print header small { display: block; font: 500 10.5pt/1.4 'EB Garamond', Georgia, serif; letter-spacing: .09em; text-transform: uppercase }
.tinct-print header b { display: block; font: 400 26pt/1.15 'EB Garamond', Georgia, serif; letter-spacing: -.02em; text-wrap: balance }
.tinct-print header b.is-long { font: italic 400 13pt/1.4 'EB Garamond', Georgia, serif; letter-spacing: 0 }
.tinct-print .pr-p { margin: 0; text-align: justify; hyphens: auto; -webkit-hyphens: auto; text-indent: 1em; orphans: 2; widows: 2; overflow-wrap: break-word }
.tinct-print .pr-p.is-first, .tinct-print .pr-gap + .pr-p { text-indent: 0 }
.tinct-print .pr-gap { margin: 3mm 0; color: #6b6253; text-align: center; letter-spacing: .3em }
.tinct-print .pr-initial { float: left; width: 15mm; height: 15mm; margin: 1mm 2.6mm 0 0; text-indent: 0 }
.tinct-print .pr-initial svg { display: block; width: 100%; height: 100% }
.tinct-print mark { padding: .05em 0; background: var(--wash); color: inherit; -webkit-box-decoration-break: clone; box-decoration-break: clone }
.tinct-print mark.is-line { padding: 0; background: none; text-decoration: underline; text-decoration-color: #8b8374; text-decoration-thickness: .25mm; text-underline-offset: .18em }
.tinct-print .pr-note { display: block; float: right; clear: right; width: 45mm; margin: .3mm -52mm 4mm 0; padding-left: 3mm; border-left: .5mm solid var(--line); color: #1c1813; font: 400 10pt/1.38 'EB Garamond', Georgia, serif; letter-spacing: 0; text-align: left; text-transform: none; text-indent: 0; hyphens: manual; -webkit-hyphens: manual; overflow-wrap: anywhere; -webkit-box-decoration-break: clone; box-decoration-break: clone }
.tinct-print .pr-note-kind { display: block; color: #6b6253 }
.tinct-print .pr-note p { margin: 0; text-indent: 0 }
.tinct-print .pr-note ul { margin: 0; padding: 0; list-style: none }
.tinct-print .pr-note ul ul { padding-left: 3mm }
.tinct-print .pr-note li { padding-left: 3mm }
.tinct-print .pr-note li::before { content: '•'; float: left; margin-left: -3mm }
/* A book's own structure (labParagraphStyle, labVerseLines, labPoetry). */
.tinct-print .is-kind-heading { margin: 5mm 0 1.5mm; font-weight: 600; font-size: 11pt; letter-spacing: .05em; text-align: left; text-indent: 0; text-transform: uppercase; hyphens: manual; -webkit-hyphens: manual; break-after: avoid }
.tinct-print .is-kind-heading.is-kind-subheading { font-weight: 400; font-style: italic; font-size: 12pt; letter-spacing: 0; text-transform: none }
.tinct-print :is(.is-kind-label, .is-kind-byline) { margin: 3mm 0 1mm; color: #6b6253; font-size: 10pt; text-align: left; text-indent: 0; break-after: avoid }
.tinct-print .is-kind-subtitle { margin-bottom: 3mm; font-style: italic; text-align: center; text-indent: 0; break-after: avoid }
.tinct-print .is-star-break { margin: 3mm 0; text-align: center; text-indent: 0; hyphens: manual; -webkit-hyphens: manual }
.tinct-print .is-kind-item { position: relative; padding-left: 5mm; text-indent: 0 }
.tinct-print .is-kind-item::before { content: '•'; position: absolute; left: 1mm }
.tinct-print .is-kind-argument { margin-bottom: 4mm; font-style: italic; text-indent: 0 }
.tinct-print :is(.is-kind-line, .is-kind-index, [data-nr-poetry]) { padding-left: 1.5em; text-align: left; text-indent: -1.5em; hyphens: manual; -webkit-hyphens: manual }
.tinct-print [data-nr-poetry="line"] { padding-left: 3em }
.tinct-print .lab-verse-line { text-align: left }
.tinct-print .lab-verse-line + .lab-verse-line { text-indent: -1.5em }
/* Beside the drawn letter a verse line starts at the letter's edge: a hanging indent would run under it. */
.tinct-print .pr-initial ~ .lab-verse-line:nth-child(-n+4) { text-indent: 0 }
.tinct-print .lab-verse-speaker { display: block; color: #6b6253; font-size: 9.5pt; text-indent: inherit; break-after: avoid }
.tinct-print .lab-speech-run > .lab-verse-speaker { text-indent: 0 }
.tinct-print .lab-verse-line > .lab-verse-speaker + .lab-verse-dialogue { display: block }
.tinct-print .lab-verse-unit { white-space: nowrap }
.tinct-print .pr-figure { display: block; margin: 4mm 0; text-align: center; text-indent: 0; break-inside: avoid }
.tinct-print .pr-figure img { max-width: 100%; max-height: 150mm }
.tinct-print .pr-figure i { display: block; font: italic 400 10pt/1.4 'EB Garamond', Georgia, serif }
/* A PDF's own pages: each as wide as the text would be, so its notes stand in the same column. */
.tinct-print.is-pdf { width: 100% }
.tinct-print.is-pdf .pr-chapter { padding: 0 50mm 0 0 }
.tinct-print.is-pdf.is-bare .pr-chapter { padding: 0 }
.tinct-print .pr-sheet { position: relative; margin: 0 0 7mm; break-inside: avoid }
.tinct-print.is-bare .pr-sheet { width: min(100%, var(--fits)); margin-inline: auto }
.tinct-print .pr-sheet > img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; outline: .2mm solid #d9d4c8 }
.tinct-print .pr-sheet mark { position: absolute; padding: 0; mix-blend-mode: multiply }
.tinct-print .pr-sheet mark.is-line { border-bottom: .3mm solid #8b8374 }
.tinct-print.is-pdf .pr-note { width: 46mm; margin: 0 -50mm 4mm 0 }
`

export interface PreparedPrint { print: () => void; /** Takes this paper away, unless another has taken its place. */ dispose: () => void }
const QUIET = ['scroll', 'scrollend', 'resize'] as const
let laid: { root: HTMLElement; remove: () => void } | null = null

/** Something is laid out for paper now. */
export const paperLaid = () => !!laid
export function clearPaper(): void { laid?.remove(); laid = null }

/** Puts a document in the page for the browser to print; the one before it goes. `release` frees its pictures. */
export function layPaper(root: HTMLElement, title: string, release?: () => void): PreparedPrint {
  clearPaper()
  const style = element('style', '', CSS), before = document.title
  root.classList.add('tinct-print'); root.setAttribute('aria-hidden', 'true')
  document.head.append(style); document.body.append(root)
  // On paper the reader itself is not drawn. Everything scrolled in it is put back where it was, so the place never moves.
  const places: Array<[Element, number, number]> = []
  let held = false, frame = 0
  const keep = () => {
    if (held) return
    const { style: size } = document.documentElement
    size.setProperty('--pr-wide', `${window.innerWidth}px`); size.setProperty('--pr-high', `${window.innerHeight}px`)
    places.length = 0
    for (const node of document.querySelectorAll('body > :not(.tinct-print), body > :not(.tinct-print) *')) if (node.scrollTop || node.scrollLeft) places.push([node, node.scrollTop, node.scrollLeft])
  }
  const back = () => {
    if (document.title === title) document.title = before
    for (const [node, top, left] of places) if (node.scrollTop !== top || node.scrollLeft !== left) node.scrollTo({ top, left, behavior: 'instant' })
  }
  // A browser may hold the page itself as paper for as long as its print window is open. The reader has no size then, so
  // every scroller in it drops to its top: the reader must not hear of that, or it would take it for the reader's place.
  const paper = window.matchMedia?.('print')
  const mute = (event: Event) => { if (held) event.stopImmediatePropagation() }
  const media = () => {
    cancelAnimationFrame(frame)
    if (paper?.matches) { held = true; return }
    back()
    // The scrolls that put it back are heard no more than those that moved it.
    frame = requestAnimationFrame(() => { back(); frame = requestAnimationFrame(() => { held = false }) })
  }
  keep()
  window.addEventListener('beforeprint', keep, true)
  window.addEventListener('afterprint', back, true)
  for (const name of QUIET) window.addEventListener(name, mute, true)
  paper?.addEventListener?.('change', media)
  laid = { root, remove: () => {
    window.removeEventListener('beforeprint', keep, true); window.removeEventListener('afterprint', back, true)
    for (const name of QUIET) window.removeEventListener(name, mute, true)
    paper?.removeEventListener?.('change', media); cancelAnimationFrame(frame)
    for (const name of ['--pr-wide', '--pr-high']) document.documentElement.style.removeProperty(name)
    if (document.title === title) document.title = before
    root.remove(); style.remove(); release?.()
  } }
  // The file name offered for "Save as PDF" is the page's title.
  return { print: () => { keep(); document.title = title; window.print() }, dispose: () => { if (laid?.root === root) clearPaper() } }
}

/** The faces and pictures the paper needs, so none is missing from the sheet. */
export async function paperReady(root: HTMLElement): Promise<void> {
  const letters = [...new Set(root.textContent ?? '')].join('').slice(0, 2000)
  await Promise.all([
    ...['400', 'italic 400', '500', '600'].map(face => document.fonts?.load(`${face} 12pt 'EB Garamond'`, letters).catch(() => [])),
    ...[...root.querySelectorAll('img')].map(image => image.decode().catch(() => {})),
  ])
}
