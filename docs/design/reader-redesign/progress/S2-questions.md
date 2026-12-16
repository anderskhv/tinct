# S2 questions (panels) — merged into QUESTIONS.md at release

Format as in `QUESTIONS.md`. The prep plan's proposals (`progress/prep-s2.md` § 7, Q1–Q12) were taken as written unless an entry below says otherwise.

## Q-S2-00 — Owner rulings carried by this slice
- Slice / frames: S2 · all
- What was unclear: nothing; recorded so the slice file holds them.
- What I chose: **Owner ruling, 8 Dec 2026** (Anders, "ok lets go"): releases go in bundles — Bundle A = S1; Bundle B = S2, S3, S5, S6; Bundle C = S4, S7 — overriding `build/RELEASE.md` § 3. The DECISIONS row is added by the first bundle PR after S1. **Owner ruling, 8 Dec 2026** (Q-001): the panels speak Danish with Sprog = Danish, including the strings production shows in English only today.
- Cost to change later: small

## Q-S2-01 — Scroll fixtures name their chapter
- Slice / frames: S2 · F111, F114, F128, F131, F134, F137, F139, F141, F311, F313
- What was unclear: the fixtures scroll to paragraph 0 with no chapter; production's whole-book scroll keeps the neighbouring chapters on the sheet, so `compare.cjs` found chapter 2's paragraph 0 first and the reader moved to chapter 2.
- What the package says: `build/STATE-PAGE.md` § 3, `scroll` (optional `chapter`).
- What I chose: `chapter: 4` added to each scroll, one entry per frame in `states/fixture-changes.json`.
- Why: README § 5 step 3 (production's whole-book scroll stands); the fixture is changed only through fixture-changes.
- Cost to change later: small

## Q-S2-02 — Font is reached through Advanced
- Slice / frames: S2 · F150, F151, F154
- What was unclear: the steps clicked a Font row in Appearance, which neither production nor F146/F152 has.
- What the package says: F148 (Advanced holds "Font ›"), rule 9.5 (F150's ← goes back one level).
- What I chose: the steps open Advanced settings, then Font (fixture-changes entries).
- Cost to change later: small

## Q-S2-03 — The header's icons stay where F017 puts them
- Slice / frames: S2 · F111–F116, F128–F131, F141, F142, F159, F160, F311, F313
- What was unclear: the contents and reading-now frames draw ▶, Aa and t up to 13.5px further left than F017, F146 and F155 (and further still with the follow-request dot).
- What the package says: rule 9.1 (one header); `tokens/measurements.md` gives no icon x for the open bar.
- What I chose: one header in every state (S1's places). The assertion boxes of Aa and t take F017's x; the icons' strip is an accepted region naming rule 9.1.
- Cost to change later: small

## Q-S2-04 — A Danish edition in the edition lists
- Slice / frames: S2 · F163–F167
- What was unclear: production lists Moby-Dick's "Moderne Dansk" in Main version; rule 1.3 says Danish never appears; the owner's Danish ruling keeps Danish for Danish readers.
- What I chose: a Danish edition is listed only when the reader's interface is Danish, or when it is the edition being read.
- Why: rule 1.3 for an English reader; the owner's ruling (Q-001) for a Danish one.
- Cost to change later: small

## Q-S2-05 — The line under the book while contents is open
- Slice / frames: S2 · F112, F115, F129, F142
- What was unclear: the Copy table writes "The Counterpane · 34% of chapter"; rule 5.8 writes "% of chapter".
- What I chose: rule 5.8 (rank 1). The assertion's text is "34% of chapter"; the foot is an accepted region naming rule 5.8 there and in the frames whose erratum restores the line (F147, F149, F151, F156, F158, F160, F162, F164).
- Cost to change later: small

## Q-S2-06 — Margin reader head under an Aa or t panel
- Slice / frames: S2 · F146, F148, F150, F155, F161, F163
- What was unclear: these frames carry the erratum "chapter head 84px below the sheet top" without an accepted region.
- What I chose: two accepted regions per frame (the head and the drawn initial, picture and built positions together: 13.4% of the frame), reason naming the erratum.
- Cost to change later: small

## Q-S2-07 — When "AI use" shows in the t menu
- Slice / frames: S2 · F155, F158
- What was unclear: R-075 says "only when the allowance matters"; F155 (allowance 20% used) has none, F158 (55%) has it.
- What I chose: shown when the allowance is half used or more, running low, used up, or holds a top-up. The date prints "1 January" (en-GB long month; Danish "1. januar"). The state page's allowance answer gains `enabled: true` (the Worker's shape) through the S2 harness add-on.
- Cost to change later: small

## Q-S2-08 — Chats unavailable on the state page
- Slice / frames: S2 · F131
- What was unclear: the fixture fails `/api/lab-chat-history`, which production only migrates from; the chats themselves live in the account's `user_data` rows.
- What I chose: the S2 harness add-on fails the chat rows (`chat-history:` keys) as well when the fixture fails that route, which is what production calls "Cloud history is unavailable". The history line shows in the Chats scope only (R-133), never over the book's results (F313).
- Cost to change later: small

## Q-S2-09 — The progress mode of an added copy
- Slice / frames: S2 · F167
- What was unclear: the added copy has no word count, so production's default foot is book progress; the fixture states none, and STATE-PAGE § 3 says the default is "chapter".
- What I chose: the S2 harness add-on writes "chapter" for the added copy when the fixture names no progress mode.
- Cost to change later: small

## Q-S2-10 — Scrims on the spread and in Dark
- Slice / frames: S2 · F112, F114–F116, F156, F158, F160, F162, F164
- What was unclear: prep-s2 Q4 proposed the tokens everywhere; the spread pictures and `tokens/measurements.md` give darker scrims for the spread, and F114's Dark margin scrim is Book's brown.
- What I chose: the values measurements.md gives per layout: spread contents and reading now `rgba(0,0,0,.28)`, spread t menu and its panels `rgba(10,10,8,.2)`, Dark margin `rgba(40,32,20,.1)`; tokens elsewhere.
- Cost to change later: small

## Q-S2-11 — The open bar's own shadow
- Slice / frames: S2 · every desktop panel
- What was unclear: S1 took the bar's shadow away while a panel is open; the frames draw `--nr-sh-header-open` on the page beside the panel.
- What I chose: the bar keeps `--nr-sh-header-open`, and the desktop panel lies above the bar (z 61), so the shadow falls on the page beside the panel and never between bar and panel (rule 9.2c; the pixel check proves it).
- Cost to change later: small

## Q-S2-12 — Where desktop panels stand on other window widths
- Slice / frames: S2 · F111, F141
- What was unclear: measurements give contents at x 500.25 and reading now at x 418 for 1440 only.
- What I chose: contents at window centre − 219.75 (height 744, or the window less 156); reading now 81px left of the book title; Aa, t and the settings panels flush right. (designer default style, README § 5 step 4)
- Cost to change later: small

## Q-S2-13 — Notes & highlights empty hint on the phone
- Slice / frames: S2 · F311, F312
- What was unclear: D-080 gives a touch wording; F312 (phone) draws and its Copy table lists the pointer wording.
- What I chose: the frame's wording on every device (rank 4 over the designer default's source row for this frame).
- Cost to change later: small

## Q-S2-14 — Own PDFs in Reading now on the state page
- Slice / frames: S2 · F144, F145
- What was unclear: the reader's own PDF row needs Add a book's stores, which S0 left to S7 (Q-006).
- What I chose: the panel draws own books as production lists them (title + "(your PDF)", the PDF tile, and the chapter its scan names at the page, "Chapter 2", where production's old switcher prints "p. 12 of 20"). S2's state-page add-on puts a PDF named in `otherBooks` in Add a book's store with its place, under its canned name, so the row reads `data-book="own:field-notes"`; a book opened as the fixture's own book stays S7's (its add-on keys it by a hex id).
- Cost to change later: medium

## Q-S2-15 — The follow-request dot comes 4 seconds after the reader opens
- Slice / frames: S2 · F159, F160
- What was unclear: production asks for follow requests 4 s after the reader opens (`useFollowRequestDot.ts`, `REQUEST_DOT_DELAY_MS`), so the dot and the menu's request row come after the state page is ready; F160's steps opened the menu before that.
- What I chose: a fixture change (`states/fixture-changes.json`): both frames first wait 6 seconds (two waits of 3, the most one step may wait); F160 then opens the menu. Production's delay is unchanged. The state page also had no friends switched on (production's Worker marks such pages with the `tinct-social` and `tinct-friends` meta tags) and its canned requests said `follower`, which production never counts as a request: S2's add-on marks the page and answers `followed` when `state.followRequests` is set.
- Cost to change later: small

## Q-S2-16 — The cloth along the spine in Dark
- Slice / frames: S2 · F114
- What was unclear: the frame keeps Moby-Dick's green cloth along the sheet's spine in Dark; rule 3.2 says Dark's cloth is `#26282b` and no colour anywhere.
- What I chose: the rule (rank 1 over the picture). F114's assertions accept the 14px strip, with the rule named.
- Cost to change later: small

## Q-S2-17 — The desktop panel's shadow in Dark
- Slice / frames: S2 · F114
- What was unclear: `tokens.css` sets Dark's `--nr-sh-panel` to `0 22px 44px rgba(0,0,0,.5)`; the measurements row for F114 reads `rgba(30,24,14,0.22)`.
- What I chose: the frame's measurement for the panels S2 draws in Dark (the token stays as it is for everything else): F114 is the one dark desktop panel the package draws, and its shadow beyond the panel's corner is what the picture shows.
- Cost to change later: small

## Q-S2-18 — Where a slider's knob stands
- Slice / frames: S2 · F146, F148, F152, F153
- What was unclear: the measurements put the knob's centre at its value along the drawn track (line spacing 1.48 at 35.4% of the track); a native range input keeps the knob inside the track, 9px short at each end.
- What I chose: the frame: the input reaches 9px past each end of the drawn track, so the knob's centre stands at the value. The text-size knob still stands where production's default puts it (1.1 on 0.8–2.2 at 1440 wide, `labDesktopDefaultFontSize()`), about 12px right of the picture's knob.
- Cost to change later: small

## Q-S2-19 — Phone panels over the foot
- Slice / frames: S2 · F113, F165, F314
- What was unclear: production's bottom chrome (the page foot) stands at z 180, over a panel at z 40–62, so "page 1 of 20 · 0% of chapter" showed on the contents page and through bottom cards.
- What I chose: the frames: phone drops and bottom cards and their scrims stand at z 181–184, over the foot.
- Cost to change later: small

## Q-S2-20 — Reading now's rows are named when production has loaded them
- Slice / frames: S2 · F141–F145
- What was unclear: production paints the rows it knows at once and names them ("Book 9", "Letter 4", the reader's own PDF) when the catalogue and the reader's own books arrive; the steps took the picture as soon as the panel stood. No test id of STATE-PAGE.md § 6 marks the end of that loading.
- What I chose: a fixture change: a last step waits 3 seconds. The panel is unchanged.
- Cost to change later: small

## Q-S2-21 — Clicking the title of a quiet bar
- Slice / frames: S2 · F141
- What was unclear: F141 scrolls down to chapter 4, which quiets the bar (M-09); the quiet bar stands its title 78px right of the lit place, and a press lights the bar first, so on a slow machine the title moved from under the pointer before the click landed and reading now never opened.
- What I chose: a fixture change: point at the title, wait for the lit bar (`data-quiet="false"`), then click. S1's bar is unchanged.
- Cost to change later: small

## Q-S2-22 — Where the phone contents rows stand
- Slice / frames: S2 · F113, F116
- What was unclear: the picture (drawn at scale 2) stands the read rows and the current row 35px and 34.5px apart; the assertion boxes, measured in the design's page, stand them 34px and 33.5px apart, so from chapter 5 on the picture and the boxes disagree by 3.5px, beyond the boxes' ±2.
- Why they disagree: the reference's rows are sized by their content (`.row` 17.5px with line-height 1, 8px padding, the ✓ in the UI font), so they draw 35px apart at device scale 2 (the picture) and measure 34px at scale 1 (the boxes and measurements.md's "Contents row, phone … 34").
- What I chose: what the reference draws at the phone's own scale, the picture: read rows 35px, the current row 34.5px. By README § 5 the picture ranks below measurements.md (rank 5 against rank 3); I follow it here because the measurement was taken at scale 1 and the phone reads at scale 2, where the reference itself draws 35px. The 37 boxes of F113 and F116 that this moves are set where the picture puts them, each named "(y as the picture draws it …)". Rows sized from their line height rather than fixed heights would follow the reference at every scale; left for a later pass (the fixed heights match both pictures today).
- Cost to change later: small

## Q-S2-23 — S1 typesetting the compare forgives in S2 frames (follow-ups for S1)
- Slice / frames: S1 (seen in S2 frames) · F111, F114, F141; F151, F158; F112
- What was unclear: the independent review of S2 saw differences in S1's page that the compare counts as flowing text: the margin reader wraps chapter 4 differently from the picture and ends a paragraph on the widow "me." (F111, F114, F141); page 2 of the spread starts mid-word, "ish Cato" (F151, F158); page 42's text differs (F112).
- What I chose: S2 does not change S1's typesetting. Logged here for S1's owner as follow-ups.
- Cost to change later: medium (S1)
