/**
 * The key hint on entering full screen (NEW-BEHAVIOUR.md N-12, designer default; MOTION.md § 10; F036): one small dark
 * pill under the book, "j · k turn the page · f leaves full screen · ? all keys", for 4 s, once per page session.
 */
import { useEffect, useState } from 'react'
import { useReaderText } from '../../../i18n/useReaderCopy'

const SHOWN_MS = 4000
/** Once per session: this page load. Nothing is stored. */
let shownThisSession = false

/**
 * `ready`: the reader's pages are set (its data-reader-ready). Full screen makes the spread a new size, and the text is
 * hidden while the pages are set again: the 4 s run from when the page stands, not from the key. They ran from the
 * key, and on a slow machine the hint was gone before, or as, the page it explains came back (CI, 17 Dec 2026: frame
 * F036 read with the text still hidden two frames after the key; once it waited for the page, with the hint gone).
 */
export function NrFullScreenHint({ fullscreen, ready = true }: { fullscreen: boolean; ready?: boolean }) {
  const t = useReaderText()
  const [showing, setShowing] = useState(false)
  useEffect(() => {
    if (!fullscreen || shownThisSession) return
    shownThisSession = true
    setShowing(true)
  }, [fullscreen])
  useEffect(() => {
    if (!fullscreen || !showing || !ready) return
    const timer = window.setTimeout(() => setShowing(false), SHOWN_MS)
    return () => window.clearTimeout(timer)
  }, [fullscreen, showing, ready])
  if (!fullscreen || !showing) return null
  return <div className="nr-key-hint" data-testid="nr-hint" data-notice="full-screen-keys" role="status">{t('nr.fullScreenKeys')}</div>
}
