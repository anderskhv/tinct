# Prep for slice S5 (audio): build plan

Written 8 December 2026 on branch `reader-redesign/prep-s5-s6`, cut from `reader-redesign/s1-core-reading` before S1 landed. Nothing here touches `app/src/**`. The slice builder starts from this plan, then logs the questions at the end in `../QUESTIONS.md` (they are proposals until then).

## What is already done for S5

| Item | Where | State |
|---|---|---|
| Package updates 1 and 2 | `docs/design/reader-redesign/` (per `../UPDATES.md`) | Taken; the four package checks pass (`check-refs.py` 0 problems, `validate-fixtures.mjs` 0 problems, `make-states-md.py --check` 0, `make-skeletons.cjs --check` 0 differ) |
| Assertion files for all 49 frames judged in S5 | `build/compare/assertions/F168…F270.json` | Written from the skeletons per `../build/COMPARE.md` § 6, errata applied, `nr-panel-join` checks kept (F168, F169, F250), validated against `assertions.schema.json` and the key lists of `compare.cjs`; every `token:` name exists in `tokens/tokens.css` |
| Harness add-on | `app/scripts/reader-states/harness.d/s5-audio.js` | Seeds a guest's used trial (F248, F249); answers narration with production's not-ready shape for the four failures that come after some words (F262–F265) |
| Canned files | none | No S5 fixture names a canned AI or chat file |

The spoken word of every playing or paused frame was computed with the harness's own word rule (`../build/STATE-PAGE.md` § 4) from the edition text, and each matches the frame's description: F213 "whenever", F214 "desks.", F215 "regulating", F220 "drizzly", F222 "water,", F225 "precisely—having" (erratum), F226 "a", F227 "whenever", F233/F234 "gone?", F239 "the", F244 "Coenties". The assertion files hold these as `text` on `nr-audio-word`.

## Blocker found on the S1 branch (not S5's to fix, but it stops S5)

`app/.gitignore` line 15 is `audio/`. It ignores `app/src/lab/newReader/audio/`, so the slice's stylesheet `styles.css` in `app/src/lab/newReader/audio` is not in the S1 branch at all, while `newReaderStyles.ts` imports it (`import './audio/styles.css'`). A build from committed files (`../build/TESTS.md` § 8, "Build from committed files only") fails, and so does CI. Fix in S1 (shared file): add `!src/lab/newReader/audio/` after line 15 of `app/.gitignore` and commit the empty `styles.css`, or rename the folder (`narration/`) in `newReaderStyles.ts`. Until then S5 cannot add its CSS file.

## Frames and what each needs

All 49 frames are judged in S5 (none earlier, none later). Owner sample: F168, F213, F217, F221, F225, F229, F233, F237, F242, F247, F251, F265.

| Frames | State | Live component today (`19b8f1e` lines; find by name) | New-reader part |
|---|---|---|---|
| F213–F218 | Playing: margin, spread, phone, light and Dark | Desktop dock `lab-desktop-audio-dock` (`LabApp.tsx:8733-8765`); phone bar `lab-phone-bar` (`:8782-8830`); `desktopAudioBarActive`/`audioBarActive` (`:3942-3955`); spoken word classes `lab.css:371-416` | `NrRibbon` (new, a file NrRibbon.tsx in the slice's folder `app/src/lab/newReader/audio`) under the same conditions; header ■ in the S1 header; trail and wash on an added `nr-` class |
| F219–F224 | Loading and paused | `handleHeaderListen` (`LabApp.tsx:5602`), cancel (`:8632`) | Spinner ring on the disc (`aria-busy`), "cancel" (`nr-ribbon-cancel`); phone loading has no label and no time (F223) |
| F225–F227 | Word by word on the phone | `useLabListen` word timings | Trail `--nr-audio-trail`, wash `--nr-audio-word`, whole word between white spaces (erratum F225), 280 ms colour change (M-21) |
| F228–F232, F168–F170 | Speed tray; Audio settings | `LabAudioSpeedPopover.tsx` (Slower/Faster), `LabV2Sheet.tsx:284-312, :513-521` (selects) | `NrSpeedTray` (new): eleven rows from `AUDIO_SPEED_MIN/MAX/STEP` (`LabAudioSpeedPopover.tsx:4-6`), fastest first, same list in Audio settings; voices as rows (N-22) |
| F233, F234 | Back to the voice; following | `backToVoice`, 500 ms rule (`LabApp.tsx:325`, `:5613-5690`); `LabParagraphListen.tsx` | `nr-ribbon-return` in place of label, scrubber and time; no "Listen from here" pill, no paragraph ▶ under the switch |
| F235, F236, F240, F241, F245, F246 | The 2 s rest and the next chapter | `useLabListen.ts:976-977, :1251` (chapter hand-off), `titleClip` (`:216`) | The rest in the engine (N-45), not in the view; label and time switch to the new chapter; on the spread the ordinary page turn |
| F237, F242, F247 | End of the book | Playback ends at the last clip; paused transport stays | Ended ribbon: "the end · moby-dick", "replay", "back to the library"; header ▶ again (N-46) |
| F238, F239, F243, F244 | Page turn and the next page while playing | M-06, M-07; `labListenPlace.ts` | The page follows the voice; the ribbon stays |
| F248, F249 | Guest's five minutes used | `useLabListenTrial.ts:25-93`, `labListenTrial.ts` | Ribbon line "5 free minutes used today · create a free account"; no account sheet opens by itself |
| F250, F251 | Audio settings signed out | `LabV2Sheet.tsx:80-84` (`onAccountVoice`) | Orion and Eve greyed, "with an account", `aria-disabled`, open sign-up |
| F262–F267, F270 | Narration errors, no audio, offline | `lab-narration-error` (`LabApp.tsx:8634-8642`), `lab-audio-unavailable` (`:8911-8914`), stall (`useLabListen.ts:2054`) | One ribbon line per N-47's table; at most one link |

Every rule the slice must tick (with a test or a recorded manual check): `../DESIGN-RULES.md` 13.1–13.9, 5.8 (the ribbon takes the foot's place), 7.3, 9.2/9.2b/9.2c (Audio settings panel), 2.3, 2.5, 17.1–17.4; `../spec/INTERACTION.md` R-134 to R-145, R-181; `../spec/MOTION.md` M-21 to M-25; `../states/NEW-BEHAVIOUR.md` N-22, N-41 to N-47; `../build/DATA.md` § 4 (time text and its unit tests); `../build/TESTS.md` § 6 row S5.

## Components to build (all new, under `app/src/lab/newReader/audio/`)

| Component | Does | Reads from production |
|---|---|---|
| `NrRibbon` | The cloth strip: back, disc, forward, separator, label, scrubber, time, speed chip, settings icon; or the message line; or the end line; or "back to the voice". Joined to the sheet foot (margin, x 98 w 990 h 58), the book foot (spread, x 64 w 1312 h 34, the cloth grows under the pages) or the screen foot (phone, holder 84, controls row 44 at y 772) | `useLabListen` (`listen.playing`, `pending`, `chapterTime`, `chapterDuration`, `chapterDurationEstimated`, `seekChapter`, `setSpeed`, `retryNarration`), `narration.reason` |
| `NrSpeedTray` | 96 wide, eleven rows of 31 (425 high), rises from the chip, "speed" head, tick on the current row; Escape and outside click close it | `AUDIO_SPEED_*` constants |
| `NrAudioSettings` | Panel content inside S2's panel shell (`data-panel="audio-settings"`): audiobook version row, voices as rows, the speed list, the foot line | `LabV2Sheet` option lists and handlers, unchanged |
| `formatChapterTime` | `../build/DATA.md` § 4 rules 1–6, with its unit tests | — |
| Header ■ | A branch inside S1's header play control: `data-state="stop"` while the ribbon is up; 7.33 × 7.33 square, radius 1 (phone 6.88, radius 0.94) | `handleHeaderListen` and the dock's dismiss handler |
| Rest timer | In `useLabListen` under the switch only: 2000 ms between the last clip of a chapter and the first of the next; not counted toward the guest's five minutes | `nextChapterAudio` |

Styles go in the slice's `styles.css` in `app/src/lab/newReader/audio` (after the blocker above is fixed), scoped to `[data-new-reader="1"]`, from tokens only: `--nr-on-cloth`, `--nr-on-cloth-2`, `--nr-on-cloth-3`, `--nr-audio-trail`, `--nr-audio-word`, `--nr-sh-tray`, `--nr-r-pill`, `--nr-r-word`. The ribbon's cloth is the book's cloth from S1 (`../build/DATA.md` § 2; Dark `#26282b`).

## Test ids the assertion files use (new, per `../build/STATE-PAGE.md` § 6 "add more as frames need them")

`nr-ribbon-settings` (the audio-settings icon), `nr-ribbon-cancel`, `nr-ribbon-message` (the statement of a message line, without its link), `nr-ribbon-action` with `data-action="replay" | "library" | "account" | "reload" | "retry" | "original" | "downloads"`, `nr-speed-tray-label`, `nr-speed-option` with `data-speed="3" … "0.5"` and `aria-checked`, `nr-voice-row` with `data-voice="m" | "f" | "orion" | "eve"`, `aria-checked`, `aria-disabled` when locked, and inside it `nr-voice-name`, `nr-voice-persona`, `nr-voice-tick`; in the panel `nr-panel-title`, `nr-panel-back`, `nr-panel-close`, `nr-panel-section` with `data-section`, `nr-panel-note`, `nr-settings-row-label`, `nr-settings-row-value`, and `nr-settings-row` `data-row="audiobook-version"`.

Attributes: `nr-header-play` carries `data-state="play" | "stop"`; `nr-ribbon-play` carries `aria-pressed="true"` while playing and `aria-busy="true"` while loading; `nr-ribbon-speed` carries `aria-expanded`.

The panel ids (`nr-panel-title`, `nr-panel-back`, `nr-panel-close`, `nr-panel-section`, `nr-panel-note`, `nr-settings-row-*`) belong to S2's panel shell. If S2 named them otherwise, change the selectors in F168, F169, F170, F250, F251 to S2's names (our files, not package files) and note it.

## Words (English + Danish, owner ruling 8 Dec 2026)

Reuse existing rows where the meaning is the same: `menu.audioSettings`, `sheet.audiobookVersion`, `sheet.followMain`, `sheet.voice`, `sheet.speed` (also the tray head "speed"), `sheet.male`, `sheet.female`, `top.play`, `top.pause`, `top.cancelAudio` (the cancel's accessible name), `card.retry`, `sheet.close`. New rows in `app/src/i18n/newReaderCopy/s5.ts`, stored in sentence case (CSS sets small caps):

| Key | en | da |
|---|---|---|
| `nr.ribbon.aiNarration` | AI narration | AI-oplæsning |
| `nr.ribbon.label` | {narration} · {chapter} | {narration} · {chapter} |
| `nr.ribbon.cancel` | Cancel | Annullér |
| `nr.ribbon.back` | Back {seconds} seconds | {seconds} sekunder tilbage |
| `nr.ribbon.forward` | Forward {seconds} seconds | {seconds} sekunder frem |
| `nr.ribbon.backToVoice` | Back to the voice | Tilbage til stemmen |
| `nr.ribbon.theEnd` | The end · {title} | Slut · {title} |
| `nr.ribbon.replay` | Replay | Afspil igen |
| `nr.ribbon.backToLibrary` | Back to the library | Tilbage til biblioteket |
| `nr.ribbon.trialUsed` | 5 free minutes used today | 5 gratis minutter brugt i dag |
| `nr.ribbon.createAccount` | Create a free account | Opret en gratis konto |
| `nr.ribbon.dailyLimit` | Daily narration limit reached | Dagens grænse for oplæsning er nået |
| `nr.ribbon.dailyLimitName` | The narration budget for today is used up. You can keep reading. | Dagens budget for oplæsning er brugt. Du kan læse videre. |
| `nr.ribbon.passageChanged` | Passage changed | Tekststykket er ændret |
| `nr.ribbon.reloadToPlay` | Reload to play | Genindlæs for at afspille |
| `nr.ribbon.couldNotStart` | Audio couldn’t start | Lyden kunne ikke starte |
| `nr.ribbon.stoppedLoading` | Audio stopped loading | Lyden holdt op med at indlæse |
| `nr.ribbon.noChapterAudio` | No audio for this chapter yet | Ingen lyd til dette kapitel endnu |
| `nr.ribbon.noEditionAudio` | No audio for this edition yet | Ingen lyd til denne udgave endnu |
| `nr.ribbon.listenOriginal` | Listen to the original | Lyt til originalen |
| `nr.ribbon.needsConnection` | Audio needs a connection | Lyd kræver internetforbindelse |
| `nr.ribbon.downloadedChapters` | Downloaded chapters | Hentede kapitler |
| `nr.header.stop` | Stop narration | Stop oplæsningen |
| `nr.audio.withAccount` | With an account | Med en konto |
| `nr.audio.everyVoiceAi` | Every voice is AI narration. | Alle stemmer er AI-oplæsning. |

Every Danish string above is new: list them in `../PROGRESS.md` → "For the owner".

## Checks to run in S5

`compare.cjs --slice S5` (49 frames) and every earlier slice; the S2 panel pixel check of `../build/TESTS.md` (pixels above and below the panel's top edge identical) for Audio settings, light and Dark, desktop and phone; `check-new-reader-audio.mjs` (copies of `check-listen-keeps-place`, `check-listen-from-here`, `check-inline-audio-loading`, `check-audio-spread` with the switch on; chapter-end rest and continuation; guest trial end); `useLabListen.chapterHandoff.test.tsx` and `check-narration-gaps.mjs` taught the one allowed 2 s gap; place cases P10 and P5 for the ribbon; the old-reader baseline; `../build/DATA.md` § 4 unit tests.

## Open questions, each with the proposed decision (README § 5)

1. **Phone Audio settings with eleven speeds does not fit.** The frame's sheet is 679 high from y 165 with eight speed rows; three more rows (about 77 px) would push its top to y 88, over the bar (92). Proposal: the sheet keeps the tool-sheet rules of `../tokens/measurements.md` § 3, its height capped at the screen below the bar, and its body scrolls (production's sheets scroll). The assertion files hold the panel's x and width only, not its y or height, on desktop and phone.
2. **Speed tray place on the spread and the phone.** Measurements give the margin tray (top 472.5 with eleven rows). For the spread and the phone the files derive the tray's foot from the frame (the "speed" head 11.5 px below the tray top, as in F228) and assert the 425 px tray ending there: spread top 448, phone top 394. Proposal: keep; the tray's foot is the chip's top in every layout.
3. **Failures after some words (F262–F265).** The harness add-on answers the narration request with not-ready paragraphs, so no word is spoken and the trail is absent; the erratum for F266/F267/F270 measures the trail as inside the book-text tolerance. Proposal: accept; if F265 (`stalled`) does not reach `narration.reason === 'stalled'` through a failed paragraph, change the add-on to stall the media element (fire `stalled` after the first `timeupdate`), as the comment in the file says.
4. **Ribbon accessible names.** The package names only R-181's states. Proposal: production's `top.play`/`top.pause` on the disc, `nr.ribbon.back`/`forward` with the seconds, `menu.audioSettings` on the icon, `nr.header.stop` on ■, `top.cancelAudio` on "cancel"; the daily limit line's name is production's full sentence (asserted in F262).
5. **"replay" and "back to the voice" without their glyphs.** The skeletons read "↺ replay" and "back to the voice ↓"; the copy list gives "replay" and "back to the voice". Proposal: the glyphs are `aria-hidden` icons (the arrow points ↑ or ↓ toward the voice, N-44), so the asserted text is the copy list's.
6. **Header ■ on the quiet spread.** No frame shows it; the files assert `data-state="stop"` on the hidden play control (`visible: false`) while the bar is quiet. Proposal: keep.
7. **The progress foot while the ribbon is up.** Rule 5.8 and 7.3: the ribbon takes its place. The files assert `nr-progress` count 0 on the spread and the phone while the ribbon shows. Proposal: unmount it, do not only hide it.
8. **Danish for production strings that production never translated** ("AI narration", "Back to the voice", the narration error rows: `labCopy.ts` and `LabApp.tsx` literals). Proposal: they become `nr.` rows with Danish (table above), since the new reader routes every string through `READER_COPY`.
9. **`../build/TESTS.md` § 5 items 2 and 6 say `da` equals `en`.** The owner's Danish ruling overrides; `readerCopy.newReader.test.ts` must not require equality (S1/S0 owns that test). Proposal: the test checks that every `nr.` row's English is in the package copy list, and only that.
10. **`aria-pressed` on the disc** means "playing". Proposal: keep; R-181 asks for states, and production's disc toggles play/pause.

## Branch notes

Assertion files are ours (not package files), so they may be edited when the build proves a selector or a derived box wrong; every such edit gets a line in `../QUESTIONS.md`. Never edit a skeleton, frame, reference page or fixture.
