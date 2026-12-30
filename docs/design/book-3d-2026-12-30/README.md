# Book mode in real 3D, 30 Dec 2026 (round 2)

Anders: learn from https://proclus381.github.io/folio/ (3D, pinch, light), tilt slightly toward the reader, bigger type, less "flat on the table, too fake".
Round 2, his words: likes Evening lamp and By the window; "they lack the transparency of the pages and the pages overflow the hardcover"; tilt from the trackpad, then Aa's advanced settings; keep the light setting; no Lean in ("you should be able to see the pages"); "marry the benefits of this design with the features we already have".

Design prototype only. No app code is changed. Serve the folder with any static server. `?take=window|lamp`, `&open` skips the opening, `&tilt=`, `&size=`.

## What changed in round 2
- Leather shows all the way round, at every place in the book: boards slide out with the pile above them (`shape.js`, `slide`), the pile is thinner, the overhang larger.
- The print on the other side of each leaf shows through, and more when light comes through a lifted leaf.
- "In your hands" and "Lean in" are gone. Both pages are always in view.
- Two fingers: sideways turns, up and down tilts (0 to 14 degrees, toward the reader only), pinch sets the type and sets the pages again round the word you are at. A mouse wheel turns. Up and down arrow keys tilt.
- Aa: light (window, lamp), where it comes from, text size; Advanced settings: tilt. Dragging the table still moves the light.
- The app's features on the 3D page: selection bar, Explain, Simplify (the shipped modern edition), highlights, notes with margin numbers, narration (the shipped voice and its word times) that turns the page.

## How the features and the 3D page meet
The app finds passages by asking real word elements where they are on the screen. So the words stay real elements, laid over the page with the camera's own view as a CSS matrix (`glass()` in `app.js`), and are not drawn. `getBoundingClientRect` then answers with the place where the printed word is seen. Cards, notes and the selection bar here use only that (`reader.js`).
Measured, invisible word to printed word, 1440 x 900, 22 px type on 32 px lines: half are within 0.3 px, the worst 1.0 px across and 2.4 px down (3.6 px at the full 14 degrees). Phone: under 1 px. `__book.reader.drift()` measures it.
Highlights and note numbers are printed on the page picture, so they bend and take the light. The spoken word is drawn by the page's shader from the word's box: no new picture for each word.

## Building it in the app
1. **The book as a drawing under today's words.** Replace the photographed plate in `newReader/core/NrSpreadBook.tsx` + `realism/bookPlate.ts` with the 3D stage, fed by the paginator's own line breaks (not this prototype's typesetter). `.lab-page-wrap`'s words get the matrix and go transparent; drawing the print from live words is what `realism/copyPrint.ts` and `showThrough.ts` already do in part.
2. **Marks.** Selection, highlights, margin numbers, spoken word: printed by the stage from the same word boxes. The state and saving stay as they are.
3. **Turns.** `NrLeafTurn` keeps its contract (one `goToPage`, `leafPull` for the hand); the 3D leaf replaces `softLeaf` / `NrLeafCurl` where the stage is on.
4. **Aa and gestures.** Light and tilt as preferences; the wheel and touch rules here.
5. **Fallback.** Dark, e-ink, Compare, Scroll, PDF, reduced graphics, or a lost graphics context: today's reader, on the same page and word.
Behind a switch, desktop and iPad spread first, phones after.

Risks, largest first: speed and battery on real devices (not measured); the paginator's page and the picture drifting apart (a check like `drift()` in the test suite); Safari drawing canvases and layers its own way (see the notes in `copyPrint.ts`); verse, Bible verse numbers, initials, figures and chapter heads, which this prototype does not set; first load (three.js is about 170 KB compressed, to be loaded after the page is readable).
Must not change: place, progress, sync, narration and AI requests. None of them needs to know about the stage.

## Not real here
Ask has no AI behind it. The explanations are written in advance, for Book 2 only. The narration covers the first two passages of Book 2.

## What is ours
All the code in `js/`. Folio's source was read to understand it; it carries no licence, so nothing was copied. `three.js` (MIT) and `hyphen` (ISC) are in `vendor/`. Cover, leather, paper, type, marble, texts and narration are the app's.

## Tested
Headless Chromium with software drawing: mouse, trackpad and touch gestures, selection, cards, notes, highlights, narration with page turns, Aa, resize, reduced motion, at 1440 x 900, 1000 x 640, 1180 x 820, 1024 x 700 and 390 x 844. Not tested: a real phone, iPad, trackpad or Safari, and speed on any of them.
