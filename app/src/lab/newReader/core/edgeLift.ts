import { edgeStrips, liftView } from './NrLeafCurl'

/**
 * The page's outer edge rises a little while the pointer is where a page button shows (turnTabs.ts, `data-nr-tabs`),
 * and lies down when it leaves (Anders, 24 Dec 2026: "on book i do like edge on hover").
 *
 * Only the page's outer margin lifts: a copy of its bare paper, over the page. No word is in it, so nothing the reader
 * reads, selects or clicks ever moves, and it takes no clicks itself. It lies in the page turn's own layer, so a turn
 * takes it away before it copies the page. Pressing the mouse, a key, a wheel or a selection lays it down at once. It is
 * not there with a finger, with reduced motion, on e-ink, or while a note's mark stands across the margin's edge.
 */
const RISE_MS = 160
/** The two halves of the margin at their highest, degrees from the page. */
const RISE = [14, 34]

type Side = 'left' | 'right'

export function installEdgeLift(layer: HTMLElement, copyBare: (side: Side) => HTMLElement | null): () => void {
  const root = layer.closest<HTMLElement>('.lab')
  if (!root || typeof MutationObserver === 'undefined' || typeof Element.prototype.animate !== 'function') return () => {}
  let up: { side: Side; box: HTMLElement; animations: Animation[] } | null = null
  const away = () => {
    const lifted = up
    up = null
    if (!lifted) return
    for (const animation of lifted.animations) animation.cancel()
    lifted.box.remove()
    root.removeAttribute('data-nr-edge')
    if (!layer.childElementCount) Object.assign(layer.style, { perspective: '', perspectiveOrigin: '' })
  }
  const down = () => {
    const lifted = up
    if (!lifted) return
    // A turn has cleared the layer: nothing is left to lay down.
    if (!lifted.box.isConnected) { away(); return }
    for (const animation of lifted.animations) animation.reverse()
    lifted.animations[0].finished.then(() => { if (up === lifted && lifted.animations[0].playbackRate < 0) away() }, () => {})
  }
  const lift = (side: Side) => {
    if (!held && up?.side === side && up.box.isConnected) { for (const animation of up.animations) { animation.playbackRate = 1; animation.play() } return }
    away()
    if (held || layer.childElementCount || root.hasAttribute('data-nr-turning') || document.documentElement.dataset.eink === 'true'
      || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !window.getSelection()?.isCollapsed) return
    const leaf = copyBare(side)
    if (!leaf) return
    const built = edgeStrips(leaf, side)
    // A mark that stands across the lifted part's inner edge would be cut in two: the page stays flat then.
    const inner = built.inner + layer.getBoundingClientRect().left
    for (const mark of document.querySelectorAll('.nr-margin-numbers > .nr-margin-number')) {
      const box = mark.getBoundingClientRect()
      if (box.width && (side === 'right' ? box.right > inner && box.left < inner + 400 : box.left < inner && box.right > inner - 400)) return
    }
    const box = document.createElement('div')
    box.className = 'nr-edge-lift'
    const width = parseFloat(leaf.style.width), height = parseFloat(leaf.style.height)
    layer.style.perspective = `${liftView(width, height)}px`
    layer.style.perspectiveOrigin = `50% ${parseFloat(leaf.style.top) + height / 2}px`
    box.append(built.shadow, ...built.strips.map(strip => strip.element))
    layer.append(box)
    root.setAttribute('data-nr-edge', side)
    const timing: KeyframeAnimationOptions = { duration: RISE_MS, easing: 'cubic-bezier(.3,0,.3,1)', fill: 'both' }
    const at = built.pose(RISE)
    up = { side, box, animations: [
      ...built.strips.map((strip, i) => strip.element.animate([{ transform: built.pose([0, 0])[i] }, { transform: at[i] }], timing)),
      ...built.strips.map((strip, i) => strip.shade.animate([{ opacity: 0 }, { opacity: .075 }], timing)),
      built.shadow.animate([{ opacity: 0 }, { opacity: .3 }], timing),
    ] }
  }
  const follow = () => {
    const tab = root.getAttribute('data-nr-tabs')
    const button = tab && root.querySelector(tab === 'next' ? '.lab-page-next.lab-page-turn-btn' : '.lab-page-prev.lab-page-turn-btn')
    if (button) lift(tab === 'next' ? 'right' : 'left')
    else down()
  }
  const tabs = new MutationObserver(follow)
  tabs.observe(root, { attributes: true, attributeFilter: ['data-nr-tabs'] })
  // While the button is held the reader may be drawing a selection out into the margin: nothing rises then.
  let held = false
  const press = () => { held = true; down() }
  const release = () => { held = false }
  window.addEventListener('pointerdown', press, true)
  window.addEventListener('pointerup', release, true)
  window.addEventListener('pointercancel', release, true)
  window.addEventListener('wheel', away, { capture: true, passive: true })
  window.addEventListener('resize', away)
  window.addEventListener('keydown', away, true)
  return () => {
    tabs.disconnect()
    window.removeEventListener('pointerdown', press, true)
    window.removeEventListener('pointerup', release, true)
    window.removeEventListener('pointercancel', release, true)
    window.removeEventListener('wheel', away, true)
    window.removeEventListener('resize', away)
    window.removeEventListener('keydown', away, true)
    away()
  }
}
