import { transcriptTurnClass, type TranscriptTurn } from './labTranscript'
import { HARD_BREAK_FRAGMENT_RE } from './labHyphenate'
import { isLabVerseMarker, labBareVerseMarkers, LAB_VERSE_SEPARATOR, labVerseMarkerDisplay } from './labHearing'
import { paragraphKindClass, wordLink } from './labParagraphStyle'
import { hyphenPlanFor, plannedBreak, type HyphenPlan } from './labHyphenPlan'
import { figureElement, figureFor } from './labFigures'
import { presentationLineRanges, isVerseSet, verseDashTail, verseSpeakerEnd, isInternalVerseBreak } from './labVerseLines'

/**
 * The class of a page-edge fragment. One that ends on the book's own dash
 * ("twenty-") is a hard break: CSS draws no second hyphen after it.
 */
export function labFragmentClass(text: string): string {
  return HARD_BREAK_FRAGMENT_RE.test(text) ? 'lab-word-fragment is-hard-break' : 'lab-word-fragment'
}

/**
 * `parent.replaceChildren(...nodes)` without the spread: a spread passes every
 * node as a call argument, and a whole pasted book in one measured paragraph
 * (the desktop capacity probe paints a chapter's every word) is ~200k nodes,
 * past the engine's argument limit ("Maximum call stack size exceeded").
 */
export function replaceChildrenWith(parent: Element, nodes: Iterable<Node>): void {
  const fragment = document.createDocumentFragment()
  for (const node of nodes) fragment.appendChild(node)
  parent.replaceChildren(fragment)
}

function appendAll(parent: Element, nodes: Iterable<Node>): void {
  for (const node of nodes) parent.appendChild(node)
}

export interface MeasurableWord {
  text: string
  emphasis?: boolean
  /** Display-only page-edge fragment; measured, never indexed. */
  fragment?: true
}

/**
 * The separator painted before word `wordIndex`: the one spacing rule for the
 * reading column (LabPassage), the phone paginator (LabNativePaginator) and
 * this measurement DOM, which must hold the same characters the reader paints
 * or pages break in the wrong places.
 *
 * Words are a whitespace split, so every word after the first had whitespace
 * before it in the source. A word that opens with a straight quote keeps its
 * space: it is a quotation ('lady') or a separate elided word ('tis, 'n',
 * for 't); elisions inside a word (o'er, Joneses') are never split off. Gluing
 * quote-led words painted "rhyme to'lady'" (2026-10-21). After a verse marker
 * the separator is the narrow no-break LAB_VERSE_SEPARATOR, which belongs to
 * this word so a highlight starting here has no unpainted notch.
 *
 * With `bare` (labBareWords), a verse number with no text paints nothing, so
 * it takes no separator, and the word after it is spaced as if the number were
 * not there: an ordinary space after the word before, none at the slice's start.
 */
export function labWordSpacing(
  word: MeasurableWord,
  wordIndex: number,
  previous?: MeasurableWord,
  bare?: LabBareWords,
): string {
  if (wordIndex <= 0 || word.text.startsWith(',') || word.text.startsWith('.')) return ''
  if (bare) {
    if (bare(wordIndex)) return ''
    if (bare(wordIndex - 1)) {
      let drawn = wordIndex - 1
      while (drawn >= 0 && bare(drawn)) drawn -= 1
      return drawn < 0 ? '' : ' '
    }
  }
  return previous && isLabVerseMarker(previous.text) ? LAB_VERSE_SEPARATOR : ' '
}

/** Whether a word of a painted slice, by its index in the slice, is a verse number with no text. */
export type LabBareWords = (wordIndex: number) => boolean

/**
 * The verse numbers with no text among a slice's words (labHearing
 * `labBareVerseMarkers`), for the slice that starts at word `from` of the
 * paragraph `text`. They paint nothing: an empty word span, so every word
 * still has its span and its index. Undefined for a paragraph that has none,
 * which is every paragraph but six in the library.
 */
export function labBareWords(lineation?: { text?: string; from: number }): LabBareWords | undefined {
  const bare = labBareVerseMarkers(lineation?.text)
  if (!bare.size) return undefined
  const from = lineation!.from
  return wordIndex => bare.has(from + wordIndex)
}

/**
 * Build the measurement DOM for one paragraph so that it lays out identically
 * to the painted paragraph.
 *
 * Measuring plain text instead of this markup was a real defect: a verse
 * marker paints as a small superscript inside a no-wrap `lab-verse-unit`,
 * which is both narrower than the same digits in body type AND taller than the
 * line's strut. A plain-text probe therefore measured the wrong line width and
 * the wrong line height, so the desktop paginator packed pages that did not
 * match what the reader saw — a column that overflowed its box, or one that
 * stopped a line short of the bottom. One builder, two call sites, one layout.
 */
export interface LabMeasureOptions {
  /** Paint the paragraph's hyphenation plan (labHyphenPlan), as the single-edition reading page does. */
  plans?: boolean
  /** This plan instead of the stored one (while a plan is being made). */
  plan?: HyphenPlan
  /** A transcript turn's time and speaker (labTranscript): measured with the weight they paint in. */
  turn?: TranscriptTurn
}

/**
 * A word with a planned break: its head in a `lab-syl` span whose generated
 * content is a discretionary hyphen, then its tail. The word's text is unchanged.
 */
export function appendPlannedWord(target: Node, text: string, at: number | undefined): void {
  if (at == null || at <= 0 || at >= text.length) { target.appendChild(document.createTextNode(text)); return }
  const head = document.createElement('span')
  head.className = 'lab-syl'
  head.textContent = text.slice(0, at)
  target.appendChild(head)
  target.appendChild(document.createTextNode(text.slice(at)))
}

export function labMeasureParagraphInto(
  p: HTMLElement,
  words: MeasurableWord[],
  lineation?: { text?: string; from: number },
  options: LabMeasureOptions = {},
): HTMLElement {
  // While planning, the plan being made covers whole words; a stored plan is
  // drawn only in the whole word it was made for (plannedBreak).
  const breakAt = (index: number, shown: string): number | undefined => options.plan
    ? options.plan.get((lineation?.from ?? 0) + index)
    : options.plans && lineation ? plannedBreak(lineation.text, lineation.from + index, shown) : undefined
  const planned = !!options.plan || !!(options.plans && lineation && hyphenPlanFor(lineation.text))
  const bare = labBareWords(lineation)
  const makeWord = (index: number, leading = ''): HTMLElement => {
    const span = document.createElement('span')
    const word = words[index]
    // The fragment carries the CSS hyphen, so it must be measured with it.
    if (word.fragment) {
      span.className = labFragmentClass(word.text)
      span.setAttribute('aria-hidden', 'true')
      span.textContent = word.text
      return span
    }
    // A figure is a block of its own (labFigures), measured at the size it paints.
    const figure = figureFor(word.text)
    if (figure) {
      span.className = 'lab-hearing-word lab-figure-word'
      span.append(figureElement(figure))
      return span
    }
    span.className = `lab-hearing-word${transcriptTurnClass(options.turn, (lineation?.from ?? 0) + index)}`
    // A verse number with no text paints nothing; its span keeps the word's place in the list.
    if (bare?.(index)) {
      span.dataset.bareVerse = 'true'
      return span
    }
    // A link paints its label (a bare address shows its domain and an arrow),
    // so it is measured as painted.
    const link = lineation ? wordLink(lineation.text, lineation.from + index, word.text) : null
    const content: Node = link
      ? (() => {
          const group = document.createDocumentFragment()
          const anchor = document.createElement('a')
          anchor.className = link.end ? 'lab-link is-link-end' : 'lab-link'
          anchor.textContent = link.label
          group.append(link.lead, anchor, link.trail)
          return group
        })()
      : isLabVerseMarker(word.text)
      ? (() => {
          const marker = document.createElement('span')
          marker.className = 'lab-verse-mark'
          marker.textContent = labVerseMarkerDisplay(word.text)
          return marker
        })()
      : (() => {
          // A plain text node unless the word has a planned break: every page
          // trial builds every word on the page.
          const at = breakAt(index, word.text)
          const tail = at == null ? verseDashTail(word.text, lineation?.text) : undefined
          if (at == null && tail == null) return document.createTextNode(word.text)
          const group = document.createDocumentFragment()
          if (tail != null) {
            const piece = document.createElement('span')
            piece.className = 'lab-dash-tail'
            piece.textContent = word.text.slice(tail)
            group.append(word.text.slice(0, tail), piece)
            return group
          }
          appendPlannedWord(group, word.text, at)
          return group
        })()
    if (word.emphasis) {
      const em = document.createElement('em')
      em.append(content)
      span.append(em)
    } else span.append(content)
    // The separator that follows a verse marker belongs INSIDE the next word's
    // span, matching the reader, so a highlight starting there paints it.
    if (leading) span.prepend(document.createTextNode(leading))
    return span
  }
  // A heading, list item or label paints in its own style; measure it so.
  if (lineation && p.tagName === 'P') {
    const kind = paragraphKindClass(lineation.text, lineation.from).trim()
    if (kind) p.classList.add(...kind.split(/\s+/))
    if (planned) p.classList.add('has-hyphen-plan')
  }
  const children: Array<{ at: number; node: Node }> = []
  for (let index = 0; index < words.length; index += 1) {
    const group = document.createDocumentFragment()
    group.append(labWordSpacing(words[index], index, words[index - 1], bare))
    if (isLabVerseMarker(words[index].text) && !bare?.(index) && words[index + 1]) {
      const unit = document.createElement('span')
      unit.className = 'lab-verse-unit'
      unit.append(makeWord(index), makeWord(index + 1, labWordSpacing(words[index + 1], index + 1, words[index], bare)))
      group.append(unit)
      children.push({ at: index, node: group })
      index += 1
    } else {
      group.append(makeWord(index))
      children.push({ at: index, node: group })
    }
  }
  // Verse lineation is a block per line, and a block is taller and narrower
  // than the same words run together. The measured page has to carry it for
  // the same reason it carries verse-marker markup (see above): a paginator
  // that packs against a paragraph shape the reader never sees puts the page
  // breaks in the wrong places.
  // Count OWNED words only: a trailing display fragment is drawn inside the
  // last verse line, never as a line of its own.
  const ownedCount = words.filter(word => !word.fragment).length
  const ranges = lineation
    ? presentationLineRanges(lineation.text, lineation.from, lineation.from + ownedCount)
    : null
  if (!ranges) {
    replaceChildrenWith(p, children.map(child => child.node))
    return p
  }
  const base = lineation!.from
  replaceChildrenWith(p, ranges.map(([start, end], index) => {
    const line = document.createElement('span')
    line.className = isVerseSet(lineation?.text) ? 'lab-verse-line' : 'lab-speech-run'
    // The fragment owns no index, so the last line takes what stands past its end.
    const items = children.filter(child => base + child.at >= start && (base + child.at < end || index === ranges.length - 1))
    const speakerEnd = verseSpeakerEnd(lineation?.text, start)
    if (start < speakerEnd) {
      const speaker = document.createElement('span')
      speaker.className = 'lab-verse-speaker'
      appendAll(speaker, items.filter(child => base + child.at < speakerEnd).map(child => child.node))
      line.append(speaker)
    }
    const dialogue = document.createElement('span')
    dialogue.className = 'lab-verse-dialogue'
    appendAll(dialogue, items.filter(child => base + child.at >= speakerEnd).map(child => child.node))
    line.append(dialogue)
    if (isInternalVerseBreak(lineation?.text, end)) {
      const marker = document.createElement('span')
      marker.className = 'lab-verse-break'
      marker.setAttribute('aria-hidden', 'true')
      line.append(marker)
    }
    return line
  }))
  return p
}

/**
 * A BSB poetry line joined to the visual paragraph before it (labPoetry):
 * measured exactly as LabPassage paints it -- a space, then the line's words in
 * a `lab-prose-join` span inside the same block.
 */
export function labMeasureJoinInto(
  p: HTMLElement,
  words: MeasurableWord[],
  lineation?: { text?: string; from: number },
  options: LabMeasureOptions = {},
): HTMLElement {
  const span = document.createElement('span')
  span.className = 'lab-prose-join'
  labMeasureParagraphInto(span, words, lineation, options)
  p.append(' ', span)
  return p
}

function inkRects(element: Element): DOMRect[] {
  return [...element.getClientRects()].filter(rect => rect.width > 0 && rect.height > 0)
}

/**
 * The word indexes that begin a painted line, among the words of one measured
 * paragraph slice. `container` is the block (or `lab-prose-join` span) that
 * `labMeasureParagraphInto` / `labMeasureJoinInto` filled; `from` is the
 * paragraph index of its first word, which is never listed.
 *
 * The paginator needs this to move a page break back without leaving a short
 * last line: a break moved to a line start ends the page on the full line
 * above it; a break moved anywhere else ends the page partway along a line,
 * which is what left "made in science." alone on a ragged last line.
 *
 * A verse number and the word after it are one unbreakable unit, so the unit
 * starts a line at the number. A word the browser hyphenated across two lines
 * belongs to the line it starts on. A display fragment is not a word.
 */
export function measuredLineStarts(container: Element, from: number): number[] {
  const nestedJoin = container.classList.contains('lab-prose-join') ? container : null
  const words = [...container.querySelectorAll<HTMLElement>('.lab-hearing-word')]
    .filter(word => word.closest('.lab-prose-join') === nestedJoin)
  const starts: number[] = []
  let previous: DOMRect | null = null
  for (let index = 0; index < words.length; index += 1) {
    const marker = Boolean(words[index].querySelector('.lab-verse-mark')) && index + 1 < words.length
    // A verse number is set small and raised; its line is its word's line.
    const placed = marker ? words[index + 1] : words[index]
    const rects = inkRects(placed)
    if (rects.length > 0) {
      const first = rects[0]
      if (previous && index > 0 && first.top + first.height / 2 > previous.bottom) starts.push(from + index)
      previous = rects[rects.length - 1]
    }
    if (marker) index += 1
  }
  return starts
}

export interface LabTailRect { left: number; right: number; bottom: number; height: number }

/**
 * The widest word gap, in ems, that justifying the last painted line would
 * set: its widest natural gap plus the room left at the end shared among its
 * gaps. A continued tail is only stretched while this stays within ordinary
 * loose spacing; beyond it the line is left start-aligned rather than set as
 * "Across      Physics      consists" (Anders, iPhone, 6 Oct 2026).
 */
export const LAB_CONTINUED_TAIL_MAX_GAP_EM = 1.5

export function continuedTailJustifiedGap(contentRight: number, words: LabTailRect[], fontSize: number): number {
  const painted = words.filter(rect => rect.height > 0 && rect.right > rect.left)
  if (painted.length < 2 || !(fontSize > 0)) return 0
  const lastBottom = painted.reduce((max, rect) => Math.max(max, rect.bottom), -Infinity)
  const line = painted
    .filter(rect => Math.abs(rect.bottom - lastBottom) < Math.max(8, rect.height / 2))
    .sort((a, b) => a.left - b.left)
  if (line.length < 2) return 0
  let natural = 0
  for (let index = 1; index < line.length; index += 1) natural = Math.max(natural, line[index].left - line[index - 1].right)
  const room = Math.max(0, contentRight - line[line.length - 1].right)
  return (natural + room / (line.length - 1)) / fontSize
}

/**
 * `continuedTailJustifiedGap` of a laid-out block's last line: its words (and
 * any page-edge fragment) as the block paints them, set ragged or justified.
 * Null where there is no layout to read.
 */
export function measuredTailGapEm(block: Element): number | null {
  const view = block.ownerDocument?.defaultView
  if (!view) return null
  const style = view.getComputedStyle(block)
  const box = block.getBoundingClientRect()
  const words: LabTailRect[] = []
  block.querySelectorAll('.lab-hearing-word, [data-testid="lab-word"], .lab-word-fragment').forEach((word) => {
    for (const rect of word.getClientRects()) words.push(rect)
  })
  if (!words.length || !(box.width > 0)) return null
  return continuedTailJustifiedGap(box.right - (parseFloat(style.paddingRight) || 0), words, parseFloat(style.fontSize) || 16)
}
