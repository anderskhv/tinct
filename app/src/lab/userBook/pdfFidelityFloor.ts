/**
 * The fidelity guard's floor (pdfFidelity.ts): kept apart from the check itself so that the reader's store, loaded
 * with every book, does not carry the check (loaded with the converter, pdfEdition.ts).
 */

/**
 * The score under which a phone keeps a PDF on Original PDF instead of opening its Tinct text by default
 * (userBookStore.ts openPdfBook). From the corpus (docs/pdf-conversion-fidelity-2026-12-31.md): midway between the
 * highest-scoring conversion that reads as broken (a journal's sidebar run into its abstract line by line, 0.881)
 * and the lowest one that reads whole (a paper that loses its footnotes, 0.901). Every novel, e-book, scan, court
 * opinion and report in the corpus scores 0.95 or more.
 */
export const PDF_FIDELITY_FLOOR = 0.89
/** Fewer body words than this (a cover, a scan's stray marks) and a PDF is not judged. */
export const PDF_FIDELITY_MIN_WORDS = 50

/** True when a conversion keeps too little of its PDF to open as Tinct text by default. */
export function belowFidelityFloor(report: { score: number; bodyWords: number } | null | undefined, floor = PDF_FIDELITY_FLOOR): boolean {
  return !!report && report.bodyWords >= PDF_FIDELITY_MIN_WORDS && report.score < floor
}

/** What a device keeps with the book of a fidelity report: its version, counts and score, not its passages. */
export interface PdfFidelitySummary { version: number; score: number; coverage: number; bodyWords: number; dropped: number; moved: number; duplicated: number; extra: number }
export function fidelitySummary(report: PdfFidelitySummary): PdfFidelitySummary {
  const { version, score, coverage, bodyWords, dropped, moved, duplicated, extra } = report
  return { version, score, coverage, bodyWords, dropped, moved, duplicated, extra }
}
