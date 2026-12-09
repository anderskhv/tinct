# S5 questions (to be merged into `../QUESTIONS.md` at release)

Format as in `../QUESTIONS.md`. Numbered Q-S5-nn so they do not collide with other slices built side by side.

## Q-S5-01 — Owner ruling: bundled releases
- Slice / frames: S5 · release
- What was unclear: `build/RELEASE.md` § 3 releases one slice at a time.
- What the package says: `build/RELEASE.md` § 3.
- What I chose: **Owner ruling, 8 Dec 2026** ("ok lets go"): slices release in three bundles (S1; S2+S3+S5+S6; S4+S7). S5 stops at the review gate and is released inside bundle B. The DECISIONS.md row is added by the first bundle PR after S1.
- Why: an owner ruling outranks the package.
- Cost to change later: small

## Q-S5-02 — The t menu that leads to Audio settings, before S2 lands
- Slice / frames: S5 · F168, F169, F170, F250, F251
- What was unclear: the steps of these frames open the t menu (`nr-panel` `data-panel="t"`) and press its row `nr-menu-row` `data-row="audio-settings"`. The new t menu is S2's (NrTMenu), built in parallel and not on this branch.
- What the package says: `build/STATE-PAGE.md` § 6; S2's prep plan (on the S2 branch, not this one).
- What I chose: a stand-in. Production's `LabSuperMenu` takes `nrIds` (true only with the switch on) and then answers to `nr-panel`/`data-panel="t"` and `nr-menu-row`/`data-row`. Nothing changes with the switch off. When S2's NrTMenu is merged in bundle B, drop the `nrIds` prop and its two attributes (S2's menu carries the same ids). **Resolved:** S2 merged (54e150c282); the stand-in is dropped and S2's t menu leads to Audio settings.
- Why: README § 5 step 4; the frames judge the Audio settings panel, not the menu.
- Cost to change later: small

## Q-S5-03 — OWNER ITEM: the voice reading the next chapter's title (F236, F246)
- Slice / frames: S5 · F236, F241, F246
- What was unclear: nothing in the design: N-45 and R-141 say that after the two-second rest the voice reads the next chapter's number and name, and the frames wash the word "The" of "Chapter 2 — The Carpet-Bag". Production's narration (the narration route, `useLabListen` narration clips) reads no chapter title; `titleClip` exists only for recorded (Kokoro) audio, so N-45's "already read aloud (`useLabListen.ts:216` `titleClip`)" holds only for recorded audio.
- What the package says: NEW-BEHAVIOUR.md N-45; DESIGN-RULES.md 13.x; README § 4 (the design is not silent here).
- What I chose: not built. Reading the title needs the Worker to synthesise a title clip per chapter and voice (a paid synthesis on first play), and the Worker serves readers with the switch off too, so the change would reach them. That is outside a switched slice and needs the owner's go-ahead (CLAUDE.md "Ask Anders first": spending money). The rest, the label and time switching to the new chapter and the page turn are built; F236 and F246 fail on the washed title word until the owner decides.
- Why: a design-versus-production conflict that costs money and changes switch-off behaviour: the owner's decision, not a fallback.
- Cost to change later: medium (Worker route and a narration text per chapter title; S5's ribbon needs no change)
- **Owner ruling (Anders, 9 Dec 2026, in chat: "yes chapters should be read aloud"):** build it, for every reader, the switch-off reader included. Built on `narration/chapter-titles`: the title is its own Grok cue (`kind: 'chapter-title'`) cached per chapter and voice; paragraphs, word indexes and cached chapter audio are untouched; with the switch on, the chapter head's words take the trail and the wash as they are spoken (F236, F246). DECISIONS.md row of 2026-12-09.

## Q-S5-04 — The ribbon on the phone: the holder, 38 px disc
- Slice / frames: S5 · every phone audio frame
- What was unclear: the assertion files (written from the skeletons) asserted `nr-ribbon` as the controls row (y 772, 44 high) and the disc as 32 px. `tokens/measurements.md` § 2 gives the phone ribbon as the holder (y 760, 84 high: "Audio ribbon, phone (holder)"), and the audio reference CSS and the pictures draw the phone disc 38 px (`.ph .ribP .rib .pp{width:38px}`); the measurements table row for the disc lists phone frames under the margin value.
- What I chose: `nr-ribbon` is the surface (the holder, 0/760/390/84, as STATE-PAGE § 5 asks the id to be on the surface); the phone disc 38 px. The assertion files of the 18 phone frames were changed accordingly.
- Why: README § 4 (measurements' explicit holder row; the picture where the table merges layouts).
- Cost to change later: small

## Q-S5-05 — The phone page in the audio frames is drawn 4 px lower than in the reading frames
- Slice / frames: S5 · the phone audio frames
- What was unclear: the audio board draws the phone chapter head at y 116 and the initial at 286.75; the shared kit (F024, F025) has the text block at y 112.
- What the package says: `tokens/inconsistencies.md` rows 13 and 14: the audio frames redraw the page from their own style list; the shared kit is the reference for the page.
- What I chose: the page as S1 builds it (head y 112, initial 282.75); the assertion files of the phone audio frames were changed.
- Why: README § 4 (inconsistencies.md ranks above the picture).
- Cost to change later: small

## Q-S5-06 — Phone Audio settings with eleven speeds
- Slice / frames: S5 · F170, F251
- What was unclear: the sheet draws eight speeds and stands at y 165; eleven rows make it 77 px taller, over the top bar.
- What the package says: `tokens/measurements.md` ("height follows the content"), rule 13.2 (eleven rows).
- What I chose: the sheet is as tall as its rows up to the tallest phone sheet the package draws (F170: top at y 165, `max-height: calc(100% - 165px)`); taller, its body scrolls. The speed list is the eleven rows, fastest first; the list's area is an accepted region (ERRATA F168–F170).
- Why: README § 5 step 4 (the frame itself is the closest pattern).
- Cost to change later: small

## Q-S5-07 — The harness's media clock for the audio states
- Slice / frames: S5 · every audio frame
- What was unclear: `build/STATE-PAGE.md` § 4 gives every word the same length and a media stub whose clock never moves. Production's narration plays one sentence group per clip on one element; a clock that never moves is a stall to production's watchdog (1.8 s), the canned silence really plays under autoplay and fires its own `ended`, and the reader knows the chapter's total only when every clip's length is known.
- What I chose (in `harness.d/s5-audio.js`): every sentence group gets its own address and place on one chapter clock; an element that plays a clip before `time` plays it to its end at once, the clip that holds `time` stops there (its clock creeps 0.06 s every 1.4 s, so the shown second and word stay and production's watchdog sees a clock that moves); the browser's own media events are kept from the reader; the narration answer carries every paragraph of the chapter (hashed as production hashes them) so the total is not an estimate (DATA.md § 4: "the frames show the plain total because their fixtures have every clip's real length"); production's narration reads no title, so the clock starts with a lead as long as the title's words; before and after `at` the words are evenly long on each side, so `at` starts exactly at `time` and the chapter lasts `duration`; `status: "paused"` presses the ribbon's pause.
- Why: README § 5 step 4; the reader's own code then reaches every state.
- Cost to change later: small

## Q-S5-08 — Accessible names of the ribbon
- Slice / frames: S5 · F213 and every ribbon
- What was unclear: the package names only R-181's states; the copy test asks every `nr.` row to be a string of the package's lists.
- What I chose: disc `top.play` / `top.pause` / `top.cancelAudio` (production); skips "Skip back" / "Skip forward" (R-136's words); scrubber production's name `foot.chapterPosition` ("Chapter position" / "Sted i kapitlet"), its `aria-valuetext` the time as the ribbon shows it ("2:28 / 14:12", no words to translate); the panel's ← "Back to Menu" (`top.backTo`); speed chip "Speed 1.25×"; settings icon `menu.audioSettings`; header ■ "Stop"; the daily limit line's name production's full sentence.
- Why: README § 5 steps 1, 3.
- Cost to change later: small

## Q-S5-09 — The copy test accepts production strings the package lists
- Slice / frames: S5 · F262–F265 (narration errors)
- What was unclear: `readerCopy.newReader.test.ts` (S1) accepts an `nr.` row only when its English is a *new* string of the copy list. The narration error lines are production strings written inline in LabApp with no copy row, so under the owner's Danish ruling they need an `nr.` row.
- What I chose: the test also accepts strings the package lists with status "production". Flagged as a test change in the PR.
- Why: owner ruling Q-001 (every new reader string has Danish).
- Cost to change later: small

## Q-S5-10 — Pausing in the margin reader does not move the page when the voice is on it
- Slice / frames: S5 · F220
- What was unclear: production's pause in the margin reader anchors the page on the voice's paragraph (`setContinuousAnchor`), which scrolls; F220 draws the paused page where it stood.
- What I chose: with the switch on, pause keeps the scroll when the voice's word is on screen; the place is the word all the same (stored as production stores it). Off screen, production's anchor.
- Why: README § 4 (the frame over production's behaviour for what the design shows).
- Cost to change later: small

## Q-S5-11 — Trail and wash stay while paused or stopped by a failure
- Slice / frames: S5 · F220, F222, F224, F262–F265
- What was unclear: production paints the trail only while playing.
- What the package says: N-47 ("the ribbon, the trail and the speed pill stay"); the paused frames draw trail and wash.
- What I chose: with the switch on, the trail and the spoken word stay painted while the ribbon is up paused or with a failure line.
- Why: README § 4.
- Cost to change later: small

## Q-S5-12 — Focus after ▶
- Slice / frames: S5 · spread audio frames (the bar quiet)
- What was unclear: ▶ in the bar becomes ■; production leaves focus on it, and a focused bar never goes quiet (M-09), while the spread frames draw the bar quiet.
- What I chose: focus that pressed ▶ moves to the ribbon's disc, the one pause control (R-135).
- Why: README § 5 step 4.
- Cost to change later: small

## Q-S5-13 — "downloaded chapters" opens contents
- Slice / frames: S5 · F270
- What was unclear: N-19 (d) asks contents to show chapters with downloaded audio in ink and the rest greyed; production keeps no list of downloaded audio.
- What I chose: the link opens contents (S2's panel); the greying is not built.
- Why: README § 5 step 3.
- Cost to change later: medium

## Q-S5-14 — "No audio for this chapter" and "for this edition" from the narration's answer
- Slice / frames: S5 · F266, F267, F270
- What was unclear: the fixtures have `/api/narration/ensure` answer "unavailable"; production shows that answer as its generic failure ("This passage has no narration yet. Try again."), and keeps its own "no audio" notice (`lab-audio-unavailable`) for editions the catalogue marks without audio.
- What the package says: N-47's lines; the fixture notes of F266 and F267.
- What I chose: with the switch on, a narration answer `unavailable` reads "no audio for this chapter yet" in the original edition, and "no audio for this edition yet · listen to the original" in any other edition (the link switches the main edition to the one with audio, as production's notice does). Offline, any failure or notice reads "audio needs a connection · downloaded chapters" (F270), checked before the others.
- Why: README § 5 step 4; the frames name the lines.
- Cost to change later: small

## Q-S5-15 — The narration failure flow on the state page
- Slice / frames: S5 · F262, F263, F264
- What was unclear: STATE-PAGE § 3 says "the clips play to time; the failure comes on the next request", and the frames draw the trail up to the word at `at` with that word washed.
- What I chose (`harness.d/s5-audio.js`): every paragraph before `at` is ready; in the paragraph holding `at`, the sentence groups after it are not ready; the voice plays to the word at `at`, holds there for 300 ms, and its clip ends; the reader's next request for that paragraph answers the fixture's failure. Production stops, and the new reader keeps the trail to the last word heard with that word washed (Q-S5-11). The media mock reads a clip from the element's `src` first (its `currentSrc` lags a clip behind until the browser has loaded it).
- Why: README § 5 step 4.
- Cost to change later: small

## Q-S5-16 — A guest's five minutes run out at the fixture's word (F248, F249)
- Slice / frames: S5 · F248, F249
- What was unclear: the frames draw the trail up to a word with "5 free minutes used today" on the ribbon, while the fixture seeds a day already used, so production refuses ▶ before a word is heard. The state page's clock is frozen, so the reader cannot count the five minutes itself.
- What I chose (`harness.d/s5-audio.js`): with `at`, the voice plays to `at`; the day is then marked used and the ribbon's disc pressed (a pause), and pressed again only if the line has not shown, as a guest does; production then says the minutes are used. With the switch on, the trial's end no longer flags "account required", so no account sheet opens by itself at the end or at the next ▶ (N-47); the ribbon's link opens it. `check-new-reader-audio.mjs` T1 runs the real count on a real clock.
- Why: README § 5 step 4; N-47.
- Cost to change later: small

## Q-S5-17 — Accepted regions in the Dark audio frames
- Slice / frames: S5 · F216, F217, F230
- What was unclear: the Dark audio frames are drawn from their own greys (ERRATA F114–F117, F216–F218, F230, F232; `tokens/inconsistencies.md` row 1): the margin sheet shaded along its spine, the spread's cloth lit from its left edge. The Dark tokens have no sheet spine and a flat cloth.
- What I chose: built from the Dark tokens; the strip along the sheet's spine (F216, F230) and the cloth's left end at the top and under the ribbon (F217) are accepted regions citing that erratum.
- Why: README § 4 (an erratum ranks above the picture).
- Cost to change later: small

## Q-S5-18 — The phone's second page starts seven words later than the picture (F243, F244)
- Slice / frames: S5 · F243, F244
- What was unclear: F244 washes "Coenties", the picture's first word of page 2; the built phone page 1 (S1's paginator) holds seven more words, so page 2 starts at "northward." and ▶ on it starts there (1:51, not 1:49).
- What I chose: nothing in S5: the voice starts at the page's first word as production does; the pagination is S1's. The two frames fail on that word and time.
- Why: README § 5 step 3.
- Cost to change later: small

## Q-S5-19 — Two fixture changes: F237's scroll names the Epilogue; F238's turn stands at 0.66
- Slice / frames: S5 · F237, F238
- What was unclear: F237's `scroll` named paragraph 2 with no chapter; the margin reader lays out chapters 134 and 135 above the Epilogue (136), so the scroll matched chapter 134 first and the frame showed chapter 134. F238 draws the same turn as F023 (leaf B about a fifth open) with the motion at progress 0.5, where M-06 has both leaves edge-on.
- What the package says: `build/STATE-PAGE.md` § 3 (`scroll.chapter`), `build/COMPARE.md` (fixture changes are listed in `states/fixture-changes.json`); Q-S1-05 (F023 moved to 0.66 for the same reason).
- What I chose: F237's scroll names chapter 136; F238's motion stands at 0.66. Both are listed in `states/fixture-changes.json`, and `STATES.md` is regenerated.
- Why: the frames' subjects; S1's precedent for the turn.
- Cost to change later: small

## Q-S5-20 — The speed list: eleven rows, as the package names them
- Slice / frames: S5 · F168–F170, F228–F232, F250, F251
- What was unclear: the frames draw eight speeds; the build has eleven, which makes the Audio settings frames fail on picture area.
- What the package says: `DESIGN-RULES.md` 13.2 and `spec/INTERACTION.md` R-137 name the list: 3× to 0.5× in eleven steps of 0.25, fastest at the top, "the frames draw eight rows; build eleven in the same row style"; ERRATA F168–F170, F228–F232, F250, F251 says the same.
- What I chose: eleven rows, by the ranking of README § 4 (the rules and the errata rank above the pictures). F228–F232, F169 and F250 pass with the list's area accepted. F168, F170 and F251 cannot: with the head (F168, ERRATA: 84 px, not 40 px) or the phone sheet's foot (F170, F251) the accepted area would pass the 15 % cap. Those three frames stay failing until the package makes them `structural` or redraws them with eleven rows.
- Why: README § 4.
- Cost to change later: small

## Q-S5-21 — F221 and F244: the built pages start a few words later than the pictures (S1's paginator)
- Slice / frames: S5 · F221, F244 (and F243)
- What was unclear: F221 shows 0:59 where the picture shows 0:58; F244 washes "northward." at 1:51 where the picture washes "Coenties" at 1:49.
- What I found: both are page breaks, not audio. With no audio at all, the built phone page 3 (F025's and F244's fixture) starts at "northward." and the picture's at "Coenties" (seven words earlier); the built spread page 2 starts at "himself upon his sword" and the picture's at "flourish Cato throws" (three words earlier). Production starts the voice at the first word of the page in view, so the time and the washed word follow the page break: 58 s is the picture's first word, 59 s the built one. The text itself is compared as flow, so S1's frames pass with these breaks.
- What I chose: nothing in S5; the page breaks are S1's paginator. The two frames are listed as failing with this cause.
- Why: README § 5 step 3.
- Cost to change later: small (in S1's paginator)

## Q-S5-22 — F243: the phone's page slide (M-07) is not built
- Slice / frames: S5 · F243
- What was unclear: F243 is the phone mid-slide while the voice plays; its fixture names motion M-06, which only the spread has. MOTION.md M-07 (the phone slide, 320 ms) replaces production's phone page change, and S1 kept production's change on the phone, so the phone has no `data-motion` element and nothing to hold.
- What I chose: nothing in S5; the frame fails on "no running animation". M-07 belongs with the phone page (S1's).
- Why: README § 5 step 3.
- Cost to change later: medium
- **Resolved (9 Dec):** S5 builds M-07 (`newReader/audio/NrPageSlide.tsx`): with the switch on, every page change on the phone slides, 320 ms, easing `turn`, the screen's width between the top bar and the foot; a 200 ms fade with reduced motion, none on e-ink. The copies lie in a layer marked `data-motion="M-07"`, as M-06's leaves do. F243's fixture now names M-07 at progress 0.45 (fixture-changes.json: the picture's old page is 158 px off on a 390 px screen). The motion is caught; F243 still fails two checks for the reason F244 does (Q-S5-21): the built page starts at "northward." where the picture's starts at "Coenties".

## Q-S5-23 — F238: ▶ after → starts the voice on the page the turn opens
- Slice / frames: S5 · F238
- What was unclear: F238's picture is the turn the voice makes by itself when it reaches the end of the right page: the washed word "of" is the last word the voice read before the turn, at 4:10. The fixture reaches it another way: → turns the page, then the header ▶ starts the voice. Production starts the voice at the first word of the page in view, so the built frame washes "the", the first word of the page the turn opens.
- What the package says: DESIGN-RULES 13.7 "▶ in the header starts narration where production starts it today. The design does not change the starting point"; NEW-BEHAVIOUR N-43 says the same; INTERACTION.md keeps "Where ▶ starts narration" as production's (`LabApp.tsx:6081-6102`). MOTION.md "Audio" (the spread row) turns the page with M-06 when the voice has spoken the right page's last word.
- What I chose: the build is right by 13.7 and is not changed; the frame keeps failing that one check. The picture's state (the voice turning the page by itself, caught mid-turn) needs a fixture path the state page does not have (the voice playing to the end of a page under the fake clock, then a still of the turn); that is the package's to add or to accept.
- Why: README § 4: the rules rank above the pictures.
- Cost to change later: small (a fixture path, or an accepted check)

