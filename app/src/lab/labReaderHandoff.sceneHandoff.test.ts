// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { NEW_READER_KEY } from './newReader/newReaderFlag'
import { consumeLabReaderHandoffForPage, releaseLabReaderHandoffForPage, sceneHandoffForPage } from './labReaderHandoff'

// A static scene page (/read/{bookId}/{scene}) hands over with a deep link and its action in the hash.
it('reads a scene page\'s action with its deep link, once, and takes both out of the address', () => {
  window.history.replaceState(null, '', '/reader?book=hamlet&chapter=8&edition=modern-en&paragraph=23&word=11&utm_source=google&gclid=abc#scene=explain&sel=23.11-23.22')
  const handoff = consumeLabReaderHandoffForPage()
  expect(handoff).toMatchObject({ bookId: 'hamlet', primaryEditionKey: 'modern-en', savedPlace: { chapterNumber: 8, paragraphIndex: 23, wordIndex: 11 } })
  expect(sceneHandoffForPage()).toEqual({ bookId: 'hamlet', chapterNumber: 8, editionKey: 'modern-en', action: 'explain', selection: { paragraphIndex: 23, wordIndex: 11, endParagraphIndex: 23, endWordIndex: 22 } })
  // Attribution stays; the link and the action leave, so a reload neither moves the place nor repeats the action.
  expect(window.location.pathname + window.location.search + window.location.hash).toBe('/reader?utm_source=google&gclid=abc')
  releaseLabReaderHandoffForPage(handoff)
  expect(consumeLabReaderHandoffForPage()).toBeNull()
  expect(sceneHandoffForPage()).toBeNull()
  releaseLabReaderHandoffForPage(null)
})

// A Danish page (/nudansk/{slug}/kapitel-{n}, seo/danishPages.ts) hands a selection over in modern Danish.
it('reads a Danish page\'s selection in modern Danish, the edition its words count in', () => {
  window.history.replaceState(null, '', '/reader?book=frankenstein&chapter=1&edition=modern-da&paragraph=2&word=3#scene=explain&sel=2.3-2.9')
  const handoff = consumeLabReaderHandoffForPage()
  expect(handoff).toMatchObject({ bookId: 'frankenstein', primaryEditionKey: 'modern-da', savedPlace: { chapterNumber: 1, paragraphIndex: 2, wordIndex: 3 } })
  expect(sceneHandoffForPage()).toEqual({ bookId: 'frankenstein', chapterNumber: 1, editionKey: 'modern-da', action: 'explain', selection: { paragraphIndex: 2, wordIndex: 3, endParagraphIndex: 2, endWordIndex: 9 } })
  expect(window.location.search + window.location.hash).toBe('')
  releaseLabReaderHandoffForPage(handoff)
})

// A link into the original (reader redesign F054: /reader?…&edition=original-en#scene=explain&sel=…) counts its words in
// the original, the edition the reader shows; every other edition is read as a scene page's.
it('reads a link\'s selection in the original when the link names the original, with the new reader on', () => {
  // The old reader, whatever the build's default (SWITCH-OVER-PLAN-2026-12-16.md § 3, R1).
  window.localStorage.setItem(NEW_READER_KEY, '0')
  window.history.replaceState(null, '', '/reader?book=moby-dick&chapter=4&edition=original-en#scene=explain&sel=0.30-0.33')
  const old = consumeLabReaderHandoffForPage()
  expect(sceneHandoffForPage()).toMatchObject({ editionKey: 'modern-en' })
  releaseLabReaderHandoffForPage(old)
  window.localStorage.setItem(NEW_READER_KEY, '1')
  window.history.replaceState(null, '', '/reader?book=moby-dick&chapter=4&edition=original-en#scene=explain&sel=0.30-0.33')
  const handoff = consumeLabReaderHandoffForPage()
  expect(sceneHandoffForPage()).toEqual({ bookId: 'moby-dick', chapterNumber: 4, editionKey: 'original-en', action: 'explain', selection: { paragraphIndex: 0, wordIndex: 30, endParagraphIndex: 0, endWordIndex: 33 } })
  releaseLabReaderHandoffForPage(handoff)
  window.history.replaceState(null, '', '/reader?book=moby-dick&chapter=4&edition=web-en#scene=explain&sel=0.30-0.33')
  const other = consumeLabReaderHandoffForPage()
  expect(sceneHandoffForPage()).toMatchObject({ editionKey: 'modern-en' })
  releaseLabReaderHandoffForPage(other)
  window.localStorage.removeItem(NEW_READER_KEY)
})

it('carries a typed question in the hash only', () => {
  window.history.replaceState(null, '', `/reader?book=hamlet&chapter=8&edition=modern-en#scene=ask&q=${encodeURIComponent('Is Hamlet mad, or pretending?')}`)
  const handoff = consumeLabReaderHandoffForPage()
  expect(sceneHandoffForPage()).toEqual({ bookId: 'hamlet', chapterNumber: 8, editionKey: 'modern-en', action: 'ask', question: 'Is Hamlet mad, or pretending?' })
  expect(window.location.search + window.location.hash).toBe('')
  releaseLabReaderHandoffForPage(handoff)
})

it('ignores a scene action without a deep link, and any other hash', () => {
  window.history.replaceState(null, '', '/reader#scene=primer')
  const none = consumeLabReaderHandoffForPage()
  expect(sceneHandoffForPage()).toBeNull()
  releaseLabReaderHandoffForPage(none)
  window.history.replaceState(null, '', '/reader?book=hamlet&chapter=8#top')
  const handoff = consumeLabReaderHandoffForPage()
  expect(sceneHandoffForPage()).toBeNull()
  expect(window.location.hash).toBe('#top')
  releaseLabReaderHandoffForPage(handoff)
})
