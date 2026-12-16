# Leather book: opening, Book and Scroll modes, phone and iPad — build proposal

Design proposal, 16 December 2026. Owner decisions from Anders on the same day are listed under "Rulings"; his
answers to the follow-up questions are under "Settled" at the end. Nothing here is left for the coding agent to decide. Visual reference: `proposal.html` in this folder
(videos you can step frame by frame). Working reference code: `delight.js` (each animation is a pure function of time,
`frame(t)`; run with `python3 -m http.server 8765` from `docs/design/leather-book-2026-12-11/` and open
`/delight/index.html?covers=inset&play=fromlib&v=after`, or use `capture.cjs`).

This is not a release task by itself. Build it as separate PRs in the order below, each verified frame by frame.

## Rulings (Anders, 16 Dec 2026)

1. **Desktop opens in Book mode**: the book comes off the library shelf as a leather hardcover, flies to the table, opens.
2. **Covers are hardcovers with the painting set into the leather** (not printed on the case, not gold title only), so
   books on the shelf do not look alike.
3. **Every leather has its own marbled endpaper**, drawn from the binding's colour. The green (or red, blue …)
   endpaper **stays on the left** after the flyleaf turns: the first spread is endpaper | first text page.
4. **The margin reader is renamed Scroll mode** and drawn as a scroll. The lower roller is seen while the sheet
   unrolls, then keeps rolling off the screen; it comes back only at the end of the chapter.
5. **Phone: no book.** The cover grows into today's phone reader page; the reader itself does not change. Nothing may
   stretch the cover. The top bar arrives as part of the page.
6. **iPad upright = the phone reader** (no board, no book), at iPad sizes. **iPad sideways = Book mode** (the leather
   book). This replaces the 4 November 2026 ruling that an upright iPad reads the Margin reader.
7. **Setting names**: "Two-page" becomes **Book**, "Margin" becomes **Scroll**.
8. **The flyleaf is where the reader picks the edition** (Book mode, first opening). See "The flyleaf" below.

## Layout by device

| Device | Default | Switchable to | Code |
| --- | --- | --- | --- |
| Desktop | Book (`two-page`) | Scroll (`margin`), Compare | unchanged rule (new reader: two-page for library books) |
| iPad sideways | Book | Scroll, Compare | `defaultDesktopReaderLayout`: already `two-page` |
| iPad upright | phone reader | — | `readsMarginOnHandheld` returns false for `ipad-portrait`; the phone surface gets iPad type sizes |
| Phone upright | phone reader | Compare (as today) | unchanged |
| Phone sideways | Scroll (today's Margin reader) | as today | unchanged (Anders, 16 Dec: keep current behaviour) |

Files: `app/src/lab/labDesktopLayout.ts` (`readsMarginOnHandheld`, `HANDHELD_MARGIN_MIN_WIDTH`, `marginReaderRoom`,
the doc comments that cite 4 Nov) and `app/src/lab/labDesktopLayout.test.ts` (the test "reads the Margin reader on a
phone sideways and an iPad upright…" changes for the iPad half; cite this ruling in the test). Rotating an iPad must keep
the reading position (the existing layout-switch anchor path in `LabApp.tsx`).

iPad upright sizing: the phone reader's type about 1.5× the phone's, measure 60–70 characters, centred. The mock-up
in `media/p/ipad-up.jpg` is the phone reader rendered at 547 px and scaled 1.5×; exact sizes are the coder's to tune.

## Names

`app/src/i18n/readerCopy.ts`:

- `sheet.layoutTwoPage`: "Two-page" → **"Book"**; hint `sheet.layoutTwoPageHint` → "Turn the pages of the book."
- `sheet.layoutMargin`: "Margin" → **"Scroll"**; hint `sheet.layoutMarginHint` → "One long page, with room for
  passage cards beside it."
- Order in the Layout row: Book, Scroll, Compare.
- Keep the stored ids (`two-page`, `margin`) and `?view=` values: no migration, nobody's choice is lost. Accept
  `?view=book` and `?view=scroll` as aliases.
- English only (Danish strings are out of scope; leave them).
- `sheet.themeBook`: "Book" → **"Paper"** (the theme; so the sheet has one "Book").
- `sheet.bookScroll`: "Whole-book scroll" → **"Continue into the next chapter"**.

## 1. Covers on the shelf (all sizes)

Reference: `drawCover(x, w, h, { style: 'inset', art, colours })` in `delight.js`.

- Board: the book's leather (`plate/covers.json`, chosen by `plate/cover-map.json`), vertical gradient top → bottom,
  leather grain tile in `overlay`, corner radius `min(w,h)·.014` (spine side 2u). u = board height / 808.
- French groove at `max(4, w·.045)` from the spine: 2.2u dark line, 1.2u light line after it.
- Board edges: lit head (10u, rgba(255,245,220,.16)), darker foot (12u, .28) and fore-edge (10u, .18).
- Painting panel: leather margin `m = max(6, min(w,h)·.085)`; panel height `h − 2.25m` at the painting's own aspect
  (shrunk to fit the width if needed), centred in the area right of the groove, raised by `.14m`.
- Gilt fillet 5.5k outside the panel (k = max(.35, u)), 1.3k wide; recess: .42 shade under the top lip (9k), .30 under
  the left (7k), a .8k light line on the bottom and right edges.
- The painting is never stretched or cropped.

## 2. Desktop (and iPad sideways): from the shelf to the first page

Reference: `S.fromlib` (variant `after`), `S.open`, `place()`. Timeline in ms from the click:

| ms | What happens | Easing |
| --- | --- | --- |
| 450 | press | — |
| 500–640 | lift: scale +3%, up 6 px, shadow grows | out `(.22,.8,.24,1)` |
| 620–1520 | flight from the card rect to the closed book's rect in the reader; arc up 46 px · sin(πp); turn `rotateY(−24°·sin(πp))` (fore-edge toward you); scale bump +4% · sin(πp) | inOut `(.45,0,.2,1)` |
| 620–1300 | shelf: brightness 1 → .5, blur 0 → 5 px | linear |
| 1050–1500 | shelf fades out, the reading room shows | linear |
| 1250–1600 | the reader's header (title line) fades in | inOut |
| 1440–1520 | the reader's closed book fades up under the flying one | linear |
| 1520–1660 | the flying book fades off (same cover, same rect: only the shadow changes) | linear |
| 1670–2870 | the board swings open on its hinge as the book glides to centre (W/4) | inOut |
| 2870– | endpaper (left) and flyleaf (right) at rest: the edition choice; waits for the reader (the video clicks at 4020) | — |
| click + 350 | the chosen edition is marked; then the flyleaf turns (the existing 720 ms page turn) | turn `(.36,.02,.2,1)` |
| after the turn | endpaper \| first text page, in the chosen edition | — |

The flying book is a CSS 3D box (`.flywrap` > `.flybook`), built so that:

- **Perspective 1700 px, perspective-origin at the book's own centre, every frame.** The side face is then seen only
  while the book is turned and is edge-on (invisible) when it lands flat. With the origin at the screen centre the
  side face stays visible at landing and pops off.
- **No head face.** Boards overhang the pages; from the front the top of the page block is never seen. (Round 2 had a
  head face; it read as a page sticking up.)
- **One fore-edge face**, `rotateY(90deg)` at the board's right edge, depth T = 7.5% of the board width, drawn as:
  front board edge (leather, 11%), page block (cream lines 1 px / 2.2 px, darker at both ends), back board edge
  (leather, 11%); the page block is inset 2.4% at head and foot (dark gap). Leather colour = the binding's bottom
  colour. Set it with `style.setProperty('--leather', …)`.
- The front board is drawn with `drawCover` at the flight's current size (no scaling of a bitmap), and darkens with
  the turn: brightness 1 − .45·sin|rot|.
- The drop shadow goes on the wrapper, never on the preserve-3d element (a filter there flattens the 3D).
- The shelf shows the hardcovers; the lifted card leaves its slot empty.

**The flyleaf** (`flyleafHTML()`, `media/p/flyleaf.jpg`), centred on the right page:

- "Ex libris · *name*" (13 px, meta colour; the name in ink italic). Signed-out readers: leave the line out.
- The title (italic, 34 px) and author (small caps, letter-spacing .14em), a 64 px rule.
- "Read it in" (small caps), then one block per edition the book has, max width 21em, 1 px border, radius 3:
  the edition's name (18 px) and the book's opening line in that edition (italic 15 px, meta colour), cut with "…".
  Order: the default edition first. For Romeo and Juliet: Modern English ("In beautiful Verona, where our story
  takes place, two families of equal standing …") and Shakespeare's original ("Two households, both alike in dignity,
  / In fair Verona, where we lay our scene …"). Take the lines from the editions' first paragraph, not hand-written.
- "Or both, side by side" (italic, underlined) opens Compare with the default pair.
- Clicking an edition: the block takes a teal border and a 3 px teal bar on its left; 350 ms later the flyleaf turns
  and the first page is in that edition. Keyboard: the blocks are buttons; Enter chooses.
- Shown only on a first opening (no saved place). Coming back opens at your page with no flyleaf. The edition can
  still be changed from the top bar.
- The reading angle is not on the flyleaf.

**Endpapers** (`marble()`, `endpaperURL()`): twice domain-warped fbm noise, palette from the binding's top colour:
dark (×.78) → colour → tint (×.55 + 64) → cream → gold vein → cream → tint → colour → dark. The pastedown is laid on
the inside of the board; the flyleaf's **back** is the same marble with a 46 px gutter shade, so when it turns it lies on
the pastedown and the left page stays marbled. All six leathers: `media/p/endpaper-*.jpg`, `first-*.jpg`.

**Returning to a book you are reading** (`fromlib` variant `return`): the same flight, then the board swings open with
your left page on its inside; no endpaper, no flyleaf.

**Reduced motion**: a 200 ms crossfade from the library to the open book at your place.

## 3. Scroll mode (desktop and iPad sideways)

Reference: `buildScroll`, `placeEnd`, `S.fromlib.scrollFrame`, `S.scrollend`.

- Geometry: sheet at x 117, width min(946, viewport − 494) (production's margin-reader column); notes column from
  sheet right + 36. Top roller 30 px tall at y 58, 16 px wider than the sheet each side, leather of the binding with
  grain (overlay), shading and gilt finials.
- The sheet runs from the top roller to the bottom of the screen. Only the top has a fade (6 → 34 px) and a curl
  shade; there is **no fade at the bottom of the screen**.
- **The lower roller belongs to the end of the chapter**: its top is 56 px below the chapter's last line (the
  "End of …" line) and it moves with the text. The sheet is clipped at the roller's axis; a 46 px curl shade sits above it.
  While you read it is somewhere below the screen. At the end of the chapter the text can scroll until the roller is
  about 190 px above the bottom of the screen (150 px of space after the end line), and the next chapter's name
  ("Act 1, Scene 5 · A Hall in Capulet's House →") sits 30 px below the roller.
- Both rollers' grain moves with scrollTop, so they appear to turn.
- **Top bar while reading** (Anders, 16 Dec): once you scroll, the top roller stays where it is. The top bar (title
  line and the Book/Scroll switch) fades out and rises 6 px over 240 ms when you scroll down, and comes back over
  240 ms as soon as you scroll up (any upward movement, not only at the top). Reference: `S.scrollread`,
  `media/p/scroll-read.mp4`.
- Opening from the library (`scroll` variant): flight as above to a 300 × 420 book at the top of the sheet;
  1250–1640 it tips back (rotateX 0 → 86°, origin at its top edge) onto the top roller's axis; 1540–1640 the rollers
  appear; 1600–1820 both rollers and the sheet grow from the book's width to full width (scaleX); **1760–2900 the lower
  roller runs from the top roller down and off the bottom of the screen** (inOut), the sheet unrolling behind it; notes
  and the Book/Scroll switch fade in 2450–2900.

## 4. Phone: the cover grows into the page

Reference: `S.phonemorph`. The end state is today's phone reader, unchanged (the new reader's phone surface).

- Tap: the card gives under the finger, scale .97, 380–560 ms.
- **Container transform, 520–1170 ms, cubic-bezier(.35, 0, .15, 1)**: one frame grows from the card's rect to the full
  screen (x, y, w, h each interpolated); corner radius 3 → 0; shadow peaks mid-way (0 14 px 36 px, .45 alpha × sin(πp)).
- Inside the frame, the cover is **redrawn at the frame's size** each frame (`drawCover`, inset style): the painting
  keeps its aspect and the leather border takes the change of shape. Never scale a cover bitmap to the frame.
- The page: the real reader, laid out at full screen size, scaled by frame width / screen width, anchored top-left,
  cut at the frame's foot. So the top bar ("Romeo and Juliet · Prologue", play, t) is there from the start of the
  change, as part of the page.
- **Change from cover to page at p = .50–.68 (about 120 ms), inOut, with the cover fully opaque underneath** until the
  page is fully in. Do not dissolve paper over leather slowly (it passes through grey), and never let the library show
  through the frame.
- The library behind dims to brightness .45 as the frame grows.
- Back to the library: the same in reverse.
- The same transition on an iPad held upright.
- Reduced motion: 200 ms crossfade.

## Acceptance: frame by frame

Record each animation at 30 fps (or slow it to 10% in Chrome DevTools > Animations) and step through it. None of these
may appear in any frame:

1. any page edge above the board (head of the page block);
2. a jump in size, position or colour when the book lands on the table;
3. a side face still visible once the book is flat;
4. the endpaper leaving the left page after the flyleaf turns;
5. a cover stretched or squashed (phone or desktop);
6. on the phone, a grey frame or the library visible through the growing frame;
7. the lower roller in view anywhere but the end of a chapter (after the opening);
8. lost reading position on rotating an iPad or switching Book ↔ Scroll.

Compare against `media/p/*.mp4` frame by frame (same timings).

## Settled (Anders, 16 Dec 2026)

1. Phone held sideways keeps today's behaviour (the margin reader, now named Scroll).
2. The theme called "Book" becomes "Paper".
3. "Whole-book scroll" becomes "Continue into the next chapter".
4. The flyleaf is the title page and the edition choice (Book mode). The phone and an upright iPad keep today's
   phone reader unchanged, including how the edition is chosen there.

## Media (`media/p/`)

`lib-book.mp4` (forest), `lib-book-navy.mp4`, `lib-scroll.mp4`, `scroll-read.mp4`, `scroll-end.mp4`, `phone-open.mp4` (390 × 844 at
1.385), stills `closed-*.jpg`, `endpaper-*.jpg`, `first-*.jpg` for the six leathers, `ipad-up(-today).jpg`,
`ipad-side(-today).jpg`, `phone-today.jpg`, `scroll-reading.jpg`. Desktop videos are 1440 × 900 at .75 (1080 × 676).
