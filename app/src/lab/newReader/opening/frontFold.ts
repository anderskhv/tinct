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
  title: { picture: HTMLElement; /** Still true for this book and version, in this window. */ fits: (bookId: string, edition: string) => boolean } | null
}

const key = (bookId: string, edition: string) =>
  [bookId, edition, window.innerWidth, window.innerHeight, document.documentElement.lang, document.documentElement.dataset.theme].join('|')

/** The title page's picture, kept with what it is true for. */
export function keptTitle(bookId: string, edition: string, picture: HTMLElement): FrontFold['title'] {
  const made = key(bookId, edition)
  return { picture, fits: (id, version) => key(id, version) === made }
}

/** A picture of a title page as it stands, its place kept with it. */
export function frontPicture(front: HTMLElement): HTMLElement {
  const box = front.getBoundingClientRect(), copy = front.cloneNode(true) as HTMLElement
  copy.removeAttribute('data-nr-folding')
  Object.assign(copy.dataset, { left: String(box.left), top: String(box.top), width: String(box.width), height: String(box.height) })
  return copy
}
