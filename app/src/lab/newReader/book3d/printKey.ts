/** What a page of the 3D book is printed from (attach.ts `live`): its markup, less what the print never shows. */
const GHOST = /<(?:canvas|img)[^>]*nr-ghost[^>]*>(?:<\/canvas>)?/g
const VOICE = / is-(?:spoken|current|upcoming|line)\b/g
/** The selection being made is seen on the reader's own page over the print (book3d.css), never printed (print.ts): a drag prints nothing. */
const FIRST_PASS = /<span class="lab-highlight-stroke"[^>]*data-highlight-id="nr-first-pass"[^>]*>[\s\S]*?<\/span>/g, SELECTION_WORD = / data-selection-word="[^"]*"/g
/** A class list without the selection's own name, its names as they are otherwise. */
const CLASS = / class="([^"]*)"/g, unselected = (_: string, names: string) => names.includes('is-selecting') ? ` class="${names.split(/\s+/).filter(name => name && name !== 'is-selecting').join(' ')}"` : ` class="${names.trim().replace(/\s+/g, ' ')}"`
/**
 * The paragraphs of an open card's passage (LabPassage `data-nr-on`) say which lines keep their full strength while the
 * rest of the spread dims under the card (marking/styles.css, rule 5.6). The print never has that dimming (book3d.css), so
 * they change nothing of it: they are taken off a moment after the card's wash, and that left the key changed with nothing
 * to print, until the next thing asked (a selection dragged over the page: the speed check, 1 Jan 2027).
 */
const ON = / data-nr-on="[^"]*"/g
/** What of a page's markup its print is made from: not the voice's trail, the print from behind, where it is seen, the selection, nor what a card open over it dims. */
export const printKey = (html: string) => html.replace(VOICE, '').replace(GHOST, '').replace(/ style="[^"]*matrix3d[^"]*"/g, '').replace(FIRST_PASS, '').replace(SELECTION_WORD, '').replace(ON, '').replace(CLASS, unselected)
