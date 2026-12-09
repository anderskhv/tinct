/**
 * Fixture add-on for slice S5 (../fixtures.mjs, pageFixture): puts in `resolved` what slice S5's states need
 * from the repository (text, chapters, canned files). Only slice S5 edits this file.
 *
 * The chapter's spoken title (owner, 9 Dec 2026: "yes chapters should be read aloud"; NEW-BEHAVIOUR.md N-45): the words
 * the Worker derives for the audio chapter (src/narration/chapterTitle.ts, compiled here with esbuild, the same code),
 * split as the reader splits them, in `resolved.audioWords.spokenTitle`. harness.d/s5-audio.js answers the title cue
 * with them and puts them first on the chapter's clock when the voice starts at the chapter's first word.
 *
 * @param {object} fixture the frame's fixture, as states.json has it
 * @param {object} resolved what the page gets as window.__tinctFixture.resolved; add to it
 * @param {object} helpers { chapterParagraphs, editionChapters, resolveChapter, cannedFile, loadStates }
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
let titles = null
try {
  const { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: "export { editionChapterTitleCue } from './src/narration/chapterTitle.ts'\nexport { narrationTokens } from './src/narration/narrationCore.ts'\n",
      resolveDir: APP, loader: 'ts',
    },
    bundle: true, platform: 'neutral', format: 'esm', write: false, logLevel: 'silent',
    define: { 'import.meta.env': '{}' }, loader: { '.json': 'json' },
  })
  titles = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`)
} catch { titles = null }

export function resolve(fixture, resolved, helpers) {
  const words = resolved.audioWords
  if (!titles || !words || typeof fixture.book !== 'string' || fixture.book.startsWith('own:')) return
  const edition = fixture.edition || 'original-en'
  const spoken = titles.editionChapterTitleCue(fixture.book, helpers.editionChapters(fixture.book, edition), words.chapter, edition.endsWith('-da') ? 'da' : 'en')
  words.spokenTitle = spoken ? titles.narrationTokens(spoken) : []
}
