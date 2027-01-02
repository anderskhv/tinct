# New behaviour — what the design needs that production does not do

What this file is: every place where the design asks for behaviour the live reader does not have, with what exists today, what to build, the frames that show it, and how to build it on the existing code.
When to read it: at the start of each slice, and before building any frame whose status in [`STATES.md`](STATES.md) is `new` or `changed`.
The frame-by-frame detail is in [`STATES.md`](STATES.md) and [`states.json`](states.json). The tour of the live code is [`PRODUCTION-MAP.md`](PRODUCTION-MAP.md).

All code references are repo-relative paths on `origin/main` at `19b8f1e`. Lines move: if a line no longer matches, search for the quoted name. New code goes under `app/src/lab/newReader/` and runs only when the switch is on ([`../build/FLAG.md`](../build/FLAG.md)). With the switch off nothing here may change what a reader sees or what is stored.

## How to read an item

| Part | Meaning |
|---|---|
| Frames | The frames that show the behaviour. Frames marked `new` have no production state at all. |
| Today | What production does, with file and line. |
| Needed | What the design requires. Exact strings are in the frame's Copy table in [`STATES.md`](STATES.md). |
| How | The shortest route on the existing code. "(designer default)" marks a choice the owner did not make; it is still the answer to build. |

Three rules hold for every "How" ([`../build/FLAG.md`](../build/FLAG.md) § 5):

1. A line cited in an existing file is the place where the `newReader ? <new> : <old>` branch goes. The old branch keeps its code byte for byte.
2. `app/src/lab/lab.css` is never edited. A new look is new CSS in `app/src/lab/newReader/`, every selector starting with `[data-new-reader="1"]`, on an `nr-` class that the `newReader` branch adds to the element. A cited `lab.css` line names the old rule the new CSS overrides.
3. New components receive production's engines and handlers as props or context from the branch point in `LabApp.tsx`. No engine moves out of `LabApp`.

Rule numbers such as "rule 13.2" are in [`../DESIGN-RULES.md`](../DESIGN-RULES.md). R-numbers are in [`../spec/INTERACTION.md`](../spec/INTERACTION.md). M-numbers are in [`../spec/MOTION.md`](../spec/MOTION.md).

## 1. Nine decisions that are easy to get wrong

These settle points where some frames, or a first reading of the code, suggest something else. Each is final.

| # | Decision | What production does today | Build |
|---|---|---|---|
| 1 | No AI feature is locked to Premium. | Nothing is locked. `app/src/lab/labAccountPrompt.ts:21-23`: "Paid-tier enforcement is intentionally absent"; nothing reads `LAB_PAID_FEATURES`. The only limits are a guest's 10 actions (`labAccountPrompt.ts:28-35`) and the allowance (`app/src/aiAllowanceSwitch.ts:19` `AI_ALLOWANCE_ENFORCED = true`; `app/src/worker/lib/aiAllowance.ts`). | Keep it so. No lock icon and no word "Premium" on primer, summary, catch me up, a voice or any other AI action. Limits show only as N-34 and N-35. |
| 2 | The audio ribbon prints the chapter's elapsed and total time, from production's own numbers. | The numbers exist: `app/src/lab/useLabListen.ts:2482-2506` (`estimatedClipDuration()`, `chapterTimeline`), returned as `chapterTime`, `chapterDuration`, `chapterDurationEstimated` at `:2689-2691`. Real clip durations are used where known, otherwise characters ÷ 14 per second. They are drawn only as a slider (`app/src/lab/LabApp.tsx:8749-8760`). | Print them as text, "2:28 / 14:12". Do not compute a second total. See N-41 and [`../build/DATA.md`](../build/DATA.md) § 4. |
| 3 | The ribbon's label is "AI narration". | The string exists: `app/src/lab/labCopy.ts:70` `aiNarration: 'AI narration'`; the dock shows "{edition} · AI narration" (`LabApp.tsx:8733-8765`). | Use that string, followed by " · " and the chapter name. Drop the book title and the edition name from the label. |
| 4 | Speed runs from 0.5× to 3×. | `app/src/lab/LabAudioSpeedPopover.tsx:4-6`: `AUDIO_SPEED_MIN = 0.5`, `AUDIO_SPEED_MAX = 3`, `AUDIO_SPEED_STEP = 0.25`. | Eleven steps: 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3 (rule 13.2), in the one speed row of the owner ruling 9 Dec 2026 (owner round 1). See N-42. |
| 5 | Quiz me exists only for a reader's uploaded books. | Catalogue books offer it in three places: chapter start (`LabApp.tsx:7535` `margin-start-quiz`), chapter end (`app/src/lab/LabChapterEnd.tsx:36` `lab-unit-quiz`), the More list (`app/src/components/reader/SelectionPopup.tsx:466`). Uploaded PDFs have their own (`app/src/lab/sharedReader/pdf/PdfOriginalReaderShell.tsx:573`, `:737`, `:890`). | Remove all three from catalogue books. Keep it for uploaded books only. See N-63. |
| 6 | A book already begun opens at the reader's place. | It does: the library sends a begun book straight to the reader (`app/public/lab/library_2/app.js:214` `openFeatured()`), and the reader restores the place (`app/src/lab/useLabPositionSync.ts:252`). | Keep it. The new title page and opening motion (N-48, N-49) run only for a book the reader has never opened. See N-51. |
| 7 | A phone held upright shows no margin note numbers. | The phone has no numbers today; a saved card is an underline on the text (`app/src/lab/LabPassage.tsx`). | Keep it. Numbers are added to the spread, the margin reader, the tablet and the phone held sideways only. See N-23. |
| 8 | Text is justified by default, everywhere, with audio on or off. | It is: `app/src/lab/labPrefs.ts:229-250` `DEFAULT_LAB_PREFS` has `alignment: 'justify'`. | Change nothing in the default. Do not switch alignment while narration plays. |
| 9 | Chat lives in the t menu, in every layout. | The t menu has the chat row (`app/src/lab/LabSuperMenu.tsx:159-225`; key `c`, `LabApp.tsx:7061-7083`). Chat opens as a movable companion pane (`app/src/lab/LabAskPane.tsx:602`). | Keep the entry. Chat becomes a panel hanging from the t (N-32). It is never a margin card. Ask and Explain on a passage are not chat (N-30). |

## 2. Index

| Id | Behaviour | Slice | Frames |
|---|---|---|---|
| N-01 | Engraved initial per chapter | S1 | F346–F349, every chapter opening |
| N-02 | Cloth colour per book | S1 | F350, F351, every book frame |
| N-03 | The spread as a bound book | S1 | F008, F020–F023, F047, F054, F058, F238, F240 |
| N-04 | Book-wide page numbers | S1, S2 | F020–F023, F111–F116, F128–F130, F134–F138, F287–F290 |
| N-05 | Narrow desktop window: the spread holds, then the phone layout (owner ruling 17 Dec 2026) | S7 | F035 |
| N-06 | The margin reader's top bar fades | S1 | F018, F026, F027 |
| N-07 | Whole-book scroll always; one sheet per chapter; no minimap | S1 | F017–F019, F146, F147 |
| N-08 | Chapter head and chapter end lines | S1, S4 | F019, F024, F055–F062 |
| N-09 | First-visit hint as one line in every layout | S1 | F017, F020, F024, F054 |
| N-10 | Phone foot wording and unit words | S1, S7 | F024, F025, F030, F031, F344, F345 |
| N-11 | The page while a chapter's text is on its way | S1 | F272 |
| N-12 | Full-screen key hint and the command list | S1 | F036 |
| N-13 | Paper-strip panels; panels that leave the page live | S2 | F111–F116, F141, F142, F146–F156, F161–F164, F168, F169, F171–F174 |
| N-14 | Contents rows | S2 | F111–F116 |
| N-15 | Bible contents, one level at a time | S7 | F117–F127 |
| N-16 | Search inside contents | S2 | F128–F131, F313, F314 |
| N-17 | Bible reference search | S7 | F132, F133 |
| N-18 | Notes & highlights as a tab | S2 | F134–F140, F311, F312 |
| N-19 | Offline: greyed books and "your downloaded books" | S2, S6 | F016, F145, F270, F271 |
| N-20 | The t menu | S2 | F155–F160 |
| N-21 | Edition names, difficulty dots, price on the row | S2 | F002, F005, F006, F161–F167 |
| N-22 | Voices as rows | S5 | F168–F170, F250, F251 |
| N-23 | Margin note numbers | S3 | F021, F022, F025–F027, F077–F081, F084, F088 |
| N-24 | Several notes on one line | S3 | F082 |
| N-25 | The selection bar and the More list | S3 | F063–F068, F070–F072 |
| N-26 | Two strengths of marker; soft ochre first | S3 | F063, F069, F073–F076, F088, F091 |
| N-27 | Define and people cards: never saved, the same on every device | S3 | F091–F093 |
| N-28 | The note card | S3 | F077, F078, F081, F083, F084 |
| N-29 | "note removed · undo" in every layout | S3 | F085–F087, F137 |
| N-30 | Where each AI answer appears | S4 | F055–F057, F059, F060, F062, F088–F090, F094–F096 |
| N-31 | Ask opens a card | S4 | F102–F110 |
| N-32 | Chat as a panel from the t | S4 | F178, F179, F183, F184, F188, F189, F193–F197, F315 |
| N-33 | Catch me up as a timeline | S4 | F181, F182, F186, F187, F191, F192 |
| N-34 | The guest limit keeps the question | S4 | F275–F278 |
| N-35 | The allowance row and top-ups where the reader is asking | S4 | F158, F281–F286 |
| N-36 | "Kept on this device only" | S4 | F255 |
| N-37 | Offline lines for AI | S4 | F268, F269 |
| N-38 | Talk: panel, bottom card, minimised tab, disclosure | S4 | F180, F185, F190, F198–F202, F204–F208, F258–F261, F279, F280 |
| N-39 | Talk moves the book, with undo | S4 | F203 |
| N-40 | Dictation status inside the field | S4 | F209–F212 |
| N-41 | The audio ribbon with printed chapter time | S5 | F213–F227 |
| N-42 | The speed tray | S5 | F168–F170, F228–F232 |
| N-43 | The header ▶ becomes ■ | S5 | F213–F220, F223–F228, F230–F236, F243–F246 |
| N-44 | "back to the voice" in the ribbon; no play button beside paragraphs | S5 | F233, F234 |
| N-45 | The two-second rest at a chapter's end | S5 | F235, F236, F240, F241, F245, F246 |
| N-46 | The ribbon at the end of the book | S5 | F237, F242, F247 |
| N-47 | Guest limit and narration errors in the ribbon | S5 | F248, F249, F262–F267, F270 |
| N-48 | Title page and introduction inside the reader | S6 | F002, F004–F012 |
| N-49 | The opening motion | S6 | F001, F003 |
| N-50 | Quiet lines on the title page | S6 | F013–F016, F271 |
| N-51 | "finding your place…" | S6 | F037–F041 |
| N-52 | The offer after a late jump | S6 | F042, F043 |
| N-53 | Quiet lines replace pills, boxes and bars | S6, S7 | F044–F053, F058, F061, F300 |
| N-54 | THE END page | S6 | F301–F303 |
| N-55 | The edition control in the header | S7 | F017, F021, F295 |
| N-56 | "made in the original · 1851" | S7 | F139, F140, F296, F297 |
| N-57 | Bible text pages | S7 | F047, F287–F289, F291, F292 |
| N-58 | The half-title between two biblical books | S7 | F290 |
| N-59 | Compare as an aligned spread | S7 | F323–F326, F328 |
| N-60 | Part title pages | S7 | F342 |
| N-61 | Verse, plays, letters, long arguments, long titles | S7 | F338–F341, F343–F345 |
| N-62 | Tablet upright and tablet flat | S7 | F032–F034 |
| N-63 | Uploaded books and PDFs | S7 | F144, F330–F337 |
| N-64 | A chapter or edition that fails to load | S7 | F273, F274 |
| N-65 | Focus ring, the t's name, reduced motion, largest text | S7 | F304–F310 |
| N-66 | Free mode | S7 | F327–F329 |
| N-67 | The default reading face | S1 | every frame with book text (F020) |
| N-68 | Text size and other window sizes | S1 | F146; every frame |
| N-69 | The default desktop layout and the order in Aa | owner ruling 10 Dec 2026 | F146, F147, F326 |

Section 11 lists, for each of the 38 `new` frames, the item that covers it. Section 12 lists what production already does and must only be kept.

## 3. Core reading (S1)

### N-01 Engraved initial per chapter

- **Frames:** F346–F349 (`new`); every frame that shows a chapter opening.
- **Today:** A chapter starts with plain text. The head is `app/src/lab/LabChapterHeading.tsx:55-152`; the first paragraph is an ordinary `app/src/lab/LabPassage.tsx` paragraph. There is no initial of any kind.
- **Needed:** Every chapter opens with an engraved initial drawn for that chapter: a dark square, a paper double rule inside its edge, a line engraving, the letter in paper fill. The square is 71 px on the spread, 79 px in the margin reader and on a phone held sideways, and 62 px on the phone upright. It is three text lines deep; the text wraps round it at a distance of 0.15 × its size ([`../tokens/measurements.md`](../tokens/measurements.md), "Rules that hold in every layout"). The first letter of the chapter's text is drawn by the initial and removed from the first word. Plays have no initial (F344). At the largest text sizes it is two lines deep: from the size at which three lines of the initial would take more than a third of the text block's width (rule 17.4; values in [`../tokens/measurements.md`](../tokens/measurements.md), row "Two-line initial"). In a letter it opens the body, not the address lines (F345).
- **How:** The drawings and the rule that picks one are shipped: [`../build/data/initials/initials.json`](../build/data/initials/initials.json), [`../build/DATA.md`](../build/DATA.md) § 1. Render the initial as a float inside the first paragraph of the chapter. Both paginators must measure it: `app/src/lab/LabDesktopPaginator.tsx` and `app/src/lab/labHearing.ts` lay pages out from measured paragraphs, so the float must be in the measured markup, not added after. Keep the first letter in the paragraph's text for selection, narration word indexes and highlights (word ranges in `app/src/lab/labHighlights.ts:22-47` count words, and the first word must stay word 0): hide the letter visually and give the initial `aria-hidden="true"`. Run `app/scripts/check-chapter-pages.mjs` and `check-page-break-lines.mjs` after.

### N-02 Cloth colour per book

- **Frames:** F350, F351 (`new`); every frame that shows a book.
- **Today:** No cloth. The registry has a hand-set `coverColor` (`app/src/data/bookRegistry.ts`), used once: `LabApp.tsx:8277` passes it as `ground` to the chapter cover.
- **Needed:** Each book has its own cloth colour, made from its cover, as a two-stop vertical gradient. Moby-Dick: `linear-gradient(180deg, #2b392a, #212c21)`. No per-book manual overrides. The cloth shows on the spread's board edges, on the margin reader's spine and sheet top, and as the audio ribbon's colour family.
- **How:** The values are shipped for 128 books: [`../build/data/cloth/cloth.json`](../build/data/cloth/cloth.json), with the rule in [`../build/DATA.md`](../build/DATA.md) § 2. Set two custom properties on the reader root (`LabApp.tsx:7798-7830`) from the table at book load. A book that is not in the table (a reader's own book) uses the default cloth, `#3b3329` → `#2d271f` (the defaults of `--nr-cloth-top` and `--nr-cloth-bottom` in [`../tokens/tokens.css`](../tokens/tokens.css); [`../build/DATA.md`](../build/DATA.md) § 2). 14 frames draw older cloth colours; [`../ERRATA.md`](../ERRATA.md) rules that the table wins.

### N-03 The spread as a bound book

- **Frames:** F008, F020–F023, F047, F054, F058, F238, F240.
- **Today:** Two-page is two columns on one surface: `app/src/lab/LabDesktopPaginator.tsx` (`LabApp.tsx:8540`), column gap `--desktop-gutter: 56px` (`app/src/lab/lab.css:7122`, `:7146`). Each leaf prints a folio (`LabApp.tsx:8519-8520`). There are no running heads, no cloth, no fold shading. A chapter opens on the right only when the previous chapter's ending is carried onto the left (`LabApp.tsx:4096` `openingOnRight`); chapter 1 starts on the left. The page turn is a 190 ms slide and fade (`lab.css:627-650`), driven by a 220 ms state timer (`LabApp.tsx:1050-1061`).
- **Needed:** (a) Cloth board at the edges, fold shading lit from the left, in a plain dark room (rule 5.1; measurements in [`../tokens/measurements.md`](../tokens/measurements.md)). (b) Chapter 1 opens on the right-hand page; its left page is blank, with no running head and no folio (rule 5.3; F020). Every later chapter keeps production's rule: when the reader reads on (by page turn or narration) through a chapter whose last page stands on a left-hand page, the next chapter opens on the facing right-hand page (F240). In every other case it opens on the left-hand page of a new spread and runs on to the right (F047, F054): when the previous chapter ended on a right-hand page, and whenever the reader arrives at the chapter directly (from contents, a link, another device's place, a move by Talk, or by opening the book there). The same holds while the chapter's text is loading. No other page is ever blank. (c) Running heads from the second spread. (d) The page turn is a leaf turning about the fold (M-06), the same with and without audio. (e) "next chapter →" is dropped from a chapter end whose next chapter is on the facing page (rule 8.4).
- **How:** (b) Leave `openingOnRight` (`LabApp.tsx:4096`) as it is for every chapter after the first: it is true only when the previous chapter's ending is carried onto the left page, and that is the rule. Do not make it true for every chapter. Under the switch add one case: on the first page of chapter 1 the left leaf is empty and the chapter starts on the right leaf. Every reader of `openingOnRight` must treat that case as it treats a carried ending (`LabApp.tsx:4099`, `:4112`, `:4383`, `:4408`): they decide which page narration follows and when the last spread is reached. What stands before chapter 1 when the reader comes from the introduction is N-48. (c) Add the head as a positioned line above the text block, outside the measured page, so page breaks do not move. (d) Do not edit `lab.css`. In the `newReader` branch give the page stage (`app/src/lab/LabPassage.tsx:1336`, the element that carries `data-page-turn`) the added class `nr-stage`. In the new CSS write `[data-new-reader="1"] .nr-stage[data-page-turn]` with `animation: none` for the stage itself, and build M-06's leaf turn with new `nr-` keyframes. That rule overrides production's 190 ms slide (`lab.css:627-650`). Keep the `pageTurn` state as the trigger; under the switch its timer (`LabApp.tsx:1050-1061`) lasts as long as M-06. (e) Pass a `facesNext` flag to `LabChapterEnd` (`app/src/lab/LabChapterEnd.tsx:6-51`) from the paginator. Run `app/scripts/check-reader-spread.cjs`, `check-reader-fold.mjs`, `check-chapter-end-leaf.cjs`.

### N-04 Book-wide page numbers

- **Frames:** F020–F023 (folios), F111–F116 (contents rows), F128–F130 (search rows), F134–F138 ("p. 2" on notes), F287–F290 ("1,401").
- **Today:** Production numbers only the page that is open. `labBookPageEstimate()` (`app/src/lab/labPrefs.ts:780`, called at `LabApp.tsx:4282`) estimates the pages before the open chapter as words ÷ measured words per page and counts the pages inside it; `labPageFolio()` (`labPrefs.ts:702`) prints the result on each leaf. Words per page is measured per layout and stored (`labPrefs.ts:611-642`, key `tinct:reader-words-per-page`; `LabApp.tsx:4262-4263` `measuredWordsPerPage`). No other chapter has a page number.
- **Needed:** A page number for the first page of every chapter (contents and search rows), and for any saved note or highlight ("p. 2"). Front matter uses lower-case roman numerals (i, ii, iii). Numbers at or above 1,000 carry a thousands comma.
- **How:** Add one function beside `labBookPageEstimate()` and use its own arithmetic so the contents and the folio always agree. First page of chapter c = `Math.round(wordsBefore(c) / wordsPerPage) + 1`, where `wordsBefore` sums `labChapterWordWeights()` over the earlier chapters, exactly as `labBookPageEstimate()` computes `pagesBefore`. Page of a mark in chapter c = first page of c + `Math.floor(wordsBeforeMark / wordsPerPage)`; when chapter c's text is not in memory, use the first page of c (designer default). `wordsPerPage` is `measuredWordsPerPage` in a paged layout; in the margin reader it is the value stored for the two-page layout on this device, and 300 when none is stored (designer default). The numbers are estimates and move when the window or text size changes: compute them when the panel opens, never store them. Format with production's `labPageFolio()` (`labPrefs.ts:702`), which adds the thousands comma. The row numbers in the pictures ("11", "17", "p. 2", "313") are example figures, not results of this arithmetic: on the state page each is pinned by the fixture (`pagination.chapterPages`, `frontPages`, `markPages`; [`../build/STATE-PAGE.md`](../build/STATE-PAGE.md) § 2, "The display pin"), so a frame never fails because the build's own estimate differs.

### N-05 A narrow desktop window: the spread holds, then the phone layout

- **Frames:** F035 (`new`; re-drawn 17 Dec 2026 as the spread at 1100 × 760).
- **Ruling:** Owner ruling, Anders, 17 Dec 2026: "we should stick with 2 page book until it's small enough we go to mobile style ... a mobile style UI on desktop should retain desktop settings even when small". It replaces the one pane this entry asked for until then (a desktop window 1100 px wide or narrower showed the spread's right-hand page alone).
- **Needed:** A computer's window (`labAppearanceDevice` 'desktop': its main pointer hovers) keeps the two-page spread, at the spread's own formulas, down to 1070 px wide, and reads the phone layout below it, with nothing in between. 1070 px is the narrowest spread whose column holds the phone's measure (338 px at 19 px, 17.8 em) at the spread's 19.5 px: `2 × (347 + 124) + 128` (DECISIONS.md, 17 Dec 2026). In the phone layout the page stands centred at 532 px. The window keeps the device's settings (theme, face, size), and crossing 1070 px is a view change that keeps the paragraph. The stored layout choice is never written by the width. Tablets keep their own panes (N-62).
- **How:** `app/src/lab/labChrome.ts` `NR_SPREAD_MIN_WIDTH` and `labNarrowDesktopWindow()` (read by `labPhoneSurfaceInput`, so every surface test agrees); `newReader/editions/edges/pane.ts` gives a desktop window no pane; `newReader/editions/edges.css` centres the phone page for a hovering pointer. Checks: `app/scripts/check-new-reader-narrow-window.mjs` (every width from 1440 to 500 px and back), `check-new-reader-place-s7b.mjs`, compare F035.

### N-06 The margin reader's top bar fades

- **Frames:** F018, F026, F027. [`../ERRATA.md`](../ERRATA.md) lists F018, which draws the bar lit.
- **Today:** Only the two-page layout dims its header: opacity .32 on `.lab-header-work`, `.lab-header-chapter`, `.lab-header-controls` when `[data-desktop-paging="true"][data-reader-controls="hidden"]` (`lab.css:7318-7327`); `LabApp.tsx:5240-5246` `quietDesktopAfterTurn()` hides the controls after a page turn. In the margin reader `data-reader-controls` is always `desktop` (`LabApp.tsx:7827-7829`).
- **Needed:** In the margin reader the top bar goes quiet while the reader scrolls down or reads, exactly as on the spread: ←, the edition part, ▶, Aa and t go to opacity 0 and stay clickable, and "Book · Chapter" turns dim grey (rule 6.8; values and triggers in M-09). It returns on upward scroll, on pointer movement to the top, on any header focus, and when a panel opens. A phone held sideways quiets its top bar on the same scroll triggers, with production's phone quiet state (opacity .58, M-09), and brings it back on upward scroll or a tap at the top edge.
- **How:** Production already tracks scroll activity in the margin reader: `app/src/lab/sharedReader/useReadingScrollActivity.ts:4`. Under the switch, drive `readerControlsVisible` (`LabApp.tsx:985`) from scroll direction when `continuousReader` is true, and set `data-reader-controls="hidden"` for that layout too (`LabApp.tsx:7827-7829`, in the `newReader` branch). Do not edit `lab.css`. The new header is a new component with `nr-` classes; its quiet state is new scoped CSS (`[data-new-reader="1"] [data-reader-controls="hidden"] .nr-header …`) with M-09's values. Production's opacity .32 rule (`lab.css:7318-7327`) targets `lab-` classes the new header does not carry, so it does not apply. Keep the header lit while keyboard focus is inside it (N-65).

### N-07 Whole-book scroll always; one sheet per chapter; no minimap

- **Frames:** F017–F019, F146, F147.
- **Today:** Whole-book scroll is a setting: `LabApp.tsx:1200` `bookScroll = bookScrollOn && continuousReader && !book.chaptersProvisional`; the switch is the row `lab-v2-book-scroll` (`app/src/lab/LabV2Sheet.tsx:388-391`). With it on the reader is `app/src/lab/sharedReader/BookScrollReader.tsx`, else `ContinuousReader.tsx`. Both draw the left minimap (`BookScrollReader.tsx:901`, `ContinuousReader.tsx:346`, `app/src/lab/sharedReader/SourceMinimap.tsx:22`).
- **Needed:** The margin reader always scrolls through the whole book; there is no setting (rule 6.1). Every chapter starts a new sheet: the paper ends after the chapter-end line, 28 px of room, then a new sheet with its cloth top edge (rule 6.2). No minimap bars (rule 6.9).
- **How:** Under the switch treat `bookScrollOn` as true, hide the `lab-v2-book-scroll` row, and do not render `SourceMinimap`. A book whose chapters are still provisional (`book.chaptersProvisional`) keeps `ContinuousReader`, as today. The sheet break is new scoped CSS on an `nr-sheet` class that the `newReader` branch adds to each chapter block (the elements that carry `data-book-scroll-chapter`, rendered by `BookScrollReader.tsx`). Do not delete the stored preference: with the switch off the old setting must still work.

### N-08 Chapter head and chapter end lines

- **Frames:** F019, F024, F055–F062.
- **Today:** Chapter start: pills or chips "✧ Primer", "✧ Catch me up" (`LabChapterHeading.tsx:114-152`) and, in the margin reader, a start card with "Primer", "Summary", "Quiz me" (`LabApp.tsx:7531-7536`). Chapter end: "Summary", "Quiz me", "Next chapter →" and, signed out, a tinted save-your-place box (`LabChapterEnd.tsx:30-50`; `app/src/lab/LabSavePlaceBox.tsx`). The book title and author stand above chapter 1 on the phone (`LabChapterHeading.tsx:83-98`).
- **Needed:** Head: the line "⁂ primer · summary" on every chapter in every layout, for every reader, first visit included (rules 8.1, 8.2). End: a ⁂ tailpiece over "summary · next chapter →", then for signed-out readers the one line "keep your place on every device · create a free account" (rule 8.3). No quiz (decision 5). Catch me up is only in the t menu (rule 8.6). No chapter head carries the book's title, in any layout; the chapter line has a short tapered rule under it (rules 5.3a, 6.3, 8.1; owner ruling 9 Dec 2026 (owner round 1), item 3). Where production has only a primer or only a summary for a unit, the head line shows that one alone, "⁂ primer" or "⁂ summary" (rule 8.2). On the spread the end line reads "summary" alone when the next chapter is on the facing page (rule 8.4; N-03 (e)).
- **How:** New head and end components under the switch that call production's handlers unchanged: `openChapterNotes('primer', …)` (`LabApp.tsx:6310`), `chapterSummaryRef.current()` (`LabApp.tsx:7534`), `onContinue` and `onDiscuss` (`LabApp.tsx:5164`). The account link is production's save-place link (`/sign-in` with `from=save_place`; `app/src/lab/labCopy.ts:94-97`). "primer" is hidden when the chapter has none (production rule, `useBookPrimerAvailable`).

### N-09 First-visit hint as one line in every layout

- **Frames:** F017, F020, F024, F054.
- **Today:** Margin reader: a margin card (`app/src/lab/marginFirstHint.tsx:9-15`; `LabApp.tsx:7545-7547`). Phone: a line under the Primer pill (`LabChapterHeading.tsx:130` `lab-first-hint-line`). Two-page: nothing (`LabChapterHeading.tsx:83`: `firstVisit` needs the phone). Copy: `app/src/i18n/readerCopy.ts:243-244`.
- **Needed:** One line in the pale AI grey (rule 2.5) in every layout. Margin reader: near the top of the sheet, above the chapter line, with production's desktop wording (rule 6.10; F017). Spread, chapter 1's opening: directly under the "⁂ primer · summary" line, with production's desktop wording (rule 5.3b; F020). Spread, any other page: the quiet line under the book (rule 5.3b; F054). Phone: "hold any passage to highlight or ask", directly under "⁂ primer · summary" (rule 7.8; F024).
- **How:** Keep production's condition and its end: `firstVisit = selectionActions === 'new'` (`LabApp.tsx:886-887`), cleared by `markSelectionActionsUsed` (`app/src/lab/labSelectionActions.ts:43`, key `tinct:selection-actions-used`). Only the place and the phone wording change, with one exception (designer default; `../spec/INTERACTION.md` R-100): a card that a link opened on arrival (R-153, F054) does not call `markSelectionActionsUsed`, so the hint stays under the book while that card shows its answer.

### N-10 Phone foot wording and unit words

- **Frames:** F024, F025, F030, F031, F344, F345.
- **Today:** "3 / 20 of chapter · 11%" and "3 / 1,314 of book · 0%" (`readerCopy.ts:255-258` `foot.*`; `labPrefs.ts:827` `labReaderProgressLabel()`). A tap switches chapter and book (`LabApp.tsx:719-721`; key `tinct:reader-progress-mode`).
- **Needed:** "page 3 of 20 · 11% of chapter" and "page 3 of 1,314 · 0% of book" (rule 7.3). Every phone foot has this form, in every mode and for every kind of book. Only the unit word changes: "scene" when the chapter title contains the word "Scene" (F344, "Act 1, Scene 1"); "act" when the title starts with "Act" and has no "Scene"; "letter" when it starts with "Letter" (F345); otherwise "chapter" (designer default for the test; the words are rule 7.3's). A phone held sideways has no foot (rule 4.4).
- **How:** Add the new strings as new rows of `READER_COPY` (`../build/TESTS.md` § 5) and a unit function beside `labReaderProgressLabel()`. Keep the tap, the stored mode and the measured-page hold (`LabApp.tsx:4296-4316`) as they are.

### N-11 The page while a chapter's text is on its way

- **Frames:** F272.
- **Today:** While a chapter loads, the page is hidden (`lab.css:138-143`, `.lab-page-wrap.is-resolving`); the load and its failure path are at `LabApp.tsx:2480-2510`.
- **Needed:** When the text request has been pending for more than 400 ms (designer default), show the chapter head (number and name come from the contents list, already in memory) and draw the lines as bars: 9 px high, 2 px radius, `rgba(32,26,19,.08)`, full measure, at the text's line spacing; a 71 px square in the same colour stands for the initial with the first three bars beside it; the last bar of each paragraph is 70% wide (designer default; F272 draws 94% and 70%). The bars are replaced by the text with no motion. Folio and foot show as soon as the head does. On the spread the loading chapter opens on the side rule 5.3 gives it. When that is the left-hand page (the reader came from contents, a link or another device's place), the right-hand page carries bars over its whole text block, with no head, so that no page is blank (designer default; F272 draws the head on the right beside a blank page, which is an erratum).
- **How:** A placeholder leaf rendered by the paginator host when `book.paragraphs` is empty and the chapter title is known. No place write while it shows: it is a loading state (PRODUCTION-MAP § 14, rule 4).

### N-12 Full-screen key hint and the command list

- **Frames:** F036.
- **Today:** `f` toggles full screen (`LabApp.tsx:1433` `toggleFullscreen()`); an exit hotspot sits in the corner (`LabApp.tsx:7860-7869`). There is no hint. Production has a list of all commands (`app/src/desktopCommands.ts:27` `openDesktopCommands()`), and no key opens it from the reader.
- **Needed:** On entering full screen, one key hint under the book for 4 s, once per session (designer default). `?` opens production's list of all commands (R-037).
- **How:** Bind `?` to `openDesktopCommands()`; do not build a second list. Keep every production key (R-032; the command table is `LabApp.tsx:7061-7083`).

## 4. Panels (S2)

### N-13 Paper-strip panels; panels that leave the page live

- **Frames:** F111–F116, F141, F142, F146–F156, F161–F164, F168, F169, F171–F174.
- **Today:** Contents is a side panel (`app/src/lab/LabContentsV2.tsx:401-427`); Reading now is a centred dialog (`app/src/lab/LabBookSwitcher.tsx:60-104`); settings are a sheet with a scrim (`app/src/lab/LabV2Sheet.tsx`); the t menu is a layer with a scrim (`LabSuperMenu.tsx:159-225`). Every one dims the page.
- **Needed:** On desktop every header control opens the same way: the panel hangs from the header as one shape with it (rule 9.2), the bar flowing into the panel's sides through curved joins of radius 16px; a panel at the window's edge is flush with it (rule 9.2b; `../tokens/measurements.md` § 2). While any panel is open the whole bar, edge to edge, has the panel's paper colour (rule 9.2a; M-10; F112, F156). One panel at a time; Escape or the trigger closes it and returns focus to the trigger (rule 9.4). These panels put no scrim over the page: Appearance, Advanced and Font (the page stays live at true colour and shows each change at once), and on desktop the chat panel, the Talk panel and catch me up (rule 9.3; F146, F178, F180, F181). Every other panel puts the scrim over the page: contents, reading now, the edition panel, the t menu, Book settings, Audio settings and AI settings; a click on the scrim closes the panel. A click on the page while a panel without a scrim is open does what production does for that panel today: it closes Appearance, Advanced, Font, chat and catch me up; it does not close Talk (R-073). On the phone, panels are bottom cards, except contents (the full page under the top bar) and the t menu (flows from the lit top bar) (rules 7.5, 7.6).
- **How:** One shell component under the switch that takes the trigger's rectangle and a `dimsPage` flag (false for the six panels above); mount production's panel bodies inside it. The shell itself draws the joins of rule 9.2b for every panel it mounts (each `data-testid="nr-panel-join"`), so no panel can be built without them. Panel state stays where it is (`LabApp.tsx:814` `bookSwitcherOpen`, `:946-947`, `:987` `superSheet`). Keep `app/src/lab/useBackCloses.ts` and `useSwipeDownClose.ts` on the phone cards. While any panel is open no place is written (PRODUCTION-MAP § 14, rule 4): keep production's suspension.

### N-14 Contents rows

- **Frames:** F111–F116.
- **Today:** `LabContentsV2.tsx:295-316` rows with a progress pie (`:95-98`) and highlight-count tags; an "Introduction" row that leaves the reader for the library (`:425`; `LabApp.tsx:6491-6504`).
- **Needed:** Top row: the two tabs "Contents" and "Notes & highlights" in the UI face, a search icon, × (rule 10.2). Front matter rows in italic: "Title page" and "Introduction", with roman page numbers; both open inside the reader (rule 10.6). Chapter row: number, title in ink, a small check mark after the title when read, a short ochre dash when the chapter holds marks, a leader, the first page number. Current chapter: a 2 px ink bar, the title underlined, its percentage in place of the page number (rule 10.1). No progress pie, no count tags.
- **How:** Read marks come from production's finished record (`app/src/lab/labPosition.ts:180-205`; [`../build/DATA.md`](../build/DATA.md) § 7). Page numbers: N-04. "Title page" and "Introduction" open the pages of N-48 in place; they do not navigate to the library.

### N-15 Bible contents, one level at a time

- **Frames:** F117–F127.
- **Today:** One nested, scrolling tree with crumbs: `app/src/lab/labContentsTree.ts:13` `contentsTree(chapters, sections, bible)`; crumbs `LabContentsV2.tsx:422`.
- **Needed:** One view at a time, three kinds ([`../spec/INTERACTION.md`](../spec/INTERACTION.md) R-127). The top view lists "Title page", "Introduction", then under each testament heading ("OLD TESTAMENT", "NEW TESTAMENT") that testament's groups as rows; the testament names are headings, not rows. A group's view lists its books. A book's view lists its chapters as rows. Contents opens in the view of the biblical book the reader is in, scrolled to their chapter's row (R-203); it never opens at the top view by itself. A breadcrumb in meta grey with `›` leads up; "Bible" and the testament's crumb open the top view, a group's crumb opens the group's view. On the phone the crumbs before the last print short names (R-204). At the right of the breadcrumb "your place · Psalm 23 ↩", shown while the reader's chapter row is not on screen. Inside a book: the book name, "150 psalms · 18 read", and "other books ∨", which opens the group's book list in place, so any other book is one step away (rule 10.5). A chapter row shows the chapter's first line as its title, cut with "…".
- **How:** Keep `contentsTree()` as the model and render one node's children at a time; the view state is the path of node ids. The first line of each chapter is not in the contents data today. Take it from the chapter text that contents already loads for search (`LabContentsV2.tsx:79`, `:309` `onWarmChapter`): warm the chapters of the book whose view is open, and show a row without a title until its text arrives (designer default). For a psalm the first line is the line after the superscription. Counts ("18 read") come from the finished record.

### N-16 Search inside contents

- **Frames:** F128–F131, F313, F314.
- **Today:** A search overlay inside contents: button `LabContentsV2.tsx:406`, field `:429-431` ("Search book or chats…"), scopes All / Book / Chats `:443`, results `:446-451`, "No matches." `:450`; search function `app/src/lab/labContents.ts:63` `searchContents()`. `Ctrl+F` opens it (`LabApp.tsx:947`).
- **Needed:** The search icon turns the contents top row into the field: ← at the left returns to contents, × closes the whole panel (rule 10.3). Results in two groups, "CHAPTER TITLES" and "IN THE TEXT", each with a count; chapter-title rows carry the page number; after four title rows, "10 more chapters". No result: "No matches for “whael”." and, when a word of the book is within edit distance 1 of the query, " · search for whale". The rows are production's (`searchContents()`): every chapter whose title holds the query, and one passage for each paragraph that holds it, at its first match, in reading order; the count of each group is the length of its list ("14", "779 passages" for "whale" in Moby-Dick's original). The first four title rows show, then "{n} more chapters" (click: show them all). The first three passages show, then "show more · {n} remaining", which adds thirty at a time, production's step (designer default). A passage's excerpt is cut at words (designer default): it starts with the first word that begins at most 69 characters before the match and ends with the last word that ends at most 55 characters after it, with "…" at an end that is not the paragraph's own. This replaces the cut of production's `contentsExcerpt()` (`labContents.ts:51`: 45 characters before the match, 180 in all, cut inside words) for search rows only.
- **How:** `searchContents()` already returns the two lists (`results.chapters`, `results.passages`): group and count them in the view. The suggestion: compare the query with the distinct words of the chapters in memory, edit distance 1, most frequent wins (designer default); no network call. Keep the scopes and `Ctrl+F`.

### N-17 Bible reference search

- **Frames:** F132, F133 (`new`).
- **Today:** `searchContents()` matches chapter titles, passage text and chats. A reference such as "Prov 28" finds nothing; no code parses references.
- **Needed:** When the query reads as a reference, the first group is "GO TO": the matched chapter first, highlighted, with ↵ (Enter opens it), then the chapters either side. The second group lists that chapter's verses ("VERSES IN PROVERBS 28 · 28 verses"). Foot line: "Proverbs · Wisdom & Poetry · Old Testament".
- **How:** A small parser in `app/src/lab/newReader/`: a book name or an unambiguous prefix of at least three letters ("Prov", "Gen", "1 Cor"), then a chapter number, then an optional ":verse". Book names and chapter numbering come from `app/src/data/bibleEditionChapters.ts` (one numbering for every translation) and the sections tree (`labContentsTree.ts:13-25`). Run the parser before `searchContents()` for `bookId === 'bible'` only. Opening the row goes through `goToChapter()` (`LabApp.tsx:5035`).

### N-18 Notes & highlights as a tab

- **Frames:** F134–F140, F311, F312.
- **Today:** An overlay named "Notebook" (`app/src/lab/labSuperMenu.ts:47` `LAB_NOTEBOOK_LABEL`), opened from the header's notebook button (`LabApp.tsx:7996` `lab-header-notebook`) and from the t menu. A flat list, 30 at a time ("Show more · {n} remaining"); filters `LabContentsV2.tsx:31` `NOTEBOOK_FILTERS`; empty lines `:34` `NOTEBOOK_EMPTY`; "Copy all" and "Download" `:432`. Deleting shows a status sentence with "Undo" at the top of the list.
- **Needed:** The second tab of contents, reached only there (rule 10.2). The header's notebook button and the menu's "Notebook" row are removed. Entries are grouped by chapter with a count; each carries its page number. With more than 30 entries the chapters start folded, and an open chapter shows its first two entries, then "{n} more in this chapter", where n is the number of the chapter's entries that are not shown (designer default; F137 draws "18 more"). A "removed · undo" line stands where the removed entry stood; it is not an entry and is not counted. Deleting an entry leaves "removed · undo" in its place in the list for 6 s (F137, F138); on the page the quiet line is "note removed · undo" or "highlight removed · undo" (N-29). Empty states follow their frames (R-133). The All filter with nothing saved: two lines, production's "Nothing saved in this book yet." and under it the hint "select a passage to highlight it, or click the margin to write a note" (F311, F312). The other filters keep production's one line each (`LabContentsV2.tsx:34`): "No highlights saved for this edition.", "No notes saved for this edition.", "No saved conversations." When marks exist only in another edition: "3 highlights and 2 notes were made in the original · 1851 · show them".
- **How:** Group production's rows (`notebookRows`, from `app/src/lab/sharedReader/sharedReaderNotebook.ts`) by `chapterNumber`. The other-edition count comes from `app/src/lab/sharedReader/crossEditionMarks.ts` ([`../build/DATA.md`](../build/DATA.md) § 6). Keep export, filters and the return line ("back to reading", N-53; `LabApp.tsx:982` `notebookReturn`). The undo window is production's `MARGIN_UNDO_MS = 6000` (`LabApp.tsx:335-336`).

### N-19 Offline: greyed books and "your downloaded books"

- **Frames:** F016, F271 (`new`); F145, F270.
- **Today:** Every opened book is saved for offline reading in the background (`app/src/lab/useLabAutoOffline.ts`; cache `tinct-offline-v3`, `app/src/lab/labOfflineBook.ts:20`). Offline, Reading now lists only what it could load and says "Showing books saved on this device." (`LabApp.tsx:2328`). A book whose text is not cached fails with the load error (`LabApp.tsx:8206-8220`). There is no list of downloaded books.
- **Needed:** (a) Reading now, offline: books not saved on this device stay listed, greyed (40% ink), and do not respond. (b) A title page that cannot go on offline shows "offline · this book opens when you’re connected · your downloaded books" (N-50). (c) "your downloaded books" opens Reading now showing only the saved books. (d) In the ribbon, "audio needs a connection · downloaded chapters" opens contents with the chapters that have downloaded audio in ink and the rest greyed.
- **How:** Build the set of saved books by reading the cache named in `labOfflineBook.ts:20` and matching entries with `offlineEditionEntry()` (`:43`); listen for `OFFLINE_BOOK_SAVED_EVENT` (`:25`) to refresh. Use `readOnline()` (`LabApp.tsx:521`) for the offline test, as production does.

### N-20 The t menu

- **Frames:** F155–F160.
- **Today:** `LabSuperMenu.tsx:159-225`. Rows come from `app/src/lab/labSuperMenu.ts:119-141` `labSuperMenuRows()`: on desktop "Chat · Talk", "Catch me up", the settings groups, Profile; the phone list (`:104-113`) adds "Notebook" and "Library". The book reader has no "Summarize" row (`:126-130`). A follow request is a separate first row (`app/src/lab/LabMenuRequest.tsx`) plus a dot on the t (`app/src/lab/LabSuperButton.tsx`). The usage bar is in AI settings only.
- **Needed:** Rows in this order: "⁂ Chat" and "Talk" side by side; "⁂ Catch me up"; Appearance, Book settings, Audio settings, AI settings; Profile. No "Notebook" row on any device, and no "Summarize" row in a book. The phone menu adds "Library" above Profile and has Appearance here, since the phone has no Aa button (rule 7.2). A due follow request shows as a red detail on the Profile row ("1 follow request"); the dot on the t stays. For a signed-in reader with an allowance, the menu's foot shows "AI use", the bar and "Resets {date}".
- **How:** Filter and reorder production's row model; do not fork its handlers. The usage row is `app/src/lab/LabAiUsageBar.tsx` with production's strings (`app/src/lab/labAiAllowance.ts:10-24`).

### N-21 Edition names, difficulty dots, price on the row

- **Frames:** F002, F005, F006, F161–F167.
- **Today:** `readerEditionLabel()` (`app/src/lab/editionDifficulty.ts:132`) gives "Original (1851)" and "Modern English"; a tag "AI-generated" (`readerCopy.ts:88`); difficulty as a word, Easy, Medium or Hard (`editionDifficulty.ts:4`; `:126` `editionDifficulty()`). A Modern English edition that can be bought is a separate row "Tinct Modern English" with its price (`LabApp.tsx:8108-8109`).
- **Needed:** One format everywhere, style · year, in lower case, built from production's registry label: "original · 1851", "butler · 1900". When the registry gives no year, the style stands alone ("original"). The modern edition is "modern english · ai" wherever an edition is labelled (rules 15.6, 15.6a). An uploaded book has no edition part. Difficulty as five dots from production's three levels (rule 15.3). Where production sells an edition for one book, the price stands on that edition's row in the Main version panel (t → Book settings → Main version, F167) and nowhere else; choosing the row leads to production's purchase step (rule 15.6b).
- **How:** A label function under the switch that reads the same registry fields; never change the registry. Dots: [`../build/DATA.md`](../build/DATA.md) § 3 (production's `editionDifficulty()`: Easy 2 dots, Medium 3, Hard 4, of 5; no rating → no difficulty line). Nobody writes new ratings. Display titles ("Moby-Dick"): [`../build/DATA.md`](../build/DATA.md) § 9. The purchase is production's `modernOffer.onBuy`.

### N-22 Voices as rows

- **Frames:** F168–F170, F250, F251.
- **Today:** Audio settings uses two selects: voice (`lab-v2-narration-voice`) and speed (`lab-v2-audio-speed`) (`LabV2Sheet.tsx:284-312`, `:513-521`). Signed out, Orion and Eve need an account (`LabV2Sheet.tsx:80-82`).
- **Needed:** One row per voice ("Helios · male", "Ara · female", "Orion · male", "Eve · female") with a check on the active one. Signed out, Orion and Eve are greyed, read "with an account" at the right and open sign-up. Speed is the speed row of N-42. Owner ruling 9 Dec 2026 (owner round 1): the edition row is one line, "Audiobook" with the edition the narration reads in its plain name ("Original", "Modern English"), in place of "Audiobook version" / "Follow main version"; in its picker the follow choice reads "Same as the text"; there is no foot line (the ribbon's "AI narration" stays).
- **How:** Render the same option list as rows; the change handlers stay. The account path is production's (`LabV2Sheet.tsx:84` `onAccountVoice`, called at `:301`).

## 5. Selecting, marking, notes (S3)

### N-23 Margin note numbers

- **Frames:** F021, F022, F025–F027, F077–F081, F084, F088.
- **Today:** The margin reader shows each saved card as its own margin item with a label and preview (`app/src/lab/sharedReader/SourceMarginRail.tsx:245-309`); there are no numbers. Two-page shows nothing in the margin; a card opens as a placed card (`app/src/lab/sharedReader/desktopCardPlace.ts`). The phone underlines the passage.
- **Needed:** Small printed numbers. Spread: in the outer margin beside the first line of the passage. Margin reader: at the start of each collapsed note in the notes column. Yours gold `#a67c12`, AI pale `#9fb0b6`; the passage carries a thin underline in the same colour (rule 5.5). A number appears at the moment production saves the item (a note, or an AI answer production keeps); an open card that is not saved yet has no number (rule 5.5a; F275, where the open ask card has none). Numbers count from 1 in each chapter, in reading order, yours and the AI's in one sequence (R-108). A click opens the card out of its number (M-14) and closes it back in. Phone upright: no numbers; a tap on the marked text opens the card (rule 7.4). Phone sideways: numbers only, no collapsed text. A highlight that crosses the fold shows its number on both pages.
- **How:** The ordered list exists: `desktopMarginEntries` is built with an `order` of paragraph × 100000 + first word (`LabApp.tsx:7469-7470`). Number that list per chapter after sorting, and pass the number to the rail item and to a new margin element on the spread, positioned from the passage's first-line rectangle (the same rectangle `desktopCardPlace.ts` uses). Use the test ids in [`../build/STATE-PAGE.md`](../build/STATE-PAGE.md) § 6 (`nr-margin-number`, `data-kind`). A number's hit area is 44 px wide and one text line high, centred on the figure, so the areas of numbers on neighbouring lines never overlap. Numbers and marked passages are in the tab order (R-038, R-039). A number moves with its line: mark it `data-compare="anchored"` with `data-anchor` as [`../build/COMPARE.md`](../build/COMPARE.md) says.

### N-24 Several notes on one line

- **Frames:** F082 (`new`).
- **Today:** No such state: the margin reader stacks separate items (`sourceMarginLayout()`, `SourceMarginRail.tsx:71`); two-page has no numbers.
- **Needed:** When two or more notes start on the same line, they share one place in the margin, drawn as the row "Stack mark" of [`../tokens/measurements.md`](../tokens/measurements.md) gives it (measured from F082). A click opens a chooser card titled "{n} notes on this line" with one row per note whose passage starts on that line (number, label, first line); n is the number of rows (R-113; `../ERRATA.md` F082). Choosing a row opens that note's card (R-113).
- **How:** Group the numbered list of N-23 by the top coordinate of the first-line rectangle, rounded to the line height. The chooser is an ordinary card with kind `stack`; it is never saved.

### N-25 The selection bar and the More list

- **Frames:** F063–F068, F070–F072.
- **Today:** Desktop: a dark bar (`app/src/components/reader/SelectionDeskBar.tsx:279-333`; `selectionDeskBar.css`). More rows are built at `SelectionPopup.tsx:464-468`: no Define ("a word is defined by a single click on it"), Share only on a saved highlight (`:467`), "Quiz me" and the people gallery present. A saved highlight's bar has a × to remove and no Simplify. Phone: one row (`app/src/lab/marginPhone/LabPhoneBar.tsx:170-212`), colours only after highlighting, a pop-up More menu.
- **Needed:** Bar: Ask · Explain · Simplify · More, then the highlighter with its colours, then note (rule 11.1), on a paper surface. "More" is the control's accessible name; it is drawn as "···". Where the bar sits, above or below the selection and its horizontal position, is decided by production's placement logic (`app/src/components/reader/deskBarPlace.ts`), which stays as it is; the frames show one possible placement. On desktop the bar of a new selection shows the highlighter icon alone; pressing it highlights in the colour last used (rule 11.4). No Listen button on the bar. More is one fixed list in every layout, for new and saved passages: Evaluate, Counterpoint, Copy, Share as image, Define, Show page (rule 11.2). A row that does not apply is greyed, never removed: Define for more than one word shows the hint "One word at a time". Share as image on a fresh selection saves the highlight first, then opens the share sheet. A saved highlight shows the same bar plus its five colour dots and the word "Remove" (rules 11.4, 11.5; F067). Phone: two rows, actions above, five colour dots and the note icon below; a tap on a dot highlights at once; More is a bottom card (rule 7.10).
- **How:** Build the rows from one constant list under the switch instead of the conditions at `SelectionPopup.tsx:464-468`. Define calls the handler the single click uses (`LabApp.tsx:6851-6854`); a single click on a word still defines it. Share: create the highlight with production's save, then call `onShareHighlight(id)` (`SelectionPopup.tsx:497`). "Show page" is always in the list: where production's `onShowPage` is absent (the book has no printed-page data for the passage) the row is greyed and does nothing (R-092). "Remove" calls the handler behind `lab-dbar-remove` (`SelectionDeskBar.tsx:302`).

### N-26 Two strengths of marker; soft ochre first

- **Frames:** F063, F069, F073–F076, F088, F091.
- **Today:** One strength: the hand-applied stroke of `app/src/lab/careHighlight.ts:66` `careStroke()`, inks `:17` `CARE_INKS`, `:29` `CARE_INKS_NIGHT`. Five colours with gold first (`app/src/types/index.ts:296-298`). A live selection uses the browser's selection colour.
- **Needed:** A thin first pass, about 40% of the full ink, while selecting and while a passage is only being asked about, explained or defined; it fades when the card closes (M-18). The full stroke once the reader highlights (rule 11.3). Five colours, in this order: soft ochre (the default), rose, sage, sky, lavender (rule 11.4). There is no sixth colour and no loud yellow. A passage that has only a note carries the thin gold underline and its number, no marker.
- **How:** Production's stored colour names are `gold`, `rose`, `sage`, `sky`, `lavender` (`app/src/types/index.ts:296`) and do not change. Soft ochre is how the new reader draws `gold`: change only its ink and its label under the switch, so nothing migrates and the old reader still draws the same highlight in its own gold. Draw the first pass with `careStrokeBox()` (`careHighlight.ts:104`) at reduced alpha on a transient range that is never written to `tinct-lab-highlights`. Ink values: [`../tokens/tokens.css`](../tokens/tokens.css).

### N-27 Define and people cards: never saved, the same on every device

- **Frames:** F091–F093.
- **Today:** A single click on a word opens a define card (`LabApp.tsx:6851-6854`). The phone sheet can save it as a card: `LabApp.tsx:8993` `ask.saveCard({ … kind: 'define' … })`, and a saved define renders at `:9048-9050`.
- **Needed:** A define card has no heading. It starts with the word, gives the sense this passage uses first (marked "here"), other senses below, then the ask field. It closes with × only and is never saved: no number, no underline, no entry in notes & highlights (rules 11.8, 11.9; R-120). The same on desktop and phone. A people card is production's character card for one person. It opens exactly as production opens it today: the reader selects a character's name (`LabApp.tsx:4686`). It is styled exactly like the define card: no heading, it starts with the name, × only, never saved. No frame draws one. The gallery of everyone ("People so far"), the link to it inside the card and its entry in More are removed (rule 11.8a; R-119).
- **How:** Under the switch do not offer the save at `LabApp.tsx:8993`. Define cards saved before the switch stay in the reader's history; do not delete stored data: leave them out of the numbered list and out of the Notes & highlights tab (designer default).

### N-28 The note card

- **Frames:** F077, F078, F081, F083, F084.
- **Today:** The note editor is `app/src/lab/notes/NoteField.tsx:25-75` with its B / I / • row; the card body is at `LabApp.tsx:7214-7229`; the margin item has a grip, minimise and delete (`SourceMarginRail.tsx:277-309`). The card label is "Note" (`readerCopy.ts:164-206`).
- **Needed:** The label "your note". Production's tools kept. "⁂ ask" at the right of the format row opens the Ask card on the note's passage with the note text as context. A long note's text is capped at 250 px high; the text scrolls inside under a 45 px fade and the format row stays fixed. A note closed empty leaves nothing behind (production rule, `LabApp.tsx:6617`).
- **How:** "⁂ ask" calls the ask path of N-31 with the note's passage and prefixes the note text to the request context; it does not put the note in the question field.

### N-29 "note removed · undo" in every layout

- **Frames:** F085–F087, F137.
- **Today:** `LabApp.tsx:9039`: a pill "Deleted. Undo", only when `continuousReader && marginUndo`. `:9040` shows the undo notice text (`app/src/lab/labHighlightUndo.ts:47-55`). Window 6000 ms (`LabApp.tsx:335-336`).
- **Needed:** The quiet line "note removed · undo" or "highlight removed · undo" for 6000 ms in every layout (rule 11.6, M-27). On the phone it replaces the foot while it stands. `Ctrl+Z` does the same as "undo" (production, `app/src/lab/labChrome.ts:1154`).
- **How:** Drop the `continuousReader` condition under the switch and render through the quiet-line slot of N-53. An undo line has the highest priority among quiet lines (R-154).

## 6. AI (S4)

### N-30 Where each AI answer appears

- **Frames:** F055–F057, F059, F060, F062, F088–F090, F094–F096.
- **Today:** Margin reader: Ask, Explain and the other passage actions are margin cards (`LabApp.tsx:7456`; `SourceMarginRail.tsx:245-309`); primer and summary are margin cards or a sheet (`LabApp.tsx:6310` `openChapterNotes()`, `:997-998`; `app/src/lab/LabChapterNotesSheet.tsx`); catch me up is a margin card (`LabApp.tsx:999`, `:7443`). Two-page: a placed card (`app/src/lab/sharedReader/LabDesktopCard.tsx:67-74`, `desktopCardPlace.ts`). Phone: a bottom card (`app/src/lab/marginPhone/LabPhoneCard.tsx`).
- **Needed:** Margin reader: every passage action, primer, summary and catch me up land in the margin beside their passage or line (rule 6.6); when two notes would overlap, the lower one sits 8 px below the one above and returns to its own height when there is room (rule 6.5; R-044). Spread, one pane and tablet upright: the card opens directly under the selected line, inside the page pair, and above the line when it would otherwise pass the page's foot (rule 5.6; F088 draws the card above). A saved card opens out of its number; a card with nothing saved yet has no number and grows from the selection (rule 5.5a; M-14). The text never moves; the rest of the spread fades to opacity .78 while a card is open (rule 5.6, M-15). Phone: a bottom card that leaves the passage visible. The label is the action's name in lower-case small caps ("explain", "⁂ primer", "⁂ summary"). Evaluate lists its sources under the answer as "source · {title}" links.
- **How:** Keep `ResponseCard` (`LabApp.tsx:7195`) as the one body for all three placements; change the shell and the placement only. A header panel must never be used for a passage action in the margin reader.

### N-31 Ask opens a card

- **Frames:** F102–F110.
- **Today:** Ask turns the dark selection bar into a field in place (`SelectionDeskBar.tsx:351-360`, `data-ask-open`); the answer then opens a card.
- **Needed:** Ask opens a card at the passage at once: label "ask", ×, the passage quoted in italics on one line, then the field "Ask about this passage…" with microphone, talk and send (rule 11.10). After sending, the label is "⁂ ask", the question stands in italic grey above the answer, and the field reads "Ask a follow-up". Waiting is three pulsing dots (M-28); text streams in with a caret (M-29).
- **How:** Open the card with kind `ask` before any request, with an empty thread; send through production's ask path (`app/src/lab/useLabAsk.ts:179`). The placeholders are production's strings (`readerCopy.ts:137`, `:182`). A guest's typed question must survive the limit (N-34).

### N-32 Chat as a panel from the t

- **Frames:** F178, F179, F183, F184, F188, F189, F193–F197, F315.
- **Today:** `LabAskPane.tsx:602` `lab-ask-pane`: a movable, resizable companion pane on desktop (`:606` resizer), a tall sheet on the phone. One thread per book, synced (`app/src/lab/labChatHistory.ts`).
- **Needed:** A paper panel hanging from the t, 440 px wide when it opens, head "⁂ chat" with – and ×; it does not move and it does not dim the page. It is as short as its content and grows down to the foot of the window at most. In the margin reader it sits over the notes column. On the spread it overlaps the right page; the book does not move or shrink. Phone: a bottom card shorter than production's, leaving the passage visible (rule 7.9). No chat pill and no chat button on the page. An empty thread is the head and the field only: no greeting, no suggestions.
- **How:** Mount production's thread and composer in the panel shell of N-13, with no scrim (rule 9.3), and drop the drag handle under the switch. A click on the page closes the panel and does nothing else, as production's companion closes on a press outside it (`LabAskPane.tsx:152-161`). Keep production's resizer (`lab-ask-resizer`, `LabAskPane.tsx:606`): the reader may make the panel wider or narrower, and it stays hung from the t. Keep "{n} earlier messages" (`LabAskPane.tsx:633`), the chapter dividers, dictation and the composer placeholder (`LabApp.tsx:7174`). Chat history stays per book with `bookId` on every message (PRODUCTION-MAP § 14, rule 12).

### N-33 Catch me up as a timeline

- **Frames:** F181, F182, F186, F187, F191, F192.
- **Today:** `app/src/lab/LabCatchUpSheet.tsx:204-266`: entries, fold, a "you are here" marker, and separate Chat and Talk buttons.
- **Needed:** A timeline: one entry per finished chapter (grey dot on a hairline rail, "chapter 1 · loomings", one or two sentences), a last entry with an open ring and "you are here". Earlier chapters fold to one line; the latest finished chapter shows in full. The foot is the ask field "Ask a follow-up" with microphone, talk and send, in place of the Chat and Talk buttons. Margin reader: a margin card level with the reader's place. Spread: a header panel like chat; it puts no scrim over the page (rule 9.3; F186, F187), and a click on the page closes it and does nothing else. Phone: a bottom card.
- **How:** Restyle production's entries (`lab-catch-up-entry`, `-fold`, `-here`). The field sends through the same follow-up path the card's Chat button uses today.

### N-34 The guest limit keeps the question

- **Frames:** F275–F278.
- **Today:** A guest has 10 AI actions per device (`labAccountPrompt.ts:28-35`; key `tinct:lab-ai-actions`). The eleventh opens a separate sheet with a filled button and "Not now" (`app/src/lab/LabAccountPrompt.tsx:24-73`; strings `labCopy.ts:77-86`). The typed question is lost.
- **Needed:** The eleventh action shows the account prompt in the quiet form of rule 12.2, in the card or chat where the reader asked. The card stays open with the typed question still in the field, and under the field stands one italic line, "Create a free account to keep using AI. Your question is kept.", then the links "create one" and "sign in" (rule 12.3). After sign-in the question is sent. No "not now", no filled button, no Premium wording.
- **How:** Keep `gateLabAiAction()` as the test. On refusal, render the line in the open card instead of setting `accountPrompt` (`LabApp.tsx:1260`). Store the kept question in `sessionStorage` under a key that starts with `tinct:` and includes the card's id (designer default), send it once after the return from `labSignInHref` (`app/src/lab/signInEntry.ts`), then delete the key.

### N-35 The allowance row and top-ups where the reader is asking

- **Frames:** F158, F281–F286.
- **Today:** The usage bar and its strings exist (`labAiAllowance.ts:10-24` `AI_USAGE_COPY`; `LabAiUsageBar.tsx`) but show only in AI settings (`app/src/lab/LabAiSettings.tsx:26-40`). A refused request answers "Not enough AI credits for this request. Top up to continue." (`app/src/lab/labCompanion.ts:300`) or "Your AI chat balance is empty. Top up to continue." (`labCopy.ts:68`).
- **Needed:** Running low: one row above the ask field in any AI card and in chat: "AI use", the bar, "Running low. Resets 1 January". Used up: the row with the full bar, the line "AI features are paused until 1 January. Reading and listening carry on.", then "top up" with the "$5" and "$10" pills (rule 12.4). The row is absent above the low level.
- **How:** Use production's own test for "low" and "used up" (the state in which AI settings shows `AI_USAGE_COPY.low` and `usedUpUntil`) and production's top-up checkout (`topUpAction`, `topUpMoreAction`; failure string `topUpFailed`, `labAiAllowance.ts:23`). No amounts are shown ([`../build/DATA.md`](../build/DATA.md) § 8). Enforcement stays in the Worker.

### N-36 "Kept on this device only"

- **Frames:** F255.
- **Today:** A card is written to the device first, then to the account (`useLabAsk.ts:438-460` `storeCardHistory()`). Only a failed device save tells the reader: "This card could not be saved on this device. Copy it before leaving the reader." (`useLabAsk.ts:456`). A failed account write is silent.
- **Needed:** When the account write fails, the card stays and says under the answer: "Kept on this device only: it could not be saved to your account." with "retry saving" and "copy" (R-116). Success removes the line.
- **How:** Surface the rejection of the account commit in `storeCardHistory()` as a per-card flag. "retry saving" repeats the same versioned write (`commit_user_data` with the expected revision; PRODUCTION-MAP § 14, rule 9); on a conflict adopt the server's value, as production does.

### N-37 Offline lines for AI

- **Frames:** F268, F269.
- **Today:** Strings exist for some cases (`labCopy.ts:71` `askUnavailable`, `:74` `offlineCast`); the check runs before a turn is sent (`useLabAsk.ts`).
- **Needed:** Offline, an AI action opens its card with one italic grey line and nothing else: "Explain needs a connection. You can keep reading." (the action's name changes). No field and no retry. In chat the earlier thread stays readable, the field is disabled at 50% opacity, and the line "Chat needs a connection. You can keep reading." stands under it.
- **How:** Test with `readOnline()` when the card opens. The next press of the action after the connection returns opens the normal card.

### N-38 Talk: panel, bottom card, minimised tab, disclosure

- **Frames:** F180, F185, F190, F198–F202, F204–F208, F258–F261, F279, F280.
- **Today:** Desktop: a movable panel (`app/src/lab/LabVoiceDesktop.tsx:87-170` `LabVoiceDesktopPanel`) and, minimised, a floating draggable pill (`:172-243` `LabVoicePill`). Phone: a full-screen call (`app/src/lab/LabVoiceCall.tsx:114-140`). Status words: `app/src/lab/labVoiceCall.ts:19-51` `LAB_CALL_COPY`; "Connecting to AI…" is also the AI disclosure (`labVoiceCall.ts:32`). A refused microphone gives one sentence (`app/src/voice/microphoneRequest.ts:24-31`). A guest gets one two-minute call a day (`labAccountPrompt.ts:139-151`), then the account sheet.
- **Needed:** Desktop: a paper panel hanging from the t, 360 px wide, head "⁂ talk" with –; the call ends with the red "End" disc. The panel puts no scrim over the page (rule 9.3; F180, F185, F198). A click on the page does not close it: the reader can still select text and the call goes on, as in production (`LabVoiceDesktop.tsx:87-170` has no close on an outside press). The round Reconnect, End and mute buttons are controls of a call and are built as drawn (rule 12.2). Phone: a bottom card with ×, not a full-screen call. Minimised: a tab 230 px wide joined to the header ("⁂ talk · {status}", ▾ reopens, × ends); on the phone a 40 px strip under the top bar with "open" and "end". Connecting adds the line "you are talking with an AI voice" for the first 4 s (designer default). Disconnected: the heading is production's "Disconnected", then "Reconnect" and "End". Microphone blocked: the heading "Microphone access is blocked", production's instruction under it, and "Close". Guest limit: the panel stays and reads "That was today’s two minutes of Talk", then "create a free account to keep talking".
- **How:** Keep the session controller and every status (`app/src/voice/GrokVoiceSessionController.ts`); change the shells only. Production's "Connecting to AI…" stays as the status word: the new line is in addition, so the disclosure the product relies on is never removed.

### N-39 Talk moves the book, with undo

- **Frames:** F203 (`new`).
- **Today:** The voice has seven tools (`app/src/voice/tinctTools.ts:93-180`): `get_reading_history`, `open_tinct_view`, `set_tinct_theme`, `set_reader_font_size`, `set_audiobook_speed`, `get_tinct_info`, `undo_last_tinct_action`. None changes chapter or page. Undo is by voice only (`app/src/lab/labVoiceControls.ts:33`).
- **Needed:** The reader can say "next chapter", "previous chapter" or name a chapter. The panel shows the last two transcript lines and the quiet line "moved to chapter 2 · undo". "undo" returns to the place before the move.
- **How:** Add one tool, `go_to_chapter` with `{ chapter }` (a number, or "next" / "previous"), to `TINCT_VOICE_TOOLS`, and handle it in the adapter in `labVoiceControls.ts`, recording the place before the move on the adapter's existing undo stack so that `undo_last_tinct_action` and the visible "undo" do the same thing. Move through `goToChapter()` (`LabApp.tsx:5035`), the path the contents list uses, so the position rules treat it as the reader's own move. Validate the chapter against the book's real chapters before moving. The tool list is sent to the voice provider: update the tool-count assertions in the voice tests and run `app/scripts/check-grok-reader.mjs`.

### N-40 Dictation status inside the field

- **Frames:** F209–F212.
- **Today:** Status lines above the composer ("Listening — tap stop to finish", "Writing down what you said…", `LabAskPane.tsx:470-473`); limit 60 s (`app/src/lab/useLabDictation.ts:30-41`).
- **Needed:** The status shows inside the field in place of the placeholder. While recording, the microphone icon becomes a red rounded square (stop). While transcribing, the field is read-only and the icons are at 40% ink. An error is one small italic grey line under the field and leaves when the reader types or taps the microphone.
- **How:** Same hook, same strings (`DICTATION_COPY`); move where they render.

## 7. Audio (S5)

### N-41 The audio ribbon with printed chapter time

- **Frames:** F213–F227.
- **Today:** Desktop: a dock (`LabApp.tsx:8733-8765` `lab-desktop-audio-dock`) with speed, back 15 s, play/pause, forward 30 s, the title, "{edition} · AI narration", a chapter slider, Talk, dismiss. Phone: a bar (`LabApp.tsx:8782-8830`) with pause, back 15 s, speed, forward 15 s, Talk. The chapter time exists only as the slider (decision 2).
- **Needed:** One cloth ribbon joined to the foot of the sheet (margin reader) or of the book (spread), full width on the phone. Left to right: skip back, the play/pause disc, skip forward; "AI NARRATION · {CHAPTER NAME}"; the scrubber; "2:28 / 14:12"; the speed pill; the audio-settings icon. Skips are equal: 30 s each way on desktop, 15 s each way on the phone (rule 13.1). No Talk icon and no dismiss × on the ribbon; the settings icon is not the talk glyph (rule 13.3). Words already spoken turn grey `#6a6256`, word by word (rule 13.5, M-21, M-22). Loading: a spinner ring on the disc and the word "cancel" right of the transport (F219, F221, F223); "cancel" stops the loading, as production's Cancel does (`LabApp.tsx:8632`).
- **How:** Time text: `format(listen.chapterTime) + ' / ' + format(listen.chapterDuration)`, with "~" before the total while `listen.chapterDurationEstimated` is true, by the rules of [`../build/DATA.md`](../build/DATA.md) § 4. The scrubber keeps `listen.seekChapter()` (`useLabListen.ts:2508`) and the slider's `aria-valuetext`. The desktop back skip changes from 15 s to 30 s (`LabApp.tsx:8757-8758` holds the two amounts for the keys). The spoken word and trail keep production's classes (`lab.css:371-416`, `.is-spoken`); set their colours in the new scoped CSS from the tokens, on an added `nr-` class. Do not edit `lab.css`. The ribbon shows under production's conditions (`LabApp.tsx:3942-3955` `desktopAudioBarActive`, `audioBarActive`). Listening is reading: the place must keep following the voice (`app/src/lab/labListenPlace.ts`); run `app/scripts/check-listen-keeps-place.mjs`.

### N-42 The speed tray

- **Frames:** F168–F170, F228–F232.
- **Today:** A popover with one row, "Slower" and "Faster" (`LabAudioSpeedPopover.tsx:28-33`), stepping 0.25 between 0.5 and 3 (`:4-12`). Audio settings has a select.
- **Needed:** One control everywhere, ribbon, Audio settings and phone. Owner ruling 9 Dec 2026 (owner round 1) (rule 13.2 as amended, R-137, M-24): one row, "Speed" and the chosen speed in a soft pill with its neighbours peeking either side (0.75× [1×] 1.25×); tap a neighbour to step, swipe to scrub through the eleven speeds, arrow keys step. In the ribbon it is the whole tray, a tab of the cloth on the ribbon's top edge over the speed pill. Each step applies at once and the tray stays; Escape, a click outside or the pill closes it.
- **How:** Generate the rows from `AUDIO_SPEED_MIN`, `AUDIO_SPEED_MAX` and `AUDIO_SPEED_STEP`, so every stored speed has a row. Set through `listen.setSpeed`, which clamps to the same range (R-137).

### N-43 The header ▶ becomes ■

- **Frames:** F213, F215, F216, F218, F219, F220, F223–F228 and F230–F232 draw ■. F233–F236 and F243–F246 draw ‖ there, which is an erratum ([`../ERRATA.md`](../ERRATA.md)). The spread's audio frames draw the header quiet, so none shows ■ on the spread; the same square is built there.
- **Today:** The header play button starts narration, and while it loads the same handler cancels (`LabApp.tsx:5602` `handleHeaderListen`). The dock has its own pause and a dismiss.
- **Needed:** While the ribbon is up the header ▶ is ■: a filled square as wide as the ▶ glyph, in the same colour and place (rule 13.4; sizes in [`../tokens/measurements.md`](../tokens/measurements.md), row "Header: stop ■"). It stops narration and closes the ribbon. There is one pause, on the ribbon. ▶ starts narration where production starts it today (rule 13.7). At the end of the book the header shows ▶ while the ribbon is still up (N-46).
- **How:** ■ calls the handler behind the dock's dismiss. The ribbon also leaves when the reader turns the page while narration is paused, as production's paused transport does (`LabApp.tsx:5240-5246`).

### N-44 "back to the voice" in the ribbon; no play button beside paragraphs

- **Frames:** F233, F234.
- **Today:** When the view has rested off the voice for 500 ms (`LabApp.tsx:325`), two floating pills appear: "Back to the voice" and "Listen from here" (`LabApp.tsx:5613-5690`, `:8668-8673`). A ▶ beside a paragraph offers listening from there (`app/src/lab/LabParagraphListen.tsx`; `LabApp.tsx:8618`).
- **Needed:** One link inside the ribbon, "back to the voice", with an arrow that points to where the voice is (↓ below the view, ↑ above); it takes the place of the label, scrubber and time while it shows. No "Listen from here" pill and no ▶ beside paragraphs (rule 13.6). The voice moves when the reader clicks a word while it plays.
- **How:** Keep the 500 ms rule and the `backToVoice` action. Do not render `LabParagraphListen` under the switch. The word click is production's `seekAudioToWord` (`LabApp.tsx:3121`).

### N-45 The two-second rest at a chapter's end

- **Frames:** F235, F240, F245 (`new`); F236, F241, F246.
- **Today:** No rest. "The chapter boundary is a clip boundary like any other" (`useLabListen.ts:976`): the next chapter's opening clips are appended to the buffer (`:977`, `:1251`, `nextChapterAudio` `:227`), and the reader follows into the next chapter (`LabApp.tsx:5168-5186`). The next chapter's title is already read aloud (`useLabListen.ts:216` `titleClip`).
- **Needed:** After the last word of a chapter the voice rests 2000 ms, then reads the next chapter's number and name and carries on (rule 13.8, M-25). During the rest the scrubber is full, the time reads total / total, and the whole chapter is in the trail colour. Then the label, scrubber and time change to the new chapter. On the spread the move uses the ordinary page turn.
- **How:** Insert the rest in the engine, not in the view: when the clip that ends is the last of its chapter and a next chapter exists, wait 2000 ms before the first clip of the next chapter starts. During the rest the state is still playing: do not show the paused transport, and do not count the rest toward a guest's five minutes (`app/src/lab/useLabListenTrial.ts:25-93`) (designer default). Pause during the rest cancels the timer; Play then starts the next chapter at once. Run `app/src/lab/useLabListen.chapterHandoff.test.tsx` and `app/scripts/check-narration-gaps.mjs`; the gap script must learn the one allowed gap.

### N-46 The ribbon at the end of the book

- **Frames:** F237, F242, F247 (`new`).
- **Today:** At the last clip of the last chapter narration stops; the paused transport stays.
- **Needed:** When the last word of the book has been read, the ribbon becomes: the play disc (▶), "THE END · {BOOK TITLE}", "↺ REPLAY", "BACK TO THE LIBRARY", the speed pill and the settings icon. No scrubber and no time. The words are "back to the library"; the frames' "back to library" is an erratum ([`../ERRATA.md`](../ERRATA.md)). "Replay" starts the last chapter again from its first word. "Back to the library" leaves the reader. The header control is ▶ again, and pressing it does what "replay" does. This ribbon leaves when the reader turns back a page, opens another chapter or leaves the book (rule 13.4a). On the spread, a page turn forward after the end shows THE END page (N-54) and the ribbon stays.
- **How:** The state is: playback ended and `nextChapterAudio()` returns null. "Back to the library" goes where the header's back link goes (`readerCopy.ts:110` `top.backToLibrary`); the ribbon's wording is new.

### N-47 Guest limit and narration errors in the ribbon

- **Frames:** F248, F249, F262–F267, F270.
- **Today:** Guest: five minutes a day; at the limit the sentence finishes, the audio pauses and the account sheet opens (`useLabListenTrial.ts:25-93`; `app/src/lab/labListenTrial.ts:14`). Errors: an inline row over the page (`LabApp.tsx:8634-8642` `lab-narration-error`). The row's visible text is short: "Daily narration limit reached." (`:8637`), "Passage changed. Reload to play." (`:8638`), "Audio couldn’t start." (`:8640`), with a "Retry" button (`:8641`). The row's `title` and `aria-label` carry the full message; for the daily limit that message is "The narration budget for today is used up. You can keep reading." (`app/src/lab/labNarration.ts:312`). Stalled: "Audio stopped loading. Tap Retry to resume." (`useLabListen.ts:2054`). No audio: `lab-audio-unavailable` (`LabApp.tsx:8911-8914`).
- **Needed:** One line in the ribbon in place of the label, scrubber and time; the ribbon, the trail and the speed pill stay (rule 13.9). The line is set in the ribbon's label style. It carries at most one link, and only one that does something. There is no "keep reading" link. The exact strings per frame are in [`STATES.md`](STATES.md); this table is the rule behind them.

| Case (production reason) | Line | Link |
|---|---|---|
| Guest's five minutes used | "5 free minutes used today · create a free account" | "create a free account" |
| Daily limit (`budget_exhausted`) | "daily narration limit reached" (production's visible words, `LabApp.tsx:8637`), the same on the phone. The line's accessible name is production's full sentence (`app/src/lab/labNarration.ts:312`). The frame's " · keep reading" is an erratum | none |
| Text changed (`text_mismatch`) | "passage changed · reload to play" | "reload to play" |
| Could not start (any other reason) | "audio couldn’t start · retry" | "retry" |
| Stalled (`stalled`) | "audio stopped loading · retry" | "retry" |
| No audio for the chapter | "no audio for this chapter yet" | none |
| No audio for the edition | "no audio for this edition yet · listen to the original" | "listen to the original" |
| Offline | "audio needs a connection · downloaded chapters" | "downloaded chapters" (N-19 (d)) |

  No account sheet as the first thing, no Premium wording.
- **How:** Map production's error reasons (`budget_exhausted`, `text_mismatch`, `stalled`, any other) to the lines; the actions call production's retry (`listen.retryNarration`) and reload. "reload to play" saves the place before reloading. "listen to the original" is production's edition switch (N-55), which keeps the place, followed by Play. A line with no link leaves after 6 s or on the next tap on the page (designer default).

## 8. Opening, returning, the end (S6)

### N-48 Title page and introduction inside the reader

- **Frames:** F002, F004–F012 (`new`).
- **Today:** They are in the library, not the reader: a cover opens into an Introduction overlay (`app/public/lab/library_2/app.js:406` `openBook()`, `:450` `renderIntro()`, `:421` `renderOpening()`, `:441` `renderSlipEdition()`, `:419-430` `primerRow()`), with "Begin reading →". Data: `app/public/lab/library_2/intro-data/<book>.json`, `primer-data/<book>.en.json`, `author-images.json`. In the reader, the contents "Introduction" row leaves for the library (`LabContentsV2.tsx:425`), and the whole-book primer is a sheet (`app/src/lab/LabBookPrimerSheet.tsx:23`).
- **Needed:** Real pages inside the reader, full screen: no top bar, no ▶, no t, no chapter pill; a quiet ← in the page corner returns to the library (rule 15.2). One sequence: author in spaced capitals, title, subtitle, the edition pills "original · 1851" and "modern english · ai", "difficulty ●●○○○", the opening line in the chosen edition, the author block (portrait 56 x 70 px, 48 x 60 px on the phone, name and years, short note, under a small "the author" label), then "INTRODUCTION" and its text: opening, Structure, People & ideas (rules 15.3–15.5). Where each part comes from is the table under this item. Introduction pages carry the running head "introduction" and roman folios. Desktop: the cover art in a 1 px paper frame on the left page, the title page on the right. The way forward is the page turn only: no "begin reading", no "skip", no "add to shelf". Chapter 1 always opens on a right-hand page (rule 5.3). Its left page is blank, with no running head and no folio, whenever the reader arrives at chapter 1 directly (contents, returning, a link) and whenever the introduction's text ends on a right-hand page (F008 with its erratum in [`../ERRATA.md`](../ERRATA.md)). When the introduction's text ends on a left-hand page and the reader turns the page from it, chapter 1 opens on the right-hand page facing it, and no second empty page is inserted (designer default: rule 5.3 does not name this case). Choosing a pill sets the reading edition; pointing at a pill shows that edition's dots. Danish never appears.
- **Data:** nothing is written for these pages; every part is read from production.

| Part | Source | When absent |
|---|---|---|
| Left page art (desktop) | Production's cover image for the book: `coverArtSrc(bookId)` (`app/public/lab/book-cover.js`), the file `/covers/v2/<bookId>.webp` the library shows | No art: the left page is plain paper. (Every "when absent" cell of this table is a designer default) |
| Author in spaced capitals | `author.name` in `app/public/lab/library_2/intro-data/<bookId>.json` | Line omitted |
| Title and subtitle | [`../build/DATA.md`](../build/DATA.md) § 9 | No subtitle → no subtitle line |
| Edition pills | The book's editions, named by N-21 | One edition → one pill |
| Difficulty dots | Production's `editionDifficulty(bookId, edition)`: Easy 2 dots, Medium 3, Hard 4, of 5 ([`../build/DATA.md`](../build/DATA.md) § 3) | No rating → no difficulty line. Nobody writes new ratings |
| Opening line | The first words of chapter 1 in the chosen edition, cut at the last whole word within 100 characters, followed by "…", in quotation marks (rule 15.3). It changes with the chosen pill | Chapter 1's text not loaded yet → no line until it is |
| Author block | `author.name`, `author.years`, `author.biography` in the same intro-data file; the portrait from `app/public/lab/library_2/author-images.json` | No portrait → the block without one; no `author` → no block |
| Introduction | `opening`, then `structure` under the head "STRUCTURE", then `people` under the head "PEOPLE & IDEAS", from `app/public/lab/library_2/primer-data/<bookId>.en.json` (rule 15.5). The file's other fields (`context`, `notice`) are not shown here | No primer-data file → no introduction: the page turn from the title page opens chapter 1 |

- **How:** Fetch the same two JSON files the library uses; the reader already builds the primer address (`LabBookPrimerSheet.tsx:24` `bookPrimerUrl()`). Paginate the front matter with the existing paginators as a pseudo-chapter that sits before chapter 1 and has no chapter number. It is never a saved place: no place write while the title page or introduction is in front (R-048), and the first place written is chapter 1 after the reader turns into it. The pill writes `prefs.primaryEdition` through `updatePrefs` (`LabApp.tsx:856`). New anonymous readers start on Modern English, as production. A reader reaches these pages in two ways only: the first opening of a book (N-49), and the contents rows (N-14). The top bar returns on the first page turn inside chapter 1 (designer default).

### N-49 The opening motion

- **Frames:** F001, F003.
- **Today:** In the library the cover turns open, then the book zooms into the Introduction overlay (`app.js:406`; helpers `app/public/lab/library_2/motion.js`).
- **Needed:** The cover lifts off the shelf and becomes the closed book, then its front board opens in place onto the landing: on the spread the title page (no cover) facing chapter 1's first page, on the phone chapter 1's first page (rules 15.1–15.3; owner ruling 9 Dec 2026 (owner round 1), item 11, option A). One continuous motion that rests on nothing but the closed book, and only while the reader is not ready yet (rule 15.1a). Timings: M-01 (spread layouts) and M-02 (phone and one pane). Where the cover cannot open truly, (c) settle (M-01). Reduced motion: a 200 ms cross-fade; e-ink: none.
- **How (as built):** The library draws none of it (`app/public/lab/library_2/app.js` `openNewReaderBook`, the one change allowed in the library's code, rule 1.2a): at the tap it stops its scene, writes the hand-off `tinct:opening` (the cover's rectangle, its file and ground, the theme) beside `tinct:lab-reader-handoff`'s `firstOpening`, and navigates at once with a cross-document view transition; on hover it prefetches the reader's page and the title page's files. The reader's head script (`readerBootEntry.ts`) writes the opening's own script into the page only when that hand-off is there (`readerOpeningEntry.ts`, `newReader/opening/openingRun.ts`); it draws the motion over the reader before the app runs, with the library's picture fading on top, and swings when LabApp says the landing is laid out (`newReader/opening/openingBridge.ts`). Nothing is written as a place until the first turn from the landing (R-048). A book already begun never runs this (decision 6).

### N-50 Quiet lines on the title page

- **Frames:** F014–F016, F271 (`new`); F013.
- **Today:** The whole-book Primer and Summary are on chapter 1's start card ("Before you start", `LabApp.tsx:7551-7558`) and the phone's book pill. Account prompts are the save-place box at a chapter end and "Welcome back" (`LabSavePlaceBox.tsx:205-225`). Offline, a book that is not cached fails to load.
- **Needed:** On the title page: (a) the whole-book line with "primer" and "summary", which open the same cards as today; (b) for signed-out readers, one line with the link "create one", no dismiss control, absent when signed in; (c) offline with the book not cached: "offline · this book opens when you’re connected · your downloaded books", "introduction" dimmed to 40% ink. Offline, a page turn opens the next page when its text is stored on the device; when it is not, the reader shows the loading page of N-11 (F272) and then the failure page of N-64 (F273). The title page has no header and no foot line offline either (rule 15.2). Order when several apply: whole-book line, then account line; the offline line takes the account line's place (designer default).
- **How:** (a) calls production's `openDesktopBookCard()` (`LabApp.tsx:6871`) on desktop and `openBookAction()` (`LabApp.tsx:6864`) on the phone; hide "primer" when `useBookPrimerAvailable` is false. (b) links to `/sign-in` with `from=save_place`, as the save-place link does. (c) see N-19.

### N-51 "finding your place…"

- **Frames:** F037–F041.
- **Today:** While the place resolves (`LabApp.tsx:2109` `initialResolving`: the device record is read and the account awaited for at most 3000 ms, `labPosition.ts:46`), the page is hidden (`lab.css:141`).
- **Needed:** A book already begun opens directly at the reader's place (rule 15.7). While resolving, paint the locally known page with its text at opacity .32 and a 0.4 px blur, and show "finding your place…" in the quiet-line position. When resolved, the text fades to full ink over 240 ms and the normal foot returns (M-04).
- **How:** Under the switch, render the device's own place at once behind the veil. Production's `visibility: hidden` rule stays in `lab.css`; the new scoped CSS overrides it on an added `nr-` class. Nothing else changes: no place write while resolving (`LabApp.tsx:1842`; R-048), the same 3000 ms wait, the same settle (`useLabPositionSync.ts:450`).

### N-52 The offer after a late jump

- **Frames:** F042, F043 (`new`).
- **Today:** A place that arrives from the account after first paint moves the page only if it is further on in the same book and the reader has not touched the page (`labPosition.ts:558-568` `shouldFollowLateCloudResume()`; `useLabPositionSync.ts:575-592`). The move is silent; there is no way back.
- **Needed:** After such a move, the quiet line "moved to your latest place · continue from chapter 1" (phone: "moved to your latest place · chapter 1"). The action returns to the place this device first painted (R-150). It is withdrawn by a page turn, a scroll onward, a chapter change, or use.
- **How:** At the moment the late place is followed, keep the painted place (book, chapter, paragraph) in memory only. Offer and withdrawal copy production's "Continue from chapter N" logic (`app/src/lab/labFurtherPlace.ts:30`, `:50`, `:67`). The return goes through `goToChapter()` and `goToParagraph()` as a reader's own move. Do not change `shouldFollowLateCloudResume()`.

### N-53 Quiet lines replace pills, boxes and bars

- **Frames:** F044–F053, F058, F061, F300.
- **Today:** Floating pills: "Continue from chapter N" (`LabApp.tsx:8652-8658` `lab-continue-further`), "Continue from last position" (`:8659-8667`), "Back to reading" (`:8644-8651`). A tinted box: "Welcome back" (`LabSavePlaceBox.tsx:208-225`; `LabApp.tsx:2176-2177`), not shown in two-page. A notice bar with "Switch" and ×: Modern English is ready (`LabApp.tsx:8250`).
- **Needed:** Each becomes one quiet line: an italic serif statement in meta grey and the action in teal small caps; no pill, no box, no dismiss control (rule 12.2, M-26). Place: under the book (spread), at the foot of the sheet (margin reader), in place of the foot (phone). The lines: "further on this device · continue from chapter 5" (Bible: "continue from Psalms 23"); "continue from last position"; "back to reading"; "welcome back · you’re where you left off on this device · create a free account" (phone: "welcome back · create a free account"); "modern english is ready · switch". Only one line shows at a time, by the priority in R-154.
- **How:** One slot component that takes a statement, an action and a priority. Production's conditions decide when each line shows and when it withdraws; do not change them (`LabApp.tsx:973`, `:976`, `:982`, `:6033`; `app/src/lab/labSavePlace.ts:126` `welcomeBackDue()`). Welcome back now also shows in two-page.

### N-54 THE END page

- **Frames:** F301–F303 (`new`).
- **Today:** The last chapter ends with "Summary" only (`LabChapterEnd.tsx:30-50`); nothing follows it.
- **Needed:** After the last page of the last chapter, a closing page in the book's style: "THE END" in spaced capitals (letter-spacing .3em), a 60 px hairline, the full title in italic ("Moby-Dick; or, The Whale"), "begun 14 November · finished 7 December", "{n} chapters · 41 highlights · 12 notes · 9 hours listened", ⁂, then the links "summary of the book", "share: finished Moby-Dick", "back to the library" (rule 15.10). {n} is the number of chapter rows the contents list shows for the edition; the frames' "135 chapters" is example data ([`../ERRATA.md`](../ERRATA.md)). "hours listened" shows only when production's reading-time ledger holds listening time for the book and the figure is at least 1 hour. A part whose figure is zero or unknown is left out; with no date the date line is left out. No quiz. Spread: the right-hand page facing the last text page, foot "100% of book". Margin reader: its own sheet. Phone: the page after the last text page, no foot.
- **How:** Dates and counts: [`../build/DATA.md`](../build/DATA.md) § 5 (finished chapters `labPosition.ts:180-205`; reading-time ledger `app/src/readingTime/model.ts:39-44`; marks from `labHighlights.ts`). The summary is production's whole-book Summary (`LabApp.tsx:7552-7553`). Share is production's share sheet (`app/src/lab/LabShareSheet.tsx`) with a card that names the book and the finish date. The page is not a place: the saved place stays the last paragraph of the last chapter, and no place is written while it is in front. Reaching it marks the last chapter finished (production's `markChapterFinished`) and nothing else.

## 9. Bible, Compare, editions, other books (S7)

### N-55 The edition control in the header

- **Frames:** F017, F021, F295.
- **Today:** The header has no edition part. An edition changes through t → Book settings → Main version (`LabV2Sheet.tsx:451-497`, `:531-562`) or the keys `o` and `m` (`LabApp.tsx:7071-7072`).
- **Needed:** The lit desktop header always shows the edition after the chapter line: "· original · 1851 ∨" (rule 9.1), in the one format of rule 15.6a (N-21). The header has one ∨, at the end of the header string: none after the chapter name (R-057, R-062). Two headers have no edition part: free mode (N-66) and an uploaded book (N-63). It opens a paper strip with one row per edition (name, difficulty dots, a check on the current one; no price, rule 15.6b) and the foot line "You stay on this paragraph." While the header is dimmed the edition part is hidden. In Compare the part reads "· compare ∨". The Bible shows the translation's short name: "Berean Standard", "King James", "World English", "WEB Catholic". The phone has no edition part: Book settings stays the way.
- **How:** A row sets `prefs.primaryEdition` through `updatePrefs`, exactly as `o` and `m` do; the place is kept by production's anchors (`app/src/lab/labEditionAnchors.ts`, `labEditionSwitch.ts`). The Bible's short names are four new strings: the registry has only the long labels (`bookRegistry.ts:132-183`). A translation that lacks the open book is greyed with production's "Doesn’t include this book" (`LabV2Sheet.tsx:531-549`).

### N-56 "made in the original · 1851"

- **Frames:** F139, F140, F296, F297.
- **Today:** A mark stores its `editionKey` (`labHighlights.ts:22-47`). Marks made in another edition are placed on the matching passage (`crossEditionMarks.ts:33` `carriesAcross()`). Nothing says where a note was made.
- **Needed:** A note shown in an edition other than the one it was written in carries the line "made in the original · 1851" under its text, in italic meta grey (rule 15.9). The stored note keeps its edition.
- **How:** Compare the mark's `editionKey` with `prefs.primaryEdition` at render; format with the label function of N-21. [`../build/DATA.md`](../build/DATA.md) § 6. Nothing is written.

### N-57 Bible text pages

- **Frames:** F047, F287–F289, F291, F292.
- **Today:** One heading per chapter, the chapter title ("John 3") (`LabChapterHeading.tsx:55-152`). Verse numbers are `.lab-verse-mark` (`LabPassage.tsx:173`; `labHearing.ts:476` `labVerseMarkerDisplay()`). Poetry is not set apart.
- **Needed:** Head: "CHAPTER 3." ("PSALM 23." in Psalms) with the short tapered rule under it, then "⁂ primer · summary". No biblical book's name above it: it stands on the book's half-title (owner ruling 9 Dec 2026 (owner round 1), rule 5.3a). Verse numbers small and raised in the line, in the text's own ink in every theme (owner feedback 18 Dec 2026: "lets have black verse numbers not blue in our texts"; the frames and [`../tokens/measurements.md`](../tokens/measurements.md), F287, draw them in teal `#1f4a5c`, `--nr-accent`: `../ERRATA.md`); verse 1 has none after the initial. Poetry as poetry: one line per stored paragraph; a line that starts with a verse number is flush left, the following lines of that verse are indented (rule 16.2). Running heads "the bible" (left) and "john 3" (right). Phone pill "Psalm 23 ∨". Header "The Bible · John 3 · Berean Standard ∨".
- **How:** Split the chapter title at its last space to get book and number; the singular for Psalms is a new string. Poetry needs no new data: the Berean Standard edition already stores each poetry line as its own paragraph. The test is per paragraph: one that does not begin with a verse number continues the verse above it. Keep production's verse-mark element and restyle it; `app/scripts/check-bare-verse-numbers.mjs` must still pass.

### N-58 The half-title between two biblical books

- **Frames:** F290 (`new`).
- **Today:** The reader goes straight from the last chapter of one book to the heading of the next ("Matthew 1").
- **Needed:** Before a biblical book's first chapter, a half-title page: the testament in spaced capitals (only on Genesis and Matthew), the book's name at title size, a 60 px hairline, the book's full title in italic, "{n} chapters", ⁂ and the ordinary line "⁂ primer · summary" (rule 8.2). The frame's "primer for the book" is an erratum ([`../ERRATA.md`](../ERRATA.md)): production has no primer and no summary for a single biblical book. "primer" and "summary" on the half-title open the primer and the summary of that book's chapter 1 (designer default). Where the half-title stands follows rule 5.3: when the previous book ends on a left-hand page, the half-title is the facing right-hand page (F290) and chapter 1 opens on the next page; otherwise the half-title is the left-hand page of a new spread and chapter 1 opens on the right-hand page facing it. No blank page is inserted. In the margin reader and on the phone it is the top of the book's first sheet or page. The chapter that ends the previous book ends with "summary" alone when the half-title faces it. In desktop Compare the half-title stands on each page, the left edition's on the left and the right edition's on the right, each inside its page, and chapter 1 follows on the next spread in both (Anders, 1 Jan 2027). The italic full title appears only where it adds to the name (the books of Moses, the Gospels, the letters, Acts, Revelation, Lamentations; Anders, 1 Jan 2027); otherwise the count follows the hairline.
- **How:** The condition is "the open chapter is the first chapter of a book node in the sections tree" (`labContentsTree.ts:13-25`). Render it as a leaf before the chapter head, the same mechanism as N-60. It is not a place. The two links call the handlers the chapter head's line calls, for that book's chapter 1: `openChapterNotes('primer', …)` (`LabApp.tsx:6310`) and `chapterSummaryRef.current()` (`LabApp.tsx:7534`). "primer" is hidden when that chapter has none, as on any chapter head (N-08).

### N-59 Compare as an aligned spread

- **Frames:** F323–F326, F328.
- **Today:** Two panes with a centre divider that carries the vertical word "Compare" (`LabApp.tsx:8233` `lab-compare-divider`; pane `:8495-8519`; `lab.css:7660-7668`). The second pane is paginated around an anchor (`app/src/lab/labCompare.ts:19` `mapLabCompareAnchor()`, `:85` `splitLabPagesAtAnchor()`); paragraphs are not level. Each pane prints a label and a folio (`LabApp.tsx:8519-8520`).
- **Needed:** The open book with the original on the left page and Modern English on the right, each labelled where the running head sits ("original · 1851", "modern english · ai"). Paragraph n starts at the same height on both pages: whichever page has the shorter paragraph gains the space after it. The left page dictates where pages break. When the right page's version of the last paragraph is longer than the room the left page gives it, the rest continues at the top of the next right-hand page, and both pages are level again from the next paragraph (rule 16.1; R-163). A small grey "¶n" stands at the gutter edge of each paragraph. One folio, centred under the gutter, and one progress line under the book. No centre divider: the fold divides. Desktop and tablet flat only (rule 4.7).
- **How:** For each paragraph n, measure its height on both pages; the start of paragraph n + 1 on both pages is the start of paragraph n plus the larger of the two heights plus the paragraph gap. The page with the shorter paragraph gets the difference as space after it. Break pages where the left page's text fills its page; the right page breaks before the same paragraph. When the right page's last paragraph does not fit in the room left, set the rest of it at the top of the next right-hand page, and start the next paragraph on both pages below the taller of the two. Keep production's enabling rule (`LabApp.tsx:1158-1160`) and its reasons when Compare cannot show (`readerCopy.ts:79-86`). A selection on either page opens the bar for that page's edition (production `selectionPopup.side`). Tests: `app/src/lab/labCompare.test.ts`, `LabV2Compare.test.tsx`; script `app/scripts/check-compare-pair-kept.mjs`.

### N-60 Part title pages

- **Frames:** F342 (`new`).
- **Today:** Part title pages exist only for a reader's own books (`app/src/lab/labParagraphStyle.ts:257-259` `registerChapterDividers()`). A catalogue book with parts shows them only as levels in contents.
- **Needed:** When a chapter is the first of a part, the left page of its opening spread is the part title: the part's number in spaced capitals, a tapered rule 38% of the measure wide and 2.5 px high, the part's name in italic, "{n} chapters · about {time}". Margin reader and phone: its own sheet or page before the chapter. Header chapter line: "Book I · Chapter I".
- **How:** The parts are the section nodes of the contents tree (`labContentsTree.ts:13`). "about {time}" is the part's word count ÷ 250 words per minute: under 50 minutes "about {n} minutes" with n rounded to the nearest 5, otherwise the nearest half hour ("about 1 hour", "about 1½ hours") (designer default). Not a place.

### N-61 Verse, plays, letters, long arguments, long titles

- **Frames:** F338–F341, F343–F345.
- **Today:** Verse lines and speakers come from a sidecar (`app/src/lab/labVerseLines.ts`; `LabPassage.tsx:237-262`). A chapter name longer than 64 characters gets the class `is-long-title` (`LabChapterHeading.tsx:87`). Plays have a layout preference, verse or flowing (`labPrefs.ts:120`, `:244`).
- **Needed:** Verse: one line per verse line, ragged right, no hyphenation, a 1.4em indent on a turned-over line; every tenth line numbered in the outer margin, only for books whose edition data carries line numbers (designer default). Plays: no initial; speaker in small caps, then the speech; stage directions italic, centred, grey; foot unit "scene". Letters: the address and date lines first, italic, flush left; the initial opens the body; foot unit "letter". A long argument as chapter name: two lines, then "…", expanding on click; the header and the phone pill use the number alone ("Book 17") (rule 16.3). A long book title breaks onto two centred lines, never shrunk. A chapter with a number and no name has no name line and no gap for one.
- **How:** Reuse the 64-character test for the argument rule. The letter rule: leading paragraphs shorter than 60 characters that end in a full stop, at most two (designer default). No new data.

### N-62 Tablet upright and tablet flat

- **Frames:** F032–F034.
- **Today:** Tablet upright: the scrolling margin reader with `data-margin-room="tablet-portrait"` (`labDesktopLayout.ts:102` `marginReaderRoom()`). Tablet flat: two-page by default (`labDesktopLayout.ts:77-79`), at the desktop book size.
- **Needed:** Tablet upright: one tall paged page with the spread's behaviour; cards open from the passage, panels flow from the top bar (rule 4.5). Tablet flat: the spread scaled so the book fills the height, pages about 4:5, centred, with more text per page, foot under the book (rule 4.6).
- **How:** Tablet upright uses the one-leaf mode of N-05. Tablet flat: size the book from the available height and let the paginator measure the larger page. Both are view changes: save the place first and restore to the same paragraph on rotation.

### N-63 Uploaded books and PDFs

- **Frames:** F144, F330–F337.
- **Today:** Own books run in `app/src/lab/userBook/UserBookReader.tsx`; a PDF's original pages in `PdfOriginalReaderShell.tsx`. Conversion shows one stage line at a time (`:356-358`); an error for a scan (`UserBookReader.tsx:415-420`). On a phone held upright the page is drawn with the hint "Turn your phone sideways to read the page larger." (`app/src/lab/sharedReader/pdf/PdfRotateHint.tsx:24`). An own book's text edition has no Summary and no Quiz me at a chapter end (`LabApp.tsx:5163` `recap={!privateBook}`); the quiz for PDFs is in the original-pages shell.
- **Needed:** An uploaded book reads as a Tinct book in the margin reader (rule 4.8). No source line stands under its chapter names (Anders, 2 Jan 2027: "from your pdf · {author}, {title}" stood under every chapter title until then); a chapter head has its name and "Primer · Summary", as a library chapter's. Its header has no edition part. Once the book is open and has sections, the header is the book's title and the current section, with ∨: "Symposium · The Gathering ∨". While the book is being prepared, or when it cannot become a Tinct book, the second part names that state and there is no ∨ (F330, F331; exact words in [`STATES.md`](STATES.md)). The words "your PDF" never stand in the header (R-168). Conversion: a sheet listing production's stage lines with a dot each, and a progress line. A scan: a sheet with the sentence and the links "open its pages" and "back to your books". Original pages: each page a sheet, with "← back to the tinct book". Phone upright on original pages: the pages are not drawn; an outline of a phone on its side and one italic line. Quiz me: at the chapter end of an uploaded book, "quiz me · summary"; open questions, one at a time, a typed answer, a short reply with a quoted line; never multiple choice; the answer field has microphone and send only (rules 8.5, 11.10). In the Reading now panel (not the header) an uploaded book's row shows a "PDF" tile and "(your PDF)" after its title (F144).
- **How:** The quiz card is production's (`app/src/lab/marginPhone/LabPhoneCards.tsx:257-340`; strings `readerCopy.ts:207-219`). Under the switch, offer it at the chapter end when `privateBook` is true and never when it is false: the reverse of today's condition for the quiz button. "back to the tinct book" uses production's place hand-off between the two views of a PDF. Own-book data stays in its own stores (`app/src/lab/userBook/userBookStore.ts`); run `app/scripts/check-shared-reader-own-isolation.mjs`.

### N-64 A chapter or edition that fails to load

- **Frames:** F273, F274.
- **Today:** A block with a message, one button "Read it in the {edition}" and the link "Return to the library" (`LabApp.tsx:8206-8220`; strings `:2590`, `:5009`, `:5088`).
- **Needed:** The failure set on the page itself: ⁂, the sentence in 19 px serif, an italic grey second line ("Your place and your notes are kept."), then actions in teal small caps. Edition failed: "choose another edition · return to the library". Chapter failed: "try again · back to chapter {n}".
- **How:** "choose another edition" opens the control of N-55. "back to chapter {n}" returns to the saved place, which was never overwritten: a load error suspends place writes (R-048). "try again" repeats the chapter request.

### N-65 Focus ring, the t's name, reduced motion, largest text

- **Frames:** F304–F310.
- **Today:** 33 `:focus-visible` rules in `lab.css`, of several looks. The t's accessible name is "Menu" (`LabSuperButton.tsx:53`, `:128`; `readerCopy.ts:27`). Reduced motion (or e-ink) sets `animation: none`: a cut (`LabApp.tsx:1013-1021`; 18 blocks in `lab.css`).
- **Needed:** One focus ring on every interactive element: 2 px in `--nr-focus-ring` (teal `#1f4a5c` on paper-coloured surfaces; `--nr-focus-ring-on-dark` `#6fa8c4` on the spread's dark room and top bar; Dark: the accent grey `#b3aea4`; e-ink: black), 2 px offset, keyboard focus only (rule 17.1). The t's name and tooltip: "Tinct menu: chat, talk, settings" (rule 17.2). Reduced motion: the opening, the page turn and card and panel motions become cross-fades, not cuts (rule 17.3). Largest text: nothing clips, the initial drops to two lines (N-01) and long words hyphenate (rule 17.4; F306's line breaks are not to be matched). Phone keyboard up: the card shrinks to its label, the quoted line and the field, pinned above the keyboard (rule 17.5).
- **How:** One `:focus-visible` rule scoped by the switch, with higher specificity than the old ones. Cross-fade durations are in [`../spec/MOTION.md`](../spec/MOTION.md). The keyboard behaviour is production's (`labChrome.ts:309-629`; `app/src/lab/useLabKeyboardDock.ts`): keep it.

### N-66 Free mode

- **Frames:** F327–F329.
- **Today:** `/reader?book={id}&mode=free` (`app/src/lab/freeMode/freeMode.ts:114`): a guest reader with Original · Modern · Both (`app/src/lab/freeMode/LabFreeMode.tsx:28-45`), a source line under the chapter name (`freeMode.ts:210-217` `freeModeSourceLine()`), no narration, no Talk, no primer. The phone band shows the page number alone (`LabFreeMode.tsx:48`).
- **Needed:** Production's behaviour, restyled (rule 16.2a). Desktop: the switch "ORIGINAL · MODERN · BOTH" at the right of the header before the t, in place of ▶ and Aa; no edition part, since the switch names the edition. "Both" is Compare (N-59). Phone: the switch "ORIGINAL · MODERN" at the foot, with the page line at its right in rule 7.3's form, "page 1 of 15 · 0% of chapter" (rule 7.11; the frame's "1 / 15" is an erratum). No "⁂ primer · summary" line, no narration and no Talk in free mode.
- **How:** Keep `FREE_MODE` as the one test. The page line is N-10's, with the open chapter's measured page count (`chapterProgress.totalPages`).

### N-67 The default reading face

- **Frames:** every frame that shows book text (F020).
- **Today:** The reading face of a reader who has never chosen one is Literata: `LAB_DEFAULT_FONT = 'literata'` (`app/src/lab/labPrefs.ts:82`). `fontFamily: null` in the stored preferences means "never chosen" (`labPrefs.ts:239`); `labReadingFont(family)` returns `family ?? LAB_DEFAULT_FONT` (`labPrefs.ts:84-86`), read at `LabApp.tsx:738` and `LabV2Sheet.tsx:259`.
- **Needed:** In the new reader the reading face of a reader who has never chosen one is EB Garamond (production's font key `garamond`). A reader who chose a face keeps it, Literata included. With the switch off Literata stays the default (rule 3.1a; R-202).
- **How:** At the two places that call `labReadingFont` put the branch `newReader ? (prefs.fontFamily ?? 'garamond') : labReadingFont(prefs.fontFamily)`. Do not change `LAB_DEFAULT_FONT`. Write nothing to storage: `fontFamily` stays `null` until the reader picks a face in Font, so the same reader with the switch off still reads in Literata. The Font panel ticks EB Garamond for such a reader. Test: `fontFamily: null` gives `garamond` with the switch on and `literata` with it off; a stored `literata` gives `literata` in both.

### N-68 Text size and other window sizes

- **Frames:** F146 (the control); every frame (the sizes).
- **Today:** Text size is a scale value from 0.8 to 2.2 (`labPrefs.ts:40-41`), set with a slider in steps of 0.1 (`LabV2Sheet.tsx:417-426`). A reader who has never moved the slider (`fontSizeExplicit: false`, `labPrefs.ts:241`) reads at a default that depends on the layout and the window: `labDesktopDefaultFontSize(window width)` on desktop, which is `round(width × 0.00077 × 10) / 10` held between 1.0 and 1.4 and gives 1.1 at 1440 px (`labPrefs.ts:883-888`), and 1.0 on the phone (`labPrefs.ts:47`); `labReadingFontSize()` picks between them (`labPrefs.ts:895`).
- **Needed:** Keep production's control, range, step and window-dependent default (rule 2.9; R-193). The frames show each layout at that default: 19.5 px on the spread and 21.5 px in the margin reader at 1440×900, 19 px on the phone upright, 17.5 px on the phone sideways. Every other setting scales the frame's size in proportion: size = frame size × setting ÷ default setting for that layout and window. Line height, the initial, margins in ems and card text scale with it as production scales them. The px for each setting, per layout, are in [`../tokens/measurements.md`](../tokens/measurements.md), table "Text size: production scale value → px". At a window size no frame draws, production's sizing logic fits the layout to the window, and nothing is fixed to a frame's size (rule 4.9; R-200; [`../tokens/measurements.md`](../tokens/measurements.md), "Geometry as formulas of the window"). The 50 px band at the top of the phone frames is the top safe-area inset, 0 px on a device with none (rule 4.10; R-201).
- **How:** Do not add a second size setting and do not store px. The new CSS computes the text size from production's scale value (`--lab-font-size`, set on the reader root at `LabApp.tsx:7847`) with the formula above; the default setting in the formula is the value `labReadingFontSize()` returns for a reader who has not moved the slider. The slider, the stored preference and the default then work unchanged in both readers. The phone top bar's top padding is `env(safe-area-inset-top, 0px)`, as production's is (`lab.css:2169`); the state page reports a 50 px inset for phone fixtures ([`../build/STATE-PAGE.md`](../build/STATE-PAGE.md), key `safeAreaTop`).

### N-69 The default desktop layout and the order in Aa

- **Frames:** F146, F147 (the Layout rows), F326; F002 (the opening a fresh desktop reader lands with).
- **Today:** A reader who never chose a layout reads the margin reader on the desktop, for every kind of book; Two-page only on a tablet lying flat (`app/src/lab/labDesktopLayout.ts` `defaultDesktopReaderLayout()`, Anders, 4 Nov 2026). Aa → Layout lists Margin, Two-page, Compare.
- **Needed:** Owner ruling, Anders, 10 Dec 2026: "make the standard desktop mode two page spread if not already and standard for pdf is margin reader", and "also put two page spread as the first option when Aa is opened on desktop". With the switch on, a reader who never chose a layout for the book reads the two-page spread on the desktop (a library book, an own EPUB or pasted text) and the margin reader for an own PDF (its original pages with the notes column beside them; its Tinct text too). E-ink on the desktop follows the desktop rule. The handhelds keep their rules (rule 4.1a). A stored choice is kept; nothing is migrated or stored. Aa lists Two-page, Margin, Compare. With the switch off, production stays as it is.
- **How:** `defaultDesktopReaderLayout(device, { kind, newReader })` returns `two-page` for the desktop class when the switch is on and the book is not a PDF; `LabApp.tsx` passes `newReader` and the own book's kind at every call. The head's prediction for the opening (`newReader/opening/openingScene.ts` `openingDesktopLayout`, read by `openingRun.ts`) defaults to `two-page` and also reads the older Compare toggle, as `chosenDesktopReaderLayout` does. `newReader/panels/NrSettings.tsx` lists `two-page` first. Tests: `labDesktopLayout.test.ts`, `openingScene.newReader.test.ts`; browser: `app/scripts/check-new-reader-default-layouts.mjs`, `check-new-reader-opening.mjs` (1c).

## 10. Removed with the switch on

The owner authorised these removals (rule 14). Each still works with the switch off.

| Removed | Where it is today | Item |
|---|---|---|
| Header notebook button | `LabApp.tsx:7996` `lab-header-notebook` | N-18 |
| "People so far" in More, the cast gallery | `SelectionPopup.tsx:466` (`gallery`) | N-25 |
| Quiz me in catalogue books | `LabApp.tsx:7535`, `LabChapterEnd.tsx:36`, `SelectionPopup.tsx:466` | Decision 5, N-63 |
| Left minimap bars | `SourceMinimap.tsx:22` | N-07 |
| Whole-book scroll setting | `LabV2Sheet.tsx:388-391` | N-07 |
| Play button beside a paragraph, "Listen from here" pill | `LabParagraphListen.tsx`; `LabApp.tsx:8618`, `:8668-8673` | N-44 |
| Listen button on the selection bar | `SelectionDeskBar.tsx:279-333`, `LabPhoneBar.tsx:180-205` | N-25 |
| "Before you start" card, phone book pill | `LabApp.tsx:7551-7558`; `LabChapterHeading.tsx:84` | N-08, N-50 |
| Save-place box, Welcome-back box | `LabSavePlaceBox.tsx:205-225` | N-08, N-53 |
| Account sheet as the first response to a limit | `LabAccountPrompt.tsx:24-73` | N-34, N-47 |
| "Show compare" in Book settings | `LabV2Sheet.tsx:451-497` | Rule 9.7 |
| Compare's centre divider | `LabApp.tsx:8233` | N-59 |
| Talk icon and dismiss on the audio controls | `LabApp.tsx:8733-8765`, `:8782-8830` | N-41 |
| "Notebook" row in the phone's t menu | `labSuperMenu.ts:108` | N-20 |

## 11. The 38 `new` frames and the item for each

| Frames | Item |
|---|---|
| F002, F004, F005, F006, F007, F008, F009, F010, F011, F012 | N-48 |
| F014, F015 | N-50 |
| F016, F271 | N-50, N-19 |
| F035 | N-05 |
| F042, F043 | N-52 |
| F082 | N-24 |
| F132, F133 | N-17 |
| F203 | N-39 |
| F235, F240, F245 | N-45 |
| F237, F242, F247 | N-46 |
| F290 | N-58 |
| F301, F302, F303 | N-54 |
| F342 | N-60 |
| F346, F347, F348, F349 | N-01 |
| F350, F351 | N-02 |

## 12. Not new: production already does it

Do not rebuild these. Restyle them and keep their logic.

| Behaviour | Where |
|---|---|
| Chapter elapsed and total time as numbers | `useLabListen.ts:2482-2506`, `:2689-2691` |
| The next chapter's title read aloud | `useLabListen.ts:216` `titleClip` |
| Narration carries on into the next chapter | `useLabListen.ts:977`, `:1251`; `LabApp.tsx:5168-5186` |
| Word-by-word follow and the spoken trail | `lab.css:371-416`; `LabPassage.tsx` |
| A click on a word moves the voice | `LabApp.tsx:3121` `seekAudioToWord` |
| The header dims in two-page | `lab.css:7318-7327`; `LabApp.tsx:5240-5246` |
| A folio on each two-page leaf | `LabApp.tsx:8519-8520`; `labPrefs.ts:780` |
| The foot switches chapter and book progress on a tap | `LabApp.tsx:719-721`; `labPrefs.ts:595` |
| A begun book opens at the place; a late place is followed only forward and untouched | `app.js:214`; `labPosition.ts:558-568` |
| "Continue from chapter N", "Continue from last position", "Back to reading": when they show and withdraw | `labFurtherPlace.ts`; `LabApp.tsx:8644-8667` |
| Marks from another edition placed on the matching passage | `crossEditionMarks.ts:33` |
| The same paragraph after an edition change | `labEditionAnchors.ts`, `labEditionSwitch.ts` |
| AI answers as margin cards in the margin reader | `SourceMarginRail.tsx:245-309` |
| One chat thread per book, synced, searchable | `labChatHistory.ts`; `labContents.ts:63` |
| Open-question quiz with a typed answer and a verdict | `LabPhoneCards.tsx:257-340` |
| Guest limits: 10 AI actions, five minutes of listening a day, one two-minute Talk a day | `labAccountPrompt.ts:28-35`, `:139-151`; `labListenTrial.ts:14` |
| The allowance and its top-ups | `labAiAllowance.ts:10-24`; `app/src/worker/lib/aiAllowance.ts` |
| Every opened book saved for offline reading | `useLabAutoOffline.ts` |
| Justified text by default | `labPrefs.ts:229-250` |
| Speed from 0.5× to 3× in steps of 0.25 | `LabAudioSpeedPopover.tsx:4-6` |
| Undo for a removed highlight or note, 6000 ms | `LabApp.tsx:335-336`; `labHighlightUndo.ts:47-55` |
| A note closed empty leaves nothing | `LabApp.tsx:6617` |
| Bottom cards that ride on the phone keyboard | `labChrome.ts:309-629` |
