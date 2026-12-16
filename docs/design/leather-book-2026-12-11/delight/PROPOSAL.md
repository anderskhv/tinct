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
   endpaper is seen **once**, on the left beside the title page (flyleaf). Turning the flyleaf takes you straight
   into the book: its back is a clean blank page, so page 1 opens on the right (blank | page 1), with no second marble
   (Anders, 16 Dec; replaces "the endpaper stays on the left"). The endpaper is exactly the size and shape of a page
   (not the whole board), so the blank leaf lands precisely on it and nothing changes size as it settles.
4. **The margin reader is renamed Scroll mode** and drawn as a scroll. The lower roller is seen while the sheet
   unrolls, then keeps rolling off the screen; it comes back only at the end of the chapter.
5. **Phone: the reader itself does not change.** The way in is as rich as the desktop's (Anders, 16 Dec: "the phone
   opening is too boring"): the book lifts to the middle at its own shape, swings open on its spine, and you go into
   the page, which is today's reader. Nothing may stretch the cover or the page. The top bar arrives as part of the page.
6. **iPad upright = the phone reader** (no board, no book), at iPad sizes. **iPad sideways = Book mode** (the leather
   book). This replaces the 4 November 2026 ruling that an upright iPad reads the Margin reader.
7. **Setting names**: "Two-page" becomes **Book**, "Margin" becomes **Scroll**.
8. **The flyleaf carries today's title page, unchanged** (Book mode, first opening). It already holds the edition
   choice; do not redesign it (Anders, 16 Dec: "we already have a page where you select editions today, dont redesign
   that one"). See "The flyleaf" below.
9. **The progress line is no part of any opening.** "14% of scene" under the book (and "page 1 of 2 · 95% of chapter"
   on the phone) does not fade, move or slide with the book. It is hidden during the animation and simply there at
   the end (Anders, 16 Dec).
10. **Every opening lands quiet and on the edition page** (Anders, 16 Dec: "start with the top menu faded out as it
   is when you flip a page on mobile, not selected… and it should also [be] the edition picker page — same for scroll
   reader"). The top bar arrives in its quiet state (title line at half strength, controls away) and comes up in full
   only when reached for or on scrolling up. The phone lands on today's title page (no top bar there, only ←); Scroll
   mode's sheet starts with today's title page above the chapter; Book mode's flyleaf is today's title page.

11. **Original is the default edition** (Anders, 16 Dec 2026; replaces the 25 Sep 2026 default of Modern English).
   New readers read the book's original English text; Compare defaults to Tinct Modern English where the book has
   one. A saved edition always wins. Machine-made originals are never a default. The Bible keeps the Berean Standard
   Bible unless Anders says otherwise. Policy module: `app/src/data/editionDefaults.ts`; also the boot fallback in
   `app/src/lab/readerBoot.ts` and `app/public/lab/library_2/app.js`. On the title page the Original pill is chosen
   and the difficulty shows the original's rating (Romeo and Juliet: Hard, ●●●●○). In Compare, the original is the
   main column.

## Q&A: what changes and what doesn't, against today's new reader (Anders, 16 Dec 2026)

Compared with https://tinct.app/library?newReader=1&sharedReader=1. Where this and an earlier section disagree, this wins.

- **Front matter (Introduction, Structure, People & ideas, The author).** The front-matter pages go, on every surface (phone, Scroll, Book). The title page leads straight to chapter 1. Introduction and Structure become the whole-book Primer, opened from the Primer link. People becomes a new Character gallery, opened from a link between Primer and Summary. The author block and the ideas are dropped. Like Primer and Summary, these open in the same place as today's whole-book Primer, not as pages.
- **The whole-book line.** Set like today's Colossians title page: ⁂ centred on its own line, then “Primer · Character gallery · Summary” in plain italic, widely spaced. No “The whole book” label, nothing link-styled.
- **The back arrow.** No ← on the title page inside the book (Book mode and the Scroll sheet); leaving the book is the top bar's ←. The phone keeps today's ← in its corner.
- **Paging back from chapter 1, page 1 (Book).** The flyleaf turns back over the endpaper, so you see endpaper | title page, as in a real book. It is not today's title page | chapter 1 spread.
- **The quiet top bar on desktop.** Only “← Title · Chapter” shows, faint. The edition menu, play, Aa and t appear when the pointer moves to the top or over the bar, and on keyboard focus. In Scroll, scrolling up brings the whole bar back.
- **Original as default for translated books.** The classic public-domain English translation (original-en, e.g. Butler's Odyssey). Never a non-English text (original-ru etc.), never a machine-made original. Compare defaults to Modern English. Saved editions win. The Bible keeps BSB.
- **Opening from a direct link, refresh or shared URL (Book).** No flight and no library. On a first opening, the closed book lies on a neutral background (the reading room, not the shelf) and the board swings open, then the flyleaf. Returning: straight to your page, no animation. See direct-open.mp4.
- **After the edition is chosen.** Turning the title page leads straight into the book: a clean blank page on the left, page 1 on the right. The marbled endpaper appears once, beside the title page, never again.
- **Page stacks.** The stack of page edges on the left is the pages already read, so on the first page there is none: the board comes right up to the page (and to the marbled endpaper). It grows as you read; the right stack thins the same way towards the end. Today's plate already crops the stacks by reading progress (`app/src/lab/newReader/realism/plateGeometry.ts`, `layout()`), but leaves out at most 70%, so page 1 still shows a stack. Change both cuts to the full stack: `cutL = (L1 - L0) * (1 - p)`, `cutR = (R1 - R0) * p`, and pass the real progress on every surface that draws the plate, the opening included (0 on a first opening). Reference: `plate/book-plate.js` in this folder (Anders, 16 Dec).
- **Author flap.** Not added. Book mode has no author information (Anders, 16 Dec).
- **Compare.** Same opening (flight, board, endpaper, flyleaf). Once open, the Compare spread is laid out exactly as today.
- **The rule under chapter titles.** Removed, on every surface (Book, Scroll, phone, Compare): the title, then Primer · Summary directly under it (Anders, 16 Dec). The one change to the text page.
- **Drop caps.** As today: prose chapter openings have one (Frankenstein's boxed initial); plays and verse (Romeo and Juliet's Prologue) do not. Not a bug.
- **The text page.** Otherwise unchanged: chapter heads, rule, Primer · Summary, hint line, drop caps, folios, type, measure.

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
| 2870– | endpaper (left) and flyleaf (right) at rest: today's title page; waits for the reader (in the video the pointer passes over the pills, then takes the turn tab at 4290) | — |
| turn | the flyleaf turns (the existing 720 ms page turn) | turn `(.36,.02,.2,1)` |
| end of the turn | the blank leaf lands exactly on the endpaper: both are cut to the page's true shape (the same size as every page, the bow by the spine included), so the landed leaf covers the marble to the pixel and the spread is the ordinary one. Nothing fades, nothing grows | — |
| after the turn | blank \| page 1 in the chosen edition (Romeo and Juliet: a clean page \| the Prologue), the ordinary reading spread; **the progress line under the book appears now, at once** (no fade, no slide) | — |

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

**The flyleaf** (`flyleafHTML()`, `media/p/flyleaf.jpg`): **today's title page**: the existing `.nr-tp` block from
`app/src/lab/newReader/opening/NrFrontMatter.tsx` with its styles from `app/src/lab/newReader/opening/styles.css`.
Author, title, the edition pills, difficulty, the whole-book line (⁂ · Primer · Summary) and the account
line keep their component, copy and behaviour (choosing a pill sets the edition exactly as today). Its place changes:
in Book mode, on a first opening, it is the flyleaf's front instead of the left page opposite chapter one; turning it
leaves the endpaper opposite chapter one. Coming back opens at your page with no flyleaf, as today.

**Two changes to the title page (Anders, 16 Dec), on every surface (Book flyleaf, Scroll sheet, phone, iPad):**

1. **The whole-book line is set like today's Colossians title page, and gains Character gallery** (Anders, 16 Dec):
   the ⁂ centred on its own line (about 28 px; 24 px on the phone), and under it "Primer · Character gallery ·
   Summary" in italic, 16 px (phone 15 px), colour #6a6252, with wide gaps round the middle dots (about 1 em each
   side). No "The whole book" label, no underline or ink colour: they are plain text, not link-styled (still
   buttons, with the usual focus ring). It sits lower than today: centred halfway between the difficulty line and
   the top of the account band (Book: moved down about 72 px, the title block keeping its place; phone: the same
   midpoint, "swipe to turn" just under it; Scroll: equal gaps above and below it). Shown whenever the book has a
   whole-book primer or summary, as today.
2. **The account line moves to the foot of the page, on a band**: full width of the page (edge to edge, through the
   page padding), about 92 px tall in Book (72 px on the phone and in Scroll), background rgba(96,74,36,.075) over
   the paper (in dark themes: the paper lightened by the same step), text centred, same copy, size and link colour
   as today. In Book it sits at the page's foot; on the phone just above the folio; in Scroll it runs across the
   sheet under the title block. Other quiet lines that take this slot (offline) use the same band.

**The turn tabs** (`lab-page-prev` / `lab-page-next`; `media/p/turn-tab.mp4`, Anders 16 Dec):

- Placed as production places them today: on the stacked page edges and the board's edge (next at the book's right,
  prev mirrored at the left), 24 × 48 px, dark (rgba(28,26,24,.82), rgba(20,18,16,.96) under the pointer), radius 6
  on the page side, centred on the page height. Never inside the paper.
- **Shown only while a pointer is over the book**: fade in 150 ms on enter, out 150 ms on leave (`pointer: fine` only;
  never on touch). Today they are always shown; that is the bug.
- **Keyboard hides them**: when a key turns the page (→ ← space PageUp PageDown), fade them out and keep them hidden
  until the next `pointermove`. They remain focusable; keyboard focus on one shows it with the focus ring.

**The page itself does not change**, with one exception: the rule under the chapter title is removed everywhere. Book
and Scroll change the frame around the text, never the text. Keep exactly as production sets them today: chapter heads, Primer · Summary under the head, the hint line ("Highlight
any passage…"), drop caps where the book has them (e.g. Frankenstein's boxed initial), speaker names, stage
directions, letter openings, folios, type sizes and measure. The first page after the flyleaf is the chapter's first
page as production renders it now (Romeo and Juliet: the Prologue, which as a play has no drop cap). References:
`media/p/ref-title-frankenstein.jpg` and `media/p/ref-page-frankenstein.jpg` (owner's screenshots of today).

**Endpapers** (`marble()`, `endpaperURL()`): twice domain-warped fbm noise, palette from the binding's top colour:
dark (×.78) → colour → tint (×.55 + 64) → cream → gold vein → cream → tint → colour → dark. The pastedown is laid on
the inside of the board and is seen only on the first spread, beside the title page. The flyleaf's **back** is the
a clean blank page (no folio), so page 1 opens on the right. Never marble. All six leathers: `media/p/endpaper-*.jpg`, `first-*.jpg`.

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

## 4. Phone: the book opens, and you go into the page

Reference: `S.phonemorph` (`media/p/phone-open.mp4`, 390 × 844). The end state is today's phone reader, unchanged
(the new reader's phone surface). All times from the tap.

| ms | what happens | easing |
|---|---|---|
| 380–560 | the card gives under the finger, scale .97 | out |
| 520–1350 | **lift and flight**: the book goes from the card's rect to the middle of the screen at its **own 2:3 shape** (width min(80% W, 66% H × 2/3), centred, 2% H above centre); arc up 22 px · sin(πp); turn `rotateY(−22°·sin(πp))` so you see the fore-edge; scale +3% on lift, +4% · sin(πp); shadow under it grows with the lift | `(.35,0,.15,1)` |
| 520–1300 | the shelf: brightness 1 → .38, blur 0 → 4 px | linear |
| 1450–2450 | **the board swings open** on its spine, toward you, 0 → −180° (perspective 1100 px). At the same time the book glides right and settles back (scale 1 → .92 W / 2 w), so the hinge ends at the screen's centre. The front darkens with the angle (.55 · sin); past 90° the back shows the **marbled endpaper** in the book's leather; while the board stands over the page its shadow falls across it (.5 · sin) | `(.45,0,.25,1)`; glide inOut |
| 2450–2650 | **a small open book**: endpaper \| the title page (the edition picker, with the two changes) | — |
| 2650–3450 | **into the page**: the right page grows to the full screen (x, y, w, h each interpolated); the endpaper, hung from the page's left edge, slides off to the left; the spread's shadow fades | `(.35,0,.15,1)` |
| 3550 | you are on today's title page; its folio ("i") appears, at once. Swiping on shows the Prologue with the top bar faded, as today | — |

- The cover is **redrawn at its size** (`drawCover`, inset style); never scale a cover bitmap to a new shape.
- The page inside is the real reader, laid out at full screen size and scaled evenly (page width / screen width),
  anchored top-left, cut at the page's foot. Its text never stretches; the top bar is part of the page throughout.
- Built as CSS 3D: `.pho` (perspective) > `.bk` (the book's rect, preserve-3d) > `.board` (origin left, `rotateY`) with
  the cover on its front and the marble on its back (`backface-visibility: hidden`), plus the page `.sheet` behind it.
- Back to the library: the same in reverse.
- The same opening on an iPad held upright.
- Reduced motion: 200 ms crossfade.

## Acceptance: frame by frame

Record each animation at 30 fps (or slow it to 10% in Chrome DevTools > Animations) and step through it. None of these
may appear in any frame:

1. any page edge above the board (head of the page block);
2. a jump in size, position or colour when the book lands on the table;
3. a side face still visible once the book is flat;
4. a page stack on the left on the first spread (endpaper | title page, and blank | page 1), or a second marbled page (the endpaper may show only beside the title page), marble showing round the edges of the
   turned blank leaf, or that leaf changing size or brightness in a step as it settles;
5. a cover stretched or squashed (phone or desktop);
6. on the phone, the library visible through the page, or the page's text stretched;
9. the progress line moving or fading with the book (it appears once, at the end);
11. a turn tab inside the paper, shown without a pointer over the book, or shown after a key turned the page;
10. any change to the text page itself: chapter head, rule, Primer · Summary, hint line, drop cap, folio, type size.
7. the lower roller in view anywhere but the end of a chapter (after the opening);
8. lost reading position on rotating an iPad or switching Book ↔ Scroll.

Compare against `media/p/*.mp4` frame by frame (same timings).

## Settled (Anders, 16 Dec 2026)

1. Phone held sideways keeps today's behaviour (the margin reader, now named Scroll).
2. The theme called "Book" becomes "Paper".
3. "Whole-book scroll" becomes "Continue into the next chapter".
5. Original is the default edition (ruling 11).
4. The flyleaf is today's title page, unchanged, with its edition choice (Book mode). The phone and an upright iPad keep today's
   phone reader unchanged, including how the edition is chosen there.

## Handing it to the coder

`CODER-PROMPT.md` is the paste-ready prompt: build order (default edition first, then names, title page and turn tabs,
Book, Scroll, phone), what must not change, and how to prove each step frame by frame.

## Media (`media/p/`)

`lib-book.mp4` (forest), `direct-open.mp4` (direct link: book on the table, no shelf), `turn-tab.mp4`, `lib-book-navy.mp4`, `lib-scroll.mp4`, `scroll-read.mp4`, `scroll-end.mp4`, `phone-open.mp4` (390 × 844 at
1.385), stills `closed-*.jpg`, `endpaper-*.jpg`, `first-*.jpg` for the six leathers, `ipad-up(-today).jpg`,
`ipad-side(-today).jpg`, `phone-today.jpg`, `scroll-reading.jpg`. Desktop videos are 1440 × 900 at .75 (1080 × 676).
