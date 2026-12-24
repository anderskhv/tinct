/**
 * The live selection the new reader keeps while its selection bar is up (slice S3).
 *
 * Production paints a selection itself (the selected words carry `is-selecting`) and keeps no browser selection in the
 * book text. With a desktop pointer the new reader keeps one too, over exactly the painted words, so the passage stays the document's
 * selection while its bar is open (on a touch screen it keeps none, as production: `readerOwnsSelection` below): Copy, the browser's own find and a screen reader all see what the reader chose, and
 * the bar hangs on it (COMPARE.md § 5, difference 3: `data-anchor="selection"`). Its colour is the first pass of the
 * marker (styles.css): the browser's own selection colour never shows.
 */

/** The painted words of the selection in the book text, in document order. */
export function paintedSelectionWords(root: ParentNode = document): Element[] {
  return Array.from(root.querySelectorAll('[data-testid="nr-text"] .lab-hearing-word.is-selecting'))
}

function insideBookText(node: Node | null): boolean {
  const element = node instanceof Element ? node : node?.parentElement
  return !!element?.closest('[data-testid="nr-text"]')
}

/** The document's selection lies in the book text and is not empty. */
export function bookTextSelected(): boolean {
  const native = typeof window !== 'undefined' ? window.getSelection() : null
  return !!native && !native.isCollapsed && native.rangeCount > 0 && insideBookText(native.anchorNode) && insideBookText(native.focusNode)
}

/**
 * Make the painted words the document's selection, when it is not already in the book text. Returns the range it
 * set (to clear it again when the bar goes), or null.
 */
export function holdPaintedSelection(words: Element[]): Range | null {
  if (!words.length || bookTextSelected()) return null
  const native = window.getSelection()
  if (!native) return null
  // A passage over both leaves of a spread, or past a page's foot: the words in view on this surface, first to last.
  const range = document.createRange()
  try {
    range.setStart(words[0], 0)
    range.setEnd(words[words.length - 1], words[words.length - 1].childNodes.length)
    native.removeAllRanges()
    native.addRange(range)
  } catch {
    return null
  }
  return range
}

/**
 * A touch screen (the primary pointer is a finger). There the reader owns the selection as production does and the
 * document keeps none in the book text: iOS draws any selection of the document in its own blue, with its handles,
 * whatever `::selection` says (owner, iPhone Safari, 18 Dec 2026: "The iOS blue still comes at highlights"; "the
 * production version we have right now, I never see anything blue when I use Safari, but in ours I do"). Production
 * prevents the native touch and selectstart on the passage and drops any range at the long press (LabPassage.tsx);
 * its selection is only the painted words. The same media query as the touch rules of access/styles.css.
 */
export function readerOwnsSelection(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches
}

/** The name the bar hangs on where the document keeps no selection: `data-anchor-id` of the first painted word
 * (COMPARE.md § 5, difference 3; with a document selection the bar's anchor is `selection`). */
export const PAINTED_ANCHOR = 'nr-selection'
export function selectionAnchor(): string {
  return readerOwnsSelection() ? PAINTED_ANCHOR : 'selection'
}

/**
 * On a touch screen, while the bar is up: no selection of the document in the book text (one the system made, which
 * opened the bar, is dropped: its words are painted now), and the first painted word carries the bar's anchor name.
 * Returns what undoes the name.
 */
export function ownPaintedSelection(words: Element[]): () => void {
  if (bookTextSelected()) window.getSelection()?.removeAllRanges()
  const first = words[0]
  if (!first || first.hasAttribute('data-anchor-id')) return () => {}
  first.setAttribute('data-anchor-id', PAINTED_ANCHOR)
  return () => { if (first.getAttribute('data-anchor-id') === PAINTED_ANCHOR) first.removeAttribute('data-anchor-id') }
}

/** Drop the selection the bar set, if it is still the document's. */
export function releaseHeldSelection(range: Range | null): void {
  if (!range) return
  const native = window.getSelection()
  if (!native || !native.rangeCount) return
  const current = native.getRangeAt(0)
  if (current.startContainer === range.startContainer && current.endContainer === range.endContainer
    && current.startOffset === range.startOffset && current.endOffset === range.endOffset) native.removeAllRanges()
}

/** A word's place in its paragraph, from its element or any node inside it (LabPassage's `lab-word` spans). */
function wordPlace(node: Node | null, end: boolean): { paragraphIndex: number; wordIndex: number } | null {
  const element = node instanceof Element ? node : node?.parentElement
  let word = element?.closest('[data-testid="lab-word"]') ?? null
  if (!word && element) {
    // A boundary between words (a space, a line's edge): the nearest word on its side.
    const line = element.closest('.lab-hearing-line')
    const words = line ? Array.from(line.querySelectorAll('[data-testid="lab-word"]')) : []
    if (words.length && node) {
      const after = words.find(candidate => node.compareDocumentPosition(candidate) & Node.DOCUMENT_POSITION_FOLLOWING)
      const before = [...words].reverse().find(candidate => node.compareDocumentPosition(candidate) & Node.DOCUMENT_POSITION_PRECEDING)
      word = end ? before ?? after ?? null : after ?? before ?? null
    }
  }
  if (!word) return null
  const paragraphIndex = Number(word.getAttribute('data-paragraph-index'))
  const wordIndex = Number(word.getAttribute('data-word-index'))
  return Number.isInteger(paragraphIndex) && Number.isInteger(wordIndex) ? { paragraphIndex, wordIndex } : null
}

/**
 * The words a browser selection covers in one passage (`root`), first and last, or null. A selection made by the
 * system (a touch screen's own handles, assistive technology, the state page's `via: "range"`) opens the same bar as
 * the reader's own drag (docs/design/reader-redesign/spec/INTERACTION.md R-088).
 */
export function nativeSelectionWords(root: Element): { start: { paragraphIndex: number; wordIndex: number }; end: { paragraphIndex: number; wordIndex: number } } | null {
  const native = window.getSelection()
  if (!native || native.isCollapsed || !native.rangeCount) return null
  const range = native.getRangeAt(0)
  if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return null
  if (!insideBookText(range.startContainer) || !insideBookText(range.endContainer)) return null
  // An end offset at 0 of a node means the selection stops before it.
  const endNode = range.endOffset === 0 && range.endContainer.previousSibling ? range.endContainer.previousSibling : range.endContainer
  const start = wordPlace(range.startContainer.nodeType === Node.ELEMENT_NODE ? range.startContainer.childNodes[range.startOffset] ?? range.startContainer : range.startContainer, false)
  const end = wordPlace(endNode, true)
  return start && end ? { start, end } : null
}
