# Book mode in real 3D: three takes, 30 Dec 2026

Anders: learn from https://proclus381.github.io/folio/ (3D, pinch to zoom, light). It should tilt slightly toward the reader, not away; its type is too small; ours looks "too flat on the table, too fake".
Design prototype only. No app code is changed. Serve the folder with any static server. `?take=window|hands|lamp`, `&open` skips the opening.

## Folio beside Tinct
| | Folio | Tinct today | Here |
|---|---|---|---|
| The book | Real geometry: every leaf follows one cross-section | A photographed plate, flat straight text on top | Real geometry, one cross-section (`shape.js`) |
| Tilt | 22 degrees away from the reader | None | 4 to 5.5 degrees toward the reader, with a slider |
| Light | Worked out from the book's shape; lamp, window, fire | Painted into the plate, the same everywhere | One lamp or window with size, soft shadows, the shade in the gutter; the reader can move it |
| Page turn | Bent leaf, peel from a corner, several in the air | The app's own turn | Bent leaf, drag by the edge, change your mind, up to four in the air |
| Zoom | Pinch, about the fingers, up to 4x | Type size only | The same, and the book straightens as you lean in |
| Type | PDF-like page, small on screen | About 22 px | 22 px at 1440 wide, 19 on a phone; one tap larger or smaller |

## The takes
1. **By the window** Propped so the head comes toward you. Morning light through a sash window and leaves.
2. **In your hands** No table. Both halves rise toward you, and the book moves a little with the pointer.
3. **Evening lamp** Walnut, a lamp close by, gilt edges.

## What is ours
All the code in `js/`. Folio's source was read to understand it; it carries no licence, so nothing was copied. `three.js` (MIT) and `hyphen` (ISC) are in `vendor/`. Cover, leather, paper, type and marble are the app's. Text: the shipped George Long edition, whole.

## For whoever builds it
- The print is a picture on the page (canvas texture), redrawn sharper after a zoom. A real build needs the app's own text layer kept for selection, screen readers, Explain, notes and listening. Here only the open pages are put in a hidden element. This is the main cost of the move.
- Your place is a word, not a page: it holds through any change of type or window (tested).
- It draws only when something moves. The lamp's flicker and the leaves outside stop nine seconds after the last touch.
- Picture quality drops while moving if frames are slow, and comes back at rest. Reduced motion: no opening, no turning, no flicker.
- Not measured: speed on real phones, iPads and Safari. Tested in headless Chromium with software drawing only.
