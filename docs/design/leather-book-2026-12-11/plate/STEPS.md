# Leather book in production: step by step

For the coding agent. This is a design handoff. Building it is a coding task that needs an explicit assignment from Anders, and nothing here authorises a merge or a deploy.

**The goal.** Make the desktop spread and Compare look like `../flat/13-flat-green-on-neutral-ddd8cd.jpg`: the photographed book, with nothing redrawn in CSS. The working reference is `index.html` in this folder. Serve the folder over http (`npx serve .`) and open, for example:

- `index.html?cover=forest&room=ddd8cd&progress=0.35`: the target
- `…&theme=dark&cover=navy`: Dark
- `…&chat=1`: the book beside the chat panel. The **Chat** button bottom left animates it.

Every number below was measured on the reference or on Anders's screenshot of the current build (the Bible, Proverbs 29, 2000×1250).

| File | What it is |
|---|---|
| `book-plate.js` | The drawer: `loadPlate(base)` and `drawBook(canvas, plate, opts)`. About 100 lines, no dependencies. Production's `realism/bookPlate.ts` is a port of an older version. |
| `dock.js` | The book beside the chat: `dockGeometry()` (pure) and `setDock()`. |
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
| 4 | The gutter is far too dark and too wide. At its darkest it is **119/255**, against **206** in the target, and the dark band is several times wider. | Something besides the plate still paints the fold. The plate's own gutter reaches only 206. | 6 |
| 5 | A pale rim runs between the board and the top of the pages. | Same cause as 4: a leftover layer (an old border, inset shadow or `.nr-cloth` edge). | 6 |
| 6 | The board is #243d30 (cooler and lighter) against the photo's #27372c. | The board colour comes from `cloth.json`, which was picked for flat cloth, not for this leather. | 7 |
| 7 | The chat dock squeezes the photo sideways. | `nrBookDock.ts` applies `scaleX(s)` to the page wrap, and the canvas is inside it. The leather edges thin, the grain stretches and the stacks narrow. | 9 |

Two differences between the screenshot and image 13 are **not** bugs. They are owner decisions outside "only the book changes": the picture has more room round the book, and its type is different (bolder serif, black small caps). Leave both alone.

---

## 2. Port the drawer (steps 1–6)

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

**Step 5. The cast shadow.** Port `paint(ctx, img, pad)` with its `pad` handling, and the shadow block at the top of the draw order. The order is shadow, then board (overlay), then pages (multiply).

- **`shadowReach` decides how far the shadow runs.** In the photograph it runs about 140 px under the foot. In the app, the line under the book (the foot line) stands 14 px under the pages, and its letters must stay on clean room colour. Work the reach out from the geometry, the way `index.html` does:
  ```ts
  const [, gy0, , gy1] = geo.pages
  const boardFoot = (geo.size[1] - gy1) / (gy1 - gy0) * pageBox.h    // board below the pages, ≈ 11 px at h 792
  const shadowReach = Math.max(4, FOOT_GAP + 3 - boardFoot - 2)       // FOOT_GAP = 14 → ≈ 4 px
  ```
  On the current H − 108 book that is about 4 px: a tight contact shadow. The value of 22 I gave earlier only fits the old H − 145 book, so don't use it.
- **Soften the squeezed shadow.** Port the downscale-then-upscale block (`k = …`) as well. Without it, a shadow squeezed into a few px stops in a hard edge that reads as a faint box round the book.
- **Canvas margin.** It must be at least the board overhang (about 18 px) + reach + 2k. `PLATE_PAD = 60` is enough with the reach above. Only raise it (to 160, with CSS −160/+320) if Anders wants the photograph's full shadow.
- **Nothing may clip the canvas.** Check every ancestor of `.nr-book-plate` for `overflow: hidden` / `clip` and for `contain: paint`.
- **Remove `.nr-book::after`** (the old table shadow) once `data-nr-plate="ready"`, so there aren't two shadows.

**Step 6. Find what still paints the fold and the rim** (items 4 and 5):

1. Open the spread at 1440×900 and in DevTools set `.nr-book-plate { visibility: hidden }`. Whatever still shows a gutter or a rim is the culprit.
2. Toggle `display: none` on the candidates until both are gone: `.nr-page-shade`, `.nr-block`, `.nr-cloth`, `.nr-page` backgrounds and box-shadows, `.lab-book-columns::after`, any `::before`/`::after` on `.lab-page-wrap`, and the leaf-turn layer at rest.
3. Hide it under `.nr-book[data-nr-plate="ready"]`, next to the existing rules in `realism/styles.css` around lines 436–505.
4. Check: with the canvas visible, the gutter's darkest column should measure about 206/255 in the Book theme.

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

`top` and `bottom` go to `coverTop` and `coverBottom`; the drawer lays a top-to-bottom gradient. In Dark, deepen both to 60% (multiply each channel by .6), as `index.html` does. See `covers/sheet.jpg` for all six on the real book.

How covers map to books is Anders's decision. There are three options:

- (a) map each book's `cloth.json` colour to the nearest of the six;
- (b) a reader setting;
- (c) a fixed per-book palette.

Until he decides, keep `cloth.json` and change nothing here. Item 6 is only a calibration note: `cloth.json` colours read lighter on this leather than on cloth.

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

**What it should do.** Chat slides in from the right: 280 px wide, under the bar, over 500 ms on `cubic-bezier(.22,.8,.24,1)`, as today. In the same 500 ms the whole book **shrinks uniformly and slides left** into the room that is left. Closing runs it back. See `53-chat-transition-strip.jpg` (closed, mid-way, open) and `49`–`51`.

**Why uniform, not sideways.** The book is a photograph. A sideways squeeze thins the leather edges, stretches the grain, narrows the stacks and makes the letters thin, which is why the current dock needs stand-in text lines. A uniform `scale(s)` is one compositor transform, and it keeps all of this intact:

- no page, line or reading place moves, because nothing is laid out again;
- selection, highlights and clicks work unchanged;
- it runs at full frame rate. Measured on the reference at 1440×900: **every frame during the 500 ms ≤ 16.8 ms, opening and closing.**

**The scale at common window sizes** (gap 44 px from the page box to the window edge and to the panel):

| Window | s | Book height when docked |
|---|---|---|
| 1280×800 | .79 | 548 px |
| 1440×900 | .82 | 647 px |
| 1920×1080 | .91 | 881 px |
| ≥ 2080 wide | 1 | unchanged |

At 1440 the text goes from 21.45 to about 17.5 px.

**Owner decision.** `DESIGN-RULES.md` 10.4a (11 Dec) has the book keep its full height while chat is open. Uniform scaling makes it shorter, as the table shows. Ask Anders before building it. If he wants full height kept, see *Keeping today's sideways dock* below.

How to build it in `core/nrBookDock.ts`:

1. **Geometry.** Replace `nrDockGeometry()` with the formula in `dock.js` → `dockGeometry()`:
   ```ts
   const room = windowW - panel - 2 * gap              // panel 280, gap 44 (measured from the page box)
   const s = Math.max(.6, Math.min(1, room / box.w))
   const left = (windowW - panel - box.w * s) / 2      // centred in the room left of the panel
   const top = box.top + (box.h - box.h * s) / 2       // keeps its middle line: equal room above and below
   return { s, dx: left - box.left, dy: top - box.top }
   ```
   Gap 44, not 28: the board, stacks and shadow stand about 15 px outside the page box, so 28 leaves the leather almost touching the panel. Update `nrBookDock.test.ts` to the new formula.
2. **Transform.** Set `transform-origin: 0 0; transform: translate(dx, dy) scale(s)` on the page wrap (`[data-testid="lab-page-wrap"][data-nr-surface="spread"]`). It holds `.nr-book` (canvas and pages), the text and the leaf-turn layer. Use the same duration and curve as the panel.
3. **Delete the sideways machinery.** That means the stand-in lines (`.nr-dock-line`), the transparent-text fill, and the per-element upright squeezes of running heads, folios, initials and figures. A uniform scale keeps glyphs and pictures in shape by itself. Then grep `src/` for every removed name (CLAUDE.md: grep after deletion), including `NrLeafTurn`, which copies the stand-ins.
4. **The foot line and the arrows move but do not scale.** Translate the foot line so it stays centred under the book and the same distance under its foot (`setDock` shows the two numbers). Keep the existing arrow placement: previous in the room at the left, next in the room between the book and the panel.
5. **Only during the motion,** set `will-change: transform`, and remove it on `transitionend`, so the text re-rasterises sharp at rest.
6. **Redraw the plate once, at rest, in idle time.** Transforms don't fire the ResizeObserver, so nothing redraws during the motion; keep it that way.
   - After `transitionend`, in `requestIdleCallback` (with a 300 ms timeout), redraw with `dpr = devicePixelRatio × s`. The canvas then has one backing pixel per screen pixel at the docked size.
   - Add `s` to the draw key in `NrSpreadBook.tsx`. A simple route is to publish it as `--nr-dock-s` on the root, which the MutationObserver already watches through `style`.
   - That redraw is the one heavy step: about 100 ms in software Chromium. It must never share a frame with the motion.
7. **Window resize while docked:** recompute and apply with no transition. **Reduced motion:** jump to the end state.
8. **Things that measure positions.** `getBoundingClientRect()` returns the transformed box, so popovers placed from it are right. Code that adds `offsetLeft`/`offsetTop` or `clientX` without the scale will be off by `s`; grep the highlight menu, the selection handles and the tap-a-word lookup.
9. **Page turns while docked** happen inside the wrap at the docked size, with no extra work. Keep the 650 ms progress-redraw wait.

**Keeping today's sideways dock (if Anders keeps 10.4a).** Take the canvas **out** of the squeezed wrap and redraw it at the docked width. The nine-slice keeps the edges true and narrows only the page middles. Don't redraw per frame:

- before the motion, pre-draw the docked plate on a second canvas and crossfade the two over the 500 ms (both are only opacity);
- or snap the plate at the start and let the text squeeze catch up.

This is noticeably more work than the uniform scale and still needs the stand-in lines.

---

## 6. Checks before you call it done (step 10)

1. **Pictures.** Book, Light, White and Dark at 1280×800, 1440×900 and 1920×1080, next to `45`–`51` here. The leather must read as leather at 100% zoom (no weave), the stacks as separate leaves, and the gutter's darkest column about 206/255 in Book.
2. **Rule 2.10.** Under the text columns the paper must stay within ±2% of `--nr-paper`. Measure the 1st and 99th percentile of luminance across a text-free strip.
3. **Foot line.** It must reach ≥ 4.5:1 on the room, and the room behind it must equal the open room. Sample the row behind the letters: the reference gives L .689 for both.
4. **Frame timing.**
   - Page turn: every frame ≤ 16.8 ms, and no plate redraw inside the 600 ms.
   - Chat open and close: every frame ≤ 16.8 ms over the 500 ms, and exactly one redraw afterwards.
   - Use a `requestAnimationFrame` delta logger: record each frame's time from the click, and list the frames over 20 ms.
5. **Reading place.** Before and after docking, the first word of every line and the highlighted ranges must be identical (rules on position: CLAUDE.md invariants).
6. `npm test`, then `npm run build`, then the build with only committed files.

---

## Pictures

| File | What |
|---|---|
| `45-book-forest-1440.jpg` | Book theme on #ddd8cd, Forest, 35% through. |
| `46-dark-navy-1440.jpg` | Dark, Navy deepened ×.6. |
| `47-book-oxblood-late-1440.jpg` | 92% through: left stack full, right stack thin. |
| `48-light-cognac-1280.jpg` | Light, Cognac, 1280×800. |
| `49-chat-book-forest-1440.jpg` | Chat open, Book. |
| `50-chat-dark-navy-1440.jpg` | Chat open, Dark. |
| `51-chat-white-plum-1920.jpg` | Chat open, White, 1920×1080. |
| `53-chat-transition-strip.jpg` | Closed → mid-way (230 ms) → open. |
| `covers/sheet.jpg` | The six covers on the photograph. |

`40`–`44` are from before the shadow layer and are kept for the record.

---

## Paste-ready prompt

> Make the desktop spread and Compare look like `docs/design/leather-book-2026-12-11/flat/13-flat-green-on-neutral-ddd8cd.jpg`. Follow `docs/design/leather-book-2026-12-11/plate/STEPS.md` in order: steps 1–6 port the updated `book-plate.js` into `realism/bookPlate.ts` (shadow layer with computed `shadowReach` and softening, `imageSmoothingQuality = 'high'` everywhere, stacks by cropping instead of `plateStackScales`, keep `PAGES_SHADE_GAIN`), then find and hide whatever still paints the dark gutter and the pale rim over the canvas. Serve `plate/` and compare against `index.html?cover=forest&room=ddd8cd&progress=0.35` side by side at 1280, 1440 and 1920. Do not change cover colours (step 7), the book's height (step 8) or the chat dock (step 9) until Anders has answered the questions in those steps. Pass every check in section 6 before reporting done. Design only changes the book; nothing else in the reader moves.
