/**
 * The map: where everyone is, or one person's journey. On the open book it is printed on the pages: cut to the paper,
 * multiplied into the photograph so the fold's own shade shows, its coastlines dipping with the page towards the spine
 * (core/leafClip.ts plateOutline). The drawing is redrawn by hand, not by React: it moves with the finger.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { useReaderText } from '../../../i18n/useReaderCopy'
import { plateOutline, spreadClip } from '../core/leafClip'
import { bookOf, crowdOf, isPlace, placeOf, statusOf, toldOf, tripOf, type Here, type MapShapes, type PeopleData } from './model'
import { Beside, type PeopleBox, type PeopleSurface } from './NrPeopleView'
import { Head, Linked } from './parts'
import { areaBox, drawArea } from './area'

type Point = [number, number]
interface View { k: number; x: number; y: number }
type Rect = [number, number, number, number]

const merc = (lon: number, lat: number): Point => [lon * 10, -Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * 1800 / Math.PI]
/** The corners of the drawn world: the view never shows past them. */
const NW = merc(-30, 75), SE = merc(100, 12)
const CLOSEST = 40
const STEP = 1.6
const shapes = new Map<string, Promise<MapShapes>>()
function loadShapes(name: string): Promise<MapShapes> {
  let asked = shapes.get(name)
  if (!asked) {
    shapes.set(name, asked = fetch(`/data/people/map-${name}.v1.json?v=1`).then(response => { if (!response.ok) throw new Error('map'); return response.json() as Promise<MapShapes> }))
    asked.catch(() => shapes.delete(name))
  }
  return asked
}
const element = (tag: string, name: string, text?: string) => { const node = document.createElement(tag); node.className = name; if (text != null) node.textContent = text; return node }
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.eink === 'true'
const upper = (text: string) => text[0].toUpperCase() + text.slice(1)

export function NrPeopleMap({ data, here, surface, box, rootRef, style, pick, stop, everyone, onEveryone, onPick, onStory }: {
  data: PeopleData; here: Here; surface: PeopleSurface; box: PeopleBox; rootRef: RefObject<HTMLDivElement>; style: CSSProperties
  pick: string | null; stop: number | null; everyone: boolean; onEveryone: () => void
  onPick: (id: string | null, stop?: number | null) => void; onStory: (id: string) => void
}) {
  const t = useReaderText()
  const print = useRef<HTMLDivElement>(null)
  const marks = useRef<HTMLDivElement>(null)
  const ground = useRef<SVGGElement>(null)
  const route = useRef<SVGGElement>(null)
  const areas = useRef<SVGGElement>(null)
  const zoomIn = useRef<HTMLButtonElement>(null)
  const zoomOut = useRef<HTMLButtonElement>(null)
  const [drawn, setDrawn] = useState<MapShapes | null>(null)
  const [failed, setFailed] = useState(0)
  useEffect(() => {
    let live = true
    loadShapes(data.map).then(value => { if (live) { setDrawn(value); setFailed(0) } }, () => { if (live) setFailed(count => count + 1) })
    return () => { live = false }
    // Asked again by the reader's own press.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.map])

  const person = pick && !isPlace(pick) ? pick : null
  const place = pick && isPlace(pick) ? pick.slice(1) : null
  const trip = person ? tripOf(data, person, here) : []
  const at = person ? Math.min(stop ?? trip.length - 1, trip.length - 1) : -1
  const everyPlace = place ? crowdOf(data, here, true)[place] ?? [] : []

  // What the imperative drawing reads. Written on every render, so a gesture between renders draws the newest.
  const now = useRef({ data, here, surface, box, person, place, trip, at, everyone, drawn })
  now.current = { data, here, surface, box, person, place, trip, at, everyone, drawn }
  const view = useRef<View | null>(null)
  const frame = useRef(0)

  const api = useRef<ReturnType<typeof makeApi> | null>(null)
  if (!api.current) api.current = makeApi()
  function makeApi() {
    let bendFor = '', bendAt: ((x: number, y: number) => number) | null = null
    let flat: { path: SVGPathElement[]; d: string; cut: (string | number)[]; bent: boolean }[] = []
    let flatFrom: MapShapes | null = null
    const bend = (): ((x: number, y: number) => number) | null => {
      const { box, surface } = now.current
      if (surface !== 'book' || !box.printed) return null
      const key = `${box.w}x${box.h}`
      if (bendFor === key) return bendAt
      bendFor = key
      const half = box.w / 2, left = plateOutline('left', half, box.h).p, right = plateOutline('right', half, box.h).p
      const line = [...left.map(([u, a, b]) => [half - u * half, a, b]).reverse(), ...right.slice(1).map(([u, a, b]) => [half + u * half, a, b])]
      // One look-up per px: a coastline has thousands of points.
      const table: Point[] = []
      let i = 0
      for (let x = 0; x <= Math.ceil(box.w); x++) {
        while (i < line.length - 2 && line[i + 1][0] < x) i++
        const a = line[i], b = line[i + 1], f = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0] || 1)))
        table.push([a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f])
      }
      bendAt = (x, y) => { const [head, tail] = table[Math.min(table.length - 1, Math.max(0, Math.round(x)))]; return head + y * (box.h - head - tail) / box.h }
      return bendAt
    }
    const room = () => {
      const { box, surface, person, place } = now.current
      const beside = !!(person || place)
      return { w: box.w, h: box.h, beside, shown: surface === 'sheet' && beside ? box.h * .54 : box.h }
    }
    const least = () => { const { w, shown } = room(); return Math.max(w / (SE[0] - NW[0]), shown / (SE[1] - NW[1])) }
    const hold = (v: View): View => {
      const { w, h, shown } = room(), k = Math.min(Math.max(v.k, least()), CLOSEST), f = k / v.k
      const x = w / 2 - (w / 2 - v.x) * f, y = h / 2 - (h / 2 - v.y) * f
      return { k, x: Math.min(Math.max(x, w - SE[0] * k), -NW[0] * k), y: Math.min(Math.max(y, shown - SE[1] * k), -NW[1] * k) }
    }
    const place2d = (lon: number, lat: number): Point => {
      const [x0, y0] = merc(lon, lat), v = view.current!, x = x0 * v.k + v.x, y = y0 * v.k + v.y, dip = bend()
      return [x, dip ? dip(x, y) : y]
    }
    /** Where the choice may be drawn: on the book with a card open, the left page. */
    const clear = (): { x: number; y: number; w: number; h: number } => {
      const { surface } = now.current, { w, h, beside, shown } = room()
      if (surface === 'sheet') return { x: 40, y: 56, w: w - 80, h: shown - 110 }
      if (surface === 'book') return { x: w * (beside ? .095 : .117), y: h * .117, w: w * (beside ? .31 : .765), h: h * .755 }
      return { x: w * .13, y: h * .11, w: w * .74, h: h * .78 }
    }
    const fit = (ids: string[], span: number): View => {
      const { data } = now.current, area = clear(), points = ids.map(id => merc(...data.places[id].at))
      const xs = points.map(p => p[0]), ys = points.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
      const k = Math.min(area.w / Math.max(x1 - x0, span), area.h / Math.max(y1 - y0, span * .6))
      return hold({ k, x: area.x + area.w / 2 - (x0 + x1) / 2 * k, y: area.y + area.h / 2 - (y0 + y1) / 2 * k })
    }
    const home = (): View => {
      const { data, here, surface, person, place, trip, everyone } = now.current
      if (place) return fit([place], 190)
      if (person && trip.length) return fit(trip.map(stop => stop[1]), 150)
      const homes = data.books.length ? Object.keys(crowdOf(data, here, everyone)) : []
      // The first view is wide enough to know the world by, whoever is in it.
      return fit(homes.length ? homes : [Object.keys(data.places)[0]], surface === 'sheet' ? 150 : 300)
    }
    const paint = () => {
      const { drawn } = now.current, v = view.current, g = ground.current
      if (!drawn || !v || !g) return
      if (flatFrom !== drawn) {
        flatFrom = drawn
        flat = (['land', 'river', 'lake'] as const).map(name => ({ d: drawn[name], bent: false, path: [...g.querySelectorAll<SVGPathElement>(`[data-shape="${name}"]`)],
          cut: drawn[name].match(/[A-Za-z]|-?[\d.]+/g)!.map(part => /[A-Za-z]/.test(part) ? part : Number(part)) }))
        for (const shape of flat) for (const path of shape.path) path.setAttribute('d', shape.d)
      }
      const dip = bend()
      if (dip) g.removeAttribute('transform')
      else g.setAttribute('transform', `translate(${v.x} ${v.y}) scale(${v.k})`)
      for (const shape of flat) {
        if (!dip) {
          if (shape.bent) { shape.bent = false; for (const path of shape.path) path.setAttribute('d', shape.d) }
          continue
        }
        let d = '', x: number | null = null
        for (const part of shape.cut) {
          if (typeof part === 'string') d += part
          else if (x === null) x = part * v.k + v.x
          else { d += `${x.toFixed(1)},${dip(x, part * v.k + v.y).toFixed(1)} `; x = null }
        }
        shape.bent = true
        for (const path of shape.path) path.setAttribute('d', d)
      }
      if (zoomIn.current) zoomIn.current.disabled = v.k >= CLOSEST - .01
      if (zoomOut.current) zoomOut.current.disabled = v.k <= least() + .001
    }
    const label = () => {
      const layer = marks.current, { data, here, surface, person, place, trip, at, everyone } = now.current
      if (!layer || !view.current) return
      const { w, h, shown } = room(), book = surface === 'book', fold = w / 2
      const edge: Rect = book ? [w * .039, h * .054, w * .953, h * .943] : [4, surface === 'sheet' ? 8 : 4, w - 6, shown - 6]
      const used: Rect[] = []
      if (book) used.push([fold - 8, 0, fold + 8, h])
      // The controls' own corners, and the open card.
      const root = rootRef.current?.getBoundingClientRect()
      for (const control of rootRef.current?.querySelectorAll(book ? '.nr-pm-tools > *, .nr-pm-beside' : '.nr-pm-tools > *') ?? []) {
        const r = control.getBoundingClientRect()
        if (root) used.push([r.left - root.left - 4, r.top - root.top - 4, r.right - root.left + 4, r.bottom - root.top + 4])
      }
      layer.replaceChildren()
      const crowd = person ? {} : crowdOf(data, here, everyone)
      let ids = person ? [...new Set([...trip].reverse().map(entry => entry[1]))] : Object.keys(crowd)
      if (person) ids.sort((a, b) => Number(b === trip[at]?.[1]) - Number(a === trip[at]?.[1]))
      else { ids.sort((a, b) => crowd[b].length - crowd[a].length); if (place) ids = [place, ...ids.filter(id => id !== place)] }
      const hits = (a: Rect, b: Rect) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]
      const inside = ([x, y]: Point) => x > edge[0] && y > edge[1] && x < edge[2] && y < edge[3]
      /** An area's name: inside it where there is room, else under or over it, moved aside as far as it must. */
      const name = (node: HTMLElement, [x0, y0, x1, y1]: Rect, range: boolean) => {
        layer.append(node)
        const nw = node.offsetWidth, nh = node.offsetHeight, x = (x0 + x1 - nw) / 2, tops = [y1 + 1, y0 - nh - 1]
        if (!range && x1 - x0 > nw * 1.25 && y1 - y0 > nh * 1.6) tops.unshift((y0 + y1 - nh) / 2)
        for (const top of tops) for (const aside of [0, .25, -.25, .5, -.5]) if (free(node, x + aside * nw, top, nw, nh)) return true
        node.remove()
        return false
      }
      const free = (node: HTMLElement, left: number, top: number, nw: number, nh: number) => {
        const rect: Rect = [left, top, left + nw, top + nh]
        if (!(rect[0] > edge[0] && rect[1] > edge[1] && rect[2] < edge[2] && rect[3] < edge[3]) || used.some(other => hits(other, rect))) return false
        node.style.left = `${left}px`; node.style.top = `${top}px`
        used.push(rect)
        return true
      }
      const put = (node: HTMLElement, [x, y]: Point, sides: string) => {
        layer.append(node)
        const nw = node.offsetWidth, nh = node.offsetHeight
        for (const side of sides) {
          const left = side === 'r' ? x + 11 : side === 'R' ? x + 36 : side === 'l' ? x - 11 - nw : x - nw / 2
          const top = side === 'b' ? y + 8 : side === 't' ? y - 8 - nh : side === 'c' ? y - nh / 2 : y - 12
          if (free(node, left, top, nw, nh)) { node.classList.toggle('is-left', side === 'l'); return true }
        }
        node.remove()
        return false
      }
      const points = Object.fromEntries(ids.map(id => [id, place2d(...data.places[id].at)]))
      const later = (id: string) => !!person && !trip.slice(0, at + 1).some(entry => entry[1] === id)
      let land = ''
      for (const id of ids) {
        const area = data.places[id].area
        if (area) land += drawArea(area, place2d, `${later(id) ? ' is-later' : ''}${(person ? trip[at]?.[1] : place) === id ? ' is-here' : ''}`)
      }
      if (areas.current) areas.current.innerHTML = land
      for (const id of ids) {
        const point = points[id]
        if (!inside(point) || data.places[id].area) continue
        const dot = element('i', `nr-pm-dot${data.places[id].rough ? ' is-rough' : ''}${later(id) ? ' is-later' : ''}${(person ? trip[at]?.[1] : place) === id ? ' is-here' : ''}`)
        dot.style.left = `${point[0]}px`; dot.style.top = `${point[1]}px`
        layer.append(dot)
        used.push([point[0] - 6, point[1] - 6, point[0] + 6, point[1] + 6])
      }
      for (const id of ids) {
        const point = points[id]
        if (!inside(point)) continue
        const area = data.places[id].area, shape = area && areaBox(area, place2d), node = element('div', `nr-pm-label${area ? ' is-area' : ''}${later(id) ? ' is-later' : ''}`), title = element('button', '', data.places[id].name)
        title.dataset.go = `@${id}`
        // The numbers of the list, so a stop there can be found here.
        const visits = person ? trip.flatMap((entry, index) => entry[1] === id && index <= at ? [index] : []) : []
        if (visits.length && trip.length > 1) { const numbers = element('span', 'nr-pm-nr'); visits.forEach((index, n) => numbers.append(n ? ', ' : ' ', index === at ? element('b', '', String(index + 1)) : String(index + 1))); title.append(numbers) }
        node.append(title)
        const who = crowd[id] ?? []
        if (who.length) {
          const line = element('p', '')
          who.forEach((entry, index) => {
            const one = element('span', entry.stale ? 'is-stale' : ''), button = element('button', data.people[entry.id].weight === 2 ? 'is-main' : '', upper(data.people[entry.id].short))
            button.dataset.go = entry.id
            one.append(button)
            if (entry.stale) one.append(element('i', '', ` ${entry.stale} ${bookOf(data, entry.since)}`))
            if (index < who.length - 1) one.append(',')
            line.append(one, ' ')
          })
          node.append(line)
        }
        const sides = point[0] > edge[2] * .62 ? 'lrRbt' : 'rlRbt'
        const set = () => shape ? name(node, shape, area!.kind === 'range') : put(node, point, sides)
        if (!set() && who.length) {
          node.querySelector('p')!.textContent = `${who.length} ${who.length > 1 ? 'people' : 'person'}`
          set()
        }
      }
      for (const [name, ...where] of data.cities) {
        const point = place2d(...where)
        if (!inside(point) || ids.some(id => Math.hypot(points[id][0] - point[0], points[id][1] - point[1]) < 14)) continue
        put(element('span', 'nr-pm-city', `· ${name}`), [point[0] - 14, point[1] + 3], 'r')
      }
      for (const [name, ...where] of data.seas) {
        const point = place2d(...where)
        if (inside(point)) put(element('span', 'nr-pm-sea', name), point, 'c')
      }
      let lines = ''
      const between: Record<string, number> = {}
      for (let n = 1; n <= at; n++) {
        const a = place2d(...data.places[trip[n - 1][1]].at), b = place2d(...data.places[trip[n][1]].at)
        const dx = b[0] - a[0], dy = b[1] - a[1], far = Math.hypot(dx, dy)
        if (far < 10) continue
        // The same road taken again bows a little more, so both can be seen.
        const key = [trip[n - 1][1], trip[n][1]].sort().join(), again = between[key] = (between[key] ?? 0) + 1
        const bow = Math.min(far * .14, 46) * (1 + (again - 1) * .55), c: Point = [(a[0] + b[0]) / 2 + dy / far * bow, (a[1] + b[1]) / 2 - dx / far * bow]
        const along = (f: number) => [0, 1].map(axis => (1 - f) ** 2 * a[axis] + 2 * f * (1 - f) * c[axis] + f * f * b[axis])
        const m = along(.56), m0 = along(.5), turn = Math.atan2(m[1] - m0[1], m[0] - m0[0]) * 180 / Math.PI, old = n < at ? ' is-old' : ''
        lines += `<path class="${trip[n][3] === 'r' ? 'is-told' : ''}${old}" d="M${a} Q${c} ${b}"/>`
        if (far > 44) lines += `<path class="is-head${old}" transform="translate(${m}) rotate(${turn})" d="M6,0L-5,-4.5L-3,0L-5,4.5Z"/>`
      }
      if (route.current) route.current.innerHTML = lines
      layer.classList.remove('is-moving')
    }
    const set = (next: View) => { cancelAnimationFrame(frame.current); view.current = hold(next); paint(); label() }
    const glide = (to: View) => {
      cancelAnimationFrame(frame.current)
      const from = view.current
      if (!from || still()) { set(to); return }
      const { w, h } = room(), start = performance.now(), x = (v: View) => (w / 2 - v.x) / v.k, y = (v: View) => (h / 2 - v.y) / v.k
      const a = [x(from), y(from)], b = [x(to), y(to)]
      marks.current?.classList.add('is-moving')
      if (route.current) route.current.innerHTML = ''
      if (areas.current) areas.current.innerHTML = ''
      const tick = (time: number) => {
        const e = 1 - (1 - Math.min(Math.max(0, time - start) / 480, 1)) ** 3
        if (e >= 1) { set(to); return }
        const k = from.k * (to.k / from.k) ** e, cx = a[0] + (b[0] - a[0]) * e, cy = a[1] + (b[1] - a[1]) * e
        view.current = { k, x: w / 2 - cx * k, y: h / 2 - cy * k }
        paint()
        frame.current = requestAnimationFrame(tick)
      }
      frame.current = requestAnimationFrame(tick)
    }
    const about = (factor: number, x: number, y: number, slow = false) => {
      const v = view.current
      if (!v) return
      const k = Math.min(Math.max(v.k * factor, least()), CLOSEST), f = k / v.k, next = hold({ k, x: x - (x - v.x) * f, y: y - (y - v.y) * f })
      if (slow) glide(next)
      else set(next)
    }
    return { set, glide, home, paint, label, about, clear, inside: (id: string) => { const area = clear(), [x, y] = place2d(...now.current.data.places[id].at); return x > area.x * .5 && x < area.x + area.w + area.x * .5 && y > area.y * .5 && y < area.y + area.h * 1.08 } }
  }

  // A new box: the same choice, shown whole. A new choice: the map moves there. A stop of the same journey: only the
  // marker moves, unless the reader has moved that stop out of sight.
  const shown = useRef<{ key: string; pick: string | null; everyone: boolean } | null>(null)
  useLayoutEffect(() => {
    if (!drawn) return
    const tools = api.current!, key = `${box.w}x${box.h}${box.printed}${surface}`, before = shown.current
    shown.current = { key, pick, everyone }
    if (!before || before.key !== key) { view.current = null; tools.set(tools.home()); return }
    if (before.pick === pick && before.everyone === everyone && person && trip[at]) {
      tools.paint(); tools.label()
      if (!tools.inside(trip[at][1])) tools.glide(tools.home())
      return
    }
    if (before.pick !== pick || before.everyone !== everyone) { if (place && before.pick === pick) tools.label(); else tools.glide(tools.home()) }
  // `here` and `trip` follow from the reader's place, which cannot change while the map is open.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawn, box, surface, pick, stop, everyone])
  useEffect(() => () => cancelAnimationFrame(frame.current), [])
  useEffect(() => { void document.fonts?.ready.then(() => { if (view.current) api.current!.label() }) }, [])

  // One finger moves the map, two zoom it; the wheel and the trackpad's pinch zoom at the pointer.
  useEffect(() => {
    const node = print.current
    if (!node) return
    const fingers = new Map<number, Point>()
    let moved = false, from: Point | null = null
    const local = (event: { clientX: number; clientY: number }): Point => { const r = node.getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top] }
    const middle = () => { const [a, b] = [...fingers.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, far: Math.hypot(a[0] - b[0], a[1] - b[1]) } }
    const down = (event: PointerEvent) => {
      if (event.button > 0) return
      if (!fingers.size) { moved = false; from = local(event) }
      fingers.set(event.pointerId, local(event))
    }
    const move = (event: PointerEvent) => {
      const old = fingers.get(event.pointerId), v = view.current
      if (!old || !v) return
      const point = local(event)
      if (!moved) {
        if (fingers.size < 2 && from && Math.hypot(point[0] - from[0], point[1] - from[1]) < 5) return
        moved = true
        for (const id of fingers.keys()) try { node.setPointerCapture(id) } catch { /* lifted already */ }
      }
      if (fingers.size >= 2) {
        const a = middle()
        fingers.set(event.pointerId, point)
        const b = middle()
        view.current = { ...v, x: v.x + b.x - a.x, y: v.y + b.y - a.y }
        api.current!.about(a.far > 8 ? b.far / a.far : 1, b.x, b.y)
        return
      }
      fingers.set(event.pointerId, point)
      api.current!.set({ ...v, x: v.x + point[0] - old[0], y: v.y + point[1] - old[1] })
    }
    const up = (event: PointerEvent) => { fingers.delete(event.pointerId) }
    const click = (event: MouseEvent) => { if (moved) { event.stopPropagation(); event.preventDefault(); moved = false } }
    const wheel = (event: WheelEvent) => {
      event.preventDefault()
      const [x, y] = local(event), pixels = event.deltaY * (event.deltaMode === 1 ? 16 : 1)
      api.current!.about(Math.exp(-pixels * (event.ctrlKey ? .012 : .002)), x, y)
    }
    node.addEventListener('pointerdown', down)
    node.addEventListener('pointermove', move)
    node.addEventListener('pointerup', up)
    node.addEventListener('pointercancel', up)
    node.addEventListener('click', click, true)
    node.addEventListener('wheel', wheel, { passive: false })
    return () => {
      node.removeEventListener('pointerdown', down); node.removeEventListener('pointermove', move)
      node.removeEventListener('pointerup', up); node.removeEventListener('pointercancel', up)
      node.removeEventListener('click', click, true); node.removeEventListener('wheel', wheel)
    }
  }, [])
  const zoom = (factor: number) => { const area = api.current!.clear(); api.current!.about(factor, area.x + area.w / 2, area.y + area.h / 2, true) }

  const chosen = place ? placeOf(data, pick!) : null
  const listed = everyone ? everyPlace : everyPlace.filter(entry => data.people[entry.id].weight === 2), left = everyPlace.length - listed.length
  return <>
    {!box.printed && <div className="nr-pm-paper" style={style} />}
    <div ref={print} className={`nr-pm-print is-${surface}`} style={{ ...style, clipPath: surface === 'book' && box.printed ? spreadClip(box.w / 2, box.h) : undefined }}
      onClick={event => { const go = (event.target as Element).closest<HTMLElement>('[data-go]')?.dataset.go; if (go) onPick(go) }}>
      <svg aria-hidden="true">
        <g ref={ground}>{[1, 2, 3, 4, 5, 6].map(line => <path key={line} className={`is-w${line}`} data-shape="land" />)}
          <path className="is-land" data-shape="land" /><path className="is-river" data-shape="river" /><path className="is-lake" data-shape="lake" /></g>
        <g ref={areas} className="nr-pm-areas" />
        <g ref={route} className="nr-pm-route" />
      </svg>
      <div ref={marks} className="nr-pm-marks" />
    </div>
    <div ref={rootRef} tabIndex={-1} className={`nr-pm is-${surface} is-map`} style={style} role="region" aria-label={t('people.map')} data-testid="nr-people-map" data-ready={drawn ? 'true' : undefined}>
      {!drawn && failed > 0 && <p className="nr-pm-failed">{t('people.mapFailed')} <button type="button" onClick={() => { void loadShapes(data.map).then(value => { setDrawn(value); setFailed(0) }, () => setFailed(count => count + 1)) }}>{t('people.tryAgain')}</button></p>}
      <div className={`nr-pm-tools${pick ? ' has-pick' : ''}`}>
        <div className="nr-pm-zoom" role="group" aria-label={t('people.zoom')}>
          <button ref={zoomIn} type="button" data-zoom="in" aria-label={t('people.zoomIn')} onClick={() => zoom(STEP)}>+</button>
          <button ref={zoomOut} type="button" data-zoom="out" aria-label={t('people.zoomOut')} onClick={() => zoom(1 / STEP)}>−</button>
        </div>
        {!pick && <button type="button" className="nr-pm-everyone" data-testid="nr-people-everyone" onClick={onEveryone}>{t(everyone ? 'people.mainOnly' : 'people.showEveryone')}</button>}
      </div>
      {person && <Beside surface={surface} box={box} label={data.people[person].name} onClose={() => onPick(null)} scrollKey={person}>
        <div className="nr-pm-card is-page">
          <Head data={data} id={person} name={data.people[person].name} className="nr-panel-head" quiet>
            {statusOf(data, person, here)} <button type="button" className="nr-pm-way" onClick={() => onStory(person)}>{t('people.people')}</button>
          </Head>
          <ol className="nr-pm-stops">{trip.map((entry, index) => {
            const part = bookOf(data, entry[0])
            return <li key={index}><button type="button" aria-pressed={index === at} data-stop={index} onClick={() => onPick(person, index)}>
              <i>{index && bookOf(data, trip[index - 1][0]) === part ? '' : part}</i><span><b>{trip.length > 1 && <span className="nr-pm-nr">{index + 1} </span>}{data.places[entry[1]].name}</b>{entry[2]}</span>
            </button></li>
          })}</ol>
        </div>
      </Beside>}
      {chosen && <Beside surface={surface} box={box} label={chosen.name} onClose={() => onPick(null)} scrollKey={pick!}>
        <div className="nr-pm-card is-page">
          <Head data={data} id={pick!} name={chosen.name} className="nr-panel-head"><Linked data={data} text={chosen.what} here={here} self="" onPerson={onPick} /></Head>
          {toldOf(chosen, here) && <p className="nr-pm-told"><Linked data={data} text={toldOf(chosen, here)} here={here} self="" onPerson={onPick} /></p>}
          {everyPlace.length > 0 && <p className="nr-pm-told is-now">{chosen.in.includes('. ') ? 'Here' : chosen.in} now: {listed.map((entry, index) => <span key={entry.id}>
            <button type="button" className="nr-pm-name" onClick={() => onPick(entry.id)}>{data.people[entry.id].short}</button>{entry.stale && ` (${entry.stale} ${bookOf(data, entry.since)})`}{index < listed.length - 1 || left ? ', ' : '.'}</span>)}
            {left > 0 && <>{listed.length ? 'and ' : ''}<button type="button" className="nr-pm-name" onClick={onEveryone}>{left} {listed.length ? 'more' : left > 1 ? 'people' : 'person'}</button>.</>}</p>}
        </div>
      </Beside>}
    </div>
  </>
}
