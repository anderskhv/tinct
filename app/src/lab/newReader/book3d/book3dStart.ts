/**
 * Fetches the 3D book (attach.ts) beside the reader itself, so that it is the first book you see; attach.ts stands it once
 * the reader has settled. Until then the flat book is kept unseen under the table's own colour (core/styles.css). A window
 * laid out as a phone waits until its layout says otherwise. It is an extra: where it cannot be fetched the flat book is
 * there, and the page is not loaded again for it.
 */
import { book3dGivesUp, book3dWaits } from '../../book3dSeam'
import { libraryHost } from '../../readerFrame'
import { countHandledFailure } from '../../newReaderSeam'

const wide = () => !!document.querySelector('.lab[data-nr-layout]:not([data-nr-layout="phone"])') || (!document.querySelector('.lab[data-nr-layout]') && window.innerWidth >= 900)
const load = () => import('./attach').catch(() => null).then(book => {
  if (book) return
  countHandledFailure()
  book3dGivesUp()
})

// A reader's own book may be a PDF, which has no such book: its page is not kept waiting.
const own = new URLSearchParams(window.location.search).has('userBook')
if (libraryHost()?.book3d) {
  // A slow chunk may finish after the library has cancelled this arrival.
  if (document.documentElement.dataset.book3d !== undefined) { book3dWaits(); void load() }
} else if (wide()) { if (!own) book3dWaits(); void load() }
else {
  const watch = new MutationObserver(() => { if (wide()) { watch.disconnect(); void load() } })
  watch.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-nr-layout'] })
}
