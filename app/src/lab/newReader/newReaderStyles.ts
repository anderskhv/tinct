/**
 * The new reader's styles, loaded on demand (docs/design/reader-redesign/build/FLAG.md § 5).
 * LabApp imports this module with import() only when the switch is on, so with the switch off
 * the browser never requests it. Every rule in these files is scoped to [data-new-reader="1"].
 */
import './tokens.css'

export const NEW_READER_STYLES_LOADED = true
