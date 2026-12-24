/**
 * A word the page draws nothing for has no box: its rect is all zeros, the top of the document, not its line. The
 * new reader's Bible hides verse 1's number (the initial opens the chapter), and that number is the chapter's word
 * 0:0. Measured as it stood, a landing at a chapter's first word scrolled to the top of the scroll unit: Psalm 23 at
 * 0:0 showed the Psalms title and Psalm 1, and the first scroll saved Psalm 1 as the place (read-through 2, bug A).
 *
 * A word with no box stands where the next drawn word of its chapter stands: the reader reads on from it there.
 */
const WORD = '[data-paragraph-index][data-word-index]:is([data-testid="lab-word"],[data-testid="lab-opening-word"])'

const hasBox = (node: Element) => {
  const rect = node.getBoundingClientRect()
  return rect.width > 0 || rect.height > 0
}

/** `node`, or when it draws nothing, the next word of its chapter that does (the node itself when none does). */
export function drawnWord<T extends HTMLElement>(node: T): T {
  if (hasBox(node)) return node
  const scope = node.closest('[data-book-scroll-chapter], .lab-passage') ?? node.parentElement
  if (!scope) return node
  let after = false
  for (const word of scope.querySelectorAll<T>(WORD)) {
    if (word === node) { after = true; continue }
    if (after && hasBox(word)) return word
  }
  return node
}
