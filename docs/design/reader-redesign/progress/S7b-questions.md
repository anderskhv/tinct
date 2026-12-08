# S7b — questions and decisions

Slice S7, part S7b (branch `reader-redesign/s7b-edges`): tablet upright and flat, the narrow window, accessibility, free mode, pages that fail, long names, parts, verse, plays and letters. Same format as `../QUESTIONS.md`; these entries go into it when S7 is integrated.

## Q-S7b-01 — What counts as a tablet
- Slice / frames: S7b · F032, F033, F034
- What was unclear: production knows an iPad only (`labDesktopLayout.ts` `readerDeviceClass`: a Mac identity with touch). The state page's tablet fixtures touch (`hasTouch`) but carry a desktop browser's name, and an Android tablet has no iPad identity either.
- What the package says: `NEW-BEHAVIOUR.md` N-62, rules 4.5, 4.6; STATES F032 "Reach it: iPad upright (or 1024x1366 emulation with an iPad user agent)".
- What I chose: a tablet is production's iPad, or any screen whose main pointer is coarse, cannot hover, has touch points and is not a phone's (short side over 500 px). Upright (height > width) reads one tall page; flat reads the spread scaled to the height. A desktop window 1100 px wide or narrower (not a tablet) reads one page. Nothing is stored; the reader's stored layout returns when the window no longer asks for a pane. Compare keeps its two pages in a narrow window (design silent; production's Compare stands).
- Why: README § 5 steps 3–4; `editions/edges/pane.ts`.
- Cost to change later: small

## Q-S7b-02 — One page: which running head
- Slice / frames: S7b · F032, F035 (both show a chapter's first page, so no running head is drawn)
- What was unclear: the one page is "the spread's right-hand page alone"; on later pages it needs a running head and the frames draw none.
- What I chose: the right-hand page's running head, the chapter's name (as on the spread's right page); the folio is the page's own number.
- Why: N-05 "the spread's right-hand page alone".
- Cost to change later: small

## Q-S7b-03 — Routes that fail an edition or a chapter on the build
- Slice / frames: S7b · F273, F274 (continues Q-005)
- What was unclear: F273's route fails `/data/editions/moby-dick-original-en.json`, a file the build reads only in the background; the text comes from `/data/editions-chapters/<edition>/` packs. F274's route fails chapter 12's file, but the reader also keeps a whole copy of the edition (`/data/editions/…json`, read in the background), which handed chapter 12 over all the same.
- What I chose: `harness.d/s7b-edges.js` (harness only, no fixture change): a route that fails a whole edition fails that edition's packs and chapter files with the same answer, while its manifest (the chapter list) still comes, so the bar names the chapter as F273 draws it; a route that fails one chapter file also answers the edition's whole copy as missing, so the chapter is read from its own file (S1's add-on points it there).
- Why: STATE-PAGE.md § 3 `routes`; the reader's real failure paths are exercised (production's `setReaderLoadError`).
- Cost to change later: small

## Q-S7b-04 — Telling the two failures apart
- Slice / frames: S7b · F273, F274
- What I chose: production sets one error string; under the switch the edition failure is told from the chapter failure by production's own message ("That chapter…" is a chapter). "try again" repeats production's chapter jump for the chapter that failed (remembered in `nrFailedChapterRef`, set only where production sets the chapter message); "back to chapter {n}" clears the failure and shows the place, which was never moved. While a chapter failure stands, the bar names the chapter asked for (F274: "12 · Biographical"). For an edition that fails before its text came, the bar takes the chapter's name from the edition's chapter list (`loadEditionChapterList`, production's own request). With the switch off nothing changes (production's block is drawn only when the switch is off).
- Cost to change later: small

## Q-S7b-05 — Assertion F304 "focus ring": outline-width can never match
- Slice / frames: S7b · F304
- What was unclear: the check `"outline-width": "2px"` is canonicalised by compare.cjs on a probe with no outline style, where any outline width computes to `0px`; the built t has `outline: 2px solid #6fa8c4; outline-offset: 2px` and still fails ("2px ≠ 0px").
- What I chose: the build is right (17.1, erratum F304). I did not change the assertion file (a check is not edited to pass a build); the integrator or reviewer should replace `outline-width` by the shorthand `"outline": "2px solid #6fa8c4"` (or drop it, since `outline-style`, `outline-offset` and `outline-color` are asserted). F304 also needs an `accept` region for its erratum (the ring drawn 5 px out in the picture), and its margin numbers and marked passages are S3's: F304 is judged when S3 lands.
- Cost to change later: small

## Q-S7b-06 — Assertion F306 "long words hyphenate" against the state page
- Slice / frames: S7b · F306
- What was unclear: the check asks `hyphens: auto` on `nr-text`, but the state page itself sets `hyphens: manual !important` on `nr-text` and its contents unless a fixture sets `hyphenation: true` (STATE-PAGE.md § 3, measurements "Hyphenation"), and F306's fixture does not.
- What I chose: the build keeps production's hyphenation on the paragraphs, justifies the text block and lets a word longer than the line break (`overflow-wrap: break-word`). The assertion is left as written; it cannot pass on the state page. Proposed: assert `text-align: justify` and `overflow-wrap: break-word` instead.
- Cost to change later: small

## Q-S7b-07 — F307 (smallest text): head, initial and text block against the reference
- Slice / frames: S7b · F307
- What was unclear: the assertion boxes come from the reference page, which keeps the chapter head and primer line at their 1.0 size, draws the initial 52 px and the text block 627 px at setting 0.8. The ranked files say otherwise: measurements.md "Text size" (rank 3) scales the initial by setting ÷ d (62 × 0.8 = 49.6 px) and gives the phone block "the largest whole number of lines that fits" (27 lines of 22.8 px = 615.6 px); STATES F307 (rank 4) says "the head and the initial keep their sizes relative to the text".
- What I chose: the build follows the ranked files (S1's head already scales with the text size). The picture passes (0.00 %); four box checks and nothing else fail. I did not edit the assertion file; proposed values from the rules: text block height 615.6, head height 112.3, initial 49.6 × 49.6 at y 248.8, primer line 17.
- Cost to change later: small (one CSS rule if the owner prefers the reference)

## Q-S7b-12 — Six prep-written assertion files corrected (approved by Anders 8 Dec)
- Slice / frames: S7b · F304, F306, F307, F327, F338, F342
- What was unclear: these assertion files were written by the prep agent (COMPARE.md § 6 work, not handed over in the package) and contradicted the ranked package files, so they could not pass whatever the build did (Q-S7b-05, -06, -07, -09 and below).
- What I did, with the owner's approval (Anders, 8 Dec 2026 ~21:40 UTC, "Yes"), nothing else changed and no other check weakened:
  - F304: `"outline-width": "2px"` → `"outline": "2px solid #6fa8c4"` (compare.cjs canonicalises a lone outline width on a probe with no outline style, giving 0px); added the erratum's `accept` region round the t (rule 17.1: the frame draws the ring 5 px out, the build 2 px; the offset stays asserted).
  - F306: `{"hyphens": "auto", "text-align": "justify"}` → `{"text-align": "justify", "overflow-wrap": "break-word"}` (the state page sets `hyphens: manual !important` on `nr-text` unless a fixture sets `hyphenation`; STATE-PAGE.md § 3).
  - F307: text region height 627 → 615.6 (27 whole lines of 22.8 px, measurements.md "Phone upright"); chapter head height 140.25 → 112.3, initial 52 × 52 at y 277.75 → 49.6 × 49.6 at y 248.8, primer line height 21 → 17 (measurements.md "Text size" item 3, STATES F307: they keep their size relative to the text).
  - F327: hint selector `nr-hint` → `nr-first-hint` (S1's id, as F017 and F020 assert).
  - F338, F342: two text regions (x 138 and x 770) → one, at x 770 (chapter 1 opens on the right-hand page with a blank left page, rule 5.3, as F020 asserts).
- Cost to change later: none

## Q-S7b-08 — The phone's whole lines at setting 2.2
- Slice / frames: S7b · F306
- What I chose: S1's `round(down, H − T − 167, line)` lost the tenth line at setting 2.2 (62.7 × 10 lands a hair over 627 in floating point). The division now has a hundredth of a pixel of room (`edges.css`). No other size changes.
- Cost to change later: none

## Q-S7b-09 — The hint's test id in F327
- Slice / frames: S7b · F327
- What was unclear: F327's assertion looks for `nr-hint`; S1's head (and F017, F020) name the hint `nr-first-hint`.
- What I chose: the build keeps S1's id (one element has one id). The assertion should name `nr-first-hint`; left as written for the integrator.
- Cost to change later: small

## Q-S7b-10 — Free mode's phone foot
- Slice / frames: S7b · F329
- What I chose: the switch "original · modern" stands at the left of the foot (24 px in), the page line in its one phone form at the right (24 px in): centred as production's band, the two would overlap at 390 px once the page line has its full words (erratum F329).
- Cost to change later: small

## Q-S7b-11 — Frames of this part that wait on other slices
- F033 (tablet card): S3's selection bar and S4's explain card. F034 (flat tablet), F304, F305: S3's margin numbers and marked passages. F308–F310 (keyboard-up sheets): S3's note editor and S4's ask and chat sheets. F328 (free mode Both): S7's Compare spread (built on `reader-redesign/s7-editions`). Their S7b parts are built (geometry, the switch, data-motion, the tooltip); the frames pass when those slices land.
