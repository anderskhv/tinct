/**
 * The key hint on entering full screen (NEW-BEHAVIOUR.md N-12, designer default; MOTION.md § 10; F036): one small dark
 * pill under the book, "j · k turn the page · f leaves full screen · ? all keys", for 4 s, once per page session.
 */
import { useEffect, useState } from 'react'
import { useReaderText } from '../../../i18n/useReaderCopy'

const SHOWN_MS = 4000
/** Once per session: this page load. Nothing is stored. */
let shownThisSession = false

export function NrFullScreenHint({ fullscreen }: { fullscreen: boolean }) {
  const t = useReaderText()
  const [showing, setShowing] = useState(false)
  useEffect(() => {
    if (!fullscreen || shownThisSession) return
    shownThisSession = true
    setShowing(true)
    const timer = window.setTimeout(() => setShowing(false), SHOWN_MS)
    return () => window.clearTimeout(timer)
  }, [fullscreen])
  if (!fullscreen || !showing) return null
  return <div className="nr-key-hint" data-testid="nr-notice" data-notice="full-screen-keys" role="status">{t('nr.fullScreenKeys')}</div>
}
