import { useLayoutEffect, useState } from 'react'
import { restLabViewportAt } from '../../labChrome'

/**
 * Paper behind Safari's bars (Anders, 24 Dec 2026: "the texture doesnt go all the way to the top and bottom of the
 * browser window"; version 3 of the scratch page, tried on his iPhone). Safari shows the document, not fixed layers,
 * through its bars. So the document is a sheet a little taller than the window at both ends, and rests scrolled by the
 * part above. The reader's own parts are fixed to the window: none is measured from the document, so neither the page
 * layout nor the place knows of it.
 *
 * Switched on per device with `?paper=1` (off: `?paper=0`) until it has been read with on an iPhone: Safari's moving
 * bars have cost readers their place before (src/index.css, body).
 */
const KEY = 'tinct:paper-bleed'
/** The paper above the window, px (realism/styles.css holds the same figure). */
export const PAPER_REST = 120

function wanted(): boolean {
  try {
    const asked = new URL(window.location.href).searchParams.get('paper')
    if (asked === '1' || asked === '0') window.localStorage.setItem(KEY, asked)
    return window.localStorage.getItem(KEY) === '1' && document.documentElement.dataset.eink !== 'true'
  } catch { return false }
}

export function NrPaperBleed() {
  const [on] = useState(wanted)
  useLayoutEffect(() => {
    if (!on) return
    const root = document.documentElement, before = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    root.setAttribute('data-nr-bleed', '')
    const release = restLabViewportAt(PAPER_REST)
    return () => { root.removeAttribute('data-nr-bleed'); window.history.scrollRestoration = before; release() }
  }, [on])
  return on ? <div className="nr-bleed" aria-hidden="true" /> : null
}
