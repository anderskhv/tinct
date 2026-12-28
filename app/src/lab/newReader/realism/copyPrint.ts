import type { NrThrough } from './showThrough'

/** Only the lazy paper runtime knows how to draw the incoming impression.
 * Let it read the live text while the curl is still detached, without
 * eagerly loading that runtime into the reader. */
export const prepareLeafPrint = new WeakMap<Element, (folding: HTMLElement, held: HTMLElement, unfolding: HTMLElement) => void>()

/** The same runtime, for a page pulled over by hand (core/NrLeafTurn): `beside` prints the pages of a spread that is only
 * pictured, in `wrap`; `landed` prints the live spread afresh under the leaf that has come down on it. */
export const pulledPrint = new WeakMap<Element, { beside: (wrap: HTMLElement, through: NrThrough) => void; landed: () => void }>()

/** Safari puts a canvas on the graphics card in a layer of its own, and with it the words that lie over it. On the back
 * of a turning sheet it never drew that second layer: the page came over blank and its words appeared as it landed
 * (Anders, 26 Dec 2026). A canvas kept in memory is drawn with the paper, and the words with it. */
export const PRINT_CONTEXT: CanvasRenderingContext2DSettings | undefined =
  typeof navigator !== 'undefined' && navigator.vendor?.startsWith('Apple') ? { willReadFrequently: true } : undefined

export type Impression = HTMLCanvasElement | HTMLImageElement

/** A decoded sheet can be shared. A new impression still on a canvas
 * needs its pixels copied, since cloneNode only copies attributes. */
export function copyPrint(page: HTMLElement, copy: HTMLElement): void {
  const target = copy.querySelector<Impression>(':scope > .nr-ghost')
  const source = page.querySelector<Impression>(':scope > .nr-ghost[data-print]')
  if (!source) { target?.remove(); return }
  const twin = source.cloneNode(false) as Impression
  if (source instanceof HTMLCanvasElement && twin instanceof HTMLCanvasElement) {
    twin.getContext('2d', PRINT_CONTEXT)?.drawImage(source, 0, 0)
  }
  if (target) target.replaceWith(twin)
  else copy.prepend(twin)
}
