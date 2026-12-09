/**
 * Fixture add-on for slice S6 (../fixtures.mjs, pageFixture): puts in `resolved` what slice S6's states need
 * from the repository (text, chapters, canned files). Only slice S6 edits this file.
 *
 * @param {object} fixture the frame's fixture, as states.json has it
 * @param {object} resolved what the page gets as window.__tinctFixture.resolved; add to it
 * @param {object} helpers { chapterParagraphs, editionChapters, resolveChapter, cannedFile, loadStates }
 */
export function resolve(fixture, resolved, helpers) {
  const share = fixture.state && fixture.state.link && fixture.state.link.share
  if (share && Number.isInteger(share.from) && Number.isInteger(share.to) && typeof fixture.book === 'string' && !fixture.book.startsWith('own:')) {
    // A shared passage (F098, F101). The fixture names it by character offsets in the paragraph; production's share
    // record (/api/share/<id>, LabApp.tsx:2857) names it by word indices, the end exclusive
    // (app/src/services/characters/characterCards.ts wordSelectionOffsets). Count the words here, from the same text.
    const edition = resolved.edition || fixture.edition || 'original-en'
    const chapter = resolved.chapter || fixture.chapter || 1
    const paragraphs = helpers.chapterParagraphs(fixture.book, edition, chapter) || []
    const raw = paragraphs[share.paragraph]
    const text = String(typeof raw === 'string' ? raw : raw && raw.text || '').replace(/\n/g, ' ').replace(/ {2,}/g, ' ')
    const words = Array.from(text.matchAll(/\S+/g))
    const fromWord = words.findIndex(word => word.index + word[0].length > share.from)
    const toWord = words.filter(word => word.index < share.to).length
    if (fromWord >= 0 && toWord > fromWord) resolved.shareWords = { fromWord, toWord }
  }
}
