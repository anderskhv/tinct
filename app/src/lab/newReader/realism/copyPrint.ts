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
  target.width = source.width
  target.height = source.height
  target.getContext('2d')?.drawImage(source, 0, 0)
  target.dataset.print = source.dataset.print
  target.style.opacity = source.style.opacity
}
