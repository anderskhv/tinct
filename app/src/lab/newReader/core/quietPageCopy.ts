/** Inert picture of a page for a slide or curl. Only local SVG paint IDs survive. */
let copySequence = 0
export function quietPageCopy(copy: HTMLElement): HTMLElement {
  // The marker is SVG. Its paths reference gradients and a filter in its own
  // defs. Keep those references private to this copy as the live page changes.
  for (const stroke of copy.querySelectorAll('.lab-highlight-stroke svg')) {
    const prefix = 'nr-copy-' + (++copySequence) + '-'
    for (const def of stroke.querySelectorAll('[id]')) def.id = prefix + def.id
    for (const path of stroke.querySelectorAll('[fill], [filter], [stroke]')) {
      for (const attr of ['fill', 'filter', 'stroke']) {
        const value = path.getAttribute(attr)
        if (value?.startsWith('url(#')) path.setAttribute(attr, value.replace('url(#', 'url(#' + prefix))
      }
    }
  }
  for (const element of [copy, ...copy.querySelectorAll<HTMLElement>('[id], [data-testid], [tabindex], button, a')]) {
    if (element.hasAttribute('id') && !element.id.startsWith('nr-copy-')) element.removeAttribute('id')
    // A copy of the book's text keeps what styles it (marking/styles.css: the Dark ink), without the test id the checks
    // look for: without it a turning page's words stood in production's warmer Night ink, and brightened as the page
    // landed (Anders, 1 Jan 2027, on his iPhone: "a weird color switch on mobile right after the page lands").
    if (element.getAttribute('data-testid') === 'nr-text') element.setAttribute('data-nr-copy-text', '')
    element.removeAttribute('data-testid')
    element.removeAttribute('tabindex')
    if (element.tagName === 'BUTTON' || element.tagName === 'A') element.setAttribute('tabindex', '-1')
  }
  copy.setAttribute('aria-hidden', 'true')
  copy.setAttribute('inert', '')
  return copy
}
