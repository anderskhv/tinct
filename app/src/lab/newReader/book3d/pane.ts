/**
 * The 3D book lies under two pages side by side. An upright tablet reads one tall page (pane "tall",
 * editions/edges/pane.ts): that page stays the flat one. A tablet lying flat reads the spread scaled to its screen
 * (pane "flat"): the 3D book, as on a computer (CHECK-ON-DEVICES.md step 1, "iPad sideways, Book").
 */
export const paneTakesBook3d = (pane: string | null | undefined): boolean => pane !== 'tall'
