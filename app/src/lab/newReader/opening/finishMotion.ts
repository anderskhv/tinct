/** The book remains mounted under a transparent modal. Its aperture keeps
 * the real right page visible while the old left page turns over it.
 * Only the browser's own view transition can paint that old printed leaf.
 * No pixels are read back, exported or stored. */
export function finishMotion(dialog: HTMLDialogElement, show: () => void): () => void {
  const root = dialog.closest<HTMLElement>('.lab[data-new-reader="1"]')
  const roll = dialog.querySelector<HTMLElement>('.nr-finish-roll')
  const target = roll ?? dialog.querySelector<HTMLElement>('.nr-finish-cover')
  const phone = root?.dataset.nrLayout === 'phone'
  const leaf = roll || phone ? dialog.closest('.nr-end-page') : root?.querySelector('.nr-book')
  const page = leaf?.getBoundingClientRect()
  if (!root || !page?.width || !target ||
    root.dataset.eink === 'true' || matchMedia('(prefers-reduced-motion: reduce)').matches ||
    (!roll && !phone && !document.startViewTransition)) { show(); return () => {} }

  const html = document.documentElement
  const room = document.createElement('div')
  room.className = 'nr-finish-aperture'
  room.setAttribute('aria-hidden', 'true')
  // A phone has one leaf. Close its cover directly over the printed ending,
  // preserving the cover ratio instead of stretching it to a tall screen.
  const x = phone ? 0 : roll ? page.left : page.left + page.width / 2
  const y = phone ? 0 : roll ? Math.max(0, root.querySelector('.lab-page-wrap')?.getBoundingClientRect().top ?? 0) : Math.max(0, page.top - 14)
  const w = phone ? innerWidth : roll ? page.width : page.width / 2 + 17
  const h = phone ? innerHeight : roll ? Math.min(innerHeight, page.bottom) - y : page.height + 28
  const cy = y + h / 2
  Object.assign(room.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' })
  let live = true
  const anims: Animation[] = []
  let transition: ViewTransition | undefined
  const clear = () => {
    if (!live) return
    live = false
    window.removeEventListener('resize', clear)
    dialog.removeEventListener('pointerdown', clear)
    transition?.skipTransition()
    if (!roll) {
      html.removeAttribute('data-nr-finishing')
      html.style.removeProperty('--nr-close-spine')
      html.style.removeProperty('--nr-close-bounds')
    }
    for (const a of anims) a.cancel()
    room.remove()
    dialog.classList.remove('nr-shutting')
  }
  const motion = (el: HTMLElement, frames: Keyframe[], duration: number, delay = 0) => {
    const a = el.animate(frames, { duration, delay, fill: 'both', easing: 'cubic-bezier(.36,.03,.24,1)' })
    anims.push(a)
    return a
  }
  const start = () => {
    if (!live) return
    dialog.classList.add('nr-shutting', 'nr-has-closed')
    dialog.prepend(room)
    show()
    window.addEventListener('resize', clear)
    dialog.addEventListener('pointerdown', clear)
  }
  const settle = () => {
    if (!live) return
    const box = target.getBoundingClientRect()
    if (!box.width || !box.height) { clear(); return }
    const scale = phone ? Math.min(w / box.width, h / box.height) : w / box.width
    const dx = x - box.left + (phone ? (w - box.width * scale) / 2 : 0), dy = cy - box.top - box.height / 2
    const landed = 'translate(' + dx + 'px,' + dy + 'px) scale(' + scale + ',' + (roll ? 1 : phone ? scale : h / box.height) + ')'
    const delay = roll ? 430 : phone ? 310 : 260
    if (roll) {
      // Only the aperture moves. The text between the rollers stays at
      // its actual size until the real edges pass over it.
      for (const side of [-1, 1]) {
        const bar = document.createElement('div')
        bar.className = 'nr-finish-rod' + (side < 0 ? ' is-top' : '')
        room.append(bar)
        const travel = (h / 2 - 11) * side
        motion(bar, [{ transform: 'translateY(' + travel + 'px)' }, { transform: 'translateY(' + side * 10 + 'px)' }], delay)
      }
      motion(target, [{ opacity: 0 }, { opacity: 1 }], 80, delay - 50)
    } else {
      const hinge = phone ? ' perspective(1000px)' : ''
      motion(target, [{ transform: landed + hinge + ' rotateY(-90deg)', opacity: 1 },
        { transform: landed + hinge + ' rotateY(0deg)', opacity: 1 }], delay)
    }
    if (roll) for (const rod of room.children) motion(rod as HTMLElement, [{ opacity: 1 }, { opacity: 0 }], 50, delay)
    motion(room, [{ backgroundColor: 'transparent' }, { backgroundColor: getComputedStyle(root).getPropertyValue('--nr-room-spread') }], 40, delay - 40)
    motion(dialog.querySelector<HTMLElement>('.nr-finish-copy')!, [{ opacity: 0 }, { opacity: 1 }], 280, delay + 190)
    const land = motion(target, [{ transform: landed }, { transform: 'translate(0px,0px) scale(1,1)' }], 440, delay)
    // The flight starts only after the cover has turned down.
    if (!roll) land.effect?.updateTiming({ fill: 'forwards' })
    land.onfinish = clear
  }
  const lift = () => {
    if (!live) return
    if (phone) { start(); settle(); return }
    html.dataset.nrFinishing = 'book'
    html.style.setProperty('--nr-close-spine', x + 'px')
    html.style.setProperty('--nr-close-bounds', [y, innerWidth - x, innerHeight - y - h, x - w].map(v => v + 'px').join(' '))
    try {
      transition = document.startViewTransition(start)
      void transition.finished.then(settle, clear)
    } catch {
      clear()
      if (dialog.isConnected && !dialog.open) show()
    }
  }
  if (roll) { start(); settle() }
  else {
    const cover = target.querySelector('img')
    if (!cover || cover.complete) lift()
    else {
      // Give a cold cover the first half turn to decode too. An offline
      // image may never arrive, so it must not block closing the book.
      const timeout = new Promise<void>(resolve => setTimeout(resolve, 180))
      void Promise.race([cover.decode(), timeout]).then(lift, lift)
    }
  }
  return clear
}
