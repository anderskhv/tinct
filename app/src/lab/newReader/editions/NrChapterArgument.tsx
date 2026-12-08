/**
 * A chapter whose name is a long argument (DESIGN-RULES.md 16.3; STATES.md F339, F340): in the head it stands in
 * small italic grey, centred, two lines and then "…"; a click shows it whole, a second click folds it again. The bar
 * and the running heads use the unit alone ("Book 17"; core/text.ts headerChapterLabel).
 */
import { useState } from 'react'
import { useReaderText } from '../../../i18n/useReaderCopy'
import { ARGUMENT_CHARS } from '../core/text'

/** A chapter name longer than this is an argument, not a title (the same threshold as the bar's, Q-S1-10). */
export function isArgument(name: string | null | undefined): boolean {
  return !!name && name.length > ARGUMENT_CHARS
}

export function NrChapterArgument({ text, measuring }: { text: string; measuring: boolean }) {
  const t = useReaderText()
  const [open, setOpen] = useState(false)
  // The argument ends without the head's full stop: it is a sentence of its own.
  const shown = text.replace(/\.$/, '')
  return <button type="button" className={`nr-chapter-argument${open ? ' is-open' : ''}`}
    data-testid={measuring ? undefined : 'nr-chapter-argument'}
    aria-expanded={open}
    aria-label={open ? t('nr.argument.less') : t('nr.argument.more')}
    tabIndex={measuring ? -1 : 0}
    onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()}
    onClick={event => { event.stopPropagation(); if (!measuring) setOpen(value => !value) }}>
    <span className="nr-chapter-argument-text">{shown}</span>
  </button>
}
