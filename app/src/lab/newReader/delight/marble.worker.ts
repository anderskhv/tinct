/**
 * Makes the marbled endpaper off the main thread (23 Dec 2026): it is drawn pixel by pixel, 75 ms at a laptop's
 * device resolution, and stood between the tap on a book and the book's flight.
 */
import { marblePixels } from './marblePixels'

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<{ w: number; h: number; top: string; scale: number }>) => void) | null
  postMessage: (message: Uint8ClampedArray<ArrayBuffer>, transfer: Transferable[]) => void
}
scope.onmessage = ({ data: { w, h, top, scale } }) => {
  const pixels = marblePixels(w, h, top, scale, true)
  scope.postMessage(pixels, [pixels.buffer])
}
