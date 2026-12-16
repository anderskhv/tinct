// @vitest-environment jsdom
/**
 * Motion parity (CODER-PROMPT "Proof" 2): every ported timeline against the design reference's own functions, at 60
 * timestamps across each animation, with the same page box, equal to 1e-6. The reference is the approved design file
 * `docs/design/leather-book-2026-12-11/delight/delight.js`, evaluated here as it is (only `export` and `import.meta`
 * are rewritten so it runs as a function), with its studies' DOM replaced by recording stubs.
 */
import fs from 'node:fs'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import * as M from './motion'
import { FlyingBook, LeafView } from './leafView'

const REF = path.resolve(__dirname, '../../../../../docs/design/leather-book-2026-12-11/delight/delight.js')
type Ref = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
let R: Ref
const TOL = 1e-6
const close = (a: number, b: number, what: string) => { if (!(Math.abs(a - b) <= TOL)) throw new Error(`${what}: ${a} ≠ ${b}`) }
const times = (dur: number) => Array.from({ length: 60 }, (_, i) => (dur * i) / 59)
const num = (s: string | undefined | null) => (s == null || s === '' ? NaN : parseFloat(String(s)))
const stub = () => ({ style: {} as Record<string, string>, classList: { toggle() {}, add() {}, contains: () => false } })
const setWindow = (w: number, h: number) => {
  Object.defineProperty(window, 'innerWidth', { value: w, configurable: true })
  Object.defineProperty(window, 'innerHeight', { value: h, configurable: true })
}

// The page box the reference reads at 1440 × 900 (index.html: 66 px down, H − 108 high, W − 128 wide).
const DESK = { x: 64, y: 66, w: 1440 - 128, h: 900 - 108 }

beforeAll(() => {
  let src = fs.readFileSync(REF, 'utf8')
  src = src.replace('export async function init', 'async function init').replace(/import\.meta\.url/g, '"http://ref/delight/delight.js"')
  src += '\n;return { S, E, EMPH, bezier, clamp, lerp, seg, pageBend, turnPhi, rigidPhi, scrollGeo, Leaf, QUIET, D, cardRect, set: (k, g, f, c) => { K = k; G = g; fx = f; cursorEl = c }, setScroll: (e) => { scrollEl = e }, setStart: (v) => { start = v } }'
  R = new Function(src)() as Ref
  document.body.innerHTML = '<div class="bar"></div><div id="where"></div><div id="book"><div class="page l"></div><div class="page r"></div></div><div id="foot"></div>'
})

function useDesk() {
  setWindow(1440, 900)
  const book = document.getElementById('book') as HTMLElement
  const fx = document.createElement('div'); document.body.append(fx)
  const G = M.bookGeom(DESK)
  R.setStart({ l: '', r: '', where: '' })
  R.set({ book, foot: document.getElementById('foot'), canvas: null, cover: { value: '#2a3a2f,#1f2c23' }, q: new URLSearchParams() }, { ...G }, fx, document.createElement('div'))
  return { G, book, fx }
}

describe('leather book motion = the reference (delight.js), 60 timestamps each, 1e-6', () => {
  it('easing curves and the leaf bend', () => {
    for (const k of ['inOut', 'out', 'turn', 'back', 'in'] as const) for (const x of times(1)) close(M.E[k](x), R.E[k](x), `E.${k}(${x})`)
    for (const x of times(1)) {
      close(M.EMPH(x), R.EMPH(x), 'EMPH'); close(M.pageBend(x), R.pageBend(x), 'pageBend')
      const w = 640, a = M.turnPhi(x, w), b = R.turnPhi(x, w)
      for (const u of [0, 37, 211, 400, 640]) close(a(u), b(u), `turnPhi(${x})(${u})`)
      close(M.rigidPhi(x)(0), R.rigidPhi(x)(0), 'rigidPhi')
      close(M.turnPhi(x, w, M.E.inOut, .7)(300), R.turnPhi(x, w, R.E.inOut, .7)(300), 'turnPhi inOut .7')
    }
  })

  it('the leaf: strips, perspective, light and cast shadow (Leaf.set)', () => {
    const { G, fx } = useDesk()
    for (const [w, top, n, dir] of [[G.W / 2 - 20, 0, 44, 1], [G.W / 2 + G.ov.r, -G.ov.t, 24, 1], [G.W / 2 + G.ov.r, -G.ov.t, 24, -1]] as const) {
      const leaf = new R.Leaf({ w, h: G.H, top, front: document.createElement('div'), back: document.createElement('div'), n, dir, parent: fx })
      for (const p of times(1)) {
        for (const shift of [0, -G.W / 8]) {
          leaf.shift(shift)
          const phi = M.turnPhi(p, w)
          leaf.set(R.turnPhi(p, w))
          const mine = M.leafStrips(phi, { n, du: w / n, dir, ox: G.L + G.mid + shift, oy: G.T + top, innerWidth: 1440, innerHeight: 900, W: G.W, castShadow: true })
          leaf.strips.forEach((st: Ref, i: number) => {
            const m = /translate\(([-\d.e]+)px,\s*([-\d.e]+)px\) scale\(([-\d.e]+),\s*([-\d.e]+)\)/.exec(st.s.style.transform)!
            const s = mine.strips[i]
            close(+m[1], s.x, `strip ${i} x`); close(+m[2], s.y, `strip ${i} y`); close(+m[3], s.sx, `strip ${i} sx`); close(+m[4], s.f, `strip ${i} f`)
            close(num(st.s.style.width), s.width, `strip ${i} width`)
            close(num(/brightness\(([\d.]+)\)/.exec(st.s.style.filter)![1]), s.tone, `strip ${i} tone`)
            expect(st.fr.style.visibility === 'visible').toBe(s.front)
          })
          const sh = leaf.shadow.style
          close(num(sh.opacity), mine.shadow.opacity, 'shadow opacity')
          if (mine.shadow.opacity) { close(num(sh.left), mine.shadow.left!, 'shadow left'); close(num(sh.width), mine.shadow.width!, 'shadow width') }
        }
      }
      leaf.remove()
    }
  })

  it('the leaf in the page: LeafView builds and sets the very DOM the reference Leaf does (step 4b)', () => {
    const { G, fx } = useDesk()
    const face = (c: string) => { const f = document.createElement('div'); f.className = 'face'; f.style.cssText = `width:10px;height:10px;background:${c}`; return f }
    for (const [w, top, n, dir, cast] of [[G.W / 2 - 20, 0, 44, 1, true], [G.W / 2 + G.ov.r, -G.ov.t, 24, 1, false], [G.W / 2 + G.ov.r, -G.ov.t, 24, -1, false]] as const) {
      const ref = new R.Leaf({ w, h: G.H, top, front: face('red'), back: face('blue'), n, dir, castShadow: cast, parent: fx })
      const mine = new LeafView({ G, w, h: G.H, top, front: face('red'), back: face('blue'), n, dir, castShadow: cast, parent: fx, view: () => ({ width: 1440, height: 900 }) })
      expect(mine.root.outerHTML).toBe(ref.root.outerHTML)
      for (const p of times(1)) {
        for (const shift of [0, -G.W / 8]) {
          ref.shift(shift); mine.shift(shift)
          ref.set(R.turnPhi(p, w)); mine.set(M.turnPhi(p, w))
          expect(mine.root.outerHTML, `turn ${p} shift ${shift}`).toBe(ref.root.outerHTML)
          ref.set(R.rigidPhi(p)); mine.set(M.rigidPhi(p))
          expect(mine.root.outerHTML, `rigid ${p} shift ${shift}`).toBe(ref.root.outerHTML)
        }
      }
      ref.remove(); mine.remove()
    }
  }, 60_000)

  it('the flying book: FlyingBook.place sets the very styles S.fromlib.place does (step 4b)', () => {
    const { G } = useDesk()
    // a canvas context that takes every call (jsdom has none): the cover's pixels are the cover-parity script's
    const ctx: any = new Proxy(function () {}, { get: (_t, k) => (k === 'canvas' ? null : ctx), apply: () => ctx, set: () => true }) // eslint-disable-line @typescript-eslint/no-explicit-any
    const proto = HTMLCanvasElement.prototype as unknown as { getContext: unknown }
    const real = proto.getContext
    proto.getContext = () => ctx
    const g = globalThis as unknown as { DOMMatrix?: unknown }
    const realMatrix = g.DOMMatrix
    g.DOMMatrix ??= class { scale() { return this } }
    try {
      const A = R.cardRect(2), B = M.closedBookRect(G)
      const refSelf: Ref = { style: 'leather', wrap: document.createElement('div'), bk: document.createElement('div'), front: document.createElement('canvas'), fore: document.createElement('div') }
      refSelf.bk.append(refSelf.fore, refSelf.front); refSelf.wrap.append(refSelf.bk)
      const mine = new FlyingBook(document.body, () => {}, '#1f2c23')
      for (const t of times(M.FROMLIB_DUR.after)) {
        const f = M.flightFrame(t, A, B)
        if (!f.fly) continue
        R.S.fromlib.place.call(refSelf, f.R, f.rot, f.sc, f.shadow)
        mine.place(f.R, f.rot, f.sc, f.shadow, f.brightness, 1)
        for (const k of ['perspectiveOrigin', 'filter'] as const) expect(mine.wrap.style[k], `wrap.${k} @${t}`).toBe(refSelf.wrap.style[k])
        expect(mine.bk.style.cssText, `book @${t}`).toBe(refSelf.bk.style.cssText)
        expect(mine.front.style.filter, `front @${t}`).toBe(refSelf.front.style.filter)
        expect(mine.fore.style.cssText, `fore @${t}`).toBe(refSelf.fore.style.cssText)
      }
      mine.remove()
    } finally { proto.getContext = real; g.DOMMatrix = realMatrix }
  })

  it('Book: the board swings open, the flyleaf turns (S.open, after and return)', () => {
    const { G, book } = useDesk()
    for (const variant of ['after', 'return'] as const) {
      const rec: Ref = { cover: null as number | null, fly: null as ((u: number) => number) | null }
      const self = {
        v: variant, ret: variant === 'return',
        cover: { root: stub(), shiftX: 0, set(phi: (u: number) => number) { rec.cover = phi(0) } },
        paste: stub(), fly: { root: stub(), w: 600, set(phi: (u: number) => number) { rec.fly = phi } },
      }
      for (const t of times(M.OPEN_DUR)) {
        rec.cover = null; rec.fly = null
        R.S.open.frame.call(self, t)
        const f = M.openFrame(t, G, variant, 600)
        close(num(book.style.translate), f.shift, `open ${variant} shift @${t}`)
        expect(self.cover.root.style.display === 'none', `board @${t}`).toBe(!f.boardShown)
        close(rec.cover!, f.board, `board angle @${t}`)
        expect(document.getElementById('foot')!.style.visibility !== 'hidden', `foot @${t}`).toBe(f.footShown)
        if (variant === 'after') {
          expect(self.paste.style.display !== 'none', `paste @${t}`).toBe(f.pasteShown)
          expect(self.fly.root.style.display !== 'none', `fly @${t}`).toBe(f.flyShown)
          if (f.fly) for (const u of [0, 150, 300, 600]) close(rec.fly!(u), f.fly(u), `flyleaf phi @${t}`)
          const tab = document.querySelector('.turntab') as HTMLElement
          close(num(tab.style.opacity), Number(f.tab.toFixed(3)), `tab @${t}`)
          expect(tab.classList.contains('hot')).toBe(f.tabHot)
        }
      }
    }
  })

  it('the flight from the shelf (S.fromlib after): lift, arc, turn, shelf, landing', () => {
    const { G } = useDesk()
    const A = R.cardRect(2), B = M.closedBookRect(G)
    const rec: Ref = {}
    const openCalls: number[] = []
    const realOpen = R.S.open.frame
    R.S.open.frame = (t: number) => { openCalls.push(t) }
    const self = { A, B, v: 'after', layer: stub(), hole: stub(), card: stub(), wrap: stub(),
      place(Rr: M.Rect, rot: number, sc: number, shadow: number) { Object.assign(rec, { R: Rr, rot, sc, shadow }) } }
    try {
      for (const t of times(M.FROMLIB_DUR.after)) {
        delete rec.R; openCalls.length = 0
        R.S.fromlib.frame.call(self, t)
        const f = M.flightFrame(t, A, B)
        expect(self.layer.style.filter).toBe(`brightness(${f.shelf.brightness}) blur(${f.shelf.blur.toFixed(2)}px)`)
        close(num(self.layer.style.opacity), f.shelf.opacity, `shelf opacity @${t}`)
        close(num((document.querySelector('.bar') as HTMLElement).style.opacity), f.bar, `bar @${t}`)
        expect(self.wrap.style.display !== 'none', `fly @${t}`).toBe(f.fly)
        if (f.fly) {
          for (const k of ['x', 'y', 'w', 'h'] as const) close(rec.R[k], f.R[k], `R.${k} @${t}`)
          close(rec.rot, f.rot, `rot @${t}`); close(rec.sc, f.sc, `sc @${t}`); close(rec.shadow, f.shadow, `shadow @${t}`)
          close(num(self.wrap.style.opacity), f.wrapOpacity, `wrap opacity @${t}`)
        }
        close(openCalls[0], f.openT, `open time @${t}`)
      }
    } finally { R.S.open.frame = realOpen }
  })

  it('the turn tab rules (S.turntab)', () => {
    useDesk()
    const self = R.S.turntab
    self.setup()
    for (const t of times(self.dur)) {
      self.frame(t)
      const f = M.turnTabFrame(t), tab = document.querySelector('.turntab') as HTMLElement
      close(num(tab.style.opacity), Number(f.opacity.toFixed(3)), `tab @${t}`)
      expect(tab.classList.contains('hot')).toBe(f.hot)
    }
  })

  it('the phone opens the book and goes into the page (S.phonemorph)', () => {
    setWindow(390, 844)
    const G = M.bookGeom({ x: 24 - (390 - 42), y: 62, w: (390 - 42) * 2, h: 844 - 116 }, true)
    R.set({ book: document.getElementById('book'), foot: document.getElementById('foot'), q: new URLSearchParams() }, { ...G }, document.createElement('div'), document.createElement('div'))
    const A = { x: 20.2 + 2 * 116.1, y: 594.9, w: 106.25, h: 159.4 }
    const els = ['root', 'bk', 'board', 'dk', 'back', 'bdk', 'sh', 'sheet', 'inner', 'cast', 'patch', 'fore', 'layer', 'card', 'cv']
    const self: Ref = { A, R: M.phoneBookRect(A, 390, 844), drawCoverAt() {} }
    for (const e of els) self[e] = stub()
    for (const t of times(M.PHONE_DUR)) {
      R.S.phonemorph.frame.call(self, t)
      const f = M.phoneFrame(t, A, 390, 844)
      expect(self.card.style.transform).toBe(`scale(${1 - .03 * f.tap})`)
      expect(self.layer.style.filter).toBe(`brightness(${f.shelf.brightness.toFixed(3)}) blur(${f.shelf.blur.toFixed(2)}px)`)
      expect(self.root.style.display === 'none').toBe(!f.shown)
      if (!f.shown) continue
      for (const [k, v] of [['left', f.box.x], ['top', f.box.y], ['width', f.box.w], ['height', f.box.h]] as const) close(num(self.bk.style[k]), v, `bk ${k} @${t}`)
      expect(self.bk.style.transform).toBe(`rotateY(${f.tilt}deg) scale(${f.sc})`)
      expect(self.board.style.transform).toBe(`rotateY(${f.ang}deg)`)
      expect(self.root.style.perspectiveOrigin).toBe(`${f.perspectiveOrigin[0]}px ${f.perspectiveOrigin[1]}px`)
      close(num(self.dk.style.opacity), f.dark, `dark @${t}`); close(num(self.bdk.style.opacity), f.backDark, `back dark @${t}`)
      close(num(self.fore.style.width), f.fore, `fore @${t}`)
      expect(self.sheet.style.display === 'none').toBe(!f.sheetShown)
      for (const [k, v] of [['left', f.sheet.x], ['top', f.sheet.y], ['width', f.sheet.w], ['height', f.sheet.h], ['borderRadius', f.radius]] as const) close(num(self.sheet.style[k]), v, `sheet ${k} @${t}`)
      expect(self.inner.style.transform).toBe(`scale(${f.inner.toFixed(4)})`)
      close(num(self.cast.style.opacity), f.cast, `cast @${t}`)
      expect(self.patch.style.display === 'none').toBe(!f.patch)
      close(num(self.layer.style.opacity), f.shelf.opacity, `shelf @${t}`)
    }
  })

  it('Scroll: the book tips into the roller and the sheet unrolls (S.fromlib.scrollFrame), reading and the chapter end', () => {
    setWindow(1440, 900)
    useDesk()
    const root = document.createElement('div')
    root.innerHTML = '<div class="sheet"><div class="paperview"><div class="content"><div class="end"></div></div></div><div class="curl t"></div><div class="curl b"></div></div><div class="roller top"><div class="grain"></div></div><div class="roller bottom"><div class="grain"></div></div><aside class="notes"></aside><div class="modes"></div><div class="next"></div>'
    document.body.append(root)
    const pv = root.querySelector('.paperview') as HTMLElement
    let scrollTop = 0
    Object.defineProperty(pv, 'scrollTop', { get: () => scrollTop, set: (v) => { scrollTop = v }, configurable: true })
    R.setScroll(root)
    const g = M.scrollGeo(1440, 900)
    expect(R.scrollGeo()).toEqual(g)
    const A = R.cardRect(2), rec: Ref = {}
    const self = { A, wrap: stub(), bk: stub(), place(Rr: M.Rect, rot: number, sc: number, shadow: number) { Object.assign(rec, { R: Rr, rot, sc, shadow }) } }
    const [rt, rb] = root.querySelectorAll<HTMLElement>('.roller')
    for (const t of times(3600)) {
      delete rec.R
      const lift = R.E.out(R.seg(t, 500, 640)), p = R.seg(t, 620, 1520)
      R.S.fromlib.scrollFrame.call(self, t, lift, p, R.E.inOut(p), Math.sin(Math.PI * p))
      const f = M.scrollOpenFrame(t, A, g, 900)
      expect(self.wrap.style.display === 'none').toBe(!f.fly)
      if (f.fly) { for (const k of ['x', 'y', 'w', 'h'] as const) close(rec.R[k], f.R![k], `R.${k} @${t}`); close(rec.rot, f.rot, 'rot'); close(rec.sc, f.sc, 'sc'); close(rec.shadow, f.shadow, 'shadow') }
      close(num(rt.style.opacity), f.rollers, `rollers @${t}`)
      expect(rt.style.transform).toBe(`scaleX(${f.scaleX.toFixed(4)})`)
      expect((root.querySelector('.sheet') as HTMLElement).style.transform).toBe(`scaleX(${f.sheetScaleX.toFixed(4)})`)
      close(num(rb.style.top), f.lowerY, `lower roller @${t}`)
      close(num((rb.querySelector('.grain') as HTMLElement).style.backgroundPositionY), f.lowerGrainY, `grain @${t}`)
      close(num((root.querySelector('.notes') as HTMLElement).style.opacity), f.notes, `notes @${t}`)
      close(num((document.querySelector('.bar') as HTMLElement).style.opacity), f.bar, `bar @${t}`)
    }
    for (const t of times(R.S.scrollread.dur)) {
      R.S.scrollread.frame(t)
      const f = M.scrollReadFrame(t)
      close(scrollTop, f.y, `scroll y @${t}`)
      close(num((document.querySelector('.bar') as HTMLElement).style.opacity), f.bar, `read bar @${t}`)
      close(num((root.querySelector('.modes') as HTMLElement).style.opacity), f.modes, `modes @${t}`)
      expect((document.querySelector('.bar') as HTMLElement).style.transform).toBe(`translateY(${f.lift.toFixed(2)}px)`)
    }
    R.S.scrollend.max = 5000
    for (const t of times(R.S.scrollend.dur)) { R.S.scrollend.frame(t); close(scrollTop, M.scrollEndFrame(t, 5000), `end y @${t}`) }
  })
})
