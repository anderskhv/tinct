# S4 part b — chat, Talk, dictation: progress

What this file is: part b's section for `PROGRESS.md` (S4), written apart so the three S4 parts never edit the same lines. The S4 integrator (branch `reader-redesign/s4-ai`) merges `reader-redesign/s4b-chat-talk` and joins this file and `S4b-questions.md`.

Branch: `reader-redesign/s4b-chat-talk` (origin/main with S1 #980 merged in, 9 Dec), cut from `reader-redesign/s1-core-reading`, with `reader-redesign/prep-s4` taken (updates 1 and 2 were already on S1; the prep's own commit cherry-picked) and `reader-redesign/s4-ai` merged in (part a's AI module, S2, S3), so the integrator's merge is clean.

## What is built

| Part | Where | What |
|---|---|---|
| Chat | `app/src/lab/newReader/ai/chat/NrChatPanel.tsx`, `chat/styles.css` | Production's `LabAskPane` with a new face and the same props (LabApp: `const AskPane = nrChat ? nrChat.NrChatPanel : LabAskPane`). Desktop and margin reader: the one desktop panel shell (`NrPanelShell`, panel `chat`), 440 px, flush right with its left join, one colour with the bar, no scrim; as short as its content (head and field) when empty, down to 44 px above the window's foot with a thread. Head "⁂ chat" with – (production's minimise) and ×. Thread: a chapter divider above the first question and at every change of chapter ("chapter 1 — loomings", small caps), questions as italic bubbles, answers in production's Markdown with a "> " block as the italic quoted passage, the streaming caret, "{n} earlier messages" windowing (40), the ⁂ and three wait dots with the last wait line, a failure as one quiet line with "try again" where the answer would be. The newest line stays in view; a sent question is brought into view only when it would fall below the thread. A press on the page closes the panel (production's companion does); the bar's controls keep working. Phone: a bottom card over the sheet scrim (153 px empty, 62% of the screen with a thread). |
| Ask field and dictation | `chat/NrChatField.tsx` | The field is the textarea (line, fill, 18 px radius), placeholder "Ask about {chapter}…" when the thread is empty, "Ask a follow-up" after; microphone, talk and send always (rule 11.10). Dictation speaks inside the field (N-40): "Listening — tap stop to finish" in ink with the red rounded stop square, "Writing down what you said…" read-only with the controls at 40%; production's dictation failures as one italic line under the field (`nr-notice[data-notice="no-speech"]`). |
| Talk | `app/src/lab/newReader/ai/talk/NrTalkPanel.tsx`, `talk/styles.css` | Production's `LabCallView` and `VoiceOrb`, every control on production's handlers (LabApp draws it in place of `LabVoiceDesktopPanel`, `LabVoicePill` and the phone's `LabVoiceCall` card). Desktop: shell panel `talk`, 360 px; orb 150 px (110 beside the words), status word, Mute / Speed (production's four steps) / End. Connecting adds "you are talking with an AI voice" for 4 s. Lost: "Disconnected", the reason, the Reconnect pill and End. Microphone blocked: "Microphone access is blocked", production's instruction, Close. Guest's trial: "That was today’s two minutes of Talk", "create a free account to keep talking · create one · sign in" (production's sign-in links), Close. Minimised: the 230 px tab "⁂ talk · listening ▾ ×". Phone: a bottom card (60% of the screen) with ×; the grab handle minimises to the 40 px strip "⁂ talk · listening   open · end". Talk's move (N-39): production's `next_chapter`/`previous_chapter` tool moves the book; the panel shows the words heard and said and "moved to chapter {n} · undo"; undo returns to the place before the move. |
| LabApp branch points | `app/src/lab/LabApp.tsx` | `AskPane`; the phone chat card; the desktop and phone Talk; a failed start keeps the Talk panel (`started === false && !nr`); a guest's `voice` account prompt is drawn in Talk instead of the account sheet; the chapter move recorded for undo (`nrTalkMove`, only with the switch on). Switch off: every branch takes production's path. |
| Words | `app/src/i18n/newReaderCopy/s4b.ts` (joined into S4 in `index.ts`) | English and Danish rows (see "For the owner"). Strings the copy test does not accept stay production's English: Q-S4b-2. |
| State page | `app/scripts/reader-states/harness.d/s4b-talk.js` | Talk's far end in production's own protocol per `state.talk`, the session's audio nodes, a MediaRecorder for dictation, a waiting chat's wait lines (Q-S4b-9). No request leaves the page. |
| Tests | `ai/chat/chatTalk.newReader.test.tsx` (11 tests), `app/scripts/check-new-reader-chat-talk-place.mjs` (19 checks) | Thread rows, quoted passages, failure lines, the field's three controls and dictation, Talk's states, the tab, undo. Place: chat and Talk open and close (and Talk minimises) at the same place in the spread, the margin reader and the phone; Talk's next chapter and undo return to the place before the move. |

Test ids used (add to `build/STATE-PAGE.md` § 6 with part a's list): `nr-chat`, `nr-chat-label`, `nr-chat-minimise`, `nr-chat-close`, `nr-chat-thread`, `nr-chat-older`, `nr-chat-divider`, `nr-chat-question`, `nr-chat-answer`, `nr-chat-input`, `nr-chat-mic`, `nr-chat-talk`, `nr-chat-send`, `nr-wait-dots`, `nr-wait-line`, `nr-dictation-status`, `nr-notice` (`ai-interrupted`, `ai-busy`, `allowance`, `offline`, `ai-error`, `no-speech`, `dictation`, `ai-voice`, `mic-denied`, `guest-limit`, `talk-moved`), `nr-talk`, `nr-talk-label`, `nr-talk-minimise`, `nr-talk-close`, `nr-talk-open`, `nr-talk-status`, `nr-talk-heard`, `nr-talk-caption`, `nr-talk-mute`, `nr-talk-speed`, `nr-talk-end`, `nr-talk-reconnect`, `nr-talk-orb`. Panels: `nr-panel[data-panel="chat"]`, `nr-panel[data-panel="talk"]`. `nr-chat` and `nr-talk` are already in the over-page list.

`data-compare="ignore"`: one use, the Talk orb (production's live canvas; Q-S4b-5).

## Evidence (8–9 Dec 2026, local, built dist on the state page, `PW_CHROMIUM` = the pinned full Chromium, fonts as CI)

Compare, every frame of part b (`compare.cjs --only …`, concurrency 1):

- **Spread and desktop Talk/chat, 21 frames** (F183, F184, F185, F193, F194, F195, F197, F198, F199, F200, F201, F202, F203, F209, F210, F211, F256, F258, F259, F279, F315): pictures pass (pixels, blocks, largest patch), and every assertion passes **except** the two primer-line copy checks the prepared files hold for a chapter opening that is not on these pages (Q-S4b-3). F203 (structural) passes every assertion. Looked at side by side: panel, joins, bar colour, thread, field, orb place, discs.
- **Margin reader, F178–F180**: chat and Talk match (their checks pass); the frames fail on the chapter head 44 px lower and the open header's shadow strip (Q-S4b-10; shared furniture, not part b).
- **Phone, 14 frames** (after part a's integration fixed S3's scrim over S2's t menu): **pass** F190, F204, F205, F208, F257 (each passed on at least one run). F212: blocks 0.58% (one patch at the field). F261, F280: everything but the contradictory "Close" check (Q-S4b-4). F188, F189, F196: the t menu's row click missed compare's 10 s step limit under the machine's load (35–46 on 4 cores) in every run; the cards themselves were checked by hand (card places and heights as the frames: chat 0,691,390×153; with thread 0,318,390×526; Talk 0,338,390×506) and F189 passed once. F206, F207, F260 last measured at blocks 0.67% before the cards were lifted over the foot rail (the cause of that patch, fixed since; F190/F204 with the same card now pass); not re-run to the end.
- Machine load during these runs was 35–46 on 4 cores; at concurrency 3 the state page's 20 s ready limit and the 10 s step limit were missed. Results above are at concurrency 1.

Place checks: `check-new-reader-chat-talk-place.mjs` **19 of 19** (spread at paragraph 6, margin at paragraph 3, phone at paragraph 2; Talk's move to chapter 2 and undo back to paragraph 6). To add to the `new-reader` job beside `check-new-reader-place.mjs` (needs the state page, as the compare steps do).

Old reader (switch off): `compare.cjs --frames old-reader.json … --design <old-before> --strict` on this build: 17 of 18 identical; O09 ("Narration playing at 0:10") differs by a few pixels at the edge of the dock's pause disc (pixels 0.00%, blocks 0.00%, strict). Part b changes nothing in the old dock; the snapshot used was another session's `old-before` (22:07), not this branch's parent, so the CI step (which builds `HEAD^1`) is the judge.

Unit tests: S2's `panels/panels.newReader.test.ts` does not parse (line 115, an apostrophe inside a single-quoted title; on `s4-ai` too, not part b's); `moduleCaseCollisions.test.ts` fails on S2's `NrSettings.tsx` import of `../../LabV2Sheet` (on `s4-ai` too). The full suite run under load had 19 more failures that pass when run alone (timeouts). `vitest run src/lab/newReader src/i18n src/readerInitialGraph.test.ts src/lab/LabAskPane.test.tsx src/lab/labVoiceCall.test.ts`: 12 files, 168 tests pass (copy test included). Full suite: see the commit that adds this file.

Zero AI, Talk or dictation calls: every chat answer, voice session, socket and recording is the state page's.

## For the owner

New Danish strings (not in production today), `app/src/i18n/newReaderCopy/s4b.ts`:

| Key | English | Danish |
|---|---|---|
| `nr.chat.send` | Send | Send |
| `nr.dict.listening` | Listening — tap stop to finish | Lytter — tryk stop for at afslutte |
| `nr.dict.writing` | Writing down what you said… | Skriver det ned, du sagde… |
| `nr.talk.connecting` | Connecting to AI… | Forbinder til AI… |
| `nr.talk.live` | Live | Direkte |
| `nr.talk.listening` | Listening | Lytter |
| `nr.talk.thinking` | Thinking | Tænker |
| `nr.talk.speaking` | Speaking | Taler |
| `nr.talk.micOff` | Microphone off | Mikrofonen er slået fra |
| `nr.talk.disconnected` | Disconnected | Afbrudt |
| `nr.talk.mute` | Mute | Slå fra |
| `nr.talk.end` | End | Afslut |
| `nr.talk.reconnect` | Reconnect | Forbind igen |
| `nr.talk.aiVoice` | you are talking with an AI voice | du taler med en AI-stemme |
| `nr.talk.trialEnded` | That was today’s two minutes of Talk | Det var dagens to minutter med Tal |
| `nr.talk.createOne` | create one | opret en |
| `nr.talk.signIn` | sign in | log ind |
| `nr.talk.moved` | moved to chapter {n} | flyttet til kapitel {n} |
| `nr.talk.undo` | undo | fortryd |
| `nr.talk.end.short` | end | afslut |

Shown in English with Sprog = Danish, as production does today, until the copy test may take production's strings (Q-S4b-2): "Ask about {chapter}…", "Unmute", "Microphone access is blocked" and its instruction, "create a free account to keep talking", "Starting microphone…", "No speech heard. Tap the microphone to try again." and the other dictation lines, the chat's failure lines.

Accepted / ignored regions added by part b: none accepted; one ignored (the Talk orb, Q-S4b-5).

## Fixes after integration (9 Dec 2026, on `s4-ai` @5e4375c94c)

F269 (chat offline), F278 (a guest at the limit), F284–F286 (the AI use row and top-ups in chat): built from part c's states (Q-S4b-11). Compare on the built state page, full Chromium, concurrency 1: **F269 pass, F286 pass**; **F278, F284, F285**: picture and every assertion pass except the two primer-line checks where no chapter head is on the page (Q-S4-17, Q-S4-27). No regression: F184, F185, F193, F211, F256, F315 as before (primer checks only), F188 and F189 pass. Place checks 19 of 19; `vitest run src/lab/newReader/ai src/i18n` 70 tests pass.
