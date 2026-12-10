# Prep for slice S4 (AI): build plan

What this file is: the preparation for slice S4 made while S1 was being built, and the plan the S4 builder follows once S1, S2 and S3 have landed.
When to read it: at the start of S4, after `SLICES.md` (S4 row and acceptance) and `README.md` § 2 rows 2–10.

Branch: `reader-redesign/prep-s4`, cut from `reader-redesign/s1-core-reading` at `6dc1598`. No app code (`app/src/**`) is touched here.

## 1. What is prepared

| Item | Where | State |
|---|---|---|
| Package updates 1 and 2 | `UPDATES.md` paths | Brought across as `UPDATES.md` says, without `PROGRESS.md`, `QUESTIONS.md`, `build/compare/old-reader.json`, `states/fixture-changes.json`. The three package checks and `make-skeletons.cjs --check` pass. Record "update 1 and 2 taken" in `PROGRESS.md` when this branch is merged into the S4 branch. |
| Assertion files | `build/compare/assertions/Fnnn.json` | All **125** frames judged in S4: the 87 built in S4 and the 38 built earlier but judged here (S1: F018, F021, F022, F025–F031, F036, F316–F320; S2: F134–F136; S3: F063, F064, F067, F069, F070, F077–F083, F085–F087, F091–F093, F097). Valid against `assertions.schema.json`; no skeleton keys left; every `nr-panel-join` check of the skeletons kept (35 frames); every `token:` exists in `tokens.css`; no `pattern` in a frame with `state.pagination`. |
| Canned AI and chat answers | `app/scripts/reader-states/canned/ai/`, `canned/chat/` | 13 files S4 owns (§ 4), plus 4 defaults. Every string checked against the reference pages of the frames that use it. |
| State-page add-on | `app/scripts/reader-states/harness.d/s4-ai.js` | Production's JSON shapes for primer, summary, catch-up and the dictionary; seeds the earlier chat. Needs no S1 code. Exercised against the real fixtures (`fixtures.mjs` `pageFixture`) for F055, F059, F178, F179, F181, F187, F091, F094, F194; `fixtures.test.mjs` passes (7/7). |

Not done here (needs S1–S3 code): any component, CSS or copy row; running `compare.cjs`; the contact sheet.

## 2. How the assertion files were made, and the names they use

Each file is the frame's skeleton completed per `build/COMPARE.md` § 6: the switch and theme (`html[data-new-reader]`, `lab-root[data-theme]`), the notebook button absent (rule 9.1, `../DESIGN-RULES.md` § 14), every skeleton check kept with `text` added to margin numbers and margin notes and `data-kind` from the fixture's marks, `[data-kind]` / `[data-panel]` added to the card or panel selector from `state.open`, one check per copy string (exact text, `domText` where the copy list says "production spells it …"), token styles for every part S4 introduces (card paper, label, body, field, panel paper, bar colour while a panel is open: rule 9.2c), and the errata of § 5 below. Texts were taken from the reference pages with one space wherever two boxes stand apart, and compared with each frame's copy list: every copy string is asserted except those listed in § 5 ("not asserted, and why").

The package's § 6 table names the outer parts. Inner parts had no names; these are the ones the files use. **Add them to `build/STATE-PAGE.md` § 6 in the S4 PR** (none of them lies over the page on its own, so the over-page list does not change). If S1–S3 chose other names for the same parts, rename here with one `sed` over `build/compare/assertions/` and keep one name per part.

| Test id | Part | Frames |
|---|---|---|
| `nr-header-sep` | the "·" between book title and chapter (desktop and phone) | 122 |
| `nr-card-label`, `nr-card-label-mark` | a card's label row ("⁂ primer", "explain"), and its ⁂ | 45, 21 |
| `nr-card-close` | the × of a card (`aria-label` "Close card", production's `card.close`) | 43 |
| `nr-card-answer` | the whole body of an answer: paragraphs, primer sections, define senses, catch-up timeline on the phone | 26 |
| `nr-card-question`, `nr-card-quote`, `nr-card-source` | your question above an answer; the quoted passage (`data-compare="flow"`); one evaluate source line, "source · {title}" in the DOM | 8, 6, 1 |
| `nr-card-input-button` | microphone, talk, send at the right of an ask field (rule 11.10): exactly 3 | 32 |
| `nr-card-number`, `nr-card-grip`, `nr-card-minimise`, `nr-card-choice` | note card: gold number, ⠿, –; the rows of the "notes on this line" chooser (F082) | S3 parts |
| `nr-note-tools` | B I • ⁂ ask under a note | S3 part |
| `nr-wait-dots` | the three wait dots of a card or chat (M-28) | 6 |
| `nr-chat-label`, `nr-chat-minimise`, `nr-chat-close`, `nr-chat-divider`, `nr-chat-question`, `nr-chat-answer` | chat panel and thread (indexed in thread order) | 15–23 |
| `nr-talk-label`, `nr-talk-close`, `nr-talk-status`, `nr-talk-speed`, `nr-talk-end`, `nr-talk-reconnect`, `nr-talk-heard`, `nr-talk-caption` | Talk (`nr-talk-mute`, `nr-talk-minimise` exist) | 1–19 |
| `nr-catch-up-entry` (`data-here="true"` on "you are here") | catch-me-up timeline rows | 4 |
| `nr-dictation-status` | the line inside a field while dictating (N-40) | 3 |
| `nr-ai-use`, `nr-top-up` | allowance row (padding 6px 0) and "top up $5 $10" | 6, 4 |
| `nr-panel-title`, `nr-panel-close`, `nr-panel-back` | head of AI settings and of the share sheet | 7 |
| `nr-settings-label`, `nr-settings-hint`, `nr-settings-input`, `nr-settings-reset`, `nr-settings-upload`, `nr-settings-per-action` | AI settings body | 3–6 |
| `nr-length-head`, `nr-length-row[data-row]`, `nr-length-choice[data-length]` (`aria-checked`) | the Brief/Standard/Detailed grid | 3 |
| `nr-primer-line-mark`, `nr-selection-mark` | the ⁂ of the primer line (16.1px, erratum) and of the selection bar | S1/S3 parts |
| `nr-share-preview`, `nr-share-preview-head`, `nr-share-copy`, `nr-share-download`, `nr-notes-copy-all`, `nr-notes-download`, `nr-tooltip`, `nr-hint` | S3/S2 parts judged here | 1–3 |

Notice names used with `nr-notice[data-notice]`: `ai-error`, `ai-busy`, `ai-interrupted`, `offline`, `kept-on-device`, `guest-limit`, `allowance`, `no-speech`, `removed`, `talk-moved`, `ai-voice`, `mic-denied` (the fixtures already wait on `removed` and `no-speech`).

Fields are asserted through their `placeholder` attribute, so build every ask field as an `input`/`textarea` with the placeholder (production does). Typed text is not asserted (it is the field's value, not an attribute); the pixel test holds it.

## 3. The frames, what each maps to, and what to build

Order of work (each step ends with `compare.cjs --only …` green for its frames): cards on the spread (F055, F059, F088, F091, F094, F095, F102, F103, F108) → the same in the margin reader and phone → ask states → chat → Talk → catch me up → AI settings → errors, offline, limits, allowance → themes → the S1/S2/S3 frames judged here.

| Frames | What | Live code it maps to (production, read only) | New code (in `app/src/lab/newReader/ai/` + `ai/styles.css`) |
|---|---|---|---|
| F055–F057, F281 | Primer card from "⁂ primer · summary": spread card under the line with arrow, margin card in the notes column, phone bottom card (R-103) | `LabChapterNotesSheet.tsx`, `labChapterNotes.ts` `fetchChapterNotes` (route `/api/lab-chapter-notes`, kind `primer`), `LabChapterHeading.tsx:114-152` | `AiCard` (one card shell, three placements: `spread` under/over its line with the 17px arrow, `margin` in the notes column, `phone` bottom sheet), `PrimerBody` (titled beats; "Words" as italic term + gloss) |
| F059, F060, F062, F282 | Summary card from "summary" at the chapter end, above the link | `LabChapterEnd.tsx:30-50`, `labChapterNotes.ts` (kind `end`) | `SummaryBody` (beat texts as paragraphs, no beat titles: the frames show none) |
| F088–F090 (S3), F027 | Explain card; phone sideways card | `useLabAsk.ts`, `marginPhone/LabPhoneCards.tsx:126-146` | `AiCard` with label "explain" and no ⁂ (rule 11.7) |
| F091–F093 (S3) | Define: word, "here" sense first, other senses numbered, field "Ask about this word"; never saved (R-118–R-121) | `components/reader/useDefine.ts`, `contextualLookup.ts` (`{kind:'definition'}` stream), `services/dictionary.ts` | `DefineBody`; the "here" sense from the contextual lookup's "Here, …" sentence, the rest from the dictionary |
| F094–F096 (S3) | Evaluate waiting (dots + one wait line), answer with "Partly." in bold and "source · …" lines; counterpoint in the margin | `labCompanion.ts:53-55` (status lines), `useLabAsk.ts` | `SourceLines`; the wait block shared with chat (`WaitDots` + `nr-wait-line`, M-28) |
| F102–F110 | Ask: typing in the field (quote above), answer, waiting, streaming with caret (R-101, N-31) | `SelectionDeskBar.tsx:222` (ask), `LabAskPane.tsx`, `LabWait.tsx` | ask mode of `AiCard`: `nr-card-quote`, `nr-card-question`, streaming caret |
| F178, F179, F183, F184, F188, F189, F193–F197, F315 | Chat as a panel from the t (desktop, margin) and a bottom card (phone): one thread per book, chapter dividers, quote inside an answer, field "Ask about {chapter}…" when empty (N-32, R-105) | `LabAskPane.tsx:602`, `useLabAsk.ts`, `labChatHistory.ts`, `LabApp.tsx:7174-7175` | `ChatPanel` in the one desktop panel shell from S2 (curved joins, rule 9.2b; one colour with the bar, 9.2c), `ChatThread`; keeps production's pinning to the newest line (F189, F196, F257, F286 structural) |
| F180, F185, F190, F198–F208, F258–F261, F279, F280 | Talk: panel / bottom card / minimised tab; connecting with the AI disclosure, listening, thinking, speaking, muted, reconnect, mic blocked, guest's two minutes; Talk moves the book with undo (N-38, N-39) | `LabVoiceDesktop.tsx:87-170`, `LabVoiceCall.tsx:114-140`, `labVoiceCall.ts:19-51`, `voice/microphoneRequest.ts:24` | `TalkPanel`, `TalkMinimised` (desktop tab and phone line "⁂ talk · listening · open · end"), `TalkMovedLine` |
| F181, F182, F186, F187, F191, F192 | Catch me up as a timeline: chapter lines, folded lines, "you are here" with the place line (N-33, R-104) | `LabCatchUpSheet.tsx:204-266`, `labCatchUp.ts` (`/api/lab-catch-up` per entry, `/api/lab-recap` for the current chapter) | `CatchUpTimeline` in a panel (spread), a notes-column card (margin), a bottom card (phone) |
| F209–F212 | Dictation status inside the field: listening (stop square), writing down, no speech (N-40) | `LabAskPane.tsx:472-473`, `useLabDictation.ts:38` | `DictationField` state of the shared ask field |
| F171–F176 | AI settings: tabs This book / General, reading angle text, length grid, your instructions, upload, per action (folded), reset | `LabAiSettings.tsx:24-40`, `labAiPrefs.ts` | `AiSettingsPanel` in the panel shell (desktop) and phone sheet with ← |
| F252–F257, F268, F269 | Failed, busy, interrupted, offline, "kept on this device only" as one quiet line where the answer would be, with "try again" (R-182–R-184, R-188, N-36, N-37) | `labCompanion.ts:297-311`, `readerCopy.ts:186-188`, `useLabAsk.ts:440-460` | `QuietLine` (italic serif, meta grey, small-caps teal link) used by cards, chat and Talk |
| F275–F278 | Guest's eleventh action: the line "Create a free account to keep using AI. Your question is kept." with "create one · sign in"; the question stays in the field (N-34, R-185) | `labAccountPrompt.ts:28-35`, `LabAccountPrompt.tsx:24-73` | in `QuietLine`; field keeps its value |
| F281–F286 | Allowance row "AI use" with bar, "Running low. Resets 1 January", used up with "top up $5 $10" (N-35, R-187) | `labAiAllowance.ts:10-24`, `aiAllowanceSwitch.ts` | `AllowanceRow`, `TopUps` (padding 6px 0, erratum) |
| F018, F021, F022, F025–F031, F036, F316–F320 (S1) | Reading pages that show saved AI cards in the margin / margin numbers | S1's page; `SourceMarginRail.tsx` | the margin-note line for an AI card (label "explain"/"ask" + text) |
| F063, F064, F067, F069, F070, F077–F083, F085–F087, F097 (S3); F134–F136 (S2) | Selection bar, More, note cards, removal undo, share sheet, notes & highlights list that show AI cards or the ⁂ | S3's and S2's components | only the AI parts (⁂ rows of More, AI entries in the list) |

Rules that touch S4 and need a test or a recorded manual check: DESIGN-RULES 5.5a, 5.6, 6.6, 6.7, 8.1–8.4, 8.6, 8.7, 9.2b, 9.2c, 10.4, 11.6–11.10, 11.12, 12.1–12.5, 14; INTERACTION R-101–R-105, R-110, R-118–R-121, R-174, R-182–R-188, R-190, `../spec/INTERACTION.md` § 22 (chat pinning, one thread per book); MOTION M-14, M-15 (spread fades to .78 while a card is open; not in the margin reader), M-18, M-28; NEW-BEHAVIOUR N-30–N-40.

Reading position (CLAUDE.md, `build/TESTS.md` § 3): add position tests for opening and closing a card, chat, Talk and catch me up at a known place (each returns to the same paragraph), and for Talk's `next_chapter` with undo (F203: undo returns to the paragraph before the move).

Switch off: every S4 change is behind `newReader ? new : old`; the canned routes are state-page only. The add-on in `harness.d/s4-ai.js` touches nothing in production.

## 4. Canned answers (STATE-PAGE.md § 2, § 3 keys `ai` and `chat`)

All in `app/scripts/reader-states/canned/`. Every file has `what` (the `canned_files` entry) and `text` (what `harness.js` streams for the frame); the structured fields are what the S4 add-on serves on production's JSON routes.

| File | Frames | Holds |
|---|---|---|
| `ai/primer-ch1.json` | F055–F057, F281 | `beats`: Where you are / Watch for / Words (`items` "hypos: low spirits", …; `terms`) |
| `ai/summary-ch1.json` | F059, F060, F062 | `paragraphs` (the two the frames show) and `beats` with titles for production's parser; `beatTitlesShown: false` |
| `ai/define-reveries.json` | F091–F093 | `senses` (first is `here`), `dictionary` shard entry, `lookup` = the contextual answer `{kind:'definition', …"Here, daydreams: …"}` (= `text`) |
| `ai/evaluate-water.json` | F095 | `verdict` "Partly.", `answer`, two `sources`; `text` in production's Markdown with a "Sources:" list |
| `ai/counterpoint-water.json`, `ai/ask-magic.json`, `ai/explain-lath.json` | F096; F103, F105, F107, F109 (first 103 characters, ending "infallibly"); F255 | the answer |
| `ai/ask-pistol.json` | F194 | the 130 characters the frame shows, then the rest worded here: "… is the cure he actually takes. The pistol is a figure of speech; the low spirits behind it are not." |
| `ai/catch-up-none.json`, `ai/catch-up-ch4-short.json`, `ai/catch-up-ch4.json` | F181, F186, F191; F182; F187, F192 | `entries` (chapter, title, label, summary); none for chapter 1 |
| `chat/moby-ch1-2-turns.json` | F179, F184, F189, F193–F196, F256, F257, F278, F284–F286 (and F309, S7) | one `ChatConversation` (types/index.ts) in chapter 1, two exchanges; the quote is a Markdown block quote in the first answer |
| `chat/moby-earlier-2-turns.json` | F178, F197 | two conversations, chapter 3 and chapter 9 |
| `ai/default-ask.json`, `-explain`, `-evaluate`, `-summary` | frames whose fixture names no `text` (all wait, fail or hit a limit) | a one-line answer no frame shows |

`harness.d/s4-ai.js` answers, only when `state.ai.mode` is `done`: `/api/lab-chapter-notes` → `{beats, kind, chapterNumber, through: null, source: 'cache'}`; `/api/lab-catch-up` → one entry `{summary, unitId, title, chapters, complete, version, source}` or `{empty: true}`; `/api/lab-recap` → `{empty: true}`; `/data/dict/<letter>.json` on a define frame → the canned shard. It seeds `tinct:chat-history:<book>` with `state.chat`'s conversations ahead of any cards harness.js wrote. Waiting, streaming, interrupted and every error stay with `harness.js` `aiAnswer`.

## 5. Errata applied in the assertion files

| Frames | Ruling | In the files |
|---|---|---|
| F018 | top bar quiet (6.8, M-09) | `data-quiet="true"`; accept the bar |
| F022 | dimmed header without edition and ∨ (5.4) | `nr-header-edition` count 0; accept the ∨ |
| F028–F031, F063, F064, F067, F069, F070, F097 | ⁂ of the primer line 16.1px, no tracking (2.3) | `nr-primer-line-mark` style; accept its box |
| spread frames with a card open (incl. F055, F077, F088, F102, F108) | furniture fades to .78 (5.6, M-15) | opacity .78 on running heads and folios; accept their boxes. Fade the paragraphs one by one (not the `nr-text` container), so the card's own passage stays at 1 |
| F059 (structural, the chapter's end) | judged on the end only | head, initial, primer line of chapter 2 removed; text of `nr-folio-right` and of `nr-chapter-end` removed ("summary" is asserted on `nr-chapter-end-summary`); left folio keeps "10": move it to the side your pagination gives and write the side in `PROGRESS.md` |
| F203 (structural, the arrival) | chapter 2 opens on the left page | head and initial at x 138; chapter-end line and left running head removed; `nr-folio-left` = "11", right folio without text |
| F062 | justified (2.4) | `text-align: justify` on `nr-text` |
| F064, F171, F173, F178–F180 | chapter head 84px below the sheet top (2.3) | head and initial `y` + 44. No accept: build the margin reader's `nr-text` column so it contains the chapter head (its box has only x and width); if it does not, add an accept for the head |
| F078 | note 5 saved as typed, gold | number 5 `data-kind="note"`, colour `--nr-note-mine`; accept |
| F079 | the note card of F077 | grip, gold number, label, –, delete, tools in system UI 13.5px, padding 13/16/12; × removed; accept the card |
| F081 | label "your note" | text fixed; accept |
| F082 | "2 notes on this line", two rows (R-113) | label, two `nr-card-choice`; card height free; accept |
| F095, F103 | the answer's number appears, lit (5.5a, R-110) | new anchored number 5 (F095) / 6 (F103, and the old 6 is now 7, a note); colour `--nr-note-ai-open`; accept the right margin |
| F094, F195 | dots and one wait line (M-28) | `nr-wait-dots` 1, one `nr-wait-line` "Still looking, back in a moment."; accept |
| F108, F252, F268 | a fresh card: no number, no underline | numbers 1, 2, 3 left and 4, 5 right; no number 6; no `nr-mark[data-anchor-id="m4"]`; accept the old number boxes |
| 28 frames of the "line under the book stays" row | progress line stays; right page no padding/line (5.8, 2.3) | `nr-progress` with the pinned "14% of chapter" (F187 "34%", F203 "0%"); `nr-page-right` padding/border 0; accept both strips |
| F178, F197 | no "4 earlier messages" | thread accept x 1020–1420, y 116–472 |
| F186, F192 | place line prints the foot's % | "Chapter 1 — Loomings, 14% in", "Chapter 4 — The Counterpane, 19% in"; accept the line |
| F197 | chapter 9: running head "the sermon" | text fixed; accept the running head |
| F258, F260 | "Disconnected" | Talk status text; accept |
| F281–F283 | AI use row padding 6px 0 | on every `nr-ai-use` |

Not asserted, and why: typed text in a field (F078, F102, F104, F106, F278); the ○/● of the length grid and the ✓ of share options (asserted by `aria-checked`); "– ×" and "▾ ×" as one string (split into two checks); book text in the preview (asserted with `contains`) and on F062's last page; strings an erratum removes (F022 ∨, F094/F195 first wait line, F178/F197 "4 earlier messages", F059's chapter 2 head, F203's chapter 1 end).

Accepted area per frame stays under the 15% cap (largest: F178 11.0%, F197 12.8%).

## 6. Strings (READER_COPY rows in `app/src/i18n/newReaderCopy/s4.ts`, keys `nr.ai.*`)

Owner ruling (8 Dec): English and the Danish production would show; production Danish reused where the meaning is the same; new Danish in the style of `readerCopy.ts`, each listed in `PROGRESS.md` "For the owner". Labels are stored in sentence case and drawn lower case in small caps (`text-transform: lowercase; font-variant: small-caps`), so the stored strings are production's.

Reused production rows (no new key): `card.primer` Primer/Introduktion, `card.summary` Summary/Resumé, `bar.explain` Explain/Forklar, `bar.ask` Ask/Spørg, `more.factcheck` Evaluate/Vurdér, `more.counterpoint` Counterpoint/Modargument, `menu.chat` Chat/Chat, `menu.talk` Talk/Tal, `menu.catchUp` Catch me up/Bring mig ajour, `menu.aiSettings` AI settings/AI-indstillinger, `menu.readingAngle` Reading angle/Læsevinkel, `card.youAreHere` You are here/Du er her, `card.followPlaceholder` Ask a follow-up/Spørg videre, `card.loadFailed`, `card.tryAgain` Try again/Prøv igen, `card.close` Close card/Luk kortet, `more.copy` Copy/Kopiér, `end.next` Next chapter/Næste kapitel, `sheet.close` Close/Luk.

New rows (Danish written here; for the owner to check):

| Key | English | Danish |
|---|---|---|
| `nr.ai.defineAsk` | Ask about this word | Spørg om ordet |
| `nr.ai.defineHere` | here | her |
| `nr.ai.sourceLine` | source · {title} | kilde · {title} |
| `nr.ai.catchUpChapter` | chapter {n} · {title} | kapitel {n} · {title} |
| `nr.ai.catchUpPlace` | {chapter}, {percent}% in | {chapter}, {percent} % inde |
| `nr.ai.catchUpStart` | {chapter}, at the start | {chapter}, ved begyndelsen |
| `nr.ai.keptOnDevice` | Kept on this device only: it could not be saved to your account. | Kun gemt på denne enhed: det kunne ikke gemmes på din konto. |
| `nr.ai.retrySaving` | retry saving | prøv at gemme igen |
| `nr.ai.explainOffline` | Explain needs a connection. You can keep reading. | Forklaring kræver forbindelse. Du kan læse videre. |
| `nr.ai.chatOffline` | Chat needs a connection. You can keep reading. | Chat kræver forbindelse. Du kan læse videre. |
| `nr.ai.guestLimit` | Create a free account to keep using AI. Your question is kept. | Opret en gratis konto for at blive ved med at bruge AI. Dit spørgsmål er gemt. |
| `nr.ai.createOne` | create one | opret en |
| `nr.ai.talkTrialEnded` | That was today’s two minutes of Talk | Det var dagens to minutter med Tal |
| `nr.ai.aiVoice` | you are talking with an AI voice | du taler med en AI-stemme |
| `nr.ai.talkMoved` | moved to chapter {n} | flyttet til kapitel {n} |
| `nr.ai.undo` | undo | fortryd |
| `nr.ai.talkOpen` | open | åbn (as `rail.open`) |
| `nr.ai.topUp` | top up | fyld op |
| `nr.ai.settingsHint` | Loaded as context in every AI interaction: answers, explanations, summaries and Talk. | see Q-S4-9 |
| `nr.ai.perAction` | Per action (optional): Explain, Ask, Primer, Summary, Counterpoint | see Q-S4-9 |

Production strings that live outside `readerCopy.ts` and that production shows in English to a Danish reader (Talk call words in `labVoiceCall.ts`, allowance words in `labAiAllowance.ts`, AI settings in `LabAiSettings.tsx`, wait lines in `labCompanion.ts`, dictation lines, "sign in" and "create a free account to keep talking" in `labCopy.ts`): see Q-S4-9.

## 7. Open questions, with the decision proposed (README § 5; the builder copies them into `QUESTIONS.md`)

| # | Question | Proposed decision | By |
|---|---|---|---|
| Q-S4-1 | The package names no test ids for the inner parts of cards, chat, Talk, catch me up and AI settings | Use the names of § 2 and add them to `STATE-PAGE.md` § 6 in the S4 PR; align with any name S1–S3 already gave the same part | § 5 step 4 (closest pattern: the `nr-…` naming of § 6) |
| Q-S4-2 | ERRATA row F033/F054/F091/F095/F103 says the define card of F091 gets number 1 when its answer arrives; DESIGN-RULES 11.8 and R-120 say a define card is never saved and leaves no number | Follow the rules: no number for a define card. F091's file asserts neither way; record in `PROGRESS.md` | order of authority (DESIGN-RULES first) |
| Q-S4-3 | Production's primer (prompt notes-v5) returns "role / How it's built / Watch for"; the frames show "Where you are / Watch for / Words". Changing the Worker prompt would change the old reader's primers (switch off must be unchanged) | The new card prints whatever beats production returns, with their titles; canned beats carry the frames' titles so the frames pass. No Worker change in S4; flag for the owner | README § 6 (switch off unchanged) |
| Q-S4-4 | Production's chapter-end summary returns titled beats; the frames show untitled paragraphs | The new summary card prints the beat texts as paragraphs, without titles (the frames win for the look); production's data unchanged | frames + production stands for data |
| Q-S4-5 | M-15 fade: which element gets opacity .78 | Running heads, folios, other margin numbers and each paragraph except the card's passage; never the `nr-text` container (the passage inside it must stay at 1). Assertions check the furniture | MOTION M-15 table |
| Q-S4-6 | Margin reader frames with the chapter head 44px lower (erratum, rule 2.3): accept region or flow | Put the chapter head inside the margin reader's `nr-text` column (it is book furniture in the flow); then no accept is needed. Otherwise add `accept` for the head | COMPARE § 5 difference 2 |
| Q-S4-7 | F059 is judged on the chapter's end; which side holds folio 10 depends on pagination | Keep the left folio's "10"; if the build puts the last page on the right, move the text to `nr-folio-right` and write the side in `PROGRESS.md` | COMPARE § 5 (eleven frames) |
| Q-S4-8 | Evaluate's "source ·": the reference page draws it with CSS `::before` | Render "source · " in the DOM from `nr.ai.sourceLine`, so the Danish "kilde ·" comes through the copy mechanism; the files assert it in the text | owner Danish ruling |
| Q-S4-9 | Strings production keeps outside `readerCopy.ts` show in English to a Danish reader today (Talk, allowance, AI settings, wait lines, dictation, account lines), and two of them change in the design (settings hint, per action) | Keep production's behaviour: unchanged strings stay where they are, in English; the two changed strings get rows with `da` = the English text until the owner asks for Danish there. List both in "For the owner" | owner ruling ("exactly as production does today") |
| Q-S4-10 | Catch-up and recap response shapes in `harness.d/s4-ai.js` were written from `labCatchUp.ts` and `catchUp.ts`; the new catch-up may call them differently | Check the add-on against the calls the new `CatchUpTimeline` makes on the first S4 run; adjust the add-on, not the canned files | production stands |
| Q-S4-11 | Earlier chat: the add-on seeds the local row `tinct:chat-history:<book>`; signed in, production also reads per-chapter cloud rows through `/api/lab-chat-history` (harness.js serves the canned file there in a different shape) | The new chat reads production's own merged history; if it reads the cloud row first, make `harness.js`'s answer for `/api/lab-chat-history` return the conversations in production's row shape (one small edit to the shared file, logged) | production stands |
| Q-S4-12 | Accessible names: the package gives "More" (R-089) and the t's name (R-174); none for ×, –, Aa | Assert only those two and production's "Close card" (`card.close`) on a card's ×; other names follow production | production stands |
| Q-S4-13 | Typed text in a field cannot be asserted (`attrs` reads attributes, not the value) | Rely on the pixel test for F078, F102, F104, F106, F278 | COMPARE § 6 (what the script can read) |

## 8. Done for S4 means (SLICES.md, every slice S1–S7)

`compare.cjs --slice S4` passes all 125; `--slice S1`…`S3` still pass; contact sheet committed as `progress/contact-S4.jpg` with the owner's twelve (F018, F036, F069, F087, F097, F135, F180, F190, F201, F211, F261, F282) first; the S2 panel pixel check (bar and panel identical, joins present) run for chat, Talk, catch me up and AI settings, light and dark, desktop and phone; position tests of § 3 green; zero AI spend (every route canned); switch off unchanged (old-reader baseline); questions of § 7 in `QUESTIONS.md`; new Danish strings of § 6 in "For the owner".
