/**
 * The one desktop panel shell (DESIGN-RULES.md 9.2, 9.2a, 9.2b; NEW-BEHAVIOUR.md N-13; measurements.md § 2, "The join
 * between bar and panel"). Every desktop panel that opens from the top bar is mounted in this shell, so none can exist
 * without its joins: contents, notes & highlights, search, reading now, the edition panel, Aa and its sub-panels, the
 * t menu and everything under it, chat, Talk, catch me up. Slice S1 builds the shell; the panels' bodies come with the
 * slices that build them (S2 and later), mounted as `children`.
 *
 * The panel hangs from the bar's bottom edge (y = the header's height) as one shape with it. On each side where there is
 * window beside it, a concave quarter-circle of radius 16px in the panel's paper joins the bar's bottom edge to the
 * panel's side (`nr-panel-join`, one 16 × 16 element per join, left first). A panel whose right edge is the window's
 * right edge is flush with it: no join and a square foot corner on that side. Phone panels never use this shell.
 */
import type { ReactNode } from 'react'

export const NR_PANEL_JOIN = 16

export interface NrPanelShellProps {
  /** The panel's name, as `data-panel` (STATE-PAGE.md § 6). */
  panel: string
  /** The panel's left edge and width in CSS px. */
  x: number
  width: number
  /** The window's width; a panel reaching it is flush with the window's right edge. */
  windowWidth: number
  /** Height in CSS px, or undefined for the content's own. */
  height?: number
  label?: string
  children?: ReactNode
}

/** Which sides of a panel carry a join (pure; the shell and its tests share it). */
export function nrPanelJoins(x: number, width: number, windowWidth: number): { left: boolean; right: boolean } {
  return { left: x > 0.5, right: x + width < windowWidth - 0.5 }
}

export function NrPanelShell({ panel, x, width, windowWidth, height, label, children }: NrPanelShellProps) {
  const joins = nrPanelJoins(x, width, windowWidth)
  return <div className={`nr-panel is-desktop${joins.right ? '' : ' is-flush-right'}${joins.left ? '' : ' is-flush-left'}`}
    data-testid="nr-panel" data-panel={panel} role="dialog" aria-label={label}
    style={{ left: x, width, height }}>
    {joins.left && <span className="nr-panel-join is-left" data-testid="nr-panel-join" aria-hidden="true" />}
    {joins.right && <span className="nr-panel-join is-right" data-testid="nr-panel-join" aria-hidden="true" />}
    <div className="nr-panel-body">{children}</div>
  </div>
}
