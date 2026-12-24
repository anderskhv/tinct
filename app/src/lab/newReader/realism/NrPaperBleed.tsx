import { useLayoutEffect, useState } from 'react'
import { restLabViewportAt } from '../../labChrome'

/**
 * Paper behind Safari's bars (Anders, 24 Dec 2026: "the texture doesnt go all the way to the top and bottom of the
 * browser window"; version 3 of the scratch page, tried on his iPhone). Safari shows the document, not fixed layers,
 * through its bars. So the document is a sheet a little taller than the window at both ends, and rests scrolled by the
 * part above. The reader's own parts are fixed to the window: none is measured from the document, so neither the page
 * layout nor the place knows of it.
 *
 * On in Safari on an iPhone, where he read with it before it was released (24 Dec 2026). Nowhere else is anything seen
 * behind the bars, and a document that can scroll would only let them move. `?paper=0` turns it off on a device,
 * `?paper=1` on; Safari's moving bars have cost readers their place before (src/index.css, body).
 */
const KEY = 'tinct:paper-bleed'
/** The paper above the window, px (realism/styles.css holds the same figure). */
export const PAPER_REST = 120

/** Safari itself on an iPhone: not another browser or an app's own window there, nor Tinct opened from the home screen. */
export function iPhoneSafari(agent = navigator.userAgent, standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true): boolean {
  return !standalone && /iPhone/.test(agent) && /Version\/[\d.]+ .*Safari\//.test(agent) && !/CriOS|FxiOS|EdgiOS|OPT\/|GSA\//.test(agent)
}

function wanted(): boolean {
  try {
    if (document.documentElement.dataset.eink === 'true') return false
    const asked = new URL(window.location.href).searchParams.get('paper')
    if (asked === '1' || asked === '0') window.localStorage.setItem(KEY, asked)
    const set = window.localStorage.getItem(KEY)
    return set === '1' || (set !== '0' && iPhoneSafari())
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
  return null
}
