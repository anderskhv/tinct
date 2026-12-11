# Updates to the package after handover

What this file is: every change made to this package after the coder started, newest first. Each entry says what changed, why, which files, and what to do.
When to read it: whenever the owner tells you the package was updated, before you continue.

How to take an update: bring across only the paths the entry lists, from the package branch, so that your own files (`PROGRESS.md`, `QUESTIONS.md`, `build/compare/old-reader.json`, `states/fixture-changes.json`) are not touched:

```
git fetch origin claude/happy-brown-0x2zcz
git checkout origin/claude/happy-brown-0x2zcz -- <the paths of the entry>
```

Then run the three package checks of `README.md` § 9 and `node docs/design/reader-redesign/build/check/make-skeletons.cjs --check`.

---

## Update 3 — 11 December 2026 — no paragraph numbers in Compare

**What was wrong.** The Compare frames put a small grey "¶n" at the gutter edge of both pages at the start of every paragraph. The owner saw it built (Romeo and Juliet, Act 1 Scene 4) and asked for the numbers to go; everything else in Compare stays as it is.

**What is right now.** `DESIGN-RULES.md` 16.1: no paragraph numbers; nothing stands in the gutter. Paragraphs still start level on both pages, and the pages, labels, folio and foot line are unchanged. This is Compare only: Bible verse numbers (16.2) and the margin reader's numbers are not affected.

**What changed in the package.**

| Path | Change |
|---|---|
| `DESIGN-RULES.md` | Rule 16.1: one sentence added |
| `frames/19-compare/` | F323, F324, F325 redrawn in the gutter only (the marks removed; no other pixel changed). F328 uses F323's picture |
| `reference/F323-cmp-c.html`, `F324-cmp-c-open.html`, `F325-cmp-c-next.html`, `F328-cmp-c.html` | The `.cmpmk.pn` elements removed |
| `reference/css/reader.css`, `reference/README.md` | The `.cmpmk` rules and their two rows removed |
| `tokens/measurements.md`, `tokens/measurements.json` | The paragraph-mark rows removed from the Compare layout and component tables |
| `states/states.json`, `states/STATES.md`, `states/NEW-BEHAVIOUR.md` | The four frames' descriptions no longer mention "¶n" |
| `build/compare/skeletons/F323.json`, `F324.json`, `F325.json`, `F328.json` | Regenerated from the changed reference pages |
| `UPDATES.md` | This entry |

**What to do.**

1. Bring the update across:
   `git checkout origin/claude/happy-brown-0x2zcz -- docs/design/reader-redesign/DESIGN-RULES.md docs/design/reader-redesign/UPDATES.md docs/design/reader-redesign/frames/19-compare docs/design/reader-redesign/reference docs/design/reader-redesign/tokens/measurements.md docs/design/reader-redesign/tokens/measurements.json docs/design/reader-redesign/states/states.json docs/design/reader-redesign/states/STATES.md docs/design/reader-redesign/states/NEW-BEHAVIOUR.md docs/design/reader-redesign/build/compare/skeletons/F323.json docs/design/reader-redesign/build/compare/skeletons/F324.json docs/design/reader-redesign/build/compare/skeletons/F325.json docs/design/reader-redesign/build/compare/skeletons/F328.json`
2. Run the checks named at the top of this file.
3. In your build, remove the paragraph numbers from Compare on both pages, and any element, test id or style that exists only for them. Keep the paragraph alignment exactly as it is.
4. If your assertion files for F323, F324, F325 or F328 check the numbers, drop those checks; then re-run compare for the four frames.
5. Record in `PROGRESS.md` that update 3 was taken, with the commit.

---

## Update 2 — 8 December 2026 — the bar and its panel are exactly the same colour

**What was wrong.** In the frames the top bar was slightly darker than the panel just above it (up to 8 levels per channel in the light theme, 2 in the dark theme, 3 on the phone's t menu). The cause was the panel's own shadow falling upward onto the bar. The owner saw it as "almost the same colour" and wants exactly the same colour.

**What is right now.** `DESIGN-RULES.md` 9.2c. In short: the bar, the panel it opens, the joins and every header inside the panel have the same token and the same pixel value on screen. The panel's shadow falls on the page only, never on the bar. No line, shadow, gradient, tint or scrim lies on the bar above the panel or between the two. A reader must not be able to see where the bar ends and the panel begins.

**What changed in the package.**

| Path | Change |
|---|---|
| `DESIGN-RULES.md` | Rule 9.2c added |
| `tokens/measurements.md` | A paragraph "One colour for bar and panel" at the head of the section on panels, with the values and how to keep the shadow off the bar |
| `build/TESTS.md` | The S2 panel check asserts identical pixels above and below the panel's top edge |
| `reference/css/reader.css` | The panel's shadow is cut at the bar's bottom edge |
| `frames/` | 79 pictures redrawn in the bar only, in the 23px above the panel (nothing else in them changed) |
| `UPDATES.md` | This entry |

The 79 frames: the 78 frames of update 1, and F157 (the t menu on the phone).

**What to do.**

1. Bring the update across:
   `git checkout origin/claude/happy-brown-0x2zcz -- docs/design/reader-redesign/DESIGN-RULES.md docs/design/reader-redesign/UPDATES.md docs/design/reader-redesign/tokens/measurements.md docs/design/reader-redesign/build/TESTS.md docs/design/reader-redesign/frames docs/design/reader-redesign/reference/css/reader.css`
2. Run the checks named at the top of this file.
3. In your build, give the bar (while a panel is open), the panel, the joins and the headers inside the panel one and the same colour token. Remove whatever makes them differ on screen: a shadow that reaches the bar, a border or hairline between bar and panel, a scrim or dim layer that covers one and not the other, an opacity or a blend on one of them.
4. Add the pixel check from `build/TESTS.md` (the S2 panel check) and run it for every panel, in the light and the dark theme, on desktop and phone. The picture comparison alone does not catch this fault: the difference is far below its thresholds.
5. If you have already built any panel, fix it now and re-run compare for the 79 frames.
6. Record in `PROGRESS.md` that update 2 was taken, with the commit.

---

## Update 1 — 8 December 2026 — the curved join between the top bar and every desktop panel

**What was wrong.** The owner approved desktop panels that flow out of the top bar: bar and panel are one shape, joined by curves. A late drawing fix removed the curves by mistake, so 78 frames showed each panel as a square-topped box under the bar. The owner did not approve that. The curves are a key feature of the desktop design.

**What is right now.** `DESIGN-RULES.md` 9.2 and the new rule 9.2b. In short: on each side of an open desktop panel where there is window beside it, the bar's bottom edge runs into the panel's side through a concave quarter-circle of radius 16px in the panel's paper. A panel at the window's right edge (every panel from Aa and t) is flush with that edge and has the join on its left only. Phone panels are unchanged.

**What changed in the package.**

| Path | Change |
|---|---|
| `DESIGN-RULES.md` | Rule 9.2 reworded; rule 9.2b added |
| `tokens/measurements.md` | The join's geometry and the CSS that draws it, at the head of the section on panels |
| `spec/MOTION.md` | M-10: the joins unroll with the panel |
| `spec/INTERACTION.md` | R-067 names the joins |
| `states/NEW-BEHAVIOUR.md` | N-13: the panel shell draws the joins |
| `build/STATE-PAGE.md` | New test id `nr-panel-join` in the table of test ids |
| `build/TESTS.md` | The S2 panel check asserts the joins |
| `SLICES.md` | S2 names the joins |
| `build/check/make-skeletons.cjs` | Writes a check for each join |
| `build/compare/skeletons/` | 78 skeletons gain the join checks |
| `frames/` | 78 pictures redrawn at the join only (a 16 by 16 px square at each join; nothing else in them changed) |
| `reference/css/reader.css`, `reference/*.html`, `reference/manifest.json` | The reference pages draw the joins |
| `UPDATES.md`, `README.md` | This file, and the pointer to it |

The 78 frames: F111, F112, F114, F115, F117–F123, F128, F129, F131, F132, F134, F135, F137, F139, F141, F142, F146–F151, F155, F156, F158, F160–F164, F167–F169, F171–F174, F177–F180, F183–F187, F193–F195, F197–F203, F209–F211, F250, F256, F258, F259, F278, F279, F284, F285, F293, F295, F311, F313, F315, F326.

**What to do.**

1. Bring the update across:
   `git checkout origin/claude/happy-brown-0x2zcz -- docs/design/reader-redesign/DESIGN-RULES.md docs/design/reader-redesign/UPDATES.md docs/design/reader-redesign/README.md docs/design/reader-redesign/SLICES.md docs/design/reader-redesign/tokens/measurements.md docs/design/reader-redesign/spec docs/design/reader-redesign/states/NEW-BEHAVIOUR.md docs/design/reader-redesign/build/STATE-PAGE.md docs/design/reader-redesign/build/TESTS.md docs/design/reader-redesign/build/check docs/design/reader-redesign/build/compare/skeletons docs/design/reader-redesign/frames docs/design/reader-redesign/reference`
2. Run the checks named at the top of this file.
3. If you have already built any desktop panel, rebuild its shape to rule 9.2b before you continue, and re-run compare for the frames above. If you have copied a skeleton to an assertion file for one of these frames, add the `nr-panel-join` checks from the new skeleton.
4. Keep the join checks. The picture comparison alone passes a panel built without joins: the joins are too small for its thresholds (tested on F112, F139, F155 and F295). The `nr-panel-join` checks in the assertion files and the pixel test in `build/TESTS.md` (the S2 panel check) are what prove the joins. Look at each panel yourself at full size as well.
5. Record in `PROGRESS.md` that update 1 was taken, with the commit.
