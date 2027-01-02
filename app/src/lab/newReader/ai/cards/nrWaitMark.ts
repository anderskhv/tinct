/**
 * The wait of an AI card on the phone and on a page (owner ruling, Anders, 18 Dec 2026: "not a fan of the load icon at
 * the bottom of cards and then the cards springing up"; he picked "wait, then rise"). No card stands while its answer
 * is on its way: the wait shows on what the reader pressed. A single moving ink stroke travels around the pressed
 * control ("Explain" in the selection's bar, "Summary" under a title, the send arrow of type-to-ask), the selected
 * passage breathes, and a polite live region says the answer is being prepared and, later, that it is ready.
 *
 * The line is its own element laid over the control (fixed, from the control's box), so nothing is added to a control
 * another module draws and no control changes its own layout.
 *
 * Owner feedback 18 Dec 2026: the margin reader (Scroll) waits the same way ("the same type of loading on the explain
 * itself as we decided for mobile"), and a question typed and sent shows its wait as a thin ring turning around the
 * send arrow ("a loading sequence for ask where you just start typing, whilst thinking, maybe a ring around ask?"):
 * the slim type-to-ask field here, a card's own field in NrAskField. Still, and whole, with reduced motion or e-ink.
 */
import { createContext } from 'react'
import type { NrRect } from './placement'

/** Given inside a card on the phone or on a page that stands (not the margin reader's): its ask field shows a
 *  follow-up's wait on its own send control, and tells the card when one is sent (`hold`: the phone's sheet then
 *  keeps the height it has; the answer is added inside it). */
export const NrCardQuiet = createContext<{ hold: () => void } | null>(null)

const PRESS_FRESH_MS = 1500

/** The control last pressed: a click is also what a key on a focused control sends. */
let pressed: { el: Element; at: number } | null = null
if (typeof window !== 'undefined') {
  window.addEventListener('click', event => {
    const el = event.target instanceof Element ? event.target.closest('button, a, [role="button"], [role="menuitem"]') : null
    // A press on anything else (a word in the text) is no control's: nothing pressed earlier answers for it.
    pressed = el ? { el, at: performance.now() } : null
  }, true)
}

/** Where a kind's wait shows when what was pressed is gone (a row of More, which closes) or was a key. */
const FALLBACK: Record<string, string> = {
  explain: '[data-testid="nr-selection-explain"]',
  simplify: '[data-testid="nr-selection-simplify"]',
  evaluate: '[data-testid="nr-selection-more"]',
  counterpoint: '[data-testid="nr-selection-more"]',
  define: '[data-testid="nr-selection-more"]',
  quiz: '[data-testid="nr-selection-more"]',
  ask: '[data-testid="nr-slim-ask"] [data-button="send"]',
  'catch-up': '[data-testid="nr-header-t"]',
}

const shown = (el: Element | null | undefined): el is Element => {
  if (!el || !el.isConnected) return false
  const box = el.getBoundingClientRect()
  return box.width > 0 && box.height > 0
}

/** The control a card's wait shows on: the one just pressed, else the kind's own, else the link the card hangs on. */
export function nrWaitControl(kind: string, link?: () => Element | null, standing = false): Element | null {
  const recent = pressed && performance.now() - pressed.at < PRESS_FRESH_MS ? pressed.el : null
  // In a card that stands: the control pressed in it (Try again); its field's send shows its wait itself (NrAskField).
  if (standing) return shown(recent) && !!recent.closest('.nr-card') && !recent.closest('.nr-ask') ? recent : null
  if (shown(recent) && !recent.closest('.nr-card')) return recent
  const own = FALLBACK[kind] ? document.querySelector(FALLBACK[kind]) : null
  if (shown(own)) return own
  const hung = link?.() ?? null
  return shown(hung) && hung.matches('button, a, [role="button"]') ? hung : null
}

/** Keep the trace inside a toolbar button. A chapter link has no padding,
 * so borrow just the space beside its label, never the line above it. */
function inkBox(control: Element): NrRect | null {
  const box = control.getBoundingClientRect()
  if (box.width <= 0 || box.height <= 0) return null
  // The italic links sit low in their line box. Give the descenders more
  // room and keep the upper turn below the preceding heading.
  const chapterLink = control.matches('.nr-head-link')
  const side = chapterLink ? -5 : 1
  const inset = Math.min(4, Math.max(0, (box.height - 24) / 2))
  return { left: box.left + side, right: box.right - side, top: box.top + inset + (chapterLink ? 1 : 0), bottom: box.bottom - inset + (chapterLink ? 4 : 0) }
}

let live: HTMLElement | null = null
function say(text: string) {
  const root = document.querySelector('.lab[data-new-reader="1"]') ?? document.body
  if (!live || !live.isConnected) {
    live = document.createElement('div')
    live.className = 'nr-wait-live'
    live.setAttribute('data-testid', 'nr-wait-live')
    live.setAttribute('role', 'status')
    live.setAttribute('aria-live', 'polite')
    root.appendChild(live)
  }
  live.textContent = text
}

export interface NrWaitInput {
  /** The pressed control; null when there is none to show it on (a word pressed in the text). */
  control: Element | null
  /** Without a control: the passage's own line, when it is one line (a pressed word). With `radius`, the box is the
   * passage's own wash, which the trace then follows exactly (no padding, its corners). */
  line?: () => (NrRect & { radius?: number }) | null
  /** The live region's words: on its way, and ready. */
  preparing: string
  ready: string
  /** The waiting control pressed again: the reader calls the answer off. */
  onAgain: (() => void) | null
}

/** Start the wait's marks; the returned function ends them (`ready`: the card is up; otherwise called off). */
export function nrWaitBegin(input: NrWaitInput): (outcome: 'ready' | 'off') => void {
  const { control } = input
  const root = document.querySelector('.lab[data-new-reader="1"]') ?? document.body
  const line = document.createElement('i')
  line.className = 'nr-wait-u'
  line.setAttribute('data-testid', 'nr-wait-u')
  line.setAttribute('aria-hidden', 'true')
  // A send arrow's wait is a ring around it, not a line under it.
  const ring = !!control?.matches('.nr-ask-button')
  if (ring) line.className = 'nr-wait-u is-ring'
  const still = root.matches('[data-eink="true"]') || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const trace = (control || input.line) && !ring && !still ? document.createElementNS('http://www.w3.org/2000/svg', 'svg') : null
  if (trace) {
    line.classList.add('is-trace')
    const segment = document.createElementNS(trace.namespaceURI, 'rect')
    segment.setAttribute('rx', '6')
    segment.setAttribute('pathLength', '100')
    trace.append(segment)
    line.append(trace)
  }
  const place = () => {
    const box: (NrRect & { radius?: number }) | null = control ? (control.isConnected ? (ring ? control.getBoundingClientRect() : inkBox(control)) : null) : input.line?.() ?? null
    if (!box || box.right - box.left <= 0) { line.style.display = 'none'; return }
    line.style.display = ''
    if (trace) {
      // A word has no button padding. Clear the first and last glyph
      // without changing text metrics or drawing across adjacent lines.
      const washed = !control && box.radius !== undefined
      const pad = control || washed ? 0 : 2
      const w = box.right - box.left + pad * 2, h = box.bottom - box.top
      line.style.left = `${box.left - pad}px`
      line.style.top = `${box.top}px`
      line.style.width = `${w}px`
      line.style.height = `${h}px`
      const segment = trace.firstElementChild!
      segment.setAttribute('rx', String(washed ? Math.min(box.radius!, h / 2) : 6))
      segment.setAttribute('width', String(Math.max(0, w - 1)))
      segment.setAttribute('height', String(Math.max(0, h - 1)))
      return
    }
    if (ring) {
      line.style.left = `${box.left - 1}px`
      line.style.top = `${box.top - 1}px`
      line.style.width = `${box.right - box.left + 2}px`
      line.style.height = `${box.bottom - box.top + 2}px`
      return
    }
    const under = control?.getBoundingClientRect() ?? box
    line.style.left = `${under.left}px`
    line.style.top = `${Math.round(under.bottom)}px`
    line.style.width = `${under.right - under.left}px`
  }
  place()
  root.appendChild(line)
  const hadBusy = control?.getAttribute('aria-busy') ?? null
  control?.setAttribute('aria-busy', 'true')
  control?.setAttribute('data-nr-waiting', '')
  // The pointer still rests where it pressed: the stroke travels on a bare button. It has its background again once the
  // pointer has left it and come back (Anders, 24 Dec 2026).
  control?.setAttribute('data-nr-quiet', '')
  const wake = () => control?.removeAttribute('data-nr-quiet')
  control?.addEventListener('pointerleave', wake, { once: true })
  // The selected passage breathes (cards.lazy.css): the words the selection paints.
  document.documentElement.setAttribute('data-nr-wait-passage', '')
  say(input.preparing)
  // The bar follows its passage as the text scrolls, and a window can change its size: the mark follows its control.
  const timer = window.setInterval(place, 200)
  window.addEventListener('scroll', place, true)
  window.addEventListener('resize', place)
  const again = (event: MouseEvent) => {
    if (!control || !input.onAgain || !(event.target instanceof Node) || !control.contains(event.target)) return
    event.preventDefault()
    event.stopPropagation()
    input.onAgain()
  }
  if (control && input.onAgain) window.addEventListener('click', again, true)
  let ended = false
  return outcome => {
    if (ended) return
    ended = true
    window.clearInterval(timer)
    window.removeEventListener('scroll', place, true)
    window.removeEventListener('resize', place)
    window.removeEventListener('click', again, true)
    line.remove()
    if (control) {
      if (hadBusy === null) control.removeAttribute('aria-busy')
      else control.setAttribute('aria-busy', hadBusy)
      control.removeAttribute('data-nr-waiting')
      control.removeEventListener('pointerleave', wake)
      wake()
    }
    document.documentElement.removeAttribute('data-nr-wait-passage')
    say(outcome === 'ready' ? input.ready : '')
  }
}
