// @vitest-environment jsdom
/**
 * The phone's opening in the DOM (step 6): PhoneView builds and sets exactly what the reference's `S.phonemorph.frame`
 * sets, at 60 timestamps across the opening. The reference (docs/design/leather-book-2026-12-11/delight/delight.js) is
 * evaluated as it is (only `export` and `import.meta` rewritten), and its `frame` is run on a second PhoneView's
 * elements; both roots' outerHTML must be equal, and the shelf, card and patch must get the same values. The face swap
 * (WebKit) is the one addition and is switched off for the comparison, then checked on its own.
 */
import fs from 'node:fs'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import * as M from './motion'
import { PhoneView } from './phoneView'

const REF = path.resolve(__dirname, '../../../../../docs/design/leather-book-2026-12-11/delight/delight.js')
type Ref = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
let R: Ref

beforeAll(() => {
  let src = fs.readFileSync(REF, 'utf8')
  src = src.replace('export async function init', 'async function init').replace(/import\.meta\.url/g, '"http://ref/delight/delight.js"')
  src += '\n;return { S, set: (k, g, f, c) => { K = k; G = g; fx = f; cursorEl = c } }'
  R = new Function(src)() as Ref
  Object.defineProperty(window, 'innerWidth', { value: 390, configurable: true })
  Object.defineProperty(window, 'innerHeight', { value: 844, configurable: true })
  document.body.innerHTML = '<div id="book"></div><div id="foot"></div>'
  const G = M.bookGeom({ x: 24 - (390 - 42), y: 62, w: (390 - 42) * 2, h: 844 - 116 }, true)
  const cursorEl = document.createElement('div')
  R.set({ book: document.getElementById('book'), foot: document.getElementById('foot'), q: new URLSearchParams() }, { ...G }, document.createElement('div'), cursorEl)
})

describe('PhoneView = the reference S.phonemorph, 60 timestamps', () => {
  const A = { x: 20.2 + 2 * 116.1, y: 594.9, w: 106.25, h: 159.4 }
  const make = (swapFaces: boolean) => {
    const rec = { filter: '', opacity: -1, patch: null as boolean | null }
    const card = document.createElement('canvas')
    const view = new PhoneView({ A, W: 390, H: 844, leatherBottom: '#233127', endpaper: 'data:,x', paintCover: () => {}, dpr: 1, card, swapFaces,
      shelf: (filter, opacity) => { rec.filter = filter; rec.opacity = opacity }, patch: (shown) => { rec.patch = shown } })
    return { view, rec, card }
  }

  it('sets the same DOM, shelf, card and patch as the reference frame', () => {
    const mine = make(false), theirs = make(false)
    const layer = document.createElement('div'), patch = document.createElement('div')
    const v = theirs.view
    const self: Ref = { A, R: v.R, root: v.root, sh: v.sh, sheet: v.sheet, inner: v.inner, cast: v.cast, bk: v.bk, fore: v.fore, board: v.board,
      cv: v.cv, dk: v.dk, back: v.back, bdk: v.bdk, card: theirs.card, layer, patch, drawCoverAt: (w: number, h: number) => v.drawCoverAt(w, h) }
    const times = Array.from({ length: 60 }, (_, i) => (M.PHONE_DUR * i) / 59)
    for (const t of [...times, 519, 520, 1449, 1450, 2450, 3449, 3450, 3549, 3550]) {
      R.S.phonemorph.frame.call(self, t)
      mine.view.frame(t)
      expect(mine.view.root.outerHTML, `root @${t}`).toBe(v.root.outerHTML)
      expect(mine.card.getAttribute('style'), `card @${t}`).toBe(theirs.card.getAttribute('style'))
      expect(mine.rec.filter, `shelf filter @${t}`).toBe(layer.style.filter)
      if (mine.view.root.style.display !== 'none') expect(String(mine.rec.opacity), `shelf opacity @${t}`).toBe(layer.style.opacity)
      if (layer.style.display !== 'none' && mine.view.root.style.display !== 'none') expect(mine.rec.patch, `patch @${t}`).toBe(patch.style.display !== 'none')
    }
  })

  it('fills a narrow desktop title leaf with uniformly scaled paper right through the zoom', () => {
    const W = 800, H = 900
    const view = new PhoneView({ A, W, H, fillTitle: true, leatherBottom: '#233127', endpaper: 'data:,x', paintCover: () => {} })
    for (const t of [1650, 2450, 2650, 2800, 3100, 3450]) {
      view.frame(t)
      const { sheet } = M.phoneFrame(t, A, W, H)
      const scale = Number(/scale\(([^)]+)\)/.exec(view.inner.style.transform)?.[1])
      const shift = Number(/translateX\(([-.0-9]+)px/.exec(view.inner.style.transform)?.[1] ?? 0)
      expect(scale * H).toBeCloseTo(sheet.h, 2)
      expect(shift + W * scale / 2).toBeCloseTo(sheet.w / 2, 2)
    }
  })

  it('swaps the board faces at edge-on, as NrLeafCurl does for WebKit', () => {
    const { view } = make(true)
    for (const t of Array.from({ length: 60 }, (_, i) => 520 + (3380 * i) / 59)) {
      view.frame(t)
      const back = M.phoneFrame(t, A, 390, 844).ang < -90
      expect(view.cv.style.visibility).toBe(back ? 'hidden' : 'visible')
      expect(view.dk.style.visibility).toBe(back ? 'hidden' : 'visible')
      expect(view.back.style.visibility).toBe(back ? 'visible' : 'hidden')
      expect(view.bdk.style.visibility).toBe(back ? 'visible' : 'hidden')
    }
  })
})
