/**
 * The phone's title pages folded from the finger, as every other page (Anders, 26 Dec 2026: "I can't peel the 'pick
 * version page', I should be able to peel that too"). They lie over the reader, not in it, so they hand NrPageSlide
 * pictures of themselves; it folds them (audio/NrPageSlide.tsx, `NrNeighbour.here` and `picture`).
 */
export interface FrontBeside {
  here: HTMLElement
  /** The page beside it; none: the reader's own page, behind the last of them. */
  picture?: HTMLElement
  turn: () => void
}

export interface FrontFold {
  /** The title pages in front now: the page in that direction, or null at their start. */
  beside: ((direction: 1 | -1) => FrontBeside | null) | null
  /** The touch folded a page: its end does not turn one too. */
  taken: boolean
  /** The title page as it last stood, for the fold back onto it from the chapter's first page. */
  title: { key: string; picture: HTMLElement } | null
}

export const frontFold = (): FrontFold => ({ beside: null, taken: false, title: null })

/** What a kept picture of the title page is true for. */
export const frontKey = (bookId: string, edition: string) =>
  [bookId, edition, window.innerWidth, window.innerHeight, document.documentElement.lang, document.documentElement.dataset.theme].join('|')

/** A picture of a title page as it stands, its place kept with it. */
export function frontPicture(front: HTMLElement): HTMLElement {
  const box = front.getBoundingClientRect(), copy = front.cloneNode(true) as HTMLElement
  copy.removeAttribute('data-nr-folding')
  Object.assign(copy.dataset, { left: String(box.left), top: String(box.top), width: String(box.width), height: String(box.height) })
  return copy
}

/** The picture on a sheet that starts at `top` in the window. */
export function placeFront(picture: HTMLElement, top: number): HTMLElement {
  const copy = picture.cloneNode(true) as HTMLElement, { left, top: y, width, height } = copy.dataset
  Object.assign(copy.style, { position: 'absolute', left: `${left}px`, top: `${Number(y) - top}px`, right: 'auto', bottom: 'auto', width: `${width}px`, height: `${height}px` })
  return copy
}
