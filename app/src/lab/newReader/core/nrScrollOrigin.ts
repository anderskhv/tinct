/** Margin annotations travel with the content, including the inset that replaces
 * the top bar. Absolute offsets are measured from the padding edge instead. */
export function scrollOrigin(host: HTMLElement): number {
  return host.getBoundingClientRect().top + (parseFloat(getComputedStyle(host).paddingTop) || 0)
}

export function scrollCardTop(offset: number): string {
  return `calc(${offset}px + var(--nr-scroll-inset, 0px))`
}
