import { useLayoutEffect, type RefObject } from 'react'

/** Phone sheets cover the book. Start on the sheet itself to avoid raising a software keyboard. */
export function useSheetFocus(ref: RefObject<HTMLElement | null>, active: boolean) {
  useLayoutEffect(() => {
    const sheet = ref.current
    if (!active || !sheet) return
    const opener = document.activeElement
    sheet.tabIndex = -1
    if (!sheet.contains(opener)) sheet.focus({ preventScroll: true })
    const contain = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || event.defaultPrevented || document.querySelector('[data-testid="nr-panel"]')) return
      const controls = [...sheet.querySelectorAll<HTMLElement>('button,a[href],input,textarea,select,[tabindex],[contenteditable="true"]')]
        .filter(el => el.tabIndex >= 0 && !el.matches(':disabled') && !el.closest('[inert]') && el.getClientRects().length)
      const first = controls[0], last = controls.at(-1)
      const current = document.activeElement
      if (current === sheet || !sheet.contains(current) || current === (event.shiftKey ? first : last)) {
        event.preventDefault()
        ;((event.shiftKey ? last : first) ?? sheet).focus()
      }
    }
    document.addEventListener('keydown', contain)
    return () => {
      document.removeEventListener('keydown', contain)
      if (opener instanceof HTMLElement && opener.isConnected && sheet.contains(document.activeElement)) opener.focus({ preventScroll: true })
    }
  }, [ref, active])
}
