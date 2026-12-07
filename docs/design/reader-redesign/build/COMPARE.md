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
| Slice S0: every fixture boots (`STATE-PAGE.md` § 8) | `… --base http://127.0.0.1:3210/reader --boot` |
| Dark, largest text, smallest text (§ 9) | `… --base http://127.0.0.1:3210/reader --audit-all` |
| Reference mode, no app | `node docs/design/reader-redesign/build/compare/compare.cjs` |
| The script's own fault test | `node docs/design/reader-redesign/build/compare/compare.cjs --self-test` |
| Help | `… --help` |

`--base` is the state page (`STATE-PAGE.md`). The script appends `?state=F021` (or `&state=F021` if the address already has a query). Start the state page first: `cd app && npm run build && node scripts/reader-states/serve.mjs`.

**Reference mode** is what works today, before any app code exists: with no `--base`, each frame is rendered from `../reference/<Fnnn>-*.html` when that file exists, otherwise from the design picture itself. **The one change that points it at the app is adding `--base <state page address>`.** Nothing else changes.

What a reference run proves: the script runs on this machine, every frame has a picture, and each reference page still draws its picture. What it does not prove: anything about assertions, book-text regions, anchored parts, steps or the state page. The reference pages carry no `data-testid` and no `data-compare`, so none of those is exercised. The example below exercises them.

Exit code: `0` all compared frames pass; `1` at least one fails; `2` the script could not run (bad argument, missing file, a fixture that was changed without being listed (§ 7), no frames match — `--slice S0` matches nothing, because no frame is judged in S0).

Other options: `--out <dir>` (report folder), `--concurrency <n>` (default 4), `--timeout <ms>` (default 30000 per frame), `--png` (lossless report pictures), `--states`, `--assertions`, `--tokens`, `--errata`, `--frames`, `--reference` (other locations for the inputs), `--strict`, `--design`, `--snapshot` (§ 8), `--audit` (one audit run, § 9). `--no-require-assertions` is for the old-reader baseline of § 8 only; a slice's acceptance run never carries it.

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

0. Before any frame: every fixture is checked against `../states/states.lock.json` (§ 7). An unlisted change stops the run with exit code 2.
1. The frame's fixture is read from `../states/states.json` (viewport, scale, theme, steps), with the frame's `compare` kind, its `slice`, its `judged_in`, its `owner_sample` and its `errata` list (the rows of `../ERRATA.md` that name the frame). The script has a small table of its own for kind and slice; it is used only for a frame list that lacks those fields. Without a fixture the viewport comes from the picture: 780×1688 → 390×844 at 2×; anything else → the picture's size at 1×.
2. A fresh browser context opens at that viewport: service workers blocked, UTC, `en-US`, light colour scheme, touch on for phone and tablet layouts, reduced motion when the fixture says so. Every request to a host other than the state page's is blocked and reported.
3. The state page loads. The script waits for `<html data-state-ready="true">` or `data-state-error`.
4. In this order (`STATE-PAGE.md` § 5): the page is scrolled to `state.scroll`; the fixture's `steps` run with real mouse and keyboard; `nr-talk-mute` and `nr-talk-minimise` are clicked when `state.talk` asks; the top bar is brought to `state.header`; `state.open` is checked; `state.motion` is frozen at the given point.
5. The frame's assertions run in the page (§ 6).
6. A screenshot is taken at device scale with the caret hidden, and with animations fast-forwarded to their end unless a motion was frozen.
7. Screenshot and design picture are compared (§ 4).
8. The frame passes only if the picture comparison passes **and** every assertion passes **and** the page raised no error, blocked no request and reported no state error.

## 4. The picture comparison and its thresholds

Three measurements, each over the part of the screen that is not book text, not an ignored or accepted region and not the place of an anchored part that moved with its line (§ 5). All three must pass.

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

A full reference-mode run over all 351 frames on the same day: 341 pass, 2 fail, 8 manual, in under 4 min, report 61 MB. Its last line: `kinds: 327 pixel, 16 structural, 8 manual · 197 frame(s) carry an erratum · tokens: 217 from tokens/tokens.css`. The two failures are F080 and F087 (phone): the reference page draws the gold underline under "fixed in ocean reveries" slightly heavier than the picture, which gives 20 differing blocks in one patch. The picture is right (`../README.md` § 4 puts the frame above the reference page); nothing in the app depends on it. In reference mode expect exactly these two failures and exit code 1.

Two things the table tells you:

1. **The picture test forgives a 1 px move and a colour that is off by up to 6 levels.** It cannot tell `#1d1914` from `#211c17`. Exact colours, sizes and positions are therefore proved by assertions (§ 6), not by pixels. Both are required.
2. **A small, faint element can slip under "largest patch".** In the example run, a dimmed header drawn 3 px too low scored pixels 0.06 %, blocks 0.07 %, largest patch 5 — a pass on pixels alone; the `box` assertion caught it. Every small fixed element (icons, folios, running heads, labels, margin numbers) needs a `box` assertion.

Run `--self-test` again after any change to `compare.cjs`; it must print `self-test passed`.

## 5. Differences that are allowed, and how each is declared

Nothing is allowed silently. There are exactly six ways a built screen may differ from its frame.

| # | Difference | Rule | How it is declared |
|---|---|---|---|
| 1 | **Anti-aliasing and sub-pixel placement** | Up to 1 CSS px, as measured above | Built into the thresholds. Nothing to declare. |
| 2 | **Book text breaks differently** (reflow, hyphenation, justification, a different last line) | Allowed only inside containers of book text: the page text block, margin-reader text, compare columns, quoted passages inside cards. The region's box must match the design (assert it with `box`) and its mean colour must stay within 6. | The app puts `data-compare="flow"` on the text container (and `data-testid="nr-text"`). The script reads the rectangles from the page. UI copy — headers, labels, buttons, notices, panel rows, running heads, folios — is **never** flow: it is short, fixed and must match to the pixel and to the character. |
| 3 | **A part anchored to a text line moved with its line** | Only: a margin number, a note line in the notes column, a card that opens from a passage on a desktop or tablet layout (under or over its line on the spread, beside it in the notes column), the selection bar, the wash on the spoken word. A phone sheet is not anchored: it stands at the bottom of the window. When the passage's line stands elsewhere than in the picture, the part stands elsewhere too. It must keep its distance from that line, its size and its look. | The app puts `data-compare="anchored"` and `data-anchor="<anchor id>"` on the part, and `data-anchor-id="<the same id>"` on the passage (`STATE-PAGE.md` § 6). The frame's assertion file holds one check per such part with the key `anchored` (§ 6): the distance from the anchor line, which the script measures. A part with the attribute and no such check fails the frame. When the part stands more than 2 px from its place in the picture, the script leaves two rectangles out of the picture test: where the part is, and where the picture drew it. |
| 4 | **Content the app cannot hold still** | Only: a blinking caret (already hidden), a video or camera surface, a browser-drawn control the design drew by hand (native scrollbar, native `<select>` arrow). Not: times, dates, progress, counts, streamed text — the state page fixes all of those. | `data-compare="ignore"` on the element. Each use is listed in `../PROGRESS.md` with the reason. Expect fewer than 10 in the whole project (designer default). |
| 5 | **The frame is wrong** | The frame is listed in `../ERRATA.md` (its entry in `../states/states.json` then carries the same rows in `errata`), or it contradicts a numbered rule of `../DESIGN-RULES.md`, and you built the rule, not the frame. Example: F018 draws the margin reader's top bar lit; the build quiets it (rule 6.8). | The script reads the `errata` list itself and prints each frame's rulings in the report ("erratum (build the ruling, not the picture)"). That alone forgives nothing: you still declare where the picture may differ, with an `accept` entry in the frame's assertion file: `{ "rect": [x, y, w, h], "reason": "…" }`, CSS px, reason at least 20 characters. The script refuses an `accept` entry unless the frame has an erratum or the reason names a rule ("rule 5.8", "M-09", "R-060"); a refused entry fails the frame. The 14 frames drawn with another cloth are not declared this way: their fixtures carry `state.cloth` (`DATA.md` § 2), so the build draws the frame's cloth and the whole picture is compared. When one erratum touches many frames (the page buttons under every spread), put it once in `assertions/_accept.json`: `[{ "layout": "spread", "rect": […], "reason": "…" }]` or `[{ "frames": ["F233", "F235"], "rect": […], "reason": "…" }]`; it applies to every frame with that fixture layout or id. An accepted region is left out of the picture test and printed in the report. Accepted and ignored regions together may cover at most 15 % of a frame; above that the frame fails. A frame whose ruling changes more than 15 % of its picture is not declared this way: it is `structural` (below). The erratum that touches the most frames stays inside that limit: when the spread fades to opacity .78 behind an open card (`../spec/MOTION.md` M-15), the book text is a flow region and its mean colour moves by about 2 of 255 (measured on F055), inside the tolerance of 6; declare only the running heads, the folios and the other margin numbers as accepted regions. Every accepted region is also listed in `../PROGRESS.md` → "For the owner". For every accepted region, add an assertion that proves the ruling was built (for the fade: the page's computed opacity; for the header stop button: its `text` or `aria-label`). |
| 6 | **The picture cannot be the test** | Explanation boards; stills from the middle of a motion; frames whose ruling changes more than 15 % of the picture; frames whose content the app draws from another source than the picture's (a PDF's own pages) | `"compare": "manual"` or `"structural"` in `states.json` (below) |

If a difference fits none of the six, the build is wrong. Fix the build.

### How much of a frame may escape the pixel test

For every frame the script prints three shares of the frame's area, on the console line and in the report, and fails a `pixel` frame that is over a cap:

| Share | What it counts | Cap |
|---|---|---|
| `flow` | Book-text regions (difference 2) | By the fixture's layout: `spread` 50 %, `compare` 50 %, `margin` 42 %, `one-pane` 33 %, `tablet-upright` 42 %, `tablet-flat` 55 %, `phone` 66 %, `phone-sideways` 63 %, any other 66 %. Each cap is the share the design's text block takes at the frames' window (`../tokens/measurements.md`, "Geometry as formulas of the window"), with 1 to 3 points of room. |
| `accepted` | Ignored regions and accepted regions (differences 4 and 5) | 15 % |
| `anchored` | The two rectangles of each anchored part that moved (difference 3) | 30 % |

Console line: `12/41 F113 pass   px 0.02% blk 0.00% flow 37.1% accepted 0.4% anchored 0.3%`. The caps are constants at the top of `compare.cjs` (`flowMaxAreaPct`, `acceptMaxAreaPct`, `anchoredMaxAreaPct`). Do not raise them. Do not put `data-compare="flow"` on anything but a container of book text.

### Compare kinds

| `compare` | Picture test | Assertions | Use for |
|---|---|---|---|
| `pixel` (default) | Judged | Required | Every frame that is one app screen at rest |
| `structural` | Shown in the report, not judged | Required, and must include a `box` (or `anchored`) for every element the frame shows and a `text` for every string | A frame whose picture cannot be the test: see the list below |
| `manual` | Shown, not judged | Not required | A frame that is not an app screen. You open it, compare by eye against what you built, and write one line in `../PROGRESS.md`. |

`states.json` marks 327 frames `pixel`, 16 `structural` and 8 `manual`.

| Structural frames | Why the picture is not the test |
|---|---|
| F023, F238, F243, F305 | A still from the middle of a motion. The browser draws the in-between differently from the design tool. |
| F177, F326 | The ruling removes the dimming of the whole page (`../ERRATA.md`). |
| F272, F287, F339 | The ruling fills a page the picture draws blank (`../ERRATA.md`). |
| F137, F138 | The list holds 300 generated entries that quote the edition's text; the picture's rows are other rows (`../ERRATA.md`). |
| F333, F334 | The reader draws the pages of the PDF itself; the picture draws them as set text. |
| F335, F336, F337 | The page shows the fixture's own book ("Symposium"); the picture shows Moby-Dick standing in for it (`../ERRATA.md`). |

A structural frame passes when every assertion passes and the page raised no error. Its picture is in the report and in the contact sheet for the eye.

Manual: F001 and F003 (stills of the opening motion), F074, F075, F076 (close-ups of the highlighter at about three times size), F346 (six initials on a board), F350 (six cloths on a board), F351 (how the cloth is taken from the cover). Their content is still built and still tested — through their neighbours (F002, F004, F069–F073, F347–F349), through `../spec/MOTION.md` and through `DATA.md`.

`states.json` decides the kind per frame. Do not change a frame's kind to make it pass; a change of kind is a `../QUESTIONS.md` entry.

## 6. Assertions — one file per frame

`compare/assertions/<Fnnn>.json`. A frame with no assertion file fails in app mode.

### Start from the skeleton

`compare/skeletons/<Fnnn>.json` exists for every frame. It was generated from the frame's reference page and holds:

| Part | What it is |
|---|---|
| `checks` | One check per main element the frame shows: top bar and its parts, book, pages, running heads, folios, progress line, sheet, notes column, text regions, chapter head, initial, primer line, margin numbers, margin notes, cards, panels, ribbon, selection bar. Each has the selector the new reader must answer to (`STATE-PAGE.md` § 6), the element's box, and its text where it has its own. Margin numbers, margin notes and cards that open from a passage are `anchored`; a card that hangs below its passage also carries the attribute `data-anchor-line` with the value `last`. |
| `copy` | Every string the frame shows outside the book text, in reading order, each with its box `[x, y, width, height]` |
| `errata` | The frame's rulings. The skeleton was read off the picture, so it repeats the picture's mistakes. |

To make the frame's assertion file:

1. Copy `skeletons/<Fnnn>.json` to `assertions/<Fnnn>.json`.
2. For every entry of `errata`: correct each check and each string the ruling changes, so that the file asserts the ruling.
3. For every string in `copy` that no check asserts yet: add a check with the string as `text` and the box as `box`, with the element's selector from `STATE-PAGE.md` § 6.
4. Add the checks of the table "What every frame's file must contain" that are still missing (styles with `token:`, things that must be absent, accessible names).
5. Delete the keys `skeleton`, `what`, `errata` and `copy`. The script fails a frame whose assertion file still has `"skeleton": true`.

A skeleton is never changed and never regenerated by you. `node docs/design/reader-redesign/build/check/make-skeletons.cjs --check` proves the folder is as handed over: it prints `351 skeleton(s) checked; 0 differ`.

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
| `index` | Which match to inspect; default 0. |
| `visible` | Default `true`: has a box, not `display:none`, not `visibility:hidden`, opacity above 0. `false` = must be hidden. |
| `text` | Exact visible text after collapsing white space. |
| `domText` | Exact `textContent`, for copy that CSS changes on screen (small caps typed in lower case). |
| `contains` | Visible text contains this. Book text only. |
| `pattern` | A regular expression the whole visible text must match. Only for a string made of page numbers or percentages (a folio, "page 3 of 20", "14% of chapter") in a frame whose fixture has no `state.pagination`: the numbers then depend on the font files, and only the form is held (`"page \\d+ of \\d+ · \\d+% of chapter"`). In a frame whose fixture has `state.pagination` the numbers are pinned (`STATE-PAGE.md` § 2), `pattern` is refused, and the exact string is asserted with `text`. |
| `attrs` | Attribute → exact value; `null` = attribute must be absent. Use for `aria-label`, `aria-expanded`, `aria-pressed`, `data-kind`, `disabled`, `role`. |
| `pseudo` | `::before`, `::after`, `::marker`, `::placeholder`: read that pseudo-element's style. |
| `style` | Computed CSS property → expected value. `"token:<name>"` is looked up in `../tokens/tokens.css` as `--<name>`, using the fixture's theme block when there is one. The browser normalises both sides, so `#1d1914` equals `rgb(29, 25, 20)`. Lengths match within 0.5 px. A property written `"font-family~"` only has to include the text. |
| `box` | `x`, `y`, `width`, `height` in CSS px from the viewport's top-left; give only the sides the design fixes. `tolerance` default 2 px. |
| `anchored` | For a part marked `data-compare="anchored"` (§ 5, difference 3). `dy`: the distance in CSS px from the top of the anchor line's box to the top of the part. `dx`: the same from the left of the anchor line's box to the left of the part. `tolerance` default 2 px. The anchor line is the first line box of the element whose `data-anchor-id` equals the part's `data-anchor` (the last line box when the part has `data-anchor-line="last"`); for `data-anchor="selection"` it is the first line of the live selection. A side that has an offset is not also held by `box`: with `dy`, `box.y` is not asserted; with `dx`, `box.x` is not. Give `box` all the same, with all four numbers from the picture: it tells the script where the picture drew the part. A margin number has `dy` only (its `x` is fixed by the page). The selection bar has `"anchored": {}` and a `box` with `width` and `height` only: production places it above or below the selection by its own rule (`../spec/INTERACTION.md` R-088), so the check proves only that it hangs on the selection. |

An unknown key, a missing `name` or `selector`, or a `frame` that does not match the file name stops the frame with an error, so a typo cannot quietly check nothing.

### What every frame's file must contain (the minimum)

| # | Check | Source of the expected value |
|---|---|---|
| 1 | The switch is on: `html[data-new-reader="1"]`; the theme: `[data-testid="lab-root"]` `attrs.data-theme` | The fixture |
| 2 | **Every piece of UI copy visible in the frame**, one `text` check each: header parts, labels, button names, notices, panel rows, hints, counts, times | The exact strings in `../states/states.json` for that frame and `../spec/`. Copy by copy-paste, including `·`, `—`, `’` and spaced capitals. |
| 3 | **Every element the frame introduces or changes** compared with the frame before it in its row: present (`count`), in place (`box`), and its named values (`style` with `token:`): font size, font family, colour, background, border, radius, opacity | `../tokens/tokens.css`, `../tokens/measurements.md` |
| 4 | **Everything the rules say must be absent** in this state, as `count: 0` — for example the notebook button (`../DESIGN-RULES.md` 9.1), teal in Dark (3.2), anything in `../DESIGN-RULES.md` § 14 "Removed" | `../DESIGN-RULES.md` |
| 5 | The book-text container: one `nr-text` per page or column, with its `box` | `../tokens/measurements.md` |
| 5a | Every part marked `data-compare="anchored"`: one check with `anchored` | The skeleton; `../tokens/measurements.md` |
| 6 | For interactive elements shown: accessible name and state (`attrs`: `aria-label`, `aria-expanded`, `aria-pressed`, `aria-current`) | `../spec/INTERACTION.md` |

A frame that differs from its neighbour by one thing still repeats checks 1, 2 and 5; copy the neighbour's file and edit.

Never write an expected value by reading it off your own build. Every expected value comes from the package (tokens, measurements, states, spec, rules). If the package does not give the value, measure it on the frame picture and note that in `../QUESTIONS.md`.

## 7. The report

`compare/report/index.html` — open it in a browser. One section per board section, in board order; inside a section, failures first, worst first. Each frame shows: verdict, compare kind, viewport, the slice it is built in and the slice it is judged in, the three numbers, the count of text regions and the three area shares of § 5, the count of anchored parts that moved, the count of assertions, every failed reason, every failed assertion with got ≠ expected, every accepted region with its reason, then **design | built | diff** side by side (click for full size). "Failures only" hides passing frames.

Diff picture: magenta = a differing pixel that counts; orange box = a differing block; blue dashes = a book-text region; pale blue = reflowed text (shown, not counted); grey dashes = ignored or accepted; teal box = an anchored part that moved with its line.

`compare/report/results.json` holds the same data for scripts. Per frame it has, among others, `judgedIn`, `ownerSample`, `flowAreaPct`, `acceptedAreaPct`, `anchoredAreaPct`, `anchored` and `fixtureChanged`.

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

Each slice must leave the old reader identical (`../SLICES.md`, acceptance 4; `FLAG.md` § 6). The proof is a before/after comparison of the old reader with zero tolerance.

```
# before starting the slice, on the commit the slice branches from (build, start serve.mjs, then):
node …/compare.cjs --frames …/compare/old-reader.json --states …/compare/old-reader.json \
     --base http://127.0.0.1:3210/reader --snapshot /tmp/old-before --no-require-assertions

# after the slice, on the slice's last commit (build, start serve.mjs, then):
node …/compare.cjs --frames …/compare/old-reader.json --states …/compare/old-reader.json \
     --base http://127.0.0.1:3210/reader --design /tmp/old-before --strict --no-require-assertions \
     --out /tmp/old-report
```

`old-reader.json` lists 18 states `O01`–`O18` with `"newReader": false`: spread (opening, mid-chapter with highlights), margin reader, compare, contents open, Aa open, t menu open, a selection, narration playing, Dark, Modern English, the Bible, a play, phone (reading, t menu, Dark), a guest, a tablet. `--strict` sets every tolerance to zero (pixel tolerance 0.02, no 1 px forgiveness, 0 % pixels, 0 % blocks, no patch). Any difference fails.

Take the baseline twice before the slice starts. A state that differs between the two takes has something unfrozen in it (a clock, an animation): freeze it in the baseline fixture and take the baseline again, until two takes agree on all 18 states.

```
node …/compare.cjs --frames …/compare/old-reader.json --states …/compare/old-reader.json \
     --base http://127.0.0.1:3210/reader --design /tmp/old-before --strict --no-require-assertions \
     --out /tmp/old-twice        # the second take, compared with the first: all 18 must pass
```

A change to `old-reader.json` made for this is written in `../PROGRESS.md` with the state id and what was frozen. No state is dropped.

All 18 must pass. If one fails, the slice changed the old reader: find the edit to shared code or CSS and move it behind the switch. The only accepted cause of a difference is a change to the old reader that came from `main` and is not yours; then take the "before" snapshot again from the new base.

The state-page harness must itself be unchanged between the two runs, or be proven not to affect old-reader states (run both on the same harness version: check out only `app/src` from the base commit for the "before" build if the harness changed during the slice).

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
| CI | Add a job `compare` to `.github/workflows/verify.yml` in slice S0: build, start `serve.mjs`, run every slice that `../PROGRESS.md` marks done plus the old-reader baseline against a "before" snapshot built from the pull request's base commit; upload `report/` as an artifact. The job is added to `ci-summary`'s `needs`. It makes no network calls beyond `127.0.0.1`. |

The design pictures were rendered by headless Chromium on Linux. Run compare on Linux (CI's `ubuntu-24.04`, or the Playwright Docker image) with the Chromium version pinned by `app/package-lock.json`; text rasterises differently on macOS and Windows and will fail the pixel test for reasons that are not yours. On another system use it for assertions and as a visual aid only; the verdict that counts is CI's.
