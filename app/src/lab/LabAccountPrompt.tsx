import { useEffect, useLayoutEffect, useRef } from 'react'
import { LAB_COPY } from './labCopy'
import { labSignInHref, type LabAccountAction } from './labAccountPrompt'
import { rememberSignInBook } from './signInEntry'

interface LabAccountSheetProps {
  open: boolean
  /** Which AI action was held back; kept on the sheet for tests and analytics, not shown. */
  action: LabAccountAction | 'keep'
  /** Where sign-in should return to (the reader's current URL). */
  returnTo: string
  onClose: () => void
  desktop?: boolean
  /** The book being read: the sign-in sheet names it ("Pick up {book} at this page"). */
  bookTitle?: string | null
}

/**
 * The account sheet shown on an anonymous reader's eleventh AI action. The
 * held-back turn is never sent; closing the sheet returns to reading. Same
 * overlay pattern as the reader sheets (bottom sheet on phones, popover on
 * desktop), one title, one sentence, a cream pill and a text link.
 */
export function LabAccountSheet({ open, action, returnTo, onClose, desktop = false, bookTitle = null }: LabAccountSheetProps) {
  const dialog = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const sheet = dialog.current
    const reader = sheet?.closest<HTMLElement>('.lab[data-new-reader="1"]')
    if (!open || !sheet || !reader) return
    // The audio panel unmounts as the prompt opens. Without a focus target, Tab reaches the book behind it.
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const controls = Array.from(sheet.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]'))
    const first = controls[0]
    const contain = (event: FocusEvent) => {
      if (!sheet.contains(event.target as Node)) first.focus({ preventScroll: true })
    }
    const cycle = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return
      event.preventDefault()
      const index = controls.indexOf(document.activeElement as HTMLElement)
      const next = index < 0 ? (event.shiftKey ? controls.length - 1 : 0)
        : (index + (event.shiftKey ? -1 : 1) + controls.length) % controls.length
      controls[next].focus()
    }
    first.focus({ preventScroll: true })
    document.addEventListener('focusin', contain)
    document.addEventListener('keydown', cycle, true)
    return () => {
      document.removeEventListener('focusin', contain)
      document.removeEventListener('keydown', cycle, true)
      const target = opener?.isConnected && reader.contains(opener) && !sheet.contains(opener)
        ? opener : reader.querySelector<HTMLElement>('[data-testid="nr-header-t"]')
      target?.focus({ preventScroll: true })
    }
  }, [open])
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, open])
  if (!open) return null
  // The sign-in sheet says why it opened (signInEntry.ts): Keep listening for audio, Keep your place for the rest.
  const entry = action === 'audio' ? 'listen' : 'save_place'
  const remember = () => rememberSignInBook(bookTitle)
  return (
    <div
      className={`lab-account-overlay${desktop ? ' is-desktop-popover' : ''}`}
      data-testid="lab-account-sheet"
      data-action={action}
      onClick={onClose}
    >
      <section
        ref={dialog}
        className="lab-account-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="lab-account-title"
        onClick={event => event.stopPropagation()}
      >
        <span className="lab-account-grabber" aria-hidden="true" />
        <button
          type="button"
          className="lab-account-close"
          onClick={onClose}
          aria-label={LAB_COPY.accountDismiss}
          data-testid="lab-account-dismiss"
        >
          ×
        </button>
        <h2 className="lab-account-title" id="lab-account-title">{action === 'audio' ? LAB_COPY.accountTitleAudio : action === 'voice' ? LAB_COPY.accountTitleTalk : action === 'keep' ? LAB_COPY.accountTitleKeep : LAB_COPY.accountTitle}</h2>
        <p className="lab-account-body">{action === 'audio' ? LAB_COPY.accountBodyAudio : action === 'keep' ? LAB_COPY.accountBodyKeep : LAB_COPY.accountBody}</p>
        <a className="lab-account-primary" href={labSignInHref('create', returnTo, entry)} onClick={remember} data-testid="lab-account-create">
          {LAB_COPY.accountCreate}
        </a>
        <button type="button" className="lab-account-secondary" data-testid="lab-account-keep-reading" onClick={onClose}>{LAB_COPY.accountKeepReading}</button>
        <a className="lab-account-secondary" href={labSignInHref('signin', returnTo, entry)} onClick={remember} data-testid="lab-account-sign-in">
          {LAB_COPY.accountSignIn}
        </a>
      </section>
    </div>
  )
}
