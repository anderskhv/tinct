/**
 * Slice S7's parts that are drawn only once a panel opens: the edition panel (F295), the Bible's contents one level
 * per view (F117–F127), its reference search (F132, F133) and its translations in Book settings (F293, F294). They
 * are not on any first page, so they load after it (`../../newReaderSeam.ts` `loadNewReaderLater`), as S2's panels
 * never wait the first page: S1's V2 (bytes before the first page) and V3 (time to it) keep their headroom.
 */
import './later.css'

export { NrEditionPanel } from './NrEditionPanel'
export { NrBibleContents } from './NrBibleContents'
export { NrBibleSearch, parseBibleReference } from './NrBibleSearch'
export { NrBibleVersions } from './NrBibleVersions'
export { NrComparePicker } from './NrComparePicker'
