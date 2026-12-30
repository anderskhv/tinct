import * as THREE from '../vendor/three.module.min.js'
import { setBook, paintPage, wordAt, margins } from './type.js'
import { Section, NS, LAY, S, openSky } from './shape.js'
import { VERT, FRAG } from './glsl.js'
import { drawCover, leatherOf } from './leather-book.js'

const $ = (q) => document.querySelector(q)
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
const mix = (a, b, t) => a + (b - a) * t
const ease = (t) => t * t * (3 - 2 * t)
const lin = (hex) => { const c = new THREE.Color(hex); return new THREE.Vector3(c.r, c.g, c.b) }
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches
const Q = new URLSearchParams(location.search)

// ------------------------------------------------------------------ the three takes
// pitch: + the head of the book comes toward you. Lamp: where it stands from the middle of the book (cm).
const TAKES = {
  window: { pitch: 5.5, cradle: 0, lamp: [-50, 38, 66], key: [0.755, 0.715, 0.645], sky: [0.335, 0.345, 0.36], size: 7, pane: 0.42, fall: 0, float: 0, wood: 0, gilt: 0, tint: '#fbf8f0', table: '#cfc6b6', flick: 0, max: 14, dark: 0 },
  hands: { pitch: 4, cradle: 11, lamp: [-20, 44, 88], key: [0.55, 0.535, 0.51], sky: [0.47, 0.485, 0.505], size: 22, pane: 0, fall: 0, float: 9, wood: 0, gilt: 0, tint: '#faf8f3', table: '#e4e2dd', flick: 0, max: 14, dark: 0 },
  lamp: { pitch: 5, cradle: 0, lamp: [-17, 14, 26], key: [0.90, 0.715, 0.51], sky: [0.12, 0.103, 0.095], size: 3.4, pane: 0, fall: 1, float: 0, wood: 1, gilt: 1, tint: '#f8efdc', table: '#d9d2c4', flick: 1, max: 14, dark: 1 },
}
const NUM = ['pitch', 'cradle', 'size', 'pane', 'fall', 'float', 'wood', 'gilt', 'flick', 'dark']
const flatten = (t) => ({ ...Object.fromEntries(NUM.map((k) => [k, t[k]])), lamp: [...t.lamp], key: [...t.key], sky: [...t.sky], tint: lin(t.tint).toArray(), table: lin(t.table).toArray() })
let take = TAKES[Q.get('take')] ? Q.get('take') : 'window'
let now = flatten(TAKES[take]), from = null, to = null, passing = 1
const TITLE = ['Meditations', 'Marcus Aurelius', 'Translated by George Long']

// ------------------------------------------------------------------ the stage
const canvas = $('#stage')
const gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
gl.outputColorSpace = THREE.LinearSRGBColorSpace // (the shader does it, with the print's own soft shoulder)
gl.autoClear = true
const DPR = Math.min(window.devicePixelRatio || 1, 2)
const scene = new THREE.Scene()
const FOV = 27, TANF = Math.tan((FOV * Math.PI) / 360)
const cam = new THREE.PerspectiveCamera(FOV, 1, 4, 260)
const sun = new THREE.PerspectiveCamera(30, 1, 1, 200)
const SH = Math.min(gl.capabilities.maxTextureSize, 2048)
const shadow = new THREE.WebGLRenderTarget(SH, SH, { depthTexture: new THREE.DepthTexture(SH, SH, THREE.UnsignedIntType) })
shadow.depthTexture.minFilter = shadow.depthTexture.magFilter = THREE.NearestFilter
const depthOnly = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false })
const load = (u, o = {}) => new Promise((ok, no) => new THREE.TextureLoader().load(u, (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; Object.assign(t, o); ok(t) }, undefined, no))
const u = (value) => ({ value })
const share = {
  uGrain: u(null), uShadow: u(shadow.depthTexture), uSun: u(new THREE.Matrix4()), uLamp: u(new THREE.Vector3()), uKey: u(new THREE.Vector3()), uSky: u(new THREE.Vector3()), uTint: u(new THREE.Vector3()),
  uEye: u(cam.position), uAim: u(new THREE.Vector3()), uSize: u(5), uNear: u(1), uFar: u(200), uTan: u(0.3), uPane: u(0), uSway: u(0), uFall: u(0), uWood: u(0), uGilt: u(0), uFlick: u(1), uK: u(0),
  uBook: u(new THREE.Vector3()), uMid: u(new THREE.Vector2()), uPitch: u(0), uTableB: u(lin('#5b3621')),
}
const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true
const mat = (kind, own = {}, side = THREE.FrontSide) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, defines: { [kind]: 1 }, side, uniforms: { ...share, uMap: u(white), uBack: u(white), uTableA: u(new THREE.Vector3(1, 1, 1)), uThrough: u(0), uRecto: u(1), uFlip: u(0), ...own } })

// ------------------------------------------------------------------ geometry that follows the section
const H = 22, BT = 0.26, OV = 0.42, JOINT = 0.55
let W = 15, sec, set, total = 2.4
const book = new THREE.Group(); scene.add(book)
function grid(a, b, flip) {
  const g = new THREE.BufferGeometry(), n = a * b, idx = []
  for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2], ['aO', 1]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * s).fill(k === 'aO' ? 1 : 0), s).setUsage(THREE.DynamicDrawUsage))
  for (let i = 0; i < a - 1; i++) for (let j = 0; j < b - 1; j++) { const p = i * b + j, q = p + b; flip ? idx.push(p, p + 1, q, p + 1, q + 1, q) : idx.push(p, q, p + 1, p + 1, q, q + 1) }
  g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 60)
  return g
}
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; book.add(o); return o }
const VS = [0, 0.05, 0.16, 0.5, 0.84, 0.95, 1], VL = [0, 0.1, 0.24, 0.4, 0.5, 0.6, 0.76, 0.9, 1]
const pages = [0, 1].map((sd) => mesh(grid(NS, VS.length, !sd), mat('PAPER', { uRecto: u(sd) })))
const edgeM = mat('EDGE', {}, THREE.DoubleSide)
const blocks = [0, 1].map(() => ({ head: mesh(grid(NS, LAY), edgeM), tail: mesh(grid(NS, LAY), edgeM), fore: mesh(grid(LAY, 2), edgeM) }))
const leather = mat('LEATHER', { uTableA: u(lin('#191715')) }, THREE.DoubleSide)
const spine = mesh(grid(15, 2), leather)
const ribbon = mesh(grid(12, 2), mat('RIBBON', {}, THREE.DoubleSide))
const bands = [0, 1].map(() => mesh(grid(13, 7), mat('BAND', {}, THREE.DoubleSide)))
// a face seen exactly side-on can poke through the page above it: these always give way
for (const m of [edgeM, leather]) { m.polygonOffset = true; m.polygonOffsetFactor = 1.5; m.polygonOffsetUnits = 4 }
const coverM = mat('COVER')
const pool = Array.from({ length: 5 }, () => { const g = grid(NS, VL.length, false); const f = mesh(g, mat('PAPER')), b = mesh(g, mat('PAPER', { uRecto: u(0), uFlip: u(1) }, THREE.BackSide)); f.visible = b.visible = false; return { g, f, b, rows: VL.map(() => S.map(() => [0, 0])) } })
const table = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), mat('TABLE')); table.geometry.setAttribute('aO', new THREE.BufferAttribute(new Float32Array(4).fill(1), 1)); scene.add(table)
let boards = []
function makeBoards() {
  for (const b of boards) { book.remove(b); b.traverse((o) => o.geometry?.dispose()) }
  const w = W + OV - JOINT, h = H + 2 * OV, r = 0.28, bv = 0.09
  const sh = new THREE.Shape(), X0 = bv, X1 = w - bv, Y = h / 2 - bv
  sh.moveTo(X0, -Y); sh.lineTo(X1 - r, -Y); sh.quadraticCurveTo(X1, -Y, X1, -Y + r); sh.lineTo(X1, Y - r); sh.quadraticCurveTo(X1, Y, X1 - r, Y); sh.lineTo(X0, Y); sh.closePath()
  boards = [0, 1].map((sd) => {
    const g = new THREE.ExtrudeGeometry(sh, { depth: BT - 2 * bv, bevelThickness: bv, bevelSize: bv, bevelSegments: 5, curveSegments: 8 })
    g.translate(JOINT, 0, -BT + bv)
    if (!sd) { g.rotateY(Math.PI); g.translate(0, 0, -BT) }
    g.setAttribute('aO', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(0.85), 1))
    const m = new THREE.Mesh(g, leather), piv = new THREE.Group(); m.frustumCulled = false
    piv.add(m); piv.board = [m]
    if (!sd) {
      const pg = new THREE.PlaneGeometry(w - 0.1, h - 0.1); pg.setAttribute('aO', new THREE.BufferAttribute(new Float32Array(4).fill(1), 1))
      const c = new THREE.Mesh(pg, coverM); c.rotation.y = Math.PI; c.position.x = -(JOINT + w / 2); piv.add(c); piv.cover = c
    }
    book.add(piv); return piv
  })
}
const P3 = (a, i, x, y, z) => { a[i * 3] = x; a[i * 3 + 1] = y; a[i * 3 + 2] = z }
const touch = (g) => { for (const k of ['position', 'normal', 'uv', 'aO']) g.attributes[k].needsUpdate = true }

// ------------------------------------------------------------------ where you are
let turned = 0 // leaves lying on the left
let air = [] // leaves on their way, lowest first
let leaves = 0, solo = false, side = 1, openness = CALM || Q.has('open') ? 1 : 0, opening = false
let size = +Q.get('size') || 0, zoom = 1, zoomTo = 1
const pan = { x: 0, y: 0, tx: 0, ty: 0 }, nod = { x: 0, y: 0, tx: 0, ty: 0 }
const lampAt = { x: 0, y: 0, tx: 0, ty: 0 }
let base = { x: 0, y: 0, d: 60 }, centre = 0
let tilt = null // your own, once you have moved the slider
const marks = []
const thick = () => clamp(leaves * 0.022, 2, 3.4)
const readOf = () => (turned + air.reduce((a, l) => a + l.t, 0)) / leaves

// ------------------------------------------------------------------ page pictures
const cache = new Map(); let paper = null, marble = null
const maxK = () => Math.min(4096 / set.h, 4096 / set.w)
function picture(n, k = restK()) {
  if (n < 0 || n >= set.pages.length) return marble
  let e = cache.get(n)
  if (!e) { const cv = document.createElement('canvas'); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; e = { cv, t, k: 0 }; cache.set(n, e) }
  else { cache.delete(n); cache.set(n, e) }
  if (e.k < k * 0.98 || e.stale) { paintPage(e.cv, set, set.pages[n], Math.max(k, e.stale ? e.k : 0), marks); if (e.k) e.t.dispose(); e.k = Math.max(k, e.stale ? e.k : 0); e.stale = false; e.t.needsUpdate = true }
  return e.t
}
const restK = () => Math.min(DPR * 1.45, maxK())
function sweep() { const keep = innerWidth < 700 ? 7 : 11; for (const [n, e] of cache) { if (cache.size <= keep) break; if (shown().includes(n)) continue; e.t.dispose(); e.cv.width = 1; cache.delete(n) } }
const shown = () => { const r = 2 * (turned + air.length); return [2 * turned - 1, 2 * turned - 2, r, r + 1, ...air.flatMap((l) => [2 * l.i, 2 * l.i + 1])] }
const dress = (m, n, back) => { const map = picture(n); m.uniforms.uMap.value = map; m.uniforms.uBack.value = back < 0 || back >= set.pages.length ? white : cache.get(back)?.t || white }

// ------------------------------------------------------------------ layout
function layout(keep = true) {
  const vw = innerWidth, vh = innerHeight
  cam.aspect = vw / vh; quality = 0; res(1)
  const at = set && keep ? place : null
  solo = vh > vw * 1.02
  const wide = vw - 2 * (solo ? 10 : 34), high = vh - (solo ? 58 + 82 : 62 + 76)
  W = H * (solo ? clamp((wide / high) * 1.0, 0.56, 0.8) : clamp((wide / 2 / high) * 0.985, 0.66, 0.85))
  sec = new Section(W, total)
  const f = fit(0, 0, 0), k = innerHeight / (2 * TANF * (f.d - 1.4))
  const w = W * k, h = H * k
  if (!size) size = w < 460 ? 19 : clamp(Math.round(w / 29), 19, 25)
  set = setBook(TEXT, { w, h, size, title: TITLE })
  leaves = set.pages.length / 2; total = thick(); sec.total = total
  for (const e of cache.values()) e.t.dispose(); cache.clear(); air = []; hover = null
  let n = at === null ? set.pages.findIndex((p) => p.head === START) : 2
  if (at !== null) for (const p of set.pages) if (p.lines.length && p.first <= at) n = p.n
  turned = (n + 1) >> 1; side = n % 2 ? 0 : 1; centre = solo ? (side ? 1 : -1) : 0
  makeBoards(); drawBoard(); const mine = place; told(); if (at !== null) place = mine; wake()
}
const START = 'Book 2'
let place = 0 // the word you are at: changed by turning, never by a new size of type or window
const here = () => (solo ? (side ? 2 * turned : 2 * turned - 1) : Math.max(2 * turned - 1, 0))
function drawBoard() {
  const c = document.createElement('canvas'), h = 1400, w = Math.round((h * (W + OV - JOINT)) / (H + 2 * OV)); c.width = w; c.height = h
  drawCover(c.getContext('2d'), w, h, { art: ART, colours: leatherOf('meditations'), leather: GRAIN })
  coverM.uniforms.uMap.value.dispose?.(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; coverM.uniforms.uMap.value = t
}

/** How far back the camera stands for the whole book (or the one page) to fill the room there is. */
const _v = new THREE.Vector3()
function fit(pitch, cradle, shut) {
  const vw = innerWidth, vh = innerHeight, t = [58, solo ? 80 : 74], sx = solo ? 6 : 30
  const c = Math.cos(cradle), s = Math.sin(cradle), cp = Math.cos(pitch), sp = Math.sin(pitch), hh = H / 2 + OV, lift = Math.abs(sp) * hh
  const pts = [], X = W + OV
  for (const x of solo ? [-0.03 * W, X] : [-X, X]) for (const y of [-hh, hh]) for (const z of [-BT, total * 0.55]) { const xx = x * c, zz = Math.abs(x) * s + z; pts.push([xx, y * cp - zz * sp, y * sp + zz * cp + lift]) }
  let d = 60, cx = solo ? X / 2 : 0, cy = 0
  for (let i = 0; i < 14; i++) {
    let a = 1e9, b = -1e9, lo = 1e9, hi = -1e9
    for (const [x, y, z] of pts) { const q = 1 / (d - z), px = (x - cx) * q, py = (y - cy) * q; a = Math.min(a, px); b = Math.max(b, px); lo = Math.min(lo, py); hi = Math.max(hi, py) }
    const kx = (b - a) / ((2 * TANF * (vw - 2 * sx)) / vh), ky = (hi - lo) / ((2 * TANF * (vh - t[0] - t[1])) / vh)
    d *= Math.max(kx, ky)
    cx += ((a + b) / 2) * d; cy += ((lo + hi) / 2) * d
    if (!solo) cx = 0
  }
  cy += ((t[0] - t[1]) / vh) * TANF * d
  return { x: cx, y: cy, d, lift }
}

// ------------------------------------------------------------------ one frame
let sectionKey = ''
const hull = { L: [], R: [] }
function shape(pitchNow) {
  const read = clamp(readOf(), 0, 1), shut = 1 - ease(openness), cr = (now.cradle * Math.PI) / 180
  const key = [read.toFixed(5), shut.toFixed(5), cr.toFixed(5), W, total, air.map((l) => l.t.toFixed(5) + l.lead.toFixed(4) + l.skew.toFixed(3)).join()].join('|')
  if (key === sectionKey) return false
  sectionKey = key
  sec.set(read, cr, shut)
  const top = [sec.side[0][LAY - 1], sec.side[1][LAY - 1]]
  // leaves in the air
  pool.forEach((p, k) => {
    const l = air[k]; p.f.visible = p.b.visible = !!l
    if (!l) return
    const b = Math.sin(Math.PI * l.t)
    VL.forEach((v, r) => { const d = (v - 0.5) * 2 * l.skew; sec.leaf(clamp(l.t + d * 0.05 * b, 0, 1), l.lead + d * 0.55, p.rows[r]) })
    p.line = p.rows[4]
  })
  // leaves lie on one another, not in one another
  air.forEach((l, k) => { const up = 0.022 * ((1 - l.t) * (air.length - k) - l.t * (k + 1)); for (const row of pool[k].rows) { let px = row[0][0], pz = row[0][1]; for (let i = 1; i < NS; i++) { const dx = row[i][0] - px, dz = row[i][1] - pz, q = up * Math.min(1, S[i] * 14) / (Math.hypot(dx, dz) || 1); px = row[i][0]; pz = row[i][1]; row[i][0] -= dz * q; row[i][1] += dx * q } } })
  const lines = air.map((_, k) => pool[k].line)
  // the two pages lying open
  for (const sd of [0, 1]) {
    const g = pages[sd].geometry, { position: p, normal: n, uv, aO } = g.attributes, L = top[sd], O = top[1 - sd]
    for (let i = 0; i < NS; i++) {
      const a = L[Math.max(0, i - 1)], c = L[Math.min(NS - 1, i + 1)]; let tx = c[0] - a[0], tz = c[1] - a[1]; const q = Math.hypot(tx, tz) || 1
      const nx = (sd ? -tz : tz) / q, nz = (sd ? tx : -tx) / q
      const others = [O, ...lines], o = openSky(L[i], [nx, nz], sd ? others : [L.slice(i)], sd ? [L.slice(i)] : others)
      VS.forEach((v, j) => {
        const m = i * VS.length + j, end = Math.max(0, 1 - Math.min(v, 1 - v) / 0.16)
        P3(p.array, m, L[i][0], (v - 0.5) * H, L[i][1]); P3(n.array, m, nx, 0, nz)
        uv.array[m * 2] = sd ? S[i] : 1 - S[i]; uv.array[m * 2 + 1] = v; aO.array[m] = o + (1 - o) * 0.28 * end
      })
    }
    touch(g)
    const B = blocks[sd], T = sec.T[sd]
    for (const [q, y, ny] of [[B.head, H / 2 - 0.02, 1], [B.tail, -H / 2 + 0.02, -1]]) {
      const A = q.geometry.attributes
      for (let i = 0; i < NS; i++) for (let k = 0; k < LAY; k++) { const m = i * LAY + k, P = sec.side[sd][k][i]; P3(A.position.array, m, P[0], y, P[1]); P3(A.normal.array, m, 0, ny, 0); A.uv.array[m * 2] = S[i]; A.uv.array[m * 2 + 1] = ((k / (LAY - 1)) * T) / 2.4; A.aO.array[m] = (0.62 + (0.36 * k) / (LAY - 1)) * (0.6 + 0.45 * Math.min(1, S[i] * 9)) }
      touch(q.geometry)
    }
    const A = B.fore.geometry.attributes, an = sec.ang[sd]
    for (let k = 0; k < LAY; k++) for (let j = 0; j < 2; j++) { const m = k * 2 + j, P = sec.side[sd][k][NS - 1]; P3(A.position.array, m, P[0], (j - 0.5) * (H - 0.04), P[1]); P3(A.normal.array, m, (sd ? 1 : -1) * Math.cos(an), 0, Math.sin(an)); A.uv.array[m * 2] = j * 1.4; A.uv.array[m * 2 + 1] = ((k / (LAY - 1)) * T) / 2.4; A.aO.array[m] = 0.62 + (0.36 * k) / (LAY - 1) }
    touch(B.fore.geometry)
    const pv = boards[sd]; pv.position.z = sec.hinge; pv.rotation.y = sd ? -an : an
    for (const m of pv.board) m.position.z = -sec.hinge
    if (pv.cover) pv.cover.position.z = -sec.hinge - BT - 0.012
  }
  // leaves
  air.forEach((l, k) => {
    const pl = pool[k], { position: p, normal: n, uv, aO } = pl.g.attributes, M = VL.length
    // light is worked out for the side of it that you see more of
    const seesFront = l.t < 0.5
    for (let r = 0; r < M; r++) for (let i = 0; i < NS; i++) { const m = i * M + r, P = pl.rows[r][i]; P3(p.array, m, P[0], (VL[r] - 0.5) * H, P[1] + 0.012 * (k + 1) * 0); uv.array[m * 2] = S[i]; uv.array[m * 2 + 1] = VL[r] }
    for (let i = 0; i < NS; i++) {
      const L = pl.line, a = L[Math.max(0, i - 1)], c = L[Math.min(NS - 1, i + 1)], q = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1
      let nx = -(c[1] - a[1]) / q, nz = (c[0] - a[0]) / q
      const mine = L.slice(i)
      const o = seesFront ? openSky(L[i], [nx, nz], [top[0], ...lines.slice(0, k)], [mine]) : openSky(L[i], [-nx, -nz], [mine], [top[1], ...lines.slice(k + 1)])
      for (let r = 0; r < M; r++) {
        const m = i * M + r, A = pl.rows[r][Math.max(0, i - 1)], C = pl.rows[r][Math.min(NS - 1, i + 1)], D = pl.rows[Math.max(0, r - 1)][i], U = pl.rows[Math.min(M - 1, r + 1)][i]
        const ux = C[0] - A[0], uz = C[1] - A[1], vx = U[0] - D[0], vz = U[1] - D[1], vy = (VL[Math.min(M - 1, r + 1)] - VL[Math.max(0, r - 1)]) * H
        const X = -uz * vy, Y = uz * vx - ux * vz, Z = ux * vy, s = Math.hypot(X, Y, Z) || 1
        const end = Math.max(0, 1 - Math.min(VL[r], 1 - VL[r]) / 0.16)
        P3(n.array, m, X / s, Y / s, Z / s); aO.array[m] = Math.max(0.12, o + (1 - o) * 0.28 * end)
      }
    }
    touch(pl.g)
    const go = ease(clamp(Math.sin(Math.PI * l.t) * 1.6, 0, 1)); pl.f.material.uniforms.uThrough.value = pl.b.material.uniforms.uThrough.value = go
  })
  // the spine, from board to board
  { const k = 0.3 + sec.hinge * 0.62, a = sec.put(0, JOINT + 0.06, -BT), d = sec.put(1, JOINT + 0.06, -BT), b = sec.put(0, JOINT - k, -BT), c = sec.put(1, JOINT - k, -BT), A = spine.geometry.attributes
    for (let i = 0; i < 15; i++) { const t = i / 14, q = 1 - t, w = [q * q * q, 3 * q * q * t, 3 * q * t * t, t * t * t], x = w[0] * a[0] + w[1] * b[0] + w[2] * c[0] + w[3] * d[0], z = w[0] * a[1] + w[1] * b[1] + w[2] * c[1] + w[3] * d[1]
      const w2 = [q * q, 2 * q * t, t * t], tx = w2[0] * (b[0] - a[0]) + w2[1] * (c[0] - b[0]) + w2[2] * (d[0] - c[0]), tz = w2[0] * (b[1] - a[1]) + w2[1] * (c[1] - b[1]) + w2[2] * (d[1] - c[1]), s = Math.hypot(tx, tz) || 1
      for (let j = 0; j < 2; j++) { const m = i * 2 + j; P3(A.position.array, m, x, (j - 0.5) * (H + 2 * OV), z); P3(A.normal.array, m, tz / s, 0, -tx / s); A.aO.array[m] = 0.75 } }
    touch(spine.geometry) }
  // the sewn bands at head and tail, between the two halves of the block
  bands.forEach((q, e) => { const A = q.geometry.attributes, a = sec.put(0, 0.62, Math.min(0.5, sec.T[0] * 0.5)), b = sec.put(1, 0.62, Math.min(0.5, sec.T[1] * 0.5)), dip = 0.2
    for (let i = 0; i < 13; i++) { const t = i / 12, x = mix(a[0], b[0], t), z = mix(a[1], b[1], t) - dip * Math.sin(Math.PI * t)
      for (let j = 0; j < 7; j++) { const m = i * 7 + j, an = (j / 6) * Math.PI * 1.1, s = e ? -1 : 1; P3(A.position.array, m, x, s * (H / 2 - 0.02 + 0.13 * Math.sin(an)), z + 0.13 * Math.cos(an)); P3(A.normal.array, m, 0, s * Math.sin(an), Math.cos(an)); A.uv.array[m * 2] = t; A.uv.array[m * 2 + 1] = j / 6; A.aO.array[m] = 0.7 } }
    touch(q.geometry) })
  { const A = ribbon.geometry.attributes, sd = sec.T[1] > 0.6 ? 1 : 0, P = sec.put(sd, W * 0.06, sec.T[sd] * 0.42)
    for (let i = 0; i < 12; i++) { const t = i / 11, y = -H / 2 + 0.5 - t * 1.9, z = mix(P[1], -BT + 0.05, ease(clamp((t - 0.2) / 0.55, 0, 1))), x = P[0] + Math.sin(t * 2.6) * 0.16
      for (let j = 0; j < 2; j++) { const m = i * 2 + j; P3(A.position.array, m, x + (j - 0.5) * 0.44, y - (i === 11 ? j * 0.3 : 0), z); P3(A.normal.array, m, 0, -0.35, 0.94); A.uv.array[m * 2] = j; A.uv.array[m * 2 + 1] = t; A.aO.array[m] = 0.55 + 0.4 * t } }
    touch(ribbon.geometry); ribbon.visible = openness > 0.98 }
  return true
}
function dressAll() {
  const r = 2 * (turned + air.length), lft = 2 * turned - 1
  dress(pages[0].material, lft, lft - 1); dress(pages[1].material, r, r + 1)
  air.forEach((l, k) => { dress(pool[k].f.material, 2 * l.i, 2 * l.i + 1); dress(pool[k].b.material, 2 * l.i + 1, 2 * l.i); pool[k].f.material.uniforms.uBack.value = cache.get(2 * l.i + 1)?.t || white })
  sweep()
}

let last = 0, running = false, awakeTo = 0, alive = 0, quality = 1, slow = 0, crisp = true
const wake = (ms = 0) => { awakeTo = Math.max(awakeTo, performance.now() + ms); if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame) } }
const near = (a, b, e) => Math.abs(a - b) < e
function follow(o, k, tk, dt, rate, e = 1e-4) { if (near(o[k], o[tk], e)) { o[k] = o[tk]; return false } o[k] += (o[tk] - o[k]) * (1 - Math.exp(-dt * rate)); return true }
const view = { get z() { return zoom }, set z(v) { zoom = v }, get tz() { return zoomTo } }
function res(k) { gl.setPixelRatio(DPR * k); gl.setSize(innerWidth, innerHeight, false); crisp = k === 1 }

function frame(ts) {
  const dt = Math.min(0.05, Math.max(0.001, (ts - last) / 1000)); const gap = ts - last; last = ts
  let busy = ts < awakeTo
  if (passing < 1) { passing = Math.min(1, passing + dt / (CALM ? 0.01 : 1.15)); const k = ease(passing); for (const n of NUM) now[n] = mix(from[n], to[n], k); for (const n of ['lamp', 'key', 'sky', 'tint', 'table']) now[n] = now[n].map((_, i) => mix(from[n][i], to[n][i], k)); busy = true }
  if (opening) { openness = Math.min(1, openness + dt / 1.7); if (openness === 1) opening = false; busy = true }
  busy = stepLeaves(dt) || busy
  busy = follow(view, 'z', 'tz', dt, 11, 1e-3) || busy
  for (const [a, b] of [['x', 'tx'], ['y', 'ty']]) { busy = follow(pan, a, b, dt, held?.kind === 'pan' || pinch ? 60 : 11, 2e-3) || busy; busy = follow(nod, a, b, dt, 5, 2e-3) || busy; busy = follow(lampAt, a, b, dt, 12, 5e-3) || busy }
  const c = { a: centre, b: solo ? (side ? 1 : -1) : 0 }; busy = follow(c, 'a', 'b', dt, air.length ? 5 : 8, 1e-3) || busy; centre = c.a
  alive = clamp(alive + (ts < stirred + 9000 && !CALM ? dt * 2 : -dt * 0.6), 0, 1); if (alive > 0) busy = true

  const lean = ease(clamp((zoom - 1) / 0.8, 0, 1))
  const pitch = ((now.pitch * (1 - 0.75 * lean) + nod.y) * Math.PI) / 180, yaw = (nod.x * Math.PI) / 180
  shape(pitch); dressAll()
  const rest = fit((now.pitch * Math.PI) / 180, (now.cradle * Math.PI) / 180, 0), open = ease(openness)
  book.rotation.set(pitch, yaw, 0); const lift = Math.abs(Math.sin(pitch)) * (H / 2 + OV); book.position.set(0, 0, lift)
  // solo: the page you look at in the middle; both: the gutter. Shut, the front board.
  const X = solo ? rest.x * centre : mix((W + OV) / 2, 0, open)
  base = { x: X, y: rest.y, d: rest.d, plane: total * 0.55 + lift }
  const D = base.d - base.plane, far = 1 + (1 - open) * (solo ? 0.1 : 0.14)
  cam.position.set(X + pan.x, base.y + pan.y, base.plane + (D * far) / zoom); cam.updateProjectionMatrix(); cam.updateMatrixWorld()
  // light
  const L = share.uLamp.value.set(now.lamp[0] + lampAt.x, now.lamp[1] + lampAt.y, now.lamp[2]); const t = ts / 1000
  const fl = now.flick * alive; share.uFlick.value = 1 + fl * (0.022 * Math.sin(t * 9.1) + 0.018 * Math.sin(t * 13.7 + 1) + 0.02 * Math.sin(t * 5.3 + 2)); L.x += fl * 0.12 * Math.sin(t * 7.3); L.y += fl * 0.1 * Math.sin(t * 6.1 + 1)
  sway += dt * alive * now.pane; share.uSway.value = sway
  const aim = share.uAim.value.set(0, 0, 1.2), dist = L.distanceTo(aim), reach = Math.max(W, H / 2) + 5
  sun.position.copy(L); sun.up.set(0, 1, 0); sun.lookAt(aim); sun.near = Math.max(1, dist - reach * 1.25); sun.far = dist + reach * 1.6 + now.float; const tn = Math.min(1.7, reach / Math.max(4, dist - 7)); sun.fov = (Math.atan(tn) * 360) / Math.PI; sun.updateProjectionMatrix(); sun.updateMatrixWorld()
  share.uSun.value.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse); share.uTan.value = tn; share.uNear.value = sun.near; share.uFar.value = sun.far
  share.uKey.value.fromArray(now.key).multiplyScalar(1 / Math.max(0.35, L.clone().sub(aim).normalize().z) ** (now.fall ? 0.8 : 1)); share.uSky.value.fromArray(now.sky); share.uTint.value.fromArray(now.tint)
  share.uSize.value = now.size; share.uPane.value = now.pane; share.uFall.value = now.fall; share.uWood.value = now.wood; share.uGilt.value = now.gilt; share.uPitch.value = pitch
  table.material.uniforms.uTableA.value.fromArray(now.table); table.position.z = -BT - now.float - 0.01
  const half = mix((W + OV) / 2, W + OV, open); share.uBook.value.set(half, H / 2 + OV, now.float + Math.max(0, lift - Math.sin(Math.abs(pitch)) * (H / 2 + OV))); share.uMid.value.set(W + OV - half, 0)
  // draw
  table.visible = false; scene.overrideMaterial = depthOnly; gl.setRenderTarget(shadow); gl.clear(); gl.render(scene, sun)
  table.visible = true; scene.overrideMaterial = null; gl.setRenderTarget(null)
  const moving = air.length || opening || passing < 1 || held || pinch
  if (moving && gap > 27 && gap < 400) { if (++slow > 4 && quality !== 0.5) { quality = quality === 1 || !quality ? 0.72 : 0.5; slow = 0 } } else if (gap < 20) slow = Math.max(0, slow - 1)
  const want = moving && quality ? quality : 1
  if (gl.getPixelRatio() !== DPR * want) res(want)
  gl.render(scene, cam); canvas.dataset.frames = +(canvas.dataset.frames || 0) + 1
  if (busy) requestAnimationFrame(frame); else { running = false; if (!crisp) { res(1); gl.render(scene, cam) } canvas.dataset.still = '1' }
  if (busy) delete canvas.dataset.still
}
let sway = 0, stirred = 0
const stir = () => { stirred = performance.now(); wake(50) }

// ------------------------------------------------------------------ leaves
let hover = null
const leaf = (i, t, want) => ({ i, t, v: 0, want, lead: 0, lv: 0, skew: 0, held: false })
function stepLeaves(dt) {
  if (!air.length) return false
  for (const l of air) {
    const dir = l.want ? 1 : -1
    let lead = 0
    if (l.held) { lead = l.pull; l.v = 0 }
    else if (l.peek) { l.t += (0.022 - l.t) * (1 - Math.exp(-dt * 9)); lead = 1.6 }
    else {
      // lifted by a hand, then let fall: it gathers speed, and the air under it slows the landing
      l.v += (dir * 7.4 - l.v * 1.9) * dt
      const left = l.want ? 1 - l.t : l.t; l.v = clamp(l.v, -(left * 8 + 0.3), left * 8 + 0.3); if (dir > 0 ? l.v < 0 : l.v > 0) l.v *= 0.8
      l.t += l.v * dt
      const p = l.want ? l.t : 1 - l.t; lead = dir * mix(0.42, -0.36, ease(clamp(p / 0.62, 0, 1)))
      l.skew *= Math.exp(-dt * 2.2)
    }
    l.lv += ((lead - l.lead) * 190 - l.lv * 17) * dt; l.lead += l.lv * dt
  }
  for (let k = 1; k < air.length; k++) if (air[k].t > air[k - 1].t - 0.05 && air[k - 1].t < 0.97 && air[k].want) air[k].t = Math.max(0, air[k - 1].t - 0.05)
  for (let k = air.length - 2; k >= 0; k--) if (!air[k].want && air[k].t < air[k + 1].t + 0.05 && air[k + 1].t > 0.03) air[k].t = Math.min(1, air[k + 1].t + 0.05)
  let landed = false
  while (air.length && air[0].want && !air[0].held && air[0].t >= 1) { air.shift(); turned++; landed = true }
  while (air.length && !air.at(-1).want && !air.at(-1).held && !air.at(-1).peek && air.at(-1).t <= 0) { air.pop(); landed = true }
  if (landed && queued) { const d = Math.sign(queued); queued -= d; go(d) }
  if (landed) { sectionKey = ''; told(); if (!air.length) soon() }
  return air.length > 0 && !(air.length === 1 && air[0].peek && near(air[0].t, 0.022, 0.0004) && Math.abs(air[0].lv) < 0.01)
}
function dropPeek() { if (hover) { hover.peek = false; if (!hover.held) hover.want = hover.home; hover = null } }
/** Take the next leaf (dir 1) or the last one back (-1). */
function take1(dir) {
  dropPeek()
  if (dir > 0) {
    const back = air.find((l) => !l.want && !l.held); if (back) { back.want = 1; return back }
    if (air.length >= 4 || turned + air.length >= leaves) return null
    const l = leaf(turned + air.length, 0, 1); air.push(l); return l
  }
  const fwd = air.findLast((l) => l.want && !l.held); if (fwd) { fwd.want = 0; return fwd }
  if (air.length >= 4 || turned <= 0) return null
  turned--; const l = leaf(turned, 1, 0); air.unshift(l); return l
}
function go(dir) {
  stir(); if (openness < 1) return openIt()
  if (solo) {
    if (dir > 0 && side === 0 && 2 * turned < set.pages.length) { side = 1; homePan(); told(); return }
    if (dir < 0 && side === 1 && turned > 0) { side = 0; homePan(); told(); return }
  }
  if (CALM) { const n = clamp(turned + dir, 0, leaves); if (n !== turned) { turned = n; if (solo) side = dir > 0 ? 0 : 1; sectionKey = ''; told() } return wake() }
  const l = take1(dir); if (!l) { if (air.length >= 4) queued = clamp(queued + dir, -6, 6); return }
  l.v = dir * 0.55; l.skew = 0.35; if (solo) side = dir > 0 ? 0 : 1; homePan(); told()
}
let queued = 0
const homePan = () => { if (zoomTo > 1 && solo) { pan.tx = 0; pan.ty = topPan() } }
const topPan = () => (H / 2) * (1 - 1 / zoomTo)
function openIt() { if (openness < 1 && !opening) { opening = true; stir() } }
let idle; const soon = () => { clearTimeout(idle); idle = setTimeout(() => { const r = 2 * turned; for (const n of [r + 1, r + 2, r + 3, r - 2, r - 3]) if (n >= 0 && n < set.pages.length && !cache.has(n)) { picture(n); gl.initTexture(cache.get(n).t); return soon() } }, 60) }

// ------------------------------------------------------------------ hands
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2()
function hit(x, y) {
  ndc.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2); ray.setFromCamera(ndc, cam)
  const h = ray.intersectObjects([pages[0], pages[1]], false)[0]
  if (h) { const sd = h.object === pages[1] ? 1 : 0; return { sd, u: h.uv.x, v: h.uv.y, out: sd ? h.uv.x : 1 - h.uv.x, n: sd ? 2 * (turned + air.length) : 2 * turned - 1 } }
  const b = ray.intersectObjects(boards.flatMap((p) => p.children), false)[0]
  return b ? { board: true, sd: b.point.x > 0 ? 1 : 0, out: 1.02, v: clamp(b.point.y / H + 0.5, 0, 1) } : null
}
const EDGE = 0.13
const world = (x, y, z = zoomTo) => { const k = (TANF * (base.d - base.plane)) / z; return [((x / innerWidth) * 2 - 1) * k * cam.aspect, (1 - (y / innerHeight) * 2) * k] }
function limits(z = zoomTo) { const rx = solo ? (W / 2) : W, k = 1 - 1 / z; pan.tx = clamp(pan.tx, -rx * k, rx * k); pan.ty = clamp(pan.ty, -(H / 2) * k - (z > 1 ? 1 : 0), (H / 2) * k + (z > 1 ? 1 : 0)); if (z <= 1.001) pan.tx = pan.ty = 0 }
function zoomAt(x, y, z) { z = clamp(z, 1, 4); const a = world(x, y, zoomTo), b = world(x, y, z); pan.tx += a[0] - b[0]; pan.ty += a[1] - b[1]; zoomTo = z; limits(); stir(); told(); clearTimeout(sharp); sharp = setTimeout(sharpen, 220) }
let sharp
function sharpen() { if (air.length || zoomTo < 1.15) return; const k = Math.min(DPR * 1.2 * zoomTo, maxK(), Math.sqrt(16e6 / (set.w * set.h))); for (const n of [2 * turned - 1, 2 * turned]) if (n >= 0 && n < set.pages.length) picture(n, k); wake() }
let held = null, pinch = null; const down = new Map()
const tipAt = (l) => { const o = pool[4].tmp ??= S.map(() => [0, 0]); sec.leaf(l.t, l.pull ?? 0, o); _v.set(o[NS - 1][0], 0, o[NS - 1][1]).applyMatrix4(book.matrixWorld).project(cam); return ((_v.x + 1) / 2) * innerWidth }
function carry(l, x) { let a = 0, b = 1; const t0 = l.t; for (let i = 0; i < 13; i++) { l.t = (a + b) / 2; if (tipAt(l) > x) a = l.t; else b = l.t } const t = clamp(l.t, 0.004, 0.996); l.t = t0 + (t - t0) * 0.6; l.goal = t }
function grab(dir, h, x) {
  const l = take1(dir); if (!l) return null
  l.held = true; l.pull = dir > 0 ? 0.42 : -0.42; l.skew = clamp((h?.v ?? 0.5) - 0.5, -0.5, 0.5) * 2 * (dir > 0 ? 1 : -1)
  return { l, dir, off: tipAt(l) - x, x0: x }
}
canvas.addEventListener('pointerdown', (e) => {
  if (openness < 1) return openIt()
  canvas.setPointerCapture(e.pointerId); down.set(e.pointerId, { x: e.clientX, y: e.clientY }); stir(); $('#hint').classList.add('gone')
  if (down.size === 2) { const [a, b] = [...down.values()]; letGo(true); clearTimeout(press); pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: zoomTo, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; return }
  if (down.size > 2) return
  const h = hit(e.clientX, e.clientY), touchy = e.pointerType !== 'mouse'
  held = { kind: 'maybe', x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, h, touchy, t: performance.now(), v: 0, shift: e.shiftKey }
  if (!h) held.kind = 'light'
  else if (!touchy && h.out > 1 - EDGE && zoom < 1.05 && !(h.sd ? turned + air.length >= leaves : !turned)) { const g = grab(h.sd ? 1 : -1, h, e.clientX); if (g) held = { ...held, ...g, kind: 'turn' } }
  if (touchy && h && !h.board) press = setTimeout(() => { if (held?.kind === 'maybe') { startMark(held); navigator.vibrate?.(8) } }, 380)
})
let press
function startMark(g) { const p = set.pages[g.h.n], a = p && wordAt(set, p, g.h.u * set.w, (1 - g.h.v) * set.h); if (a === null || a === undefined) { g.kind = 'none'; return } g.kind = 'mark'; g.mk = { a, b: a, from: a, ink: 'yellow' }; marks.push(g.mk); repaint(g.h.n) }
const repaint = (n) => { const e = cache.get(n); if (e) e.stale = true; wake() }
canvas.addEventListener('pointermove', (e) => {
  const p = down.get(e.pointerId)
  if (p) { p.x = e.clientX; p.y = e.clientY }
  if (pinch && down.size >= 2) {
    const [a, b] = [...down.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2
    const w0 = world(pinch.mx, pinch.my), w1 = world(mx, my); pan.tx -= w1[0] - w0[0]; pan.ty -= w1[1] - w0[1]; pinch.mx = mx; pinch.my = my
    zoomAt(mx, my, (pinch.z * d) / pinch.d); return
  }
  if (!held) { if (e.pointerType === 'mouse') idleMove(e); return }
  const g = held, dx = e.clientX - g.x, dy = e.clientY - g.y, dt = Math.max(1, performance.now() - (g.tm || g.t)); g.v = g.v * 0.6 + ((e.clientX - g.lx) / dt) * 0.4; g.tm = performance.now()
  if (g.kind === 'maybe' && Math.hypot(dx, dy) > (g.touchy ? 9 : 4)) {
    clearTimeout(press)
    if (zoom > 1.05) g.kind = 'pan'
    else if (g.touchy) {
      if (Math.abs(dx) < Math.abs(dy) * 1.1) g.kind = 'none'
      else if (solo && ((dx < 0 && side === 0) || (dx > 0 && side === 1 && turned > 0))) { g.kind = 'none'; go(dx < 0 ? 1 : -1) }
      else { const k = grab(dx < 0 ? 1 : -1, g.h, g.x); if (k) Object.assign(g, k, { kind: 'turn' }); else g.kind = 'none' }
    } else if (g.h && !g.h.board) startMark(g)
  }
  if (g.kind === 'turn') { const fade = clamp(1 - Math.abs(dx) / (innerWidth * 0.3), 0, 1); carry(g.l, e.clientX + g.off * fade) }
  if (g.kind === 'pan') { const a = world(g.lx, g.ly), b = world(e.clientX, e.clientY); pan.tx -= b[0] - a[0]; pan.ty -= b[1] - a[1]; limits() }
  if (g.kind === 'light') { const a = world(g.lx, g.ly, 1), b = world(e.clientX, e.clientY, 1); moveLamp((b[0] - a[0]) * 1.5, (b[1] - a[1]) * 1.5) }
  if (g.kind === 'mark') { const h = hit(e.clientX, e.clientY); if (h && h.n === g.h.n) { const b = wordAt(set, set.pages[h.n], h.u * set.w, (1 - h.v) * set.h, true); g.mk.a = Math.min(g.mk.from, b); g.mk.b = Math.max(g.mk.from, b); repaint(h.n) } }
  g.lx = e.clientX; g.ly = e.clientY; stir()
})
function letGo(cancel) {
  const g = held; held = null; if (!g) return
  if (g.kind === 'turn') {
    const l = g.l, moved = Math.abs(g.lx - g.x) > 5, fast = g.v * -g.dir
    l.held = false; const done = cancel ? false : !moved || fast > 0.35 || (fast > -0.25 && (g.lx - g.x) * -g.dir > set.w * 0.27)
    l.want = done ? (g.dir > 0 ? 1 : 0) : g.dir > 0 ? 0 : 1; l.v = clamp(-g.v * 1.6, -3, 3); if (!moved) l.v = g.dir * 0.5
    if (done && solo) side = g.dir > 0 ? 0 : 1
    told()
  }
  if (g.kind === 'maybe' && !cancel && g.h) {
    const id = g.h.board ? null : wordAt(set, set.pages[g.h.n] || {}, g.h.u * set.w, (1 - g.h.v) * set.h), m = id === null ? -1 : marks.findIndex((k) => id >= k.a && id <= k.b), t = performance.now()
    if (tapped && t - tapped.t < 320 && Math.hypot(tapped.x - g.x, tapped.y - g.y) < 30) { tapped = null; clearTimeout(tapT); return zoomTo > 1.05 ? unzoom() : zoomAt(g.x, g.y, solo ? 1.9 : 2) }
    tapped = { t, x: g.x, y: g.y }
    if (g.touchy && zoom < 1.05) { const f = g.x / innerWidth; tapT = setTimeout(() => { if (m >= 0) { marks.splice(m, 1); repaint(g.h.n) } else if (f > 0.76) go(1); else if (f < 0.24) go(-1) }, 330) }
    else if (m >= 0) { marks.splice(m, 1); repaint(g.h.n) }
  }
}
let tapped = null, tapT
const unzoom = () => { zoomTo = 1; pan.tx = pan.ty = 0; stir(); told() }
for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, (e) => { clearTimeout(press); down.delete(e.pointerId); if (pinch) { if (down.size < 2) { pinch = null; if (zoomTo < 1.06) unzoom(); const r = [...down.values()][0]; if (r) held = { kind: 'pan', x: r.x, y: r.y, lx: r.x, ly: r.y, v: 0, t: performance.now() } } } else letGo(t === 'pointercancel'); stir() })
function idleMove(e) {
  const h = hit(e.clientX, e.clientY), edge = h && h.out > 1 - EDGE && zoom < 1.05
  canvas.style.cursor = !h ? 'grab' : edge ? 'pointer' : zoom > 1.05 ? 'move' : 'text'
  if (take === 'hands' && !CALM) { nod.tx = (e.clientX / innerWidth - 0.5) * 5; nod.ty = (0.5 - e.clientY / innerHeight) * -3; stir() } else nod.tx = nod.ty = 0
  if (CALM || openness < 1) return
  const want = edge ? (h.sd ? 1 : -1) : 0
  if (want && !air.length && !(want > 0 ? turned >= leaves : !turned)) { if (want > 0) { const l = take1(1); if (l) { l.peek = true; l.home = 0; l.skew = (h.v - 0.5) * 1.6; hover = l; wake() } } }
  else if (!want && hover) { dropPeek(); wake() }
}
canvas.addEventListener('pointerleave', () => { nod.tx = nod.ty = 0; if (!held) dropPeek(); wake() })
let wheel = 0, wheelT = 0
canvas.addEventListener('wheel', (e) => {
  e.preventDefault(); const k = e.deltaMode === 1 ? 32 : 1
  if (e.ctrlKey || e.metaKey) return zoomAt(e.clientX, e.clientY, zoomTo * Math.exp(-clamp(e.deltaY * k, -60, 60) * 0.011))
  if (zoomTo > 1.05) { const a = world(0, 0), b = world(e.deltaX * k, e.deltaY * k); pan.tx += b[0] - a[0]; pan.ty += b[1] - a[1]; limits(); return stir() }
  const t = performance.now(); if (t - wheelT > 260) wheel = 0; wheelT = t; if (wheel === null) return
  wheel += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX * k : e.deltaY * k; if (Math.abs(wheel) > 55) { go(Math.sign(wheel)); wheel = null }
}, { passive: false })
for (const t of ['gesturestart', 'gesturechange']) addEventListener(t, (e) => e.preventDefault(), { passive: false })
addEventListener('keydown', (e) => {
  if (e.target.matches?.('input') && !/^[123]$/.test(e.key)) return
  const k = e.key
  if (k === 'ArrowRight' || k === 'PageDown' || (k === ' ' && e.target === document.body)) { e.preventDefault(); go(1) } else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); go(-1) }
  else if (/^[123]$/.test(k)) choose(Object.keys(TAKES)[k - 1]); else if (k === 'Escape') unzoom()
  else if (k === '+' || k === '=') zoomAt(innerWidth / 2, innerHeight / 2, zoomTo * 1.35); else if (k === '-') zoomAt(innerWidth / 2, innerHeight / 2, zoomTo / 1.35)
})
function moveLamp(dx, dy) { const b = (to || now).lamp; lampAt.tx = clamp(lampAt.tx + dx, -56 - b[0], 56 - b[0]); lampAt.ty = clamp(lampAt.ty + dy, -30 - b[1], 52 - b[1]); $('#light').value = clamp(((b[0] + lampAt.tx) / lampSpan()) * 100, -100, 100) }
const lampSpan = () => (take === 'lamp' ? 26 : 56)

// ------------------------------------------------------------------ the few controls
function choose(k) {
  take = k; from = { ...now, lamp: [now.lamp[0] + lampAt.x, now.lamp[1] + lampAt.y, now.lamp[2]] }; to = flatten(TAKES[k]); if (tilt !== null) to.pitch = tilt
  lampAt.x = lampAt.y = lampAt.tx = lampAt.ty = 0; nod.tx = nod.ty = 0; passing = 0
  document.body.dataset.take = k; $('#theme').content = k === 'lamp' ? '#1a110b' : '#d9d2c4'
  for (const b of document.querySelectorAll('[data-pick]')) b.setAttribute('aria-pressed', b.dataset.pick === k)
  $('#tilt').value = to.pitch; $('#light').value = (to.lamp[0] / lampSpan()) * 100; stir()
}
for (const b of document.querySelectorAll('[data-pick]')) b.onclick = () => choose(b.dataset.pick)
$('#next').onclick = () => go(1); $('#prev').onclick = () => go(-1)
$('#tilt').oninput = (e) => { tilt = +e.target.value; if (passing < 1) to.pitch = tilt; else now.pitch = tilt; stir() }
$('#light').oninput = (e) => { const b = (passing < 1 ? to : now).lamp; lampAt.tx = (e.target.value / 100) * lampSpan() - b[0]; stir() }
const resize = (d) => { const s = clamp(size + d, 15, 34); if (s === size) return; size = s; layout(); stir() }
$('#bigger').onclick = () => resize(2); $('#smaller').onclick = () => resize(-2)
$('#closer').onclick = () => (zoomTo > 1.05 ? unzoom() : zoomAt(innerWidth / 2, innerHeight * 0.3, solo ? 1.6 : 1.8))
$('#more').onclick = () => { const o = $('#adjust').classList.toggle('open'); $('#more').setAttribute('aria-expanded', o) }
function told() {
  { const i = here(), p = set.pages[i], q = set.pages[i + 1]; if (p && !(place >= p.first && q && place < q.first)) place = p.first }
  const r = 2 * (turned + air.filter((l) => l.want).length), n = set.pages.length - 2, a = r - 2, b = r - 1, one = solo ? (side ? b : a) : 0
  $('#where').textContent = solo ? (one > 0 ? `${one} of ${n}` : 'Title page') : b < 1 ? 'Title page' : `${Math.max(1, a)}–${Math.min(n, b)} of ${n}`
  $('#size').textContent = size; $('#closer').setAttribute('aria-pressed', zoomTo > 1.05); $('#closer').textContent = zoomTo > 1.05 ? 'Whole book' : 'Lean in'
  const pg = [solo ? here() : 2 * turned - 1, solo ? -1 : 2 * turned].map((i) => set.pages[i]).filter(Boolean)
  clearTimeout(saying); saying = setTimeout(() => { $('#say').textContent = pg.map((p) => (p.head ? p.head + '. ' : '') + p.lines.map((l) => l.ws.map((w) => w.s).join(' ')).join(' ')).join(' ') }, 400)
}
let saying

// ------------------------------------------------------------------ start
let TEXT, ART, GRAIN
const img = (s) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = s })
try {
  const [text, art, grain, g1, g2, mb] = await Promise.all([fetch('assets/meditations.json').then((r) => r.json()), img('assets/meditations.webp'), img('assets/leather-grain.webp'), load('assets/paper-grain-white.webp'), load('assets/leather-grain.webp'), load('assets/marble.webp', { colorSpace: THREE.SRGBColorSpace }), document.fonts.load('40px "Tinct Garamond"'), document.fonts.load('italic 40px "Tinct Garamond"')])
  TEXT = text; ART = art; GRAIN = grain; share.uGrain.value = g1; leather.uniforms.uGrain = u(g2); coverM.uniforms.uGrain = u(g2); marble = mb
  choose(take); passing = 1; now = flatten(TAKES[take]); if (Q.has('tilt')) { tilt = +Q.get('tilt'); now.pitch = tilt; $('#tilt').value = tilt }
  layout(false); picture(2 * turned); picture(2 * turned - 1); document.body.classList.add('ready'); soon(); stir()
  if (openness < 1 && !Q.has('shut')) setTimeout(openIt, 900)
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => layout(), 120) })
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); $('#fail').hidden = false })
} catch (e) { console.error(e); $('#fail').hidden = false }
window.__book = { edge(sd, v = 0.5, u = 0.95) { const L = sec.side[sd][LAY - 1], i = S.findIndex((s) => s >= u); _v.set(L[i][0], (v - 0.5) * H, L[i][1]).applyMatrix4(book.matrixWorld).project(cam); return [((_v.x + 1) / 2) * innerWidth, ((1 - _v.y) / 2) * innerHeight] }, get state() { return { turned, air: air.map((l) => ({ ...l })), zoom, size, solo, side, take, pages: set?.pages.length, w: set?.w, h: set?.h, marks: marks.length, first: set?.pages[here()]?.first, place, kind: held?.kind, D: base.d } }, go, choose, hold(t, dir = 1, lead = 0.2, skew = 0) { const l = take1(dir); l.held = true; l.pull = lead; l.lead = lead; l.t = t; l.skew = skew; wake(400); return l }, marks, zoomAt, unzoom, wake, share }
