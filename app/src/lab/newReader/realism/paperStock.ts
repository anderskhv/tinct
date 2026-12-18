/**
 * The paper stock's rules, and the book's other drawings that wait for the settled reader (paper.lazy.css): a module of
 * its own, asked for the moment the reader has settled (LabApp, with `data-nr-settled`) and by the plate's runtime
 * before its first draw (bookPlate.ts), so the plate is drawn once, with the tile. Nothing here is part of the first
 * page (TESTS.md V2).
 */
import './paper.lazy.css'

export const NR_PAPER_STOCK = true
