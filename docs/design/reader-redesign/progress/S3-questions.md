# Questions raised in slice S3 (to be merged into QUESTIONS.md at release)

Format as `QUESTIONS.md`. Newest last.

## Q-S3-00 — Owner ruling: bundled releases
- Slice / frames: S3 (released with S2, S5, S6 in bundle B)
- What was unclear: `build/RELEASE.md` § 3 releases one slice per deploy.
- What the package says: `build/RELEASE.md` § 3.
- What I chose: **Owner ruling, 8 Dec 2026** (Anders, "ok lets go"): slices release in three bundles (S1; S2+S3+S5+S6; S4+S7), each with the switch off, full compare, old-reader baseline 18/18 and production checks. The DECISIONS.md row is added by the first bundle PR after S1. S3 stops at the review gate; it is merged into bundle B by the integrator.
- Why: an owner ruling outranks the package.
- Cost to change later: small

## Q-S3-01 — Production strings hard-coded in English (share sheet)
- Slice / frames: S3 · F097, F099
- What was unclear: the share sheet's words (`LabShareSheet.tsx`: "Surrounding text", "Highlight colour", "Read free at tinct.app", "Share", "Copy image", "Download") are English-only in production; the Danish ruling asks for Danish, and the copy test refuses an `nr.` row whose English is not in the package's copy list as `new`.
- What the package says: owner ruling on Danish (brief, "Danish — one rule for every slice"); `readerCopy.newReader.test.ts`.
- What I chose: six production-named rows `share.*` added to `app/src/i18n/readerCopy.ts` (English as production shows it, Danish written in the style of the file). The status lines of the sheet ("Copied the image." …) stay production's English. The words drawn on the image by the Worker are not translated (prep S3-2).
- Why: README § 5 step 3 (production stands) with the owner's Danish ruling.
- Cost to change later: small

## Q-S3-02 — The selection bar's place and the anchored picture test
- Slice / frames: S3 · F063–F072
- What was unclear: the bar and the More list are placed by production's rule (R-088, D-208), which puts the bar below the selection where the pictures draw it above. The picture test leaves out the two rectangles of an anchored part that moved, but not its shadow (`--nr-sh-bar` reaches 36px below the box), so the halo of the bar at both places differs.
- What the package says: COMPARE.md § 5 difference 3; INTERACTION.md R-088; DESIGNER-DEFAULTS D-208.
- What I chose: production's placement is kept unchanged. The halo strips around the drawn and the built place of the bar and the More list are declared as `accept` regions naming R-088, listed in PROGRESS.md.
- Why: the rule ranks above the picture (README § 4).
- Cost to change later: small

## Q-S3-03 — The phone's first colour dot
- Slice / frames: S3 · F065, F072
- What was unclear: the prep's assertion put soft ochre at x 66, y 341 (`../tokens/measurements.md` § 4 "Swatch, phone", which measured F065, where the picture's reversed order puts sky at 66). F072 draws ochre first at x 21; the bar itself is anchored, so an absolute y cannot hold.
- What the package says: ERRATA F065 (soft ochre first); `../tokens/measurements.md` § 4; COMPARE.md § 6 "anchored".
- What I chose: the dots in rule 11.4's order, 28 × 28, 10px apart (as F072), the row's first child; the check asserts the first dot of the row and its size, not an absolute place. F065's picture draws a separator after its first dot; the build has none (F072 has none).
- Why: README § 5 steps 2 and 4 (the frame with the corrected order, F072, is the closest pattern).
- Cost to change later: small

## Q-S3-04 — Which saved marks are notes (underline) and which highlights (stroke)
- Slice / frames: S3 · F069, F077, F084
- What was unclear: production has no note-only mark: a note is a highlight row with `note` text and a colour. Rule 11.3 draws a passage with only a note as the gold underline and its number, never with the marker.
- What the package says: DESIGN-RULES 5.5, 11.3; R-117; DATA.md (no schema change).
- What I chose: a mark with note text is drawn as a note (underline, number, card); a plain highlight is drawn with the marker. The stored rows are unchanged. A reader who adds a note to a highlight sees the note's underline in the new reader (no frame shows a highlight with a note). An additive field `inked` is read by the drawing code (a highlight with a note that keeps its stroke) but nothing writes it yet.
- Why: README § 5 step 3; the hard limit on stored formats.
- Cost to change later: small

## Q-S3-05 — A paragraph that runs on from the page before, and character offsets
- Slice / frames: S3 · F065, F068 (and every `select` step on a page that does not start a paragraph)
- What was unclear: the state page's `select` step counts characters in `nr-paragraph`; on a page that starts mid-paragraph the element held only the page's part, so the offsets of the fixture (counted from the paragraph's start) fell outside it.
- What the package says: STATE-PAGE § 5 (select), STATE-PAGE § 6 (`nr-paragraph`).
- What I chose: in the new reader a paragraph's part on a later page carries the words before it, hidden (`hidden`, `aria-hidden`, no layout), at its head. Nothing is drawn or read aloud; offsets mean the same on every page map.
- Why: README § 5 step 4.
- Cost to change later: small

## Q-S3-06 — "Show page" greyed in Moby-Dick
- Slice / frames: S3 · F064, F066–F068
- What was unclear: the pictures draw "Show page" in ink for Moby-Dick, which has no printed-page data.
- What the package says: DESIGN-RULES 11.2; R-092 (greyed and does nothing where it does not apply).
- What I chose: greyed (`aria-disabled`, opacity .45) as Define is; the row is declared as an accepted difference naming R-092.
- Why: the rule ranks above the picture.
- Cost to change later: small

## Q-S3-07 — Wording of the More hints
- Slice / frames: S3 · F064, F066–F068
- What was unclear: STATES.md's wording rulings keep production's "The quote as a card to post" and "This passage on its original page"; the frames' copy lists and the prep assertion files use the design's "A card with the passage and the book" and "Where this sits in the printed book".
- What the package says: STATES.md (rank 4) vs the copy rows marked `new` in states.json (also rank 4) and the pictures.
- What I chose: the design's wording, as the assertion files and the copy test hold it.
- Why: README § 5 step 1 (the copy list of each frame names it `new`).
- Cost to change later: small

## Q-S3-08 — Assertion values the prep took from the skeletons, corrected to S1's measured head
- Slice / frames: S3 · F066, F071
- What was unclear: F066 and F071 asserted the chapter head, initial and primer line where the skeleton (the picture) has them; the errata (rule 2.3, margin reader head 84px below the sheet) and S1's assertions of the same states (F020, F017) give other values.
- What I chose: the values S1 asserts for the same pages (F066 as F020; F071 as F017); F066 has one text region (chapter 1 on the right-hand page, the left blank).
- Why: ERRATA and rule 2.3 rank above the skeleton.
- Cost to change later: small

## Q-S3-09 — The right-hand number of a note over the page turn
- Slice / frames: S3 · F084
- What was unclear: both numbers of the note carry `data-anchor="m1"`, but compare.cjs measures every anchored part from the first `[data-anchor-id="m1"]`; the right-hand number can then never stand 5px below its own line.
- What I chose: the right-hand number is checked with `"anchored": {}` and its `x` (1318), the left-hand one with `dy: 5`.
- Why: README § 5 step 4.
- Cost to change later: small

## Q-S3-10 — Dark text colour over the stroke
- Slice / frames: S3 · F073
- What was unclear: in Dark the words kept production's Night ink (#bdb3a7) over S1's paragraph colour.
- What I chose: in the Dark theme the book text and its words take `--nr-ink` (marking/styles.css).
- Why: rule 3.2; F073's change list.
- Cost to change later: small

## Q-S3-11 — Where the tooltip over Remove stands
- Slice / frames: S3 · F071
- What was unclear: STATES F071 says the tooltip "Remove highlight" shows over Remove; the picture draws it centred 64px left of the word, over the pencil's right edge.
- What I chose: the tooltip is centred over Remove, 34px above the bar; the compare accepts the tooltip's place on F071 (an accept rect naming rule 11.5).
- Why: README § 5 step 2 (the words of the state over the drawing's detail).
- Cost to change later: small

## Q-S3-12 — Two marks of the long list that production's one-time clean-up deletes
- Slice / frames: S3 · F137, F138 (the set `moby-301-entries`)
- What was unclear: the count line read "298 entries" after one removal, not 300. The set's m144 and m212 are one-word gold highlights. Production's highlight store deletes such marks once per device, the first time it reads a store that has never been cleaned (labHighlights.ts `readLabHighlights` / `removeLegacyTapHighlights`, the old tap-to-save bug); `tinct-lab-highlights-tap-cleanup-v1` records that it ran. The state page seeded the store without that key, so the clean-up ran on the fixture's own marks.
- What the package says: COMPARE.md § 7 (fixtures change only when they do not describe the frame); DATA.md (no change to stored formats).
- What I chose: the fixture stays as handed over. S3's state-page add-on (`app/scripts/reader-states/harness.d/s3-marking.js`) seeds a reader whose store is past that clean-up: it sets the key whenever the state page has written marks, as every device that has read its store since the fix has it. Production is unchanged. (An earlier version of this branch recoloured the two marks with a wrong reason; that change is gone.)
- Why: README § 5 step 3 (production stands); the fixtures are locked.
- Cost to change later: small

## Q-S3-13 — Does a note card dim the spread? (Q-S4-33)
- Slice / frames: S3, S4 · F084 (judged in S3, drawn without the fade), F077, F078, F083 (judged in S4, assert the .78 fade under a note card)
- What was unclear: the picture of F084 draws the page at full strength under a note card; F077, F078 and F083 fade it.
- What the package says: DESIGN-RULES.md 5.6 "A card (your note, explain, ask, define, people …) … While a card is open the rest of the spread dims slightly"; MOTION M-15. README § 4: the rules rank above a frame's picture.
- What I chose: a note card dims the spread as every card does: it marks the root (`data-nr-card-open`, as S4's cards do) and the fade is the same rule as S4's. F084 still passes: its text is compared as flow, and the running heads and folios it fades fall inside the accepted difference.
- Why: README § 4 (rule 5.6 over the picture).
- Cost to change later: small

## Q-S3-14 — S3 parts that S4's frames need
- Slice / frames: S3, S4 · F018, F021, F026, F027, F063, F064, F082 and the other frames with AI marks (the S4 integrator's list)
- What was unclear: S3's frames show no AI card, so S3 had not built the AI cards' side of the margin: their passages as `nr-mark`, their numbers when the card has no answer yet, the notes column of the margin reader and the phone held sideways (`nr-margin-note`), the chooser over a stack of numbers (F082), and the test id of the bar's ⁂.
- What the package says: DESIGN-RULES.md 5.5, 5.5a, 6.4; R-107, R-108, R-113; STATE-PAGE.md § 6; measurements.md "Margin reader".
- What I chose: built in S3's module (`NrMarginNotes`, `NrChooser`, the seam's `aiAnchors`), numbered with the notes in one sequence per chapter. A stack's numbers stand in one place, the last on top, and the first takes the click. Production's folded rail items give way to the notes column; an open card stays production's (S4 draws its own).
- Why: README § 5 step 2; the coordinator's request for S4.
- Cost to change later: small

## Q-S3-15 — For the owner: a one-time clean-up on main can delete real one-word gold highlights (not S3's)
- Slice / frames: none (production, on main before this project)
- What was unclear: the independent review of S3 found that `ownTextMarksSync` can write the highlight store before its first read on a device. If that device has never run the one-time tap-to-save clean-up (`tinct-lab-highlights-tap-cleanup-v1` unset), the next read deletes every one-word gold highlight without a note, including ones the reader made on purpose.
- What I chose: nothing changed here; S3 must not change the old reader. Logged for the owner as a separate fix.
- Why: the hard limit on the switch-off reader.
- Cost to change later: small
