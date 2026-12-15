/**
 * The live selection the new reader keeps while its selection bar is up (slice S3).
 *
 * Production paints a selection itself (the selected words carry `is-selecting`) and keeps no browser selection in the
 * book text. The new reader keeps one too, over exactly the painted words, so the passage stays the document's
 * selection while its bar is open: Copy, the browser's own find and a screen reader all see what the reader chose, and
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
