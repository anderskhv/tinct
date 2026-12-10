# S4, part c — AI settings; waiting, streaming, failures, offline; guest limit, allowance, top-ups; catch me up

Branch `reader-redesign/s4c-settings`, cut from `origin/reader-redesign/s1-core-reading` (775dba0), with the prep of
`reader-redesign/prep-s4` (its first commit, package updates 1 and 2, was already on S1 and applied empty; its second,
assertions, canned answers, add-on and plan, cherry-picked). Merged by the S4 integrator into `reader-redesign/s4-ai`;
this section goes into `PROGRESS.md` under S4 at release.

## What part c built

| Part | Files | Frames it serves |
|---|---|---|
| AI settings body: tabs General / This book; Length grid; Reset to defaults; Your instructions with Upload .md, hint, text area; folded "▸ Per action (optional): …"; This book's scope line, Reading angle, hint, field with microphone | `app/src/lab/newReader/ai/settings/` (`NrAiSettings.tsx`, `settingsModel.ts`, `settings.css`) | F171–F176 |
| The quiet line every AI surface says instead of an answer, with its links (rule 12.2): failed, busy, interrupted, offline, guest limit, kept on this device only, allowance | `ai/states/NrQuietLine.tsx`, `nrAiNotice.ts` | F252–F257, F268, F269, F275–F278, F282, F283, F285, F286 |
| Waiting: three breathing dots and one status line ("Still looking, back in a moment." after 6 s, or production's own line); the streaming caret | `ai/states/NrWait.tsx` | F094, F108, F110, F193–F196 (drawn by parts a and b) |
| The allowance: "AI use" row (padding 6px 0), the paused line, "top up $5 $10" through production's checkout | `ai/states/NrAllowance.tsx`, `allowanceModel.ts` | F281–F286 |
| A guest's eleventh action: production's gate, the kept question across sign-in, the line with "create one · sign in" | `ai/states/nrGuestLimit.ts`, `NrQuietLine.tsx` | F275–F278 |
| Catch me up's timeline: entries fetched exactly as production fetches them, folded on the spread and phone, "you are here" with the place | `ai/states/NrCatchUp.tsx`, `catchUpModel.ts` | F181, F182, F186, F187, F191, F192 |
| Copy: new `nr.ai.*` rows; production's AI strings as `ai.*` rows so they can be Danish | `app/src/i18n/newReaderCopy/s4c.ts` (joined in `s4.ts`), `app/src/i18n/readerCopyAi.ts` (one spread line in `readerCopy.ts`) | all of the above |
| Styles | `ai/settings/settings.css`, `ai/states/states.css`, imported by `ai/styles.css` | |

How each part is mounted (for the integrator) is written at the head of `ai/states/index.ts` and `ai/settings/index.ts`.
Test ids are the prep plan's (`progress/prep-s4.md` § 2): `nr-settings-tab[data-tab]`, `nr-settings-label`,
`nr-settings-hint`, `nr-settings-input`, `nr-settings-reset`, `nr-settings-upload`, `nr-settings-per-action`,
`nr-length-head`, `nr-length-row[data-row]`, `nr-length-choice[data-length]` (`aria-checked`), `nr-notice[data-notice]`,
`nr-wait-dots`, `nr-wait-line`, `nr-ai-use`, `nr-top-up`, `nr-catch-up-entry` (`data-here="true"`). The panel head
(`nr-panel-back`, `nr-panel-title`, `nr-panel-close`) is S2's `NrPanelHead`; the card label, ×, – and ask field are part
a's card shell.

## Rules and how each is held

| Rule | Held by |
|---|---|
| DESIGN-RULES 8.5 (no quiz in books): hint without "quizzes", per action without Recap and Quiz me; their stored values kept | `settings.newReader.test.tsx` "opens the per-action fields without Recap and Quiz me" |
| 12.1, 12.2; R-182, R-183, R-184 (one quiet line where the answer was; "try again" keeps the question) | `states.newReader.test.tsx` "a failed answer says one quiet line" (7 tests) |
| 12.3; N-34; R-185 (guest: production's gate, question kept, sent once after sign-in) | `states.newReader.test.tsx` "a guest’s eleventh AI action keeps the question" |
| 12.4; N-35; R-187 (allowance only when low or used up; top-ups only at zero; production's checkout request) | `states.newReader.test.tsx` "the allowance shows only when it matters" (5 tests, incl. the exact `/api/create-checkout` request) |
| N-36 (kept on this device only, "retry saving · copy") | `states.newReader.test.tsx` "kept on this device only" |
| N-37; R-188 (offline: the action's line, no retry) | `states.newReader.test.tsx` "offline: the action’s own line" |
| M-28, M-29 (dots, one status line, caret; still under reduced motion and e-ink) | `states.newReader.test.tsx` "waiting shows three dots"; CSS `prefers-reduced-motion` and `[data-eink="true"]` |
| N-33; R-104 (catch me up: timeline, folds, "you are here" with the foot's %; never anything at or past the reader's chapter) | `states.newReader.test.tsx` "catch me up is a timeline" (5 tests, incl. the requests and `placeChapter`) |
| Danish ruling (every part c word in Danish with Sprog = Danish) | Danish tests in both files; `readerCopy.test.ts`, `readerCopy.newReader.test.ts`, `readerCopyAi.test.ts` |
| Production's English unchanged | `readerCopyAi.test.ts` holds every `ai.*` row to production's constant |
| Switch off = unchanged | No production component, route, storage key or request changed: the only production file touched is `readerCopy.ts` (one spread of rows the old reader never reads). The new modules are reached only from the new reader. |
| Reading position | Nothing in part c moves or writes the place: catch me up reads it once at open (as production's sheet); settings and the states never touch it. The position tests of `progress/prep-s4.md` § 3 (opening and closing a card, chat, Talk, catch me up at a known place) belong with the shells that open them (parts a, b and the integrator). |
| Zero AI spend | Every test stubs `fetch` (`src/test/noNetwork.ts` blocks the rest); the scratch preview served canned summaries; no AI route was called. |

## Evidence

- Unit tests: `npx vitest run src/lab/newReader src/i18n src/lab/LabAiSettings.test.tsx src/lab/labAiAllowance.test.tsx src/catchUp.test.ts src/lab/labCompanion.stream.test.ts` — 14 files, 142 tests passed. Full suite (`npx vitest run`, after merging S1 at 5fb0fef): 10259 passed, 22 failed, none in or near part c: 21 are 5-second timeouts of byte-for-byte data, asset and repository-scan tests on this loaded machine (`editionShards`, `chapterPacks`, `danishEditionSources`, `labContentMigration`, `reviewedIntroductions`, `scripts.internalTraffic`, `tryPage`, …), each passing or unrelated when run alone; the 22nd, `moduleCaseCollisions`, was part c's: pure modules nrAiSettings, nrAllowance and nrCatchUp (.ts) collided with their components on a case-insensitive disk and were renamed `settingsModel.ts`, `allowanceModel.ts`, `catchUpModel.ts` (test green).
- Looked at by eye, side by side with the frame at full size, in a scratch page (not committed) that mounted each body where its frame draws it, with the reference's panel head and card shell around it (Chromium, the app's fonts):
  - F173 (General, 1440 × 900): grid, reset, upload row, hint, text area, per-action line land on the frame's pixels after two fixes (the reset row's line box; no resize grip). Panel bottom at y 629 as asserted (56 + 573).
  - F171 (This book): identical layout; panel height 317 as asserted.
  - F176, F175 (phone, 390 × 844 @2): identical; the reading-angle field grows to the placeholder's three lines (`field-sizing: content`), as the frame draws it. The sheet's 26 px foot padding is S2's sheet frame.
  - F187, F186 (catch me up panel 450 / 420 wide): rail, dots, ring, small-caps labels, folded lines with "…", the full chapter 3 and the place line match; the ask field below is part a's.
  - F282, F255, F276 (margin cards): the allowance row, the paused line, the top-up pills, the kept-on-device and guest lines match the boards' type; the separator spacing was widened once to the board's.
  - Dark theme with Sprog = Danish (F173's panel): readable, every word Danish.
- Accepted visible difference: the settings hints are `--nr-hint` (#8a8273) where the boards draw #6a6256 (Q-S4c-8).
- Not run on this branch: `compare.cjs --slice S4` for the part c frames, the S2 panel pixel check, the contact sheet. Every part c frame is reached through the t menu (S2), the selection bar (S3), the AI card shell (part a) or chat (part b), none of which is on this branch (Q-S4c-10). They run on `reader-redesign/s4-ai` after the merge.

## For the owner: new Danish strings (part c)

New `nr.` rows (`newReaderCopy/s4c.ts`):

| English | Danish |
|---|---|
| Loaded as context in every AI interaction: answers, explanations, summaries and Talk. | Indlæses som baggrund i alt, hvad AI gør: svar, forklaringer, resuméer og Tal. |
| Per action (optional): Explain, Ask, Primer, Summary, Counterpoint | Pr. handling (valgfrit): Forklar, Spørg, Introduktion, Resumé, Modargument |
| Kept on this device only: it could not be saved to your account. | Kun gemt på denne enhed: det kunne ikke gemmes på din konto. |
| retry saving | prøv at gemme igen |
| Explain needs a connection. You can keep reading. | Forklaring kræver forbindelse. Du kan læse videre. |
| Chat needs a connection. You can keep reading. | Chat kræver forbindelse. Du kan læse videre. |
| Create a free account to keep using AI. Your question is kept. | Opret en gratis konto for at blive ved med at bruge AI. Dit spørgsmål er gemt. |
| create one | opret en |
| top up | fyld op |

Production's AI strings, Danish for the first time (`readerCopyAi.ts`):

| English (production's) | Danish |
|---|---|
| General · This book · Length | Generelt · Denne bog · Længde |
| Brief · Standard · Detailed | Kort · Standard · Uddybende |
| Reset to defaults | Nulstil til standard |
| Anything set here applies to this book only. | Alt, du indstiller her, gælder kun denne bog. |
| Your instructions · Upload .md | Dine instruktioner · Upload .md |
| The file was longer than {max} characters: its first {max} are kept. | Filen var længere end {max} tegn: de første {max} er gemt. |
| That file could not be read. Choose a .md or .txt file. | Filen kunne ikke læses. Vælg en .md- eller .txt-fil. |
| Why you are reading this book, or what you want to get out of it. Every Explain, Ask, Primer and Summary in this book is written with it in mind. | Hvorfor du læser bogen, eller hvad du vil have ud af den. Hver forklaring, hvert svar, hver introduktion og hvert resumé i bogen skrives med det for øje. |
| For example: I’m preparing a seminar on this book. Or: I want to follow how the main character changes. | For eksempel: Jeg forbereder et seminar om bogen. Eller: Jeg vil følge, hvordan hovedpersonen forandrer sig. |
| Dictate your reading angle · Stop dictation · Back | Indtal din læsevinkel · Stop diktering · Tilbage |
| AI use · Resets {date} · Running low. · Includes your top-up. | AI-forbrug · Nulstilles {date} · Ved at være brugt op. · Medregner din opfyldning. |
| AI features are paused. Reading and listening carry on. | AI-funktionerne er sat på pause. Du kan stadig læse og lytte. |
| AI features are paused until {date}. Reading and listening carry on. | AI-funktionerne er sat på pause indtil {date}. Du kan stadig læse og lytte. |
| Buy a $5 top-up · Buy a $10 top-up | Køb en opfyldning til $5 · Køb en opfyldning til $10 |
| Could not open checkout. Try again. | Betalingen kunne ikke åbnes. Prøv igen. |
| The answer service is busy. Please try again shortly. | Svartjenesten har travlt. Prøv igen om lidt. |
| Chat is busy. Please try again in a minute. | Chatten har travlt. Prøv igen om et minut. |
| The answer was interrupted. Please try again. | Svaret blev afbrudt. Prøv igen. |
| The answer service is unavailable. Please try again later. | Svartjenesten er ikke tilgængelig. Prøv igen senere. |
| AI is resting — try again later. | AI hviler — prøv igen senere. |
| Sign in | Log ind |
| {action} needs a connection. You can keep reading. | {action} kræver forbindelse. Du kan læse videre. |
| Still looking, back in a moment. | Leder stadig, tilbage om et øjeblik. |
| {chapter}, {percent}% in · {chapter}, at the start | {chapter}, {percent} % inde · {chapter}, ved begyndelsen |

The reset date in Danish reads "1. januar" (`da-DK`).
