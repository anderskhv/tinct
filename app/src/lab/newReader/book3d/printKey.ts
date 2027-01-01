/** What a page of the 3D book is printed from (attach.ts `live`): its markup, less what the print never shows. */
const GHOST = /<(?:canvas|img)[^>]*nr-ghost[^>]*>(?:<\/canvas>)?/g
const VOICE = / is-(?:spoken|current|upcoming|line)\b/g
/** The selection being made is seen on the reader's own page over the print (book3d.css), never printed (print.ts): a drag prints nothing. */
const FIRST_PASS = /<span class="lab-highlight-stroke"[^>]*data-highlight-id="nr-first-pass"[^>]*>[\s\S]*?<\/span>/g, SELECTION_WORD = / data-selection-word="[^"]*"/g
/** A class list without the selection's own name, its names as they are otherwise. */
const CLASS = / class="([^"]*)"/g, unselected = (_: string, names: string) => names.includes('is-selecting') ? ` class="${names.split(/\s+/).filter(name => name && name !== 'is-selecting').join(' ')}"` : ` class="${names.trim().replace(/\s+/g, ' ')}"`
/** What of a page's markup its print is made from: not the voice's trail, the print from behind, where it is seen, nor the selection. */
export const printKey = (html: string) => html.replace(VOICE, '').replace(GHOST, '').replace(/ style="[^"]*matrix3d[^"]*"/g, '').replace(FIRST_PASS, '').replace(SELECTION_WORD, '').replace(CLASS, unselected)
