# S7b — tablet, narrow window, accessibility, free mode, pages that fail, edge cases

Part S7b of slice S7 (split approved 8 Dec 2026, `progress/S7.md`), branch `reader-redesign/s7b-edges`, cut from `origin/reader-redesign/s1-core-reading` (`775dba0`) with S7's prep commits, then `origin/reader-redesign/s7-editions` merged in twice (so the S7 integrator's merge of this branch is clean). Built in `app/src/lab/newReader/editions/edges/` and `editions/edges.css`, words in `app/src/i18n/newReaderCopy/s7b.ts`, state-page add-on `app/scripts/reader-states/harness.d/s7b-edges.js`, decisions in `progress/S7b-questions.md` (Q-S7b-01 to Q-S7b-16). The S7 integrator (`reader-redesign/s7-editions`) merges this branch and runs `compare.cjs --slice S7` over all 64 frames.

## What S7b built

| Part | Frames | Where |
|---|---|---|
| One page in a desktop window up to 1100 px; one tall page on a tablet upright; the spread scaled to the height on a tablet lying flat. The stored layout is never written; crossing the breakpoint carries the place as a layout switch does; words per page are measured per pane | F032, F034, F035 (N-05, N-62; rules 4.2, 4.5, 4.6) | `edges/pane.ts`, `edges/NrPaneBook.tsx`, `edges.css`; LabApp `nrPane`/`nrSingle` (desktop paging without the spread), `LabPassage` head in the column |
| A page that fails: the edition ("choose another edition · return to the library") and a chapter ("try again · back to chapter {n}"), on the page itself; the bar names the chapter | F273, F274 (N-64; rule 12.2) | `edges/NrLoadError.tsx`, `edges/chapterTitle.ts`; LabApp keeps production's block for the switch off |
| The t's name and key as a tooltip on keyboard focus and after 600 ms of hover; focus ring 2 px / 2 px; the book names its motion (`data-motion="fade"` under reduced motion); the two-line initial at the largest sizes; the phone's whole lines at 2.2; the text block justified with long words breaking | F304–F307 (N-65; rules 17.1–17.4) | `edges/NrTooltip.tsx`, `edges.css`; seam `initialLines`; `NrSpreadBook` `motion` |
| Free mode: "original · modern · both" before the t (no ▶, no Aa, no edition part, no ∨), "original · modern" at the phone's foot beside the page line, production's source line under the chapter name, the first-visit hint kept | F327, F329 (N-66; rules 16.2a, 7.11) | `edges/NrFreeSwitch.tsx`, `edges/NrEditionSource.tsx`; NrHeader `chapterChevron` |
| Chapter progress by default in the new reader (rules 5.8, 7.3) | F338–F345 feet | LabApp `progressModeFor` (S7 made the same change; merged) |
| Edge heads: "I. Name" and name-only chapters get their unit line and a number-first label ("Chapter 3 — A Case of Identity", pill "3 · …"); a chapter in a part reads "Book I · Chapter I"; a long book title steps down or sets on two balanced lines; a part's title page faces its first chapter on the spread with "{n} chapters · about 1 hour"; a letter's address and date lines first, the initial on its body; the phone bar's short title | F338, F341, F342, F345 (N-60, N-61; rules 16.3, 7.1) | `edges/heads.ts`, `edges/NrPartTitle.tsx`, `edges/letters.ts`; seam `titleFit` |

Taken from S7: `NrChapterArgument` (F339, F340), as S7 left it; it already sets the argument in two lines with "…" and opens on a click.

## Compare (state page, this branch's production build, Playwright 1.58.2's full Chromium)

`compare.cjs --only <the 24 S7b frames> --concurrency 2`, final run on the last commit (22:10 UTC, 8 Dec): **7 pass, 17 fail**; contact sheet `progress/contact-S7b.jpg`. I looked at every frame side by side in the report.

| Frame | Result | Why it fails |
|---|---|---|
| F032, F035, F273, F274, F306, F307, F345 | pass | — |
| F033, F308, F309, F310 | fail | S3's selection bar and S4's cards and sheets do not exist yet (their steps time out) |
| F034, F304, F305 | fail | S3's margin numbers and marked passages (text-region colour, `nr-margin-number`); every S7b check of theirs passes (geometry, tooltip, ring, `data-motion`) |
| F328 | fail | free mode's Both is S7's Compare spread (built on `s7-editions`) |
| F327, F329 | fail (pixels 0.40 %, 0.79 %) | the errata's own regions: the header without its edition part (F327) and the phone's page line in its one form beside the switch (F329). Every assertion of F329 passes; F327's header boxes are the picture's (Q-S7b-14). Each frame needs `accept` regions for its errata |
| F338, F339, F340, F341, F342, F343, F344 | fail | assertion files written from the pictures against an erratum or the data (Q-S7b-14); F343's verse lines and line numbers are not built (Q-S7b-16); F341's pill reports the whole name (CSS cut) |

Six assertion files were corrected with the owner's approval (F304, F306, F307, F327, F338, F342; Q-S7b-12).

S1's acceptance run on the same build: `--slice S1`: **13 pass, 0 fail, 3 manual** (F023 included).

## Checks

- `check-new-reader-off.mjs`: 20 of 20 (switch off: no attribute, no new chunk; on and off as before).
- `check-new-reader-place-s7b.mjs` (new; P2 for the panes): 4 of 4 — the spread narrowed to one page and widened again, a tablet turned flat → upright → flat: the reader's paragraph is on the page each time.
- Error actions exercised on the state page (F274): "try again" asks for chapter 12 again (still failing, the failure stays); "back to chapter 4" clears it and shows paragraph 4:0, the place.
- Vitest: `src/lab/newReader` and `src/i18n` 9 files, 74 tests (the copy test with `nr.part.lengthHour`; `edges.newReader.test.ts`, new); `src/lab/freeMode`, `readerInitialGraph`, `labDesktopLayout`, `main` 9 files, 64 tests.
- On the same build: `check-new-reader-place.mjs` 66 of 66; `check-new-reader-place-s7.mjs` 15 of 15; `check-new-reader-typeset.mjs` 14 of 14; `check-new-reader-panel-shell.mjs` 24 of 24; `fixtures.test.mjs` pass; `check-new-reader-s1.mjs` 27 of 29 — V4 (first frame of the turn 265 ms, long tasks 269/53/130 ms) failed with the machine at load 33–40 (17 builds running beside it); every other speed check passed. The head's title measure is now cached so a render (a turn) measures nothing (`heads.ts`); Run again after that change at load 52: the first frame of the turn passes; "no long task over 50 ms" still fails (81, 101, 137 ms) — to be judged in CI on a quiet runner.
- Package checks: `validate-fixtures.mjs` 0 problems. `check-refs.py` and `make-states-md.py --check` report one problem, from `s7-editions`: `states.json` changed for F291 (its fixture change) without `STATES.md` regenerated. Not S7b's file; reported to the S7 integrator.
- Not run here: the old-reader baseline (COMPARE.md § 8, a second build of the base commit); CI's `new-reader` job runs it on the S7 pull request. Every S7b change is behind `nr` (the switch) or `newReader`: with the switch off LabApp takes production's paths (the edges module is only in the new reader's chunk; `check-new-reader-off` 20 of 20).

## For the owner

- New Danish string: `nr.part.lengthHour` "{n} kapitler · cirka {h} time".
- Assertion files corrected with your approval: F304, F306, F307, F327, F338, F342 (Q-S7b-12). Eight more contradict an erratum or the data (Q-S7b-14), left failing.
- A part's length shows only in the one wording the package gives ("about 1 hour"); other lengths need wording (Q-S7b-13).
- Visible differences accepted: F329's switch stands at the left of the foot, not centred, so the page line fits at its right (erratum F329); F327's hint stands at the top of the sheet (erratum F327).
