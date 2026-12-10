/**
 * Free mode's switch (DESIGN-RULES.md 16.2a, 7.11; NEW-BEHAVIOUR.md N-66; F327–F329): "original · modern · both" at the
 * right of the desktop bar before the t, in place of ▶ and Aa; "original · modern" at the phone's foot, beside the page
 * line. Spaced small caps, the one on screen underlined in teal. "Both" is Compare (desktop only).
 *
 * Production's switch (freeMode/LabFreeMode.tsx LabFreeModeEditions) decides which views exist and what a choice does
 * (LabApp `chooseFreeModeView`); this is its face in the new reader. Words: production's `edition.*` rows.
 */
import { useReaderText } from '../../../../i18n/useReaderCopy'

type FreeView = 'original-en' | 'modern-en' | 'modern-da' | 'both'

function option(view: FreeView): 'original' | 'modern' | 'both' {
  return view === 'original-en' ? 'original' : view === 'both' ? 'both' : 'modern'
}

export function NrFreeSwitch({ editions, current, both, phone = false, onChoose }: {
  editions: ReadonlyArray<{ key: string }>
  /** The edition on screen, or 'both' in the desktop's Compare view. */
  current: string
  /** Both is offered (the desktop, with the two editions side by side available). */
  both: boolean
  phone?: boolean
  onChoose: (view: FreeView) => void
}) {
  const t = useReaderText()
  const keys = new Set(editions.map(edition => edition.key))
  const modern: FreeView = keys.has('modern-da') ? 'modern-da' : 'modern-en'
  if (!keys.has('original-en') || !keys.has(modern)) return null
  const views: FreeView[] = ['original-en', modern, ...(both && !phone ? ['both' as const] : [])]
  const label = (view: FreeView) => view === 'modern-da' ? 'Nudansk' : t(view === 'original-en' ? 'edition.original' : view === 'both' ? 'edition.both' : 'edition.modern')
  return <span className={`nr-free-switch is-${phone ? 'phone' : 'desktop'}`} role="group" aria-label={t('top.edition')} data-testid="nr-free-switch">
    {views.map((view, index) => <span key={view} className="nr-free-item">
      {index > 0 && <span className="nr-free-sep" aria-hidden="true">·</span>}
      <button type="button" className={`nr-free-option${current === view ? ' is-on' : ''}`} data-testid="nr-free-option"
        data-option={option(view)} aria-pressed={current === view}
        onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()}
        onClick={event => { event.stopPropagation(); if (current !== view) onChoose(view) }}>{label(view)}</button>
    </span>)}
  </span>
}
