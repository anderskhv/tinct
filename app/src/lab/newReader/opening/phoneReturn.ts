/**
 * Back to the library from the phone reader (leather book step 6; PROPOSAL.md § 4: "Back to the library: the same in
 * reverse"). The reference has no capture of its own for the return, so it is the opening mirrored exactly: the
 * reference's `S.phonemorph` frame played from 3900 ms back to 380 ms. The page you are on goes out of the screen into
 * the small open book, the board closes over it, the closed book flies back down to its card on the shelf as the shelf
 * brightens, and the card is there again; then the library loads.
 *
 * The reader's page cannot see the library, so the shelf behind is the library's own picture of itself, taken at the tap
 * that opened the book (library_2/shelf-picture.js, kept in sessionStorage with the card's place and picture). Without
 * it (a book opened by a link, another window size, reduced motion) there is no return motion: `playPhoneReturn`
 * resolves false and the reader leaves as before. Loaded only when the reader leaves (LabApp, dynamic import).
 * With `?animClock=manual` it registers as `phone-return`, and leaves only when `window.__tinctPhoneReturnGo()` is called.
 */
import { endpaperURL, drawCover } from '../delight/cover'
import { manualClock, play } from '../delight/clock'
import { PHONE_DUR, phoneBookRect } from '../delight/motion'
import { PhoneView, PHONE_CSS } from '../delight/phoneView'
import { leatherCoverForBook } from '../realism/covers'
import { PHONE_LEATHER_SRC, readPhoneShelf } from './phoneShelf'

/** The return ends where the card gives under the finger in the opening: the card is back on the shelf. */
export const RETURN_END = 380
export const RETURN_DUR = PHONE_DUR - RETURN_END

const image = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const img = new Image()
  img.onload = () => { img.decode().then(() => resolve(img), () => resolve(img)) }
  img.onerror = () => reject(new Error('image'))
  img.src = src
})

declare global { interface Window { __tinctPhoneReturnGo?: () => void } }

/**
 * Plays the return over the reader. Resolves true once the book is back on its card (the caller then loads the
 * library, leaving the overlay up so nothing else shows), false when there is no return to play.
 */
/** `cloth`: the book's cloth as the reader has it (core clothFor), handed in so this lazy module does not import the cloth table. */
export async function playPhoneReturn(bookId: string, cloth: { top: string; bottom: string }): Promise<boolean> {
  const W = window.innerWidth, H = window.innerHeight
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  const shelf = readPhoneShelf(bookId, W, H)
  if (!shelf?.picture) return false
  const lab = document.querySelector<HTMLElement>('.lab[data-new-reader="1"]')
  if (!lab) return false
  let art: HTMLImageElement, leather: HTMLImageElement, picture: HTMLImageElement, card: HTMLImageElement | null
  try {
    ;[art, leather, picture, card] = await Promise.all([image(shelf.cover), image(PHONE_LEATHER_SRC), image(shelf.picture), shelf.card ? image(shelf.card).catch(() => null) : null])
  } catch { return false }
  const colours = leatherCoverForBook(bookId, cloth.top, cloth.bottom)
  const A = shelf.rect, R = phoneBookRect(A, W, H)

  const stage = document.createElement('div')
  stage.id = 'nr-phone-return'
  stage.setAttribute('aria-hidden', 'true')
  stage.style.cssText = `position:fixed;left:0;top:0;width:${W}px;height:${H}px;z-index:2147483000;overflow:hidden;contain:strict;pointer-events:auto;`
  const style = document.createElement('style')
  style.textContent = PHONE_CSS + `#nr-phone-return .pho .sheet .in { width: ${W}px; height: ${H}px; }\n#nr-phone-return * { box-sizing: border-box; }\n`
  picture.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px;display:block;`
  stage.append(picture)
  if (card) { card.style.cssText = `position:absolute;left:${A.x}px;top:${A.y}px;width:${A.w}px;height:${A.h}px;display:block;`; stage.append(card) }

  // The page you are on, copied at full screen for the sheet; its folio and progress line go with the opening's patch.
  const copy = lab.cloneNode(true) as HTMLElement
  for (const [property, value] of [['position', 'absolute'], ['left', '0'], ['top', '0'], ['width', `${W}px`], ['height', `${H}px`],
    ['min-height', '0'], ['margin', '0'], ['overflow', 'hidden'], ['pointer-events', 'none']]) copy.style.setProperty(property, value)
  for (const node of [copy, ...Array.from(copy.querySelectorAll<HTMLElement>('[id], [data-testid]'))]) {
    if (node.dataset.testid === 'nr-progress') node.classList.add('nr-return-folio')
    node.removeAttribute('id'); node.removeAttribute('data-testid')
  }
  // Canvases copy empty: each takes its own picture.
  const from = lab.querySelectorAll('canvas'), to = copy.querySelectorAll('canvas')
  from.forEach((c, i) => { try { to[i]?.getContext('2d')?.drawImage(c, 0, 0) } catch { /* tainted: left empty */ } })
  const folios = Array.from(copy.querySelectorAll<HTMLElement>('.nr-front-folio, .nr-return-folio'))
  const own = getComputedStyle(lab).backgroundColor
  const paper = own && own !== 'rgba(0, 0, 0, 0)' && own !== 'transparent' ? own : getComputedStyle(document.body).backgroundColor

  const view = new PhoneView({
    A, W, H, leatherBottom: colours.bottom, endpaper: endpaperURL(R.w, R.h, colours.top),
    paintCover: (x, w, h, unit) => drawCover(x, w, h, { art, colours: { top: colours.top, bottom: colours.bottom }, leather, unit }),
    card,
    shelf: (filter, opacity) => { picture.style.filter = filter; picture.style.opacity = String(opacity) },
    patch: shown => { for (const folio of folios) folio.style.visibility = shown ? 'hidden' : '' },
  })
  view.inner.append(copy)
  view.sheet.style.background = paper
  stage.append(view.root)
  document.head.append(style)
  document.documentElement.append(stage)
  const frame = (t: number) => view.frame(t)
  frame(PHONE_DUR)
  // Back here from the library (the back/forward cache): the reader as it was.
  window.addEventListener('pageshow', event => { if (event.persisted) { stage.remove(); style.remove() } }, { once: true })

  if (manualClock()) {
    play('phone-return', { dur: PHONE_DUR, frame })
    await new Promise<void>(resolve => { window.__tinctPhoneReturnGo = () => { delete window.__tinctPhoneReturnGo; resolve() } })
    return true
  }
  await play('phone-return', { dur: RETURN_DUR, frame: t => frame(PHONE_DUR - t) }).done
  return true
}
