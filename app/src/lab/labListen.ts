import { resolveAudioUrl } from '../utils/audioUrl'
import { hasRecordedAudio } from '../data/audioAvailability'
import {
  followFromPlayback,
  followParagraphFromManifest,
  followTimeFromAudio,
  mergeSidecarWords,
  wordIndexAtTime,
  type FollowParagraph,
  type FollowTarget,
  type ManifestParagraph,
  type WordSidecar,
} from './labFollow'

export const LAB_AUDIO = {
  bookId: 'bible',
  editionKey: 'kjv-en',
  chapterNumber: 1,
} as const

// Word timing files are generated independently from their MP3s and may be
// repaired in place. Keep a version in the request URL so a device cannot be
// pinned forever to an older service-worker/browser cache entry.
export const LAB_WORD_SIDECAR_VERSION = '2'

export interface LabAudioTitleClip {
  kind: 'title'
  file: string
  duration?: number
  /**
   * The spoken chapter announcement ("Chapter 1. Loomings.", chapterAnnouncement.ts), recorded on request: its
   * absolute URL. Never a source word, a highlight, a reading place, or part of the chapter's progress or length.
   */
  url?: string
  announcement?: boolean
}

export interface LabAudioParagraphClip {
  kind: 'paragraph'
  /** Audio-only navigation cue: never a source word or persisted reading place. */
  announcement?: boolean
  index: number
  file: string
  duration?: number
  words?: FollowParagraph['words']
  /**
   * On-demand narration (Fish pilot): the clip's absolute audio URL once the
   * recording is ready, else undefined while `narration` marks it pending.
   * Kokoro clips never set either; their URL derives from `file`.
   */
  url?: string
  narration?: { textHash: string; ready: boolean }
  /**
   * Narration pilot: this clip is one sentence group of paragraph `index`,
   * covering tokens `[wordFrom, wordTo)`; `words` are then chunk-local.
   */
  chunk?: { index: number; count: number; wordFrom: number; wordTo: number }
}

export type LabAudioClip = LabAudioTitleClip | LabAudioParagraphClip

export function labAudioChapterBase(
  chapterNumber = LAB_AUDIO.chapterNumber,
  editionKey = LAB_AUDIO.editionKey,
  bookId = LAB_AUDIO.bookId,
): string {
  return `${bookId}/${editionKey}/ch${chapterNumber}`
}

export function labAudioManifestUrl(
  chapterNumber = LAB_AUDIO.chapterNumber,
  editionKey = LAB_AUDIO.editionKey,
  bookId = LAB_AUDIO.bookId,
): string {
  return resolveAudioUrl(`${labAudioChapterBase(chapterNumber, editionKey, bookId)}/manifest.json`, 'manifest')
}

export function labAudioSidecarUrl(
  chapterNumber = LAB_AUDIO.chapterNumber,
  editionKey = LAB_AUDIO.editionKey,
  bookId = LAB_AUDIO.bookId,
): string {
  const url = resolveAudioUrl(`${labAudioChapterBase(chapterNumber, editionKey, bookId)}/words.json`, 'file')
  return `${url}&timing=${LAB_WORD_SIDECAR_VERSION}`
}

/** Bible has chapter audio on R2; word sidecars are optional. */
export const LAB_STATIC_WORD_SIDECAR_URL = null

export async function readLabWordSidecar(
  r2Res: Response | null | undefined,
): Promise<WordSidecar | null> {
  if (r2Res && 'ok' in r2Res && r2Res.ok) {
    return await r2Res.json() as WordSidecar
  }
  return null
}

export function labAudioFileUrl(
  file: string,
  chapterNumber = LAB_AUDIO.chapterNumber,
  editionKey = LAB_AUDIO.editionKey,
  bookId = LAB_AUDIO.bookId,
): string {
  return resolveAudioUrl(`${labAudioChapterBase(chapterNumber, editionKey, bookId)}/${file}`, 'file')
}

/** Granularity of the playback clock the reader re-renders on (seconds). */
export const LAB_PLAYBACK_CLOCK_STEP_SECONDS = 0.25

/**
 * The follow paint moves per word, but the React clock behind the progress
 * bar and the first-15-seconds checks must not tick at 60 Hz: each tick is
 * a full reader render. Hold `previous` until `next` is a step ahead; any
 * move backwards (a seek, a new clip) is taken exactly.
 */
export function steppedPlaybackTime(
  previous: number,
  next: number,
  step = LAB_PLAYBACK_CLOCK_STEP_SECONDS,
): number {
  if (!Number.isFinite(next)) return previous
  if (next < previous) return next
  return next - previous >= step ? next : previous
}

export function clipsFromFollowParagraphs(paragraphs: FollowParagraph[]): LabAudioClip[] {
  return paragraphs.flatMap((paragraph) => {
    if (!paragraph.file || paragraph.index < 0) return []
    return [{
      kind: 'paragraph' as const,
      index: paragraph.index,
      file: paragraph.file,
      duration: paragraph.duration,
      words: paragraph.words,
    }]
  })
}

export function clipsFromManifest(
  paragraphs: string[],
  manifestParagraphs: ManifestParagraph[],
): LabAudioClip[] {
  const byIndex = new Map<number, ManifestParagraph>()
  let title: LabAudioTitleClip | null = null
  for (const entry of manifestParagraphs) {
    if (typeof entry.paragraph === 'number') {
      if (entry.paragraph < 0) {
        if (entry.file) title = { kind: 'title', file: entry.file, duration: entry.duration }
        continue
      }
      byIndex.set(entry.paragraph, entry)
    }
  }
  const body = paragraphs.map((text, index): LabAudioParagraphClip | null => {
    const entry = byIndex.get(index) || byIndex.get(index + 1)
    const followed = followParagraphFromManifest(index, text, entry)
    if (!followed.file) return null
    return {
      kind: 'paragraph' as const,
      index,
      file: followed.file,
      duration: followed.duration,
      words: followed.words,
    }
  }).filter((clip): clip is LabAudioParagraphClip => clip != null)
  return title ? [title, ...body] : body
}

export async function loadLabAudioChapter(
  paragraphs: string[],
  chapterNumber = LAB_AUDIO.chapterNumber,
  editionKey = LAB_AUDIO.editionKey,
  bookId = LAB_AUDIO.bookId,
): Promise<FollowParagraph[]> {
  if (!hasRecordedAudio(bookId, editionKey)) return paragraphs.map((text, index) => ({ index, text }))
  const [manifestRes, sidecarRes] = await Promise.all([
    fetch(labAudioManifestUrl(chapterNumber, editionKey, bookId)),
    fetch(labAudioSidecarUrl(chapterNumber, editionKey, bookId)).catch(() => null),
  ])
  if (!manifestRes.ok) {
    return paragraphs.map((text, index) => ({ index, text }))
  }
  const manifest = await manifestRes.json() as { paragraphs?: ManifestParagraph[] }
  const byIndex = new Map<number, ManifestParagraph>()
  for (const entry of manifest.paragraphs || []) {
    if (typeof entry.paragraph === 'number') byIndex.set(entry.paragraph, entry)
  }
  const followed = paragraphs.map((text, index) => (
    followParagraphFromManifest(index, text, byIndex.get(index) || byIndex.get(index + 1))
  ))

  return mergeSidecarWords(followed, await readLabWordSidecar(sidecarRes), chapterNumber)
}

export function followPlayingClip(
  paragraphs: FollowParagraph[],
  clip: LabAudioClip | undefined,
  currentTime: number,
): FollowTarget {
  if (!clip || clip.kind === 'title' || clip.announcement) return { kind: 'none' }
  if (clip.chunk) {
    // A sentence-group clip paints from its own timings; the word index is
    // offset into the paragraph. Without usable timings the paragraph is the
    // honest unit.
    if (clip.words && clip.words.length > 0) {
      const local = wordIndexAtTime(clip.words, followTimeFromAudio(currentTime))
      return { kind: 'word', paragraphIndex: clip.index, wordIndex: clip.chunk.wordFrom + Math.max(0, local) }
    }
    return { kind: 'paragraph', paragraphIndex: clip.index }
  }
  return followFromPlayback({
    paragraphs,
    paragraphIndex: clip.index,
    currentTime: followTimeFromAudio(currentTime),
  })
}
