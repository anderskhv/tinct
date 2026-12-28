import './writingLabel.css'

/**
 * A writing or search field's own `<label>`, for Safari only. Without one, Safari guesses what a field is for from the
 * words around it, and a passage or an answer with "name" or "address" in it made it offer the reader's contact card
 * over the keyboard (Anders, 28 Dec 2026). It ignores autocomplete="off"; the fields are also named as a search
 * ("tc-reader-search"), which it leaves alone. The field's aria-label stays its name for
 * assistive technology, so this is hidden from it. Never for a field that asks who the reader is (sign-in, Profile).
 */
export function WritingLabel({ htmlFor, text = 'Write here' }: { htmlFor?: string; text?: string }) {
  // Inside a label that holds the field but no words of its own.
  if (!htmlFor) return <span className="writing-label" aria-hidden="true">{text}</span>
  return <label className="writing-label" htmlFor={htmlFor} aria-hidden="true">{text}</label>
}
