import { createRoot, type Root } from 'react-dom/client'
import { createElement } from 'react'
import { LabAiSettings, type LabAiSettingsProps } from './LabAiSettings'
import { syncAiSettingsToAccount } from './labAiAccount'
import { useBackCloses } from './useBackCloses'
import { useReaderText } from '../i18n/useReaderCopy'
import { nrSettingsTabFromProduction } from './newReader/ai/settings/settingsModel'
import { loadNrAiSettingsModules } from './nrAiSettingsModules'

let open: { root: Root; host: HTMLElement } | null = null

/** The phone gets the full screen (the mock's 390px screen); anything wider the dialog. */
export function aiSettingsPhoneLayout(): boolean {
  try { return window.matchMedia('(max-width: 640px)').matches } catch { return false }
}

/** The new reader is on for this page (the switch is marked on the root before the first paint). */
function newReaderOn(): boolean {
  try { return document.documentElement.getAttribute('data-new-reader') === '1' } catch { return false }
}

type Panels = typeof import('./newReader/panels')
type Ai = typeof import('./newReader/ai')

/**
 * AI settings as the new reader draws them, for a page that is not LabApp (an own PDF's reader, Profile opened from a
 * page with no AI settings of its own): a bottom card on the phone, a panel at the window's right on a desktop, never
 * the full-screen dialog. It closes by its head control, a swipe down on its grab or head, a tap on the page above it,
 * Escape and the system Back (DESIGN-RULES.md 7.5b; owner, 12 and 16 Dec 2026: "it isn't a card and can't be exited").
 */
function NrAiSettingsCard({ panels, ai, phone, book, tab, focusAngle, dictation, onClose }: {
  panels: Panels; ai: Ai; phone: boolean; onClose: () => void
  book?: LabAiSettingsProps['book']; tab?: LabAiSettingsProps['tab']; focusAngle?: boolean; dictation?: LabAiSettingsProps['dictation']
}) {
  const t = useReaderText()
  useBackCloses(true, onClose)
  return createElement(panels.NrPanelFrame, {
    panel: 'ai-settings', place: phone ? { kind: 'sheet' } : { kind: 'desktop', x: Math.max(0, window.innerWidth - 540), width: 540 },
    scrim: phone ? 'sheet' : 'menu', from: 'icons', label: t('menu.aiSettings'), onClose,
    // On the phone, Appearance's own card (nr-s ... is-phone: its head, type scale and rows; owner, 19 Dec 2026).
    className: phone ? 'nr-s is-ai-settings is-phone' : undefined,
    children: [
      createElement(panels.NrPanelHead, { key: 'head', title: t('menu.aiSettings'), backLabel: t('nr.panel.back'), closeLabel: t('sheet.close'), onBack: null, onClose }),
      createElement(ai.NrAiSettings, { key: 'body', book: book ?? null, tab: nrSettingsTabFromProduction(tab), focusAngle, dictation: dictation ?? null, phone }),
    ],
  })
}

/**
 * Opens AI settings over whatever page is showing (the reader, or Profile from
 * the library), outside any React tree there. One at a time. On close, a
 * signed-in reader's settings are written to their account at once.
 */
export function openAiSettingsLayer(options: {
  dark?: boolean; phone?: boolean; userId?: string | null; onClosed?: () => void
  /** The open book: adds the This book tab (its own lengths and its reading angle). */
  book?: LabAiSettingsProps['book']
  /** 'book': open on This book (a "Set reading angle" entry); `focusAngle` puts the caret in the reading angle. */
  tab?: LabAiSettingsProps['tab']; focusAngle?: boolean
  dictation?: LabAiSettingsProps['dictation']
  /** The new reader is switched on for this device though this page is not the reader (Profile over the library):
   *  draw its card, with the new reader's styles scoped to the card's own host. */
  newReader?: boolean
} = {}): void {
  if (open || typeof document === 'undefined') return
  const host = document.createElement('div')
  host.dataset.testid = 'ai-settings-host'
  document.body.appendChild(host)
  const root = createRoot(host)
  open = { root, host }
  const close = () => {
    if (!open || open.host !== host) return
    open = null
    root.unmount()
    host.remove()
    if (options.userId) void syncAiSettingsToAccount(options.userId)
    options.onClosed?.()
  }
  if (newReaderOn() || options.newReader === true) {
    // Off the reader page the root is not marked: the host carries the switch (and Dark), so the new reader's styles,
    // every one scoped to [data-new-reader="1"], draw the card and touch nothing else on the page.
    if (!newReaderOn()) {
      host.setAttribute('data-new-reader', '1')
      if (options.dark) host.setAttribute('data-theme', 'dark')
    }
    // The card's code arrives first; the full-screen dialog is never drawn under the new reader. A failed load leaves
    // today's dialog (the reader still works without the card).
    const phone = options.phone ?? aiSettingsPhoneLayout()
    // The modules come through the reader's seam, never an import() here (nrAiSettingsModules.ts says why).
    void loadNrAiSettingsModules().then(([panels, ai]) => {
      if (!open || open.host !== host) return
      root.render(createElement(NrAiSettingsCard, { panels, ai, phone, book: options.book, tab: options.tab, focusAngle: options.focusAngle, dictation: options.dictation, onClose: close }))
    }).catch(() => {
      if (!open || open.host !== host) return
      root.render(createElement(LabAiSettings, { onClose: close, phone, dark: options.dark, book: options.book, tab: options.tab, focusAngle: options.focusAngle, dictation: options.dictation }))
    })
    return
  }
  root.render(createElement(LabAiSettings, { onClose: close, phone: options.phone ?? aiSettingsPhoneLayout(), dark: options.dark, book: options.book, tab: options.tab, focusAngle: options.focusAngle, dictation: options.dictation }))
}

export function aiSettingsLayerOpen(): boolean {
  return open !== null
}
