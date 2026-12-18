/**
 * Slice S7's parts that are drawn only once a panel opens: the edition panel (F295), the Bible's contents one level
 * per view (F117–F127), its reference search (F132, F133) and its translations in Book settings (F293, F294). They
 * are not on any first page, so they load after it (`../../newReaderSeam.ts` `loadNewReaderLater`), as S2's panels
 * never wait the first page: S1's V2 (bytes before the first page) and V3 (time to it) keep their headroom.
 */
import './later.css'
// The paper stock and the turning leaf's fold (realism/paper.lazy.css): drawn only once the first page has settled. The
// spread's plate reads the stock from these rules, so it is told when they are in (NrSpreadBook draws again).
import '../realism/paper.lazy.css'
// The turning leaf's clip (core/leafClip.ts): installed here, after the first page.
import '../core/leafClip'

export { NrEditionPanel } from './NrEditionPanel'
export { NrBibleContents } from './NrBibleContents'
export { NrBibleSearch, parseBibleReference } from './NrBibleSearch'
export { NrBibleVersions } from './NrBibleVersions'
export { NrComparePicker } from './NrComparePicker'
// Release 2 (16 Dec 2026), drawn only after the first page: the phone's own title page for a biblical book (shown on
// arriving at its chapter 1 or turning back from it) and the spread's turn tabs on hover (hidden until then).
export { NrHalfTitlePage } from './NrHalfTitlePage'
export { installTurnTabs } from '../core/turnTabs'

if (typeof window !== 'undefined') window.dispatchEvent(new Event('tinct:nr-paper-stock'))
