/** Only the lazy paper runtime knows how to draw the incoming impression.
 * Let it read the live text while the curl is still detached, without
 * eagerly loading that runtime into the reader. */
export const prepareLeafPrint = new WeakMap<Element, (folding: HTMLElement, held: HTMLElement, unfolding: HTMLElement) => void>()

export type Impression = HTMLCanvasElement | HTMLImageElement

/** A decoded sheet can be shared. A new impression still on a canvas
 * needs its pixels copied, since cloneNode only copies attributes. */
export function copyPrint(page: HTMLElement, copy: HTMLElement): void {
  const target = copy.querySelector<Impression>(':scope > .nr-ghost')
  const source = page.querySelector<Impression>(':scope > .nr-ghost[data-print]')
  if (!source) { target?.remove(); return }
  const twin = source.cloneNode(false) as Impression
  if (source instanceof HTMLCanvasElement && twin instanceof HTMLCanvasElement) {
    twin.getContext('2d')?.drawImage(source, 0, 0)
  }
  if (target) target.replaceWith(twin)
  else copy.prepend(twin)
}
