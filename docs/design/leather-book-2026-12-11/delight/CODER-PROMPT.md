# Prompt for the coding session: leather book, Book and Scroll modes, Original by default

Everything below the line is the brief for a new Claude Code session on `anderskhv/tinct` (default branch). It is
self-contained and meant to run in one go: the session should not need Anders until its final report.

---

You are assigned a coding and release task on Tinct (Anders, 16 December 2026). Build the reader design in
`docs/design/leather-book-2026-12-11/delight/` **exactly as designed**, and change the default edition to the original.
Do all of it in this one session, start to finish, without stopping to ask between steps. Follow `AGENTS.md` and
`CLAUDE.md` (deploy-after-verify, never raw wrangler, zero Anthropic API spend, reader position invariants, privacy
notice, serialized releases).

## The rule that matters most: port, don't reinterpret

The design was iterated frame by frame with Anders until he approved every frame. He does not want another round.

- **The reference code is the design.** `delight/delight.js` (studies, geometry, drawing, styles) and
  `plate/book-plate.js` are not sketches to take inspiration from. Port their logic, constants, timings, easing
  curves, sizes, colours, CSS and copy **verbatim** into the app (TypeScript, the app's own components), changing only
  what the app's structure forces (names, imports, where state lives). If you catch yourself choosing a value, a curve
  or a colour, stop: it is already in the reference. Find it there.
- **Every value is relative to the book's page block** (`G.W`, `G.H`, `G.mid`: the two-page block's width, height
  and middle, as `geom()` reads them). Map `G` to the app's page box and every value carries over at any size.
- **Prove parity with numbers and pixels, not by eye** (see "Proof"). A step is done when it measurably matches the
  reference, not when it looks right to you.
- Where the reference and `delight/PROPOSAL.md` disagree, `PROPOSAL.md` wins. Where something truly cannot be matched,
  build the closest exact match, note why with the measured difference, and carry on; it goes in the final report.
  Do not stop the session for it and do not invent a different design.

## Get the design

The design lives on branch `claude/native-app-layer`. Do not merge that branch. Bring only the design folder into a
branch from `main`:

    git fetch origin claude/native-app-layer
    git checkout origin/claude/native-app-layer -- docs/design/leather-book-2026-12-11

Read, in this order:

1. `delight/PROPOSAL.md`: the spec. Its "Q&A: what changes and what doesn't" section first, then the rulings, layout
   by device, names, timings, sizes and the acceptance list.
2. `delight/delight.js`, all of it, and `plate/book-plate.js`. Run them: `python3 -m http.server 8765` from
   `docs/design/leather-book-2026-12-11`, then `http://localhost:8765/delight/index.html?covers=inset&play=open&v=after`
   (`play=` takes any study name; add `mode=scroll` for the Scroll studies, `phone=1` with a 390 × 844 window for the
   phone, `cover=navy` etc. for a leather). `window.study.setup(name, variant)` then `window.study.frame(t)` renders
   any exact frame.
3. The review page Anders approved, with every video: https://claude.ai/artifact/KgQ3qxiqBnJw7rEnn3oAwM (the same
   files are in `delight/media/p/`).

## What to port, and from where

| In the app | Port from (`delight/delight.js` unless noted) |
|---|---|
| Easing | `bezier()`, `E` (inOut, out, turn, back, in), `EMPH`; helpers `seg`, `lerp`, `clamp` |
| Leaf turn for the opening (board swing, flyleaf turn) | `class Leaf` (strips, perspective `D = 5600`, lighting `tone()`, cast shadow), `pageBend`, `turnPhi`, `rigidPhi` |
| Hardcover: leather, groove, rules, gold title, the painting set in | `coverURL`, `drawCover` (style `inset`), `handoff/leather-grain.webp`, `plate/covers.json`, `plate/cover-map.json` |
| Marbled endpaper, one per leather | `marble()` (palette from the binding colour), `leftHalfURL({ pastedown })` |
| Endpaper and flyleaf in the page's true shape | `edgeCut`, `pageShape`, `shapeFace`; the flyleaf is `new Leaf({ w: shp.w, h: shp.h, top: 0, … })` as in `S.open.setup` |
| Page stacks by reading progress (none on the first page) | `plate/book-plate.js` `layout()`: `cutL = (L1 - L0) * (1 - p)`, `cutR = (R1 - R0) * p` → `app/src/lab/newReader/realism/plateGeometry.ts`; pass progress everywhere the plate is drawn |
| Shelf → book flight, board, glide to centre, flyleaf turn, progress line, quiet top bar | `S.fromlib` (variants `after`, `return`), `S.open` (`after`, `return`) |
| Direct link / refresh (no flight, neutral room) | `S.open` on the room background |
| Turn tabs (hover only, hidden by keys) | `turnTab`, `S.turntab`, `.turntab` CSS |
| Title page on the flyleaf, Scroll sheet and phone | `flyleafHTML`; CSS `.flyleaf .nr-tp-*` (whole-book line incl. `translateY(72px)`, band), `.scrollmode-root .flyleaf …`, phone `.pho .sheet .pwhole / .pswipe / .pband` |
| Chapter head without the rule | `.chd` markup (no `.cr`) |
| Scroll mode | `buildScroll`, `scrollGeo`, `setScroll`, `placeEnd`, `S.scrollread`, `S.scrollend`, `S.fromlib.scrollFrame`, `QUIET = .5` |
| Phone opening | `S.phonemorph` (all of `setup` and `frame`, the `.pho` CSS) |
| All visual constants | the styles block at the end of `delight.js` (`// ——— styles`) and `delight/index.html` |

## What must not change

- **The text page.** One change only: remove the rule under the chapter title, everywhere. Chapter heads,
  Primer · Summary, the hint line, drop caps, speaker names, stage directions, folios, type sizes and measure stay as
  production sets them. References: `media/p/ref-page-frankenstein.jpg`, `media/p/ref-title-frankenstein.jpg`.
- **The title page** (`.nr-tp`, `app/src/lab/newReader/opening/NrFrontMatter.tsx`) keeps its words and behaviour,
  except: the whole-book line set like today's Colossians title page (⁂ on its own line, then
  "Primer · Character gallery · Summary" in plain italic, widely spaced, halfway between the difficulty line and the
  account band; no "The whole book", not link-styled); no ← on it inside the book (Book, Scroll; the phone keeps its
  ←); the account line on a tinted band at the page's foot.
- **The phone reader.** Only the way into it changes, and the front-matter pages go.
- **Compare.** Same opening; once open, laid out as today.
- **Ordinary page turns** in the reader stay production's. The ported `Leaf` is for the opening (board, flyleaf).
- **Reading position.** Never lost on iPad rotation, Book ↔ Scroll, or an edition change.

## Build in this order: one PR each, each merged and deployed before the next, all in this session

1. **Original is the default edition** (replaces the 25 Sep 2026 ruling). New readers get the book's original English;
   Compare defaults to Tinct Modern English where there is one. Policy in `app/src/data/editionDefaults.ts`
   (`defaultPrimaryEditionKey`, `defaultCompareEditionKey`); also the fallback in `app/src/lab/readerBoot.ts`, any
   hard-coded default in `app/public/lab/library_2/app.js` (`settleEdition`, `choices`, `pairedCompare`), the
   onboarding and handoff paths, and the tests. Keep: a saved edition always wins; `MACHINE_MADE_ORIGINALS` are never
   a default; the Bible keeps BSB. For translations "original" = `original-en`, never a non-English text. Log it in
   `DECISIONS.md`.
2. **Names and layout by device.** Two-page → Book, Margin → Scroll, theme Book → Paper, "Whole-book scroll" →
   "Continue into the next chapter" (`app/src/i18n/readerCopy.ts`). iPad upright = the phone reader; iPad sideways =
   Book (`app/src/lab/labDesktopLayout.ts` and its test; cite the 16 Dec ruling).
3. **Title page, front matter, turn tabs, quiet top bar, stacks.** Front-matter pages go on every surface
   (Introduction + Structure → the whole-book Primer; People → Character gallery, both opened from the whole-book
   line; author block and ideas dropped). The title page changes above. The rule under chapter titles goes. Turn tabs
   (`lab-page-prev` / `lab-page-next`) on the page edges, shown only while a pointer is over the book (150 ms), hidden
   when a key turns the page until the pointer moves, never on touch. Openings land with the top bar quiet (desktop:
   "← Title · Chapter" faint; the rest on hover and keyboard focus). The progress line just appears at the end of an
   animation. Page stacks follow reading progress fully.
4. **Book mode opening** (desktop and iPad sideways): shelf covers, flight, board, endpaper, flyleaf, the turn to
   blank | page 1, paging back over the endpaper, direct link on the neutral room, a returning reader straight to
   their page. All six leathers.
5. **Scroll mode**: rollers, unroll, lower roller at the chapter's end, fixed top roller, the bar hiding on scroll down
   and returning in full on scroll up, the title page at the head of the sheet.
6. **Phone opening**: `S.phonemorph`, landing on today's phone title page with the changes; reduced motion = a 200 ms
   crossfade.

Steps 3–6 sit behind the new reader (`newReader`), as the rest of it does. Step 1 applies to everyone.

Other sessions may be releasing at the same time (one is working on the new-reader switch-over). Releases are
serialized: before each merge, fetch `main`, merge it into your branch, rerun the checks, and never deploy while
another deploy is in flight (check `AGENTS.md` for how release ownership is claimed).

## Proof: parity with the reference, before each merge

1. **A manual clock.** Write every ported animation, like the reference, as a pure function of time (`frame(t)`),
   driven by `requestAnimationFrame` in normal use. Add a hook that only activates with a query (e.g.
   `?animClock=manual`, `window.__tinctAnim.frame(name, t)`) so Playwright can set `t` exactly. It does nothing
   without the query.
2. **Motion parity (unit tests).** Export each animation's timeline values (board angle, `po` / `pf`, glide shift,
   leaf `phi(u)`, flight rect, phone `ang` / `k` / `g`, scroll offsets, bar and tab opacity) and test them against the
   reference functions at 60 timestamps across each animation, with the same page box. Equal to 1e-6.
3. **Pixel parity (Playwright).** For each animation, render the reference (`delight/capture.cjs`, job format at its
   top) and your build at the same size (1440 × 900 desktop, 390 × 844 phone, dpr 1) at the same 24 timestamps. Diff
   the frames with the text blurred 3 px on both (the book's words may wrap differently; the frame around them may
   not). Pass: mean difference under 2/255 and no 32 × 32 block above 12/255. Diff the stills too: `endpaper-*` and
   `first-*` for all six leathers, `flyleaf`, `scroll-reading`, `phone-title-proposed`.
4. A failure means fixing your build, never the threshold or the reference. Keep the diff images.
5. `npm test`, `npm run build` and the committed-files build from the Pre-Deploy Checklist pass. Run `PROPOSAL.md`'s
   frame-by-frame acceptance list on your recording. For step 1, check in a private window that a new book opens in
   the original and a book read in Modern English still opens in Modern English.
6. Re-read your diff adversarially. Then merge to `main` and deploy per `AGENTS.md` (Anders does not approve merges),
   run the smoke test, check https://tinct.app with `?newReader=1`, and go straight on to the next step.

## Report, once, at the end

To Anders, short:

- the six PR links, each shipped;
- per animation: one contact sheet, reference row above your row at the same timestamps, with the measured diff;
- anything you could not match exactly, with the reason and the measured difference.
