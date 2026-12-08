# Production map — the live reader, part by part

What this file is: a tour of the reader as it runs in production today, with the file and line of every part the redesign touches.
When to read it: before you restyle or change any part of the reader, to find where it lives, what stores its state, and which tests guard it.
The frame-by-frame view is [`STATES.md`](STATES.md). Behaviour production does not have is in [`NEW-BEHAVIOUR.md`](NEW-BEHAVIOUR.md).

All paths are repo-relative, on `origin/main` at `19b8f1e`. Lines move: if a line no longer matches, search for the quoted name. `LabApp.tsx` is 9,320 lines and `lab.css` is 8,274 lines at that commit.

## 1. Entry points

| What | Where | Notes |
|---|---|---|
| The page | `/reader` served from `app/dist/app.html`; bundle entry `app/src/main.tsx` | The Worker serves the bundle at no other reader path. |
| Which reader mounts | `app/src/main.tsx:62-96` | Four mounts in `render()` (`:94-98`): a reader's own book (`UserBookReader`), free mode (`LabApp sharedReader`), the shared reader (`LabApp sharedReader`), and the old non-shared reader (`LabApp marginPhone=…`). |
| Shared reader switch | `app/src/lab/sharedReader/sharedReaderFlag.ts:1-8` | `?sharedReader=1` or the build default `VITE_SHARED_READER_DEFAULT`. The redesign applies to the shared reader only. Always pass `sharedReader=1` in tests. |
| Boot order | `app/src/main.tsx:103-153` `begin()` | Native redirect, margin-frame escape, latest-book redirect (`continueLatestDestination`, `app/src/lab/continueLatest.ts`), registering added books, stored-content migrations (4 s cap), then render. |
| Old margin preview | `app/src/main.tsx:139-152`, `app/src/lab/marginPreview/` | A framed legacy reader (`?margin=1`, key `tinct:margin-preview`). The shared reader bypasses it. Do not restyle it. |
| A reader's own book | `/reader?userBook=<hex>` → `app/src/lab/userBook/UserBookReader.tsx` | Renders `LabApp` for text; PDFs' original pages use `app/src/lab/sharedReader/pdf/PdfOriginalReaderShell.tsx`. |
| Free mode | `/reader?book={id}&mode=free` → `app/src/lab/freeMode/freeMode.ts:114` `FREE_MODE`; guard installed first at `app/src/main.tsx:2` | The shared reader as a guest. |
| Address parameters | `app/src/lab/labRoute.ts:71-82` (`layout=phone\|desktop`), `app/src/lab/labDesktopLayout.ts:109` `chosenDesktopReaderLayout()` (`view=margin\|two-page\|compare`) | `layout` forces the surface for QA. `view` picks the desktop layout and is stored. |
| Library hand-off | `app/src/lab/labReaderHandoff.ts:15` `LAB_READER_HANDOFF_KEY = 'tinct:lab-reader-handoff'` (sessionStorage) | How the library tells the reader which book, edition and place to open. |
| Scene and share links | `app/src/lab/labSceneHandoff.ts:1-12`; `app/src/worker/routes/share.ts:216` `handleShareApi()`, `:265` `handleSharePage()`; routes at `app/src/worker.ts:382-385` | `/read/{book}/{scene}` and `/q/{id}` land in the reader with a selection. |

## 2. `LabApp` — the one component

`app/src/lab/LabApp.tsx:581` `export function LabApp(…)`; props at `:493` `LabAppProps`. Everything below hangs off it.

| Landmark | Line | What |
|---|---|---|
| Surface test | `:637-641` `isPhone`, `showPhoneChrome` | Phone or desktop. |
| `marginPhone` | `:651` | Shared reader on a phone: phone pages with the new bar and cards. |
| Preferences state | `:669` `prefs`, `:856` `updatePrefs` | Read from and written to `tinct-lab-prefs`. |
| Theme | `:742` `resolvedTheme` | `system` resolves to light or dark here. |
| Desktop layout state | `:759` `desktopCompareActive`, `:760` `privateDesktopClassic` (two-page), `:780-785` default and `view=` link | See § 3. |
| Panel state | `:814` `bookSwitcherOpen`, `:946-947` `contentsNotebook`, `contentsSearch`, `:987` `superSheet` | One piece of state per panel. |
| Quiet lines state | `:973` `recentChapterReturn`, `:976` `furtherPlace`, `:982` `notebookReturn` | The "continue from" and "back to reading" buttons. |
| Header visibility | `:985` `readerControlsVisible` | Two-page only. |
| Chapter notes, catch-up | `:997-999` `chapterNotes`, `desktopChapterCards`, `desktopCatchup` | Primer, summary, catch me up. |
| Reduced motion | `:1013-1021` `reducedMotion` | Media query, or e-ink. |
| Page turn | `:1050-1061` `pageTurn` (220 ms) | Drives `data-page-turn`. |
| Layout flags | `:1187` `continuousReader` (margin reader), `:1200` `bookScroll`, `:1214-1215` `desktopPaging`, `desktopSpread` | Which reading surface renders. |
| Account prompt | `:1260` `accountPrompt` | Guest limits. |
| Hooks | `:1624` `useLabAsk`, `:1750` `useLabListen`, `:1775` `useLabListenTrial`, `:1784` `useLabReadingYear`, `:1870` `useLabPositionSync`, `:2861` `useLabHighlights`, `:2910` `useLabAutoOffline`, `:5755` `useLabDictation` | The reader's engines. |
| Write suspension | `:1842` `handoffWritesSuspended` | Blocks place writes during hand-off. |
| First-place wait | `:2109` `initialResolving` | Hides the page until the place is known. |
| Theme on `<html>` | `:2439-2456` | Sets `data-theme` and the browser theme colour. |
| Commands | `:7061-7083` | Single-key commands (§ 12). |
| Root element | `:7798-7830` | `data-testid="lab-root"`, classes `is-phone` / `is-desktop`, `data-theme`, `data-lab-layout`, `data-chrome-state`, `data-reader-controls`. |
| Header | `:7871-8031` | § 5. |
| Panels | `:8033` `<LabBookSwitcher>`, `:8043` `<LabSuperMenu>`, `:8052-8120` `<LabV2Sheet>`, `:8924-8966` `<LabContentsV2>` | § 8. |
| Load error | `:8206-8220` `lab-reader-load-error` | Edition or chapter failed to load. |
| Page wrap | `:8228` `.lab-page-wrap` (`is-resolving`) | Holds the reading surface. |
| Compare | `:8233` `lab-compare-divider`, `:8495-8519` compare pane | § 3. |
| Modern English wait | `:8235` `<LabModernWait>`, `:8250` `<LabModernReadyNotice>` | § 13. |
| Reading surfaces | `:8290` `<BookScrollReader>`, `:8369` `<ContinuousReader>`, `:8523` `<LabNativePaginator>`, `:8540` `<LabDesktopPaginator>` | § 3. |
| Talk | `:8590` `<LabVoiceDesktopPanel>`, `:8968` `<LabVoiceCall>` | § 10. |
| Narration notices | `:8634-8642` `lab-narration-error` | § 11. |
| Quiet-line buttons | `:8644-8673` | `lab-notebook-return`, `lab-continue-further`, `lab-continue-chapter`, `lab-back-to-voice`. |
| Phone foot | `:8676-8731` | Page-turn rail and `lab-chapter-progress`. |
| Audio controls | `:8733-8765` desktop dock, `:8782-8830` phone bar | § 11. |
| Account sheet | `:8915` `<LabAccountSheet>` | § 9. |
| Cards on the phone | `:8985` `<LabPhoneCard>`, `:9019` `<LabPhoneBar>` | §§ 6, 7. |
| Undo notices | `:9039-9040` `source-margin-undo`, `lab-undo-notice` | § 7. |
| Selection | `:9087` `<SelectionPopup>` | § 6. |
| Share | `:9287` `<LabShareSheet>` | § 7. |

## 3. Layout modes and how one is chosen

| Mode (design name) | Production name | Rendered by | Chosen when |
|---|---|---|---|
| Margin reader | `margin`; `continuousReader` true (`LabApp.tsx:1187`) | `app/src/lab/sharedReader/ContinuousReader.tsx` (`LabApp.tsx:8369`), or `BookScrollReader.tsx` (`:8290`) when whole-book scroll is on (`:1200`); margin column `sharedReader/SourceMarginRail.tsx`; left minimap `sharedReader/SourceMinimap.tsx` | Desktop default (`labDesktopLayout.ts:77-79` `defaultDesktopReaderLayout()`), an iPad upright and a phone sideways from 740 px (`:86-99` `readsMarginOnHandheld()`). |
| Two-page spread | `two-page`; `privateDesktopClassic` true (`LabApp.tsx:760`); `desktopPaging`, `desktopSpread` (`:1214-1215`) | `app/src/lab/LabDesktopPaginator.tsx` (`LabApp.tsx:8540`) | Reader's choice in Appearance; default on an iPad in landscape. |
| Compare | `compare`; `desktopCompareActive` (`LabApp.tsx:759`), `desktopCompareEnabled` (`:1158-1160`) | Compare pane `LabApp.tsx:8495-8519`, divider `:8233`; model `app/src/lab/labCompare.ts` | Reader's choice; needs `prefs.compareOpen` and two different editions. |
| Phone | `showPhoneChrome` (`LabApp.tsx:637-641`) | `app/src/lab/LabNativePaginator.tsx` (`LabApp.tsx:8523`); pagination in `app/src/lab/labHearing.ts` | `isLabPhoneSurface()` `app/src/lab/labChrome.ts:141-157`: `layout=phone`, an iOS handheld, a touch screen up to 430 px wide, a window up to 430 px, or the media query `LAB_PHONE_QUERY` (`labChrome.ts:111`: `(max-width: 899px), ((max-width: 1024px) and (orientation: portrait))`). |
| Phone sideways | Margin reader on a handheld | As margin reader | `readsMarginOnHandheld()`, `labDesktopLayout.ts:86-99`. |
| Tablet upright | Margin reader with `data-margin-room="tablet-portrait"` | As margin reader; `marginReaderRoom()` `labDesktopLayout.ts:102` | iPad upright. |
| Tablet flat | Two-page | As two-page | `defaultDesktopReaderLayout()` returns `two-page` for `ipad-landscape`. |
| One pane | Does not exist | — | New: see [`NEW-BEHAVIOUR.md`](NEW-BEHAVIOUR.md) N-05. The CSS breakpoint it uses is `lab.css:4306` `@media (max-width: 1100px)`. |

The stored choice per book: `app/src/lab/labDesktopLayout.ts:5` key `tinct:reader-desktop-layout` (`readDesktopReaderLayout()`, `storeDesktopReaderLayout()`); written from `LabApp.tsx:785`, `:2047`, `:4955`. Layout names and hints shown in Appearance: `app/src/i18n/readerCopy.ts:58-64`.

Device classes: `labDesktopLayout.ts:65-69` `readerDeviceClass()` returns `desktop`, `ipad-landscape`, `ipad-portrait`, `phone-landscape` or `phone-portrait`.

Tests: `app/src/lab/labDesktopLayout.test.ts`, `LabV2Sheet.layout.test.tsx`, `LabApp.compareDefault.test.tsx`, `LabV2Compare.test.tsx`, `labCompare.test.ts`. Scripts: `app/scripts/check-reader-panels.mjs`, `check-reader-spread.cjs`, `check-reader-fold.mjs`, `check-book-scroll.mjs`, `check-reader-resize.cjs`, `check-shared-phone-parity.mjs`.

## 4. Text, pages and the chapter frame

| Part | Where |
|---|---|
| One paragraph and its words | `app/src/lab/LabPassage.tsx` (`.lab-passage`, `.lab-hearing-line`, `.lab-hearing-word`; verse marks `:173` `.lab-verse-mark`; verse lines and speakers `:237-262`) |
| Chapter head | `app/src/lab/LabChapterHeading.tsx:55-152` (book-opening block `:83-98`; long title rule `:87` `title.length > 64` → `is-long-title`; start pills "✧ Primer" `:114-152`) |
| Chapter end | `app/src/lab/LabChapterEnd.tsx:6-51` (Summary, Quiz me, Next chapter →, save-place box); paging `app/src/lab/labChapterEndPaging.ts`; copy `readerCopy.ts:247-252` `end.*` |
| Paragraph styling rules | `app/src/lab/labParagraphStyle.ts` (`:119-140` `looksLikeHeading()`, `:252` `bookOpening()`, `:261` `chapterDividers()`) |
| Verse lines for poems and plays | `app/src/lab/labVerseLines.ts` (sidecar `/data/editions/{bookId}-lines.json`); Shakespeare layout pref `labPrefs.ts:120`, `:244` |
| Hyphenation | `app/src/lab/labHyphenate.ts`, `labHyphenPlan.ts`, `labHyphenCore.ts`; CSS `lab.css:321-338` |
| Phone pagination and page metrics | `app/src/lab/labHearing.ts`; `app/src/lab/labChrome.ts:901-1100` (`labReadablePageHeightPx()`, `measureLabPageMetrics()`) |
| Page turn | `LabApp.tsx:5248` `goNext()`, `:5319` `goPrev()`; state `:1050-1061`; CSS `lab.css:627-650` (190 ms keyframes; reduced motion sets `animation: none`) |
| Foot progress | `LabApp.tsx:8696-8719` `lab-chapter-progress`; mode `:719-721`; `labPrefs.ts:595` key `tinct:reader-progress-mode`, `:827` `labReaderProgressLabel()`; copy `readerCopy.ts:255-258` `foot.*` |
| Book text source | `app/src/lab/labSource.ts`; chapter packs under `/data/editions-chapters/{bookId}-{editionKey}/` (`app/src/lab/labOfflineBook.ts:61`); whole edition `/data/editions/{bookId}-{editionKey}.json` |
| Editions and labels | `app/src/data/bookRegistry.ts` (Bible `:132-183`, Moby-Dick `:1560`); `app/src/lab/editionDifficulty.ts:126-134` `editionDifficulty()`, `readerEditionLabel()` |
| Bible | `app/src/data/bibleEditionChapters.ts` (one chapter numbering for every translation); tree `app/src/lab/labContentsTree.ts:13-25`, `labBibleTree.ts` |
| First-visit hint | `app/src/lab/marginFirstHint.tsx:9-15`; `LabApp.tsx:7545-7547`; copy `readerCopy.ts:243-244` `start.firstHintDesktop`, `start.firstHint`; used flag `app/src/lab/labSelectionActions.ts:21` `tinct:selection-actions-used` |

Production has no drop capital, no engraved initial and no per-book cloth colour. `LabApp.tsx:8277` passes the registry's `coverColor` as `ground` to the chapter cover only.

Book page numbers: production prints a folio on each two-page leaf (`LabApp.tsx:8519-8520`, `labPageFolio()` `labPrefs.ts:702`) from `labBookPageEstimate()` (`labPrefs.ts:780`, called at `LabApp.tsx:4282`): pages before the open chapter are estimated as words ÷ measured words per page, pages inside it are counted. It has no page number for any other chapter (NEW-BEHAVIOUR.md N-04).

Tests: `LabChapterHeading.test.tsx`, `labParagraphStyle.test.ts`, `labHearing*.test.ts`, `labHyphen*.test.ts`. Scripts: `check-chapter-pages.mjs`, `check-page-break-lines.mjs`, `check-hyphenation-hardening.mjs`, `check-shakespeare-layout.mjs`, `check-chapter-end-leaf.cjs`, `check-bare-verse-numbers.mjs`.

## 5. Header

`LabApp.tsx:7871-8031`.

| Control | Line | Opens |
|---|---|---|
| Back to library | `:7938` (`lab-free-back` in free mode); `readerCopy.ts:110` `top.backToLibrary` | `/library` |
| Book title | `:7951` | Reading now (`bookSwitcherOpen`) |
| Chapter line | `:7964-7970` (`paintedChapterLabel`) | Contents (`tocOpen`) |
| Notebook button | `:7996` `lab-header-notebook` | Notebook overlay. The design removes it. |
| Aa | `:8011` | Appearance (`superSheet = 'reading'`) |
| t | `:8014` `<LabSuperButton>` (`app/src/lab/LabSuperButton.tsx:53`, `:128`: accessible name `menu.name` "Menu") | The t menu |
| Play | In the header controls group | Starts narration (`listen.play`) |

Header fade: only the two-page layout dims it. `lab.css:7318-7327` sets opacity .32 on `.lab-header-work`, `.lab-header-chapter`, `.lab-header-controls` when `[data-desktop-paging="true"][data-reader-controls="hidden"]`. `LabApp.tsx:5240-5246` `quietDesktopAfterTurn()` hides controls after a page turn. In the margin reader `data-reader-controls` is always `desktop` (`LabApp.tsx:7827-7829`). Production's header has no edition control: edition changes go through Book settings or the commands `o` and `m`.

Phone header and its version pill: `LabApp.tsx:1413`, `:6205-6215`, `:8262-8269` (`LAB_V2_VERSION_PILL_MS`).

Tests: `LabApp.chromeV2.test.tsx`, `LabSuperButton.test.tsx`. Scripts: `check-reader-chrome-polish.mjs`, `check-shared-reader-menu.mjs`.

## 6. Selection bar

| Part | Where |
|---|---|
| Desktop bar | `app/src/components/reader/SelectionPopup.tsx:460-481`; `app/src/components/reader/SelectionDeskBar.tsx:279-333` buttons (`lab-dbar-*`), `:351-360` in-place ask field, `:363-378` More menu (`lab-desk-more`, `lab-dmore-{id}`), `:20-32` `DESK_MORE_ROWS`, `:35-37` `DESK_SWATCH`; CSS `app/src/components/reader/selectionDeskBar.css` (a dark bar) |
| Phone bar | `app/src/lab/marginPhone/LabPhoneBar.tsx:170` `lab-phone-bar`, `:180-205` buttons (`lab-pbar-*`), `:209-212` More (`lab-phone-more`, `lab-pmore-{id}`) |
| Copy | `app/src/i18n/readerCopy.ts:126-156` `bar.*` and `more.*`; colours `:157-161` `color.*` |
| Long-press timing | `app/src/lab/labChrome.ts:1283-1285` (160 ms on pages, 420 ms where touch scrolls) |
| Define | `app/src/components/reader/useDefine.ts`, `DefinitionFallback.tsx`, `contextualLookup.ts`; `LabPhoneBar.tsx:211` `withDefine` |

Tests: `SelectionDeskBar.test.tsx`, `SelectionPopup.test.tsx`, `marginPhone.test.tsx`, `labSelectionActions.test.ts`. Scripts: `check-desktop-selection.cjs`, `check-reader-selection-release.mjs`, `check-compact-popup.cjs`.

## 7. Highlights, notes, cards, share

| Part | Where |
|---|---|
| Highlight record | `app/src/lab/labHighlights.ts:22-47` `LabHighlight` (word ranges, `color`, `note`, `kind: 'chapter'`); storage key `:91` `tinct-lab-highlights` |
| Colours | `app/src/types/index.ts:296-298` `HighlightColor` = gold, rose, sage, sky, lavender; `HIGHLIGHT_COLORS` |
| Hook and sync | `app/src/lab/useLabHighlights.ts:53`; `app/src/lab/labHighlightSync.ts`; undo text `app/src/lab/labHighlightUndo.ts:47-55`; undo window `LabApp.tsx:335-336` `MARGIN_UNDO_MS = 6000` |
| The marker stroke | `app/src/lab/careHighlight.ts:17` `CARE_INKS`, `:29` `CARE_INKS_NIGHT`, `:66` `careStroke()`, `:104` `careStrokeBox()` |
| Marks from another edition | `app/src/lab/sharedReader/crossEditionMarks.ts` (`:33` `carriesAcross()`) |
| Note editor | `app/src/lab/notes/NoteField.tsx:25-75` (B / I / • row `note-format`; "Done" on the phone), `NoteView.tsx`, `noteMarkdown.ts`, `notes.css`; used at `app/src/lab/marginPhone/LabPhoneCards.tsx:425` |
| Chapter notes (primer, summary) | `app/src/lab/LabChapterNotesSheet.tsx`; `LabApp.tsx:6310` `openChapterNotes()`; storage `app/src/lab/labChapterNotes.ts:15-16` `tinct:chapter-notes`, `tinct:explanations` |
| Desktop cards | `LabApp.tsx:7195` `ResponseCard`, `:7456` margin card content; `app/src/lab/sharedReader/LabDesktopCard.tsx:67-74`; margin placement `SourceMarginRail.tsx:245-309`; two-page placement `sharedReader/desktopCardPlace.ts`; kinds `sharedReader/sharedReaderCards.ts:12` |
| Phone cards | `app/src/lab/marginPhone/LabPhoneCard.tsx`, `LabPhoneCards.tsx:126-160` `PhoneStreamAnswer` (loading, streaming, ready, error), `:257-340` quiz card |
| Card copy | `readerCopy.ts:164-206` `card.*`, `:207-219` `quiz.*`, `:226-230` `rail.*` |
| Card saving | `app/src/lab/useLabAsk.ts:438-460` `storeCardHistory()` (device first, then the account) |
| Share as image | `app/src/lab/LabShareSheet.tsx:85` default options, `:345-366` controls; image `app/src/share/shareLayout.ts`, `shareSvg.ts`; Worker `app/src/worker/routes/share.ts` |

Tests: `labHighlights*.test.ts`, `useLabHighlights*.test.tsx`, `highlightColours.test.ts`, `noteEditor.test.ts`, `noteMarkdown.test.ts`, `LabDesktopCard.test.tsx`, `SourceMarginRail.test.tsx`, `desktopCardPlace.test.ts`, `crossEditionMarks.test.ts`, `LabShareSheet.test.tsx`. Scripts: `check-shared-reader-cards.mjs`, `check-shared-reader-notes.mjs`, `check-note-formatting.mjs`, `check-phone-cards.mjs`, `check-phone-card-steady.mjs`, `check-cross-chapter-highlights.mjs`, `check-opening-highlights.cjs`.

## 8. Panels

| Panel (design name) | Production | Where |
|---|---|---|
| Contents | `LabContentsV2` | `app/src/lab/LabContentsV2.tsx:401-427` (panel, tabs, crumbs, tree), `:295-316` rows, `:303` row status, `:425` Introduction row; tree model `app/src/lab/labContentsTree.ts:13`; CSS `app/src/lab/labContentsV2.css` |
| Search | An overlay inside contents | `LabContentsV2.tsx:406` search button, `:429-431` field ("Search book or chats…"), `:443` scopes All / Book / Chats, `:446-451` results; search `app/src/lab/labContents.ts:63` `searchContents()`; Ctrl+F opens it (`LabApp.tsx:947`) |
| Notes & highlights | "Notebook" overlay | `LabContentsV2.tsx:31` `NOTEBOOK_FILTERS`, `:34` `NOTEBOOK_EMPTY`, `:432` Copy all / Download, `:452-454` rows; label `app/src/lab/labSuperMenu.ts:47` `LAB_NOTEBOOK_LABEL`; export `sharedReader/sharedReaderNotebook.ts` |
| Reading now | `LabBookSwitcher` | `app/src/lab/LabBookSwitcher.tsx:60-104`; `LabApp.tsx:8033` |
| Aa (Appearance, Advanced, Font) | `LabV2Sheet` layers `reading`, `advanced`, `font` | `app/src/lab/LabV2Sheet.tsx:364-450` Appearance (layouts `lab-v2-layout-{layout}`, whole-book scroll `lab-v2-book-scroll`, themes `lab-v2-theme-{theme}`, size `lab-v2-size`), `:336` Advanced, `:334` Font; titles `app/src/lab/labV2Sheet.ts:112-130`; themes list `labV2Sheet.ts:42-47` |
| t menu | `LabSuperMenu` | `app/src/lab/LabSuperMenu.tsx:159-225` (`lab-super-menu`, rows `lab-super-row-{id}`); row model `app/src/lab/labSuperMenu.ts:119-141` `labSuperMenuRows()` (phone rows `:104-113`, settings groups `:40-44`); copy `readerCopy.ts:27-47` `menu.*` |
| Book settings | `LabV2Sheet` layers `editions`, `mainEdition`, `compareEdition` | `LabV2Sheet.tsx:451-497`, picker `:265-275`, edition rows `:531-562` (missing Bible book `:531-549`, modern offer); offline row `app/src/lab/LabOfflineRow.tsx:70-72` |
| Audio settings | `LabV2Sheet` layer `audio` | `LabV2Sheet.tsx:284-312` voices and speed, `:513-521`; voices from `/api/narration/voices` (`app/src/worker/routes/narration.ts:192`) |
| AI settings | `LabAiSettings` | `app/src/lab/LabAiSettings.tsx:21-40` `AI_SETTINGS_COPY`, `:93-135` General, `:212` reading angle; prefs `app/src/lab/labAiPrefs.ts`; CSS `aiSettingsDialog.css` |
| Catch me up | `LabCatchUpSheet` | `app/src/lab/LabCatchUpSheet.tsx:204-266`; `LabApp.tsx:999`, `:6995`, `:7443` |
| Account sheet | `LabAccountSheet` | `app/src/lab/LabAccountPrompt.tsx:24-73` |

Phone sheets ride on the keyboard through `app/src/lab/labChrome.ts:309-629` (visual viewport) and `useLabKeyboardDock.ts`; swipe to close `useSwipeDownClose.ts`; the Back button closes panels through `useBackCloses.ts`.

Tests: `LabContentsV2.test.tsx`, `LabContentsV2.notes.test.tsx`, `LabBookSwitcher.test.tsx`, `LabV2Sheet.test.tsx`, `LabV2Sheet.layout.test.tsx`, `LabV2Sheet.guestVoices.test.tsx`, `LabAiSettings.test.tsx`, `LabCatchUpSheet.test.tsx`, `LabApp.sharedReaderSwitcher.test.tsx`, `LabApp.notebookReturn.test.tsx`. Scripts: `check-reader-panels.mjs`, `check-reader-appearance.mjs`, `check-shared-reader-menu.mjs`, `check-follow-request-t-dot.mjs`, `check-free-mode-t-menu.mjs`.

## 9. Ask, chat, limits

| Part | Where |
|---|---|
| Engine | `app/src/lab/useLabAsk.ts:179` `useLabAsk()`; requests `app/src/lab/labAsk.ts`, `labCompanion.ts`; reader-facing errors `labCompanion.ts:297-311` `LabChatError`; lookup wait lines `:53-55` |
| Chat pane | `app/src/lab/LabAskPane.tsx:602` `lab-ask-pane`, `:630-683` thread, `:633` "{n} earlier messages", `:467` `lab-ask-notice`, `:470-473` dictation status, `:562` `lab-ask-mic`; placeholder `LabApp.tsx:7174` "Ask about {chapter}…" |
| Chat history | `app/src/lab/labChatHistory.ts` (per book; account writes through `commit_user_data` with a rev, `:29`, `:895`); talk history `labTalkHistory.ts` |
| Dictation | `app/src/lab/useLabDictation.ts:30-41` (`DICTATION_MAX_SECONDS = 60`, `DICTATION_COPY`) |
| Guest limit | `app/src/lab/labAccountPrompt.ts:28-35` (`LAB_AI_ACTIONS_KEY = 'tinct:lab-ai-actions'`, `LAB_FREE_AI_ACTIONS = 10`, `gateLabAiAction()`); sheet copy `app/src/lab/labCopy.ts:77-86` |
| Allowance | `app/src/lab/labAiAllowance.ts:10-24` `AI_USAGE_COPY`, `:28-45` shape; bar `app/src/lab/LabAiUsageBar.tsx`; switch `app/src/aiAllowanceSwitch.ts` `AI_ALLOWANCE_ENFORCED`; Worker `app/src/worker/lib/aiAllowance.ts` |
| AI text that is cached | Primer and summary: `app/src/companion/primerParse.ts`, `primerPrompt.ts`, `app/src/recapSummary.ts`, `app/src/lab/useRecapPreparation.ts` |
| Offline wording | `app/src/lab/labCopy.ts:71` `askUnavailable`, `:74` `offlineCast` |

Tests: `LabAskPane.test.tsx`, `LabAskPane.thread.test.tsx`, `LabAskPane.desktopBehavior.test.tsx`, `LabApp.noChatPill.test.tsx`, `LabApp.chatReturnPlace.test.tsx`, `labCompanion.test.ts`, `labAccountPrompt.test.ts`, `labAiAllowance.test.tsx`, `app/src/worker/lib/aiAllowance.test.ts`. Scripts: `check-chapter-chat.cjs`, `check-chat-return-place.mjs`, `check-chat-history-order.cjs`, `check-reader-mobile-chat-cards.mjs`.

## 10. Talk (voice)

| Part | Where |
|---|---|
| Desktop panel and pill | `app/src/lab/LabVoiceDesktop.tsx:87-170` `LabVoiceDesktopPanel`, `:172-243` `LabVoicePill` |
| Phone call | `app/src/lab/LabVoiceCall.tsx:114-140` |
| Status and copy | `app/src/lab/labVoiceCall.ts:19-51` `LabCallStatus`, `LAB_CALL_COPY` |
| Orb, speed | `app/src/lab/VoiceOrb.tsx`; `LabTalkSpeedControl.tsx`, `labTalkSpeed.ts` |
| Session | `app/src/voice/GrokVoiceSessionController.ts` (`:385` "Microphone disconnected. Reconnect to continue."); microphone `app/src/voice/microphoneRequest.ts:24-31`; tools the voice can call `app/src/voice/tinctTools.ts:93-180`, adapter and undo `app/src/lab/labVoiceControls.ts`, `LabVoiceActionPanel.tsx` |
| Guest trial | `app/src/lab/labAccountPrompt.ts:139-151` (`tinct:lab-talk-trial`: one call a day, two minutes) ; `useLabAsk.ts:807-822` |
| Background | `docs/voice-grok-2026-09-18.md` |

Tests: `LabVoiceDesktop.test.tsx`, `LabVoiceCall.test.tsx`, `LabApp.voiceCall.test.tsx`, `LabApp.guestTalk.test.tsx`. Scripts: `check-grok-reader.mjs`, `grok-voice-smoke.mjs`.

## 11. Narration (audio)

| Part | Where |
|---|---|
| Engine | `app/src/lab/useLabListen.ts:414` `useLabListen()`; narration requests `app/src/lab/labNarration.ts`; clip buffer `narrationClipBuffer.ts`; prefetch `useNarrationPrefetch.ts` |
| Chapter time | `useLabListen.ts:2482-2506` `estimatedClipDuration()` and `chapterTimeline` (real clip durations where known, else characters ÷ 14 per second); returned as `chapterTime`, `chapterDuration`, `chapterDurationEstimated` at `:2689-2691`; `:2508` `seekChapter()` |
| Desktop dock | `LabApp.tsx:8733-8765` `lab-desktop-audio-dock`: speed, back 15 s, play/pause, forward 30 s, title, `lab-audio-ai-label` "{edition} · AI narration", chapter slider, Talk, dismiss. The time is drawn only as the slider. |
| Phone bar | `LabApp.tsx:8782-8830`: pause, back 15 s, speed, forward 15 s, Talk |
| When the controls show | `LabApp.tsx:3942-3955` `pausedTransportVisible`, `audioBarActive`, `desktopAudioBarActive` |
| Speed | `app/src/lab/LabAudioSpeedPopover.tsx:4-6` (`AUDIO_SPEED_MIN = 0.5`, `AUDIO_SPEED_MAX = 3`, `AUDIO_SPEED_STEP = 0.25`), `:28-33` one row with Slower and Faster |
| Spoken word and trail | `lab.css:371-416` (`.lab-hearing-word`, `.is-spoken`); word click seeks: `LabApp.tsx:3121` `seekAudioToWord` |
| Per-paragraph play | `app/src/lab/LabParagraphListen.tsx`. The design removes it. |
| Back to the voice, Listen from here | `LabApp.tsx:325` (500 ms), `:5613-5690`, `:8668-8673`; `app/src/lab/labListenFromHere.ts` |
| Chapter boundary | `useLabListen.ts:227` `nextChapterAudio`, `:977`, `:1251` (no pause between chapters), `:216` `titleClip`, `:1681-1687` |
| Listening keeps the place | `app/src/lab/labListenPlace.ts` (rules) |
| Errors | `LabApp.tsx:8634-8642` (messages and "Retry"), `:8911-8914` `lab-audio-unavailable`; `useLabListen.ts:2054` stalled |
| Guest trial | `app/src/lab/useLabListenTrial.ts:25-93`, `app/src/lab/labListenTrial.ts:14` `tinct:lab-listen-trial` (five minutes a day) |
| Label | `app/src/lab/labCopy.ts:70` `aiNarration: 'AI narration'` |

Tests: `useLabListen*.test.tsx`, `labAudioDock.test.ts`, `LabApp.narrationRouting.test.tsx`, `labListenPlace.test.ts`, `useLabListenTrial.test.tsx`. Scripts: `check-listen-keeps-place.mjs`, `check-listen-from-here.mjs`, `check-audio-speed-popover.mjs`, `check-shared-reader-narration.mjs`, `check-phone-audio-player.mjs`, `check-inline-audio-loading.mjs`, `check-desktop-word-sync.cjs`, `check-narration-gaps.mjs`.

## 12. Keyboard

`LabApp.tsx:7061-7083`: `c` chat, `t` Talk, `p` listen, `r`, `j` and `k` page, `]` and `[` chapter, `i` contents, `e` Book settings, `o` original, `m` modern, `x` compare, `b`, `l`, `s`, `v`, `a` profile, `f` full screen. Page keys `app/src/lab/labChrome.ts:1142` `labKeyboardPageDirection()`; undo `:1154`; find `:1168`. Margin-reader scrolling keys `app/src/lab/sharedReader/readerScrollKeys.ts:22-37`. Full screen `LabApp.tsx:1433` `toggleFullscreen()`, `:7860-7869`. All of these are kept ([`../spec/INTERACTION.md`](../spec/INTERACTION.md) R-032).

Focus styles: 33 `:focus-visible` rules in `lab.css`. Script: `check-reader-scroll-keys.mjs`.

## 13. Edition change, Modern English, Compare

| Part | Where |
|---|---|
| Change edition | `updatePrefs({ ...prefs, primaryEdition })`: commands `LabApp.tsx:7071-7072`, Book settings `LabV2Sheet.tsx:531-562`; place kept through `app/src/lab/labEditionAnchors.ts`, `labEditionSwitch.ts` |
| Modern English being written | `app/src/lab/LabModernWait.tsx:26-39` `MODERN_WAIT_COPY`, `:41-94`; API `app/src/lab/labModernEdition.ts`, `labModernEditionApi.ts` |
| Compare | § 3; why Compare is unavailable: `readerCopy.ts:79-86`; alignment `app/src/lab/labVerseAlignment.ts`, `labCompare.ts` |

Scripts: `check-resume-saved-edition.mjs`, `check-compare-pair-kept.mjs`, `check-edition-holds.cjs`.

## 14. Position and sync — do not break these

The reader's place is the most guarded part of the code. Restyling must not change when or what it writes.

| Module | Role |
|---|---|
| `app/src/lab/labPosition.ts` | The model. `:33-53` keys and timings (`tinct-lab-position`, dwell 25 s, debounce 1 s, `LAB_INITIAL_CLOUD_WAIT_MS = 3_000`, write arm 30 s); `:74` `LabBookPlace`; `:113` `LabPositionState`; `:180-205` finished chapters; `:535` `shouldApplyCloudBookPlace()`; `:558` `shouldFollowLateCloudResume()`; `:570` merge; `:739` `createLabPositionController()`; `:908-929` recent chapters |
| `app/src/lab/labPositionStore.ts` | Device and account storage. `:95` read, `:192` write, `:257` `fetchLabPositionCloud()`, `:294` `putLabPositionCloud()` (route `/api/lab-position`), `:317` `createLabPositionSync()` |
| `app/src/lab/useLabPositionSync.ts` | The hook: `:252` `useLabPositionSync()`, `:450` settles after the cloud wait, `:575-592` a late account place |
| `app/src/lab/labRestoreTarget.ts` | Landing on the restored place and retrying (`:72` `restoreLanded()`, `:80` three retries, `:99` `holdPlaceWrite()`) |
| `app/src/lab/labFurtherPlace.ts` | "Further on another device" (`:30`, `:50`, `:67`) |
| `app/src/lab/labReaderHandoff.ts`, `readerBoot.ts`, `readerBootEntry.ts` | The place at boot |
| `app/src/lab/labListenPlace.ts` | Place while listening |
| `app/src/lab/labReadingTime.ts`, `app/src/readingTime/model.ts:39-44` | Reading-time ledger (`LedgerRow { day, bookId, read, listen }`) |
| `app/src/services/storage.ts`, `app/src/services/supabaseStorage.versioning.ts` | Versioned account writes |

Rules that hold for every change (from `AGENTS.md` on `origin/main`, "Reader And Position Invariants", `AGENTS.md:303-326`; `CLAUDE.md` on `origin/main`, "Reading-position invariants", says they apply to `src/lab/labPosition*`):

1. A saved place is a tuple: `bookId`, chapter, page and paragraph always belong together. Never write one from render state while another is stale.
2. `labPositionStore.ts` through `useLabPositionSync.ts` is the only writer of saved places. Render state in `LabApp.tsx` is never the saved tuple.
3. Any path that changes the book re-derives chapter and place for the new book.
4. No place write while a panel, sign-in, hand-off or loading state is in front of the reader (`LabApp.tsx:1842` `handoffWritesSuspended`; `:2109` `initialResolving`). A new panel, title page or The End page must suspend writes the same way.
5. A backward chapter write needs a recent user-navigation signal.
6. A place read from the device or the account is checked against the book's real structure before use.
7. No place write in the render where the book id has just changed.
8. Reading-history and reading-time writes need a ready place in the same book.
9. Account writes go through `commit_user_data` with an expected revision; deletes are tombstones (`value: null`).
10. Listening is reading: the place follows the voice and is saved as it goes, not only at Play and Pause.
11. Any view change (layout, edition, theme, font, text size, panel, card) saves the place first and returns to the same paragraph.
12. Chat history is per book; every stored message carries its `bookId`.

Tests to run before and after touching anything near the place: `labPosition.test.ts`, `labPositionOwnership.test.ts`, `labPositionStore.test.ts`, `labPositionStore.bootPrefetch.test.ts`, `labPositionWriteClient.test.ts`, `useLabPositionSync.test.tsx`, `useLabPositionAuthGate.test.tsx`, `labRestoreTarget.test.ts`, `labFurtherPlace.test.ts`, `labReaderHandoff*.test.ts`, `useLabListen.chapterHandoff.test.tsx`. Scripts: `check-shared-reader-position.mjs`, `check-reader-position-store.mjs`, `check-reader-device-sync.mjs`, `check-stale-tab-position.mjs`, `check-continue-further.mjs`, `check-recent-chapter.cjs`, `check-reader-return.cjs`, `check-listen-keeps-place.mjs`, `check-resume-across-languages.mjs`. The new-reader place cases are in [`../build/TESTS.md`](../build/TESTS.md) § 3.

## 15. Preferences and storage keys

| Key | Store | Holds | Defined |
|---|---|---|---|
| `tinct-lab-prefs` | localStorage | Editions, audio speed, theme, font, size, alignment, spacing, margins, compare, voice | `app/src/lab/labPrefs.ts:38`; defaults `:229-250` (`theme: 'light'`, `alignment: 'justify'`, `audioSpeed: 1`); read `:517`, write `:521`; seen-once marks `:200-212` |
| `tinct:reader-desktop-layout` | localStorage | Layout per book | `app/src/lab/labDesktopLayout.ts:5` |
| `tinct:reader-progress-mode` | localStorage | Foot shows chapter or book | `labPrefs.ts:595` |
| `tinct:reader-words-per-page` | localStorage | Measured words per page, per layout | `labPrefs.ts:611` |
| `tinct:reader-compare-view` | localStorage | Compare on or off per book | `labPrefs.ts:653` |
| `tinct-lab-position`, `tinct-lab-device-id`, `tinct-lab-position-dirty`, `tinct-lab-tab-id` | localStorage (tab id: sessionStorage) | The place | `labPosition.ts:33-36`, `labPositionStore.ts:65` |
| `tinct-lab-highlights` | localStorage | Highlights and notes | `labHighlights.ts:91` |
| `tinct:chapter-notes`, `tinct:explanations` | localStorage | Primer, summary, saved explanations | `labChapterNotes.ts:15-16` |
| `tinct:selection-actions-used` | localStorage | First-visit hint seen | `labSelectionActions.ts:21` |
| `tinct:lab-ai-actions` | localStorage | Guest AI actions used | `labAccountPrompt.ts:30` |
| `tinct:lab-talk-trial`, `tinct:lab-listen-trial` | localStorage | Guest trials | `labAccountPrompt.ts:139`, `labListenTrial.ts:14` |
| `tinct:lab-save-place` | localStorage | Save-place prompts shown | `labSavePlace.ts:19` |
| `tinct:lab-reader-handoff` | sessionStorage | Library hand-off | `labReaderHandoff.ts:15` |
| `tinct-addbook`, `tinct-addbook-covers` | IndexedDB | A reader's own books | `app/src/services/storage.ts:148-150` |

Sign-out wipes every `tinct:` and `tinct-` key except a short allowlist (`app/src/services/storage.ts:152` `clearLocalUserData()`; the list starts at `:84`). A new key must start with `tinct:` so that it is wiped too, unless it is a device preference that must survive sign-out.

Text sizes: `labPrefs.ts:40-42` (0.8, 1.0, 1.2, 1.5, 1.8, 2.2). Fonts: `labPrefs.ts:66-77` (`LAB_READING_FONTS`, `LAB_FONT_LABELS`). Font CSS: `labPrefs.ts:320` `labFontFamilyCss()`.

## 16. Theming

| What | Where |
|---|---|
| Theme type | `app/src/lab/labPrefs.ts:88` `LabTheme = 'system' \| 'light' \| 'white' \| 'dark' \| 'book'`; White is stored as `theme: 'light'` plus `paper: 'white'` (`:96` `labStoredTheme()`) |
| Resolution | `LabApp.tsx:742` `resolvedTheme` |
| On the page | `<html data-theme>` (`LabApp.tsx:2439-2456`) and the reader root: `data-theme={resolvedTheme}` plus classes (`LabApp.tsx:7801-7810`) |
| Colours | CSS custom properties on `.lab` (`lab.css:22-28`: `--lab-paper: #ece7db`, `--lab-ink: #0b0b0b`, `--lab-ink-muted`, `--lab-ink-faint`, `--lab-surface`, `--lab-border`); Dark `.lab.is-night` (`lab.css:2960-2980`); Book `.lab.is-book-theme` (`lab.css:3101-3107`); White `.lab.is-white-theme` (`lab.css:3143-3149`) |
| e-ink | `app/src/lab/displayProfileStyles.ts` (`data-eink="true"` on `<html>`); read before paint at `app/src/main.tsx:51` |
| Theme picker | `LabV2Sheet.tsx:364-450`; list `labV2Sheet.ts:42-47` |

The new tokens go in beside these as their own custom properties, scoped by the switch: [`../build/FLAG.md`](../build/FLAG.md) and [`../DESIGN-RULES.md`](../DESIGN-RULES.md) § 3.

Scripts: `check-reader-appearance.mjs`, `check-eink-browser.mjs`, `check-tint-no-reflow.mjs`.

## 17. Where the CSS lives

| File | Lines | Holds |
|---|---|---|
| `app/src/lab/lab.css` | 8,274 | Almost everything: reader shell, header, pages, phone chrome, panels, audio, Talk, themes |
| `app/src/index.css` | 13,233 | Shared base and the selection popup's older rules (`.selection-popup`) |
| `app/src/lab/marginPhone/marginPhone.css` | 368 | Phone bar, phone cards |
| `app/src/lab/labCatchUp.css` | 285 | Catch me up |
| `app/src/components/reader/selectionDeskBar.css` | 147 | Desktop selection bar |
| `app/src/lab/labContentsV2.css` | 142 | Contents panel |
| `app/src/lab/freeMode/freeMode.css` | 140 | Free mode |
| `app/src/lab/sharedReader/pdf/pdfOriginalReaderShell.css`, `pdfOriginal.css` | 137, 95 | PDF original pages |
| `app/src/lab/aiSettingsDialog.css` | 125 | AI settings |
| `app/src/lab/sharedReader/continuousReader.css` | 104 | Margin reader column |
| `app/src/lab/sharedReader/sourceMarginRail.css` | 94 | Margin notes column |
| `app/src/lab/sharedReader/desktopCard.css` | 82 | Desktop cards |
| `app/src/lab/labShare.css` | 49 | Share sheet |
| `app/src/lab/notes/notes.css` | 45 | Note editor |
| `app/src/lab/sharedReader/bookScroll.css` | 15 | Whole-book scroll |

Reduced motion: 18 `prefers-reduced-motion` blocks in `lab.css`; in code `LabApp.tsx:1013-1021`.

## 18. A reader's own books and PDFs

| Part | Where |
|---|---|
| Shell | `app/src/lab/userBook/UserBookReader.tsx` (`:415-420` conversion errors) |
| Editions of a PDF | `app/src/lab/userBook/userBookSource.ts:64-66` ("Tinct text", "Original pages") |
| Original pages | `app/src/lab/sharedReader/pdf/PdfOriginalReaderShell.tsx` (`:356-358` conversion stage strings, `:746` quiz, `:828` header, `:863-873` panes), `PdfOriginalSurface.tsx`, `PdfContinuousSurface.tsx` |
| Rotate hint | `app/src/lab/sharedReader/pdf/PdfRotateHint.tsx:24` "Turn your phone sideways to read the page larger." |
| Stores | `app/src/lab/userBook/userBookStore.ts`, `pdfEdition.ts`, `ocrEdition.ts`, `scanRecognition.ts`, `ownShelf.ts` |

Scripts: `check-shared-reader-pdf-original.mjs`, `check-pdf-real-files.mjs`, `check-own-book-scroll.mjs`, `check-scan-recognition.mjs`, `check-shared-reader-own-isolation.mjs`.

## 19. Before the reader: the library's opening and introduction

The title page and introduction the design puts inside the reader live in the library today.

| Part | Where |
|---|---|
| Cover opens | `app/public/lab/library_2/app.js:406` `openBook()`; motion helpers `app/public/lab/library_2/motion.js` |
| Introduction overlay | `app/public/lab/library_2/app.js:450` `renderIntro()`, `:421` `renderOpening()`, `:441` `renderSlipEdition()`, `:419-430` `primerRow()` (Structure, People & ideas) |
| Data | `app/public/lab/library_2/intro-data/<book>.json`, `primer-data/<book>.en.json`, `author-images.json` |
| A book already begun | `app/public/lab/library_2/app.js:214` `openFeatured()` goes straight to the reader |
| From the reader | `LabContentsV2.tsx:425` Introduction row leaves for `/library?book=…&view=book-detail` (`LabApp.tsx:6491-6504`) |
| Whole-book primer in the reader | `app/src/lab/LabBookPrimerSheet.tsx:23`, `:60`; `LabApp.tsx:7551-7558` |

## 20. Running the tests

| Kind | Command (from `app/`) |
|---|---|
| Unit and component tests | `npm test` (Vitest); one file: `npx vitest run src/lab/labPosition.test.ts` |
| Build | `npm run build` (never raw `vite build`) |
| Browser acceptance scripts | `node scripts/<name>` against a built `dist`; each script's header says how it serves the build. Pattern to copy: `app/scripts/check-reader-panels.mjs:56-134`. |
| Production smoke | `app/scripts/smoke-test.sh` (run as `./scripts/smoke-test.sh` from `app/`) |

Which suites CI runs, and the new checks the redesign adds, are in [`../build/TESTS.md`](../build/TESTS.md). The release steps are in [`../build/RELEASE.md`](../build/RELEASE.md).
