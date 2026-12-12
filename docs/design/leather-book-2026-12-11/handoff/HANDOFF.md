# Leather book: implementation handoff (desktop)

**Status.** On 11 Dec 2026 the owner (Anders) approved this as the **default look of the book**. Building it is a separate coding task. It needs an explicit assignment from Anders (CLAUDE.md: a design handoff does not authorise code, merge or deploy).

## The one rule

**Only the physical book changes.** It gets photographed materials: leather boards, paper with a real grain, and pages that turn on the same paper. Everything else stays exactly as production has it today:

- the room around the book, in every theme (DESIGN-RULES 3.2, 3.4, 9.2a);
- the top bar, the page arrows, the progress line, the audio ribbon, every panel, card and menu;
- the margin notes column;
- type, text colours, the measure, the book's size and position (5.2), and every line break;
- the motion timings: page turn 600 ms on the spread and in Compare (M-06), the margin reader's single native scroll (M-08), reduced motion;
- all reader logic: position, sync and the reading-position invariants. No `.ts`/`.tsx` change should be needed.

The test is a pixel diff. Outside the book's own surfaces (board, page stacks, paper, turning leaf, the margin sheet's border and paper), a before/after screenshot must be identical. Every glyph must sit on the same pixel.

## Owner rulings at implementation (Anders, 11 Dec 2026)

These override the rest of this handoff where they differ.

1. **Dark gets no board.** "Skip a board for dark." Dark keeps today's look entirely; the "Dark has no board" rule (DESIGN-RULES 3.2) is not amended. (Built: Dark unchanged, its paper too.)
2. **The opening scene** (`app/src/lab/newReader/opening/`) is in the same change, with the same materials, motion and timings.
3. **Frame timing during page turns is a gate** (Gates, 3): the grained turning leaf must add no long frames during the 600 ms turn, on the spread and in Compare, measured before and after.
4. **The pages come first.** On seeing the target (Moby-Dick, pages 2–3, picture 28): "The thing that I really care about is that the book will look like this… it doesn't have that sort of board on the background, but it has more natural looking pages. That's the key thing, much more than the texture behind." So: warm paper with a subtle real grain, the pages curving into the gutter with soft shading on both inner edges, a gentle light-to-shadow falloff across each page, page-stack edges at the fore-edges, a soft shadow where the book sits; the board only a thin edge of the cover colour around the pages (it is 9 px, as today). Geometry and every glyph's pixel stay as they are (5.2), and the deep shades stay in the margins (2.10).

5. **Pushed further (Anders, 12 Dec 2026):** "Push further. I want the book itself and the page turn buttons to look exactly like this. Keep the background, top menu, highlights, etc. the same." Second reference: Moby-Dick pages 2-3 with the right-hand arrow (`anders-target-2-book-and-arrow.jpg`, in this folder). Built: the Book theme's desktop page is Light's brighter, cooler paper; a deeper gutter valley; cooler, deeper stacks in fine leaves; the desktop page-turn buttons are a dark grey tab flush at the window's edge with a white chevron (DESIGN-RULES 5.1, 5.8). Kept at today's geometry (ruling 6): the stacks' width, because a wider fore-edge moves the board's outline and the opening's closed book.

## Scope

| In | Out (unchanged) |
|---|---|
| Desktop two-page spread | Phone, upright and sideways |
| Desktop Compare (same book, two pages) | Tablet, upright and lying flat |
| Desktop margin reader (its sheet and border) | Library, landing, every other screen |
| The desktop opening scene, where it draws this book (15.1): same materials, same motion (owner ruling 11 Dec 2026, item 2 above) | |

Gate the new look on the desktop layouts (`data-nr-layout`), so the phone and tablet frames stay pixel-identical.

## Look per theme

The leather always takes **the book's own cover colour**: `--nr-book-cloth-top` / `--nr-book-cloth-bottom`, from `app/src/lab/newReader/cloth.json` (128 books). For example, the Bible is oxblood `#541c1c`→`#431616` and Moby-Dick is dark green `#2b392a`→`#212c21`. The navy in the mock-ups is only illustrative.

| Theme | Board / border | Paper | Text |
|---|---|---|---|
| Book (default), Light, White | Leather grain overlaid on the cover colour, replacing today's linen (`board-cloth.webp`). Same board size, corners, lit edges and contact shadow as now. | Theme's `--nr-paper` × paper grain | unchanged |
| Dark | **Unchanged** (owner ruling, Anders, 11 Dec 2026: "skip a board for dark"; this replaces the board first drawn here). No board, no leather; the paper stays flat `#1e1f22`. "Dark has no board" (3.2) stands. | unchanged | unchanged `#cfcac0` |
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
- **`docs/design/reader-redesign/DESIGN-RULES.md`**: amend 5.1, 6.4 and 3.2 (leather board and paper grain on the desktop in Book, Light and White; Dark unchanged, ruling 1 above), and note the leather and paper grain beside the board-cloth photo note.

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
- `docs/design/leather-book-2026-12-11/turn/13-turn-600ms.mp4` shows a turn on this paper at the spec's 600 ms. It stays on the design branch (`claude/native-app-layer`, commit `c93d93e724`); only this folder and the spread-swap pictures were brought to main.

Not drawn: Dark and Compare. Derive them from the table above. Compare is the same book as the spread.

## Prompt for the coding session

> Implement the leather-book look described in `docs/design/leather-book-2026-12-11/handoff/HANDOFF.md` (read it fully, and `docs/design/reader-redesign/DESIGN-RULES.md` 2.10, 3.1b, 3.2, 3.4, 5.1, 5.2, 6.2–6.4).
>
> Only the physical book changes: leather board in each book's cover colour, photographed paper grain, the turning leaf on the same paper, on the desktop spread, Compare and the margin reader, in Book, Light and White. E-ink (lines) and Dark are unchanged (owner ruling 11 Dec 2026: no board for Dark).
>
> Nothing else may change: room, chrome, panels, type, layout, motion and position logic. Phone and tablet stay pixel-identical. Work in `realism/styles.css`, the margin reader's sheet rules in `core/styles.css`, and the opening scene, using `leather-grain.webp` and `paper-grain.webp` from the handoff folder, loaded after `data-nr-settled`.
>
> Pass every gate in the handoff: 2.10 contrast, a masked pixel diff showing nothing else moved, no ready-time regression, `npm test`, and screenshots of every theme × layout. Then follow the repository's normal release rules.
