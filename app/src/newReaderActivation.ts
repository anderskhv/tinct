// Fixed-name module for the static Library (docs/design/reader-redesign/build/FLAG.md § 3), as
// sharedReaderActivation.ts is: React imports the underlying module directly, so both use one decision.
export { NEW_READER_DEFAULT, newReaderEnabled, applyNewReaderFromUrl } from './lab/newReader/newReaderFlag'
export { book3dOn, book3dForced } from './lab/book3dSeam'
export { book3dDrawsWell } from './lab/book3dDrawsWell'
