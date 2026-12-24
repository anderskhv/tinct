/**
 * How AI settings (openAiSettingsLayer) gets the new reader's panels and AI modules, without an import() of its own.
 *
 * openAiSettingsLayer is reached from other bundle entries too (the library's account cards). An import() of
 * `newReader/panels` or `newReader/ai` there made those modules, and everything they share with the reader
 * (LabShareSheet, the selection desk bar), common to two entries, so Rollup moved them into shared chunks whose CSS the
 * reader page links before its own: the old reader's selection bar lost its side borders (one-shot release, 16 Dec 2026,
 * check-shared-reader-menu). The reader's seam (newReaderSeam.ts, in the reader's entry) provides the loader instead;
 * a page without the seam (the library, where the new reader is never on) keeps today's dialog. No imports here.
 */
export type NrAiSettingsModules = [typeof import('./newReader/panels'), typeof import('./newReader/ai')]

let loader: (() => Promise<NrAiSettingsModules>) | null = null

/** Whether a page part (the reader's seam, or the library's nrAiSettingsLibrary) has provided the modules. */
export function nrAiSettingsModulesProvided(): boolean {
  return loader !== null
}

export function provideNrAiSettingsModules(load: () => Promise<NrAiSettingsModules>): void {
  loader = load
}

/** The modules, or a rejection when no page part provided them (the caller then draws today's dialog). */
export function loadNrAiSettingsModules(): Promise<NrAiSettingsModules> {
  return loader ? loader() : Promise.reject(new Error('the new reader is not on this page'))
}
