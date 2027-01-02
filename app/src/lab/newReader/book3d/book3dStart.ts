/**
 * Fetches the 3D book (attach.ts) beside the reader itself, so that it is the first book you see; attach.ts stands it once
 * the reader has settled. Until then the flat book is kept unseen under the table's own colour (core/styles.css). A window
 * laid out as a phone waits until its layout says otherwise. It is an extra: where it cannot be fetched the flat book is
 * there, and the page is not loaded again for it.
 *
 * A machine that does not draw it well never gets here (main.tsx, book3dDrawsWell.ts). Before any of the book itself is fetched,
 * unless it was asked for in the address (`?book3d=1`), the remote off switch is asked (book3dSwitch.ts): while it is off
 * every machine has the flat book. Only the 3D stage waits for that answer, never the reader.
 */
import { book3dForced, book3dGivesUp, book3dWaits } from '../../book3dSeam'
import { askBook3dSwitch } from '../../book3dSwitch'
import { countHandledFailure } from '../../newReaderSeam'

const forced = book3dForced()
const wide = () => !!document.querySelector('.lab[data-nr-layout]:not([data-nr-layout="phone"])') || (!document.querySelector('.lab[data-nr-layout]') && window.innerWidth >= 900)
const load = () => (forced ? Promise.resolve(true) : askBook3dSwitch()).then(on => {
  if (on === false) { book3dGivesUp(); return }
  return import('./attach').catch(() => null).then(book => {
    if (book) return
    countHandledFailure()
    book3dGivesUp()
  })
})

// A reader's own book may be a PDF, which has no such book: its page is not kept waiting.
const own = new URLSearchParams(window.location.search).has('userBook')
if (wide()) { if (!own) book3dWaits(); void load() }
else {
  const watch = new MutationObserver(() => { if (wide()) { watch.disconnect(); void load() } })
  watch.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-nr-layout'] })
}
