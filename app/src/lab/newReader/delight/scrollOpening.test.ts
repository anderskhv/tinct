// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { mountScrollMode } from './scrollMode'

it('unrolls the curtain and rollers without ever shrinking the title or passage into a low-resolution texture', () => {
  const root = document.createElement('div')
  root.innerHTML = `
    <header data-testid="nr-header"></header>
    <div class="lab-page-wrap" data-nr-surface="margin">
      <div data-testid="continuous-reader"><div class="continuous-reader-paper"></div></div>
    </div>
    <div class="nr-front is-sheet"><div class="nr-front-sheet">Frankenstein</div></div>`
  document.body.append(root)
  const html = document.documentElement
  html.setAttribute('data-nr-scroll-flight', '1')
  html.setAttribute('data-nr-book-opening', '1')
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  const animate = HTMLElement.prototype.animate
  const tracks = new Map<HTMLElement, Keyframe[]>()
  HTMLElement.prototype.animate = function (frames) {
    tracks.set(this, frames as Keyframe[])
    return { pause() {}, cancel() {} } as Animation
  }
  let mode: ReturnType<typeof mountScrollMode> | undefined
  try {
    mode = mountScrollMode(root, {
      arrive: 'unroll', colour: '#21362a', bookStart: () => true, bookEnd: () => false, nextTitle: () => null,
    })
    for (const selector of ['.nr-front.is-sheet', '.lab-page-wrap']) {
      const printed = root.querySelector<HTMLElement>(selector)!
      expect(printed.style.transform).toBe('')
      expect(tracks.has(printed)).toBe(false)
    }
    const curtain = tracks.get(root.querySelector<HTMLElement>('.nr-scroll-curtain')!)!
    const roller = tracks.get(root.querySelector<HTMLElement>('.nr-roller.is-unroll')!)!
    expect(curtain.length).toBeGreaterThan(60)
    expect(roller.length).toBe(curtain.length)
    for (const [i, frame] of curtain.entries()) {
      expect(String(roller[i].transform).split(' ')[0]).toBe(frame.transform)
    }
    expect(curtain[0].transform).not.toBe(curtain[curtain.length - 1].transform)
  } finally {
    mode?.destroy()
    html.removeAttribute('data-nr-scroll-flight')
    html.removeAttribute('data-nr-book-opening')
    root.remove()
    if (animate) HTMLElement.prototype.animate = animate
    else Reflect.deleteProperty(HTMLElement.prototype, 'animate')
    vi.unstubAllGlobals()
  }
})
