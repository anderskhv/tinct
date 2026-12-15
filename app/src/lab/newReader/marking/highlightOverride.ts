/**
 * The selection's flat wash off in the new reader, where highlight styles do not inherit (WebKit).
 *
 * styles.css states the override on `.lab` alone, as production states its `::highlight()` rules where they inherit
 * (Chromium): a rule on every element made each layout pass slower (V3). Where they do not inherit, production writes
 * its rules on every element inside `.lab` (useTextRangeHighlights.ts `ensureSharedStyle`), so the override must be
 * written there too, or Safari shows the flat wash under the first-pass stroke. Run once when the marking loads.
 */
const COLORS = ['warm', 'rose', 'sage', 'sky', 'lavender']

/** Production's own decision (useTextRangeHighlights.ts): its shared rules sit on every element inside `.lab` exactly
 * where highlight styles do not inherit. The marking loads after the first page, when that stylesheet is in place. */
function productionWritesDescendants(): boolean {
  const shared = document.querySelector<HTMLStyleElement>('style[data-tinct-range-highlights]')
  return !!shared?.textContent?.includes('.lab ::highlight(')
}

let done = false
export function ensureHighlightOverride(): void {
  if (done || typeof document === 'undefined') return
  if (!productionWritesDescendants()) return
  done = true
  const style = document.createElement('style')
  style.dataset.nrHighlightOverride = ''
  style.textContent = COLORS.map(color => `[data-new-reader="1"]:not([data-eink="true"]) .lab[data-new-reader="1"] ::highlight(tinct-mark-sel-${color}){background-color:transparent;color:inherit}`).join('\n')
    + '\n[data-new-reader="1"][data-eink="true"] .lab[data-new-reader="1"] ::highlight(tinct-mark-sel-warm){background-color:var(--nr-hl-ochre);color:inherit}'
  document.head.append(style)
}
