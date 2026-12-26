/**
 * Slice S7's parts that are drawn only once a panel opens: the edition panel (F295), the Bible's contents one level
 * per view (F117–F127), its reference search (F132, F133) and its translations in Book settings (F293, F294). They
 * are not on any first page, so they load after it (`../../newReaderSeam.ts` `loadNewReaderLater`), as S2's panels
 * never wait the first page: S1's V2 (bytes before the first page) and V3 (time to it) keep their headroom.
 */
import './later.css'
// The turning leaf's clip (core/leafClip.ts): installed here, after the first page.
import '../core/leafClip'
// The pictures of the library's first frame, fetched while the reader sits idle (core/libraryWarm.ts): for the way back.
import '../core/libraryWarm'

// The desktop's turning leaf (core/softLeaf.ts): a phone or a touch tablet never fetches it.
if (typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches) void import('../core/softLeaf').catch(() => {})

export { NrEditionPanel } from './NrEditionPanel'
export { NrBibleContents } from './NrBibleContents'
export { NrBibleSearch, parseBibleReference } from './NrBibleSearch'
export { NrBibleVersions } from './NrBibleVersions'
export { NrComparePicker } from './NrComparePicker'
// Release 2 (16 Dec 2026), drawn only after the first page: the phone's own title page for a biblical book (shown on
// arriving at its chapter 1 or turning back from it).
export { NrHalfTitlePage } from './NrHalfTitlePage'
