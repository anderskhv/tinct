/**
 * The t's name and key (DESIGN-RULES.md 17.2; INTERACTION.md R-174; STATES.md F304): "Tinct menu: chat, talk,
 * settings · t" under the t, when the t has keyboard focus, and after 600 ms of the pointer resting on it (designer
 * default). It goes on blur, on the pointer leaving, on a press and when the t menu opens.
 *
 * It listens on the document for the bar's t (`nr-header-t`), so the bar itself (core/NrHeader) is not changed. The
 * name is the t's own accessible name, `nr.menuName`; the key is the glyph on the button.
 */
import { useEffect, useState } from 'react'
import { useReaderText } from '../../../../i18n/useReaderCopy'

const HOVER_MS = 600
const T_SELECTOR = '[data-testid="nr-header-t"]'

export function NrTooltip() {
  const t = useReaderText()
  const [shown, setShown] = useState(false)
  useEffect(() => {
    let timer = 0
    const onT = (target: EventTarget | null) => target instanceof Element && !!target.closest(T_SELECTOR)
    const open = (button: Element | null) => !!button && button.getAttribute('aria-expanded') === 'true'
    const focusIn = (event: FocusEvent) => {
      if (!onT(event.target)) return
      const button = (event.target as Element).closest(T_SELECTOR)
      setShown(!!button?.matches(':focus-visible') && !open(button))
    }
    const focusOut = (event: FocusEvent) => { if (onT(event.target)) setShown(false) }
    const over = (event: PointerEvent) => {
      if (event.pointerType === 'touch' || !onT(event.target)) return
      window.clearTimeout(timer)
      const button = (event.target as Element).closest(T_SELECTOR)
      timer = window.setTimeout(() => { if (!open(button)) setShown(true) }, HOVER_MS)
    }
    const out = (event: PointerEvent) => {
      if (!onT(event.target)) return
      window.clearTimeout(timer)
      const focused = document.activeElement?.closest?.(T_SELECTOR)
      if (!focused?.matches(':focus-visible')) setShown(false)
    }
    const press = (event: Event) => { if (onT(event.target)) { window.clearTimeout(timer); setShown(false) } }
    document.addEventListener('focusin', focusIn)
    document.addEventListener('focusout', focusOut)
    document.addEventListener('pointerover', over)
    document.addEventListener('pointerout', out)
    document.addEventListener('pointerdown', press, true)
    document.addEventListener('keydown', press, true)
    // Focus that came before this listener (a reader who tabbed while the reader was loading).
    const active = document.activeElement
    if (active?.closest?.(T_SELECTOR) && active.matches(':focus-visible')) setShown(true)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('focusin', focusIn)
      document.removeEventListener('focusout', focusOut)
      document.removeEventListener('pointerover', over)
      document.removeEventListener('pointerout', out)
      document.removeEventListener('pointerdown', press, true)
      document.removeEventListener('keydown', press, true)
    }
  }, [])
  if (!shown) return null
  return <div className="nr-tooltip is-t" role="tooltip" data-testid="nr-tooltip">{`${t('nr.menuName')} · t`}</div>
}
