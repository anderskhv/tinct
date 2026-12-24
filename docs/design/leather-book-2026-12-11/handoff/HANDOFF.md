# Leather book: implementation handoff (desktop)

**Status.** On 11 Dec 2026 the owner (Anders) approved this as the **default look of the book**. Building it is a separate coding task. It needs an explicit assignment from Anders (CLAUDE.md: a design handoff does not authorise code, merge or deploy).

> **15 Dec 2026: start with [`../plate/STEPS.md`](../plate/STEPS.md).** It has the numbered steps, what the current build gets wrong (measured), six cover colours, a taller book and the book beside the chat panel. Where it differs from the text below, STEPS.md wins: there is now a shadow layer (no CSS `drop-shadow`), and the stacks show progress by cropping.

## How to build it: draw the photograph, don't imitate it (added 14 Dec 2026)

**The spread and Compare should not be rebuilt from CSS gradients.** Draw the photographed book itself under the text, with the working reference in [`../plate/`](../plate/). Open `../plate/index.html` over http (for example `npx serve ..`), resize the window, and switch theme and cover.

| File | What |
|---|---|
| `../plate/pages-shade.webp` (84 KB) | The photographed page block (pages, page stacks, gutter, the head's dip), greyscale + alpha. A multiply map: white = the theme's `--nr-paper` unchanged. Under the text only the grain is left: ±1.8%, within 2.10. |
| `../plate/board-shade.webp` (81 KB) | The photographed leather board, greyscale + alpha. An overlay map: 128 = the book's cover colour unchanged. |
| `../plate/plate.json` | Where the board, the page block and the spine lie in those images, and the nine-slice insets. |
| `../plate/book-plate.js` | About 60 lines, no dependencies. `drawBook(canvas, plate, { pageBox, paper, coverTop, coverBottom })` draws the book into a `<canvas>` that lies under the pages' DOM text. |
| `../plate/build-plate.py` | Rebuilds the three files above from `../flat/photos/green-2.jpg`. |

How it works:
- Colour isn't baked into the images. The board takes `--nr-book-cloth-top/-bottom` (deepened in Dark) and the pages take the theme's paper, so one pair of images serves all 128 books and every theme but e-ink.
- Each half of the book is drawn as a nine-slice. The board edges, page stacks, gutter and head dip keep their true size, and only the flat middle of each page stretches. That is why it holds at 1280×800, 1440×900 and 1920×1080 (images 40–44).
- The text is never on the canvas. The canvas sits under `.nr-page`, so the text layer, its colour and its positions are exactly as today.
- Redraw only on resize, theme change or book change, after `data-nr-settled`. Until then today's plain book shows.
- The shadow is a CSS `drop-shadow` on the canvas, lighter in the light themes and deeper in Dark.

In the app, the canvas replaces what `realism/styles.css` draws for the spread and Compare: board, stacks, fold and shadows. The page elements' own backgrounds become transparent where the canvas shows paper. The margin reader and the turning leaf keep the tile approach below (`leather-grain.webp`, `paper-grain.webp`), because a scrolling column and a moving leaf aren't a fixed plate. The opening scene can call the same `drawBook`.

One difference to know: the photograph's page stacks have a fixed thickness. Today's stacks grow and shrink with reading progress (`--nr-book-progress`). If that should be kept, vary the outer inset with progress; ask Anders.

![Book theme, 1440×900](../plate/40-plate-book-1440.jpg)
![Dark, 1440×900](../plate/41-plate-dark-1440.jpg)

## The one rule

**Only the physical book changes.** It gets photographed materials: leather boards, paper with a real grain, and pages that turn on the same paper. Everything else stays exactly as production has it today:

- the room around the book, in every theme (DESIGN-RULES 3.2, 3.4, 9.2a);
- the top bar, the page arrows, the progress line, the audio ribbon, every panel, card and menu;
- the margin notes column;
- type, text colours, the measure, the book's size and position (5.2), and every line break;
- the motion timings: page turn 600 ms on the spread and in Compare (M-06), the margin reader's single native scroll (M-08), reduced motion;
- all reader logic: position, sync and the reading-position invariants. No `.ts`/`.tsx` change should be needed.

The test is a pixel diff. Outside the book's own surfaces (board, page stacks, paper, turning leaf, the margin sheet's border and paper), a before/after screenshot must be identical. Every glyph must sit on the same pixel.

## Scope

| In | Out (unchanged) |
|---|---|
| Desktop two-page spread | Phone, upright and sideways |
| Desktop Compare (same book, two pages) | Tablet, upright and lying flat |
| Desktop margin reader (its sheet and border) | Library, landing, every other screen |
| The desktop opening scene, where it draws this book (15.1): same materials, same motion | |

Gate the new look on the desktop layouts (`data-nr-layout`), so the phone and tablet frames stay pixel-identical.

## Look per theme

The leather always takes **the book's own cover colour**: `--nr-book-cloth-top` / `--nr-book-cloth-bottom`, from `app/src/lab/newReader/cloth.json` (128 books). For example, the Bible is oxblood `#541c1c`→`#431616` and Moby-Dick is dark green `#2b392a`→`#212c21`. The navy in the mock-ups is only illustrative.

| Theme | Board / border | Paper | Text |
|---|---|---|---|
| Book (default), Light, White | Leather grain overlaid on the cover colour, replacing today's linen (`board-cloth.webp`). Same board size, corners, lit edges and contact shadow as now. | Theme's `--nr-paper` × paper grain | unchanged |
| Dark | **Now has a board** (amends 3.2 / 5.1 "Dark has no board"): the same leather in the cover colour, deepened (about 60% of the colour mixed with `#000`), lying in Dark's own charcoal room | Dark page `#1e1f22` × the same paper grain | unchanged `#cfcac0` |
| E-ink | **Unchanged**: the book drawn as lines (3.1b). No textures. | unchanged | unchanged |

**Margin reader.**
- The cloth band down the spine side and along the top of each chapter sheet (`.book-scroll-chapter::before`) becomes the leather.
- The sheet's paper (`::after`) takes the paper grain.
- The spine shade (`--nr-sheet-spine`), the sheet gaps (6.2), the fades at the top and foot, and the room all stay as they are.

**Page turn.** The turning leaf (`.nr-leaf`) shows the same grained paper on both faces, so a turn doesn't flash flat paper. The timing and curve are unchanged.

## Assets (in this folder)

| File | What | How to use |
|---|---|---|
| `leather-grain.webp` | 560 px seamless tile, neutral grey (mean 128), 67 KB | Draw at 280 CSS px. Use `background-blend-mode: overlay` over the cover-colour gradient, exactly as `board-cloth.webp` is used now (`realism/styles.css`). |
| `paper-grain.webp` | 1024 px seamless tile, near-white (mean 251), 29 KB | Draw at 512 CSS px. Use `multiply` over `--nr-paper`. |
| `make-tiles.py` | Rebuilds both tiles from the photographs in `../scroll/` | `python3 make-tiles.py ../scroll/leather.jpg ../scroll/paper.jpg` |

Load both the way `board-cloth.webp` is loaded today:
- as separate files, never inlined;
- only once `.lab[data-nr-settled="true"]` is set, so they add no work before the reader is ready (TESTS.md V3);
- before that, the plain gradients show.

## Where the code is

- **`app/src/lab/newReader/realism/styles.css`**: the whole look of the book (board, stacks, fold, shadows, per theme, e-ink, phone). Its header says it "can be replaced as a whole", and most of the work is here. Keep the phone and e-ink blocks as they are.
- **`app/src/lab/newReader/core/styles.css`**, at the margin reader's chapter sheets (`.continuous-reader .book-scroll-chapter::before / ::after`, around the comment citing rules 6.2 and 6.4).
- **`app/src/lab/newReader/opening/`**: the opening scene draws the same board (`openingRun.ts` mentions the spine's cloth). Same materials, same timings.
- **`docs/design/reader-redesign/DESIGN-RULES.md`**: amend 5.1 and 3.2 (leather board in every theme but e-ink; Dark gets one), and note the leather and paper grain beside the board-cloth photo note.

## Gates (must pass before it ships)

1. **Readability (2.10).** Nothing lies over the text block. The paper grain moves ink/paper contrast by at most 2% on the text columns: the tile measures sd 0.66%, p1–p99 −1.7%…+1.4%. Measure it in the built page in every theme. The text layer gets no filter, transform, opacity or background.
2. **Nothing else moves.** Pixel-diff the before/after screenshots with the book's surfaces masked out. These must come back identical:
   - Book, Light, White, Dark and e-ink, each for the spread, Compare and the margin reader, at 1440×900 and 1280×800;
   - every phone and tablet frame, in full.
3. **Cost.** The textures are fetched only after settle. CPU time to the ready mark must not rise (TESTS.md V3), and there must be no layout shift when the textures arrive. The 600 ms page turn must keep its frame timing with the grain on the leaf: no dropped frames compared with today, measured on the spread and in Compare.
4. **Reading position.** The existing tests pass (`npm test`). Nothing in position code should have changed.
5. **Eyes.** Screenshot every theme × layout and compare against the target images below.

## Images

The target, Book theme: only the book changed, the room and chrome are the app's own.

| Before | Target |
|---|---|
| ![spread before](../spread-swap/27-before-spread.png) | ![spread target](../spread-swap/28-after-spread-leather-book.png) |
| ![margin reader before](../spread-swap/29-before-margin-reader.jpg) | ![margin reader target](../spread-swap/30-after-margin-reader-leather.png) |

Material close-ups only:
- [`31`](../spread-swap/31-after-spread-dark-style.png) and [`32`](../spread-swap/32-after-margin-reader-dark-style.jpg) show the leather and paper well, but their dark cloth room and light header are **not** the direction: the room stays each theme's own.
- [`../turn/13-turn-600ms.mp4`](../turn/13-turn-600ms.mp4) shows a turn on this paper at the spec's 600 ms.

Not drawn: Dark and Compare. Derive them from the table above. Compare is the same book as the spread.

## Prompt for the coding session

> Implement the leather-book look described in `docs/design/leather-book-2026-12-11/handoff/HANDOFF.md` (read it fully, and `docs/design/reader-redesign/DESIGN-RULES.md` 2.10, 3.1b, 3.2, 3.4, 5.1, 5.2, 6.2–6.4).
>
> Only the physical book changes: leather board in each book's cover colour, photographed paper grain, the turning leaf on the same paper, on the desktop spread, Compare and the margin reader, in every theme except e-ink (lines, unchanged). Dark gains a board, in the cover colour deepened, with dark paper.
>
> Nothing else may change: room, chrome, panels, type, layout, motion and position logic. Phone and tablet stay pixel-identical. For the spread and Compare, draw the photographed book with `docs/design/leather-book-2026-12-11/plate/book-plate.js` and its two images (port that working reference; don't imitate the photo with CSS gradients). For the margin reader's sheet and the turning leaf, use `leather-grain.webp` and `paper-grain.webp` from the handoff folder. Load everything after `data-nr-settled`. The opening scene uses the same drawer.
>
> Pass every gate in the handoff: 2.10 contrast, a masked pixel diff showing nothing else moved, no ready-time regression, `npm test`, and screenshots of every theme × layout. Then follow the repository's normal release rules.
