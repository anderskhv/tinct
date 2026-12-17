/**
 * Which page the new reader lays out in a window that is not a phone's (DESIGN-RULES.md 4.2, 4.5, 4.6;
 * NEW-BEHAVIOUR.md N-05, N-62; tokens/measurements.md "Geometry as formulas of the window"):
 *
 * - `tall`: a tablet held upright reads one tall paged page (F032, F033);
 * - `flat`: a tablet lying flat reads the spread scaled to the screen's height (F034).
 *
 * Null: the window reads the layout the reader chose (production's decision, labDesktopLayout.ts). Nothing is stored:
 * the stored layout comes back as soon as the window no longer asks for a pane. A desktop window has no pane (owner
 * ruling, Anders, 17 Dec 2026: "stick with 2 page book until it's small enough we go to mobile style"; replaces the
 * one page of N-05): it keeps the spread down to `NR_SPREAD_MIN_WIDTH` (labChrome.ts) and reads the phone layout below.
 *
 * A tablet is production's iPad (readerDeviceClass) or any other touch screen whose main pointer is coarse, cannot
 * hover and is not a phone's (an Android tablet; the state page's tablet fixtures, which touch but carry a desktop
 * browser's name). QUESTIONS.md Q-S7b-01.
 */
import { desktopLayoutDevice, readerDeviceClass, type DesktopLayoutDevice } from '../../../labDesktopLayout'

export type NrPane = 'tall' | 'flat'

function coarseOnly(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(pointer: coarse)').matches && window.matchMedia('(hover: none)').matches
}

export function nrIsTablet(device: DesktopLayoutDevice, coarse = coarseOnly()): boolean {
  const kind = readerDeviceClass(device)
  if (kind === 'phone-landscape' || kind === 'phone-portrait') return false
  if (kind === 'ipad-landscape' || kind === 'ipad-portrait') return true
  return coarse && (device.maxTouchPoints ?? 0) > 0 && (device.screenShortSide ?? 0) > 500
}

export function nrPaneFor(device: DesktopLayoutDevice = desktopLayoutDevice(), size?: { width: number; height: number }, coarse?: boolean): NrPane | null {
  const width = size?.width ?? (typeof window === 'undefined' ? 0 : window.innerWidth)
  const height = size?.height ?? (typeof window === 'undefined' ? 0 : window.innerHeight)
  if (!(width > 0) || !(height > 0)) return null
  if (nrIsTablet(device, coarse)) return height > width ? 'tall' : 'flat'
  // A phone reads the phone surface or, held sideways, the margin reader (DESIGN-RULES.md 4.4; F026, F027); a desktop
  // window the spread or the phone layout: neither has a pane.
  return null
}

/** A pane that shows one page at a time (the paginator lays out single pages, a turn moves one page). */
export function nrSinglePane(pane: NrPane | null | undefined): boolean {
  return pane === 'tall'
}
