import { OFFERED_DANISH_EDITIONS, editionHold, isBookTemporarilyHeld, isEditionLanguageOffered } from './editionAvailability'
import manifest from './audioAvailability.json'
/** Reversible discovery policy. Never use this to reject saved text locations. */
const held = new Set(manifest.held_editions.map(edition => edition.key))
const heldChapters = new Map(manifest.held_chapters.map(entry => [entry.key, new Set(entry.chapters)]))
const heldBooks = new Set(manifest.held_books)
export const isAudioHeld = (bookId: string, editionKey: string, chapter?: number): boolean => {
  const key = `${bookId}/${editionKey}`
  return held.has(key) || (chapter !== undefined && Boolean(heldChapters.get(key)?.has(chapter)))
}
export const isBookDiscoverable = (bookId: string): boolean => !isBookTemporarilyHeld(bookId) && (bookId === 'faust-part-1' || !heldBooks.has(bookId))
/**
 * Books held from browsing that a typed search still finds (Anders,
 * 2026-10-08: War and Peace). Search only: shelves, the empty search list,
 * links, the librarian and emails keep the hold.
 */
export const SEARCH_ONLY_BOOKS: ReadonlySet<string> = new Set(['war-and-peace'])
export const isBookSearchable = (bookId: string): boolean => isBookDiscoverable(bookId) || (!isBookTemporarilyHeld(bookId) && SEARCH_ONLY_BOOKS.has(bookId))
/**
 * Text discovery. Recording holds (the 2026-09-10 structural audio audit) keep
 * old recordings from playing; they no longer hide the text, which narration
 * now streams from (approved default editions, 2026-09-25). Danish stays out
 * of discovery under the English-first language scope, except the editions on
 * the explicit OFFERED_DANISH_EDITIONS allowlist (editionAvailability.ts).
 */
export const isEditionDiscoverable = (bookId: string, edition: { key: string; language: string }): boolean => isEditionLanguageOffered(bookId, edition) && !editionHold(bookId, edition.key)
/**
 * Editions published after the recorded (Kokoro/Bella) audio was made: they
 * are narrated by streaming only and have no chapter manifest, word sidecar
 * or MP3 on R2. Asking for one is a guaranteed 404 in the console, so the
 * reader never does. A test keeps this in step with the 2026-09-11 audio
 * census, the last inventory of recorded audio.
 */
export const STREAMED_ONLY_AUDIO_EDITIONS: ReadonlySet<string> = new Set([
  'alice-in-wonderland/modern-en',
  'alice-in-wonderland/original-en',
  'arabian-nights/modern-en',
  'arabian-nights/original-en',
  'bible/bsb-en',
  'bible/webc-en',
  'dead-souls/modern-en',
  'dead-souls/original-en',
  'grimms-fairy-tales/modern-en',
  'grimms-fairy-tales/original-en',
  'master-and-margarita/modern-en',
  'middlemarch/modern-en',
  'pinocchio/modern-en',
  'middlemarch/original-en',
  'sense-and-sensibility/modern-en',
  'sense-and-sensibility/original-en',
  'to-the-lighthouse/modern-en',
  'to-the-lighthouse/original-en',
  'wuthering-heights/modern-en',
  'wuthering-heights/original-en',
])
/**
 * The offered Danish editions (OFFERED_DANISH_EDITIONS) are narrated by
 * streaming only, in Danish (Grok, `language: 'da'`; Anders, 2026-11-06,
 * after a sample). Until then they were text-only by design (DECISIONS
 * 2026-10-10, 2026-10-19). Nothing was ever recorded for them: no chapter
 * manifest, word sidecar or MP3 on R2, so the reader never asks for one.
 * Their registry `hasAudio` stays false: it names a recorded audio edition
 * to select, and narration is decided by `narrationLanguage` (narrationCore).
 */
export const STREAMED_ONLY_DANISH_EDITIONS: ReadonlySet<string> = OFFERED_DANISH_EDITIONS
/**
 * Editions whose whole text was replaced after their recordings were made:
 * the recordings on R2 speak the old text, keyed by paragraph index, so the
 * reader must never ask for them (their timings and clips belong to other
 * words). Narration streams from the new text. Gilgamesh moved to
 * R. Campbell Thompson's 1928 translation on 2026-11-18.
 */
export const REPLACED_TEXT_RECORDINGS: ReadonlySet<string> = new Set([
  'gilgamesh/original-en',
  'gilgamesh/modern-en',
])
/** Whether an edition has recorded chapter audio (manifest, sidecar, MP3s) to ask for. */
export const hasRecordedAudio = (bookId: string, editionKey: string): boolean => !STREAMED_ONLY_AUDIO_EDITIONS.has(`${bookId}/${editionKey}`) && !STREAMED_ONLY_DANISH_EDITIONS.has(`${bookId}/${editionKey}`) && !REPLACED_TEXT_RECORDINGS.has(`${bookId}/${editionKey}`)
