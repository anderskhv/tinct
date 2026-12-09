/**
 * The ribbon's chapter time and its speeds (docs/design/reader-redesign/build/DATA.md § 4; DESIGN-RULES.md 13.1, 13.2;
 * NEW-BEHAVIOUR.md N-41, N-42). Pure, so the unit tests read the same rules the ribbon draws.
 */
import { AUDIO_SPEED_MAX, AUDIO_SPEED_MIN, AUDIO_SPEED_STEP } from '../../LabAudioSpeedPopover'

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
 * DATA.md § 4 rules 1, 4, 6: "elapsed / total" from production's numbers, "~" before an estimated total, elapsed never
 * above the total, and no text while there is no total.
 */
export function chapterTimeText(chapterTime: number, chapterDuration: number, estimated: boolean): string | null {
  if (!(chapterDuration > 0)) return null
  return `${formatChapterTime(Math.min(chapterTime, chapterDuration))} / ${estimated ? '~' : ''}${formatChapterTime(chapterDuration)}`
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
