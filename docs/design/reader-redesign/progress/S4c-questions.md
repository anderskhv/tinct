# Questions raised by slice S4, part c (AI settings; waiting, failures, offline; guest limit, allowance, top-ups; catch me up)

Entries for `QUESTIONS.md`, to be merged at release (numbered within S4c so the three S4 parts never collide). Format as `QUESTIONS.md`. The prep plan's Q-S4-1 to Q-S4-13 (`progress/prep-s4.md` § 7) are the S4 integrator's to copy; where part c touched one it says so below.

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
