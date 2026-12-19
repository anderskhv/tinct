/**
 * AI settings as the new reader draws them, for Profile opened over the library (cards/openCards.ts), where the
 * reader's seam (newReaderSeam.ts) is not on the page (owner, 19 Dec 2026: from the test link, which starts in the
 * library, Profile > AI settings drew today's dialog, so the new card looked unfixed).
 *
 * Only reached while the new reader is switched on for this device (openCards asks first), so a visitor with it off
 * never loads this module and keeps today's dialog. Only the leaves are loaded, never the barrels `newReader/panels` or
 * `newReader/ai`: those reach the reader's shared modules with CSS of their own (LabShareSheet, the selection desk bar),
 * and a second entry reaching them split them into chunks whose CSS the reader page linked first (nrAiSettingsModules.ts,
 * one-shot release 16 Dec 2026). The leaves below carry no CSS; the new reader's styles come with newReaderStyles, a
 * lazy chunk on every page.
 */
import { nrAiSettingsModulesProvided, provideNrAiSettingsModules, type NrAiSettingsModules } from './nrAiSettingsModules'

/** Provides the modules to openAiSettingsLayer unless the reader's seam already did (the reader page). */
export function provideLibraryNrAiSettings(): void {
  if (nrAiSettingsModulesProvided()) return
  provideNrAiSettingsModules(() => Promise.all([
    import('./newReader/panels/NrPanelFrame'),
    import('./newReader/ai/settings/NrAiSettings'),
    import('./newReader/ai/settings/settingsModel'),
    import('./newReader/newReaderStyles'),
  ]).then(([frame, settings, model]) => [
    { NrPanelFrame: frame.NrPanelFrame, NrPanelHead: frame.NrPanelHead },
    { NrAiSettings: settings.NrAiSettings, nrSettingsTabFromProduction: model.nrSettingsTabFromProduction },
  ] as unknown as NrAiSettingsModules))
}
