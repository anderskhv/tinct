# Leather book in production: step by step

For the coding agent. This is a design handoff. Building it is a coding task that needs an explicit assignment from Anders, and nothing here authorises a merge or a deploy.

**The goal.** Make the desktop spread and Compare look like `../flat/13-flat-green-on-neutral-ddd8cd.jpg`: the photographed book, with nothing redrawn in CSS. The working reference is `index.html` in this folder. Serve the folder over http (`npx serve .`) and open, for example:

- `index.html?cover=forest&room=ddd8cd&progress=0.35`: the target
- `…&theme=dark&cover=navy`: Dark
- `…&chat=1`: the book beside the chat panel, laid out as production does it. The **Chat** button bottom left animates it.

Every number below was measured on the reference or on Anders's screenshot of the current build (the Bible, Proverbs 29, 2000×1250).

| File | What it is |
|---|---|
| `book-plate.js` | The drawer: `loadPlate(base)` and `drawBook(canvas, plate, opts)`. About 100 lines, no dependencies. Production's `realism/bookPlate.ts` is a port of an older version. |
| `dock.js` | The book beside the chat, as production lays it out: `dockGeometry()`, `stripMoves()` (both pure) and `setDock()`. |
| `plate.json` | Geometry of the images. New keys: `shadowPad` (240) and `stacks` (the leaf columns). |
| `pages-shade.webp`, `board-shade.webp` | Unchanged from before. |
| `shadow-shade.webp` (41 KB) | **New.** The book's own cast shadow, cut from the same photograph: black with alpha, padded 240 px on every side. |
| `covers.json` | **New.** Six leather colours, calibrated against the photograph. |
| `covers/*.jpg`, `covers/sheet.jpg` | The six covers on the real photograph (made by `recolour.py`). |
| `45–53-*.jpg` | The reference rendered with all of this (see *Pictures*). |

---

## 1. What the current build gets wrong

The agents ported the drawer correctly. The colours of the room (#dfd8ca) and the paper (#ece9e1) both match the target. The differences come from what was left out and from other layers still painting over the canvas:

| # | What you see | Cause | Fix (step) |
|---|---|---|---|
| 1 | The board reads as a regular woven pattern, not leather. | `imageSmoothingQuality` is never set, so the canvas samples the shrunk leather with low quality and it aliases into a weave. | 3 |
| 2 | The page stacks are grey mush. | `plateStackScales()` **squeezes** the stack columns (0.62 + 0.46p). Squeezed leaves blur into a grey band. | 4 |
| 3 | The book floats; there is no real shadow. | No cast-shadow layer. Only `.nr-book::after` paints one, and it is weak. | 5 |
| 4 | The gutter is far too dark and too wide. Its fold bottoms out at **119/255** over a band many px wide; in the target, the fold beside the spine stays at **about 200–212**, with only the 1 px spine line itself at about 150–166. | Something besides the plate still paints the fold. | 6 |
| 5 | A pale rim runs between the board and the top of the pages. | Same cause as 4: a leftover layer (an old border, inset shadow or `.nr-cloth` edge). | 6 |
| 6 | The board is #243d30 (cooler and lighter) against the photo's #27372c. | The board colour comes from `cloth.json`, which was picked for flat cloth, not for this leather. | 7 |
| 7 | With chat open, the photo would be squeezed sideways. | `nrBookDock.ts` applies `scaleX(s)` to the page wrap, and the canvas is inside it. The leather edges thin, the grain stretches and the stacks narrow. | 9 |

Two differences between the screenshot and image 13 are **not** bugs. They are owner decisions outside "only the book changes": the picture has more room round the book, and its type is different (bolder serif, black small caps). Leave both alone.

---

## 2. Port the drawer (steps 1–6)

**Re-copy if you ported before 15 Dec, evening.** The three layers and `plate.json` were rebuilt twice on 15 Dec:

- *Late afternoon:* the leather's edge is anti-aliased and straightened (it was 1 px stairs that read as a jagged, dashed rim on a light room), and the pale seam between the pages and the board is filled with leather.
- *Evening:* the board's light is redrawn. The photo's own light on the leather carried the felt and the book's shadow into it: a dark block under the spine's foot, dark patches in the head's dip, grey blotches along the rim. The board now keeps only the leather's grain from the photo, laid on an even light measured from the photo by distance from the edge (bright head, dark foot, as before). Nothing of what the book lay on is left, so it sits on any room. The grey leaf lines in the page stacks are also lighter (about half their depth).

- *Later that evening (Anders's second look):* the shadow is drawn from the board's outline instead of the squeezed photo (step 5), so there is no square corner, no grey band and no line round the book. The reference's top bar is now the room itself, with no band and no rule under it: production's bar above the book should match (no colour change and no hairline between bar and room).

- *Anders's third look (on Antigravity's port):* (a) more shade on the room, still sharp: a third, faint wide shadow layer (step 5). (b) The left page stack was indistinct next to the right. The photo lit the left fore-edge and shaded the right, so the left leaves differed from the paper by only ~5%, against 8–15% on the right. The left stack is now the right one mirrored (`plate.json` stacks.left is [30, 60]). Note that at 7% through, the left stack is cropped to about a third of its leaves on purpose (progress).

Copy `pages-shade.webp`, `board-shade.webp` and `plate.json` again, and port step 5's new shadow block and the `room` option from `book-plate.js`. The geometry is unchanged.

**Step 1. Copy the files.** Copy `shadow-shade.webp`, `plate.json` and `covers.json` into `app/src/lab/newReader/realism/`, replacing `plate.json`. The new `plate.json` only *adds* keys, so the existing geometry is unchanged.

**Step 2. Load the shadow.** Have `loadBookPlate()` also load `shadow-shade.webp`, cached like the others. Keep `normalizePagesShade()` and `PAGES_SHADE_GAIN = 1.026`: they are correct. The reference leaves them out, so its paper reads about 2.5% darker than the token.

**Step 3. Smooth sampling.** Before **every** `drawImage` of the plate, on every context including the offscreen ones, set:

```ts
ctx.imageSmoothingEnabled = true
ctx.imageSmoothingQuality = 'high'
```

This step alone fixes item 1.

**Step 4. Stacks by cropping, not squeezing.** Delete `plateStackScales()` and its test. Show progress the way `book-plate.js` does: leave leaves *out* of the stack columns and move the board in by their width. Copy these parts of `drawBook` exactly:

- the `cutL` / `cutR` lines: at most 70% of a stack goes, none if there is no progress;
- `Lx`, `Rx`, `l2`, `r3`;
- the eight-entry `columns` table.

The page edges stay where the app puts them. Each half has one stretched run, the plain page middle. Production already quantises progress to steps of 1/50 for the redraw key; keep that, and keep the 650 ms wait after a page turn.

**Step 5. The cast shadow.** Port the shadow block at the top of `drawBook`'s draw order. The order is shadow, then board (overlay), then pages (multiply). **Changed 15 Dec, evening:** with `shadowReach` set (always, in the app), the shadow is no longer the photo's shadow squeezed into a few px. That made a flat grey band along the sides, a square end at the corners and a faint box round the book. It is now drawn from the board's own outline: the board's shape is drawn off-canvas three times with canvas `shadowBlur`/`shadowOffsetY` (a close contact shadow, a wider soft one and a faint wide shade), and only the shadows land on the canvas. They follow the rounded corners exactly and fade evenly. `shadow-shade.webp` and `paint`'s `pad` handling are only needed for the photo's full shadow (no `shadowReach`), so you may leave them out.

- **`shadowReach` decides how far the shadow runs.** In the photograph it runs about 140 px under the foot. In the app, the line under the book (the foot line) stands 14 px under the pages, and its letters must stay on clean room colour. Work the reach out from the geometry, the way `index.html` does:
  ```ts
  const [, gy0, , gy1] = geo.pages
  const boardFoot = (geo.size[1] - gy1) / (gy1 - gy0) * pageBox.h    // board below the pages, ≈ 11 px at h 792
  const shadowReach = Math.max(4, FOOT_GAP + 3 - boardFoot - 2)       // FOOT_GAP = 14 → ≈ 4 px
  ```
  On the current H − 108 book that is about 4 px: a tight contact shadow. The value of 22 I gave earlier only fits the old H − 145 book, so don't use it.
- **Port the three blur layers exactly:** `[blur, offsetY, alpha]` = `[r·.45, r·.18, .5]` (contact), `[r·1.1, r·.45, .28]` and `[r·4, r·.5, .16]` (a faint wide shade on the room), with `r = shadowReach × dpr`. The first two keep the edge sharp, and the third gives the room a little shade round the whole book. It is too faint to touch the foot line's contrast: the room behind its letters measures the same as open room. If you ported the downscale-then-upscale softening (`k = …`), remove it: it is what made the grey band.
- **Tint the shadow with the room (`room` option, new 15 Dec).** A black shadow on a warm room reads grey. `drawBook` now paints the shadow in the room's own colour, deepened (`shadowColour()`: each channel to the 6th power, halved; #e4ddcd → rgb(55,44,30)). Pass the room colour behind the book, e.g. `getComputedStyle(document.body).backgroundColor`. Where the room is a gradient (Dark), that reads as transparent and the shadow stays near black, which is right there.
- **Canvas margin.** It must be at least the board overhang (about 18 px) + 2 × reach. `PLATE_PAD = 60` is enough with the reach above. Only raise it (to 160, with CSS −160/+320) if Anders wants the photograph's full shadow.
- **Nothing may clip the canvas.** Check every ancestor of `.nr-book-plate` for `overflow: hidden` / `clip` and for `contain: paint`.
- **Remove `.nr-book::after`** (the old table shadow) once `data-nr-plate="ready"`, so there aren't two shadows.

**Step 6. Find what still paints the fold and the rim** (items 4 and 5):

1. Open the spread at 1440×900 and in DevTools set `.nr-book-plate { visibility: hidden }`. Whatever still shows a gutter or a rim is the culprit.
2. Toggle `display: none` on the candidates until both are gone: `.nr-page-shade`, `.nr-block`, `.nr-cloth`, `.nr-page` backgrounds and box-shadows, `.lab-book-columns::after`, any `::before`/`::after` on `.lab-page-wrap`, and the leaf-turn layer at rest.
3. Hide it under `.nr-book[data-nr-plate="ready"]`, next to the existing rules in `realism/styles.css` around lines 436–505.
4. Check, with the canvas visible, in the Book theme at 1440×900: the 1 px spine line is about 150–166/255 (it varies down the page), and the fold on either side of it about 200–218. Anything darker than about 190 wider than 2 px means a second painter is still there. (Measured on `45-book-forest-1440.jpg`: spine 151 at mid-height, fold 201–213.)

**Step 6b. Keep the page-turn tabs off the leather.** The plate's board stands outside the page box, unlike the old CSS book: about `0.0224 × h` on the left and `0.025 × h` on the right (≈ 18 and 20 px at h 792). Today's tabs at `--nr-book-x − 17px` therefore sit on the board and the right stack. Place each tab so its inner edge stands at least 6 px outside the leather: left tab's right edge ≤ `--nr-book-x − 0.0224·h − 6px`, mirrored on the right. When chat is open, the right tab has no room between the book and the panel (28 px gap, 20 px of board), so stand it on the panel's left edge instead of on the book.

---

## 3. Cover colours (step 7)

`covers.json` has six leathers. Each one is calibrated so the side boards show exactly the chosen colour; **Forest** is the photograph's own leather.

| id | Name | top | bottom |
|---|---|---|---|
| forest | Forest green | #2a3a2f | #233127 |
| oxblood | Oxblood | #4e1d1c | #3c1615 |
| navy | Navy | #1f2b45 | #172036 |
| cognac | Cognac | #6a4024 | #52311c |
| black | Black | #252423 | #1a1918 |
| plum | Plum | #3e2438 | #2e1a2a |

`top` and `bottom` go to `coverTop` and `coverBottom`; the drawer lays a top-to-bottom gradient. See `covers/sheet.jpg` for all six on the real book.

**Decided 15 Dec (Anders): each book takes the nearest of the six.** `cover-map.json` maps every book id in `cloth.json` to a leather id (128 books: Cognac 40, Forest 36, Black 30, Plum 10, Navy 7, Oxblood 5). `map-covers.py` built it: CIELAB distance from the mean of each book's cloth top and bottom to each leather's, with lightness at half weight, because the cloth colours are lighter than the leathers and the hue is what identifies the book. Copy `cover-map.json` into `realism/`. Look the book up there and pass that leather's `top`/`bottom` from `covers.json`. A book missing from the map (newly added) falls back to its nearest leather computed the same way at runtime, and `map-covers.py` should be re-run when books are added. `cloth.json` stays as the source of each book's colour, but is no longer drawn directly.

**Dark has no board (Anders, 15 Dec: the 14 Dec boardless Dark stands).** Call `drawBook` with `board: false` in Dark. The shadow is then cast by the pages' outline, not the board's. Covers don't show in Dark.

Item 6 explains why: `cloth.json` colours read lighter on this leather than on cloth.

---

## 4. A taller book (step 8)

The book's height is **one number**, `--nr-book-h` in `core/styles.css`, which is H − 108 since the 14 Dec ruling. Its top is `--nr-book-y: 66px`. Everything else follows it:

- the page margins, running heads and folios, which already clamp on `--nr-book-h`;
- the plate, because `drawBook` scales by `pageBox.h`, so the board, stacks, gutter and grain keep their true proportions at any height;
- the shadow reach, through the formula in step 5. **Recompute it whenever the height or the foot line moves.**

To make the book taller:

1. Lower the 108 in `--nr-book-h: calc(100vh - 108px)` and the `--nr-book-y` above it. Preview with `index.html?band=90`, and so on.
2. Keep these minimums:
   - above the pages: the bar (56) + 10. The board's head stands about 6 px above the pages, so 10 leaves 4 px of room under the bar.
   - below the pages: about 42. That is the board's foot (≈ 11) + shadow (≈ 4) + the foot line's 18 px box + 9.
3. Going taller than H − 108 therefore means moving or hiding the foot line (about 30 px), or a thinner bar. Both are Anders's call.
4. Keep the book centred horizontally (`--nr-book-x`) and the width rule `min(1712px, 100vw − 128px)`. The nine-slice stretches only the plain page middle, so any aspect from about 1.3 to 1.9 looks right.

After changing the height: redraw happens by itself (the ResizeObserver on `.nr-book`). Check the foot line's contrast (≥ 4.5:1) and that the board doesn't touch the bar.

---

## 5. The book beside the chat panel (step 9)

**What it should look like.** Exactly as production does it today: the screenshot Anders approved on 15 Dec, and DESIGN-RULES 10.4a.

- Chat slides in at the window's right: 280 px wide, under the bar, in the bar's own colour, over 500 ms on `cubic-bezier(.22,.8,.24,1)`.
- In the same 500 ms the book **keeps its full height and gets narrower**, so its left page edge stands 28 px from the window.
- The text keeps production's stand-in lines. They don't change.

**The only change is the photograph.** Today it sits inside the squeezed wrap, so it gets squeezed too: the leather edges thin, the grain stretches and the stacks narrow. It must narrow the way the drawer itself narrows a book instead, with the board, stacks, margins and gutter at their true size and only the plain middle of each page narrower.

See:
- `49`–`51` and `54` (the 2× version) for the open book;
- `53-chat-transition-strip.jpg` for closed → mid-way → open.

The reference does all of this: `index.html?chat=1`, and the **Chat** button for the motion.

**How: five strips while it moves, one redraw when it stops.** These steps live in `core/nrBookDock.ts` and `core/NrSpreadBook.tsx`.

1. **Take the canvas out of the squeeze.** `.nr-book-plate` must not inherit the wrap's `scaleX`. Either move the canvas out of the page wrap into a sibling layer at the same place, or undo the squeeze on it with `transform: scaleX(1/s)` about the wrap's origin. Moving it is cleaner.
2. **Get the strip edges.** Port `plateStrips()` from `book-plate.js`. It shares one `layout()` with `drawBook`, so its numbers match the drawing to the device pixel; keep it that way. It returns four x's that cut the plate into five strips: left edge (board, stack, margin) | left page middle | gutter | right page middle | right edge.
3. **On open or close,** do what `setDock()` in `dock.js` does:
   1. Copy each strip of the canvas into its own small canvas: five `drawImage`s, a few ms.
   2. Put the strips exactly where the canvas was, and hide the canvas.
   3. Give each strip `transform: translateX(…) scaleX(…)` to the place where the new drawing will put it (`stripMoves()` is the pure function; port it and its test). The two page middles stretch; the other three only move.
   4. Use the same 500 ms and curve as the panel and the text.

   The motion is then transforms only, on the compositor. On the reference at 1440×900, every frame of the 500 ms took ≤ 16.8 ms, opening and closing.
4. **Avoid seams.** The page-middle strips overlap their neighbours by 2 px, but only across the rows where the book is opaque. In the shadow above and below the book the strips only meet. Where they overlapped there, the see-through shadow was laid twice and drew a dark tick.
5. **When it stops, redraw once in idle time and swap in the same task.** After `transitionend`, in `requestIdleCallback` (300 ms timeout):
   1. Redraw the canvas with `pageBox` = the docked page box (same height, width × s, left moved by dx).
   2. Show the canvas.
   3. Remove the strips.

   The redraw is the one heavy step: about 100 ms in software Chromium. It must never share a frame with the motion. The swap is invisible: strips and redraw differ by ≤ 1 level on 99% of pixels, the rest being single leather-edge pixels where the grain was sampled once instead of twice. Add `s` and `dx` to the draw key in `NrSpreadBook.tsx`. They are already published as `--nr-dock-s` and `--nr-dock-dx`, and the MutationObserver watches the root's `style`.
6. **Measure from the resting box.** The ResizeObserver sees no change while docked (transforms don't fire it), so read `--nr-dock-s` and `--nr-dock-dx` and pass the docked `pageBox` to the drawer yourself.
7. **Edge cases:**
   - **Window resize while docked:** dock again with no motion, which redraws at once.
   - **Reduced motion:** no strips; redraw at once.
   - **A new dock while one is running:** drop the old strips and start from what the canvas shows. The reference keeps `state.drawn` for this.
   - **Page turn while docked:** the leaf turns over the docked plate, and the 650 ms progress-redraw wait still applies.
8. **The rest stays as production has it:** the stand-in lines, the arrows, and the foot line staying centred under the book.

The gap stays 28 as in production. The board and its shadow stand about 15 px outside the page box, so the leather ends about 20 px from the panel, as in Anders's screenshot.

## 6. Checks before you call it done (step 10)

1. **Pictures.** Book, Light, White and Dark at 1280×800, 1440×900 and 1920×1080, next to `45`–`51` here. The leather must read as leather at 100% zoom (no weave), the stacks as separate leaves, the gutter as in step 6's check (spine line ≈ 150–166, fold ≈ 200–218 in Book), and the page-turn tabs clear of the leather (step 6b).
2. **Rule 2.10.** Under the text columns the paper must stay within ±2% of `--nr-paper`. Measure the 1st and 99th percentile of luminance across a text-free strip.
3. **Foot line.** It must reach ≥ 4.5:1 on the room, and the room behind it must equal the open room. Sample the row behind the letters: the reference gives L .689 for both.
4. **Frame timing.**
   - Page turn: every frame ≤ 16.8 ms, and no plate redraw inside the 600 ms.
   - Chat open and close: every frame ≤ 16.8 ms over the 500 ms, and exactly one redraw afterwards.
   - The strip-to-redraw swap: freeze the idle callback, screenshot, run it, screenshot again; 99% of pixels must be within 1 level.
   - Use a `requestAnimationFrame` delta logger: record each frame's time from the click, and list the frames over 20 ms.
5. **Reading place.** Before and after docking, the first word of every line and the highlighted ranges must be identical (rules on position: CLAUDE.md invariants). The dock's text handling is production's own; this change touches only the plate.
6. `npm test`, then `npm run build`, then the build with only committed files.

---

## Pictures

| File | What |
|---|---|
| `45-book-forest-1440.jpg` | Book theme on #ddd8cd, Forest, 35% through. |
| `46-dark-navy-1440.jpg` | Dark: no board, dark paper and stacks. |
| `47-book-oxblood-late-1440.jpg` | 92% through: left stack full, right stack thin. |
| `48-light-cognac-1280.jpg` | Light, Cognac, 1280×800. |
| `49-chat-book-forest-1440.jpg` | Chat open, Book. |
| `50-chat-dark-navy-1440.jpg` | Chat open, Dark (no board). |
| `51-chat-white-plum-1920.jpg` | Chat open, White, 1920×1080. |
| `53-chat-transition-strip.jpg` | Closed → mid-way (230 ms) → open. |
| `54-chat-book-forest-1440-2x.jpg` | Chat open, Book, at 2× for close inspection. |
| `covers/sheet.jpg` | The six covers on the photograph. |

`40`–`44` are from before the shadow layer and are kept for the record.

---

## Paste-ready prompt

> Make the desktop spread and Compare look like `docs/design/leather-book-2026-12-11/flat/13-flat-green-on-neutral-ddd8cd.jpg`. Follow `docs/design/leather-book-2026-12-11/plate/STEPS.md` in order: steps 1–6 port the updated `book-plate.js` into `realism/bookPlate.ts` (the three-layer shadow from the board's outline with computed `shadowReach` and the `room` tint, `imageSmoothingQuality = 'high'` everywhere, stacks by cropping instead of `plateStackScales`, keep `PAGES_SHADE_GAIN`), then find and hide whatever still paints the dark gutter and the pale rim over the canvas. Serve `plate/` and compare against `index.html?cover=forest&room=ddd8cd&progress=0.35` side by side at 1280, 1440 and 1920. Step 9 keeps production's chat dock and only stops the photo being squeezed: five strips moved by transforms during the 500 ms, one redraw in idle time when it stops. Covers follow step 7 (nearest of six, `cover-map.json`); Dark has no board. Do not change the book's height (step 8) until Anders has answered that step's question. Pass every check in section 6 before reporting done. Design only changes the book; nothing else in the reader moves.
