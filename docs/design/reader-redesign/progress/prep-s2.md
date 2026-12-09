# Prep for slice S2 (panels): build plan

What this file is: the preparation for slice S2, done while S1 was being built, so S2 can start the day S1 lands. It names every frame and rule of S2, the live code each maps to, the new components, the test ids the assertion files expect, the interface words (English and Danish) and the open questions with a proposed decision each.
When to read it: at the start of S2, after `SLICES.md` (S2 row), `DESIGN-RULES.md` § 7, 9, 10 and `tokens/measurements.md` § 2–3 and § 5 (Contents panel … Book settings).
Branch: `reader-redesign/prep-s2`, cut from `reader-redesign/s1-core-reading` at `6dc1598`. It carries no app code.

## 1. What is ready

| Item | Where | State |
|---|---|---|
| Package updates 1 and 2 (curved join; one colour for bar and panel) | `UPDATES.md` paths, taken exactly as listed | Done in the first commit of this branch. The three package checks print `0 problems` / exit 0; `make-skeletons.cjs --check`: `351 skeleton(s) checked; 0 differ` |
| Assertion files for the 41 frames judged in S2 | `build/compare/assertions/F111…F116, F128–F131, F141–F167, F311–F314.json` | Complete per `build/COMPARE.md` § 6; every `nr-panel-join` check of the skeletons kept; validated against `assertions.schema.json` (41 files, 0 problems) and every `token:` name exists in `tokens/tokens.css` |
| Canned AI and chat answers | none | No frame judged in S2 uses one (`canned_files` in `states/states.json`: S2 frames use only `own/field-notes.json`, which S0 already wrote) |
| Harness add-on | `app/scripts/reader-states/harness.d/s2-panels.js` | `state.offlineBooks` (F145, F161, F162, F165): fills production's offline record `tinct:offline-books` with this build's version. Needs no S1 code (it reads `data-build` on `lab-root`, already in the base branch). `fixtures.test.mjs`: 7 pass |
| Fixture add-on | `app/scripts/reader-states/fixtures.d/s2-panels.mjs` | Not needed: every S2 fixture resolves with S0's `fixtures.mjs` |

The 7 frames built in S2 but judged later (F134–F140: notes & highlights with entries) have no assertion file yet; their slices (S3, S4) write them.

## 2. Frames of S2

`compare` and `judged_in` are from `states/states.json`. "Live code" is the frame's first production components (`production.components`).

| Frame | Caption | Layout | compare | judged | `data-panel` | Live code |
|---|---|---|---|---|---|---|
| F111 | Read chapters ticked | margin | pixel | S2 | `contents` | lab/LabContentsV2.tsx:401-427; lab/labContentsTree.ts:13 contentsTree |
| F112 | Spread | spread | pixel | S2 | `contents` | same |
| F113 | Phone: the whole page | phone | pixel | S2 | `contents` | same |
| F114 | Margin reader | margin/dark | pixel | S2 | `contents` | same |
| F115 | Spread | spread/dark | pixel | S2 | `contents` | same |
| F116 | Phone | phone/dark | pixel | S2 | `contents` | same |
| F128 | ← left of the field | margin | pixel | S2 | `search` | lab/LabContentsV2.tsx:406, :429-451; lab/labContents.ts:63 searchContents |
| F129 | Spread | spread | pixel | S2 | `search` | same |
| F130 | Phone | phone | structural | S2 | `search` | same |
| F131 | Chats | margin | pixel | S2 | `search` | same; :398 the "Showing conversations…" line |
| F134 | The tab in contents | margin | pixel | S4 (built now) | `notes` | lab/LabContentsV2.tsx:387-454 notebook; sharedReader/sharedReaderNotebook.ts |
| F135 | Spread | spread | pixel | S4 (built now) | `notes` | same |
| F136 | Phone | phone | pixel | S4 (built now) | `notes` | same |
| F137 | 300 entries, grouped by chapter | margin | structural | S3 (built now) | `notes` | same |
| F138 | Phone | phone | structural | S3 (built now) | `notes` | same |
| F139 | Made in the other edition | margin | pixel | S3 (built now) | `notes` | same; sharedReader/crossEditionMarks.ts |
| F140 | Phone | phone | pixel | S3 (built now) | `notes` | same |
| F141 | From the book title | margin | pixel | S2 | `reading-now` | lab/LabBookSwitcher.tsx:60-104; marginPreview/MarginPreviewNav.tsx |
| F142 | Spread | spread | pixel | S2 | `reading-now` | same |
| F143 | Phone | phone | pixel | S2 | `reading-now` | same |
| F144 | Several books | phone | pixel | S2 | `reading-now` | same |
| F145 | Offline | phone | pixel | S2 | `reading-now` | same; MarginPreviewNav.tsx:170 |
| F146 | Appearance | margin | pixel | S2 | `aa` | lab/LabV2Sheet.tsx; lab/labV2Sheet.ts |
| F147 | Spread | spread | pixel | S2 | `aa` | same |
| F148 | Advanced | margin | pixel | S2 | `advanced` | same |
| F149 | Advanced, spread | spread | pixel | S2 | `advanced` | same |
| F150 | Font, with ← back | margin | pixel | S2 | `font` | same; lab/labPrefs.ts:65-77 fonts |
| F151 | Font, spread | spread | pixel | S2 | `font` | same |
| F152 | Appearance | phone | pixel | S2 | `aa` | same (from the t menu) |
| F153 | Advanced | phone | pixel | S2 | `advanced` | same |
| F154 | Font | phone | pixel | S2 | `font` | same |
| F155 | From the t | margin | pixel | S2 | `t` | lab/LabSuperMenu.tsx:159-225; lab/labSuperMenu.ts:119-141 |
| F156 | Spread | spread | pixel | S2 | `t` | same |
| F157 | Phone: flows from the lit top bar | phone | pixel | S2 | `t` | same (phone list :104-113) |
| F158 | AI use | spread | pixel | S2 | `t` | same; lab/LabAiUsageBar.tsx; lab/labAiAllowance.ts:10-24 |
| F159 | A follow request | spread | pixel | S2 | — | lab/LabSuperButton.tsx (the dot) |
| F160 | The request, opened | spread | pixel | S2 | `t` | lab/LabMenuRequest.tsx:43-45 |
| F161 | Reading angle last | margin | pixel | S2 | `book-settings` | lab/LabV2Sheet.tsx (Book editions sheet); lab/LabOfflineRow.tsx |
| F162 | Spread | spread | pixel | S2 | `book-settings` | same |
| F163 | Main version | margin | pixel | S2 | `main-version` | same; lab/editionDifficulty.ts:126, :132 |
| F164 | Main version, spread | spread | pixel | S2 | `main-version` | same |
| F165 | Phone | phone | pixel | S2 | `book-settings` | same |
| F166 | Main version, phone | phone | pixel | S2 | `main-version` | same |
| F167 | Modern English, with its price | spread | structural | S2 | `main-version` | same; LabApp.tsx:8108-8109 modernOffer |
| F311 | Nothing saved yet | margin | pixel | S2 | `notes` | lab/LabContentsV2.tsx:34 NOTEBOOK_EMPTY |
| F312 | Phone | phone | pixel | S2 | `notes` | same |
| F313 | No matches | margin | pixel | S2 | `search` | lab/LabContentsV2.tsx:450 |
| F314 | Phone | phone | pixel | S2 | `search` | same |

The twelve owner frames of S2: F111, F114, F128, F141, F144, F148, F151, F154, F158, F161, F165, F311.

## 3. Components to build (all in `app/src/lab/newReader/panels/`, CSS in `panels/styles.css`)

Production's panel bodies keep their state and handlers; the new components draw them. Every new component is mounted only on the `newReader ? new : old` branch points (`build/FLAG.md` § 5).

| Component | Does | Replaces / wraps | Rules |
|---|---|---|---|
| `NrPanelShell` | THE one desktop shell. Takes the trigger, `side: 'under' \| 'right'`, `dimsPage`. Draws the panel (`nr-panel`, `role="dialog"`, `data-panel`), the joins (`nr-panel-join`: two for a panel under the bar, one on the left for a panel flush with the right edge), the scrim (`nr-scrim`, under the bar, only when `dimsPage`), and sets the bar to `--nr-panel`. Focus in on open (R-071), Tab trapped, Escape / outside click / trigger / × close and focus returns (R-069, R-070, R-175). One panel at a time (R-068) | The four production containers: LabContentsV2 side panel, LabBookSwitcher dialog, LabV2Sheet, LabSuperMenu layer | 9.2, 9.2a, 9.2b, 9.2c, 9.3, 9.4; R-067–R-073; M-10 |
| `NrPhoneSheet` | Phone bottom card (`nr-panel`, `--nr-sheet`, top radius `--nr-r-sheet-tool`, grab handle, ×, `nr-scrim` over page and bar except Appearance/Advanced/Font). Keeps `useBackCloses` and `useSwipeDownClose` | marginPhone `LabPhoneCard` look | 7.5, 7.7; R-079, R-081–R-084; M-11 |
| `NrPhoneDrop` | Phone full-page drop under the bar for contents (no radius) and the t menu (foot radius 22px; bar turns `--nr-paper`, t ringed) | phone contents and phone t menu | 7.6; R-080; M-12 |
| `NrContents` | Top row (two tabs, search icon, ×), front-matter rows, chapter rows with number / title / ✓ / ochre dash / leader / page or %, current row bar and progress line; list positioned per R-203 | `LabContentsV2` tree rows (:295-316), ProgressPie removed | 10.1, 10.2, 10.6; N-04, N-14; R-203 |
| `NrSearch` | The top row turned into the field (← back, glyph, field, ×), scopes, two groups with counts, four title rows + "{n} more chapters", three passages + "show more · {n} remaining", the no-match line with suggestion, the Chats status lines | `LabContentsV2` search overlay; `searchContents()` unchanged | 10.3; N-16; D-047, D-211, D-212 |
| `NrNotes` | Filters, Copy all · Download (greyed when empty), entries grouped by chapter (built now for S3/S4), empty lines + hint | `LabContentsV2` notebook view | 10.2; N-18; R-133 |
| `NrReadingNow` | Label, book rows (cover or PDF tile, title, place, ✓ on the open book), offline greying + status line, Library → | `LabBookSwitcher` / `MarginPreviewNav` rows | R-063; N-19 |
| `NrAppearance`, `NrAdvanced`, `NrFont` | Settings rows, labels, options, sliders, restore defaults; no Layout group on the phone; no Whole-book scroll | `LabV2Sheet` sections | 9.5, 9.6, 3.1a; N-07 |
| `NrTMenu` | Rows in R-075 order (Chat · Talk split, Catch me up, Appearance, Book settings, Audio settings, AI settings, [phone: Library], Profile), request detail on Profile, AI use foot | `LabSuperMenu` + `labSuperMenuRows()` (filter and reorder; no fork of handlers) | 10.4, 8.6; R-075, R-076; N-20 |
| `NrBookSettings`, `NrMainVersion` | Rows Main version / Compare version (desktop) / Available offline / Reading angle; editions with difficulty dots, ✓, price | `LabV2Sheet` Book editions; `LabOfflineRow` state | 9.7, 15.6, 15.6a, 15.6b; N-21; D-066 |
| `nrEditionLabel()` | "style · year" label under the switch | `readerEditionLabel()` left as is | 15.6a |
| `nrChapterFirstPages()` | First page of each chapter (N-04 arithmetic beside `labBookPageEstimate()`), formatted with `labPageFolio()` | — | N-04; D-043 |

## 4. Test ids the S2 assertion files expect

The fixed ids of `build/STATE-PAGE.md` § 6 plus these, added for S2 (kebab-case, named for what the thing is; STATE-PAGE § 6 allows adding ids "as frames need them"). Put them on the element that draws the thing. `nr-scrim` must NOT go into the over-page list of STATE-PAGE § 6: the scrim covers the book text, and listing it would make every text region under it a pixel region.

| Test id | Where | Attributes |
|---|---|---|
| `nr-scrim` | The dim layer of a scrimmed panel or card | — |
| `nr-panel-title`, `nr-panel-back`, `nr-panel-close` | Head of a panel or card: its title, ← (sub-panels only), × | — |
| `nr-contents-row-number`, `nr-contents-row-title`, `nr-contents-row-tick`, `nr-contents-row-page` | Parts of a contents row, and of a search title row | `nr-contents-row` also gets `aria-current="true"` on the current chapter |
| `nr-search-back`, `nr-search-group`, `nr-search-group-head`, `nr-search-group-count`, `nr-search-title-row`, `nr-search-more-chapters`, `nr-search-hit`, `nr-search-hit-place`, `nr-search-hit-text`, `nr-search-show-more`, `nr-search-status`, `nr-search-suggest` | Search | `nr-search-group` `data-group="titles" \| "text"`; `nr-search-title-row` `data-chapter`; scopes `aria-pressed` |
| `nr-notes-copy-all`, `nr-notes-download`, `nr-notes-empty`, `nr-notes-empty-hint` | Notes & highlights | filters `aria-pressed` (as production, `LabContentsV2.tsx:441`); Copy all / Download `aria-disabled="true"` while empty |
| `nr-reading-label`, `nr-reading-row`, `nr-reading-row-title`, `nr-reading-row-place`, `nr-reading-row-tick`, `nr-reading-row-pdf`, `nr-reading-status`, `nr-reading-library` | Reading now | `nr-reading-row` `data-book="<book id>"` (own PDF: `own:<id>`), `aria-current="true"` on the open book, `aria-disabled="true"` when offline and not saved |
| `nr-settings-label` | A group or slider label | `data-label="layout" \| "theme" \| "text-size" \| "text" \| "line-spacing" \| "paragraph-spacing" \| "margins" \| "reading-font" \| "accessibility"` |
| `nr-option`, `nr-option-name`, `nr-option-hint`, `nr-option-face`, `nr-option-tick`, `nr-option-difficulty`, `nr-option-price` | A choice row or swatch: layout, theme, font, edition | `nr-option` `data-option` (layout `margin \| two-page \| compare`; theme `book \| light \| white \| dark`; font `literata \| garamond \| baskerville \| sourceserif \| atkinson`; edition key `original-en \| modern-en`), `aria-checked` |
| `nr-slider`, `nr-slider-value` | Sliders | `data-setting="text-size" \| "line-spacing" \| "paragraph-spacing" \| "margins"` |
| `nr-row-label`, `nr-row-value`, `nr-row-icon` | Label, value and icon of any `nr-aa-row`, `nr-settings-row`, `nr-menu-row`, and the Library row | — |
| `nr-restore-defaults` | "restore defaults" | — |
| `nr-menu-request` | "1 follow request" on the Profile row | — |
| `nr-header-t-dot` | The red dot on the t | — |
| `nr-ai-use`, `nr-ai-use-label`, `nr-ai-use-bar`, `nr-ai-use-resets` | The AI use foot of the t menu | — |
| `nr-offline-remove` | "Remove" in Available offline | — |

New `data-row` values: `nr-aa-row` `alignment`; `nr-settings-row` `compare-version`, `offline`. Triggers carry `aria-expanded="true"` while their panel is open (chapter line or pill, book title, Aa, t). The t carries `aria-label="Tinct menu: chat, talk, settings"` (R-174).

How each panel's checks read (so the build can be fitted without guessing): the bar and the panel both compute `background-color` = `--nr-panel` (phone drop: `--nr-paper`; phone card: `--nr-sheet`); every `nr-panel-join` computes `background-color` = `--nr-panel`, so draw the join as the panel colour clipped by a mask (`mask-image: radial-gradient(circle at 0 100%, transparent 15.5px, #000 16px)`, `100% 100%` for the right join), not as a gradient fill; that is also what `build/TESTS.md` § 6 (S2) asserts. Desktop foot radius `--nr-r-panel` (right-edge panels: bottom-left only). Text checks are exact: labels the screen shows in capitals carry `text` in capitals and `domText` in production's spelling ("LAYOUT" / "Layout"); small-caps strings carry the lower case the reader sees.

## 5. Rules to implement and how each is proved

| Rule | Proof |
|---|---|
| DR 9.2, 9.2a, 9.2b, 9.2c; R-067; N-13 | Assertion files (bar/panel/join colour, joins count and boxes, radii) + `check-new-reader-panels.mjs` (TESTS.md § 6 S2: pixels 2/8/20px above and 2/8px below the panel edge identical, join pixels at 4px and 14px), desktop and phone, light and dark, every panel. Shadow: `--nr-sh-panel` cut at the bar (`clip-path: inset(0 -140px -140px -140px)`), never on the bar |
| DR 9.3; R-072, R-073, R-081 | `nr-scrim` count in every file (0 for Aa/Advanced/Font; 1 otherwise); the t menu's scrim starts under the bar (y 56; phone y 92) |
| DR 9.4; R-068–R-071, R-175 | `nr-panel` count 1; `check-new-reader-panels.mjs` closes each on Escape, outside click, trigger and ×, focus returns; A1–A5, A7, A8 |
| DR 9.5; R-074 | `nr-panel-back` present on sub-panels, absent on Appearance (desktop) and contents |
| DR 9.6, 9.7, 9.8 | F146–F154, F161–F166 files (every option; Reading angle last; no Show compare) |
| DR 10.1, 10.2, 10.6; N-14 | F111–F116 files (ticks only on read chapters; current row `aria-current` and %; front matter) |
| DR 10.3; N-16 | F128–F131, F313, F314 files |
| DR 7.5, 7.6, 7.7; R-079, R-080 | Phone files (sheet colour and radius, drop under the bar, scrim) |
| DR 15.6, 15.6a, 15.6b; N-21 | F161–F167 files |
| DR 18.1; R-078 | Place case P5 for contents, reading now, Aa, t, Book settings (`data-place` identical, zero position writes) |
| DR 3.2 (no teal in Dark) | F114–F116: current chapter number and bar in `--nr-accent` (Dark `#b3aea4`) |
| M-10, M-11, M-12 | Manual check against `spec/motion-demo.html`, recorded in PROGRESS.md; reduced motion cross-fades (R-176) |
| Unit (TESTS.md § 6 S2) | contents model (rows, ✓ from `finished`); search grouping/order and the excerpt cut (D-211); `nrEditionLabel`; difficulty dots; preference writes are additive (old reader reads the new `tinct-lab-prefs` and back) |

## 6. Interface words (English and Danish)

Owner ruling of 8 Dec 2026 (QUESTIONS Q-001): every new or changed string goes through the copy mechanism (`app/src/i18n/newReaderCopy/s2.ts`, keys `nr.…`) with English and Danish. Production strings keep their existing keys and Danish. Rows marked "reuse" take an existing Danish word; the others are new Danish, to be listed in PROGRESS.md "For the owner".

| Key | English | Danish | Note |
|---|---|---|---|
| `nr.contents.tabContents` | Contents | Indhold | reuse (`top.contents`) |
| `nr.contents.tabNotes` | Notes & highlights | Noter og fremhævninger | new ("fremhævning" as `bar.removeHighlight`) |
| `nr.contents.titlePage` | Title page | Titelblad | new |
| `nr.contents.introduction` | Introduction | Indledning | new |
| `nr.contents.search` | Search | Søg | new (accessible name of the icon) |
| `nr.search.titles` | Chapter titles | Kapiteltitler | new; drawn in capitals |
| `nr.search.text` | In the text | I teksten | new; drawn in capitals |
| `nr.search.moreChapters` | {n} more chapters | {n} kapitler mere | new |
| `nr.search.passages` | {n} passages | {n} steder | new |
| `nr.search.showMore` | show more · {n} remaining | vis flere · {n} tilbage | new (production's "Show more · {n} remaining" had no Danish) |
| `nr.search.noMatchesFor` | No matches for “{query}”. | Ingen resultater for “{query}”. | new |
| `nr.search.suggest` | search for {word} | søg efter {word} | new |
| `nr.search.scopeAll` / `Book` / `Chats` | All / Book / Chats | Alle / Bog / Samtaler | new (production English only) |
| `nr.notes.filterAi` / `Highlights` / `Notes` / `All` | AI / Highlights / Notes / All | AI / Fremhævninger / Noter / Alle | new |
| `nr.notes.copyAll` / `nr.notes.download` | Copy all / Download | Kopiér alt / Hent | new ("Kopiér" reuse) |
| `nr.notes.emptyAll` | Nothing saved in this book yet. | Intet gemt i denne bog endnu. | new |
| `nr.notes.emptyHint` | select a passage to highlight it, or click the margin to write a note | markér et tekststykke for at fremhæve det, eller klik i margenen for at skrive en note | new (D-080) |
| `nr.notes.emptyHintTouch` | hold a passage to highlight it or write a note | hold på et tekststykke for at fremhæve det eller skrive en note | new (D-080, touch) |
| `nr.reading.label` | Reading now | Læser nu | new |
| `nr.reading.yourPdf` | (your PDF) | (din PDF) | new |
| `nr.reading.pdf` | PDF | PDF | new |
| `nr.reading.offline` | Showing books saved on this device. | Viser bøger gemt på denne enhed. | new Danish for a production line |
| `nr.menu.followRequests` | {n} follow request / {n} follow requests | {n} venneanmodning / {n} venneanmodninger | new (Danish word as `menu.followRequest`) |
| `nr.sheet.offline` | Available offline | Tilgængelig offline | new Danish for `LabOfflineRow` |
| `nr.sheet.remove` | Remove | Fjern | reuse (`bar.removeHighlight` word) |
| `nr.edition.modern` | modern english · ai | moderne engelsk · ai | new; never "Moderne Dansk" (DR 1.3 is about the Danish edition, which stays absent) |
| `nr.edition.difficulty` | difficulty | sværhedsgrad | reuse (`sheet.difficulty`) |
| `nr.edition.styleYear` | {style} · {year} | {style} · {year} | format only |

Production keys reused unchanged: `menu.chat`, `menu.talk`, `menu.catchUp`, `menu.appearance`, `menu.bookSettings`, `menu.audioSettings`, `menu.aiSettings`, `menu.library`, `menu.profile`, `sheet.layout`, `sheet.layoutMargin`, `sheet.layoutTwoPage`, `sheet.layoutCompare` and their hints, `sheet.textSize`, `sheet.advanced`, `sheet.restore`, `sheet.text`, `sheet.font`, `sheet.alignment`, `sheet.justified`, `sheet.lineSpacing`, `sheet.paragraphSpacing`, `sheet.margins`, `sheet.readingFont`, `sheet.accessibility`, `sheet.mainVersion`, `sheet.compareVersion`, `sheet.inAiSettings`, `menu.readingAngle`, `foot.chapterPercent`. "AI use" and "Resets {date}" come from `labAiAllowance.ts` as today. Theme names come from `labV2Sheet.ts` as today.

## 7. Open questions, with the proposed decision (for QUESTIONS.md, written by the S2 builder)

| # | Question | Proposed decision (README § 5 step) |
|---|---|---|
| Q1 | The panel parts (rows, values, group heads) have no fixed test ids in STATE-PAGE § 6. | Use the ids of § 4 above; the assertion files are written against them (STATE-PAGE § 6 allows new ids; step 4) |
| Q2 | Search group heads: the Copy table writes "chapter titles" / "in the text" (lower case), but the picture and `measurements.md` ("uppercase", 13px tracking 2.86px) draw capitals. | `tokens/measurements.md` ranks above `states/STATES.md` (README § 4): `text` "CHAPTER TITLES" / "IN THE TEXT", `domText` "Chapter titles" / "In the text" (step 2) |
| Q3 | Desktop "Reading now" label: `measurements.md` draws it uppercase (ui 600 11px); the phone draws small caps "reading now". | Desktop `text` "READING NOW", phone `text` "reading now"; both store "Reading now" (step 2) |
| Q4 | The scrim's colour differs between frames: margin contents `rgba(40,32,20,.1)` = `--nr-scrim-panel`, margin t menu `.12` = `--nr-scrim-menu`, spread `rgba(0,0,0,.28)` / `rgba(10,10,8,.2)` (no token), Dark margin `.1` brown while the Dark token says `rgba(0,0,0,.3)`. | Use the tokens: `--nr-scrim-panel` for contents/search/notes/reading now/edition, `--nr-scrim-menu` for the t menu and its settings panels, on every layout. Colour is asserted only where frame and token agree (margin, Book); elsewhere presence only. The spread's darker picture scrim is a pixel difference to judge by eye; if the pixel test fails there, declare it per COMPARE § 5 naming DR 2.3 (step 2) |
| Q5 | The open header control in Dark is `#e6e1d6` in F114, which is no token. | Use `--nr-ink` (Dark `#cfcac0`); colour asserted in Book only (step 2, DR 2.3) |
| Q6 | N-19 says to find saved books by reading the `tinct-offline-v3` cache; STATE-PAGE § 3 says the harness fills "the offline store that `offlineBookSaved()` reads" (the `tinct:offline-books` record). | Use `offlineBookSaved()` / `readOfflineBookRecord()` (the record production's own Available offline row trusts). The harness add-on fills exactly that record (step 3) |
| Q7 | Search title rows 3 and 4 are cut with "…" where they meet the leader (ERRATA F128–F130): CSS ellipsis keeps the full title in `innerText`, a cut in JS does not. | Cut with CSS (`text-overflow: ellipsis`); the assertion files check those two titles for presence only (step 4) |
| Q8 | The contents panel (LabContentsV2) has no Danish in production today, yet its new strings need Danish (owner ruling). | Route every string of the S2 panels through `newReaderCopy/s2.ts` with Danish (§ 6), so a Danish reader does not see a panel half in English (owner ruling Q-001; step 4) |
| Q9 | `nr-scrim` lies over the page: STATE-PAGE § 6 asks every part over the page to be in the over-page list. | Keep it out of the list: a scrim is a tint, not a part, and listing it would make all text under it a pixel region (COMPARE § 5 difference 2 would then fail on reflow) (step 4) |
| Q10 | Desktop skeletons of F147, F149, F151, F156, F158, F160, F162, F164, F167 have no foot line (ERRATA: the line stays). | Asserted as `nr-progress` "14% of chapter" at y 852 (the F159 skeleton's box) |
| Q11 | F167 (structural): an added copy; its offered modern edition's difficulty line is not the subject. | F167 asserts the price on the row, no tick on it, two edition rows, and no difficulty line on the copy's original; nothing else of the rows |
| Q12 | F145 greys books "40% ink". | Build it as 40% ink colour (not element opacity), with `aria-disabled="true"`; the file asserts `aria-disabled` only |

## 8. Checks to add in S2 (none exist yet)

- `app/scripts/check-new-reader-panels.mjs` (TESTS.md § 6, S2), wired into CI beside the other new-reader checks; runs every panel desktop and phone, Book and Dark.
- Place case P5 for every S2 panel (`check-new-reader-place.mjs`).
- Unit tests next to the new components (§ 5 last row).
- `compare.cjs --slice S2` and `--slice S1` again; old-reader baseline (COMPARE § 8).
