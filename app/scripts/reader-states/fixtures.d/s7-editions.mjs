/**
 * Fixture add-on for slice S7 (../fixtures.mjs, pageFixture): puts in `resolved` what slice S7's states need
 * from the repository (text, chapters, canned files). Only slice S7 edits this file.
 *
 * A reader's own book (`own:<name>`, STATE-PAGE.md § 4): its Tinct text, when the canned own file names a text set
 * (`"text": "own-symposium"`) or the fixture does (`state.text`), goes to `resolved.ownText` for harness.d/s7-editions.js,
 * which writes the book into Add a book's store as a converted PDF.
 *
 * @param {object} fixture the frame's fixture, as states.json has it
 * @param {object} resolved what the page gets as window.__tinctFixture.resolved; add to it
 * @param {object} helpers { chapterParagraphs, editionChapters, resolveChapter, cannedFile, loadStates }
 */
export function resolve(fixture, resolved, helpers) {
  const book = fixture && fixture.book
  if (typeof book !== 'string' || !book.startsWith('own:')) return
  const own = helpers.cannedFile(`own/${book.slice(4)}.json`)
  if (!own) return
  const state = fixture.state || {}
  const name = typeof state.text === 'string' ? state.text : typeof own.text === 'string' ? own.text : null
  if (!name) return
  const states = helpers.loadStates()
  const set = states && states.cannedText ? states.cannedText[name] : null
  if (set && Array.isArray(set.paragraphs)) resolved.ownText = { chapter: set.chapter || 1, title: set.title || '', paragraphs: set.paragraphs }
}
