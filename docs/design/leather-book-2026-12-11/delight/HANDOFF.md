# STATUS 4b (16 Dec 22:45 UTC): COMPLETE, pushed to claude/delight-4b-opening-wiring (#1123)
- Reader: Book mode opening on the spread (closed book on the room, board swing + glide, marbled endpaper | title page on the right,
  flyleaf turn onto blank | ch 1, paging back over the endpaper, direct link from t=0, after a flight from t=450, rest on reload, resize
  rebuild); returning reader flown from the shelf: board opens onto its page; quiet bar on arrival; plate progress 0.
- Library (switch on, desktop pointer): leather inset shelf covers, flight for first opening and return (library_2/leather-book.js).
- Code: delight/{edges,bookOpening,readerOpening,flyController}.ts lazy; opening/flyTrigger.ts (in the opening chunk) is LabApp's only
  entry: nrOpening.fly(nrDelight, land), flyForward(), flyBack(). LabApp index chunk +170 B gz. V2 118.9 KB (base 118.3): opening chunk
  +325 B (flyTrigger), new-reader CSS +130 B, NrSpreadBook +32 B.
- Checks: vitest 867 files pass; opening 95/95 (updated for Book mode + step 3 ruling); place 120/120; chapter-turn, spread-bible,
  default-layouts, leather gates, off all pass; S1 26/28: V4 fails identically on the base under this machine's load. compare S1/boot
  fail on the base too (base S1: 3 pass, 10 fail).
- Evidence: scratchpad/delight/sheets/*.png (ref row above app row), parity-open/RESULTS*.txt, stills/, retdiff/, webkit/, live/.
- Not done / for Anders: iPad sideways has no plate, so it keeps the old landing; Bible first opening flies, then fades onto its page (no
  board); production paper tone +6/255 and the room's lamp differ from the reference plate; the whole-book line shows only once a reader
  has used selection actions (production rule), while the design shows it always.

# Leather book build: handoff (16 Dec 2026)

Worktree: /home/user/tinct/.claude/worktrees/agent-a3f58ffe6269577fa (now on claude/delight-4-book-opening, clean).
`node_modules` and `dist` deleted: run `npm ci` in app/ first. Build locally with `CI=1 npm run build` (fills the public
Supabase/audio env, as GitHub Actions does); delete dist after. Playwright browsers: PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers.
Every Playwright context: `serviceWorkers: 'block'` and route `**/api/**` to a stub. Nothing merged; merging held.

## Branches (all pushed)
| step | branch | base | PR | state |
|---|---|---|---|---|
| 1 | claude/delight-1-original-default | main | #1112 | done, tests/build green |
| 2 | claude/delight-2-names-layout | main | #1113 | done, tests/build green |
| 3 | claude/delight-3-title-tabs-stacks | main | #1116 | done, tests/build green |
| 4a | claude/delight-4-book-opening | step 3 | #1117 draft | engine only: motion.ts, cover.ts, clock.ts, parity tests (1e-6), cover/marble pixel parity 0/255 |
| 4b | claude/delight-4b-opening-wiring | step 4a | #1123 draft | part 1 only: delight/leafView.ts (LeafView = reference Leaf, FlyingBook = S.fromlib.place), delight/delight.css; DOM parity tests (outerHTML equal at 60 t). NOT wired into library/reader yet |
| 5, 6 | (none yet) | | | not started |

## Step 1 question (coordinator): signed-in reader who never touched "New books open in"
They get **Original**. The library (`src/libraryTwoReading.ts` ~364) consults the profile choice only when it is `'human'`
(or Danish reading languages); otherwise it uses the catalogue default (`defaultPrimaryEditionKey`, now original-en).
So step 1 applies to them. The gap is the other way round: a reader who *explicitly* chose "Modern English" also gets
Original, because the DB default `'modern'` can't be told apart from a real choice.
Proposed fix, no schema change (not implemented): when the reader picks in Settings (`src/cards/cardViews.ts`
`chooseNewBooks`), also store a device flag `tinct:new-books-open-in-chosen = '1'` (localStorage, next to
`NEW_BOOKS_KEY` in `src/social/socialClient.ts`); in libraryTwoReading, use `newBookPrimaryEditionKey(..., 'modern')`
(already returns Modern via `modernPrimaryEditionKey`) only when that flag is set. Limitation: device-local; a
cross-device flag would need a column → Anders. Also add `tinct:new-books-open-in-chosen` to the sign-out wipe review
(`clearLocalUserData` wipes `tinct:*` by default, which is right).

## Next actions
1. Implement the flag above on step 1's branch (+ test), if approved.
2. Step 4 wiring, stacked on #1117 (draft):
   - library: `public/lab/library_2/app.js` — shelf covers via `drawCover` inset (bundle `src/lab/newReader/delight/cover.ts`
     or a JS copy), flight = `flightFrame` (perspective 1700 on wrapper, origin at book centre, fore-edge face, no head
     face, shadow on wrapper); hands off to the reader at t=1520 (`openT`). The existing new-reader opening is
     `openNewReaderBook` in app.js + `src/lab/newReader/opening/openingRun.ts` / `openingScene.ts`.
   - reader: board (Leaf n=24, cover front, pastedown back = plate left half + marble in `pageShape`), endpaper, flyleaf
     (title page on the RIGHT, Leaf over `pageShape('r')`), turn 720 ms `turnPhi`, landing on blank | page 1; paging
     back from ch1 p1 shows endpaper | title page. Live title page DOM at rest; strips only while turning.
     `openFrame` gives every value. Progress line hidden until the end (`footShown`). Plate progress 0 on first opening.
   - direct link: same S.open on the room background; returning reader: no animation.
   - proof: `docs/design/leather-book-2026-12-11/delight/capture.cjs` (serve that folder on :8765) vs the app with
     `?animClock=manual` + `window.__tinctAnim.frame`, 24 timestamps, 1440×900 dpr 1, text blurred 3 px, mean < 2/255,
     no 32×32 block > 12/255. Stills: endpaper-*, first-* (six leathers), flyleaf.
3. Step 5 Scroll: rollers/unroll/lower roller at chapter end/top roller fixed/bar hide-show (`scrollOpenFrame`,
   `scrollReadFrame`, `placeEndFrame`, `lowerRollerTop`); margin reader is `[data-nr-layout="margin"]`
   (NrHeader margin quiet currently hides the bar completely; design wants quiet .5 on arrival, away on scroll down
   (240 ms, rise 6 px), back in full on any scroll up). Title page at the head of the sheet already exists (sheet surface).
4. Step 6 phone: `phoneFrame` (S.phonemorph) from the library's phone shelf into NrFrontMatter's phone welcome page;
   reduced motion = 200 ms crossfade.
5. After "one-shot is live": merge main into each branch (merge commits), expect conflicts in LabApp.tsx, NrHeader.tsx,
   realism/styles.css, plateGeometry.ts, labDesktopLayout.ts; design wins (note in PR + DECISIONS); running heads stay
   removed except Compare (16 Dec ruling).

## Gotchas
- Vitest default env is node: add `// @vitest-environment jsdom` for DOM tests.
- Anything under `src/lab/newReader` imported statically by LabApp breaks `readerInitialGraph.test.ts`; go through
  `nr = newReaderCore()` (`core/index.ts` exports) instead.
- Never edit `src/lab/labPosition*` / `labPositionStore`.
- The parity test evaluates the reference with `new Function` after rewriting `export`/`import.meta`; module lets
  (K, G, fx, cursorEl, start, scrollEl) are set through appended setters.
- Local tools used: scratchpad/delight/tools/*.cjs (edition-check, ipad-check, rotate-check, genesis*, title, cover-parity).

## Update 16 Dec, second builder (worktree agent-a4a61c3c7d26efc87)
- #1112 now carries Anders's ruling (16 Dec): "never change an edition for an already open book, and if we have existing
  users on modern english as their default keep that as their default". `effectiveNewBooksOpenIn()` in
  `src/social/socialClient.ts`; used by `libraryTwoReading.openingEdition`, `labReaderHandoff` (book-only + chapter links;
  chapter links now keep a saved place's edition), Settings display. Signals: chosen flag `tinct:new-books-open-in-chosen`;
  profile `accountCreatedAt < ORIGINAL_DEFAULT_SINCE` sets it; signed-out: a saved place older than the cutoff, latched in
  `tinct:read-before-original-default`. **`ORIGINAL_DEFAULT_SINCE` = 2026-12-17T00:00Z placeholder: set to the release day
  at merge.** main merged into #1112 (b3bfcae5; DECISIONS both sides) because it was `dirty` and CI would not run.
  Browser check on the local build (scratchpad/oneshot/delight-1/): the local server has no edition texts ("temporarily
  unavailable"), so evidence is the text requested: new reader asks original-en only; pre-change reader and a book opened
  in Modern ask modern-en (after the boot preload's original-en guess).
- #1123 (4b part 1). Next, in order: (a) reader-side opening controller: build board `new LeafView({ G, w: G.W/2+G.ov.r,
  h: G.H+G.ov.t+G.ov.b, top: -G.ov.t, n: 24, castShadow: false, front: imageFace(coverURL), back: imageFace(leftHalf
  with pastedown) })` + `.board` class, pastedown face, flyleaf `LeafView` over `pageShape('r')`, drive with `openFrame`
  via clock.ts `play()`; needs a plate canvas for pageShape/leftHalf (production plate: realism/bookPlate.ts /
  plateRuntime.ts) — port `edgeCut`/`pageShape`/`leftHalfURL` against it. Hook point: opening/openingRun.ts
  `runOpening` (spread view) — it currently draws its own board; replace its spread branch. (b) library flight in
  public/lab/library_2/app.js `openNewReaderBook` (~line 488) with FlyingBook + flightFrame (needs a JS copy or bundled
  module). (c) capture + diff tooling vs delight/capture.cjs. Then steps 5 and 6.
- CI: Actions queue was ~30 runs deep; check-runs on the heads above were still queued when I stopped.

## 16 Dec 20:15 UTC: steps now in parallel (4b: this builder; 5 Scroll and 6 phone: two others, branched off #1123 @ 0f131c93d8)

### Shared modules (all in `app/src/lab/newReader/delight/`, on #1123 already unless marked NEW)
- `clock.ts`: `play(name, { dur, frame(t) }, { reducedMotion })` drives any animation from rAF; under `?animClock=manual`
  it only registers it, renders `frame(0)` and resolves at once; Playwright then calls `window.__tinctAnim.frame(name, t)`
  (`names()`, `dur(name)` too). Use one distinct name per animation. Names taken by 4b: `open`, `turn`, `turn-back`,
  (coming) `flight`. Suggested: step 5 `scroll-open`, `scroll-read`, `scroll-end`; step 6 `phone`.
  Manual clock: `play().done` resolves immediately, so do not tear the scene down on `done` when `manualClock()` is true.
- `motion.ts` (parity-tested at 1e-6 against delight.js in `delight.parity.test.ts`): `E`, `EMPH`, `bezier`, `seg`, `lerp`,
  `clamp`, `QUIET`, `D`, `pageBend`, `turnPhi`, `rigidPhi`, `bookGeom(box, phone)`, `closedBookRect`, `leafStrips`,
  `openFrame`, `OPEN_DUR`, `flightFrame`, `FROMLIB_DUR`, `flightBox`, `turnTabFrame`;
  Scroll: `scrollGeo`, `lowerRollerTop`, `placeEndFrame`, `scrollOpenFrame`, `scrollReadFrame`, `scrollEndFrame`;
  phone: `PHONE_DUR`, `phoneBookRect`, `phoneFrame`.
- `leafView.ts`: `LeafView` (reference `Leaf`), `FlyingBook` (reference `S.fromlib.place`), `imageFace`. CSS: `delight.css`
  (imported by leafView; global class names .leaf/.strip/.face/.flywrap/.flybook, no collisions in the app today).
- `cover.ts`: `drawCover(x, w, h, { art, colours, leather, unit, stamp })` (style inset), `marble(w, h, top)`, `endpaperURL`.
- NEW (4b, branch claude/delight-4b-opening-wiring after 21:30 UTC): `edges.ts` (`edgeCut`, `pageShape`, `endpaperShape`,
  `leftHalfURL` against a `PlateSource { canvas, ox, oy, dpr }` = the production plate `.nr-book-plate`),
  `bookOpening.ts` (`mountBookOpening`: S.open split into `open` 0-1800, `turn(±1)` = openFrame(3300 + t), 720 ms),
  `readerOpening.ts` (lazy loader LabApp imports dynamically; reads page block `.lab-page-wrap[data-nr-surface]`, plate,
  `.nr-front.is-landing .nr-front-title`, `leatherCoverForBook`, `coverArtSrc(bookId, { twoX: true })`).
- Pattern for lazy code: LabApp `await import('./newReader/delight/…')` inside the handler/effect; never import
  `src/lab/newReader/*` statically from LabApp (breaks `readerInitialGraph.test.ts`, and S1 V2 ≤ 120 KB).

### Files 4b edits (please stay out, or expect a merge)
- `app/src/lab/LabApp.tsx`: the landing block after `nrTitleInFront` (nrDelightBook / nrFlyStage / nrFlyMount / nrFlyTurn),
  `nrFlyForwardRef` (declared next to `nrTurnBackRef`, consulted first in `goNext`), the `nrTurnBackRef` assignment, and
  `data-nr-fly` on the lab root.
- `app/src/lab/newReader/opening/openingRun.ts`: only the `let mode` line (spread + leather → 'fade'; the reader opens
  the book itself). Steps 5/6 own the 'sheet' and 'page' views of that file; 4b will add the flight for 'spread'.
- `app/src/lab/newReader/opening/styles.css`: one block appended at the end ("Book mode's opening on the leather book").
- `app/public/lab/library_2/app.js`: `openNewReaderBook` (~line 488) and the shelf cover painting (`paintCover`) for the
  inset leather covers + flight. Step 6's phone morph starts from the same tap: coordinate there (phone branch of
  `openNewReaderBook`, `spread` false) and keep the record format (`tinct:opening`, v:1) compatible.

### WebKit: never rely on `backface-visibility` (coordinator, 16 Dec; commit 196d77456a on nr/oneshot-s-review-fixes, ships in release 2)
WebKit ignores `backface-visibility` on leaf strips: production's `core/NrLeafCurl.ts` now swaps each strip's front and
back faces when the strip is edge-on (else the old page shows mirrored over the new one from ~50% of the turn). Any new
face (board, flyleaf, endpaper, scroll sheet, phone card) must do the same and be checked in WebKit frame by frame.
`LeafView.set` already swaps per strip (`visibility` of `fr`/`bk` from `leafStrips(...).front`, i.e. by the strip's own
angle), so it does not depend on `backface-visibility`; `FlyingBook` turns at most 24° so neither face goes past edge-on.

### Tonight's timing rules (coordinator, for all three design builders: 4b, 5, 6)
- No interim pushes to draft PRs (each push queues a full CI run). Push once, when the step is complete and local checks pass.
- Progress note at ~00:00 UTC and on any blocker: a short status at the TOP of this file (done, left, ETA), committed locally.
- Target: step complete by 03:30 UTC. Whatever can't be ready ships behind the new reader flag with a fallback that skips
  the animation; list what is missing.
- Flag: the new design stays behind the test link (`?newReader=1&sharedReader=1`); not on for everyone (Anders).

## Step 5 (Scroll) — 22:35 UTC, PR #1138 (draft, on #1123)
Shared-file edits, all small: `delight/clock.ts` + `register(name, anim)` (manual-clock-only registration, no frame);
`opening/openingRun.ts` one line after `let mode` (sheet + leather → 'settle'; the reader unrolls); `core/NrHeader.tsx`
(scroll handler returns early under `data-nr-scroll`, a listener for `nr-scroll-bar`, thin line off in Scroll);
`LabApp.tsx` one block after `nrFrontShown` (lazy `import('./newReader/delight/scrollMode')`). Animation names: `scroll-open`,
`scroll-read`, `scroll-end`. If 4b adds the library flight for the scroll variant, hand off to the reader's `scroll-open` at
1500–1540 ms (pass `from` rect to `mountScrollMode` to run the whole 0–3600 timeline instead).
