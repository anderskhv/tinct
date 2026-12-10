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

## Update 4 — 10 December 2026 — the menu scale, Contents without leaders or bar, Notes & highlights labelled

**What changed.** Owner rulings of 10 December 2026 on the live new reader, from screenshot mockups. The rules are `DESIGN-RULES.md` 10.1 (contents), 10.7 (notes & highlights) and 10.8 (the menu scale), the head of the panels section of `tokens/measurements.md`, and thirteen new tokens `--nr-menu-*` in `tokens/tokens.css` and `tokens/tokens.json` (with `--nr-type-panel-title-*` and `--nr-type-contents-row-size` brought to the same scale). In short: every panel and menu takes the t menu's scale ("all menus and fonts should be same size as t-menu in terms of fonts, spacing, etc.. the others are way bigger"); contents has no dotted leaders and no progress bar ("remove both"), the current chapter its rule, a bold title and its %, read chapters greyed with their ✓, and quiet counts of the reader's highlights and notes in place of the ochre dash; each notes & highlights entry carries a sentence-case label (option A of the wireframes), and no prompt the app wrote is ever shown ("we should never state prompts there, but the categories should be clear").

**The pictures.** No designer redrew them. As in update 3, each frame whose picture the ruling changed was redrawn by `compare.cjs --snapshot` of the built reader in the panel's region only (its old and its new place with 72px round it, from the bar's foot down; a book-text column that region touches taken whole; the phone's full page whole), every other pixel staying the designer's. S2: F111, F113, F114, F116, F128, F131, F141, F146, F148, F150, F161, F163, F311–F314. S7: F117–F121, F124–F127, F132, F133. S4: F134, F136. S3: F139, F140.

**Assertions.** The assertion files of the frames that show a changed panel take the built values where the ruling moved, resized or recoloured a part; each changed check is marked "[owner ruling 10 Dec 2026]". S2: F111–F116, F128–F131, F141–F154, F161–F167, F311–F314. S7: F117–F123, F126, F127, F132, F177, F293–F295, F326. S4: F134–F136, F171–F175. S3: F137, F139. `app/scripts/check-new-reader-panel-shell.mjs` reads the joins of contents at x 550.25 (440px) and of the edition panel at x 720.125 (240px).

---

## Update 3 — 9 December 2026 — owner round 1: the bar, the margin bar, the t menu, panel heads, AI use, Reading now

**What changed.** Owner ruling 9 Dec 2026 (owner round 1), from screenshot mockups. The rules are in `DESIGN-RULES.md` 6.8, 7.6, 9.1, 9.2a, 9.2c, 9.2d, 9.5, 12.4 and 15.6, `spec/MOTION.md` M-09, M-10 and M-12, `spec/INTERACTION.md` R-057, R-060, R-063, R-074, R-075 and R-187, the head of the panels section of `tokens/measurements.md`, and three new tokens (`--nr-bar`, `--nr-bar-line`, `--nr-bar-shadow`) in `tokens/tokens.css` and `tokens/tokens.json`. In short: the bar is one tinted band with a hairline, the same colour open or closed, and every panel is the same surface; the margin reader's bar hides on scroll; the title is centred and still, the edition part beside the icons in sentence case; the t menu about 20% smaller (phone: 232px flush right with one join, a bold t); one control per panel head; sentence-case section labels; the AI use row "62% ›" opens Profile; Reading now in compact rows whose list scrolls under a fixed head and Library.

**The pictures.** No designer redrew them. Each frame judged in S1, S2, S5 or S6 whose picture the ruling changed was redrawn by `compare.cjs --snapshot` of the built reader, in these regions only, every other pixel staying the designer's: the bar (the top 58px; with a desktop panel open the top 96px, where the old open bar's shadow fell), and each panel at its old and its new place with 72px round it for the shadow and the joins (the phone's bottom cards and full page likewise). The regions were looked at side by side with the old pictures before they were taken. S1: F017, F019, F020, F024, F058, F061, F272, F347, F348, F349. S2: F111–F116, F128–F131, F141–F167, F311–F314. S5: F169, F170, F213–F217, F219, F222–F231, F234, F237, F239, F245–F250, F262–F267, F270. S6: F037–F043, F045, F046, F048, F049, F051–F053, F303. Frames that already failed on this machine before the change (S5: F168, F220, F221, F233, F235, F236, F238, F243, F244, F251; S6: F002, F005, F006, F013, F014, F044, F047, F050, F054, F098, F101, F271, F301, F302) and frames judged in S3, S4 and S7 were not redrawn.

**Assertions and fixtures.** The assertion files of the redrawn frames take the built values where the ruling moved or recoloured a part (each changed check is marked "[owner round 1, 9 Dec 2026]"); "×" checks on panels reached from the t menu now assert that there is no ×. Margin-reader fixtures that scroll before they reach for a header control gain a focus step on that control (the bar is hidden after the scroll); each is listed in `states/fixture-changes.json`. F158's copy lists "55%" in place of "Resets 1 January". `app/scripts/check-new-reader-panel-shell.mjs` and `check-new-reader-panels.mjs` read the join 2px out and expect the panel 1px over the bar's hairline (`build/TESTS.md`, S2).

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
