/**
 * Five-strip plate docking math and controller registry (STEPS.md step 9; ported from plate/dock.js).
 *
 * When chat docks beside the spread, the photographed book must NOT inherit `.lab-page-wrap`'s horizontal `scaleX(s)`:
 * doing so thins the leather rim, narrows the stacks and stretches the grain. Instead, the plate lives in a sibling
 * layer (`.nr-book-plate-host`) outside `.lab-page-wrap`. During the 500 ms open/close slide, five strips cut from the
 * resting canvas move/stretch by GPU transforms only (the two page middles stretch, the outer edges and gutter only
 * translate); once the slide stops, the plate redraws once in idle time at the new width and swaps in the same task.
 */
import { plateStrips, type LoadedPlate, type PlatePageBox } from './plateGeometry'

export interface DockTransform {
  s: number
  dx: number
}

export type StripMove = [x0: number, x1: number, y0: number, y1: number]

/**
 * Pure (ported from `plate/dock.js`): where the five strips of the plate stand from `fromBox` to `toBox` (CSS px from
 * the canvas's left). Returns `[x0, x1, y0, y1]` per strip: the strip `[x0, x1]` of the resting canvas is drawn at
 * `[y0, y1]`. The two page-middle strips (`i = 1, 3`) overlap their neighbours by `overlap` px so no sub-pixel seam
 * opens during the transform.
 */
export function stripMoves(
  plate: Pick<LoadedPlate, 'geo'>,
  fromBox: PlatePageBox,
  toBox: PlatePageBox,
  canvasWidth: number,
  opts: { progress?: number; dpr?: number } = {},
  overlap = 2,
): StripMove[] {
  const a = [0, ...plateStrips(plate, fromBox, opts), canvasWidth]
  const m = plateStrips(plate, toBox, opts)
  const b = [m[0] - (a[1] - a[0]), ...m, m[3] + (a[5] - a[4])] // outer strips only translate
  return [0, 1, 2, 3, 4].map(i => {
    const span = a[i + 1] - a[i]
    const k = span > 0 ? (b[i + 1] - b[i]) / span : 1
    const o = i % 2 ? overlap : 0 // page middles overlap their neighbours: no seam
    const x0 = Math.max(0, a[i] - o)
    const x1 = Math.min(canvasWidth, a[i + 1] + o)
    return [x0, x1, b[i] + (x0 - a[i]) * k, b[i] + (x1 - a[i]) * k]
  })
}

export interface PlateDockController {
  /** Animate the plate from its currently drawn state to `to` using 5 strips (or redraw immediately if `reduced`). */
  animateDock: (to: DockTransform, reduced: boolean) => void
  /** Redraw immediately at `to` with no strip animation (window resize while docked, or abrupt release). */
  redrawImmediate: (to: DockTransform) => void
}

const controllers = new WeakMap<HTMLElement, PlateDockController>()

export function registerPlateDockController(root: HTMLElement, controller: PlateDockController): void {
  controllers.set(root, controller)
}

export function unregisterPlateDockController(root: HTMLElement, controller: PlateDockController): void {
  if (controllers.get(root) === controller) controllers.delete(root)
}

export function getPlateDockController(root: HTMLElement): PlateDockController | undefined {
  return controllers.get(root)
}
