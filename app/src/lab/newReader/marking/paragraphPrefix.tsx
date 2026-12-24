/**
 * A paragraph that runs on from the page before keeps the words that page shows, hidden, at the head of its part on
 * this page: the paragraph element then holds the paragraph's whole text from its first character, so a place in it
 * counted in characters (a selection made by the system, the state page's `select` step, STATE-PAGE.md § 5) means
 * the same on every page map. Hidden from sight, from assistive technology and from layout; it is no word of the page.
 */
export function paragraphPrefix(text: string, fromWord: number) {
  if (fromWord <= 0) return null
  const words = /\S+/g
  let index = 0, at = text.length
  for (let match = words.exec(text); match; match = words.exec(text)) {
    if (index === fromWord) { at = match.index; break }
    index += 1
  }
  return <span hidden aria-hidden="true" data-nr-prefix="">{text.slice(0, at)}</span>
}
