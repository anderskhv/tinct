// Fixed-name module for the static Library (docs/design/reader-redesign/build/FLAG.md § 3), as
// sharedReaderActivation.ts is: React imports the underlying module directly, so both use one decision.
export { NEW_READER_DEFAULT, newReaderEnabled, applyNewReaderFromUrl } from './lab/newReader/newReaderFlag'
