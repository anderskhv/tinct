/**
 * The foot line (DESIGN-RULES.md 5.8, 7.3; INTERACTION.md R-028): under the book "14% of chapter", on the phone
 * "page 3 of 20 · 11% of chapter". A click switches between chapter and book (production's toggle, kept per book).
 * The numbers are production's; on the state page the display pin holds them (STATE-PAGE.md § 2).
 */
import type { ReactNode } from 'react'
import { useReaderLanguage, useReaderText } from '../../../i18n/useReaderCopy'
import { readerNumber } from '../../../i18n/readerCopy'
import { nrDisplayPin } from '../nrDisplayPin'
import { desktopFootText, phoneFootText, pinnedFoot, type NrFootNumbers } from './text'

export function NrFoot({ phone, numbers, onToggle, hidden = false, extra }: {
  phone: boolean
  numbers: NrFootNumbers | null
  onToggle: () => void
  /** Nothing to show yet (the place still resolving). */
  hidden?: boolean
  /** A quiet line that takes the foot's place (S6, R-154), or the audio ribbon's room (S5). */
  extra?: ReactNode
}) {
  const t = useReaderText()
  const lang = useReaderLanguage()
  const shown = numbers && !hidden ? pinnedFoot(numbers, nrDisplayPin()) : null
  const text = shown ? (phone ? phoneFootText(shown, t, value => readerNumber(lang, value)) : desktopFootText(shown, t)) : ''
  const other = numbers?.mode === 'book' ? 'chapter' : 'book'
  // The line is `nr-progress` (STATE-PAGE.md § 6): what stands in the place of the progress text stands inside it.
  return <div className={`nr-foot is-${phone ? 'phone' : 'desktop'}`} data-testid="nr-progress">
    {extra ?? <button type="button" className="nr-progress"
      aria-label={text ? `${text}. Show ${other} progress` : undefined}
      onClick={onToggle}>{text}</button>}
  </div>
}
