/** Only the lazy paper runtime knows how to draw the incoming impression.
 * Let it read the live text while the curl is still detached, without
 * eagerly loading that runtime into the reader. */
export const prepareLeafPrint = new WeakMap<Element, (folding: HTMLElement, held: HTMLElement, unfolding: HTMLElement) => void>()

/** cloneNode copies a canvas's attributes but leaves its bitmap blank.
 * Freeze only the already rendered, page-sized impression. Never put the
 * departing spread's print on the other face of the turning sheet. */
export function copyPrint(page: HTMLElement, copy: HTMLElement): void {
  const target = copy.querySelector<HTMLCanvasElement>(':scope > .nr-ghost')
  if (!target) return
  const source = page.querySelector<HTMLCanvasElement>(':scope > .nr-ghost[data-print]')
  if (!source?.width || !source.height) {
    target.width = 0
    target.style.opacity = '0'
    delete target.dataset.print
    return
  }
  // cloneNode already copied the dimensions. Assigning them a second
  // time would reset a full-page backing store, even for equal sizes.
  if (target.width !== source.width) target.width = source.width
  if (target.height !== source.height) target.height = source.height
  const context = target.getContext('2d')
  if (!context) return
  context.globalCompositeOperation = 'copy'
  context.drawImage(source, 0, 0)
  target.dataset.print = source.dataset.print
  target.style.opacity = source.style.opacity
}
