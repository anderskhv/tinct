/**
 * Slice S6's title page and introduction as their own module, with their styles (../laterStyles.ts): drawn only when
 * a book opens at its front, so the first page of a book opened inside does not wait for them (V3). Reached through
 * ./lazyFront.tsx; a first opening from the library waits for it before the first paint (newReaderSeam.ts).
 */
import '../laterStyles'

export { NrFrontMatter, loadFrontData, frontCoverSrc } from './NrFrontMatter'
