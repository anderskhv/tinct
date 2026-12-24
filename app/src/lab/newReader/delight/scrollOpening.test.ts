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

it('offers the next biblical book once at the last roller and delegates to chapter navigation', () => {
  const root = document.createElement('div')
  root.innerHTML = `<div class="lab-page-wrap" data-nr-surface="margin">
    <div data-testid="continuous-reader"><div class="continuous-reader-paper">
      <div class="book-scroll-chapter" data-book-scroll-chapter="1119">
        <section class="nr-end"><button data-testid="nr-chapter-end-next">Next chapter</button></section>
      </div>
    </div></div></div>`
  document.body.append(root)
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  const next = vi.fn()
  root.querySelector('button')!.addEventListener('click', next)
  let mode: ReturnType<typeof mountScrollMode> | undefined
  try {
    mode = mountScrollMode(root, {
      arrive: 'none', colour: '#21362a', bookStart: () => false, bookEnd: () => false,
      nextTitle: () => null, nextBook: n => n === 1119 ? '1 Timothy' : null,
    })
    mode.relayout()
    mode.relayout()
    const preview = root.querySelectorAll<HTMLButtonElement>('button.nr-scroll-next')
    expect(preview).toHaveLength(1)
    expect(preview[0].textContent).toContain('1 Timothy')
    expect(next).not.toHaveBeenCalled()
    preview[0].click()
    expect(next).toHaveBeenCalledOnce()
    root.querySelector<HTMLElement>('.book-scroll-chapter')!.dataset.bookScrollChapter = '1118'
    mode.relayout()
    expect(root.querySelector('.nr-scroll-next')).toBeNull()
  } finally {
    mode?.destroy()
    vi.unstubAllGlobals()
    root.remove()
  }
})
