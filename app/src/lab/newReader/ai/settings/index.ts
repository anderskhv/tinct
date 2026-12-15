/**
 * AI settings in the new reader (slice S4, part c; F171–F176).
 *
 * For the integrator (branch reader-redesign/s4-ai): the t menu's "AI settings" row (`nr-menu-row[data-row=
 * "ai-settings"]`, S2) opens a sub-panel of the t menu, `data-panel="ai-settings"`, in S2's panel frame:
 * desktop 540 px wide at the window's right edge (x 900 at 1440: the join on its left only), phone a bottom card
 * (General tall, from y 112 at 390 × 844; This book its own height). Its head is S2's `NrPanelHead` with
 * `title={t('menu.aiSettings')}`, `onBack` = back to the t menu, `onClose` = close everything. Its body:
 *
 *   <NrAiSettings book={{ id: bookId, title: displayTitle }} tab={tab} focusAngle={…} dictation={{ signedIn, getAuthToken }} phone={phone} />
 *
 * `tab` is 'this-book' when opened from a "Reading angle" entry (nrSettingsTabFromProduction maps production's 'book').
 */
export { NrAiSettings, type NrAiSettingsProps } from './NrAiSettings'
export { nrSettingsTabs, nrPerActionParts, nrSettingsTabFromProduction, NR_SETTINGS_ACTIONS, type NrAiSettingsTab } from './settingsModel'
