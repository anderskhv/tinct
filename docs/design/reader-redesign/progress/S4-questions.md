# Questions raised by slice S4 (AI), parts a and integration

Entries for `QUESTIONS.md`, to be merged at release. Format as `QUESTIONS.md`. Parts b and c are joined at the end of this file (Q-S4b-1 to Q-S4b-10, Q-S4c-1 to Q-S4c-10; their own files `S4b-questions.md` and `S4c-questions.md` hold the same text). The prep plan's Q-S4-1 to Q-S4-13 (`progress/prep-s4.md` § 7) are taken as proposed there unless an entry below says otherwise.

## Q-S4-0 — Owner rulings carried (8 Dec 2026)
- Slice / frames: S4 · all
- What I chose: **Owner ruling: bundled releases.** S4 ships in bundle C (S4 + S7): the S4 PR stops at the review gate and is not merged alone. **Owner ruling: Danish.** With Sprog = Danish the new reader shows all its interface text in Danish, production's AI strings included (Q-S4-26, Q-S4c-2). **Owner ruling: autonomy.** Questions are decided by README § 5 and logged here.
- Cost to change later: none

## Q-S4-1 to Q-S4-13 — the prep plan's questions
- Slice / frames: S4 · see `progress/prep-s4.md` § 7
- What I chose: as proposed there, with these notes. Q-S4-3: the primer card prints production's beats with their titles; the canned primer carries the frames' titles. Q-S4-4: the summary card prints the beats as paragraphs without titles. Q-S4-5: paragraphs, running heads and folios fade to .78 behind a card on a page (not the head, not the card's passage); never in the margin reader. Q-S4-8: "source · " is in the text, its word a copy row (`nr.ai.source`, "source"/"kilde"; the copy test admits only listed words, so the row is the word and " · " is punctuation). Q-S4-10: checked; the add-on now reads production's unit ids ("ch-4", "chs-2-3"), production sends no chapter list. Q-S4-12: × is "Close card", – is production's `rail.minimise`.
- Cost to change later: small

## Q-S4-14 — F062's place
- Slice / frames: S4 · F062
- What was unclear: the place named paragraph 14, word 0, which the built page map puts one page before the chapter's last, so the end line and its "summary" were not on the page.
- What I chose: as S1 did for F061 (Q-S1-04), the place names the paragraph's last word (60). Recorded in `states/fixture-changes.json`.
- Cost to change later: small

## Q-S4-15 — F059: where the summary card's arrow points
- Slice / frames: S4 · F059
- What was unclear: the frame draws the card with its arrow about 105px left of the "summary" it opens from (arrow at x 299, the link centred at 404). R-103: the card "opens from the link itself".
- What I chose: the rule: the card stands 12px over its link, its arrow at the link's centre, its right edge within 8px of the text block. F059 is structural; its card check is anchored to the link (`data-anchor-id="end:1"`) with the build's offsets (dx −133.5, dy −266.5); the frame's x 226.5 would put the arrow on no word.
- Cost to change later: small

## Q-S4-16 — F182's scroll names no chapter
- Slice / frames: S4 · F182
- What was unclear: as S2's F111 (Q-S2-01): paragraph 0 without a chapter lands in chapter 2 on the whole-book scroll.
- What I chose: the scroll names chapter 4, the fixture's own; recorded in `states/fixture-changes.json`.
- Cost to change later: small

## Q-S4-17 — Prep assertion files that cannot pass, and the corrections proposed (not made)
- Slice / frames: S4 · 72 frames (list below); 34 more were corrected before the rule below was known
- What was unclear: the prep script wrote the checks "the word "primer" of the primer line" and "… "summary" …" into every S4 file, including pages that show no chapter head (a spread at page 2–3, a phone page 3, a page at chapter 4). No head, no primer line: these checks fail on a correct build. Also: the prep assumed two text regions on chapter 1's opening (S1 draws one: the left leaf is blank, F020), and gave "chapter head" the text of three lines where S1's head also holds the primer line and the initial (S1's own files assert its box only).
- What I chose: early in the slice I aligned 40 files with S1's conventions (head text dropped, the opening's text region, F059's anchored card, F062's justification read on the paragraph). The coordinator then relayed that assertion files are not to be edited without the owner's approval. Those 40 edits are kept, listed here for the owner's review, and nothing else is changed. **Proposed, not made:** remove the two primer-line word checks from F021 F022 F025 F028 F029 F030 F031 F036 F063 F067 F069 F070 F077 F078 F080 F081 F082 F083 F085 F087 F088 F090 F091 F093 F094 F095 F097 F102 F103 F106 F107 F108 F110 F172 F174 F183 F184 F185 F186 F193 F194 F195 F197 F198 F199 F200 F201 F202 F203 F209 F210 F211 F252 F254 F255 F256 F258 F259 F268 F275 F277 F278 F279 F283 F284 F285 F315 F316 F317 F318 F319 F320. Until then these frames report those two checks as failing.
- Cost to change later: small

## Q-S4-18 — The settings hint's colour (part c's Q-S4c-8, decided)
- Slice / frames: S4 · F171–F176
- What the package says: `tokens/measurements.md` "Hint text" (`.hint2`, F168, F171, F174–F176): #6a6256, meta grey. The prep assertions ask `--nr-hint` (#8a8273).
- What I chose: measurements outrank the assertion files (README § 4: tokens and measurements rank 3; assertion files are the builder's test): `.nr-settings-hint` is `--nr-meta`. **Proposed, not made:** in F171 F172 F173 F174 F175 F176 change the `nr-settings-hint` colour from `token:nr-hint` to `token:nr-meta`. Until then those checks fail.
- Cost to change later: small

## Q-S4-18b — AI settings' labels are capitals by CSS
- Slice / frames: S4 · F171–F176
- What the package says: `tokens/measurements.md` "Section label" (`.sl`): ui 600 11px, uppercase; the reference pages draw "Reading angle", "Length", "Your instructions" in capitals.
- What I chose: part c's build (capitals by `text-transform`, the stored words in sentence case). The prep files check the label's rendered text as "Reading angle", which a capitalised label never shows. **Proposed, not made:** in F171–F176 read `nr-settings-label` through `domText` instead of `text`.
- Cost to change later: small

## Q-S4-19 — The bar stays lit while an AI card is open
- Slice / frames: S4 · F055, F056, F059, F060, F088 and every card frame
- What was unclear: M-09 quiets the bar after 3 s of rest; the card frames draw it lit, and the compare run, on a loaded machine, sometimes passed 3 s before the picture.
- What I chose: an open AI card holds the bar lit as an open panel does (S1's `panelOpen`), closest pattern (README § 5 step 4): a reader with a card open is not reading.
- Cost to change later: small

## Q-S4-20 — The status line of an answer in a card (M-28)
- Slice / frames: S4 · F094
- What was unclear: production's stream sends status lines ("I’ll look that up."), but `useLabAsk.explainSelection` (the cards' route) did not pass them on.
- What I chose: `explainSelection` takes an optional `onStatus`, given only by the new cards; today's reader passes none, so nothing changes with the switch off.
- Cost to change later: small

## Q-S4-21 — The primer's "Words" in italic
- Slice / frames: S4 · F055–F057, F281
- What was unclear: production parses beats as `{ title, text }` (chapterNotes.ts drops `items`), so the frames' italic terms cannot come from a list.
- What I chose: the card renders a beat's `*emphasis*` in italic; the canned primer's Words beat reads "*hypos* low spirits · *spleen* gloom · *Manhattoes* Manhattan". Production's prompt does not write emphasis today (see Q-S4-3, for the owner).
- Cost to change later: small

## Q-S4-22 — Two slices' CSS on one class name
- Slice / frames: S2, S3, S4 · every panel and card frame
- What was unclear: S3's phone More scrim rule (`.lab .nr-scrim`, z 225, full window) also caught S2's panel scrims and covered the t menu; S3's note card rules (`.lab .nr-card`, `.nr-card-head`, `.nr-card-arrow`) also styled S4's cards.
- What I chose: on the integration branch S3's rules are scoped to S3's own parts (`.nr-scrim:not(.nr-panel-layer > .nr-scrim)`, `.nr-note-card`). Nothing else in S3 changes.
- Cost to change later: small

## Q-S4-23 — Ask opens a card on the spread and the phone
- Slice / frames: S4 · F102–F110
- What was unclear: production's Ask on the spread and the phone opens the chat's ask pane with the passage attached; the design asks in a card on the passage in every layout (R-101).
- What I chose: with the switch on, Ask opens production's ask card (the one the margin reader already uses: `openPhoneCard({ kind: 'ask' })`), whose question goes through production's `sendPhoneFollow` with the passage attached.
- Cost to change later: small
- Follow-ups stay in the card: with the switch on, `sendPhoneFollow` keeps the card open on the spread too (as the margin reader and the phone do today), so its answer arrives in the card (F103). Switch off: unchanged.

## Q-S4-24 — "Kept on this device only" when the account copy fails (F255)
- Slice / frames: S4 · F255
- What was unclear: F255 draws "Kept on this device only: it could not be saved to your account. · retry saving · copy" when `commit_user_data` fails. Production shows its save warning only when this device could not store the card and the account has not confirmed it (iPhone, 31 Oct 2026); an account failure alone, with the card safe on the device, says nothing. The chat cloud writer reports only success (`onCloudHolds`), no failure.
- What I chose: the line is built (part c's `NrKeptOnDeviceLine`) and shown on production's existing condition only. Showing it for an account failure needs a failure signal from the chat cloud writer, which is sync code: not changed in this slice. F255 is reported failing for that check.
- Cost to change later: small (a failure callback on `createLabChatCloudWriter`, then the same line)
- **Resolved (part c fixes, 9 Dec 2026)**: `createLabChatCloudWriter` takes an optional `onCommitFailed(bookId, value)`, called where a commit ends untaken (an error, or a conflict whose retry was not applied). It only reports: what is written, when (the 20-second window), the retained copy and the retry on the next push are unchanged, and production passes nothing new to any switch-off surface. `useLabAsk` keeps the cards it stored for a signed-in reader until a commit or sync holds them; one whose commit failed is `cardAccountFailed(id)`. The new reader shows `NrKeptOnDeviceLine` under the answer, above the field (the board's `.cb .ql8`; new `under` slot of `NrPassageCard`), for that or for production's existing condition; "retry saving" sends the same versioned write at once (`retryCardAccountSave`, a `push(..., { now: true })`); a held commit removes the line. Tests: `labChatHistory.commitFailed.test.ts`, `useLabAsk.cardAccountFailed.test.tsx`. Because the failure comes after production's commit window, F255's steps wait for it (Q-S4-34).

## Q-S4-25 — A card's foot is the book's, not the text block's
- Slice / frames: S4 · F103, F268 (and F108, F255, which open above)
- What was unclear: R-101 says a card flips above "when it would pass the page's foot"; F268's card ends at y 777.75, under a text block ending at 752.
- What I chose: the foot is the painted book's bottom less the 12px card gap (y 805 at 900). F103 and F268 now stand below; F108 and F255 still open above, as drawn. A passage's last word broken over two lines ("plaster—tied") counts only its first line.
- Cost to change later: small

## Q-S4-26 — Part b's production strings in Danish (Q-S4b-2, decided)
- Slice / frames: S4 · F188–F212, F256–F261, F279, F280, F315
- What was unclear: part b left production's chat, dictation and Talk strings in English with Sprog = Danish, because the copy test only takes `nr.` rows the package lists.
- What I chose: as part c did (Q-S4c-2), they are rows in `readerCopyAi.ts` (not `nr.` keys), their English pinned to production's constants and sources by `readerCopyAi.test.ts`, with Danish: "Ask about {chapter}…", "Minimize chat", "Dictate a question", "Talk about this book", "Starting microphone…", the six dictation lines, "Unmute", "Microphone access is blocked…" and "Create a free account to keep talking". A line production hands over as text (a dictation notice, an answer's failure) is shown through its row when one holds it (`readerCopyAiKeyFor`). The copy test is unchanged. The old reader reads none of these rows.
- Cost to change later: small

## Q-S4-27 — Prepared assertion checks that cannot pass, from part b (Q-S4b-3, Q-S4b-4), not edited
- Slice / frames: S4 · the spread frames of chat and Talk (Q-S4b-3); F261, F280 (Q-S4b-4)
- What was unclear: the same primer-line word checks as Q-S4-17 stand in chat and Talk frames whose page does not show a chapter opening; F261 and F280 hold two checks at index 0 on `nr-talk-close`, one wanting "×" and one "Close".
- What I chose: assertion files are not changed without the owner's approval. Proposed change: drop the two `nr-primer-line-primer` / `nr-primer-line-summary` checks where the frame's page has no chapter head (as Q-S4-17); in F261 and F280 give the second `nr-talk-close` check `"index": 1`. Those frames are reported failing for these checks only.
- Cost to change later: small

## Q-S4-28 — Phone sideways: the cloth strip (S1 review)
- Slice / frames: S1 built, S4 judges · F026, F027
- What was unclear: the S1 review found the sideways sheet's cloth edge at x ≈ 24, the design at about 30.
- What I chose: sideways only, the cloth is the reference's `.spg::before`: a 6px strip inside the sheet's left edge (x 30 to 36), no edge along the top. The margin reader on a desktop keeps its cloth outside the sheet, as S1 built it.
- Cost to change later: small

## Q-S4-29 — The margin reader's chapter head is compared as flow (prep Q-S4-6, decided)
- Slice / frames: S4 · F064, F171, F173, F178–F180 and every margin-reader frame at a chapter opening
- What was unclear: ERRATA (rule 2.3) puts the margin reader's chapter head 84px below the sheet top; the frames draw it at 40px, so head, initial and text stand 44px lower than the picture. The prep plan's answer (Q-S4-6): treat the head as book furniture in the flow, so no accepted region is needed.
- What I chose: in the margin reader and phone sideways the chapter head carries `data-compare="flow"` (it moves with the text, as the text does). Assertion files are not changed; S2 used accepted regions for its own frames (Q-S2-06) before assertion edits needed the owner.
- Cost to change later: small

## Q-S4-30 — Chat and Talk give the bar its open look (Q-S4b-10)
- Slice / frames: S4 · F178–F180, F183–F185, F193–F203 (desktop chat and Talk)
- What was unclear: the frames draw the open bar (its shadow `--nr-sh-header-open`, the line at .55, the t in ink) while chat or Talk is open; S2's panels set it through `NrPanelFrame`, which chat and Talk (drawn in S1's shell) do not use.
- What I chose: `useNrPanelOpen` (exported from S2's `NrPanelFrame.tsx`, the same root flag) is called by chat and Talk while open on a desktop layout, as "a panel from the icons"; LabApp lights the t while chat or Talk is open (switch on only).
- Cost to change later: small

## Q-S4-31 — One selected word opens the bar, not production's definition card
- Slice / frames: S4 · F091–F093 (define), every one-word selection
- What was unclear: production opens its definition card at once when the selection is one word (`defaultPopupMode`); the design's selection bar is the same for every selection, and define is a row of its More list (R-089; F091–F093 select "reveries", wait for the bar, open More, choose Define).
- What I chose: with the switch on, a selection of one word opens the bar (`popupMode` "main"); Define from More opens part a's define card. Switch off: unchanged.
- Cost to change later: small

## Q-S4-32 — S2's and part c's "AI use" row on one class name
- Slice / frames: S2, S4 · F158 (t menu), F281–F286 (cards and chat)
- What was unclear: S2's t menu row and part c's allowance row are both `.nr-ai-use`; part c's padding took 10px off the t menu (F158: 419 for 429) and S2's 46px height reached the cards' row.
- What I chose: part c's rule is scoped to its own row (`.nr-ai-use[data-state]`, which only part c's carries) and sets no minimum height. Nothing else changes.
- Cost to change later: small

## Q-S4-33 — Does a note card fade the page? F078 says yes, F084 draws no fade
- Slice / frames: S3, S4 · F077, F078, F083 (judged in S4, assert the .78 fade under a note card on the spread), F084 (judged in S3, a note card on the spread drawn without it)
- What was unclear: rule 5.6 / M-15 fades the page under "a card"; S3's note card does not fade it, and S3's F084 passes that way.
- What I chose: unchanged (no fade under a note card), so the S3 frame that passes keeps passing; F077, F078, F083 report the fade check failing. For the owner: say whether a note card fades the page; the change is one selector in `ai/cards/cards.css`.
- Cost to change later: small

## Q-S4-34 — Prepared checks that contradict the errata or an earlier slice's frame (F018, F022, F135, F275, F277), not edited
- Slice / frames: S4 · F018, F022 (built in S1), F135 (built in S2), F275, F277
- What was unclear:
  - F018 checks a lit top bar (back arrow, edition at their lit places) while also asserting `data-quiet="true"`; ERRATA (F018, rule 6.8, M-09) says the margin reader's bar fades while reading, as built.
  - F022 checks the quiet title at x 592.25; S1's F023, judged and passing in S1, checks the same quiet line at x 600.5 (centred on the window). Both cannot pass; S1's measure stands. F022 also counts the hidden edition part as present (it fades to 0 and stays where a click finds it, as S1 built).
  - F135 checks the foot as "The Counterpane · 34% of chapter"; S2 decided the foot keeps "34% of chapter" with a panel open (Q-S2-05), and S2's F112, F115, F129 and F142 check exactly that.
  - F275, F277 check "the answer" (`nr-card-answer`) as the guest's kept question; the frames draw that question typed in the field, which a check cannot read (prep Q-S4-13).
- What I chose: the build follows the errata and the slices' decisions; the checks are not edited (owner approval needed). Proposed: F018 drops the lit-bar boxes; F022's title box becomes x 600.5 and its edition count check goes; F135's progress text becomes "34% of chapter"; F275 and F277 drop "the answer".
- Cost to change later: small

## Q-S4-35 — F255's picture comes after production's commit window
- Slice / frames: S4 · F255
- What was unclear: F255 is the explain card after `commit_user_data` failed. Production sends a card to the account only after its 20-second coalescing window (`LAB_CHAT_COMMIT_COALESCE_MS`, the Disk IO fix of 22 Oct 2026), so the failure, and the line, come about 20 seconds after the answer; the fixture's steps took the picture as the card opened.
- What I chose: production's timing kept (a card is not committed at once to make the line come sooner: that would add a commit per card, which the window exists to avoid). The fixture now waits 15 seconds (three `wait` steps of 5, the most one step may wait) and then for `nr-notice[data-notice="kept-on-device"]`; listed in `states/fixture-changes.json`, as S2 did for production's 4-second follow-request delay (Q-S2-15).
- Cost to change later: small

## Q-S4-36 — Catch me up's cards follow the catch-up boards, not the other cards' shell
- Slice / frames: S4 · F181, F182, F186, F187, F191, F192
- What was unclear: the catch-up boards draw their cards with measures of their own: in the margin reader the round-7 timeline (24px gutter, 10px between entries, "you are here" beside its place, upright in the ink, as the board's `.here` row lays it out); on the spread a panel with no padding, its label row a 46px band over a hairline (`.lb2`), the field in 2px 22px 20px; on the phone the r5 sheet (10px 22px 26px, a small-caps label over a hairline). The shared card shell gave them the other cards' padding and label rows, and the card answer's paragraph margins reached into the timeline.
- What I chose: the boards' measures, scoped to `.nr-card[data-kind="catch-up"]` and the timeline (`ai/states/states.css`), so no other card moves. The phone sheet keeps the asserted radius token (28px) where the r5 board draws 22px. Not changed: other notes-column cards with ⁂ may share the 7.7px-short gap after the ⁂ that the catch-up card had (part a's shell; their frames were not in this task).
- Cost to change later: small

## Q-S4-37 — A saved AI card from the notes column, and F089's fixture words
- Slice / frames: S4 · F089 (and F027)
- What was unclear: in the margin reader a click on an AI card's line in the notes column opened production's rail card; and F089's fixture gave the card and the last note other words than the frame draws.
- What I chose: with the switch on, the notes column opens part a's saved card in the column, as the spread's numbers do (R-110). F089's fixture now gives the last note the frame's words (`fixture-changes.json`, with its reason). The frame itself draws the explain answer two ways ("The stuff of indoor walls…" in the notes column, "Indoor walls: people shut in at work all week." in the open card), so its margin note 3 check fails against the card's answer the fixture keeps; proposed: the note check takes the card's words. F027 shares the mark set `moby-ch1-a` with many frames, so its card's words are left as they are.
- Cost to change later: small

## Q-S4-38 — A saved AI card's number, a tap on its passage, and the sheet's corners with the keyboard up
- Slice / frames: S4 · F027, F089, F090, F096, F106 (and S7's F309)
- What was unclear: (1) S3's `nrOpenNumberRef` opened note cards only; a number, a notes-column line or a passage of a saved AI card did nothing. (2) On the phone a tap on a saved AI passage near the page's edge turned the page (production exempts only saved marks from the edge tap), so F090's card never opened. (3) S7's commit 694dd555a7 gave every phone passage sheet 14px top corners while its field has focus; F106 (judged in S4) draws the ask sheet with its typed question, rule 17.5's state, at 28px, and D-142 / erratum F309 give 14px to the chat tool sheet only.
- What I chose: (1) `nrOpenNumberRef` tries a note first, then opens the saved AI card (the same answer, never asked again) and rings its number. (2) With the switch on, a tap on a saved AI passage takes the saved mark's path in `LabPassage` (no edge turn; 'lookup', routed by `nrOpenAiAtRef`). Switch off: there are no AI passages, so nothing changes. (3) The card rule is removed; passage sheets keep 28px. The 14px keyboard corners stay a chat-sheet matter for S7 (the chat rule was removed earlier because F196 and F257 draw 28px with the field focused; the state page has no keyboard signal, so F309 needs one, e.g. a visualViewport check, rather than :focus-within).
- Why: README § 5; DESIGN-RULES 17.5 and D-142 as written; the frames judged in S4.
- Cost to change later: small

## Q-S4-39 — A flaky switch-off check that is older than S4 (owner item)
- Slice / frames: none (CI `reader-panels`, `check-free-mode-t-menu.mjs`)
- What was unclear: "desktop Both: Summarize this chapter shows its card, counted once" failed once in CI on this PR (a rerun passed), and it tests the switch-off reader.
- What I found: the failure is not new. Same machine, same build steps, runs interleaved: origin/main 9e001b3b15 failed 3 of 6, this branch 4bee43b856 failed 2 of 6, always this one check. The check reads the card's text as soon as its first beat appears. In failing runs the card read only "Summary · Book 3 ×"; the request count (1) and the free-action count (1) were right every time. One run also failed the phone's "Summarize this chapter shows the chapter's summary on screen" the same way.
- What I chose: no change on this branch. A separate PR against main, #989 (`ci/free-mode-summary-wait`, not merged), waits for the summary's own words before the unchanged checks. With it the check passed 8 of 8 (4 on main's build, 4 on this branch's build).
- Owner: merge #989 when convenient (test-only), or say how to treat this check in the meantime.
- Cost to change later: small

# Part b's questions (from S4b-questions.md)

## Q-S4b-1 — Owner rulings carried: bundled releases, Danish
- Slice / frames: S4 · every frame of part b
- What was unclear: nothing; logged as the brief asks.
- What the package says: `RELEASE.md` § 3 (one slice per release); `DESIGN-RULES.md` 1.3.
- What I chose: **Owner rulings, 8 Dec 2026**: S4 ships in bundle C (S4 + S7); the new reader keeps the Danish interface (Q-001). Part b adds `nr.chat.*`, `nr.talk.*`, `nr.dict.*` rows (`app/src/i18n/newReaderCopy/s4b.ts`, joined into slice S4 in `newReaderCopy/index.ts`).
- Why: owner rulings come first (README § 4).
- Cost to change later: small

## Q-S4b-2 — Production strings that the copy test will not take as `nr.` rows stay English
- Slice / frames: S4 · F188–F212, F256–F261, F279, F280, F315
- What was unclear: the Danish rule (brief, "one rule for every slice") says Talk, dictation and the chat's failure lines show in Danish. `readerCopy.newReader.test.ts` only accepts an `nr.` row whose English is in the package's copy list (status `new`) or in `spec/*.md`. Production's own strings that the frames show (`Unmute`, `Microphone access is blocked`, its instruction, "No speech heard. Tap the microphone to try again.", "The answer was interrupted. Please try again.", "Ask about {chapter}…", "create a free account to keep talking", "Starting microphone…", the other dictation and failure lines, and the accessible names "Minimize chat", "Dictate a question", "Talk about this book") are `production` strings or not listed at all, so the test fails on them.
- What the package says: `build/TESTS.md` § 5 item 6; the brief's Danish rule.
- What I chose: rows only for the strings the test accepts (Connecting to AI…, Listening, Thinking, Speaking, Microphone off, Disconnected, Mute, End, Reconnect, the dictation's "Listening — tap stop to finish" and "Writing down what you said…", the AI voice line, the trial line, create one / sign in, moved to chapter {n} / undo, end). The strings above are drawn from production's constants (`LAB_CALL_COPY`, `MICROPHONE_MESSAGES`, `DICTATION_COPY`, `LabChatError`, `LAB_COPY`) and stay English with Sprog = Danish, as production shows them today. I did **not** widen the test (a change to accept production's strings was refused as weakening a check). Danish for these needs either the owner's go-ahead to extend the test to production strings, or the package's copy list to carry them as `new`.
- Why: README § 5 (a test is not loosened to make the build pass); production stands for strings the package does not list.
- Cost to change later: small (rows and the test's acceptance)

## Q-S4b-3 — The primer-line checks in spread frames where the chapter head is not on the page
- Slice / frames: S4 · F183–F185, F193–F195, F197–F202, F209–F211, F256, F258, F259, F279, F315
- What was unclear: the prepared assertion files check `nr-primer-line-primer` and `nr-primer-line-summary` (text "primer", "summary") on the spread at pages 2–3. The reference pages carry the chapter opening off-window in their column flow; the build draws only the pages in view, so the elements do not exist and both checks fail. Everything else in these frames passes (pixels, blocks, every other assertion).
- What the package says: `prep-s4.md` § 2 ("one check per copy string").
- What I chose: left the checks as they are (removing them was refused as weakening a check). Proposed to the S4 integrator: drop the two checks where the frame's place is past the chapter opening (the words are not on screen), as part a already aligned other copy checks with S1's built conventions (commit 7e9c86aa0d).
- Why: README § 5; the frame, not the reference page's hidden flow, is the screen.
- Cost to change later: small

## Q-S4b-4 — F261 and F280 ask for two different texts at the same element
- Slice / frames: S4 · F261, F280 (phone, microphone blocked / guest's trial)
- What was unclear: both files hold `[data-testid="nr-talk"] [data-testid="nr-talk-close"]` with text "×" and `[data-testid="nr-talk-close"]` with text "Close", both at index 0. Both selectors match the card's × first, so no build can pass both.
- What I chose: the build gives the card's × and the round "Close" both `nr-talk-close` (the frames' parts); the second check needs `"index": 1`. Left for the integrator (assertion data).
- Cost to change later: small

## Q-S4b-5 — The Talk orb is production's live canvas: `data-compare="ignore"`
- Slice / frames: S4 · every Talk frame with the orb
- What was unclear: MOTION.md says to keep production's orb (`VoiceOrb.tsx`, a canvas animated every frame, never re-timed); the frames draw one still of dots. No still of the live canvas can match the picture.
- What I chose: the orb's box carries `data-compare="ignore"` (COMPARE § 5 difference 4: content the app cannot hold still, like a video surface). Its size and place are the frames' (150 px, 110 px beside transcript words, 18 px under the head). One use, the same element in every Talk frame; to list in `PROGRESS.md` with this reason.
- Why: MOTION.md (keep production's orb) outranks the picture for motion.
- Cost to change later: small

## Q-S4b-6 — A raw server reply in chat reads as "The answer was interrupted."
- Slice / frames: S4 · F256
- What was unclear: on an HTTP 500 production's chat shows the reply's own `error` string (useLabAsk.ts: "Service unavailable", or on the state page "server"); the frame shows production's `LabChatError` default, "The answer was interrupted. Please try again. · try again".
- What I chose: the new chat shows production's worded lines as they are (busy, overloaded, allowance, sign in, …) and any other reply as production's interrupted line (`nrChatFailureLine`, `ai/chat/notices.ts`), with `data-notice` `ai-interrupted`.
- Why: the frame (rule 12.1) for the look; production's own words for the text.
- Cost to change later: small

## Q-S4b-7 — Talk keeps its panel when the call fails to start; the guest's ended trial shows in it
- Slice / frames: S4 · F258–F261, F279, F280
- What was unclear: production closes the call surface when the start fails (`startCallVoice`, `started === false`) and opens the account sheet for a guest's used trial; N-38 keeps the Talk panel with the reason ("Microphone access is blocked", "That was today’s two minutes of Talk").
- What I chose: with the switch on only, a failed start leaves the call open (`LabApp.tsx` `startCallVoice`: `started === false && !nr`), and an account prompt for `voice` is drawn in the Talk panel instead of the account sheet (`nrTalkTrial`); "create one" and "sign in" are production's `labSignInHref` links; closing it closes the prompt as the sheet's × does. Switch off: unchanged.
- Why: NEW-BEHAVIOUR N-38.
- Cost to change later: small

## Q-S4b-8 — The phone Talk card: × ends the call, the grab handle minimises
- Slice / frames: S4 · F190, F204–F208, F260, F261
- What was unclear: the phone card's head shows only × (`nr-talk-close`, F190), and F208's fixture minimises it through `nr-talk-minimise`, which the card must therefore carry.
- What I chose: × ends the call (production's phone card does); the grab handle at the card's top is a button `nr-talk-minimise` ("Minimize the conversation") that leaves the 40 px strip "⁂ talk · listening   open · end".
- Why: README § 5 step 4 (production's card closes with the call; the strip's "open" needs a way to it).
- Cost to change later: small

## Q-S4b-9 — State page: Talk and dictation scripted in the page (harness.d/s4b-talk.js)
- Slice / frames: S4 · every Talk and dictation frame
- What was unclear: `harness.js` answers the voice session with a shape production does not read (`{ ok, url, token }`; production reads `value`), refuses the signed-in realtime socket (`wss://api.x.ai/...`, not a "voice" URL), has no MediaRecorder for production's recording path, and answers a waiting chat with nothing even when `ai.status` lines are given (F195).
- What I chose: a separate add-on (`app/scripts/reader-states/harness.d/s4b-talk.js`, loaded after `s4-ai.js`) plays the far end of production's own protocol per `state.talk` (session.created/updated, speech start/stop, an answer whose audio never ends, a dropped call with the fixture's `caption`, the heard words, the voice's words and the tool call for F203, then speaking on), answers the session route with production's shapes (`talk_trial_used` for a used trial), adds the audio nodes the session builds, a MediaRecorder that hands over one small clip, and streams a waiting chat's status lines. Nothing leaves the page; harness.js is not edited.
- Why: STATE-PAGE.md § 3 (`talk`, `ai.status`) and STATE-PAGE.md § 4.
- Cost to change later: small

## Q-S4b-10 — Margin-reader frames F178–F180: two differences outside chat and Talk
- Slice / frames: S4 · F178, F179, F180
- What was unclear: the panels match; the frames fail on (1) the chapter head standing 44 px lower than the picture (`prep-s4.md` Q-S4-6: build the margin text column to contain the head, or accept it) and (2) a strip under the bar where the design draws the open header's shadow (`--nr-sh-header-open`) and the core sets none while a panel is open.
- What I chose: left to S1 / the S4 integrator (shared furniture, not part b's files).
- Cost to change later: small

# Part c's questions (from S4c-questions.md)

## Q-S4c-1 — Owner rulings carried by part c
- Slice / frames: S4 · all part c frames
- What was unclear: nothing; recorded so the part's file is complete.
- What the package says: shared brief, "Danish — one rule for every slice" (supersedes prep Q-S4-9) and "Owner ruling: bundled releases" (S4 ships in bundle C with S7).
- What I chose: **Owner rulings, 8 Dec 2026.** With Sprog = Danish every word part c shows is Danish, including production's strings that live outside `readerCopy.ts` today (AI settings, the allowance, the answer errors, the wait line). Releases are bundled (C = S4 + S7); part c opens no PR of its own.
- Why: owner rulings outrank the package (`README.md` § 4).
- Cost to change later: small

## Q-S4c-2 — Where production's own AI strings live, so they can be Danish
- Slice / frames: S4 · F171–F176, F252–F257, F281–F286, F094, F195
- What was unclear: the Danish rule needs Danish for production strings kept in `LabAiSettings.tsx`, `labAiAllowance.ts`, `labCompanion.ts`, `labCopy.ts`. `readerCopy.newReader.test.ts` lets an `nr.` row exist only when its English is a *new* string of the package's copy list or a spec, so production's strings cannot be `nr.` rows.
- What the package says: `build/TESTS.md` § 5 "Interface language"; the shared brief's Danish rule.
- What I chose: a new table `app/src/i18n/readerCopyAi.ts` (`READER_COPY_AI`, keys `ai.*`), spread into `READER_COPY` by one line in `readerCopy.ts`. Its English is production's constant letter for letter, held there by `readerCopyAi.test.ts` (it imports `AI_SETTINGS_COPY`, `AI_USAGE_COPY`, `LabChatError`, `LAB_COPY`, `LAB_STILL_LOOKING_LINE`). The old reader reads none of these rows, so nothing changes with the switch off. Part c's new strings are `nr.ai.*` rows in `app/src/i18n/newReaderCopy/s4c.ts`, spread into `NR_COPY_S4` (`s4.ts`).
- Why: README § 5 step 4 (closest existing pattern: production's own copy table, extended).
- Cost to change later: small

## Q-S4c-3 — Catch me up's place lines are drawn but not in the copy list
- Slice / frames: S4 · F181, F182, F186, F187, F191, F192
- What was unclear: "Chapter 4 — The Counterpane, 34% in" and "Chapter 1 — Loomings, at the start" are drawn and asserted, but `states.json` lists neither form as copy, so `nr.` rows for them fail the copy test.
- What the package says: N-33; ERRATA F186/F192 (the place line prints the foot line's percentage; "at the start" is the wording at 0%).
- What I chose: rows `ai.catchUpPlace` "{chapter}, {percent}% in" / "{chapter}, {percent} % inde" and `ai.catchUpStart` "{chapter}, at the start" / "{chapter}, ved begyndelsen" in `readerCopyAi.ts`. `{chapter}` is the top bar's label of the chapter (`headerChapterLabel`), `{percent}` the foot's rounded chapter percentage. Entry labels need no row: production's unit title with each " — " as " · " ("Chapter 1 · Loomings", drawn lower case in small caps).
- Why: README § 5 step 1 (the frames and the erratum say exactly what to print); the copy test leaves no other home.
- Cost to change later: small

## Q-S4c-4 — The reset date: "1 January" or production's "Jan 1"
- Slice / frames: S4 · F281–F286
- What was unclear: the copy list marks "Resets 1 January" and "AI features are paused until 1 January. …" as production strings, but production formats the date `en-US` short ("Jan 1", `labAiAllowance.ts` `aiAllowanceDate`) and ends the low note with a full stop ("Running low. Resets Jan 1.").
- What the package says: the frames draw "1 January" with no closing stop; N-35 repeats it.
- What I chose: the reading surfaces print the day as `en-GB` day + long month in UTC ("1 January"; Danish `da-DK` "1. januar") and no closing stop (`nrAllowanceDate`, `nrAllowanceNote`). Production's account cards keep "Jan 1".
- Why: README § 5 step 1 (the frame is the design).
- Cost to change later: small

## Q-S4c-5 — Which failure says which line, in a card and in chat
- Slice / frames: S4 · F252–F257, F268, F269
- What was unclear: the same server error reads "could not be loaded" in an explain card (F252) and "was interrupted" in chat (F256).
- What the package says: rule 12.1 ("use production's wording where production has a string"); the frames.
- What I chose: production's own split (`nrAiNotice`): chat always shows the companion's `LabChatError` message; a card shows the typed messages (busy, service busy, unavailable, resting, interrupted) and "The answer could not be loaded. Please try again." for anything untyped (`marginPhone/LabPhoneCards.tsx` `PhoneStreamAnswer`). Kinds: `ai-error`, `ai-busy` (rate limit, overloaded, AI resting), `ai-interrupted`, `offline`, `guest-limit`, `allowance`. Offline, the allowance and AI resting offer no "try again" (N-37; production shows none for resting); every other failure does (R-184).
- Why: production stands (README § 5 step 2).
- Cost to change later: small

## Q-S4c-6 — Offline line for actions the package does not word
- Slice / frames: S4 · F268, F269 (and every other AI action offline)
- What was unclear: N-37 words only Explain and Chat and says "the action's name changes".
- What I chose: `nr.ai.explainOffline` and `nr.ai.chatOffline` as worded (Danish from the prep plan); every other action uses `ai.offlineAction` "{action} needs a connection. You can keep reading." with production's action name (Ask, Evaluate, Counterpoint, Define, Primer, Summary, Catch me up); Danish "{action} kræver forbindelse. Du kan læse videre."
- Why: README § 5 step 4 (the two worded lines are the pattern).
- Cost to change later: small

## Q-S4c-7 — The harness answers a used-up allowance with a body production does not recognise
- Slice / frames: S4 · F282, F283
- What was unclear: `harness.js` answers an `ai.error: "allowance"` request with HTTP 402 `{ error: "allowance_used_up" }`; production recognises only `{ error: "allowance_used" }` (`labAiAllowance.ts` `ALLOWANCE_USED_ERROR`, `labCompanion.ts` `labChatErrorType`), so production code would read it as a plain HTTP failure.
- What I chose: the new surfaces take "used up" from production's own allowance read (`/api/ai-allowance`, `state: "used_up"`, which the harness serves from `state.allowance`), and `nrAiNotice({ allowanceUsedUp })` lets that win over the request's error, so the frames do not depend on the 402 body. `harness.js` is S0's shared file and is not edited here; the integrator may correct the body to `allowance_used` in one line.
- Why: production stands (README § 5 step 2).
- Cost to change later: small

## Q-S4c-8 — The settings hint's colour: the frame draws meta grey, the prep assertion asks for `--nr-hint`
- Slice / frames: S4 · F171–F176
- What was unclear: the reference boards draw the settings hints (`.hint2`) in `--meta` #6a6256; the prep's assertion files check `nr-settings-hint` against `token:nr-hint` (#8a8273), a token the package defines for the first-visit hint (`tokens/inconsistencies.md` row 18).
- What I chose: built to the assertion (`--nr-hint`), so the exact-value checks pass; the difference is a slightly paler grey on two short lines. Not changed in the assertion files by part c. For the integrator / reviewer: if the frame should win, change `--nr-hint` to `--nr-meta` in `ai/settings/settings.css` (`.nr-settings-hint`) and the six assertion files together.
- Why: the assertion is the test the slice is judged by; the cost of either choice is one line.
- Cost to change later: small

## Q-S4c-9 — Catch me up folds only on the spread and the phone
- Slice / frames: S4 · F182, F187, F192
- What was unclear: N-33 says earlier chapters fold to one line, but the margin card (F182) draws every entry in full.
- What I chose: `NrCatchUp placement="margin"` folds nothing; `panel` and `phone` fold every entry but the latest finished one (one line with "…"; a tap on its label or line opens it, as production's fold does). Production's own `folded` flag (older parts) is not used: in the frames the two most recent chapters fold too.
- Why: README § 5 step 1 (each frame draws its placement).
- Cost to change later: small

## Q-S4c-10 — Part c is built without S2, S3 and parts a and b
- Slice / frames: S4 · every part c frame
- What was unclear: every part c frame is reached through parts other builders make in parallel and that were not on any branch when part c was cut: the t menu and its rows (S2: `nr-panel[data-panel="t"]`, `nr-menu-row`), the panel frame and head (S2: `NrPanelFrame`, `NrPanelHead`), the selection bar (S3), the AI card shell and ask field (part a), chat (part b). So `compare.cjs --slice S4` cannot pass any part c frame on this branch alone.
- What I chose: part c is the bodies and states those shells mount, with the test ids of the prep plan, plus the copy, CSS and unit tests; how each is mounted is written at the head of `ai/states/index.ts` and `ai/settings/index.ts` for the integrator. Each body was checked by eye against its frame at full size in a scratch page that placed it where the frame draws it (F171, F173, F175, F176, F186, F187, F255, F276, F282: near-identical; see `progress/S4c.md`). The frames' compare runs on the integration branch.
- Why: README § 5 (keep building); the shared brief's split of S4.
- Cost to change later: small

## Q-S4b-11 — Chat's states from part c: offline field, a guest's limit, the allowance (F269, F278, F284–F286)
- Slice / frames: S4 · F269, F278, F284, F285, F286
- What was unclear: N-37 says the offline chat's field stands at 50% opacity; F269 draws it at full strength. The board's "AI use" row is 46 px tall with its words centred, while ERRATA F281–F283 rules its padding 6px 0 (a 27 px row).
- What I chose: chat draws part c's own parts (`NrAllowanceBlock`, `NrAiFailureLine` with `nrOfflineNotice('chat')`, `NrGuestLimitLine`, `nrGuestLimited` / `nrKeepQuestion` / `nrTakeKeptQuestion`). Offline: the field and its microphone and talk are disabled, drawn at full strength as F269 (the frame is what compare holds), the line under the field. A guest at the limit: the question stays in the field in meta grey, unsent (no account sheet), the line "… · create one · sign in" under it; after sign-in the kept question is sent once. Allowance: the row above the field when low; used up, the row, the paused line and "top up $5 $10" in place of the field; the row keeps the erratum's 6px padding and stands 19.5px above what follows, so its words sit where the board's 46 px row centres them. The phone card used up is 544 of 844 px (F286). LabApp passes the new chat an `nrAccount` (signed in, book, token) with the switch on only.
- Why: README § 5 (the frames for the look; part c's components so every AI surface says the same).
- Cost to change later: small
