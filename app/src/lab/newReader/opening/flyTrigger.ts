/**
 * Book mode's opening (leather book, 16 Dec 2026): the trigger LabApp calls. It loads the state machine
 * (../delight/flyController.ts, a lazy chunk) the first time an opening is wanted and passes it the reader's renders and
 * page turns. Kept here, in the new reader's opening module, so LabApp's own chunk carries only the calls.
 */
import type { FlyController } from '../delight/flyController'
import { openingReady } from './openingBridge'

let ctl: FlyController | null = null
let loading = false
let backWanted = false
let landing = () => {}
let next = () => {}

/**
 * After each render: `book` when Book mode's landing is up; a book the library flew back to its page (marked in <head>
 * by openingRun.ts) wants it too. `land` brings the landing back (LabApp: setNrFront({ mode: 'land', fresh: false })).
 */
export function fly(book: boolean, land: () => void, turn: () => void): void {
  landing = land
  next = turn
  if (ctl) { ctl.update(); return }
  if (loading || !(book || document.documentElement.getAttribute('data-nr-delight-opening') === 'flight-return')) return
  loading = true
  void import('../delight/flyController').then((m) => {
    ctl = m.flyController({ ready: () => openingReady('spread'), land: () => landing(), next: () => next() })
    if (backWanted) { backWanted = false; ctl.back() }
    ctl.update()
  }, () => { loading = false })
}
/** The page turn forward; true when the flyleaf took it. */
export const flyForward = (): boolean => !!ctl?.forward()
/** A pull forward finds the title page, or chapter 1's first page right after it. */
export const flyPulls = (): boolean => !!ctl?.pulls()
/** The title page taken in the hand; `off` puts it back when something else turns it. */
export const flyPull = (off: () => void) => ctl?.pull(off) ?? null
/** Back from chapter 1's first page in Book mode: the flyleaf turns back over the endpaper (`land` brings the landing). */
export function flyBack(): boolean {
  if (ctl) return ctl.back()
  backWanted = true
  landing()
  return true
}
