# Compare — is the built screen the designed screen?

What this file is: how to run `compare/compare.cjs`, what its numbers mean, which differences are allowed, and the assertion file you write for each frame.
When to read it: in slice S0 (set it up), then every time you finish a frame and before you close a slice.
The script is finished and tested; you do not write it. You run it and you complete one assertion file per frame from its skeleton (§ 6).

## 1. What is in `compare/`

| Path | What |
|---|---|
| `compare/compare.cjs` | The script. Needs Node and Playwright (`@playwright/test` is already in `app/package.json`); the pixel maths runs inside Chromium, so there is nothing else to install. |
| `compare/assertions/` | One JSON file per frame, named by the frame id (`build/compare/assertions/Fnnn.json`). You write these, each from its skeleton. `_example.json` shows the shape (files starting with `_` are not frame files). `_accept.json`, which you create when you need it, holds accepted differences shared by many frames (§ 5). |
| `compare/skeletons/` | One generated file per frame (`build/compare/skeletons/Fnnn.json`): the boxes of the main elements and every string the frame shows, read off the reference page by `check/make-skeletons.cjs`. The start of each assertion file (§ 6). The script never reads this folder. |
| `STATE-PAGE.md` § 6 (one folder up) | The script reads one list from it: the test ids of the parts that lie over the page, between the two `over-page` marker comments (§ 5, difference 2). `--state-page <file>` names another file. |
| `compare/assertions.schema.json` | The JSON Schema of an assertion file. |
| `compare/old-reader.json` | 18 old-reader states for the "switch off = unchanged" check (§ 8). |
| `compare/example/` | A stand-in state page, a two-frame `states.json` and two assertion files, to try the script's app mode before the real state page exists (§ 2). Delete nothing here; it is the script's own regression test. |
| `compare/report/` | Output: `index.html`, `results.json`, `contact-sheet.jpg`, `img/`. Ignored by git (`compare/.gitignore`). |

## 2. Running it

Run from anywhere; paths are relative to the script. From the repository root:

| Purpose | Command |
|---|---|
| **The acceptance run of a slice**: the frames whose `judged_in` is that slice | `node docs/design/reader-redesign/build/compare/compare.cjs --base http://127.0.0.1:3210/reader --slice S1` |
| Work in progress: the frames whose `slice` is that slice. Some of them are judged in a later slice, so this run proves nothing. | `… --base http://127.0.0.1:3210/reader --home S1` |
| The twelve frames of a slice the owner looks at (`owner_sample`) | `… --base http://127.0.0.1:3210/reader --slice S1 --sample` |
| Some frames | `… --base http://127.0.0.1:3210/reader --only F020,F021` |
| One board section | `… --base http://127.0.0.1:3210/reader --section 03-reading` |
| Everything (project acceptance) | `… --base http://127.0.0.1:3210/reader` |
| Slice S0: every fixture of an app screen boots (`STATE-PAGE.md` § 8). Frames whose kind is `manual` are not app screens: they are not opened, and the line before the last names them. | `… --base http://127.0.0.1:3210/reader --boot` |
| Dark, largest text, smallest text (§ 9) | `… --base http://127.0.0.1:3210/reader --audit-all` |
| Reference mode, no app | `node docs/design/reader-redesign/build/compare/compare.cjs` |
| The script's own fault test | `node docs/design/reader-redesign/build/compare/compare.cjs --self-test` |
| Help | `… --help` |

`--base` is the state page (`STATE-PAGE.md`). The script appends `?state=F021` (or `&state=F021` if the address already has a query). Start the state page first: `cd app && npm run build && node scripts/reader-states/serve.mjs`. `serve.mjs` takes `--dist <dir>` (another built folder) and `--port <n>` (another port; default 3210): § 8 uses both.

**Reference mode** is what works today, before any app code exists: with no `--base`, each frame is rendered from `../reference/<Fnnn>-*.html` when that file exists, otherwise from the design picture itself. **The one change that points it at the app is adding `--base <state page address>`.** Nothing else changes.

What a reference run proves: the script runs on this machine, every frame has a picture, and each reference page still draws its picture. What it does not prove: anything about assertions, book-text regions, anchored parts, steps or the state page. The reference pages carry no `data-testid` and no `data-compare`, so none of those is exercised. The example below and the second half of `--self-test` (§ 4) exercise them.

Exit code: `0` all compared frames pass; `1` at least one fails; `2` the script could not run (bad argument, missing file, a fixture that was changed without being listed (§ 7), no frames match — `--slice S0` matches nothing, because no frame is judged in S0).

Other options: `--out <dir>` (report folder), `--concurrency <n>` (default 4), `--timeout <ms>` (default 30000: the longest wait for a page to load and for its ready signal; one step waits at most 10 seconds, and a `wait` step with `ms` at most 5 seconds), `--png` (lossless report pictures), `--states`, `--assertions`, `--tokens`, `--errata`, `--frames`, `--reference`, `--state-page` (other locations for the inputs), `--strict`, `--design`, `--snapshot` (§ 8), `--audit` (one audit run, § 9). `--no-require-assertions` is for the old-reader baseline of § 8 only; a slice's acceptance run never carries it.

The last two lines of a `--boot` run that passes:

```
boot: skipped 9 manual frame(s), which are not app screens: F001, F003, F074, F075, F076, F100, F346, F350, F351
boot: 0 of 342 fixture(s) failed the boot check
```

The number in the last line is 351 less the nine manual frames (§ 5, "Compare kinds").

If Chromium is not where Playwright expects it, set `PW_CHROMIUM=/path/to/chrome`.

### Try the app mode now

```
cd docs/design/reader-redesign/build/compare/example
node fake-state-page.cjs 4599 &
node ../compare.cjs --base http://127.0.0.1:4599/reader --only F021,F022 \
     --states ./states.json --assertions ./assertions --out /tmp/compare-example
```

Expected: `F021 pass`, `F022 fail`, exit code 1. F021 passes with a reflowed text region, an ignored region, an accepted region and a margin number that moved one line down with its passage (`anchored`). F022 fails on purpose (wrong copy `"Moby Dick"`, a header 3 px low, an unknown token, an anchored part with no check, a request to another host) so you can see what a failure looks like in the report. Token values come from the real `../tokens/tokens.css`; the last line printed says how many were read (`tokens: 217 from tokens/tokens.css`).

## 3. What happens for each frame

0. Before any frame: every fixture is checked against `../states/states.lock.json` (§ 7). An unlisted change stops the run with exit code 2. The list of the parts that lie over the page is read from `STATE-PAGE.md` § 6 (§ 5); a file without the two markers stops the run too.
1. The frame's fixture is read from `../states/states.json` (viewport, scale, theme, steps), with the frame's `compare` kind, its `slice`, its `judged_in`, its `owner_sample` and its `errata` list (the rows of `../ERRATA.md` that name the frame). The script has a small table of its own for kind and slice; it is used only for a frame list that lacks those fields. Without a fixture the viewport comes from the picture: 780×1688 → 390×844 at 2×; anything else → the picture's size at 1×.
2. A fresh browser context opens at that viewport: service workers blocked, UTC, `en-US`, light colour scheme, touch on for phone and tablet layouts, reduced motion when the fixture says so. Every request to a host other than the state page's is blocked and reported.
3. The state page loads. The script waits for `<html data-state-ready="true">` or `data-state-error`.
4. In this order (`STATE-PAGE.md` § 5): when the fixture has `state.place.front: "last"` (F008, the last spread of the title-and-introduction pages), `ArrowRight` is pressed until a `nr-chapter-head` is visible in the window, each turn being let finish before the next press (two animation frames, then every finite animation fast-forwarded), at most 60 presses, after which the frame fails with `place.front: the head of chapter 1 never came`; the page is scrolled to `state.scroll`; the fixture's `steps` run with real mouse and keyboard; `nr-talk-mute` and `nr-talk-minimise` are clicked when `state.talk` asks; the top bar is brought to `state.header`; `state.open` is checked; `state.motion` is frozen at the given point.
5. The frame's assertions run in the page (§ 6). The same pass reads the book-text regions, the ignored regions, the anchored parts and the parts that lie over book text (§ 5).
6. A screenshot is taken at device scale with the caret hidden, and with animations fast-forwarded to their end unless a motion was frozen.
7. Screenshot and design picture are compared (§ 4).
8. The frame passes only if the picture comparison passes **and** every assertion passes **and** the page raised no error, blocked no request and reported no state error.

## 4. The picture comparison and its thresholds

Three measurements, each over the part of the screen that is not book text, not an ignored or accepted region and not the place of an anchored part that moved with its line (§ 5). Book text that lies under a panel, a card or any other part over the page is not exempt: there the part is what the screen shows, and it is measured like everything else. All three must pass.

| Measurement | What it is | Pass when | Catches |
|---|---|---|---|
| **Pixels** | Share of pixels whose colour differs by more than 0.1 on pixelmatch's 0–1 scale (YIQ distance), after forgiving any pixel that has a matching pixel within 1 CSS px in the other picture | ≤ 0.25 % | Moved or resized things, wrong glyphs, missing rules and icons |
| **Blocks** | The screen cut into 8×8 CSS-px blocks; share of blocks whose mean colour differs by more than 6 (of 255) on any channel, at every shift within 1 CSS px | ≤ 0.5 % | Wrong fills, tints, shadows, gradients — colour errors too soft for the pixel test |
| **Largest patch** | The largest group of touching differing blocks | ≤ 6 blocks (384 CSS px², about 24×16 px) | One wrong small element on an otherwise perfect screen |

Book-text regions (below) are measured differently: **the mean colour of the whole region must be within 6 (of 255) per channel** of the design. That holds the paper colour, the ink colour and the amount of text, without requiring any line to break where the design's does.

Constants are at the top of `compare.cjs` (`const T`). Do not loosen them to make a frame pass. If you believe a threshold is wrong, write it in `../QUESTIONS.md` and keep the frame failing.

### How the thresholds were set (measured, 7 Dec 2026)

`compare.cjs --self-test` takes five design frames (F020, F018, F024, F113, F214: spread, margin reader, phone, panel, audio), damages a copy in a known way, and checks the verdict. Result of the run that set the numbers above (ranges are min–max over the five frames):

| Damage | Must | Got | Pixels % | Blocks % | Largest patch |
|---|---|---|---|---|---|
| none | pass | pass | 0.00 | 0.00 | 0 |
| 0.3 px blur (anti-aliasing) | pass | pass | 0.00 | 0.00 | 0 |
| moved 1 px down | pass | pass | 0.00 | 0.00 | 0 |
| moved 1 px right and down | pass | pass | 0.00 | 0.00 | 0 |
| moved 2 px down | fail | fail | 2.53–4.64 | 3.06–8.39 | 17–166 |
| moved 3 px down | fail | fail | 3.48–6.58 | 8.09–19.45 | 23–332 |
| moved 4 px right | fail | fail | 2.26–6.24 | 3.70–8.89 | 8–206 |
| scaled to 101 % | fail | fail | 3.33–8.82 | 4.41–15.25 | 21–1212 |
| 1.5 % darker | pass | pass | 0.00 | 0.00 | 0 |
| 5 % darker | fail | fail | 0.00 | 55.86–90.57 | 3841–16887 |
| whole screen washed 6 % teal | fail | fail | 0.00 | 57.37–90.62 | 3828–16933 |
| whole screen washed 2 % teal | pass | pass | 0.00 | 0.00 | 0 |
| a 120×40 px patch in a wrong colour | fail | fail | 0.35–1.46 | 0.37–1.44 | 75 |
| a 32×32 px patch in a wrong colour | fail | fail | 0.08–0.31 | 0.08–0.31 | 16 |
| a 6×6 px speck | pass | pass | 0.00–0.01 | 0.00–0.02 | 1 |

The second half of the self-test proves the rules of § 5 about regions. It lays real elements (`data-compare`, `data-testid`, `data-anchor`) over the pictures of F020 (spread) and F024 (phone, 2×). A "reflow" is the picture's own text drawn 9 px to the right and one line down; a "fault" is a 32×32 px patch in a wrong colour. Ranges are min–max over the two frames.

| Case | Must | Got | Pixels % | Blocks % | Largest patch |
|---|---|---|---|---|---|
| book text reflowed, nothing over it | pass | pass | 0.00 | 0.00 | 0 |
| book text reflowed beside a panel | pass | pass | 0.00 | 0.00 | 0 |
| a fault on a panel that lies over book text | fail | fail | 0.10–0.39 | 0.10–0.63 | 16–25 |
| book text reflowed under a panel | fail | fail | 0.92–1.17 | 2.47–2.56 | 8–228 |
| a passage quoted in a card, reflowed | pass | pass | 0.00 | 0.00 | 0 |
| a fault on a card beside its quoted passage | fail | fail | 0.10–0.41 | 0.13–0.55 | 20–21 |
| a fault on book text scrolled out of its window | fail | fail | 0.09–0.37 | 0.12–0.37 | 16–20 |
| a card that moved with its line, a fault on it | pass | pass | 0.00 | 0.00 | 0 |
| a card that stands where the picture has it, a fault on it | fail | fail | 0.10–0.41 | 0.10–0.66 | 16–25 |
| a bar hung on its anchor (`"anchored": {}`), elsewhere than drawn | pass | pass | 0.00 | 0.00 | 0 |
| a fault inside an accepted region | pass | pass | 0.00 | 0.00 | 0 |
| the same, compared with a baseline (`--design`) | fail | fail | 0.08–0.31 | 0.08–0.48 | 16–25 |
| book text reflowed, compared with a baseline (`--design`) | fail | fail | 1.21–3.61 | 3.62–8.22 | 74–468 |
| an ignored region with a fault, compared with a baseline | fail | fail | 0.08–0.31 | 0.08–0.48 | 16–25 |

Row 8 passes on purpose: a part that moved with its line is not judged by pixels at either place, so its look is held by assertions (§ 6, row 3 of the minimum). Four lines follow the two tables. Three are about `state.place.front` (§ 3, step 4), tried on a stand-in reader of five spreads that turns with a 400 ms transition:

```
✓ place.front: the head of chapter 1 on the fourth spread: 3 press(es), expected 3
✓ place.front: the head already in the window: 0 press(es), expected 0
✓ place.front: no head of chapter 1 on any spread: "place.front: the head of chapter 1 never came"
✓ --boot sets manual frames aside and opens the rest
```

A full reference-mode run over all 351 frames on the same day: 340 pass, 2 fail, 9 manual, in under 4 min, report 61 MB. Its last line: `kinds: 305 pixel, 37 structural, 9 manual · 221 frame(s) carry an erratum · tokens: 217 from tokens/tokens.css`. Of the 340, the 304 `pixel` frames passed the picture test. The 36 `structural` frames pass in reference mode without being judged: their picture is not the test, and a reference page has no assertions. The 9 `manual` frames are never judged. The two failures are F080 and F087 (phone): the reference page draws the gold underline under "fixed in ocean reveries" slightly heavier than the picture, which gives 20 differing blocks in one patch. The picture is right (`../README.md` § 4 puts the frame above the reference page); nothing in the app depends on it. In reference mode expect exactly these two failures and exit code 1.

Two things the first table tells you:

1. **The picture test forgives a 1 px move and a colour that is off by up to 6 levels.** It cannot tell `#1d1914` from `#211c17`. Exact colours, sizes and positions are therefore proved by assertions (§ 6), not by pixels. Both are required.
2. **A small, faint element can slip under "largest patch".** In the example run, a dimmed header drawn 3 px too low scored pixels 0.06 %, blocks 0.07 %, largest patch 5 — a pass on pixels alone; the `box` assertion caught it. Every small fixed element (icons, folios, running heads, labels, margin numbers) needs a `box` assertion.

Run `--self-test` again after any change to `compare.cjs`; it must print `self-test passed`.

## 5. Differences that are allowed, and how each is declared

Nothing is allowed silently. There are exactly six ways a built screen may differ from its frame.

| # | Difference | Rule | How it is declared |
|---|---|---|---|
| 1 | **Anti-aliasing and sub-pixel placement** | Up to 1 CSS px, as measured above | Built into the thresholds. Nothing to declare. |
| 2 | **Book text breaks differently** (reflow, hyphenation, justification, a different last line) | Allowed only inside containers of book text: the page text block, margin-reader text, compare columns, quoted passages inside cards. The region's box must match the design (assert it with `box`) and its mean colour must stay within 6. Only book text that can be seen is exempt: see "Book text under a part that lies over the page" below. | The app puts `data-compare="flow"` on the text container. A container of the book's running text (a page, a column, the margin reader's text column) also carries `data-testid="nr-text"`; a passage quoted inside a card carries `data-compare="flow"` and no `nr-text`, so `nr-text` with `index` 0, 1 always counts pages and columns (designer default). The script reads the rectangles from the page. UI copy — headers, labels, buttons, notices, panel rows, running heads, folios — is **never** flow: it is short, fixed and must match to the pixel and to the character. |
| 3 | **A part anchored to a text line moved with its line** | Only: a margin number, a note line in the notes column, a card that opens from a passage on a desktop or tablet layout (under or over its line on the spread, beside it in the notes column), the selection bar, the More list where it drops from the selection bar (desktop and tablet layouts; designer default, `../DESIGNER-DEFAULTS.md` D-208), the wash on the spoken word. A phone sheet is not anchored: it stands at the bottom of the window. Neither is the More list on the phone, where it is a bottom card. When the passage's line stands elsewhere than in the picture, the part stands elsewhere too. It must keep its distance from that line, its size and its look. | The app puts `data-compare="anchored"` and `data-anchor="<anchor id>"` on the part, and `data-anchor-id="<the same id>"` on the passage (`STATE-PAGE.md` § 6). The frame's assertion file holds one check per such part with the key `anchored` (§ 6): the distance from the anchor line, which the script measures. A part with the attribute and no such check fails the frame. When the part stands more than 2 px from its place in the picture, the script leaves two rectangles out of the picture test: where the part is, and where the picture drew it. When it stands where the picture has it, it is judged to the pixel like any other part, also where it lies over book text. |
| 4 | **Content the app cannot hold still** | Only: a blinking caret (already hidden), a video or camera surface, a browser-drawn control the design drew by hand (native scrollbar, native `<select>` arrow). Not: times, dates, progress, counts, streamed text — the state page fixes all of those. | `data-compare="ignore"` on the element. Each use is listed in `../PROGRESS.md` with the reason. Expect fewer than 10 in the whole project (designer default). |
| 5 | **The frame is wrong** | The frame is listed in `../ERRATA.md` (its entry in `../states/states.json` then carries the same rows in `errata`), or it contradicts a numbered rule of `../DESIGN-RULES.md`, and you built the rule, not the frame. Example: F018 draws the margin reader's top bar lit; the build quiets it (rule 6.8). | The script reads the `errata` list itself and prints each frame's rulings in the report ("erratum (build the ruling, not the picture)"). That alone forgives nothing: you still declare where the picture may differ, with an `accept` entry in the frame's assertion file: `{ "rect": [x, y, w, h], "reason": "…" }`, CSS px, reason at least 20 characters. The script refuses an `accept` entry unless the frame has an erratum or the reason names a rule ("rule 5.8", "M-09", "R-060"); a refused entry fails the frame. The 14 frames drawn with another cloth are not declared this way: their fixtures carry `state.cloth` (`DATA.md` § 2), so the build draws the frame's cloth and the whole picture is compared. When one erratum touches many frames (the page buttons under every spread), put it once in `assertions/_accept.json`: `[{ "layout": "spread", "rect": […], "reason": "…" }]` or `[{ "frames": ["F233", "F235"], "rect": […], "reason": "…" }]`; it applies to every frame with that fixture layout or id. An accepted region is left out of the picture test and printed in the report. Accepted and ignored regions together may cover at most 15 % of a frame; above that the frame fails. A frame whose ruling changes more than 15 % of its picture is not declared this way: it is `structural` (below). The erratum that touches the most frames stays inside that limit: when the spread fades to opacity .78 behind an open card (`../spec/MOTION.md` M-15), the book text is a flow region and its mean colour moves by about 2 of 255 (measured on F055), inside the tolerance of 6; declare only the running heads, the folios and the other margin numbers as accepted regions. Every accepted region is also listed in `../PROGRESS.md` → "For the owner". For every accepted region, add an assertion that proves the ruling was built (for the fade: the page's computed opacity; for the header stop button: its `text` or `aria-label`). |
| 6 | **The picture cannot be the test** | Explanation boards; stills from the middle of a motion; frames whose ruling changes more than 15 % of the picture; frames whose content the app draws from another source than the picture's (a PDF's own pages) | `"compare": "manual"` or `"structural"` in `states.json` (below) |

If a difference fits none of the six, the build is wrong. Fix the build.

### Book text under a part that lies over the page

A text region is exempt from the pixel test only where the reader sees book text. The rule, as the script applies it:

1. A region is the box of its `data-compare="flow"` element, cut down to what can be seen: the window, and every ancestor that scrolls or hides overflow. Text scrolled out of the margin reader's scroll area, or out of a page's window, is not part of the region.
2. The parts that lie over the page are the elements whose `data-testid` stands in `STATE-PAGE.md` § 6 between the comments `<!-- over-page:start -->` and `<!-- over-page:end -->`: the top bar, the foot line, a panel (the phone's full-page contents and search are panels), a card, the More list, the selection bar, the ribbon, Talk, chat, a notice. The script reads that list from the file every run. A part counts when it is visible: it has a box, is not `display: none` or `visibility: hidden`, and neither it nor an ancestor has opacity 0.
3. Where such a part covers a region, that piece of the region is taken out of it and compared like the rest of the screen: pixels, blocks and largest patch. So a wrong card, sheet, panel or bar fails although book text lies behind it. The cut is the part's box on the built screen: a part that is missing, or smaller than the picture's, is caught by its own `box` check and by the fixture's step that waits for it, not by pixels. The skeleton has that check for every such part but a notice; a notice gets its `text` and `box` in step 3 of § 6.
4. A region inside such a part (a passage quoted in a card) belongs to the part: the card does not cut it. Any other part over it does (designer default).
5. An anchored part that moved with its line keeps the treatment of difference 3: its two rectangles are left out. One that did not move is judged by rule 3.
6. A dimming layer over the whole page (a scrim) is not in the list. The text under it stays a region; its mean colour is still held within 6, and the picture has the same dimming (designer default).

The report names the parts found over book text for each frame ("over book text, judged to the pixel: nr-panel, nr-header") and the diff picture outlines each piece in purple dashes. The console line gains `over-text <share of the frame>`.

What this asks of the build: put each of these test ids on the element that draws the part's surface (its paper, its shadow box), not on an invisible wrapper that is larger or smaller than what the reader sees. When you add a part that lies over the page and has no id in the list (a tray, a menu, a dialog), add its id between the markers in `STATE-PAGE.md` § 6 in the same pull request; a part that is not in the list and covers book text is not judged by pixels there.

### How much of a frame may escape the pixel test

For every frame the script prints three shares of the frame's area, on the console line and in the report, and fails a `pixel` frame that is over a cap:

| Share | What it counts | Cap |
|---|---|---|
| `flow` | Book-text regions (difference 2), less the pieces under a part that lies over the page | By the fixture's layout: `spread` 50 %, `compare` 50 %, `margin` 50 % (42 % until the owner's ruling of 10 Dec 2026 made the margin reader's text block 20 % wider), `one-pane` 33 %, `tablet-upright` 42 %, `tablet-flat` 55 %, `phone` 66 %, `phone-sideways` 63 %, any other 66 %. Each cap is the share the design's text block takes at the frames' window (`../tokens/measurements.md`, "Geometry as formulas of the window"), with 1 to 3 points of room. |
| `accepted` | Ignored regions and accepted regions (differences 4 and 5) | 15 % |
| `anchored` | The two rectangles of each anchored part that moved (difference 3) | 30 % |

Console line: `12/41 F113 pass   px 0.02% blk 0.00% flow 21.4% accepted 0.4% anchored 0.3% over-text 15.7%`. `anchored` is printed when an anchored part moved, `over-text` when a part lies over book text; `over-text` has no cap, because that share is judged. The caps are constants at the top of `compare.cjs` (`flowMaxAreaPct`, `acceptMaxAreaPct`, `anchoredMaxAreaPct`). Do not raise them. Do not put `data-compare="flow"` on anything but a container of book text.

### Compare kinds

| `compare` | Picture test | Assertions | Use for |
|---|---|---|---|
| `pixel` (default) | Judged | Required | Every frame that is one app screen at rest |
| `structural` | Shown in the report, not judged | Required, and must include a `box` (or `anchored`) for every element the frame shows and a `text` for every string. For a frame that is judged on its subject's parts only (the list below says which), that means every part and string of the subject and of the surroundings that do not depend on it. | A frame whose picture cannot be the test: see the list below |
| `manual` | Shown, not judged | Not required | A frame that is not an app screen. You open it, compare by eye against what you built, and write one line in `../PROGRESS.md`. |

`states.json` marks 298 frames `pixel`, 44 `structural` and 9 `manual` (seven frames turned `structural` by the owner ruling of 9 Dec 2026, owner round 1; row below).

| Structural frames | Why the picture is not the test |
|---|---|
| F023, F238, F243, F305 | A still from the middle of a motion. The browser draws the in-between differently from the design tool. |
| F177, F326 | The ruling removes the dimming of the whole page (`../ERRATA.md`). |
| F062, F064, F065, F068, F072, F090, F093, F106, F107, F192, F277 | The owner's rulings of 11 Dec 2026 change the card or bar over more than the accepted share: smaller card text, no × on the phone's card, the phone's one-row selection bar, More without a greyed Define (`../ERRATA.md`). Judged on their assertions, which carry the rulings' measures. |
| F061, F146 | Leather book steps 2 and 3 (Anders, 16 Dec 2026): F146's Appearance sheet names Book and Scroll with longer hints and the Paper theme, so every row under the layout list stands 12.8px lower and the change, with the frame's existing chapter-head accepts, passes the 15 % accepted share; F061's last phone page holds more lines once the chapter head lost its rule (`../ERRATA.md`). Judged on their assertions, which carry the rulings' measures. |
| F018, F079, F086, F089, F092, F096, F104, F105, F109, F111, F114, F117–F121, F128, F131, F132, F134, F139, F141, F148, F150, F155, F161, F163, F182, F253, F276, F291, F311, F313 | Leather book step 5, Scroll mode (Anders, 16 Dec 2026; re-baseline approved by Anders 17 Dec 2026 ("yes to both": the Scroll re-baseline)): the margin reader is drawn as a scroll, its sheet 13 px further right with deeper side margins, the reference's paper and grain, the top roller at y 58 and its fade, so the whole picture moves past the 15 % accepted share (`../ERRATA.md`). Judged on their assertions, which carry the Scroll geometry. |
| F008 | The picture shows chapter 1 on the right beside a blank left page. That is so when the introduction ends on a right-hand page; when your pagination ends it on a left-hand page, chapter 1 faces the introduction's last page and no page is blank (rule 5.3; `../ERRATA.md`). Assert chapter 1's head, initial and primer line on the right-hand page in both cases; assert nothing about the left-hand page. |
| F287, F339 | The ruling fills a page the picture draws blank: a chapter reached directly opens on the left-hand page and runs on to the right (rule 5.3; `../ERRATA.md`). |
| F272 | The frame is reached through contents, so the loading chapter opens on the left-hand page and the right-hand page carries bars (`../states/NEW-BEHAVIOUR.md` N-11). The picture draws the loading chapter on the right beside a blank left page (`../ERRATA.md`, row F272). |
| F048, F058, F059, F203, F240, F241, F242, F289, F343, F348, F349 | The picture shows a chapter's ending on the left page and the next chapter's head on the right. Which side an ending falls on depends on the built pagination (rule 5.3; `../ERRATA.md`). Judged on the subject's parts only: see under this table. |
| F130 | The phone search page shows the rows production's search finds in the edition's text, not the picture's rows (`../ERRATA.md`, row F128, F129, F130). |
| F137, F138 | The list holds 300 generated entries that quote the edition's text; the picture's rows are other rows (`../ERRATA.md`). |
| F189, F196, F257, F286 | The picture draws the phone chat thread from its top. The build pins a thread to its newest line, as production does (`../ERRATA.md`). |
| F167, F298, F299, F300 | The picture draws a library book (Moby-Dick, Great Expectations) in a state only a book a reader added can be in. The fixture opens an added copy (`STATE-PAGE.md` § 3, "A book whose Modern English is sold"): default cloth, no difficulty line for its original. Judged on the subject's parts (`../ERRATA.md`). F298, F299 and F300 wait 30 seconds in their steps, as production does before it offers the original. |
| F333, F334 | The reader draws the pages of the PDF itself; the picture draws them as set text. |
| F168, F169, F170, F250, F251, F231, F232 | Owner ruling 9 Dec 2026 (owner round 1; `../DESIGN-RULES.md` 13.2 as amended, `../ERRATA.md`): the speed list becomes one row and the foot line goes, so Audio settings is about 330 px shorter (the phone card's top stands 255 px lower), and on the phone the speed tray is a wide tab on the ribbon instead of a tall column. Each changes more than 15 % of its picture. The assertion files hold every part of Audio settings and of the tray with its box and text. |
| F054 | Owner approval, 10 Dec 2026 (Anders, relayed by the coordinator after side-by-side sheets): the one spread frame still `pixel` after #1006 made every other spread frame `structural`; the book made real, the book margins and the 16 Nov ruling on the first-visit hint change most of its picture (`../UPDATES.md` update 10). |
| F335, F336, F337 | The page shows the fixture's own book ("Symposium"); the picture shows Moby-Dick standing in for it (`../ERRATA.md`). |

A structural frame passes when every assertion passes and the page raised no error. Its picture is in the report and in the contact sheet for the eye.

**The eleven frames with a chapter's ending beside the next head.** Their skeletons were read off the picture, so they hold both chapters where the picture puts them. The assertion file (§ 6, step 2) holds the subject's chapter only:

| | Subject: the arrival (F048, F203, F241, F289, F343, F348, F349) | Subject: the chapter's end (F058, F059, F240, F242) |
|---|---|---|
| What the fixture does | Arrives at the chapter directly, so its head stands on the left-hand page | Opens the chapter at its last paragraph; the side its last page stands on is the one your pagination gives |
| Checks to keep as they are | Top bar and its parts, the book, both pages, the progress line, and the part the frame is about (a card, a ribbon, Talk, the line "continue from last position") | The same, and the chapter-end line (the skeleton gives its `width` and `height`, no side). Its text follows the side (rule 8.4): "summary" when the ending stands on the left-hand page and the next chapter's head on the page facing it; "summary · next chapter →" when the ending stands on the right-hand page |
| Checks to move | Chapter head and drawn initial: `x` 138 where the skeleton says 770 (the left page's text column in place of the right page's); `y`, `width` and `height` stay. The primer line stays as it is (it has no `x`). | None |
| The pinned folio (`state.pagination.folio`) | It is the text of `nr-folio-left` | It is the text of the folio on the side the last page stands on; write the side in `../PROGRESS.md` |
| Checks to delete | The chapter-end line and the left running head (they belong to the chapter before, which is no longer on the spread), and the `text` of `nr-folio-right` (the fixture does not pin it; its box stays) | Chapter head, drawn initial and primer line (they belong to the chapter after), and the `text` of the other folio |

The two text regions stay in both columns (`index` 0 and 1). What to keep, move and delete is a designer default: it applies the erratum and rule 5.3 to the skeleton's checks. The skeleton of F054 is the model of a spread whose left-hand page opens a chapter (it is drawn as the build makes it): head and initial at `x` 138, no running head over the left page, the chapter's name as the running head over the right page.

Manual: F001 and F003 (stills of the opening motion), F074, F075, F076 (close-ups of the highlighter at about three times size), F100 (the public page of a shared passage, which the Worker serves and the state page cannot open), F346 (six initials on a board), F350 (six cloths on a board), F351 (how the cloth is taken from the cover). Their content is still built and still tested — through their neighbours (F002, F004, F069–F073, F101, F347–F349), through `../spec/MOTION.md` and through `DATA.md`; for F100 the frame's fixture notes in `../states/STATES.md` say what to check by eye and how to open the page.

`states.json` decides the kind per frame. Do not change a frame's kind to make it pass; a change of kind is a `../QUESTIONS.md` entry.

## 6. Assertions — one file per frame

`compare/assertions/<Fnnn>.json`. A frame with no assertion file fails in app mode.

### Start from the skeleton

`compare/skeletons/<Fnnn>.json` exists for every frame. It was generated from the frame's reference page and holds:

| Part | What it is |
|---|---|
| `checks` | One check per main element the frame shows: top bar and its parts, book, pages, running heads, folios, progress line, sheet, notes column, text regions, chapter head, initial, primer line, chapter-end line, margin numbers, margin notes, cards, panels, chat, Talk, ribbon, selection bar, More list. Each has the selector the new reader must answer to (`STATE-PAGE.md` § 6), the element's box, and its text where it has its own. Margin numbers, margin notes and cards that open from a passage are `anchored`; a card that hangs below its passage also carries the attribute `data-anchor-line` with the value `last`. The selection bar and the More list that drops from it are `"anchored": {}`. The margin reader's text region is the text column, with `x` and `width` only (286 and 620 at 1440: the sheet scrolls, so its top and height are not fixed); a frame with two sheets in view has two. A box cut by the window keeps only the sides that are whole. |
| Text in `checks` | Written the way a reader sees it, with one space wherever the frame shows a gap: `⁂ primer · summary`, `summary · next chapter →`, `moved to your latest place · continue from chapter 1`. This is the string the element's own text must equal (key `text` below). |
| `copy` | Every string the frame shows outside the book text, in reading order, each with its box `[x, y, width, height]` |
| `errata` | The frame's rulings. The skeleton was read off the picture, so it repeats the picture's mistakes. |

To make the frame's assertion file:

1. Copy `skeletons/<Fnnn>.json` to `assertions/<Fnnn>.json`.
2. For every entry of `errata`: correct each check and each string the ruling changes, so that the file asserts the ruling.
3. For every string in `copy` that no check asserts yet: add a check with the string as `text` and the box as `box`, with the element's selector from `STATE-PAGE.md` § 6.
4. Add the checks of the table "What every frame's file must contain" that are still missing (styles with `token:`, things that must be absent, accessible names).
5. Delete the keys `skeleton`, `what`, `errata` and `copy`. The script fails a frame whose assertion file still has `"skeleton": true`.

A skeleton is a reading of the reference page by a script, not a ruling. A skeleton box or text that disagrees with `../tokens/measurements.md` or with the frame's copy list (`copy[].text` in `../states/states.json`) is wrong; assert the package's value and note it in `../QUESTIONS.md`. The same holds for a selector that disagrees with `STATE-PAGE.md` § 6.

A skeleton is never changed and never regenerated by you. `node docs/design/reader-redesign/build/check/make-skeletons.cjs --check` proves the folder is as handed over and that no string in it is spaced differently from the same string in the frame's copy list: it prints `351 skeleton(s) checked; 0 differ; 0 string(s) spaced differently from the copy list`.

```json
{
  "frame": "F021",
  "checks": [
    { "name": "new reader is on", "selector": "html", "attrs": { "data-new-reader": "1" } },
    { "name": "book title in the header", "selector": "[data-testid=\"nr-header-title\"]", "text": "Moby-Dick",
      "style": { "color": "token:nr-chrome" },
      "box": { "x": 521, "y": 20, "height": 20 } },
    { "name": "the header is as high as the token says", "selector": "[data-testid=\"nr-header\"]", "style": { "height": "token:nr-header-h" } },
    { "name": "no notebook button", "selector": "[data-testid=\"lab-header-notebook\"]", "count": 0 },
    { "name": "left page", "selector": "[data-testid=\"nr-page-left\"]", "box": { "x": 64, "y": 97, "width": 656, "height": 720 } }
  ],
  "accept": []
}
```

(The token names are real names from `../tokens/tokens.css`. The box numbers show the shape only: take real numbers from `../tokens/measurements.md` and the frame.)

### Keys of a check

| Key | Meaning |
|---|---|
| `name` | Plain words; shown in the report. Required. |
| `selector` | CSS selector, by `data-testid` (`STATE-PAGE.md` § 6). Required. |
| `count` | Exact number of matches. `0` = must be absent (nothing else is read). |
| `index` | Which match to inspect, counted from 0 in document order (elements that are not visible count too); default 0. A skeleton counts in the order of the reference page: the left page before the right, the upper sheet before the lower. If your document order differs, change the index, not the order of your elements. |
| `visible` | Default `true`: has a box, not `display:none`, not `visibility:hidden`, opacity above 0. `false` = must be hidden. |
| `text` | Exact visible text (`innerText`) after collapsing white space. The browser puts no space between two boxes that only stand apart: when the ⁂ of the primer line and its words are separate elements, the space of `⁂ primer · summary` must be in the markup. **Text checks are exact, capitals included** (see "Capitals and small caps" under this table). |
| `domText` | Exact `textContent`: the string as stored, whatever CSS draws. For copy that `text-transform` turns into capitals on screen. |
| `contains` | Visible text contains this. Book text only. |
| `pattern` | A regular expression the whole visible text must match. Only for a string made of page numbers or percentages (a folio, "page 3 of 20", "14% of chapter") in a frame whose fixture has no `state.pagination`: the numbers then depend on the font files, and only the form is held (`"page \\d+ of \\d+ · \\d+% of chapter"`). In a frame whose fixture has `state.pagination` the numbers are pinned (`STATE-PAGE.md` § 2), `pattern` is refused, and the exact string is asserted with `text`. The page number at the end of a contents or search row, the "p. 2" of an entry in notes & highlights and the percentage on the current contents row are example figures in the pictures; the same pin holds them (`STATE-PAGE.md` § 2, "The display pin"), so they too are asserted with `text` and compared to the pixel. |
| `attrs` | Attribute → exact value; `null` = attribute must be absent. Use for `aria-label`, `aria-expanded`, `aria-pressed`, `data-kind`, `disabled`, `role`. |
| `pseudo` | `::before`, `::after`, `::marker`, `::placeholder`: read that pseudo-element's style. |
| `style` | Computed CSS property → expected value. `"token:<name>"` is looked up in `../tokens/tokens.css` as `--<name>`, using the fixture's theme block when there is one. The browser normalises both sides, so `#1d1914` equals `rgb(29, 25, 20)`. Lengths match within 0.5 px. A property written `"font-family~"` only has to include the text. |
| `box` | `x`, `y`, `width`, `height` in CSS px from the viewport's top-left; give only the sides the design fixes. `tolerance` default 2 px. |
| `anchored` | For a part marked `data-compare="anchored"` (§ 5, difference 3). `dy`: the distance in CSS px from the top of the anchor line's box to the top of the part. `dx`: the same from the left of the anchor line's box to the left of the part. `tolerance` default 2 px. The anchor line is the first line box of the element whose `data-anchor-id` equals the part's `data-anchor` (the last line box when the part has `data-anchor-line="last"`); for `data-anchor="selection"` it is the first line of the live selection. A side that has an offset is not also held by `box`: with `dy`, `box.y` is not asserted; with `dx`, `box.x` is not. Give `box` all the same, with all four numbers from the picture: it tells the script where the picture drew the part. A margin number has `dy` only (its `x` is fixed by the page). The selection bar and the More list that drops from it have `"anchored": {}`, with no offset: production places them by its own rule (`../spec/INTERACTION.md` R-088), so the check proves only that the part hangs on the selection. Their `box` still carries all four numbers from the picture. Of these only `width` and `height` are asserted; `x` and `y` tell the script where the picture drew the part, so that both places are left out of the picture test when the build's rule puts it elsewhere (designer default, `../DESIGNER-DEFAULTS.md` D-208). |

An unknown key, a missing `name` or `selector`, or a `frame` that does not match the file name stops the frame with an error, so a typo cannot quietly check nothing.

### Capitals and small caps

A text check is exact: every letter, every space and the case of every letter. Nothing is compared "without regard to case". Two keys read two different strings:

| Key | What it reads | For "Explain" stored, drawn in small caps as "explain" | For "Structure" stored, drawn as "STRUCTURE" |
|---|---|---|---|
| `text` | What the browser reports as visible (`innerText`): the stored letters after `text-transform`. `font-variant: small-caps` does not change it. | `"explain"` (the CSS is `text-transform: lowercase; font-variant: small-caps`) | `"STRUCTURE"` (the CSS is `text-transform: uppercase`) |
| `domText` | The element's own text as stored (`textContent`), whatever CSS draws | `"Explain"` | `"Structure"` |

Where each string comes from (`../states/STATES.md`, "Copy rules that hold in every frame", row Case):

| String | Where the package gives it |
|---|---|
| As the reader sees it → `text` | The Copy table's string, `copy[].text` in `../states/states.json`: lower case where the screen shows small caps, capitals where it shows capitals |
| As stored → `domText` | For a production string: the spelling the same row gives after "production spells it" (`copy[].note`). For a `new` string: the sentence-case form you store (`TESTS.md` § 5, item 5: "THE END" is stored as "The end") |

So for a string that the screen shows in the case it is stored in, write `text` alone. For a string that CSS draws in another case, write both keys in one check: `text` as the reader sees it and `domText` as stored. CSS sets the case; the stored string is never changed to make a check pass.

Small caps need the `text-transform`: a stored capital under `font-variant: small-caps` alone is drawn as a full-size capital, and the design has none ("moby-dick" in a running head is all small capitals).

A skeleton gives `text` in the case the reader sees, which is the case of the Copy table. A difference of case alone between a skeleton's `text` and the stored string is therefore not a disagreement: keep the skeleton's `text` and add `domText`.

### What every frame's file must contain (the minimum)

| # | Check | Source of the expected value |
|---|---|---|
| 1 | The switch is on: `html[data-new-reader="1"]`; the theme: `[data-testid="lab-root"]` `attrs.data-theme` | The fixture |
| 2 | **Every piece of UI copy visible in the frame**, one `text` check each: header parts, labels, button names, notices, panel rows, hints, counts, times | The exact strings in `../states/states.json` for that frame and `../spec/`. Copy by copy-paste, including `·`, `—`, `’` and spaced capitals. |
| 3 | **Every element the frame introduces or changes** compared with the frame before it in its row: present (`count`), in place (`box`), and its named values (`style` with `token:`): font size, font family, colour, background, border, radius, opacity | `../tokens/tokens.css`, `../tokens/measurements.md` |
| 4 | **Everything the rules say must be absent** in this state, as `count: 0` — for example the notebook button (`../DESIGN-RULES.md` 9.1), teal in Dark (3.2), anything in `../DESIGN-RULES.md` § 14 "Removed" | `../DESIGN-RULES.md` |
| 5 | The book-text container: one `nr-text` per page or column, with its `box` (the margin reader's text column: `x` and `width`) | `../tokens/measurements.md` |
| 5a | Every part marked `data-compare="anchored"`: one check with `anchored` | The skeleton; `../tokens/measurements.md` |
| 6 | For interactive elements shown: accessible name and state (`attrs`: `aria-label`, `aria-expanded`, `aria-pressed`, `aria-current`) | `../spec/INTERACTION.md` |

A frame that differs from its neighbour by one thing still repeats checks 1, 2 and 5; copy the neighbour's file and edit.

Never write an expected value by reading it off your own build. Every expected value comes from the package (tokens, measurements, states, spec, rules). If the package does not give the value, measure it on the frame picture and note that in `../QUESTIONS.md`.

## 7. The report

`compare/report/index.html` — open it in a browser. One section per board section, in board order; inside a section, failures first, worst first. Each frame shows: verdict, compare kind, viewport, the slice it is built in and the slice it is judged in, the three numbers, the count of text regions and the three area shares of § 5, the parts found over book text with their share, the count of anchored parts that moved, the count of assertions, every failed reason, every failed assertion with got ≠ expected, every accepted region with its reason, then **design | built | diff** side by side (click for full size). "Failures only" hides passing frames.

Diff picture: magenta = a differing pixel that counts; orange box = a differing block; blue dashes = a book-text region; pale blue = reflowed text (shown, not counted); grey dashes = ignored or accepted; teal box = an anchored part that moved with its line; purple short dashes = a piece of a text region under a part that lies over the page, judged to the pixel.

`compare/report/results.json` holds the same data for scripts. Per frame it has, among others, `judgedIn`, `ownerSample`, `flowAreaPct`, `acceptedAreaPct`, `anchoredAreaPct`, `anchored`, `overText` (the test ids of the parts over book text), `overTextAreaPct` and `fixtureChanged`.

### The contact sheet and the owner's sample

Every compare run also writes `compare/report/contact-sheet.jpg`: every frame of the run on one picture, the design on the left and the built screen on the right of each pair, with the frame id and verdict over it. The frames with `owner_sample: true` come first and larger (their group has half as many columns), each with a dark frame round it.

For each slice: after the acceptance run (`--slice Sn`), copy its contact sheet to `docs/design/reader-redesign/progress/contact-S<n>.jpg` and commit it with the slice. The owner opens that one picture and looks at the twelve sample pairs. `states.json` fixes the sample: twelve frames per slice, spaced evenly through the frames judged in it. You do not choose them and do not change them.

### The fixtures are locked

`../states/states.lock.json` holds a checksum of every fixture and of every named mark and text set, as handed over. Before any frame runs, the script compares them.

| Case | What happens |
|---|---|
| Every fixture matches | The report says "Every fixture is the one handed over". |
| A fixture differs and `../states/fixture-changes.json` lists it: `[{ "frame": "F021", "reason": "…" }]` (the id of a frame or the name of a set; the reason has 20 or more characters) | The run goes on. The change and its reason are printed first on the console, stand in a red box at the top of the report, and stand on the frame. Copy each one into `../PROGRESS.md` → "For the owner". |
| A fixture differs and is not listed; or a listed fixture does not differ | The script stops with exit code 2. No frame is run. |

A fixture is changed for one reason only: it does not describe the frame (a wrong paragraph, a step that cannot work). It is never changed to make a built screen pass. `states.lock.json` is never edited; `check/check-refs.py` runs the same comparison.

You must open the report and look at every frame of a slice (`../SLICES.md`, acceptance 2). The numbers find most errors; your eyes find wrong icons, wrong fonts that happen to have the same weight, and things that are right in the frame but wrong one state later.

For the final hand-over (`../SLICES.md`, project acceptance 2): run all 351 frames, commit `results.json` as `docs/design/reader-redesign/progress/compare-final.json`, and attach the whole `report/` folder (about 55 MB) to the pull request as a workflow artifact. Do not commit the pictures.

## 8. "Switch off = unchanged"

Each slice must leave the old reader identical (`../SLICES.md`, acceptance 4; `FLAG.md` § 6). The proof is a comparison with zero tolerance of two builds of the old reader: the build of the commit the slice starts from ("before") and the build of the slice's last commit ("after"), both shown by the same harness.

`old-reader.json` lists 18 states `O01`–`O18` with `"newReader": false`: spread (opening, mid-chapter with highlights), margin reader, compare, contents open, Aa open, t menu open, a selection, narration playing, Dark, Modern English, the Bible, a play, phone (reading, t menu, Dark), a guest, a tablet. `--strict` sets every tolerance to zero (pixel tolerance 0.02, no 1 px forgiveness, 0 % pixels, 0 % blocks, no patch). A run with `--design <folder>` compares with pictures taken earlier and exempts nothing: no book-text region, no ignored or accepted region, no anchored part (designer default). Any difference fails.

### Why it works on a commit that has no state page

The harness is not part of the app. `serve.mjs` puts the fixture and `harness.js` into the page as it serves it (`STATE-PAGE.md` § 2); nothing of them is in `dist`. An old-reader fixture sets its state through storage and canned routes only, and its steps find things by production's own names (`lab-…` test ids and classes; `STATE-PAGE.md` § 8, step 3). The page becomes ready on production's own signal, `data-reader-ready` on the reader root. So the `serve.mjs` of the commit you stand on, pointed with `--dist` at the build of an earlier commit, shows that commit's old reader in the 18 states. This is how slice S0 gets its "before": the commit S0 starts from has no `app/scripts/reader-states/`, and it needs none. Harness, fixtures and compare script are the same files in both runs; only `dist` differs. Nothing is ever checked out from another commit into your working tree.

### The procedure

Run it from the repository root, on the slice's last commit, with nothing uncommitted. It needs `app/scripts/reader-states/serve.mjs`, so in slice S0 it runs once the harness is built. The same commands serve every slice.

```
C=docs/design/reader-redesign/build/compare
old() { node $C/compare.cjs --frames $C/old-reader.json --states $C/old-reader.json --no-require-assertions "$@"; }

# 1. "Before": the newest commit of main that this branch contains, built in a second working tree beside the repository.
git fetch origin main
BASE=$(git merge-base HEAD origin/main)
git worktree add --detach ../tinct-before "$BASE"
cp app/.env app/.env.* ../tinct-before/app/ 2>/dev/null || true       # build settings that are not in git, if you have any: both builds must get the same
(cd ../tinct-before/app && npm ci && npm run build)

# 2. "After": this commit, built.
(cd app && npm run build)

# 3. Both builds served by this commit's serve.mjs: "before" on port 3211, "after" on port 3210.
node app/scripts/reader-states/serve.mjs --dist ../tinct-before/app/dist --port 3211 & BEFORE=$!
node app/scripts/reader-states/serve.mjs --port 3210 & AFTER=$!
sleep 2

# 4. The baseline: 18 pictures of "before". Then a second take, compared with the first.
old --base http://127.0.0.1:3211/reader --snapshot /tmp/old-before
old --base http://127.0.0.1:3211/reader --design /tmp/old-before --strict --out /tmp/old-twice

# 5. "After" against the baseline.
old --base http://127.0.0.1:3210/reader --design /tmp/old-before --strict --out /tmp/old-report

# 6. Stop the servers, remove the second working tree.
kill $BEFORE $AFTER
git worktree remove --force ../tinct-before
```

| Step | Must print | If not |
|---|---|---|
| 4, first command | `saved 18 screenshot(s) to /tmp/old-before`, exit code 0 | A state did not become ready on the "before" build: read the reason on its line. A fixture that cannot reach its state on production's reader is wrong; correct `old-reader.json` (below). |
| 4, second command | `18 pass, 0 fail, 0 manual`, exit code 0 | A state that differs between two takes of the same build has something unfrozen in it (a clock, an animation). Freeze it in that state's fixture, take the baseline again (both commands), until two takes agree on all 18. |
| 5 | `18 pass, 0 fail, 0 manual`, exit code 0 | The slice changed the old reader. Open `/tmp/old-report/index.html`, find the edit to shared code or CSS and move it behind the switch (`FLAG.md` § 5). |

A change to `old-reader.json` made for step 4 is written in `../PROGRESS.md` with the state id and what was frozen. No state is dropped. Because both runs read the same `old-reader.json`, such a change can never show as a difference by itself.

The only accepted cause of a difference in step 5 is a change to the old reader that came from `main` and is not yours. It cannot appear when the branch contains that change, because "before" is then built from a commit that has it too. If it appears, the branch is behind: bring the branch up to the newest `main` and run the procedure again; `git merge-base` then names the newer commit.

Record in `../PROGRESS.md`, for each slice: the hash of `$BASE`, and the three lines of the table.

### What this proves, and what it does not

It proves: in these 18 states, given the same stored data, the same canned answers and the same input, the build after the slice draws every pixel of the old reader as the build before the slice does.

It does not prove:

| Not proved here | Proved by |
|---|---|
| States other than the 18 | The existing suites of `TESTS.md` § 1–2, unedited and green |
| Behaviour, stored data, network requests, the `<html>` and root attributes | `FLAG.md` § 6, the other rows: `check-new-reader-off.mjs`, the position and sync suites, the cross-switch tests |
| That the harness shows the old reader as a real visit does | Nothing here. Both sides use the same harness, so a fault in it shows on both sides and cancels out. That is why these 18 pictures are only ever compared with each other, never with a design frame. |
| The Worker and real accounts | `serve.mjs` answers `/api/` itself; production checks are in `RELEASE.md` |

## 9. Dark, largest text, smallest text: the audit

Project acceptance 3 (`../SLICES.md`) asks for every state in the Dark theme and at the smallest and largest text size with nothing clipped and nothing overlapping. There are no design frames for those 351 × 3 combinations, so this is an audit, not a picture comparison.

The command:

```
node …/compare.cjs --base http://127.0.0.1:3210/reader --audit-all
```

It makes three runs over all 351 states, each with one address override of the state page (`STATE-PAGE.md` § 3): `theme=dark`, `textSize=largest`, `textSize=smallest`. In each run it loads every state, does everything § 3 lists up to the picture, and looks for problems. Reports go to `report/audit-dark/`, `report/audit-largest/` and `report/audit-smallest/`. The last line it prints is `audit: <n> problem(s) in 3 runs`.

**The pass test: the last line is `audit: 0 problem(s) in 3 runs` and the exit code is 0.**

A problem is: an element with a test id clipped by its container or by the window; or two text boxes in the same container that intersect. A card or panel lying over the page is not an overlap. In full:

| Problem | Counted when |
|---|---|
| Clipped by its container | An element with a `data-testid` starting `nr-` reaches more than 1 px outside an ancestor that hides overflow (`overflow: hidden` or `clip`). An ancestor that scrolls does not clip. |
| Clipped by the window | Such an element reaches more than 1 px outside the window and no scrolling ancestor holds it. |
| Its own text cut off | Such an element holds text directly, hides overflow, and has more content than box (more than 1 px). |
| Two text boxes intersect | Two elements with a `data-testid` starting `nr-` that each hold text directly, with the same nearest ancestor that has such a test id, lie on each other by more than 1 px each way. Neither contains the other. |
| Sideways scroll | The page is wider than the window. |
| Nothing new | No `nr-` element is visible (the switch is off or the state did not load). |

Not examined: anything inside book text (`data-compare="flow"`); a card, a panel, the ribbon or a notice lying over the page (they are in different containers). Two marks exist for a deliberate case, and each use is listed in `../PROGRESS.md` → "For the owner": `data-audit="clip-ok"` on an element whose clipping is designed, and `data-audit="over-ok"` on a text box that is designed to lie on another.

`--audit` alone makes one such run of whatever address `--base` names (`--base "http://127.0.0.1:3210/reader?theme=white" --audit`).

Each audit report shows the built screenshot beside the design frame for reference. Look through the Dark report by eye as well: the audit cannot see a colour that is wrong for Dark (`../DESIGN-RULES.md` § 3).

## 10. Where compare runs

| Where | What runs |
|---|---|
| Your machine, while building a frame | `--only <ids>` against the dev server's state page or `serve.mjs` |
| Before opening a slice's pull request | `--slice Sn`, all earlier slices again (`--slice S1`, … — a later slice must not break an earlier frame), the old-reader baseline (§ 8), `--self-test`; then the slice's contact sheet is committed (§ 7) |
| CI | The job `new-reader` of `.github/workflows/verify.yml`, added in slice S0 (`TESTS.md` § 7 says how the job is wired; the steps below are its compare part). It makes no network calls beyond `127.0.0.1`. |

The compare steps of the `new-reader` job, in this order, after the `prepare` action has built `app/dist` and installed Chromium. The job's default working directory is `app`, like every job in that file.

```yaml
      # The job's checkout step needs the pull request's base commit as well:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 2          # on a pull request HEAD is the merge commit and HEAD^1 is the base (verify.yml, job `changes`)

      # … the prepare action (id: prepare) and the check-new-reader-*.mjs steps (TESTS.md § 7) …

      - name: The compare script tests itself
        if: ${{ !cancelled() && steps.prepare.outcome == 'success' }}
        run: node ../docs/design/reader-redesign/build/compare/compare.cjs --self-test --out /tmp/compare-self-test
      - name: Start the state page
        if: ${{ !cancelled() && steps.prepare.outcome == 'success' }}
        run: |
          node scripts/reader-states/serve.mjs --port 3210 > /tmp/serve-3210.log 2>&1 &
          for i in $(seq 1 50); do curl -sf -o /dev/null http://127.0.0.1:3210/reader && break; sleep 0.2; done
      - name: Every fixture boots
        if: ${{ !cancelled() && steps.prepare.outcome == 'success' }}
        run: node ../docs/design/reader-redesign/build/compare/compare.cjs --base http://127.0.0.1:3210/reader --boot --out artifacts/new-reader/boot
      # One step like this per finished slice. The pull request of slice Sn adds the step for Sn; none exists in S0.
      - name: Compare S1
        if: ${{ !cancelled() && steps.prepare.outcome == 'success' }}
        run: node ../docs/design/reader-redesign/build/compare/compare.cjs --base http://127.0.0.1:3210/reader --slice S1 --out artifacts/new-reader/compare-S1
      - name: Old reader unchanged (COMPARE.md § 8)
        if: ${{ !cancelled() && steps.prepare.outcome == 'success' && github.event_name == 'pull_request' && startsWith(github.head_ref, 'reader-redesign/') }}
        working-directory: .
        run: |
          C=docs/design/reader-redesign/build/compare
          old() { node $C/compare.cjs --frames $C/old-reader.json --states $C/old-reader.json --no-require-assertions "$@"; }
          git worktree add --detach ../tinct-before HEAD^1
          (cd ../tinct-before/app && npm ci && CI=true npm run build)
          node app/scripts/reader-states/serve.mjs --dist ../tinct-before/app/dist --port 3211 > /tmp/serve-3211.log 2>&1 &
          for i in $(seq 1 50); do curl -sf -o /dev/null http://127.0.0.1:3211/reader && break; sleep 0.2; done
          old --base http://127.0.0.1:3211/reader --snapshot /tmp/old-before
          old --base http://127.0.0.1:3211/reader --design /tmp/old-before --strict --out app/artifacts/new-reader/old-twice
          old --base http://127.0.0.1:3210/reader --design /tmp/old-before --strict --out app/artifacts/new-reader/old-reader
      - name: Save the compare reports
        uses: actions/upload-artifact@v4
        continue-on-error: true
        if: always()
        with:
          retention-days: 3
          name: new-reader-compare
          path: app/artifacts/new-reader
```

| About these steps | |
|---|---|
| "Before" in CI | `HEAD^1`: a pull request is checked out as its merge commit, whose first parent is the tip of `main`. It is built in a second working tree with `npm ci` and the same `CI=true npm run build` the `prepare` action runs, and served by the pull request's own `serve.mjs`. |
| Why the old-reader step runs only for `reader-redesign/…` branches | It forbids any change to the old reader's pixels. That is this project's rule for its own slices (`RELEASE.md` § 3 names the branches `reader-redesign/s<N>-<two-words>`). Another pull request may change the old reader on purpose and must not be failed by it. On a push to `main` and on the nightly run there is no "before", and the step is skipped (designer default). |
| A background server | A process started with `&` in a step keeps running for the rest of the job. The `curl` loop waits until it answers. |
| `if:` on every step | The same condition the steps of `reader-panels` carry, so that one failing check does not hide the others. |
| Reports | The compare runs write under `app/artifacts/new-reader/`, which the last step uploads. `app/artifacts/` is where the existing jobs put their pictures. |

On your machine the same comparison is § 8's procedure, where "before" is `git merge-base HEAD origin/main`. On a branch that is up to date with `main` the two name the same commit.

The design pictures were rendered by headless Chromium on Linux. Run compare on Linux (CI's `ubuntu-24.04`, or the Playwright Docker image) with the Chromium version pinned by `app/package-lock.json`; text rasterises differently on macOS and Windows and will fail the pixel test for reasons that are not yours. On another system use it for assertions and as a visual aid only; the verdict that counts is CI's.
