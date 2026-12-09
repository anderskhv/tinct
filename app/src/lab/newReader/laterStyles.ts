/**
 * The new reader's styles that no first page needs (V3): the rules of the panels, the ribbon and its speed tray, Audio
 * settings, the scrims and the front matter, split from their slices' files by scripts/newReaderCssSplit.ts.
 * Imported by the modules that draw those parts (panels/index.ts, audio/index.ts, opening/front.ts), so it arrives
 * with whichever of them loads first, before it draws. These rules come after every first-page rule, as they did in
 * one file; the order of the three parts is the old order.
 */
import './panels/styles.css?nr=later'
import './audio/styles.css?nr=later'
import './opening/styles.css?nr=later'

export const NEW_READER_LATER_STYLES_LOADED = true
