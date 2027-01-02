/**
 * The book on the table, drawn in three dimensions (Anders, 30 Dec 2026). It knows nothing of the reader: it is given
 * pictures of the pages and where the book is to stand, and says where a spot of a page is seen (`glass`).
 *
 * One cross-section (shape.ts) shapes the pages, the block and a leaf on its way; one lamp or window with a size lights
 * them (glsl.ts). Tilting moves the eye, not the book, which stays on its table. Nothing is drawn while nothing moves.
 */
import {
  BufferAttribute, BufferGeometry, Color, CylinderGeometry, DataTexture, DepthTexture, DoubleSide, DynamicDrawUsage, ExtrudeGeometry, BackSide, CanvasTexture, FrontSide, LinearMipmapLinearFilter, LinearSRGBColorSpace,
  Matrix3, Matrix4, Mesh, NearestFilter, PerspectiveCamera, PlaneGeometry, RepeatWrapping, Scene, ShaderMaterial, Shape, Sphere, Texture, TextureLoader,
  SRGBColorSpace, UnsignedIntType, Vector2, Vector3, Vector4, WebGLRenderTarget, WebGLRenderer, type IUniform, type Side,
} from 'three'
import { SOFTWARE_RENDERER } from './software'
import { DEPTH_FRAG, DEPTH_VERT, FRAG, VERT } from './glsl'
import { paperSheet } from './paper'
import { LAY, NS, S, Section, USUAL, openSky, type Line } from './shape'
// Not imports: a picture the reader imports as well would become a file of its own for every reader.
const paperGrain = new URL('../realism/paper-grain-white.webp', import.meta.url).href, warmGrain = new URL('../realism/paper-grain-warm.webp', import.meta.url).href
const leatherGrain = new URL('../realism/leather-grain.webp', import.meta.url).href

export const TABLES = ['linen', 'oak', 'walnut', 'marble', 'slate'] as const
export type Table = typeof TABLES[number]
export type Light = 'window' | 'lamp'
/** Degrees: below 0 the head of the book leans away from you, above it comes toward you. */
export const TILT = [-24, 16] as const
/** The lean a book is first seen with (book3dSettings.ts, `tilt`). */
const REST = 3
/** Degrees: below 0 you look from the left, above from the right. */
export const TURN = [-22, 22] as const
export const MAX_ZOOM = 4
/**
 * Where a page's edge comes up under the pointer: the share of its width from the fold where the paper begins to rise
 * (glsl.ts, PRESS). The whole leaf once turned by 2% of its turn here, as a board would (item 5, 1 Jan 2027).
 */
const LIFT_FROM = 0.7
/**
 * A pressed edge peels: it comes this much further up than one the pointer only rests at (1), at this rate a second,
 * and is a frame's worth on its way in the frame the press is first drawn in (Folio's edge peels at pointer down, 1 Jan
 * 2027; ours waited for the click).
 */
const PEEL = 2.4, PEEL_RATE = 20

export interface Box { left: number; top: number; right: number; bottom: number }
/** A leaf on its way. `share`: 0…1 of its turn, asked for every frame; null once nobody holds it any more. */
export interface Flight { front: Texture; back: Texture; forward: boolean; skew: number; share: () => { p: number; held: boolean } | 'over' | 'back' | null; /** Whether it ends turned over: a leaf let go may be on its way back. */ ends: () => boolean; landed: (over: boolean) => void; /** What the voice has said of the page it is taken from. */ voice?: Record<string, number | Vector4> }
/** A leaf's edge as the pointer had taken it up: it is let down over the first part of the turn, as the turn takes over. */
interface Press { y: number; far: number; v: number }
interface Leaf extends Flight { from: number; t: number; lead: number; lv: number; free: number | null; p: number; pace: number; press: Press | null }

interface Lit { lamp: number[]; key: number[]; sky: number[]; size: number; pane: number; fall: number }
const LIGHTS: Record<Light, Lit & { span: number }> = {
  window: { lamp: [-56, 42, 72], key: [0.752, 0.734, 0.700], sky: [0.350, 0.353, 0.360], size: 7, pane: 0.36, fall: 0.34, span: 62 },
  lamp: { lamp: [-19, 17, 34], key: [0.92, 0.75, 0.54], sky: [0.15, 0.125, 0.108], size: 3.8, pane: 0, fall: 1, span: 30 },
}
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
const linear = (color: string) => { const c = new Color(color); return new Vector3(c.r, c.g, c.b) }

const FOV = 25, TANF = Math.tan((FOV * Math.PI) / 360)
/** The page's height, in the book's own cm. */
const H = 22
const BOARD = 0.24, RIM = 0.2, JOINT = 0.55, LAPTOP_PAGE = 700
const VS = [0, 0.05, 0.16, 0.5, 0.84, 0.95, 1]
/** A leaf's rows up the page: close enough that an edge taken up under the pointer bends smoothly (glsl.ts, PRESS). */
const VL = Array.from({ length: 21 }, (_, r) => r / 20), MID = VL.indexOf(0.5)
const AIRBORNE = 4
/** Safari (WebKit): the drawing buffer keeps one size while the book moves. */
const STEADY = typeof navigator !== 'undefined' && /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg|Android/.test(navigator.userAgent)

export type Stage = ReturnType<typeof createStage>

export function createStage(canvas: HTMLCanvasElement, tell: { moved: () => void; furled: (top: number, foot: number) => void; lost: (error?: unknown) => void; calm: boolean; anyway: boolean }) {
  // The table fills the window, so nothing behind it shows: an opaque canvas (three.js always asks for a see-through one).
  const context = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: !tell.anyway, alpha: false, antialias: true, depth: true, stencil: false, powerPreference: 'high-performance' })
  if (!context) throw new Error('no WebGL 2')
  // Drawn by the processor, a page takes a second: such a machine keeps the flat book.
  const card = context.getExtension('WEBGL_debug_renderer_info')
  if (!tell.anyway && SOFTWARE_RENDERER.test(String(context.getParameter(card ? card.UNMASKED_RENDERER_WEBGL : context.RENDERER)))) throw new Error('drawn in software')
  const gl = new WebGLRenderer({ canvas, context })
  gl.debug.onShaderError = (context, program) => { throw new Error(`shader: ${context.getProgramInfoLog(program)}`) } // else the pages would be empty, their words unseen
  gl.outputColorSpace = LinearSRGBColorSpace // The shader does it, with the print's own soft shoulder.
  const DPR = Math.min(window.devicePixelRatio || 1, 2)
  const scene = new Scene(), cam = new PerspectiveCamera(FOV, 1, 4, 2400), sun = new PerspectiveCamera(30, 1, 1, 260)
  const SH = Math.min(gl.capabilities.maxTextureSize, 2048)
  const shadow = new WebGLRenderTarget(SH, SH, { depthTexture: new DepthTexture(SH, SH, UnsignedIntType) })
  shadow.depthTexture!.minFilter = shadow.depthTexture!.magFilter = NearestFilter
  // What the lamp sees: a leaf's lifted edge lifts its shadow too (each paper's own uPress, set as it is drawn).
  const depthOnly = new ShaderMaterial({ vertexShader: DEPTH_VERT, fragmentShader: DEPTH_FRAG, side: DoubleSide, colorWrite: false, uniforms: { uPress: { value: new Vector4() }, uLeaf: { value: new Vector4(0, 0, 18, 22) } } })
  const unpressed = new Vector4()
  const u = <T>(value: T): IUniform<T> => ({ value })
  const white = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true
  const loader = new TextureLoader()
  /** Until the picture is here, or if it never comes, an even tone stands for it: without one the page would be black. */
  const grainOf = (src: string, tone = 250) => {
    const t = loader.load(src, () => { t.dispose(); wake() }) // its room on the card was one pixel
    const plain = document.createElement('canvas'), x = plain.getContext('2d')
    plain.width = plain.height = 1
    if (x) { x.fillStyle = `rgb(${tone} ${tone} ${tone})`; x.fillRect(0, 0, 1, 1) }
    if (!t.image) { t.image = plain; t.needsUpdate = true }
    t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; return t
  }
  const paperTile = grainOf(paperGrain); let warmTile: Texture | null = null
  const plainSheet = () => { const c = document.createElement('canvas'), x = c.getContext('2d')!; c.width = c.height = 1; x.fillStyle = '#808080'; x.fillRect(0, 0, 1, 1); return c } // the table does not wait for the paper
  const sheet = new CanvasTexture(paperSheet() ?? plainSheet()); sheet.wrapS = sheet.wrapT = RepeatWrapping; sheet.anisotropy = 8; sheet.minFilter = LinearMipmapLinearFilter
  /** Each leaf is its own part of the paper; its picture says which (`userData.leaf`). */
  const partOf = (v: Vector4, t: Texture) => { const n = (t.userData.leaf as number | undefined) ?? 0; v.set((n * 0.6180339) % 1, (n * 0.7548777) % 1, W, H) }
  const share = {
    uSheet: u<Texture>(sheet),
    uGrain: u<Texture>(paperTile), uTile: u(1), uMean: u(0.982), uTooth: u(7.5), uShadow: u<Texture>(shadow.depthTexture!), uSun: u(new Matrix4()), uLamp: u(new Vector3()), uKey: u(new Vector3()), uSky: u(new Vector3()), uTint: u(new Vector3(1, 1, 1)),
    uTrail: u(new Vector3()), uEye: u(cam.position), uWood: u(new Matrix3()), uWoodEye: u(new Vector3()), uAim: u(new Vector3(0, 0, 1.2)), uSize: u(5), uNear: u(1), uFar: u(200), uTan: u(0.3), uPane: u(0), uSway: u(0), uFall: u(0), uFlick: u(1),
    uBook: u(new Vector3()), uMid: u({ x: 0, y: 0 }), uPitch: u(0), uTable: u(0), uNight: u(0), uWash: u(new Vector4(1, 1, 1, 0)),
  }
  const mat = (kind: string, own: Record<string, IUniform> = {}, side: Side = FrontSide) => new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, defines: { [kind]: 1 }, side,
    uniforms: { ...share, uMap: u(white), uWas: u(white), uFade: u(0), uBack: u(white), uTableA: u(new Vector3(1, 1, 1)), uThrough: u(0), uCoil: u(0), uSaid: u(0), uRead: u(new Vector4()), uFrom: u(new Vector4()), uWordA: u(new Vector4()), uWordB: u(new Vector4()), uRecto: u(1), uFlip: u(0), uLeaf: u(new Vector4()), uPress: u(new Vector4()), ...own } })

  // ---- Geometry that follows the section
  function grid(a: number, b: number, flip = false) {
    const g = new BufferGeometry(), n = a * b, idx: number[] = []
    for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2], ['aO', 1]] as const) g.setAttribute(k, new BufferAttribute(new Float32Array(n * s).fill(k === 'aO' ? 1 : 0), s).setUsage(DynamicDrawUsage))
    for (let i = 0; i < a - 1; i++) for (let j = 0; j < b - 1; j++) { const p = i * b + j, q = p + b; idx.push(...(flip ? [p, p + 1, q, p + 1, q + 1, q] : [p, q, p + 1, p + 1, q, q + 1])) }
    g.setIndex(idx); g.boundingSphere = new Sphere(new Vector3(), 80)
    return g
  }
  const mesh = (g: BufferGeometry, m: ShaderMaterial) => {
    const o = new Mesh(g, m); o.frustumCulled = false; scene.add(o)
    o.onBeforeRender = () => { if (scene.overrideMaterial !== depthOnly) return; const own = (o.material as ShaderMaterial).uniforms; depthOnly.uniforms.uPress.value.copy(own.uPress?.value ?? unpressed); depthOnly.uniforms.uLeaf.value.copy(own.uLeaf?.value ?? unpressed); depthOnly.uniformsNeedUpdate = true }
    return o
  }
  const pages = [0, 1].map(sd => mesh(grid(NS, VS.length, !sd), mat('PAPER', { uRecto: u(sd) })))
  const edgeM = mat('EDGE', {}, DoubleSide), leather = mat('LEATHER', { uGrain: u(grainOf(leatherGrain, 128)) }, DoubleSide)
  // A face seen exactly side-on can poke through the page above it: these always give way.
  for (const m of [edgeM, leather]) { m.polygonOffset = true; m.polygonOffsetFactor = 1.5; m.polygonOffsetUnits = 4 }
  const blocks = [0, 1].map(() => ({ head: mesh(grid(NS, LAY), edgeM), tail: mesh(grid(NS, LAY), edgeM), fore: mesh(grid(LAY, 2), edgeM) }))
  const spine = mesh(grid(15, 2), leather)
  /** The leaves between the two halves while the book is being opened. */
  const gutter = mesh(grid(9, 2), edgeM)
  const bands = [0, 1].map(() => mesh(grid(13, 7), mat('BAND', {}, DoubleSide)))
  const pool = Array.from({ length: AIRBORNE }, () => {
    const g = grid(NS, VL.length), f = mesh(g, mat('PAPER')), b = mesh(g, mat('PAPER', { uRecto: u(0), uFlip: u(1) }, BackSide))
    f.visible = b.visible = false
    return { g, f, b, rows: VL.map((): Line => S.map(() => [0, 0])) }
  })
  const table = mesh(new PlaneGeometry(4000, 4000), mat('TABLE'))
  table.geometry.setAttribute('aO', new BufferAttribute(new Float32Array(4).fill(1), 1))
  table.position.z = -BOARD - 0.01
  /** Scroll: one long sheet lying flat. */
  const SX = 33, SY = 41
  const roll = mesh(grid(SX, SY), mat('LONG', { uHigh: u(1), uCuts: u([0, 1, 2, 3].map(() => new Vector2())) })); roll.visible = false
  /** The two rolls a scroll is opened from. */
  const rolls = [0, 1].map(() => { const g = new CylinderGeometry(1, 1, 1, 40, 1, false).rotateZ(Math.PI / 2); g.setAttribute('aO', new BufferAttribute(new Float32Array(g.attributes.position.count).fill(1), 1)); const o = mesh(g, mat('LONG', { uCoil: u(1) }, DoubleSide)); o.visible = false; return o })
  /** The front board's outside: the book's painting set in its leather. */
  const front = mesh(new PlaneGeometry(1, 1).rotateX(Math.PI).rotateZ(Math.PI), mat('COVER', { uGrain: u(leather.uniforms.uGrain.value) }, DoubleSide))
  front.geometry.setAttribute('aO', new BufferAttribute(new Float32Array(4).fill(1), 1))
  let boards: Mesh[] = []
  function makeBoards() {
    for (const b of boards) { scene.remove(b); b.geometry.dispose() }
    const w = W + RIM - JOINT, h = H + 2 * RIM, r = 0.24, bv = 0.085, sh = new Shape(), X1 = w - bv, Y = h / 2 - bv
    sh.moveTo(bv, -Y); sh.lineTo(X1 - r, -Y); sh.quadraticCurveTo(X1, -Y, X1, -Y + r); sh.lineTo(X1, Y - r); sh.quadraticCurveTo(X1, Y, X1 - r, Y); sh.lineTo(bv, Y); sh.closePath()
    boards = [0, 1].map(sd => {
      const g = new ExtrudeGeometry(sh, { depth: BOARD - 2 * bv, bevelThickness: bv, bevelSize: bv, bevelSegments: 5, curveSegments: 8 })
      g.translate(JOINT, 0, -BOARD + bv)
      if (!sd) { g.rotateY(Math.PI); g.translate(0, 0, -BOARD) }
      g.setAttribute('aO', new BufferAttribute(new Float32Array(g.attributes.position.count).fill(0.85), 1))
      return mesh(g, leather)
    })
  }
  const P3 = (a: { array: ArrayLike<number> }, i: number, x: number, y: number, z: number) => { const v = a.array as Float32Array; v[i * 3] = x; v[i * 3 + 1] = y; v[i * 3 + 2] = z }
  const touch = (g: BufferGeometry) => { for (const k of ['position', 'normal', 'uv', 'aO']) g.attributes[k].needsUpdate = true }

  // ---- What is asked of it
  let W = 18, whole = USUAL, sec = new Section(W, whole), room: Box = { left: 0, top: 0, right: 1, bottom: 1 }, read = 0.5, ready = false
  let vw = 1, vh = 1
  /** open: 0 the book lies shut, its front board up … 1 open. furl: 0 the scroll is rolled up … 1 unrolled. */
  let bare = false
  const motion = { open: { to: 1, from: 1, at: 0, ms: 0, done: null as (() => void) | null }, furl: { to: 1, from: 1, at: 0, ms: 0, done: null as (() => void) | null }, near: { to: 1, from: 1, at: 0, ms: 0, done: null as (() => void) | null } }
  const part = { open: 1, furl: 1, near: 1 }
  /** near: 0 the shut book is seen from as far off, and as far aside, as its cover stood on the shelf … 1 from the reader's place. */
  let far = { z: 1, x: 0, y: 0, X: 0, Y: 0 }
  /** How much of its light the table has while the book is seen from its shelf (near 0); all of it once leant in to (near 1). */
  let lampFar = 1, lightProgress = 1
  const now = { pitch: 0, yaw: 0, read: 0.5, zoom: 1, ox: 0, oy: 0, side: 0, dim: 1 }, goal = { ...now }
  /** The page the pointer has come to the edge of: how far up it is (v), the height it is at (skew: where the lift is, y: where the pointer is), and far: where the paper further along has got to. */
  const edge = { v: 0, to: 0, side: 1, skew: 0, y: 0, far: 0 }
  let long: Box | null = null, cutAs = '', longKey = '', furling = false
  let light: Light = 'window', from = structured('window'), to = from, passing = 1, cur = from
  function structured(k: Light): Lit { const l = LIGHTS[k]; return { lamp: [...l.lamp], key: [...l.key], sky: [...l.sky], size: l.size, pane: l.pane, fall: l.fall } }
  let air: Leaf[] = []
  const rest: Texture[] = [white, white], was: Texture[] = [white, white], behind: Texture[] = [white, white]
  /** What the voice has said of a page, taken along by the leaf that page is a side of. */
  const VOICE = ['uSaid', 'uRead', 'uFrom', 'uWordA', 'uWordB'] as const
  type Voice = Record<string, number | Vector4>
  const voiceOf = (sd: number) => Object.fromEntries(VOICE.map(k => { const v = pages[sd].material.uniforms[k].value; return [k, v instanceof Vector4 ? v.clone() : v] })) as Voice
  const silent: Voice = { uSaid: 0, uRead: new Vector4(), uFrom: new Vector4(), uWordA: new Vector4(), uWordB: new Vector4() }
  const speak = (m: ShaderMaterial, v: Voice) => { for (const k of VOICE) { const x = v[k]; if (x instanceof Vector4) m.uniforms[k].value.copy(x); else m.uniforms[k].value = x } }

  // ---- The section made into triangles
  /** The leaves off the page: those turning, or the one whose edge is up. */
  function aloft(): (Pick<Leaf, 'front' | 'back' | 'forward' | 'skew' | 't' | 'lead' | 'press'> & { voice?: Voice; said?: number })[] {
    if (air.length || edge.v < 0.003 || long) return air
    // The leaf lies where it lies: only its paper near the pointer comes up (glsl.ts, PRESS), so nothing of the words moves.
    const right = edge.side > 0
    return [{ front: right ? rest[1] : behind[0], back: right ? behind[1] : rest[0], forward: right, skew: 0, t: right ? 0 : 1, lead: 0, said: right ? 1 : 0, press: held() }]
  }
  const held = (): Press => ({ y: edge.skew * H / 2, far: edge.far * H / 2, v: edge.v })
  /** How far up the paper under the pointer still is: all of it lying, none once a fifth of the turn is made. */
  const pressOf = (l: { press: Press | null; t: number; forward: boolean }) => l.press ? l.press.v * (1 - ease(clamp((l.forward ? l.t : 1 - l.t) / 0.22))) : 0
  let sectionKey = ''
  function shape() {
    const air = aloft()
    const key = [now.read.toFixed(5), part.open.toFixed(5), W, air.map(l => l.t.toFixed(5) + l.lead.toFixed(4) + l.skew.toFixed(3)).join()].join('|')
    if (key === sectionKey) return false
    sectionKey = key
    sec.set(now.read)
    const top = [sec.side[0][LAY - 1], sec.side[1][LAY - 1]], shut = 1 - part.open
    // The left half, its board and its pages, goes over on the spine: shut, it lies face down on the right.
    const hinge = Math.PI * shut, z0 = top[0][0][1], ch = Math.cos(hinge), sh = Math.sin(hinge), dx = -0.55 * sec.total / 2 * sh, dz = z0 + (sec.total - 2 * z0) * (1 - ch) / 2 // its fold keeps to the other's
   
    const over = ([x, z]: readonly number[]): [number, number] => [x * ch + (z - z0) * sh + dx, -x * sh + (z - z0) * ch + dz], back = ([x, z]: readonly number[]): [number, number] => [(x - dx) * ch - (z - dz) * sh, (x - dx) * sh + (z - dz) * ch + z0]
    const swung = _h.makeTranslation(dx, 0, dz).multiply(_t.makeRotationY(hinge)).multiply(_t.makeTranslation(0, 0, -z0))
    for (const o of [pages[0], blocks[0].head, blocks[0].tail, blocks[0].fore]) { o.matrixAutoUpdate = false; o.matrix.copy(swung) }
    for (const o of [boards[0], front]) { o.matrixAutoUpdate = false; o.matrix.copy(swung).multiply(_t.makeTranslation(-sec.slide[0], 0, 0)) }
    { const w = W + RIM - JOINT - 0.17, h = H + 2 * RIM - 0.17; front.matrix.multiply(_t.makeTranslation(-(JOINT + 0.085 + w / 2), 0, -BOARD - 0.012)).multiply(_t.makeScale(w, h, 1)) }
    const across = shut ? [top[1].map(back), top[0].map(over)] : [top[1], top[0]]
    pool.forEach((p, k) => {
      const l = air[k]
      p.f.visible = p.b.visible = !!l
      if (!l) return
      const b = Math.sin(Math.PI * l.t)
      VL.forEach((v, r) => { const d = (v - 0.5) * 2 * l.skew; sec.leaf(clamp(l.t + d * 0.05 * b), l.lead + d * 0.55, p.rows[r]) })
    })
    // Leaves lie on one another, not in one another.
    air.forEach((l, k) => {
      const up = 0.022 * ((1 - l.t) * (air.length - k) - l.t * (k + 1))
      for (const row of pool[k].rows) {
        let [px, pz] = row[0]
        for (let i = 1; i < NS; i++) { const dx = row[i][0] - px, dz = row[i][1] - pz, q = up * Math.min(1, S[i] * 14) / (Math.hypot(dx, dz) || 1); [px, pz] = row[i]; row[i][0] -= dz * q; row[i][1] += dx * q }
      }
    })
    const lines = air.map((_, k) => pool[k].rows[MID])
    for (const sd of [0, 1]) {
      const g = pages[sd].geometry, { position: p, normal: n, uv, aO } = g.attributes, L = top[sd], O = across[sd]
      for (let i = 0; i < NS; i++) {
        const a = L[Math.max(0, i - 1)], c = L[Math.min(NS - 1, i + 1)], tx = c[0] - a[0], tz = c[1] - a[1], q = Math.hypot(tx, tz) || 1
        const nx = (sd ? -tz : tz) / q, nz = (sd ? tx : -tx) / q, others = [O, ...lines]
        const o = openSky(L[i], [nx, nz], sd ? others : [L.slice(i)], sd ? [L.slice(i)] : others)
        VS.forEach((v, j) => {
          const m = i * VS.length + j, end = Math.max(0, 1 - Math.min(v, 1 - v) / 0.16)
          P3(p, m, L[i][0], (v - 0.5) * H, L[i][1]); P3(n, m, nx, 0, nz)
          uv.setXY(m, sd ? S[i] : 1 - S[i], v); aO.setX(m, o + (1 - o) * 0.28 * end)
        })
      }
      touch(g)
      const B = blocks[sd], T = sec.T[sd]
      for (const [q, y, ny] of [[B.head, H / 2 - 0.02, 1], [B.tail, -H / 2 + 0.02, -1]] as const) {
        const A = q.geometry.attributes
        for (let i = 0; i < NS; i++) for (let k = 0; k < LAY; k++) { const m = i * LAY + k, P = sec.side[sd][k][i]; P3(A.position, m, P[0], y, P[1]); P3(A.normal, m, 0, ny, 0); A.uv.setXY(m, S[i], ((k / (LAY - 1)) * T) / 2.4); A.aO.setX(m, (0.62 + (0.36 * k) / (LAY - 1)) * (0.6 + 0.45 * Math.min(1, S[i] * 9))) }
        touch(q.geometry)
      }
      const A = B.fore.geometry.attributes
      for (let k = 0; k < LAY; k++) for (let j = 0; j < 2; j++) { const m = k * 2 + j, P = sec.side[sd][k][NS - 1], under = k === LAY - 1 ? 0.018 : 0; P3(A.position, m, P[0] + (sd ? -under : under), (j - 0.5) * (H - 0.04), P[1] - under); P3(A.normal, m, sd ? 1 : -1, 0, 0); A.uv.setXY(m, j * 1.4, ((k / (LAY - 1)) * T) / 2.4); A.aO.setX(m, 0.62 + (0.36 * k) / (LAY - 1)) }
      touch(B.fore.geometry)
      if (sd) boards[1].position.x = sec.slide[1]
    }
    air.forEach((l, k) => {
      const pl = pool[k], { position: p, normal: n, uv, aO } = pl.g.attributes, M = VL.length, seesFront = l.t < 0.5, L = pl.rows[MID]
      for (let r = 0; r < M; r++) for (let i = 0; i < NS; i++) { const m = i * M + r, P = pl.rows[r][i]; P3(p, m, P[0], (VL[r] - 0.5) * H, P[1]); uv.setXY(m, S[i], VL[r]) }
      for (let i = 0; i < NS; i++) {
        const a = L[Math.max(0, i - 1)], c = L[Math.min(NS - 1, i + 1)], q = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, nx = -(c[1] - a[1]) / q, nz = (c[0] - a[0]) / q, mine = L.slice(i)
        // Light is worked out for the side of it that you see more of.
        const o = seesFront ? openSky(L[i], [nx, nz], [top[0], ...lines.slice(0, k)], [mine]) : openSky(L[i], [-nx, -nz], [mine], [top[1], ...lines.slice(k + 1)])
        for (let r = 0; r < M; r++) {
          const m = i * M + r, A = pl.rows[r][Math.max(0, i - 1)], C = pl.rows[r][Math.min(NS - 1, i + 1)], D = pl.rows[Math.max(0, r - 1)][i], U = pl.rows[Math.min(M - 1, r + 1)][i]
          const ux = C[0] - A[0], uz = C[1] - A[1], vx = U[0] - D[0], vz = U[1] - D[1], vy = (VL[Math.min(M - 1, r + 1)] - VL[Math.max(0, r - 1)]) * H
          const X = -uz * vy, Y = uz * vx - ux * vz, Z = ux * vy, s = Math.hypot(X, Y, Z) || 1, end = Math.max(0, 1 - Math.min(VL[r], 1 - VL[r]) / 0.16)
          P3(n, m, X / s, Y / s, Z / s); aO.setX(m, Math.max(0.12, o + (1 - o) * 0.28 * end))
        }
      }
      touch(pl.g)
      pl.f.material.uniforms.uThrough.value = pl.b.material.uniforms.uThrough.value = ease(clamp(Math.sin(Math.PI * l.t) * 1.6))
    })
    { // The spine, from board to board: flat on the table, and round the back of the shut book.
      const q = Math.sin(hinge / 2), k = JOINT - 0.3 - q * 1, a = over(sec.put(0, JOINT + 0.06 + sec.slide[0], -BOARD)), d = sec.put(1, JOINT + 0.06 + sec.slide[1], -BOARD), b = over(sec.put(0, k, -BOARD)), c = sec.put(1, k, -BOARD), A = spine.geometry.attributes
      const run = Array.from({ length: 15 }, (_, i) => { const t = i / 14, q_ = 1 - t, w = [q_ * q_ * q_, 3 * q_ * q_ * t, 3 * q_ * t * t, t * t * t]; return [w[0] * a[0] + w[1] * b[0] + w[2] * c[0] + w[3] * d[0], mix(-BOARD * 0.6, w[0] * a[1] + w[1] * b[1] + w[2] * c[1] + w[3] * d[1], Math.min(1, q * 3))] })
      for (let i = 0; i < 15; i++) {
        const o = run[Math.max(0, i - 1)], n = run[Math.min(14, i + 1)], l = Math.hypot(n[0] - o[0], n[1] - o[1]) || 1
        for (let j = 0; j < 2; j++) { P3(A.position, i * 2 + j, run[i][0], (j - 0.5) * (H + 2 * RIM), run[i][1]); P3(A.normal, i * 2 + j, -(n[1] - o[1]) / l, 0, (n[0] - o[0]) / l); A.aO.setX(i * 2 + j, mix(0.6, 0.9, q)) }
      }
      touch(spine.geometry)
    }
    { // From one half's fold to the other's.
      const a = over(top[0][0]), d = top[1][0], A = gutter.geometry.attributes, deep = 0.1 * sh
      for (let i = 0; i < 9; i++) {
        const t = i / 8, x = mix(a[0], d[0], t), z = mix(a[1], d[1], t), b = Math.sin(Math.PI * t) * deep
        for (let j = 0; j < 2; j++) { P3(A.position, i * 2 + j, x + (0.12 - b) * 0.7, (j - 0.5) * (H - 0.03), z + (0.12 - b) * 0.7); P3(A.normal, i * 2 + j, 0.7, 0, 0.7); A.uv.setXY(i * 2 + j, j * 1.4, t * 0.8); A.aO.setX(i * 2 + j, 0.75 - 0.45 * Math.sin(Math.PI * t)) }
      }
      touch(gutter.geometry)
    }
    bands.forEach((q, e) => { // The sewn bands at head and tail, between the two halves of the block.
      const A = q.geometry.attributes, a = over(sec.put(0, 0.62, Math.min(0.5, sec.T[0] * 0.5))), b = sec.put(1, 0.62, Math.min(0.5, sec.T[1] * 0.5)), s = e ? -1 : 1
      for (let i = 0; i < 13; i++) {
        const t = i / 12, x = mix(a[0], b[0], t), z = mix(a[1], b[1], t) - 0.2 * Math.sin(Math.PI * t)
        for (let j = 0; j < 7; j++) { const m = i * 7 + j, an = (j / 6) * Math.PI * 1.1; P3(A.position, m, x, s * (H / 2 - 0.1 + 0.08 * Math.sin(an)), z - 0.1 + 0.08 * Math.cos(an)); P3(A.normal, m, 0, s * Math.sin(an), Math.cos(an)); A.uv.setXY(m, t, j / 6); A.aO.setX(m, 0.7) }
      }
      touch(q.geometry)
    })
    return true
  }
  function dress() {
    const air = aloft()
    pages.forEach((p, sd) => { p.material.uniforms.uMap.value = rest[sd]; p.material.uniforms.uBack.value = behind[sd]; partOf(p.material.uniforms.uLeaf.value, rest[sd]) })
    air.forEach((l, k) => { const { f, b } = pool[k], up = pressOf(l); for (const m of [f.material, b.material]) if (up > 1e-4 && l.press) m.uniforms.uPress.value.set(l.press.y, l.forward ? up : -up, l.press.far, LIFT_FROM); else m.uniforms.uPress.value.set(0, 0, 0, LIFT_FROM); f.material.uniforms.uMap.value = b.material.uniforms.uBack.value = l.front; b.material.uniforms.uMap.value = f.material.uniforms.uBack.value = l.back; const own = air.length === 1 && !l.forward && l.front === behind[0] ? l.back : l.front, voice = l.voice ?? (l.said === undefined ? silent : voiceOf(l.said)); speak(f.material, l.forward ? voice : silent); speak(b.material, l.forward ? silent : voice); partOf(f.material.uniforms.uLeaf.value, own); partOf(b.material.uniforms.uLeaf.value, own) })
  }

  // ---- The eye
  /** How far back it stands for the whole book to fill its room. */
  function fit(pitch: number, yaw: number) {
    const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw), hh = H / 2 + RIM, X = [W + RIM + sec.slide[0], W + RIM + sec.slide[1]], pts: number[][] = []
    for (const x of [-X[0], X[1]]) for (const y of [-hh, hh]) for (const z of [-BOARD, (x < 0 ? sec.T[0] : sec.T[1]) + 0.25]) { const X = x * cy - z * sy, Z = x * sy + z * cy; pts.push([X, y * cp - Z * sp, y * sp + Z * cp]) }
    const rw = room.right - room.left, rh = room.bottom - room.top
    let d = 60, ex = 0, ey = 0
    for (let i = 0; i < 12; i++) {
      let a = 1e9, b = -1e9, lo = 1e9, hi = -1e9
      for (const [x, y, z] of pts) { const q = 1 / (d - z), px = (x - ex) * q, py = (y - ey) * q; a = Math.min(a, px); b = Math.max(b, px); lo = Math.min(lo, py); hi = Math.max(hi, py) }
      d *= Math.max((b - a) / ((2 * TANF * rw) / vh), (hi - lo) / ((2 * TANF * rh) / vh))
      ex += ((a + b) / 2) * d; ey += ((lo + hi) / 2) * d
    }
    return { x: ex, y: ey, d }
  }
  const shift = () => [(room.left + room.right - vw) / 2, (room.top + room.bottom - vh) / 2]
  /** The pan that keeps the book in its room at this zoom. */
  function kept(z: number, o: number, lo: number, hi: number) { const a = hi - z * hi, b = lo - z * lo; return clamp(o, Math.min(a, b), Math.max(a, b)) }
  function look() {
    cam.aspect = vw / vh
    if (long) { // straight down on the sheet: its words are the reader's own, lying flat on it. The table under it is seen as with the book on it: the same boards in the same places.
      overBook(true); const book = onTable(_book); share.uWoodEye.value.copy(cam.position)
      cam.position.set(0, 0, vh / (2 * TANF * SCALE)); cam.up.set(0, 1, 0); cam.lookAt(0, 0, 0); cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld()
      share.uWood.value.copy(book.invert().multiply(onTable(_seen))); return
    }
    overBook(); share.uWood.value.identity(); share.uWoodEye.value.copy(cam.position)
  }
  // Kept from frame to frame: a frame of a turn makes nothing for the collector to take away.
  const _book = new Matrix3(), _seen = new Matrix3(), _X = new Vector3(), _Y = new Vector3(), _Z = new Vector3(), _L = new Vector3()
  /** From a spot of the table to where it is seen. */
  function onTable(to: Matrix3) { const e = _m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements, z = table.position.z; return to.set(e[0], e[4], e[12] + z * e[8], e[1], e[5], e[13] + z * e[9], e[3], e[7], e[15] + z * e[11]) }
  /** The eye over the book; `plainly`: open, and not zoomed. */
  function overBook(plainly = false) {
    const open = plainly ? 1 : part.open, pitch = (now.pitch * Math.PI) / 180, yaw = (now.yaw * Math.PI) / 180, f = fit(pitch, yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy_ = Math.sin(yaw), [sx, sy] = shift()
    // From above the head of the book its head comes nearer. The eye's own right, up and back:
    const X = _X.set(cy, 0, -sy_), Y = _Y.set(-sy_ * sp, cp, -cy * sp), Z = _Z.set(sy_ * cp, sp, cy * cp)
    // Shut, the book lies where its right half does: the eye is over that, a little further off, and comes along as it opens.
    const C = X.multiplyScalar(f.x + (1 - open) * (W + RIM + sec.slide[1]) / 2).addScaledVector(Y, f.y)
    cam.position.copy(C).addScaledVector(Z, f.d * (1 + 0.13 * (1 - open) + 0.15 * Math.sin(Math.PI * open))); cam.up.copy(Y); cam.lookAt(C)
    const n = plainly ? 1 : part.near, z = (plainly ? 1 : now.zoom) * (n < 1 ? far.z ** (1 - n) : 1), ox = n < 1 ? mix(far.x, far.X, n) - z * far.X : plainly ? 0 : now.ox, oy = n < 1 ? mix(far.y, far.Y, n) - z * far.Y : plainly ? 0 : now.oy
    cam.setViewOffset(vw, vh, -(sx + ox / z), -(sy + oy / z), vw / z, vh / z)
    cam.updateMatrixWorld()
  }

  const SCALE = 38 // Scroll: this many px of the window to the cm
  /** How far the two rolls have come: from a little above the middle of the window, one up and one down, to the sheet's ends or out of sight. */
  function rolled() {
    const half = vh / 2 / SCALE, l = long!, y1 = (vh / 2 - l.top) / SCALE, y0 = (vh / 2 - l.bottom) / SCALE, from = clamp(half * 0.3, y0, y1), f = part.furl
    if (f >= 1) return null
    const ends = [Math.min(y1, half + 2.4), Math.max(y0, -half - 2.4)], r = 1.15 * (1 - 0.35 * f), at = ends.map((end, i) => mix(from + (i ? -1 : 1) * 1.12, end, f))
    return at.map((y, i) => ({ y, r: r * clamp((1 - f) * 9 + (Math.abs(ends[i]) > half + 1 ? 1 : 0)) }))
  }
  /** The long sheet, laid where the reader's own stands in the window. */
  function layLong() {
    const l = long!, key = [l.left, l.right, l.top, l.bottom, vw, vh, part.furl.toFixed(4)].join()
    if (key === longKey) return false
    longKey = key
    const x0 = (l.left - vw / 2) / SCALE, x1 = (l.right - vw / 2) / SCALE, rl = rolled(), y1 = Math.min((vh / 2 - l.top) / SCALE, rl?.[0].y ?? 1e9), y0 = Math.max((vh / 2 - l.bottom) / SCALE, rl?.[1].y ?? -1e9), half = vh / 2 / SCALE
    rolls.forEach((o, i) => { o.visible = !!rl && rl[i].r > 0.02; if (rl) { o.position.set((x0 + x1) / 2, rl[i].y, 0.08 + rl[i].r); o.scale.set(x1 - x0 + 0.02, rl[i].r, rl[i].r) } })
    if (rl) { tell.furled(vh / 2 - (rl[0].y - rl[0].r * 0.94) * SCALE, vh / 2 - (rl[1].y + rl[1].r * 0.94) * SCALE); furling = true } else if (furling) { furling = false; tell.furled(-1, -1) }
    const sideAt = (s: number) => 0.34 * Math.max(0, 1 - Math.min(s, x1 - x0 - s) / 1.5) ** 2.4
    const zAt = (x: number) => 0.1 + sideAt(x - x0), { position: p, normal: n, uv, aO } = roll.geometry.attributes
    for (let i = 0; i < SX; i++) for (let j = 0; j < SY; j++) {
      const a = i / (SX - 1), f = (a - 0.5) * 2, x = mix(x0, x1, 0.5 + 0.5 * Math.sign(f) * (1 - (1 - Math.abs(f)) ** 1.7)), y = mix(Math.max(y0, -half - 1), Math.min(y1, half + 1), j / (SY - 1)), m = i * SY + j, e = 0.02
      const nx = -(zAt(Math.min(x + e, x1)) - zAt(Math.max(x - e, x0))) / (2 * e), q = Math.hypot(nx, 1)
      P3(p, m, x, y, zAt(x)); P3(n, m, nx / q, 0, 1 / q); uv.setXY(m, a, j / (SY - 1)); aO.setX(m, 1)
    }
    touch(roll.geometry)
    return true
  }

  // ---- One frame
  let last = 0, running = false, awakeTo = 0, quality = 1, slow = 0, crisp = true, hitched = false, sway = 0, stirred = -1e9, alive = 0, frames = 0, tired = 0
  let resting = false, stands = '', dressedAs = ''
  const heard = ['', '']
  function wake(ms = 0) { resting = false; awakeTo = Math.max(awakeTo, performance.now() + ms); if (!running && ready) { running = true; last = performance.now(); requestAnimationFrame(frame) } }
  const stir = () => { if (tired > 3) return; stirred = performance.now(); if (!running) wake() }
  /**
   * How large the picture is drawn: `k` of the window each way. The drawing buffer itself keeps the window's size (a new
   * size wipes the canvas and has the browser make a new buffer, 30 to 57 ms with a leaf in the air, twice a turn:
   * going small and coming back). A smaller picture is drawn into the buffer's near corner, and the canvas is laid
   * out so much larger that the corner fills the window: a change of size is then a rectangle and two lengths.
   * The buffer's own size is only set where the window's has changed, in a frame, just before it is drawn.
   */
  let sized = '', buffered = ''
  function res(k: number) {
    const size = `${vw} ${vh} ${k}`
    if (size === sized) return
    sized = size
    if (buffered !== `${vw} ${vh}`) { buffered = `${vw} ${vh}`; gl.setPixelRatio(DPR); gl.setSize(vw, vh, false) }
    const c = gl.domElement, w = Math.max(1, Math.round(c.width * k)), h = Math.max(1, Math.round(c.height * k))
    gl.setViewport(0, 0, w / DPR, h / DPR) // the corner the buffer's rows are counted from: the canvas's lower left
    c.style.width = k === 1 ? '' : `${vw * c.width / w}px`; c.style.height = k === 1 ? '' : `${vh * c.height / h}px`; c.style.top = k === 1 ? '' : 'auto'
    roll.material.uniforms.uHigh.value = h; crisp = k === 1
  }
  function follow(k: keyof typeof now, dt: number, rate: number, e: number) {
    if (Math.abs(now[k] - goal[k]) < e || tell.calm) { const same = now[k] === goal[k]; now[k] = goal[k]; return !same }
    now[k] += (goal[k] - now[k]) * (1 - Math.exp(-dt * rate)); return true
  }
  /** What of it all stands there. */
  function there() {
    for (const o of [...pages, spine, ...bands, ...boards, ...blocks.flatMap(b => [b.head, b.tail, b.fore])]) o.visible = !long && !bare
    front.visible = !long && !bare && part.open < 0.999; gutter.visible = !long && !bare && part.open > 0.002 && part.open < 0.998
    roll.visible = !!long && !bare; if (!long || bare) for (const o of rolls) o.visible = false
  }
  /** The light on it, and the shadows. */
  function lit(ts: number, dt = 0) {
    // Light
    const L = share.uLamp.value.set(cur.lamp[0] + now.side * LIGHTS[light].span, cur.lamp[1], cur.lamp[2]), t = ts / 1000, fl = Math.max(0, cur.fall - 0.34) * 1.5 * alive
    share.uFlick.value = 1 + fl * (0.014 * Math.sin(t * 9.1) + 0.011 * Math.sin(t * 13.7 + 1) + 0.013 * Math.sin(t * 5.3 + 2)); L.x += fl * 0.09 * Math.sin(t * 7.3); L.y += fl * 0.07 * Math.sin(t * 6.1 + 1)
    sway += dt * alive * cur.pane; share.uSway.value = sway
    const aim = share.uAim.value, dist = L.distanceTo(aim), reach = Math.max(W, H / 2) + 4
    sun.position.copy(L); sun.up.set(0, 1, 0); sun.lookAt(aim); sun.near = Math.max(1, dist - reach * 1.25); sun.far = dist + reach * 3
    const tn = Math.min(1.7, reach / Math.max(4, dist - 7)); sun.fov = (Math.atan(tn) * 360) / Math.PI; sun.updateProjectionMatrix(); sun.updateMatrixWorld()
    share.uSun.value.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse); share.uTan.value = tn; share.uNear.value = sun.near; share.uFar.value = sun.far
    // The camera glides quickly through the first half of the distance. Let
    // perceived brightness rise over the whole lean, in display space.
    const lamp = lightProgress < 1 ? mix(Math.sqrt(lampFar), 1, lightProgress) ** 2 : 1
    share.uKey.value.set(cur.key[0], cur.key[1], cur.key[2]).multiplyScalar(lamp * now.dim / Math.max(0.35, _L.copy(L).sub(aim).normalize().z) ** mix(1, 0.8, cur.fall)); share.uSky.value.set(cur.sky[0], cur.sky[1], cur.sky[2]).multiplyScalar(lamp * now.dim)
    share.uSize.value = cur.size; share.uPane.value = cur.pane; share.uFall.value = cur.fall
    const l = (-W - RIM - sec.slide[0]) * Math.max(0, Math.cos(Math.PI * (1 - part.open))), r = W + RIM + sec.slide[1]; share.uBook.value.set((r - l) / 2, H / 2 + RIM, 0); share.uMid.value.x = (l + r) / 2; share.uMid.value.y = bare ? 1e4 : 0
    if (long && !bare) { const rl = rolled(), y1 = Math.min((vh / 2 - long.top) / SCALE, rl?.[0].y ?? 1e9), y0 = Math.max((vh / 2 - long.bottom) / SCALE, rl?.[1].y ?? -1e9); share.uBook.value.set((long.right - long.left) / 2 / SCALE, Math.min(200, (y1 - y0) / 2), 0.2); share.uMid.value.x = ((long.left + long.right) / 2 - vw / 2) / SCALE; share.uMid.value.y = (y1 + y0) / 2 }
    table.visible = false; scene.overrideMaterial = depthOnly; gl.setRenderTarget(shadow); gl.clear(); gl.render(scene, sun)
    table.visible = true; scene.overrideMaterial = null; gl.setRenderTarget(null)
  }
  /** A frame that cannot be drawn is the last: the reader has its flat book back. */
  function frame(ts: number) { try { draw(ts) } catch (error) { ready = running = false; tell.lost(error) } }
  function draw(ts: number) {
    if (!ready) { running = false; return }
    const gap = ts - last
    // With nothing but the light moving, a picture 25 times a second is enough; where even those come late, the light stands still.
    if (resting && gap < 38 && ts >= awakeTo) { requestAnimationFrame(frame); return }
    if (resting && gap > 110 && gap < 5000 && ++tired > 3) stirred = -1e9, alive = 0
    const dt = clamp(gap / 1000, 0.001, air.length ? 0.05 : 0.3); last = ts // where frames come slowly, what eases is over in a few of them
    let busy = ts < awakeTo
    if (passing < 1) {
      passing = Math.min(1, passing + dt / (tell.calm ? 0.01 : 0.9)); const k = ease(passing), m = (a: number, b: number) => mix(a, b, k), v = (a: number[], b: number[]) => a.map((x, i) => m(x, b[i]))
      cur = { lamp: v(from.lamp, to.lamp), key: v(from.key, to.key), sky: v(from.sky, to.sky), size: m(from.size, to.size), pane: m(from.pane, to.pane), fall: m(from.fall, to.fall) }; busy = true
    }
    const leaves = air.length > 0
    if (stepLeaves(dt, ts)) busy = true
    let seen = follow('pitch', dt, 16, 4e-3)
    if (follow('yaw', dt, 16, 4e-3)) seen = true
    let swung = seen // the book itself turns, or comes nearer: not the paper settling after a turn
    if (follow('read', dt, 4, 1e-4)) seen = true
    if (!air.length && (Math.abs(edge.to - edge.v) > 2e-3 || Math.abs(edge.y - edge.skew) > 4e-3 || Math.abs(edge.y - edge.far) > 4e-3)) {
      // Under the pointer the paper follows at once; further along the edge a little later, as paper does.
      const k = tell.calm ? 1 : 1 - Math.exp(-dt * (edge.to > 1 ? PEEL_RATE : edge.to ? 9 : 12)), near = tell.calm ? 1 : 1 - Math.exp(-dt * 18), along = tell.calm ? 1 : 1 - Math.exp(-dt * 5)
      edge.v += (edge.to - edge.v) * k; edge.skew += (edge.y - edge.skew) * near; edge.far += (edge.y - edge.far) * along; busy = true
    } else if (!air.length) { edge.v = edge.to; edge.skew = edge.far = edge.y }
    for (const k of ['zoom', 'ox', 'oy'] as const) if (follow(k, dt, 22, k === 'zoom' ? 1e-3 : 0.1)) seen = swung = true
    if (follow('side', dt, 12, 2e-3)) busy = true
    if (follow('dim', dt, 6, 2e-3)) busy = true
    if (seen) busy = true
    for (const k of ['open', 'furl', 'near'] as const) {
      const m = motion[k]
      if (part[k] === m.to && !m.done) continue
      // Shader uploads and a busy main thread can cost hundreds of ms. Never
      // catch up a library lean (or its light) in one or two drawings.
      if (k === 'near' && lampFar < 1 && m.at && gap > 40) m.at += gap - 40
      m.at ||= ts
      const p = m.ms ? clamp((ts - m.at) / m.ms) : 1, e = k === 'open' ? swing(p) : k === 'near' ? glide(p) : rollOut(p)
      if (k === 'near') lightProgress = p
      part[k] = p >= 1 ? m.to : mix(m.from, m.to, e); sectionKey = ''; busy = seen = swung = true
      if (p >= 1) { const { done } = m; m.done = null; done?.() }
    }
    pages.forEach(({ material: { uniforms: { uFade, uWas } } }, sd) => { if (uFade.value > 0) { uFade.value = Math.max(0, uFade.value - dt / 0.28); busy = true } else if (was[sd] !== white) uWas.value = was[sd] = white })
    const other = busy
    alive = tired > 3 ? 0 : clamp(alive + (ts < stirred + 4000 && !tell.calm ? dt * 2 : -Math.min(gap / 1000, 1) * 0.6)); if (alive > 0) busy = true
    there()
    // An edge that comes up moves none of the words: only a turn, or the book itself, does.
    if (bare) { for (const { f, b } of pool) f.visible = b.visible = false } else if (long) { for (const { f, b } of pool) f.visible = b.visible = false; if (layLong()) busy = true } else if (shape() && (leaves || air.length || read !== now.read || edge.v < 0.003)) seen = true
    dress(); look()
    resting = !other && !seen && !leaves && !air.length && passing >= 1
    lit(ts, dt)
    // Where frames come late the picture is drawn smaller while a leaf is in the air or the book itself moves; Safari
    // keeps its size (item 23: a resize there mid-turn is among what may have drawn a page twice its size). A leaf that
    // has landed is drawn whole in that frame (Anders, 1 Jan 2027: "the page blurs and takes some time to unblur": the
    // book's thickness easing to the new place kept it small for half a second after every turn). A frame late because
    // a page was printed or sent to the GPU says nothing of how fast the book is drawn (hitch).
    const moving = air.length > 0 || swung
    if (hitched) hitched = false
    else if (moving && gap > 27 && gap < 400 && !STEADY) { if (++slow > 4 && quality !== 0.5) { quality = quality === 1 ? 0.72 : 0.5; slow = 0 } } else if (gap < 20) slow = Math.max(0, slow - 1)
    res(moving ? quality : 1)
    const drawn = performance.now()
    gl.render(scene, cam); frames++
    if (performance.now() - drawn > 8) hitched = true // a texture went up in it
    if (seen || leaves) tell.moved()
    if (busy) requestAnimationFrame(frame)
    else { running = false; if (!crisp) { res(1); gl.render(scene, cam) } }
  }

  // ---- Leaves
  /** Forward the first is the lowest; each keeps its picture until it lies. */
  function stepLeaves(dt: number, ts: number) {
    if (!air.length) return false
    for (const l of [...air]) {
      const now = l.free === null ? l.share() : null
      if (now === 'over' || now === 'back') { drop(l, now === 'over'); continue }
      if (now) {
        if (!now.held && now.p > l.p) l.pace = mix(l.pace || (now.p - l.p) / dt, (now.p - l.p) / dt, 0.3)
        l.p = now.p
        const t = now.held ? Math.max(now.p, l.from) : l.from + (1 - l.from) * leaves(now.p), aimed = now.held ? 0.42 : mix(0.46, -0.3, ease(clamp(now.p / 0.66)))
        l.t = l.forward ? t : 1 - t
        l.lv += (((l.forward ? 1 : -1) * aimed - l.lead) * 190 - l.lv * 19) * dt; l.lead += l.lv * dt
      } else {
        // Nobody holds it: a newer turn has begun. It goes on by itself.
        if (l.free === null) l.free = l.p
        l.pace += (2.4 - l.pace) * (1 - Math.exp(-dt * 9)); l.free = Math.min(1, l.free + dt * l.pace)
        const t = l.from + (1 - l.from) * leaves(l.free); l.t = l.forward ? t : 1 - t; l.lead *= Math.exp(-dt * 6)
        if (l.free >= 1) drop(l, true)
      }
    }
    void ts
    return true
  }
  /** Leaves land in the order they left: one that lifted later never lies under one still in the air. */
  function drop(l: Leaf, over: boolean) {
    const at = air.indexOf(l); if (at < 0) return
    if (over) for (const o of l.forward ? air.slice(0, at) : air.slice(at + 1).reverse()) drop(o, o.ends())
    if (!air.some(o => o !== l)) { edge.v = over ? 0 : pressOf(l); edge.side = l.forward ? 1 : -1 }
    air.splice(air.indexOf(l), 1); sectionKey = ''; l.landed(over)
  }
  let gone = false
  const settle = () => { for (const l of air[0]?.forward ? [...air] : [...air].reverse()) drop(l, l.ends()) }

  canvas.addEventListener('webglcontextlost', event => { if (gone) return; event.preventDefault(); ready = false; tell.lost() })
  const _h = new Matrix4(), _t = new Matrix4(), _m = new Matrix4(), _s = new Matrix4(), _l = new Matrix4(), _v = new Vector3(), scratch: Line = S.map(() => [0, 0])
  const px = (v: Vector3) => { v.project(cam); return [((v.x + 1) / 2) * vw, ((1 - v.y) / 2) * vh] as const }

  return {
    get lightProgress() { return lightProgress },
    get frames() { return frames }, get still() { return !running }, edge, get zoom() { return goal.zoom }, get tilt() { return goal.pitch }, get airborne() { return air.length }, /** The faces of the leaves in the air (checks). */ get aloft() { return air.flatMap(l => [l.front, l.back]) }, now, goal, cam,
    wake, stir,
    /**
     * The book rests and the graphics card has drawn every frame it was given: true then, false after half a minute
     * without (the book kept moving, or the card is still drawing). Asked with a fence, never by waiting for it.
     */
    caughtUp(): Promise<boolean> {
      const g = gl.getContext() as WebGL2RenderingContext, from = performance.now()
      if (typeof g.fenceSync !== 'function') return Promise.resolve(true)
      return new Promise(done => {
        const ask = () => {
          if (!ready || g.isContextLost()) { done(true); return }
          if (performance.now() - from > 30_000) { done(false); return }
          if (running) { window.setTimeout(ask, 120); return }
          const fence = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0), drawn = frames
          g.flush()
          const look = () => {
            const state = fence && !g.isContextLost() ? g.clientWaitSync(fence, 0, 0) : g.ALREADY_SIGNALED
            if (state === g.TIMEOUT_EXPIRED && performance.now() - from < 30_000) { window.setTimeout(look, 60); return }
            if (state === g.TIMEOUT_EXPIRED) { if (fence) g.deleteSync(fence); done(false); return }
            if (fence) g.deleteSync(fence)
            if (frames !== drawn || running) ask(); else done(true)
          }
          window.setTimeout(look, 0)
        }
        ask()
      })
    },
    /** The book's room on the screen, its page's size in reading pixels, and how far into it you are. */
    place(at: Box, page: { width: number; height: number }, progress: number, first: boolean) {
      const as = [at.left, at.right, at.top, at.bottom, page.width, page.height, progress, window.innerWidth, window.innerHeight].join()
      if (!first && ready && !long && !bare && as === stands) return // nothing of it has moved: drawing it again would only have the reader measure again
      stands = as
      long = null; longKey = ''; bare = false; vw = window.innerWidth; vh = window.innerHeight; room = at; read = clamp(progress); goal.read = read
      const w = (H * page.width) / page.height
      // The text keeps the same few pixels from the fold in any window, but the pile grows with the page: on a tall one the
      // climb out of the fold would swallow the first letters of each line. There the pile keeps a laptop's height.
      const pile = whole * Math.min(1, LAPTOP_PAGE / page.height)
      if (Math.abs(w - W) > 1e-3 || Math.abs(pile - sec.total) > 1e-3 || !boards.length) { W = w; sec = new Section(W, pile); sectionKey = ''; makeBoards() }
      if (first) now.read = read
      ready = true; quality = 1; shape(); look(); tell.moved(); wake()
    },
    /** How thick the whole of it is, in cm, and how much gold there is on its edges; told before it is placed. */
    body(cm: number) { whole = cm },
    /** Only the table, seen as it will be with the book on it. */
    onlyTable() { bare = true; wake() },
    /** The paper has been made since. */
    paperMade() { const made = paperSheet(); if (made && sheet.image !== made) { sheet.dispose(); sheet.image = made; sheet.needsUpdate = true; wake() } },
    /** Every shader made ready ahead, off the page's own time where the browser can: the first picture of the book then comes at once. */
    warm: () => gl.compileAsync(scene, cam).then(() => {}, () => {}),
    cover(art: HTMLCanvasElement) { const t = new CanvasTexture(art); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; t.minFilter = LinearMipmapLinearFilter; const old = front.material.uniforms.uMap.value as Texture | null; old?.dispose(); if (old?.image instanceof HTMLCanvasElement) old.image.width = old.image.height = 0; front.material.uniforms.uMap.value = t; gl.initTexture(t); wake() },
    get shut() { return motion.open.to < 1 || part.open < 1 }, get coverSize() { return { width: W + RIM - JOINT - 0.17, height: H + 2 * RIM - 0.17 } },
    /** The book opened or shut, or the scroll rolled out: at once, or in so many ms. */
    move(what: 'open' | 'furl' | 'near', to: number, ms: number) {
      const m = motion[what], done = m.done
      m.done = null; done?.()
      m.from = part[what]; m.to = to; m.at = 0; m.ms = tell.calm ? 0 : ms
      if (!m.ms) { if (what === 'near') lightProgress = to; part[what] = to; sectionKey = ''; longKey = ''; wake(); return Promise.resolve() }
      return new Promise<void>(ok => { m.done = ok; wake() })
    },
    /**
     * The shut book is seen just where and as large as its cover stood on the shelf, on the table there; `move('near', 1, ms)`
     * then leans in to it. `lamp`: how much of its light the table has there (a dark library's book), all of it once leant in to.
     */
    from(rect: { left: number; top: number; width: number; height: number }, lamp = 1) {
      lampFar = lamp
      part.near = 1
      const at = this.shutAt(), X = (at[0][0] + at[2][0]) / 2, Y = (at[0][1] + at[2][1]) / 2
      far = { z: rect.height / ((at[3][1] + at[2][1] - at[0][1] - at[1][1]) / 2), x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, X, Y }
      return this.move('near', 0, 0)
    },
    /** Where the four corners of the shut book's front board are seen: head and foot at the spine, then at the edge. */
    shutAt() { shape(); look(); const z = sec.total + BOARD + 0.02, x0 = JOINT + 0.085 + sec.slide[0], x1 = x0 + W + RIM - JOINT - 0.17, y = H / 2 + RIM - 0.085; return [[x0, y], [x1, y], [x1, -y], [x0, -y]].map(([x, Y]) => [...px(_v.set(x, Y, z))]) },
    /** The picture now shown, to fade from; `empty`: of the table alone, as it will be under what comes next. */
    picture(empty = false) {
      if (!ready) return null
      const kept = { bare, zoom: now.zoom, ox: now.ox, oy: now.oy }
      if (empty) { bare = true; Object.assign(now, { zoom: 1, ox: 0, oy: 0 }); there(); for (const { f, b } of pool) f.visible = b.visible = false } else if (!long && !bare) { shape(); dress() }
      look(); if (empty) lit(last || performance.now())
      if (buffered === `${vw} ${vh}`) res(1) // the whole of it, not a smaller one in its corner
      gl.render(scene, cam)
      if (empty) { ({ bare } = kept); Object.assign(now, { zoom: kept.zoom, ox: kept.ox, oy: kept.oy }); there(); look(); sectionKey = longKey = ''; wake() }
      const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; c.getContext('2d', { alpha: false })!.drawImage(canvas, 0, 0); return c },
    /** Scroll: the sheet's place in the window, moved with the reader's own. */
    /** `cuts`: where the sheet is cut across, in the window: from, to. As straight as the words there, however the sheet's edges rise. */
    unroll(at: Box, cuts: number[][] = []) {
      bare = false
      const as = cuts.join()
      if (as !== cutAs) { cutAs = as; for (let i = 0; i < 4; i++) { const c = cuts[i]; (roll.material.uniforms.uCuts.value as Vector2[])[i].set(...(c ? [1 - c[1] / window.innerHeight, 1 - c[0] / window.innerHeight] as const : [0, 0] as const)) } wake() }
      if (long && ready && vw === window.innerWidth && vh === window.innerHeight && (Object.keys(at) as (keyof typeof at)[]).every(k => at[k] === long![k])) return // scrolled along: nothing of it has moved
      vw = window.innerWidth; vh = window.innerHeight; long = at
      if (!boards.length) { sec = new Section(W, whole); makeBoards() }
      if (!ready) { ready = true; quality = 1; shape() }
      wake()
    },
    /** The pointer is at a page's outer edge (−1 left, 1 right), at this height of it (−1 foot … 1 head), or at none. `pressed`: it is pressed there, and peels. */
    lift(side: -1 | 0 | 1, y = 0, pressed = false) {
      if (!side) { if (edge.to) { edge.to = 0; wake() } return }
      if (side !== edge.side || edge.v < 0.003) { edge.side = side; edge.v = 0; edge.skew = edge.far = y }
      const to = pressed ? PEEL : 1
      if (pressed && edge.to !== to && !tell.calm) edge.v += (to - edge.v) * (1 - Math.exp(-PEEL_RATE / 60))
      edge.to = to; edge.y = y; wake()
    },
    /** `softly`: the same page, drawn again (a mark, the print from behind): it comes in over the old one. */
    show(sd: number, t: Texture, softly = false) {
      if (rest[sd] === t) return
      const q = pages[sd].material.uniforms
      was[sd] = rest[sd]; q.uWas.value = rest[sd]; q.uFade.value = softly ? 1 : 0; rest[sd] = t; wake()
    },
    voiceOf, was: (sd: number) => was[sd],
    showing: (sd: number) => rest[sd],
    /** The other side of the leaf this page is on, as far as it is known: it is seen a little through the paper. */
    behind(sd: number, t: Texture | null) { if (behind[sd] !== (t ?? white)) { behind[sd] = t ?? white; wake() } },
    wash(rgba: readonly number[]) { share.uWash.value.set(...(rgba as [number, number, number, number])) },
    /** A page was printed: the next frame is late for that, not for the drawing. */
    hitch() { hitched = true },
    /** Drawn at the full size of the screen now (checks). */
    get crisp() { return crisp },
    fly(flight: Flight) {
      const l: Leaf = { ...flight, from: 0, t: flight.forward ? 0 : 1, lead: 0, lv: 0, free: null, p: 0, pace: 0, press: null }
      // The edge the pointer had up goes on from just as it was: its lift is let down as the turn takes over (pressOf).
      if (!air.length && edge.v > 0.003 && (edge.side > 0) === flight.forward) l.press = held()
      // The page that lands lies as it stays: its edge comes up again only when the pointer next moves there (a turn
      // from a pressed edge went on changing for 140 ms after it had landed, 1 Jan 2027).
      edge.to = 0
      if (flight.forward) air.push(l); else air.unshift(l)
      sectionKey = ''; stir()
      return { over: (over: boolean) => drop(l, over) }
    },
    settle,
    /** Before a leaf is taken up: those going the other way, or falling back, come down first, so it is the page you see that lifts. */
    clear(forward: boolean) { if (air.length >= AIRBORNE || air.some(l => l.forward !== forward || !l.ends())) settle() },
    /** The voice: what it has read of a page, in shares of the page. */
    said(sd: number, to: number[] | null, start: number[] | null, words: number[][] = []) {
      const as = `${to}|${start}|${words}`
      if (as === heard[sd]) return
      heard[sd] = as
      const q = pages[sd].material.uniforms
      q.uSaid.value = to ? 1 : 0; q.uWordA.value.fromArray(words[0] ?? [0, 0, 0, 0]); q.uWordB.value.fromArray(words[1] ?? [0, 0, 0, 0])
      if (to) { q.uRead.value.fromArray([...to, 0]); q.uFrom.value.fromArray([...(start ?? [0, -1, -1]), 0]) }
      wake()
    },
    light(kind: Light, at: number, instant = false) {
      goal.side = at
      if (kind !== light || instant) { from = cur; light = kind; to = structured(kind); passing = instant ? 1 : 0; if (instant) { cur = to; now.side = at } }
      stir()
    },
    table(name: Table) { share.uTable.value = TABLES.indexOf(name); wake() },
    /** `tile`: how much of the page, in cm, the paper's tile covers. */
    paper({ tint, warm, tile, trail, night, cover }: { tint: string; warm: boolean; tile: number; trail: string; night: boolean; cover: string }) {
      const as = [tint, warm, tile, trail, night, cover].join()
      if (as === dressedAs) return
      dressedAs = as
      share.uGrain.value = warm ? (warmTile ??= grainOf(warmGrain)) : paperTile; share.uTile.value = 1 / tile; share.uMean.value = warm ? 0.965 : 0.982; share.uTooth.value = warm ? 1.4 : 1.8
      share.uTint.value.copy(linear(tint)); share.uTrail.value.copy(linear(trail)); share.uNight.value = night ? 1 : 0; leather.uniforms.uTableA.value.copy(linear(cover)); goal.dim = night ? 0.72 : 1; wake()
    },
    tiltTo(v: number, side: number, instant = false) { goal.pitch = clamp(v, ...TILT); goal.yaw = clamp(side, ...TURN); if (instant) { now.pitch = goal.pitch; now.yaw = goal.yaw } stir() },
    /** The spot under (x, y) stays under it. */
    zoomTo(z: number, x: number, y: number, instant = false) {
      z = clamp(z, 1, MAX_ZOOM); const k = z / goal.zoom
      goal.ox = kept(z, x - (x - goal.ox) * k, room.left, room.right); goal.oy = kept(z, y - (y - goal.oy) * k, room.top, room.bottom); goal.zoom = z
      if (instant) Object.assign(now, { zoom: goal.zoom, ox: goal.ox, oy: goal.oy })
      stir()
    },
    panBy(dx: number, dy: number, instant = false) {
      goal.ox = kept(goal.zoom, goal.ox + dx, room.left, room.right); goal.oy = kept(goal.zoom, goal.oy + dy, room.top, room.bottom)
      if (instant) { now.ox = goal.ox; now.oy = goal.oy }
      wake()
    },
    /**
     * The eye's own view of an open page, as a matrix for page pixels: real, unseen words laid on the page with it stand
     * where the printed ones are seen, so whatever measures the words on the screen goes on working. The page is taken
     * as the plane that best fits the part of it that carries print.
     */
    glass(sd: number, page: { width: number; height: number }) {
      const L = sec.side[sd][LAY - 1]; let n = 0, su = 0, sx = 0, sz = 0, uu = 0, ux = 0, uz = 0
      for (let k = 0; k <= 20; k++) { const q = 0.1 + (0.8 * k) / 20, [x, z] = onLine(L, q); n++; su += q; sx += x; sz += z; uu += q * q; ux += q * x; uz += q * z }
      const d = n * uu - su * su, bx = (n * ux - su * sx) / d, bz = (n * uz - su * sz) / d, ax = (sx - bx * su) / n, az = (sz - bz * su) / n, g = (sd ? 1 : -1) / page.width, o = sd ? 0 : 1
      _l.set(bx * g, 0, 0, ax + bx * o, 0, -H / page.height, 0, H / 2, bz * g, 0, 1, az + bz * o, 0, 0, 0, 1)
      _s.set(vw / 2, 0, 0, vw / 2, 0, -vh / 2, 0, vh / 2, 0, 0, 1, 0, 0, 0, 0, 1)
      return _m.copy(_s).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse).multiply(_l).elements.slice()
    },
    /** The same page as it is seen when the book lies as it always does, neither tilted nor turned. */
    glassAtRest(sd: number, page: { width: number; height: number }) {
      const { pitch, yaw } = now
      now.pitch = REST; now.yaw = 0; look()
      const m = this.glass(sd, page)
      now.pitch = pitch; now.yaw = yaw; look()
      return m
    },
    get leans() { return Math.hypot(now.pitch - REST, now.yaw) > 0.04 },
    /** Where a spot of a page (in shares of it) is really seen, by the curved page itself. */
    seenAt(sd: number, x: number, y: number) { const [X, Z] = onLine(sec.side[sd][LAY - 1], sd ? x : 1 - x); return px(_v.set(X, H / 2 - y * H, Z)) },
    /** Where the free edge of a leaf in the hand is seen when it has turned by t. */
    edgeAt(t: number, forward: boolean) { sec.leaf(forward ? t : 1 - t, forward ? 0.42 : -0.42, scratch); return px(_v.set(scratch[NS - 1][0], 0, scratch[NS - 1][1]))[0] },
    texture(t: Texture) { gl.initTexture(t) },
    maxTexture: Math.min(gl.capabilities.maxTextureSize, navigator.maxTouchPoints > 1 ? 3072 : 4096) /* a tablet has less room: a page is held as a picture and as a texture */, anisotropy: gl.capabilities.getMaxAnisotropy(), DPR,
    dispose() { gone = true; ready = false; try { settle() } catch { air.length = 0 } for (const m of Object.values(motion)) { const done = m.done; m.done = null; done?.() } scene.traverse(o => { const m = o as Mesh; m.geometry?.dispose() }); shadow.dispose(); sheet.dispose(); gl.dispose(); if (!context.isContextLost()) gl.forceContextLoss() }, // or a browser, which keeps some 16, would take the next book's
  }
}
/** A board: it leaves softly, is carried over, and is let down. */
const swing = (p: number) => p < 0.45 ? 0.5 * (p / 0.45) ** 1.8 : 1 - 0.5 * ((1 - p) / 0.55) ** 2.2
/** Leaning in to it: slow off, and slow to arrive. */
const glide = (p: number) => p < 0.4 ? 0.5 * (p / 0.4) ** 2 : 1 - 0.5 * ((1 - p) / 0.6) ** 3
/** Two rolls set going, and coming to rest: sooner off than a board, as they are light. */
const rollOut = (p: number) => p < 0.3 ? 0.4 * (p / 0.3) ** 2 : 1 - 0.6 * ((1 - p) / 0.7) ** 3.1111
/**
 * A leaf turned: it leaves at once, at one and a half times its mean pace, and slows all the way over until it lies
 * (half an ease-out, half a smoothstep). Taken on from where the pointer had lifted it, with no pause. The board's
 * cubic in-out (1 Jan 2027) sat for a quarter of the turn and then went: the "resistance" the owner felt.
 */
export const leaves = (p: number) => { p = clamp(p); return 0.5 * (1 - (1 - p) ** 3) + 0.5 * p * p * (3 - 2 * p) }
function onLine(L: Line, q: number) { const at = clamp(q), i = Math.max(1, S.findIndex(s => s >= at)), f = (at - S[i - 1]) / (S[i] - S[i - 1]); return [mix(L[i - 1][0], L[i][0], f), mix(L[i - 1][1], L[i][1], f)] as const }
