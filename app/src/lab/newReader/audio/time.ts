/**
 * The ribbon's chapter time and its speeds (docs/design/reader-redesign/build/DATA.md § 4; DESIGN-RULES.md 13.1, 13.2;
 * NEW-BEHAVIOUR.md N-41, N-42). Pure, so the unit tests read the same rules the ribbon draws.
 */
import { AUDIO_SPEED_MAX, AUDIO_SPEED_MIN, AUDIO_SPEED_STEP } from '../../LabAudioSpeedPopover'
import { NARRATION_CHARS_PER_SECOND, estimatedNarrationSeconds } from '../../narrationPace'

/** DATA.md § 4 rule 2: whole seconds, `m:ss` under an hour, `h:mm:ss` from an hour, no leading zero. */
export function formatChapterTime(seconds: number): string {
  const whole = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0))
  const hours = Math.floor(whole / 3600)
  const minutes = Math.floor((whole % 3600) / 60)
  const rest = whole % 60
  const ss = String(rest).padStart(2, '0')
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${ss}` : `${minutes}:${ss}`
}

/**
 * DATA.md § 4 rules 1, 6: "elapsed / total" from production's numbers, elapsed never above the total, and no text while
 * there is no total. No "~" (Anders, 16 Dec 2026: "if we think its inaccurate we should fix the inaccuracy, if we think
 * its fairly accurate we just cut the tilde"): totals are the manifest's real lengths, or for streamed narration the
 * chapter's own recorded pace (../../narrationPace.ts), so the mark is gone (ERRATA.md, DATA.md § 4 rule 4).
 */
export function chapterTimeText(chapterTime: number, chapterDuration: number): string | null {
  if (!(chapterDuration > 0)) return null
  return `${formatChapterTime(Math.min(chapterTime, chapterDuration))} / ${formatChapterTime(chapterDuration)}`
}

/**
 * The ribbon's clock while the narration's clips are not built yet, from the chapter's text and the place Play starts
 * from (read-through 2, bug E, 11 Dec 2026): after an edition change the voice's clips belong to the old edition and
 * are dropped until the next Play, and the ribbon lost its time and its bar. Production's own estimate (the voice's
 * measured pace, ../../narrationPace.ts, at least a second a paragraph); the first Play replaces it with the clips'
 * own numbers.
 */
export function estimatedChapterClock(paragraphs: readonly string[], place: { paragraphIndex: number; wordIndex: number } | null): { time: number; duration: number } {
  let time = 0
  let duration = 0
  paragraphs.forEach((text, index) => {
    const words = text.split(/\s+/).filter(Boolean)
    const seconds = estimatedNarrationSeconds(words.join(' ').length || text.length)
    duration += seconds
    if (!place || index > place.paragraphIndex) return
    if (index < place.paragraphIndex) { time += seconds; return }
    const before = words.slice(0, Math.max(0, Math.min(place.wordIndex, words.length))).join(' ').length
    time += Math.min(seconds, before / NARRATION_CHARS_PER_SECOND)
  })
  return { time, duration }
}

/** The share of the chapter heard, for the scrubber (0–1). */
export function chapterShare(chapterTime: number, chapterDuration: number): number {
  if (!(chapterDuration > 0)) return 0
  return Math.max(0, Math.min(1, chapterTime / chapterDuration))
}

/** Rule 13.2: production's eleven speeds, fastest first, generated from its own range so every stored speed has a row. */
export function speedSteps(): number[] {
  const steps: number[] = []
  for (let value = AUDIO_SPEED_MAX; value >= AUDIO_SPEED_MIN - 1e-9; value -= AUDIO_SPEED_STEP) steps.push(Math.round(value * 100) / 100)
  return steps
}

/** "1.25×": the figure as production writes it (`{speed}×`). */
export function speedLabel(speed: number): string {
  return `${Math.round(speed * 100) / 100}×`
}
