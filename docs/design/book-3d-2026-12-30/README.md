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

## Round 3: the production reader on a 3D book

Try page: https://claude.ai/artifact/2DbempvJoVzaUVB9YN4MCg (private). It is the real reader build on Meditations, Book 2, with stand-ins for the servers, and a button to compare with today's book.

`title-page.patch`, then `production-reader-3d.patch`, hold the code, against main at `8a0da31b81`. It is not merged and not on any app branch.

- **Switch:** `?book3d=1` on, `?book3d=0` off. Off by default; with it off nothing 3D is fetched.
- **Principle:** the 3D layer only reads from production. Layout, page breaks, page turns, selection, cards, notes, audio and saved place stay production's. Production's words stay in the page, with clear ink, laid over the drawn ones.
- **Production files touched:** `main.tsx`, `useTextRangeHighlights.ts`, `NrMarginNumbers.tsx`, `NrSettings.tsx`, `phoneCardPassage.ts`, `LabPassage.tsx`, `NrHeader.tsx`, `core/styles.css`, and `package.json` with its lock file. New code is in `newReader/book3d/` and `book3dSeam.ts`.
- **New dependency:** three.js 0.170, loaded only with the switch on. Needs approval before a merge.
- **Falls back to today's book:** narrow windows, e-ink, no WebGL 2, and any layout but the two-page spread.
- **Controls:** pinch or Ctrl + wheel zooms the book, type size unchanged. Two fingers tilt it, both ways. Table and Light are in Aa under Theme; Book tilt and Light from are in Advanced.
- **Checked:** full test suite (11,623 passed), page breaks identical with the switch on and off, page turns by key, swipe and hand, chapter change, resize, touch pinch, tilt and pan, Explain, selection, narration, chat panel, Paper and Dark.
- **Not checked:** Safari, a real iPad or trackpad, speed on a real graphics chip, verse books, title pages, Summary and Primer pages, writing a note, Compare.
- **Known:** at steep tilts the selection box can sit up to 9 px off the drawn word near the inner curve; 3 px or less at the default tilt. 
- **Later:** the Scroll reader, as its own task.

### Round 3b: after Anders's first look (30 Dec 2026)

- **Paper:** the reader's own paper tile, at its size on the flat page, for White and Paper; a more neutral white; the window's shadows are fainter on the page.
- **Explain:** the asked passage's wash (`lab-card-passage-line`) was measured on the leaning page and sat a line low. Now measured flat, also when zoomed. Cards take the lamp's warmth.
- **Turning back:** the leaf carried its two pages the wrong way round, so the text changed as it landed. Fixed.
- **Bar:** it is the table, whatever panel is open. **Progress line:** the book stops above it, and it steps aside while a leaf passes over.
- **Light:** a button in the bar switches window and lamp. Table, tilt and the light's side stay in Aa.

### Round 4: realism, stable pages, glass bar (30 Dec 2026)

- **Paper and print** (`paper.ts`, `glsl.ts`): the paper's relief and fibres lie along the sheet, a different part of it on each leaf, and the light finds them; they bend and turn with the page. Ink spreads a little and thins with the paper. The fold is the turn of the page and a thin line, not a painted shadow.
- **Turning:** a leaf taken up during a reversed, dropped or just-begun turn could carry the wrong page. Leaves now land in the order they left, and any going the other way land first. Checked on every frame: left page, each leaf's two sides, right page are always consecutive numbers.
- **Black frames:** the canvas was resized (so wiped) outside a frame. Now only just before it is drawn. A solid full-width bar or a solid column over the canvas can make Chromium leave part of it black, so neither is ever fully solid.
- **Shape:** `[data-book3d]` in `core/styles.css`: H − 72 px tall, at most 1.8 × as wide as tall for the two pages. Page breaks therefore differ from the reader without the 3D book.
- **Bar:** three pieces of glass in the theme's colour and ink. There only while the pointer is at the top (a touch at the top brings it). Panels are sheets of the same glass and nothing dims the book.
- **Light from** is in Aa's first level, under Light.

### Round 5: lift, scenes, sideways tilt, Scroll (30 Dec 2026)

- **Show-through** is there at rest too, not only as a page turns.
- **Doubled words:** the reader's named highlights (`::highlight(tinct-mark-*)`, selections and marks) drew their words again in black over the print, also on the leaning page during a turn. Their ink is now clear in the 3D book.
- **New note:** underlined from the start; it no longer shows as a highlight first. In `newReaderInks.ts`, only with the 3D book on. The live reader still has the flash.
- **Page edge instead of turn buttons:** near a page's outer edge the leaf lifts a little; a click there turns it and writes no note. The buttons remain for the keyboard.
- **Bar:** one leaf of glass, no lamp button. The bar shows at the window's top; the progress line at its top or bottom.
- **Scenes** replace tables in Aa. Lake is a trial: a soft view behind a book held up, day or dusk, no hands.
- **Sideways tilt:** "Book tilt sideways" in Advanced; Alt + two-finger scroll, or two fingers sideways on touch.
- **Scroll:** the sheet lies on the same scene in the same light, with paper grain across it and the production rollers at its ends. Notes and answers beside it are slips of paper. The canvas is redrawn only when the sheet's edges move, not as the words scroll.
- **Double and triple click** (mouse, Book and Scroll, `LabPassage.tsx`): the second click selects the paragraph, the third the chapter, with the usual menu open. Nothing is saved until the reader chooses. A single click on a word waits 260 ms before it defines, so a double click spends no Define. Typing then opens Ask, as in production.
- **Open:** the server keeps the first 6,000 characters of a selection (`SELECTION_CHARS` in `companionRequest.ts`), so Explain or Simplify on a long chapter reads only its start and does not say so.
- **Production files touched, added:** `newReaderInks.ts`; more in `LabPassage.tsx`.

### Round 6: pills, chat, cards (31 Dec 2026)

- **Rule:** glass is Tinct (bar, menus, player, Talk, chat, AI cards); paper is the book and the reader's own notes.
- **Bar:** three pills again: back, title, tools. A menu is its pill opened out: same sheet, same width, square where they meet. Two other ways are on the try page only (button "Menu 1/2/3"): as slim as the pill, and a separate sheet.
- **Player and Talk:** pills on the table under the book. **Chat:** a glass sheet beside the book, in Book and Scroll. No control was added, removed or rewired: compared control by control with today's reader.
- **Page edge:** lifts only from 6 px inside to 64 px outside the edge; the rest of the margin makes notes.
- **Scroll:** the foot lies flat, the head curls less. **Lake is gone;** tables are back.
- **Slow machines:** where the browser draws in software, or loses the 3D context, the reader is today's flat book. `?book3d=1` in the address skips the first test.
- **Off costs less:** the library no longer downloads the 3D files ahead. The switch and its settings survive signing out.

- **Overnight, on top:** twelve faults fixed on iPads, short and large windows (`CHECK-ON-DEVICES.md` is the check on real ones); the 3D code loads once the reader is ready; page pictures no longer pile up in memory; whatever fails, the flat reader is there at the same place; if the paper's picture is slow, a plain tone stands in instead of a black page.

See [IMPLEMENTATION.md](IMPLEMENTATION.md) for how it ships.

### Round 7: the last components (31 Dec 2026)
- **Loading.** The 3D book is fetched with the reader; the flat one is never shown first (`book3dSeam.ts` `book3dWaits`, 6 s at most).
- **Voice and notes on the leaf.** The word being read and the notes' marks are part of the page's picture, so they lift and turn with it. A click on a word moves the voice there.
- **Player.** Compact speed tray; Talk's own icon; the top bar pauses, the × on the player closes it. The player lies over the table and the book stays still.
- **Show-through.** Always the leaf's true other side, fainter, the same in the air and at rest; none where it is not known.
- **Notes** can also be written in the margin at the fold. No black frame round the book after a key press.
- **Cards** are production's paper without the tip, with the line to the passage in Scroll.
- **Compare** lies on the 3D book. **Scroll** has only the pills, no band, and a tiny mark at both edges for each page of the book.
- **The End.** The final note is written beside the closed book.
- **Checked** in Chromium with software drawing: screenshots of each item, the reader's 488 unit tests, `verify-bundle`. The release checks in IMPLEMENTATION.md were last run on the code before this round and are to be rerun.

### Round 8: opening, the scroll, dark (31 Dec 2026)

- **Opening.** The table is drawn first, then the shut book with its cover, then it opens on its hinge. A first opening shows the marbled board and the title page; a return opens at the reader's page. It opens once per tab; later loads fade in. Production's `flyController` leaves the opening to it through `window.nrBookOpening`.
- **From the shelf.** `window.__book3d.flyIn(rect, bookId)`, or `data-book3d-arrive` on `<html>` followed by the event `nr-book3d-arrive`, flies the cover from where it stands to the shut book. Only the try page uses it. **Not done: the real library still flies its own flat book, and that hand-over has not been matched to this one.**
- **Scroll** unrolls from two rolls, has no curl at its top, and keeps the same table when the reader switches from Book.
- **Compare** in mid-chapter was empty because the pages were drawn while the reader still held its words back. They are now drawn when the words are seen.
- **Cards** have production's point again, and lie at the book's angle when it is tilted.
- **Dark** starts with the slate table. Light and dark each remember their own choice.
- Checked: the reader's 488 unit tests, 25 seam and start tests, build, bundle check, and by eye with software drawing. Not run: the long release checks, Safari, a real iPad.

### Round 12: a thick book, one pace, cards settled (31 Dec 2026)

![The Bible at four places, and The Manual](round-12-bible.jpg)

Anders approved the design as a whole: menu style 1, cards way 1, three.js, preparing the release.

- **Cards:** way 1 only (`ai/cards/slip.ts`). The other three ways and their switch are removed.
- **Thickness follows length, within limits.** `shape.ts` `thickness(words)`, from the book's word count (`data-book-words` on `.lab`): The Manual is about half as thick as Meditations, the Bible a quarter thicker than a usual book. The first version made the Bible twice as thick, with gilt edges; Anders found it unnatural and hard to read, and the gilt read as brown pages. Both are gone.
- **The left side holds only what you have turned**, and both pages go into one fold (`shape.ts`). A thick block lifts the fold, and the page on the thin side comes down from it gently. For one version the two sides had different folds, and met in a step.
- **Nothing is turned to before it is laid out** (`LabApp.tsx`, `nrFar`, 3D on only). The reader laid out the chapter facing a chapter's end only after the turn, so quick turns uncovered blank pages: at nearly every turn in The Manual and the Psalms. Now 24 pages ahead and 6 behind are kept laid out, that page comes from them, and a turn that is still too early waits for its page, a second at most.
- **A biblical book's title page, and a part's, are printed when turned to.** The rule that hides the flat copy also hid it from the printer, so they came out blank unless the reader was opened on them.
- **Drawn initials** (Bible chapters) are printed on the page like the words, in both themes.
- **Openings:** the cover starts to open sooner after it lands, and the camera, the board and the scroll's rolls each move on one curve without a change of speed. About 2 s from the press to the open page. A scroll is open in under a second.
- **Turns:** 700 ms for every leaf, the title page, The End and Compare included. A leaf let go by hand keeps the pace of the hand.
- **Book, Scroll and Compare:** the table, its planks and its light are the same in all three and no longer change (`uWood`, `uWoodEye`: under a scroll the table is drawn as the book's eye sees it). Only what lies on it is exchanged, in about 0.35 s. Compare from Book fades the print on the same open pages.
- **Scroll:** page numbers of four figures stand over their mark, clear of the words. No speckle in the gap between chapters.
- **Title page's edition list** (books with four editions or more, so the Bible): it can now be pressed. It could not in the flat reader's landing either: `.nr-front.is-landing` let only buttons and links through (`opening/styles.css`). Its entries have their full names (King James, World English, WEB Catholic; were King, World, World), and after a choice by pointer the arrow keys turn pages again. **These three also change today's reader with 3D off.**
- **Production, not touched:** Compare draws the second column's initial with the first column's letter (Genesis 40: Berean "Some time later" shows an A). `NrChapterHead.tsx`, `drawing` of `NrHeadTwin`.

Recorded frame by frame on a stopped clock, so the pace is exact; how evenly a real graphics chip keeps it has not been seen.

### Round 11: the cards (31 Dec 2026)

![The four ways](round-11-cards.png)

An answer is no longer scrolled inside its card. Four ways to choose between (`ai/cards/slipWay.ts`, `data-nr-b3-cards` on the document; the try page's "Cards" button changes it, an open card included):

1. **Beside the words** (default, our pick): at the passage; an answer too long to fit there lies on the opposite page, a line leading to it from the words.
2. **Page opposite:** always there.
3. **Pages to turn:** one small card; long answers get pages (buttons, wheel, swipe, arrow keys).
4. **Short first:** the first paragraph, and "More".

In all four the kind of card stands grey in the top corner and the answer is set at 16 px (was 18), smaller than the book. In Scroll the card is as long as its answer and moves with the text (way 3 keeps its pages). A thread of follow-ups longer than a whole page still scrolls in ways 1, 2 and 4. When one way is chosen, the others are removed.

Also: Compare turns back from its first page to the 3D title page, "Read both side by side" still chosen (it fell to the flat title sheet); a page number's third press is the number again; menu style 1 is chosen, and the try page no longer offers 2 and 3.

### Round 10: the end, the gaps and the page numbers (31 Dec 2026)

- **The End** is a leaf of the book. It is turned to after the leaves still in the air, and back from by edge, key or swipe; the ← is gone. Where the last words stand on a left page, The End is already on the right one. Press the blank paper there to write: it is the existing final note (the last chapter's note), kept where it always was.
- **Scroll** unrolls only when a book is opened as a scroll, not on the reader's switch from Book.
- **Chapters in Scroll** are cut apart by 9 px of table (`uCuts` in the sheet's shader, `GAP` in `attach.ts`, the same figures in `book3d.css`).
- **The book is larger**, mostly downwards: it no longer leaves room for the progress line.
- **Progress** is told by a page's number: press it for "15 · 7% of book", again for the chapter; four seconds later it is a number again. Scroll has the same numbers, small, at the sheet's edge where the book would turn (`core/NrScrollPages.tsx`), and Contents in Scroll follows them.
- **Try page only:** every AI card has sample text (`shim.js`), and says so.

Checked: `src/lab/newReader` 488 tests, build, bundle check, phone check, and by eye the turn to The End at three window sizes, a note there, the gap, the numbers, the switch without unrolling. The patch merges without conflict into main at `50e1c65cea`. Not run: the long release checks, Safari, a real iPad, an ordinary graphics card.

### Round 9: one book from shelf to title page, larger cards (31 Dec 2026)

- **Opening.** No flat cover flies any more. The 3D book itself is seen where its cover stood on the shelf, the view leans in to it, and it opens; the view backs off while the cover swings so that it stays in the window. `nr-book3d-lies` tells the library when it may fade.
- **It rests on the title page.** Swipes that still glide, second clicks and held keys are ignored while the book opens and for 0.65 s after.
- **Title page and first page.** The title is seen faintly through the blank page beside page 1. Page 1's highlights and numbers are no longer drawn on the title page, and an open card closes with its page.
- **Cards.** No header: the answer starts at the top, the × is in the corner, the kind is a small word at the foot. About 16% wider where the page has room, text at 18px. A long answer scrolls to the card's edge, without a mask.
- **Tilt.** Cards are moved in the same frame, by the same view, as the page they are on.
- **Scroll.** An answer put away keeps its line to its passage, whichever view it was asked in.
- Checked: the reader's 488 unit tests, build, bundle check, and by eye with software drawing. Not run: the long release checks, Safari, a real iPad or graphics card, the real library hand-over.
