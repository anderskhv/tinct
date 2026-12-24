/**
 * How long a narrated passage lasts before its recording exists (F2, Anders 16 Dec 2026: "if we think it's inaccurate
 * we should fix the inaccuracy, if we think it's fairly accurate we just cut the tilde").
 *
 * Recorded editions carry each paragraph's real length in the audio manifest, so their totals are exact. Streamed
 * narration (Grok) is recorded a sentence group at a time, so a chapter's total is only known once every group exists.
 * Until then the groups not yet recorded are timed from the chapter's own recorded groups (their characters per second),
 * and before any exist from the voice's measured pace.
 *
 * NARRATION_CHARS_PER_SECOND: measured on production's cached Grok recordings on 16 Dec 2026 (mode "cache", nothing
 * generated): Frankenstein original ch 1 15.9 (Helios) and 16.7 (Ara), Frankenstein modern ch 2 16.0, Pride and
 * Prejudice modern ch 1 16.5, over 1,000+ seconds. The old figure, 14, made every estimated chapter about 14% too long.
 */
export const NARRATION_CHARS_PER_SECOND = 16

/** Recorded seconds the chapter needs before its own pace replaces the voice's measured one. */
const CALIBRATION_MIN_SECONDS = 20

/** The characters a narrated span is timed by: its tokens joined by single spaces. */
export function narratedChars(text: string, wordFrom = 0, wordTo?: number): number {
  const tokens = text.split(/\s+/).filter(Boolean)
  const to = wordTo != null && wordTo > wordFrom ? wordTo : tokens.length
  return tokens.slice(wordFrom, to).join(' ').length || text.length
}

/** Characters a second, from what is recorded already ({chars, seconds} per recorded span); the measured pace until enough is in. */
export function calibratedCharsPerSecond(samples: Iterable<{ chars: number; seconds: number }>): number {
  let chars = 0
  let seconds = 0
  for (const sample of samples) {
    if (!(sample.seconds > 0) || !(sample.chars > 0)) continue
    chars += sample.chars
    seconds += sample.seconds
  }
  if (seconds < CALIBRATION_MIN_SECONDS) return NARRATION_CHARS_PER_SECOND
  // Bounded: a run of one-word groups or a long pause must not swing the whole chapter.
  return Math.max(10, Math.min(24, chars / seconds))
}

/** The seconds of a span not recorded yet: at least a second, as before. */
export function estimatedNarrationSeconds(chars: number, charsPerSecond = NARRATION_CHARS_PER_SECOND): number {
  return Math.max(1, chars / charsPerSecond)
}
