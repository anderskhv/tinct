/** The press that just ended turned the page: its click is not also a press of what lies under it. A new press is its own. */
export function swallowClick() {
  const swallow = (click: Event) => { click.preventDefault(); click.stopPropagation(); done() }
  const done = () => {
    window.clearTimeout(timer)
    document.removeEventListener('click', swallow, true)
    window.removeEventListener('pointerdown', done, true)
  }
  const timer = window.setTimeout(done, 350)
  document.addEventListener('click', swallow, true)
  window.addEventListener('pointerdown', done, true)
}
