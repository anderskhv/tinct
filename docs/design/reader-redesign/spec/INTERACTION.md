# Interaction — the rules of behaviour, as testable statements

What this file is: what every tap, click, key, swipe and scroll does in the redesigned reader, written as numbered rules (R-001 …) that each can be tested with one action and one expected result.
When to read it: before wiring any control, and whenever a frame shows a state but not how the reader got there or how to leave it.
How it was made: owner decisions first ([`../DESIGN-RULES.md`](../DESIGN-RULES.md), cited as "DR 7.4"), then the frames, then production. **Where the design is silent, production's behaviour stands**; those rules cite the production file and line, and section 22 lists them all in one table.

Conventions used below:

- "prod" = the live reader on `origin/main`; paths are from the repository root, as `app/src/lab/<file>:<line>`.
- Frame ids (`F001`…`F351`) refer to [`../frames.json`](../frames.json).
- Timings and easings of every movement are in [`MOTION.md`](MOTION.md) (cited as "M-06"). Exact copy strings for states are in `../states/STATES.md`. Sizes are in `../tokens/measurements.md`.
- "(designer default)" = neither the owner nor production decides the point; the rule is defined here and is binding like every other rule. All of them are collected in [`../DESIGNER-DEFAULTS.md`](../DESIGNER-DEFAULTS.md).
- If a rule here conflicts with `../DESIGN-RULES.md`, DESIGN-RULES wins.

---

## 1. Which layout the reader gets

| Rule | Statement | Frames | Source |
|---|---|---|---|
| R-001 | The device classes are production's: desktop, tablet lying flat (`ipad-landscape`), tablet upright (`ipad-portrait`), phone sideways (`phone-landscape`), phone upright (`phone-portrait`). A phone held upright shows one paged page with the phone top bar and foot. | F024, F025 | DR 4.3; prod `app/src/lab/labDesktopLayout.ts:52-67`, `app/src/lab/labChrome.ts:111`, `:141-156` |
| R-002 | A phone held sideways, at least `740px` wide, shows the margin-reader layout: scrolling text with a notes column and note numbers, and no progress foot. Narrower than `740px` it keeps the upright phone layout. | F026, F027 | DR 4.4; prod `app/src/lab/labDesktopLayout.ts:86`, `:94-100` |
| R-003 | A tablet held upright shows one paged page with the spread's behaviour: cards open beside their passage (M-14), panels flow from the top bar (M-10), the header is the desktop header. | F032, F033 | DR 4.5 |
| R-004 | A tablet lying flat shows the two-page spread, scaled so the book fills the height, centred, with the foot under the book. The Layout choice in Appearance stays available; the default is Two-page. | F034 | DR 4.6; prod `app/src/lab/labDesktopLayout.ts:77-78` |
| R-005 | A desktop window wider than `1100px` shows the layout the reader chose for this book in Aa → Appearance → Layout: Two-page, Margin or Compare (listed in that order). With no choice yet it is Two-page, and Margin for a reader's own PDF (owner ruling, Anders, 10 Dec 2026; DR 4.1a). The choice is stored per book under `tinct:reader-desktop-layout`. | F146, F147 | DR 4.1; prod `app/src/lab/labDesktopLayout.ts:5`, `:77-78` |
| R-006 | A desktop window keeps the two-page spread down to `1070px` wide and shows the phone layout below it, with nothing in between (owner ruling, Anders, 17 Dec 2026; it showed one pane at `1100px` and narrower until then). The reader's stored layout choice is kept and returns when the window is widened; the device's settings stay as they are. | F035 | DR 4.2; `app/src/lab/labChrome.ts` `NR_SPREAD_MIN_WIDTH` |
| R-007 | An uploaded book (PDF) reads in the margin-reader layout by default (DR 4.1a, 4.8). Its Layout choice shows Margin only. | F332, F333 | DR 4.8 |
| R-008 | Compare is offered only in a desktop window wider than `1100px` and on a tablet lying flat. On the phone there is no Compare anywhere. It is offered only when the book has a partner for the edition read (an edition whose paragraphs line up with it, an original in another language included), and choosing a partner opens Compare at the reader's paragraph: from Aa › Layout, from Book settings, from Compare's picker ("Left page", "your edition", "Right page", "Cancel", "Compare"; "Editions whose paragraphs don’t line up with yours are not offered.") and from "Read both side by side" in the edition panel (the owner's ruling of 9 Dec 2026, owner round 1 items 10 and 11). In Compare the edition panel's last line reads "Read one edition": it closes Compare and the reader reads the left page's edition alone, in the layout they came from, at the same place (the owner's ruling of 10 Dec 2026). | F323, F326, F295 | DR 4.7, 15.6 |
| R-009 | Resizing the window, rotating the device or changing layout never changes the reading place: the paragraph at the top of the view before is on screen after. | — | DR 18.1 |
| R-010 | Full screen (`f`) hides the browser's chrome only. The layout rules above still apply. Leaving full screen: `f` or Escape. | F036 | prod `app/src/lab/LabApp.tsx:7081`, `:1433` |
| R-200 | At a window size no frame draws, production's existing sizing logic fits the layout to the window. Nothing is fixed to 1440×900, 390×844 or any other frame size. The geometry of each layout as formulas of the window is in `../tokens/measurements.md`; at the frames' window sizes the formulas give the frames' numbers. | — | DR 4.9 |
| R-201 | The empty band 50px high at the top of every phone frame is the device's top safe-area inset. Build it from the inset the way production's phone top bar reads it (`env(safe-area-inset-top, 0px)`): 0px on a device with no inset, never fixed space. The state page reports a 50px inset for phone fixtures, so pictures match. | F024 | DR 4.10; prod `app/src/lab/lab.css:2169` |

## 2. Touch: phone upright and every paged page under a finger

| Rule | Statement | Frames | Source |
|---|---|---|---|
| R-011 | A short tap in the left `34%` of the page width goes to the previous page; in the right `34%`, to the next page; in the middle `32%` it shows or quiets the top bar. | F024, F025 | prod `app/src/lab/labChrome.ts:1326-1338`, `app/src/lab/LabApp.tsx:8287`, `:8515` |
| R-012 | On a phone, a note or saved AI answer leaves the normal page-turn zones active. Tapping the passage does not reopen the saved card. A highlight still opens its bar, including where it overlaps a note or answer. Explicit Notebook entries still open the saved item. On desktop, clicking the marked passage still opens its card or bar. | F072, F080, F081 | Owner, 22 Dec 2026, mobile tap behavior. DR 7.4, 7.12 |
| R-013 | A tap on a link, a footnote mark, the "⁂ primer · summary" line or a chapter-end link acts on that control and never turns the page. | F024, F061 | DR 7.12; the controls are prod |
| R-014 | A horizontal swipe of at least `44px`, with horizontal travel more than `1.2 ×` the vertical travel, turns the page: finger moving left = next, moving right = previous. | — | prod `app/src/lab/labChrome.ts:1177-1185` |
| R-015 | On the phone upright, a vertical swipe of more than `40px`, more than `1.5 ×` the horizontal travel, finished within `700 ms`, turns the page: finger moving up = next, moving down = previous. | — | prod `app/src/lab/labChrome.ts:1195-1209`, `app/src/lab/LabApp.tsx:8288` |
| R-016 | Pressing and holding a word for `160 ms` on a paged page starts a selection at that word. In a scrolling layout under a finger (phone sideways, a touch screen in the margin reader) the hold is `420 ms`. | F065 | prod `app/src/lab/labChrome.ts:1283-1287` |
| R-017 | A press that moves more than `10px` before the hold fires is not a press: on a paged page only if that happens within the first `100 ms` (a slower drag still selects); in a scrolling layout always (it is a scroll). | — | prod `app/src/lab/labChrome.ts:1320-1323` |
| R-018 | Dragging after the hold extends the selection word by word. Holding the finger in the top or bottom edge zone of a phone page (on a spread: the outer left or right edge) turns the page and carries the selection across. A selection that starts inside a zone does not turn until the finger has left the zone once. | — | prod `app/src/lab/labChrome.ts:1233-1262` |
| R-019 | While a selection exists, taps and swipes do not turn the page. A tap outside the selection and outside the bar drops the selection. | F065 | prod `app/src/lab/labChrome.ts:1268-1274` |
| R-020 | A page change hides an open selection bar and quiets the top bar. | — | prod `app/src/lab/LabApp.tsx:8509` |
| R-021 | The system Back gesture or button closes the open sheet, card, panel or menu, one at a time, before it leaves the reader. | — | prod `app/src/lab/useBackCloses.ts:1-15` |

## 3. Pointer: mouse and trackpad

| Rule | Statement | Frames | Source |
|---|---|---|---|
| R-022 | With a mouse, a click on the page never turns the page (so a click can always start a selection). Pages turn with the keys (section 4) and with production's previous and next buttons either side of the progress text under the page. The frames do not draw these buttons; they stay. | — | prod `app/src/lab/labChrome.ts:220-243`, `app/src/lab/lab.css:1684-1708` |
| R-023 | On a device with both a mouse and a touch screen, touch gets the tap zones of R-011 and the mouse gets R-022. | — | prod `app/src/lab/labChrome.ts:220-243` |
| R-024 | Dragging across text selects it. When the button is released the selection bar appears (section 9). A double-click selects one word. | F063, F064 | prod |
| R-025 | A click on a margin number opens that note's card (M-14). A click on the same number, on the card's × or outside the card closes it. | F077, F079, F088 | DR 5.6 |
| R-026 | A click on a highlighted passage opens the saved-highlight bar (R-098). A click on an underlined passage opens its note card, like a click on its number. | F067, F077 | prod (the "existing" state, `app/src/components/reader/SelectionDeskBar.tsx:15-19`) |
| R-027 | The mouse wheel or a trackpad scroll over the spread or a paged page does not turn the page. In the margin reader it scrolls (section 5). | — | prod |
| R-028 | Under the book or page, a click on the progress text switches between "% of chapter" and "% of book". The choice is remembered per book. The accessible name includes the action available next, “Show book progress” or “Show chapter progress”. In Danish these actions read “Vis fremdrift i bogen” and “Vis fremdrift i kapitlet”. | F028, F029, F030, F031 | DR 5.8, 7.3; prod `app/src/lab/LabApp.tsx:718-720` |

## 4. Keyboard

| Rule | Statement | Frames | Source |
|---|---|---|---|
| R-029 | In every paged layout (spread, Compare, one pane, tablet, phone with a keyboard): `→`, `Page Down`, `Space` and `j` go to the next page; `←`, `Page Up` and `k` go to the previous page. | F023, F036 | prod `app/src/lab/labChrome.ts:1142-1146`, `app/src/lab/LabApp.tsx:7066-7067` |
| R-030 | In the margin reader: `↓` / `↑` scroll one line (`48px`); `Page Down`, `Page Up` and `Space` scroll one view less `48px`; `Shift+Space` scrolls up; `Home` and `End` go to the start and end. | F017 | prod `app/src/lab/sharedReader/readerScrollKeys.ts:22-37` |
| R-031 | `]` goes to the start of the next chapter and `[` to the start of the previous chapter, in every layout. | — | prod `app/src/lab/LabApp.tsx:7068-7069` |
| R-032 | Single-key commands, all from production, all kept: `c` chat · `t` talk (ends a running Talk) · `p` listen / pause · `r` return to reading · `i` contents · `e` Book settings · `o` original · `m` modern English · `x` Compare · `b` reading now · `l` library · `s` Aa · `v` Audio settings · `a` Profile · `f` full screen. | F036 | prod `app/src/lab/LabApp.tsx:7061-7083` |
| R-033 | `Ctrl+Z` (`Cmd+Z`) undoes the last highlight or note change. `Ctrl+F` (`Cmd+F`) opens contents with the search field focused. Neither fires while the reader is typing in a field. | F085, F128 | prod `app/src/lab/labChrome.ts:1154-1174` |
| R-034 | No single-key command fires while a text field, a note editor or any editable element has focus, or while a panel, sheet, card, menu, the speed tray or the selection bar is open. Exception, as production: the chat panel and the Talk panel do not block the keys. While one of them is open and focus is in no field, `t` ends a running Talk and `r` closes chat or Talk (R-032); `j`, `k`, `[` and `]` do nothing; `p` does nothing during a Talk. | — | prod `app/src/lab/LabApp.tsx:7052-7056` (`commandOverlay`, `canTurnCommand`), `:7061-7064`; `app/src/lab/labChrome.ts:1154-1160` |
| R-035 | With a selection on screen: `Alt+E` (`⌥E`) Explain, `Alt+A` Ask, `Alt+H` highlight, `N` note. Typing any other character starts an Ask with that character as the question's first letter. | F063, F102 | prod `app/src/components/reader/deskBarShortcuts.ts:1-33` |
| R-036 | Escape closes exactly one thing per press, the topmost: speed tray → More list → open card → open panel or sheet → selection. With nothing open it does nothing in the reader (the browser may leave full screen). | — | prod `app/src/lab/LabApp.tsx:805-841`, `:6228-6249`; the order is (designer default) |
| R-037 | `?` opens production's list of all commands. | F036 | prod `app/src/desktopCommands.ts:27`; binding `?` to it is (designer default) |
| R-038 | Tab order in the reader: ← · book title · chapter line · edition · ▶ · Aa · t · then the page's own controls in reading order ("⁂ primer · summary", margin numbers and marked passages, footnote marks, chapter-end links) · the foot (progress text, any quiet line's link) · the ribbon's controls left to right. | F304 | (designer default) |
| R-039 | `Enter` or `Space` on a focused margin number or marked passage opens its card and moves focus into the card (to the note's text, or to the ask field). Escape closes the card and returns focus to the number. | F304 | (designer default); the pattern is prod's (R-052) |
| R-040 | Holding a page key turns pages at the key-repeat rate; turns never queue (M-06). | — | (designer default) |

## 5. Scrolling

| Rule | Statement | Frames | Source |
|---|---|---|---|
| R-041 | The margin reader is one scroll through the whole book, chapter after chapter. There is no setting for it and no "next chapter" step: scrolling past a chapter's end arrives at the next sheet. | F019, F235 | DR 6.1, 6.2 |
| R-042 | Paged layouts never scroll the page. If a page's content is too tall (largest text size), it is re-paginated, never scrolled. | F306 | DR 17.4 |
| R-043 | A card or sheet that is taller than its space scrolls inside itself. The page behind never scrolls while a phone bottom card or a scrimmed panel is open. | F083, F189 | (designer default) |
| R-044 | In the margin reader the notes column scrolls with the text; each note stays level with its passage. When two notes would overlap, the lower one sits `8px` below the one above, and it returns to its own height when there is room. Opening a note pushes later notes down by the same rule; it never moves the text. | F017, F082, F089 | DR 6.5; prod `app/src/lab/sharedReader/SourceMarginRail.tsx`, `app/src/lab/sharedReader/desktopCardPlace.ts` |
| R-045 | Phone sideways scrolls like the margin reader (R-041, R-044); there is no foot. A card there opens beside its passage and never covers it. | F026, F027 | DR 4.4; F026, F027 |

## 6. The reading place

These rules restate the repository's position invariants for the live reader's position code (`app/src/lab/labPosition.ts`, `app/src/lab/labPositionStore.ts`). The invariants stand in `AGENTS.md` on `origin/main`, "Reader And Position Invariants". `CLAUDE.md` on `origin/main`, "Reading-position invariants", says they apply to `src/lab/labPosition*`, `labPositionStore` and the sync code. The design changes none of them.

| Rule | Statement | Source |
|---|---|---|
| R-046 | No change of layout, theme, font, text size, spacing, margins, alignment, edition, window size, orientation, panel, card, sheet, audio state, sign-in or sync moves the reader off the paragraph they were on. Test: note the first paragraph in view, make the change, that paragraph is in view. | DR 18.1; `CLAUDE.md` "Working rules": "Never lose reading position" |
| R-047 | A saved place is always the whole tuple — book, edition, chapter, paragraph — written together from one source. A partial or mixed tuple is never written. | Invariant 1 |
| R-048 | No place is written while the place is still resolving, while the title page or a load error is in front, or while an overlay holds the reader. | Invariant 3; prod `app/src/lab/LabApp.tsx:1869`, `:2179` |
| R-049 | A write that would move the saved place to an earlier chapter is allowed only right after the reader's own navigation (previous chapter, contents, a link). | Invariant 4 |
| R-050 | A saved place outside the book's real chapters or paragraphs is discarded and its stored key deleted. | Invariant 6 |
| R-051 | No place is written in the moment the book changes. History and progress are written only for a ready place in the same book and edition. | Invariants 7, 8 |
| R-052 | Cloud writes carry an expected revision; on conflict the client adopts the server's value. Deletes are tombstones. | Invariant 9 |
| R-053 | This device's own place is the truth on opening. The account's place is waited for at most `3000 ms`. A place that arrives later moves the page only if it is further on in the same book and the reader has not yet tapped, typed, scrolled or turned; otherwise the page stays where it is. | prod `app/src/lab/labPosition.ts:46`, `:558-568` |
| R-054 | Production's timing constants stay as they are: dwell `25 000 ms`, debounce `1 000 ms`, first cloud wait `3 000 ms`, write arming `30 000 ms`. | prod `app/src/lab/labPosition.ts:37`, `:38`, `:46`, `:53` |
| R-055 | A jump (contents, search, notes & highlights, a link, Talk moving the book) does not throw the old place away: the way back is offered (R-147, R-148). | prod `app/src/lab/LabApp.tsx:8644-8667` |
| R-056 | If any design rule cannot be met without risking the place, the place wins; record the case in `../QUESTIONS.md`. | DR 18.1 |

## 7. The header, by layout

| Rule | Statement | Frames | Source |
|---|---|---|---|
| R-057 | Desktop header, left to right: ← · "Moby-Dick · Chapter 1 — Loomings" centred · "Original · 1851 ∨" · ▶ · Aa · t (Owner ruling 9 Dec 2026 (owner round 1): the edition part stands beside the icons in sentence case, so the centred title never moves). There is no notebook button. The header has exactly one ∨, after the edition part (after the chapter when there is no edition part). The chapter part uses production's label for the unit. Number and name: "Chapter 1 — Loomings". Name only: the name as the edition titles it ("Psalm 23", "Act 1, Scene 1", "Letter 1", "Page 3", "Epilogue — The Drama’s Done"); where such a name holds " — ", the phone pill shows the part before it ("Epilogue"). Number only: the unit word and the number ("Chapter 1"). A chapter whose name is a long argument: "Book 17" alone (DR 16.3). | F020, F021 | DR 9.1, 7.1a |
| R-058 | ← leaves for the library (M-05). | F021 | prod `app/src/lab/labLeaveForLibrary.ts:26-39` |
| R-059 | The book title opens "reading now"; the chapter line opens contents; the edition part opens the edition control; ▶ starts narration; Aa opens Appearance; t opens the t menu. Each is one click. | F141, F111, F295, F146, F155 | DR 9.2 |
| R-060 | The header goes quiet while reading and returns as M-09 says. On the spread, while quiet, only "Book · Chapter" shows, in grey, where it stood; every control still works where it stands: a click on an invisible control shows the header and performs that control's action. In the margin reader the bar hides on a downward scroll and returns on an upward one, at the top 56px, on focus (Owner ruling 9 Dec 2026 (owner round 1)). | F022 | DR 5.4, 6.8; prod `app/src/lab/LabApp.tsx:7886-7900` |
| R-061 | The header is always lit while any panel is open, and while keyboard focus is inside it. | F111, F304 | (designer default) |
| R-062 | Phone top bar: book title · chapter pill "1 · Loomings ∨" · ▶ · t. No Aa, no ←. If space is short the chapter's name is truncated, never its number. The pill uses production's label for the unit. Number and name: "1 · Loomings". Name only: the name as the edition titles it ("Psalm 23", "Act 1, Scene 1", "Letter 1", "Page 3", "Epilogue — The Drama’s Done"); where such a name holds " — ", the phone pill shows the part before it ("Epilogue"). Number only: the unit word and the number ("Chapter 1"). A long argument: "Book 17" alone (DR 16.3). | F024, F113 | DR 7.1, 7.1a, 7.2 |
| R-063 | On the phone: the book title opens "reading now" (bottom card); the pill opens contents (full page); ▶ starts narration; t opens the t menu. The way to the library is "Library" in the t menu and in "reading now", where it stays at the foot of the card while the list of books scrolls (Owner ruling 9 Dec 2026 (owner round 1), DR 9.2d). | F143, F113, F157 | DR 7.6; F157, F143 |
| R-064 | The phone top bar quiets on a page turn and toggles on a tap in the middle of the page (R-011). It is lit whenever the t menu or contents is open. | F024 | prod `app/src/lab/LabApp.tsx:8509`, `:8515` |
| R-065 | The title page has no header and no foot line: only a quiet ← in the page's corner, which returns to the library. The way forward is the page turn. This holds offline too (F271, with its erratum in `../ERRATA.md`). | F002, F004, F005 | DR 15.2 |
| R-066 | The lit header always shows the edition, built from production's registry label in the one format of DR 15.6a. The quiet header never does. No edition label appears on the page while reading. Two headers have no edition part at all: free mode (DR 16.2a) and an uploaded book (R-168). | F021, F022 | DR 9.1, 15.6a, §14 |

## 8. Panels from the desktop header

| Rule | Statement | Frames | Source |
|---|---|---|---|
| R-067 | Every header control opens its panel as the paper strip (M-10): the panel hangs from the header as one shape with it, the bar flowing into the panel's sides through the curved joins of DR 9.2b (a panel at the window's edge is flush there). While any panel is open the whole bar, edge to edge, has the panel's paper colour `--nr-panel`. On the spread and in Compare that is a change from dark to paper. In the margin reader it is a change from the light room colour to the panel's paper. The bar returns to its own colour when the panel closes. | F111, F112, F141, F146, F155, F156, F295 | DR 9.2, 9.2a, 9.2b |
| R-068 | One panel is open at a time. Opening a second closes the first in the same click. | — | DR 9.4 |
| R-069 | A panel closes on: Escape; a click outside it; a click on its trigger; its ×; choosing an item that goes somewhere (a chapter, a search result, a note, an edition, a layout). | F111, F128 | DR 9.4 |
| R-070 | Closing a panel returns keyboard focus to its trigger. While a panel is open, Tab cycles inside it. | F304 | DR 9.4; prod `app/src/lab/LabContentsV2.tsx:164-168`, `:263-264` |
| R-071 | Opening a panel moves focus into it: contents → the current chapter's row; search → the field; every other panel → its first control. | F111, F128 | prod `app/src/lab/LabContentsV2.tsx:270`; the others are (designer default) |
| R-072 | These panels put a scrim over the page (not over the header): contents (with its search and its notes & highlights tab), reading now, the edition panel, the t menu, Book settings, Audio settings and AI settings. A click on the scrim closes the panel and does nothing else. | F111, F155 | DR 9.3 |
| R-073 | These panels put no scrim on the page, which stays at true colour: Appearance, Advanced and Font (the page shows each change at once), and on desktop the chat panel, the Talk panel and catch me up. A click on the page does what production does for that panel today. Appearance, Advanced, Font, chat and catch me up: the click closes the panel and does nothing else. Talk: the click does not close the panel; the reader can still select text and the call goes on. | F146–F151, F178–F180, F183–F187 | DR 9.3; prod `app/src/lab/LabV2Sheet.tsx:350-353`, `app/src/lab/LabAskPane.tsx:152-161`, `app/src/lab/LabCatchUpSheet.tsx:262`, `app/src/lab/LabVoiceDesktop.tsx:87-170` |
| R-074 | A panel head has one control. A panel reached from the t menu or from another panel has ← at its top-left, which goes back one level, and no ×; a panel opened directly (Aa, the edition part, the ribbon's settings button) has × at its top-right and no ←. Escape, a click outside and the trigger close everything (Owner ruling 9 Dec 2026 (owner round 1), item 7). | F148, F150, F161 | DR 9.5 |
| R-075 | The t menu holds, in this order: Chat · Talk · ⁂ Catch me up · Appearance · Book settings · Audio settings · AI settings · Print · Profile. On the phone "Library" sits before Profile. Print was added on 27 Dec 2026 and is a computer's only (Anders, 28 Dec 2026: "Print is for computers only"): a phone and an iPad have it in Notes & highlights, beside Copy all and Download, with the same choices; Cmd+P works everywhere. There is no "AI use" row (Anders, 28 Dec 2026: "put AI use under profile"): the share used, the reset date and Top up are under AI credits in Profile. It replaces the row of 9 Dec 2026. | F155, F157, F158 | DR 8.6, 10.4, 12.4 |
| R-076 | Choosing an item in the t menu replaces the menu with that item's panel in the same place (desktop) or opens it as a bottom card (phone). | F161, F165, F183, F188 | DR 7.6, 9.2 |
| R-077 | While a scrimmed panel (R-072) is open the page does not turn, scroll or select, and single-key commands do not fire (R-034). While a panel without a scrim (R-073) is open, R-073 and R-034 say what the page and the keys do. | — | prod `app/src/lab/LabApp.tsx:7052-7056` |
| R-078 | A panel never changes the reading place by opening or closing. | — | DR 18.1 |

## 9. Phone sheets

| Rule | Statement | Frames | Source |
|---|---|---|---|
| R-079 | On the phone upright these open as bottom cards: chat, Talk, catch me up, reading now, every settings sheet, More, note cards, define, people, ask, explain, simplify, evaluate, counterpoint, primer, summary, share. | F090, F093, F107, F165, F188 | DR 7.5 |
| R-080 | Two things are not bottom cards: contents (with its search and its notes & highlights tab) takes the full page under the top bar; the t menu flows out of the top bar, full width, with the bar lit. | F113, F130, F136, F157 | DR 7.6 |
| R-081 | A bottom card dims the page and the top bar under one scrim. Appearance, Advanced and Font put no scrim at all. The t menu dims the page but never the bar. | F090, F152, F157 | DR 7.7 |
| R-082 | A bottom card closes on: a tap on the scrim (or, with no scrim, a tap on the page); its ×; a downward drag past the threshold or a downward flick (M-11); Escape; the system Back. | F090 | prod `app/src/lab/marginPhone/LabPhoneCard.tsx:225-232`, `:357-362`; `app/src/lab/useBackCloses.ts:1-15` |
| R-083 | A bottom card is at most `70%` of the visible height. The chat card is shorter than production's and leaves the passage visible above it. | F188, F189 | prod `app/src/lab/marginPhone/marginPhone.css:110`; DR 7.9 |
| R-084 | One bottom card at a time. A card opened from another (t menu item, sub-sheet, More → a result) replaces it; ← in a sub-sheet goes back one level. | F165, F166, F153 | DR 9.5; (designer default) for replacement |
| R-085 | With the keyboard up, the card sits on the keyboard and shrinks to the quoted line plus the field; the quoted line stays visible. | F308, F309, F310 | DR 17.5 |
| R-086 | While a bottom card is open the page behind does not turn, scroll or select. | — | prod (the scrim takes the taps) |

## 10. Selecting → the bar → actions

| Rule | Statement | Frames | Source |
|---|---|---|---|
| R-087 | Any selection inside the book text shows the thin first pass of the marker at once, never a flat selection box (M-16). | F063, F064, F065, F074 | DR 11.3 |
| R-088 | The selection bar appears when the selection settles (mouse released; finger lifted). Where it sits — above or below the selection, and its horizontal position — is decided by production's existing placement logic, which stays as it is. The design changes the bar's look and contents only. The frames show one possible placement. | F063, F064 | DR 11.1; prod `app/src/components/reader/deskBarPlace.ts` |
| R-089 | The bar's contents, in order: ⁂ Ask · Explain · Simplify · ··· · the highlighter · the note pencil. The control drawn "···" has the accessible name "More". On desktop the bar of a new selection shows the highlighter icon alone, with no colour dots. | F063, F064, F066 | DR 11.1, 11.4 |
| R-090 | On the phone upright the bar has two rows: Ask · Explain · Simplify · ··· above; the five colour dots and the note pencil below, from the start. It never runs off the screen. | F065 | DR 7.10, 11.4 |
| R-091 | More is one fixed list, the same in every layout and for new and saved passages, in this order: Evaluate · Counterpoint · Copy · Share as image · Define · Show page. On desktop it drops from the ···; on the phone it is a bottom card. | F066, F067, F068 | DR 11.2 |
| R-092 | An item in More that does not apply is greyed and does nothing. Define applies only when the selection is a single word and is left out otherwise; the first AI row reads "Fact check" (owner ruling 11 Dec 2026). Show page applies only when the book has printed-page data for the passage. While the microphone records in an ask field, its buttons are "Stop dictating" and send (owner ruling 11 Dec 2026). | F066 | DR 11.2, 11.10 |
| R-093 | On desktop, pressing the highlighter saves the highlight in the colour the reader used last (the first time: soft ochre) and the bar changes to the saved-highlight bar (R-098). On the phone, tapping a colour dot saves the highlight in that colour. | F069, F070, F072 | DR 11.4; prod `app/src/lab/marginPhone/LabPhoneBar.tsx:56-59`, `app/src/lab/LabApp.tsx:6809` |
| R-094 | Tapping the note pencil opens an empty "your note" card on the passage with the cursor in it (R-106). | F078 | DR 11.6 |
| R-095 | Ask opens a card with an empty ask field focused; the passage keeps its thin pass. Explain, Simplify, Evaluate and Counterpoint open their card already waiting for the answer. | F102, F104, F106, F108 | DR 11.3 |
| R-096 | Choosing any action removes the bar. The text selection itself is dropped; the thin pass stays as long as the card is open (M-18). | F088, F102 | DR 11.3 |
| R-097 | Copy puts the passage on the clipboard and closes the bar; a quiet line "copied" shows in the foot for `2000 ms` (M-26). Share as image opens the share sheet. Show page opens production's printed-page view. | F097, F099 | prod; the "copied" line is (designer default) |
| R-098 | A saved highlight, when clicked or tapped, shows: Ask · Explain · Simplify · ··· · the five colour dots (the current one ringed) · the note pencil · the word "Remove". There is no bare ×. | F067 | DR 11.5 |
| R-099 | The colour dots are five, in this order: soft ochre · rose · sage · sky · lavender. Soft ochre is how production's stored colour `gold` is drawn: the stored colour names do not change, and there is no sixth colour and no loud yellow. Tapping a dot changes the highlight's colour at once and the bar stays. | F067, F070, F072 | DR 11.4; prod `app/src/types/index.ts:296` |
| R-100 | The first-visit hint is one line in the pale AI grey (DR 2.5). Margin reader: near the top of the sheet (F017). Spread: directly under the "⁂ primer · summary" line on chapter 1's opening (F020); on any other page it is the quiet line under the book (F054). Phone: directly under the "⁂ primer · summary" line, reading "hold any passage to highlight or ask" (F024). It shows until the reader's first Ask, Explain or Simplify, then never again. A card that a link opened on arrival (R-153) is not the reader's own first use: it does not end the first visit, and the hint stays while that card shows its answer (F054) (designer default; production marks the first use at any answered card, `app/src/lab/useLabAsk.ts:474`). | F017, F020, F024, F054 | DR 5.3b, 6.10, 7.8; prod `app/src/lab/labSelectionActions.ts:6-32` |

## 11. Where each AI result appears

| Rule | Action | Spread, Compare, tablet, one pane | Margin reader, phone sideways | Phone upright | Frames | Source |
|---|---|---|---|---|---|---|
| R-101 | Ask, Explain, Simplify, Evaluate, Counterpoint (passage-anchored) | A card under the selected line, or above the line when it would otherwise pass the page's foot (M-14); the text never moves | A card in the notes column, level with the passage | A bottom card | F088, F089, F090, F103, F105, F107, F095, F096 | DR 5.6, 6.6, 7.5 |
| R-102 | Define | A card under the word | A card in the notes column | A bottom card | F091, F092, F093 | DR 11.9 |
| R-103 | Primer, summary (from the chapter head and chapter end) | A card that opens from the link itself: under "⁂ primer · summary" at a chapter head, above "summary" at a chapter end | A card in the notes column beside the chapter head or the chapter-end line | A bottom card | F055, F056, F057, F059, F060, F062 | DR 6.6 |
| R-104 | Catch me up (t menu) | A panel from the t | A card in the notes column at the current place | A bottom card | F186, F181, F191 | DR 6.6, 8.6 |
| R-105 | Chat, Talk (t menu) | A panel from the t | A panel from the t (chat is never a margin card) | A bottom card | F183, F178, F188, F185, F180, F190 | DR 6.7, 10.4 |

Rules that hold for all five rows: a second result for the same passage opens in the same place; in the margin reader only chat and Talk open as header panels; every AI ask field has microphone, talk and send at its right end (DR 11.10).

## 12. Notes and highlights: their life

| Rule | Statement | Frames | Source |
|---|---|---|---|
| R-106 | A new note card is labelled "your note" and has production's tools: drag handle, minimise, delete, bold, italic, list, ⁂ ask. Text is saved as the reader types. | F078, F077 | DR 11.6; prod `app/src/lab/LabSavedNote.tsx`, `app/src/lab/LabChapterNoteEditor.tsx` |
| R-107 | A note with text marks its passage with a thin gold underline and a gold margin number (M-19). The number appears at the moment production saves the note; an open card that is not saved yet has no number. A note closed empty leaves nothing behind. | F022, F077 | DR 5.5, 5.5a; prod `app/src/lab/LabApp.tsx:6617` |
| R-108 | Margin numbers count from 1 on each chapter, in reading order, yours and the AI's in one sequence. Yours are gold `#a67c12`; AI ones pale `#9fb0b6`. | F022, F082 | DR 5.5 |
| R-109 | The phone upright shows no margin numbers. A marked passage keeps its underline or highlight, and a tap on it opens its card. Phone sideways shows the numbers. | F025, F080, F081, F027 | DR 7.4 |
| R-110 | A saved AI result (Explain, Ask, Simplify, Evaluate, Counterpoint) keeps a pale number and a thin pale underline; opened again it shows the same answer without asking again. Its number appears at the moment production saves the answer; an open card with nothing saved yet has no number (F275: the ask card on "There is magic in it."). | F088, F134, F275 | DR 5.5, 5.5a; prod |
| R-111 | Deleting a note (the card's delete) or removing a highlight ("Remove") takes effect at once and shows "note removed · undo" or "highlight removed · undo" in the foot for `6000 ms` (M-27). | F085, F086, F087 | DR 11.6; prod `app/src/lab/LabApp.tsx:336`, `app/src/lab/labHighlightUndo.ts:50-58` |
| R-112 | "undo", or `Ctrl+Z` / `Cmd+Z`, restores exactly what was removed or changed (the note, the highlight, the colour, the note's text). | F085 | prod `app/src/lab/labChrome.ts:1154-1160` |
| R-113 | Several notes that start on one line share one place in the margin, drawn as `../tokens/measurements.md` gives it (the stack mark, measured from F082). A click there opens a short list titled "{n} notes on this line". It has one row for each note whose passage starts on that line, and n is the number of those rows. A note whose passage starts on another line is not in the list and keeps its own number on its own line (designer default; `../ERRATA.md` F082: the frame's list has a third row and reads "3 notes on this line", the build's list reads "2 notes on this line"). Choosing a row opens that note's card. A long note scrolls inside its card. A passage that crosses a page break is marked on both pages and has one number; its card opens on the same spread and covers neither part of the passage. | F082, F083, F084 | F082–F084 |
| R-114 | Notes and highlights survive every state change: layout, theme, font, text size, edition, sign-in, sync, offline, errors. | F296, F139 | DR 11.12 |
| R-115 | A note or highlight made in the other edition stays on the matching passage and its card says where it was made: "made in the original · 1851". Where the editions do not line up, notes & highlights says "3 highlights and 2 notes were made in the original · 1851 · show them". | F296, F139, F140 | DR 15.9; prod `app/src/lab/sharedReader/crossEditionMarks.ts` |
| R-116 | A note that could not be saved to the account stays on this device and says so ("Kept on this device only: it could not be saved to your account. · retry saving · copy"). | F255 | DR 12.1 |
| R-117 | The full marker stroke belongs to highlights. A note with no highlight shows only the underline and the number. | F022, F069, F077 | DR 11.3, 5.5 |

## 13. Define and people cards

| Rule | Statement | Frames | Source |
|---|---|---|---|
| R-118 | A define card has no heading: it starts with the word, gives the sense that fits the passage first, other senses below, then the ask field. It looks the same on every device. | F091, F092, F093 | DR 11.8, 11.9 |
| R-119 | A people card is production's character card for one person. It opens exactly as production opens it today: the reader selects a character's name. It is styled exactly like the define card: no heading, it starts with the name, × only. No frame draws one. The gallery of everyone ("People so far"), the link to it inside the card and its entry in More are removed. | — | DR 11.8, 11.8a, §14; prod `app/src/lab/LabApp.tsx:4686`, `:8984-8986`; `app/src/components/reader/SelectionPopup.tsx:466` |
| R-120 | Define and people cards close with × only: no delete, no minimise. They are never saved: they leave no number, no underline, and no entry in notes & highlights. The word's thin pass fades when the card closes (M-18). One exception since 1 Jan 2027: in Scroll a Define that was asked a question is kept as a margin card ("Define as a pop-up in Scroll" below). | F091, F093 | DR 11.8, 11.8a |
| R-121 | A follow-up asked from a define card's ask field becomes an Ask on that word and is saved like any Ask (R-110). | F091 | (designer default) |

## 14. Contents, notes & highlights, search

| Rule | Statement | Frames | Source |
|---|---|---|---|
| R-122 | Contents opens from the chapter line (desktop: paper strip; phone: full page from the pill). Its top row has two tabs, "Contents" and "Notes & highlights", in the UI face, a search icon, and ×. | F111, F112, F113 | DR 10.2 |
| R-123 | Contents is a list of rows, one per chapter, with the chapter number always visible. A chapter already read keeps its title in ink with a small ✓ after it. The current chapter shows its bar and its %. | F111, F113 | DR 10.1 |
| R-124 | "Title page" and "Introduction" are the first rows and can be opened at any time. | F111 | DR 10.6 |
| R-125 | Choosing a row goes to the start of that chapter and closes the panel. If the reader's own place is inside that chapter, "continue from last position" is offered (R-148). | F048, F049 | prod `app/src/lab/LabApp.tsx:8659-8667` |
| R-126 | Contents opens scrolled so the current chapter's row is in view. R-203 says exactly where the row stands. | F111 | prod |
| R-127 | The Bible's contents has three views and shows one at a time. The top view lists "Title page", "Introduction", then under each testament heading ("OLD TESTAMENT" with "39 books", "NEW TESTAMENT" with "27 books") that testament's groups as rows. The testament names are headings, not rows. A group's view lists its biblical books as rows. A book's view lists its chapters as rows. Contents opens in the view of the biblical book the reader is in, at their chapter's row (R-203); no drilling is needed to see one's own place. The breadcrumb, in meta grey with `›` separators, leads up: "Bible › Old Testament › Wisdom & Poetry › Psalms". The last crumb is the open view, in ink, and does nothing. A group's crumb opens that group's view. "Bible" and the testament's crumb both open the top view (designer default: the testament has no view of its own). A view reached by a crumb or by a row opens at the top of its list (designer default). From inside one book any other is one step away ("other books ∨"). | F117–F127 | DR 10.5; prod `app/src/lab/LabContentsV2.tsx:422` (crumbs) |
| R-203 | Where the list stands when contents opens (designer default). The list is scrolled so that the current chapter's row is the sixth row from the top of the list on desktop and tablets and the eighth on the phone: the row five rows above it (phone: seven) stands 12px under the top edge of the list. When fewer rows stand above the current row, the list is not scrolled. When the end of the list comes first, the list stops at its end. At its end the list shows 50px of paper under the last row on desktop and tablets and 134px on the phone. The rule holds for every book; in the Bible the rows are the chapters of the open biblical book. Row heights and the worked figures of the five frames that show it are in `../tokens/measurements.md`, "Contents panel: the Bible". | F111, F113, F120, F121, F126, F127 | DR 10.5 |
| R-204 | Breadcrumb on the phone (designer default). Every crumb except the last prints a short name: "Old Test.", "New Test."; "Pentateuch", "Historical", "Wisdom", "Major Prophets", "Minor Prophets", "Gospels", "History", "Pauline", "General", "Prophecy". "Bible" stays. The last crumb prints its full name; when the line still does not fit, the last crumb is cut with "…". Desktop and tablets print full names. The accessible name of a crumb is always the full name. | F125, F126, F127 | DR 10.5 |
| R-128 | The search icon turns the top row into the search field with ← at its left. ← returns to contents; × always closes the panel. | F128, F129, F130 | DR 10.3 |
| R-129 | Search has three scopes, All · Book · Chats, and finds text in every chapter. Results list matching chapter titles first, then passages "in the text" with their chapter. | F128, F131, F132 | prod `app/src/lab/LabContentsV2.tsx:24-34` |
| R-130 | Choosing a search result goes to that passage and closes the panel. | F128 | prod |
| R-131 | Notes & highlights are reached only through the tab in contents. Its filters are AI · Highlights · Notes · All, with "Copy all · Download". Entries are grouped by chapter and carry their page. | F134, F135, F136, F137 | DR 10.2; prod `app/src/lab/LabContentsV2.tsx:406-436` |
| R-132 | Choosing an entry in notes & highlights goes to its passage, closes the panel, and offers "back to reading" (R-147). | F050 | prod `app/src/lab/LabApp.tsx:8644-8651` |
| R-133 | Empty states follow their frames. Notes & highlights on the All filter with nothing saved: two lines, production's "Nothing saved in this book yet." and under it the hint "select a passage to highlight it, or click the margin to write a note" (F311, F312). The other filters: production's one line each, "No highlights saved for this edition." (F139, F140), "No notes saved for this edition.", "No saved conversations." A search with no result: one line, "No matches for “whael”.", followed by " · search for whale" when a near word exists (F313, F314); in the Chats scope while cloud history is unavailable, production's two lines (F131). An empty chat is its head and its field, with no line (F315). | F131, F139, F140, F311–F315 | prod `app/src/lab/LabContentsV2.tsx:34`, `:450` |

## 15. Audio

| Rule | Statement | Frames | Source |
|---|---|---|---|
| R-134 | ▶ in the header starts narration where production starts it today (the page being read). The ribbon arrives (M-23) and the header ▶ becomes ■. | F219, F221, F223, F213 | DR 13.4, 13.7; prod `app/src/lab/LabApp.tsx:6081-6102`, `:7064` |
| R-135 | While the ribbon is up the header control is ■: a filled square as wide as the ▶ glyph, in the same colour and place (sizes in `../tokens/measurements.md`, rows "Header: stop ■"). F219 draws it in the margin reader and F223 on the phone; no frame shows it on the spread, where the same square is built. The frames that draw ‖ there are in `../ERRATA.md`. ■ stops narration and closes the ribbon; the grey trail returns to ink (M-22). There is one pause control and it is on the ribbon. | F219, F223 | DR 13.4 |
| R-136 | The ribbon carries: skip back · play / pause · skip forward · "ai narration · loomings" · the scrubber · elapsed and total time of the chapter · the speed chip · the audio-settings icon. Skips are `30 s` each way on desktop and `15 s` each way on the phone. While narration is loading, the play disc shows a spinner ring and the word "cancel" stands right of the transport; "cancel" stops the loading, as production's Cancel does. | F213, F214, F215, F219, F221, F223 | DR 13.1, 13.3; prod `app/src/lab/LabApp.tsx:8632` |
| R-137 | Owner ruling 9 Dec 2026 (owner round 1) (DR 13.2 as amended): the speed chip opens the tray (M-24), which holds the one speed control: "Speed" and the chosen speed in a soft pill with its neighbours peeking either side, over production's eleven steps 0.5× · 0.75× · 1× · 1.25× · 1.5× · 1.75× · 2× · 2.25× · 2.5× · 2.75× · 3×, slowest at the left. A tap on a neighbour steps to it; a swipe scrubs (the figures follow the finger; the speed under the pill when the finger lifts is chosen); ← and ↓ step slower, → and ↑ faster, Home and End go to 0.5× and 3×. Each step applies at once and the tray stays open; Escape (focus back on the chip), a press outside or the chip closes it. Opening it puts focus on the control, a slider whose value is read as text ("1.25 times"). The same control is the speed row of Audio settings and on the phone. Audio settings' first row reads "Audiobook" with the edition the narration reads in its plain name ("Original", "Modern English"); it opens the audiobook picker, titled "Audiobook", whose first choice "Same as the text" makes the narration follow the edition being read (production's follow choice). | F228–F232, F168, F170 | DR 13.2 |
| R-138 | The voice is followed word by word; everything before the spoken word is grey (M-21, M-22). The page follows the voice (M-25). Alignment and line breaks do not change while audio plays. | F213–F218 | DR 13.5, 2.4 |
| R-139 | If the reader turns or scrolls away, the voice keeps playing and the page stops following. After `500 ms` the ribbon offers "back to the voice ↓"; choosing it returns to the spoken word and following resumes. | F233 | prod `app/src/lab/LabApp.tsx:326`, `:5675-5700` |
| R-140 | Tapping or clicking a word while the voice plays moves the voice to that word. | — | prod `app/src/lab/LabApp.tsx:3121` |
| R-141 | At a chapter's end the voice rests `2000 ms`, then reads the next chapter's number and name and carries on. When the last word of the book has been read, the ribbon shows "the end · moby-dick", "↺ replay" and "back to the library", and the header control is ▶ again; pressing it does what "replay" does. This ribbon leaves when the reader turns back a page, opens another chapter or leaves the book. The frames' "back to library" is an erratum (`../ERRATA.md`). | F235, F236, F237, F240–F242, F245–F247 | DR 13.8, 13.4a; prod `app/src/lab/LabApp.tsx:5172-5186` |
| R-142 | There are no play buttons on paragraphs and no "listen from here" control anywhere. | — | DR 13.6, §14 |
| R-143 | Narration and Talk never run together: `p` and ▶ are disabled during a Talk. | — | prod `app/src/lab/LabApp.tsx:7064` |
| R-144 | A narration problem or limit replaces the ribbon's label, scrubber and time with one line (exact strings in `../states/STATES.md`: production's wording, shortened to one line where the phone ribbon needs it). The ribbon stays; marks and the reading place are untouched. The line carries at most one link, and only one that does something ("create a free account", "retry"). There is no "keep reading" link. The daily limit reads "daily narration limit reached" with no link, the same on the phone; its accessible name is production's full sentence, "The narration budget for today is used up. You can keep reading." | F262–F267, F250, F251, F270 | DR 13.9; prod `app/src/lab/LabApp.tsx:8637`, `app/src/lab/labNarration.ts:312` |
| R-145 | A page turn while narration is paused puts the ribbon away and the header shows ▶ again; ▶ brings the ribbon back and resumes. While narration plays, the ribbon stays up wherever the reader goes. | — | prod `app/src/lab/LabApp.tsx:5240-5246` |

## 16. Returning, jumping and sync: the quiet lines

All of these show in the foot as M-26 says. Production decides when each appears and goes.

| Rule | Statement | Frames | Source |
|---|---|---|---|
| R-146 | A book already begun opens at the reader's place: no title page, no introduction, no opening motion. While the account's place is awaited the foot reads "finding your place…" (M-04). | F037–F041 | DR 15.7 |
| R-147 | After a jump from notes & highlights the foot offers "back to reading". Choosing it returns to the paragraph the reader left. Where the passage stands in the window after the jump is production's, unchanged: F050 shows one possible position (designer default). | F050 | DR 15.8; prod `app/src/lab/LabApp.tsx:8644-8651` |
| R-148 | When the reader arrives at the first page of the chapter that holds their own place (from contents or a chapter step), the foot offers "continue from last position". Choosing it goes to that paragraph. | F048, F049 | DR 15.8; prod `app/src/lab/LabApp.tsx:8659-8667` |
| R-149 | When this device holds a place further on than the page shown (another device moved the account back), the foot offers "further on this device · continue from chapter 5" (phone: "continue from chapter 5"; Bible: "continue from Psalms 23"). | F044, F045, F046, F047 | DR 15.8; prod `app/src/lab/LabApp.tsx:8652-8658`, `app/src/lab/labFurtherPlace.ts:50-58` |
| R-150 | When a late place from the account has moved the page (R-053), the foot says "moved to your latest place · continue from chapter 1" (phone: "moved to your latest place · chapter 1"), offering the place the reader was shown first. | F042, F043 | DR 15.8 |
| R-151 | Every quiet line withdraws when the reader turns the page, scrolls on, changes chapter, or chooses its link. Ignoring it has no effect. No line has a "not now". | F044 | DR 15.8, 12.2; prod `app/src/lab/labFurtherPlace.ts:1-12` |
| R-152 | A signed-out reader who returns on a later day sees one line: "welcome back · you’re where you left off on this device · create a free account" (phone: "welcome back · create a free account"). When it shows is production's rule for its save-your-place prompt. | F051, F052, F053 | F051–F053; prod `app/src/lab/LabSavePlaceBox.tsx` |
| R-153 | A link that opens the reader at a passage shows that passage and, if the reader has a place of their own in this book, offers the way back to it with R-147's line. A link may also carry an action to run on arrival: production's scene hand-over, the hash `#scene=explain&sel=0.30-0.33` on the deep link (`app/src/lab/labSceneHandoff.ts`; actions and format unchanged). The new reader takes the passage in the edition the link names with `edition=`, when the book has that edition (designer default; production takes it only in Modern English, `labSceneHandoff.ts:20` `sceneHandoffEdition`, and drops it in any other). F054: the link opens chapter 4 of the original with the Explain card open on "counterpane was of patchwork". | F054 | prod `app/src/lab/LabApp.tsx:8644-8667` |
| R-154 | Only one quiet line shows at a time. Priority, highest first: an undo line (R-111) · "moved to your latest place" · "continue from chapter N" · "continue from last position" · "back to reading" · "welcome back". | — | (designer default) |
| R-154a | On a phone or in the app, when an own book was read on another device after the place the reader opened at its start, the foot says "newer on another device · continue your book"; its link opens that book at its own place. The page itself never moves (Anders, 30 Dec 2026; `app/src/lab/phoneOwnStart.ts`). It ranks just below "continue from chapter N" and withdraws as R-151 says. | — | (owner ruling 30 Dec 2026) |

## 17. Changing edition

| Rule | Statement | Frames | Source |
|---|---|---|---|
| R-155 | The edition control opens from the edition part of the header. It lists the book's editions, named by DR 15.6 and 15.6a ("original · 1851", "modern english · ai"), each with its difficulty dots, the current one ticked, and the line "You stay on this paragraph." This strip shows no price. Where production sells an edition for this one book, the price stands on that edition's row in the Main version panel (t → Book settings → Main version, F167) and nowhere else; choosing the row there leads to production's purchase step. | F295, F167 | DR 15.9, 15.6, 15.6a, 15.6b |
| R-156 | Choosing an edition closes the control and shows the same paragraph in the new edition (M-31). Where the two editions are aligned the paragraph is exact; where they are not, the reader lands at the same share of the chapter by words; switching back returns to the exact paragraph left. | F296, F297 | DR 15.9; prod `app/src/lab/labEditionSwitch.ts:1-12` |
| R-157 | `o` and `m` switch to the original and to modern English with the same result as R-156. | — | prod `app/src/lab/LabApp.tsx:7072-7073` |
| R-158 | On the phone the edition is changed in t → Book settings → Edition (Owner ruling 9 Dec 2026 (owner round 1); the row read "Main version"). In free mode the phone keeps its Original · Modern switch at the foot, beside the page line. | F165, F166, F329 | DR 7.11, 16.2a |
| R-159 | When modern English is still being written for a chapter, the page says so with its progress and offers "read the original meanwhile" (after production's 30 seconds of waiting, at once when the chapter could not be written: `app/src/lab/labModernEdition.ts:114`, `:286`); when it is ready elsewhere in the book the foot offers "modern english is ready · switch" (production's word; `../ERRATA.md`). | F298, F299, F300 | prod `app/src/lab/LabModernWait.tsx` |
| R-160 | Danish never appears as an edition, a label or a link. | — | DR 1.3 |

## 18. Compare

| Rule | Statement | Frames | Source |
|---|---|---|---|
| R-161 | Compare is chosen only in Aa → Appearance → Layout (and with `x`). Book settings has no "Show compare". The reading angle is a free-text field in AI settings → This book and nowhere else; the last row of Book settings, "Reading angle — In AI settings ›", opens AI settings at that field with the cursor in it. | F146, F161, F165, F171 | DR 9.7 |
| R-162 | Compare shows the original on the left page and modern English on the right, each page labelled ("original · 1851" / "modern english · ai"), with one folio centred under the gutter. | F323 | DR 16.1 |
| R-163 | Paragraph n starts at the same height on both pages: whichever page has the shorter paragraph gains the space after it. The left page dictates where pages break. When the right page's version of the last paragraph is longer than the room the left page gives it, the rest continues at the top of the next right-hand page, and both pages are level again from the next paragraph. | F323, F325 | DR 16.1 |
| R-164 | One page turn moves both pages (M-06). Both pages always show the same paragraphs. | F325 | DR 16.1 |
| R-165 | Selecting, highlighting, notes and AI cards work on either page, exactly as on the spread; a mark belongs to the edition it was made in (R-115). | F324 | (designer default) |
| R-166 | When a book has no second version that lines up, the Compare choice is greyed with its reason, and choosing it does nothing. | F326 | prod |
| R-167 | `r` leaves Compare for the layout used before it. | — | prod `app/src/lab/LabApp.tsx:7065` |

## 19. Uploaded books and PDFs

| Rule | Statement | Frames | Source |
|---|---|---|---|
| R-168 | An uploaded book reads in the margin-reader layout with the same selection bar, cards, notes and audio as any book. Its header has no edition part. Once the book is open and has sections, the header is the book's title and the current section, with ∨: "Symposium · The Gathering ∨". While the book is being prepared, or when it cannot become a Tinct book, the second part names that state and there is no ∨ (F330, F331; exact words in `../states/STATES.md`). The words "your PDF" never stand in the header. | F330–F337 | DR 4.8, 15.6a |
| R-169 | "Original pages" shows the PDF's own pages in the same layout, with notes beside them, and "← back to the tinct book". | F333 | prod `app/src/lab/sharedReader/pdf/PdfOriginalReaderShell.tsx` |
| R-170 | A scan with no recognised text opens as its original pages only, and says so. On a phone upright, original pages ask the reader to turn the phone sideways. | F331, F334 | prod |
| R-171 | While a PDF is prepared the reader may leave; the book appears on the shelf when ready. | F330 | prod |
| R-172 | Quiz me exists only in uploaded books: at chapter ends, "⁂ quiz me · summary". Questions are open; the reader types a short answer and gets a short reply with a quoted line; then "show answer · next question →", and at the end a score with "try another quiz". Never multiple choice. Its answer field has microphone and send only. | F335, F336, F337 | DR 8.5, 11.10 |

## 20. Accessibility

| Rule | Statement | Frames | Source |
|---|---|---|---|
| R-173 | Every interactive element shows a focus ring on keyboard focus only, never on a mouse click: `2px` solid, `2px` offset. Colour: teal `--nr-focus-ring` on paper-coloured surfaces; `--nr-focus-ring-on-dark` on the dark room and dark top bar of the spread and Compare; the accent grey in Dark; black in e-ink. | F304 | DR 17.1 |
| R-174 | Every icon-only control has an accessible name and a tooltip. The t's name is "Tinct menu: chat, talk, settings". | F304 | DR 17.2 |
| R-175 | Every panel, sheet and card that takes focus is a dialog to assistive technology: focus moves in on open, Tab stays inside, Escape closes, focus returns to the opener. | F304 | DR 9.4; prod `app/src/lab/LabContentsV2.tsx:164-168`, `:263-270` |
| R-176 | Reduced motion replaces the opening, the page turn, cards and panels with cross-fades, and stops every looping animation. E-ink mode removes all animation. | F305 | DR 17.3; MOTION 0.4, 0.5 |
| R-177 | At the largest text sizes the engraved initial drops to two lines, from the size at which three lines of the initial would take more than a third of the text block's width (values in `../tokens/measurements.md`); long words hyphenate. At the smallest and largest sizes no card, panel, sheet or ribbon is clipped. | F306, F307 | DR 17.4 |
| R-178 | The pale AI layer (AI numbers, collapsed AI notes, the first-visit hint) stays pale by the owner's decision; it is full strength when hovered, focused or open. Do not raise its contrast. | F022 | DR 2.5, 17.6 |
| R-179 | Margin numbers and marked passages are reachable by keyboard and announce themselves ("Your note 3", "Explain 2", "Highlight"). | F304 | (designer default) |
| R-180 | A quiet line or an undo line is announced politely (`aria-live="polite"`) when it appears; its link is reachable by Tab while it shows. | F085 | (designer default) |
| R-181 | The word-by-word audio marker is not announced; the ribbon's play / pause, skips, speed and stop have names and states (`aria-pressed`, `aria-expanded`). | F213 | (designer default) |

## 21. Empty, error and limit states; text settings; themes

| Rule | Statement | Frames | Source |
|---|---|---|---|
| R-182 | Every error, limit and prompt inside a reading surface (cards, chat, the ribbon, the lines under the book and on the page) is one short italic line in the book's serif, in meta grey, with a small-caps teal text link. No bold headline, no filled button, no sales copy, no "not now". Two things are outside this rule and are built as drawn: Talk's call controls (the round Reconnect, End and mute buttons: F258–F261, F279, F280) and a whole page that failed to load (F273, F274: one sentence in ink, one italic line, text links). | F252–F286 | DR 12.2 |
| R-183 | An error appears where the result would have appeared (in the card, the sheet, the panel, the ribbon or the page) and never as a separate dialog. | F252, F254, F256, F262 | DR 12.1 |
| R-184 | Every failed AI action offers "try again" in place; trying again keeps the question the reader typed. | F252, F253, F254, F256 | DR 12.1 |
| R-185 | A guest has 10 free AI actions. The eleventh is answered where it was asked, in the card or in chat, by one quiet line: "Create a free account to keep using AI. Your question is kept." with the links "create one" and "sign in". The typed question stays in the field, unsent; after sign-up the reader sends it. No account sheet opens by itself. | F275–F278 | DR 12.3, 12.2; the count is prod `app/src/lab/labAccountPrompt.ts:35` |
| R-186 | A guest may listen `5` minutes a day in the voices Ara and Helios; Orion and Eve need an account. A guest gets one 2-minute Talk a day. | F248–F251, F279, F280 | prod `app/src/lab/labAccountPrompt.ts:1-40`, `app/src/lab/labListenTrial.ts:16` |
| R-187 | Signed-in readers see the AI allowance only when it is running low or used up, with the $5 and $10 top-ups. Nothing is marked "Premium". Profile's AI credits offer Top up ($5, $10) to a Premium reader from 50% used, in both readers (Owner ruling 9 Dec 2026 (owner round 1); it was 90%). | F281–F286, F158 | DR 12.4, 8.7 |
| R-188 | Offline: the page already loaded stays readable with all its marks; an AI action or narration that needs the network says so in one line where it would have appeared. | F268, F269, F270, F271 | DR 12.1 |
| R-189 | A page, chapter or edition that cannot load shows one centred message on the page with its ways out, and says the place and notes are kept. F273 and F274 are built as drawn (R-182). | F272, F273, F274 | DR 12.1, 12.2 |
| R-190 | No state — waiting, streaming, failed, busy, interrupted, offline, limit, sign-in — removes or hides a note, a highlight or the reading place. | F252–F286 | DR 11.12, 18.1 |
| R-191 | Appearance holds: Layout (Two-page · Margin · Compare; owner ruling, Anders, 10 Dec 2026: Two-page first) · Theme · Text size · Advanced settings · restore defaults. Theme keeps production's options, their names and the way a theme is chosen, including production's follow-the-system value (`theme: 'system'`). The frames draw Book · Light · White · Dark. | F146, F147, F152 | DR 9.6, 3.1; prod `app/src/lab/labPrefs.ts:88` |
| R-192 | Advanced holds: Font · Alignment · Line spacing · Paragraph spacing · Margins · restore defaults; for plays also "Verse lines / Flowing text". Font lists every production font. | F148–F151, F153, F154, F177 | DR 9.6; prod `app/src/lab/labPrefs.ts:66-76`, `:100-103` |
| R-193 | Text size keeps production's control: a slider from `0.8` to `2.2` in steps of `0.1`. A reader who has never moved it reads at production's default for the layout and window: `labDesktopDefaultFontSize(window width)` on desktop (`1.1` at 1440px wide) and `1.0` on the phone. The frames show each layout at that default. Every other setting scales the frame's size in proportion: size = frame size × setting ÷ default setting for that layout and window. The px for each setting, per layout, are in `../tokens/measurements.md`. | F146 | DR 2.9; prod `app/src/lab/labPrefs.ts:40-41`, `:47`, `:883-898`; `app/src/lab/LabV2Sheet.tsx:417-426` |
| R-194 | Every setting applies at once, with no "apply" or "save", and the page behind shows it live (R-073). Each keeps the reading place (R-046). | F146–F154 | DR 9.3, 18.1 |
| R-195 | Text is justified by default in every layout and on every device. Alignment is a choice in Advanced: Justified or Left. | F148 | DR 2.4; prod `app/src/lab/labPrefs.ts:100` |
| R-196 | "restore defaults" returns every setting on that panel to its default and keeps the reading place. | F146, F148 | prod |
| R-197 | Themes: Book (the default), Light, White, Dark, and e-ink mode, with production's names and options (R-191). E-ink mode is not a value of the theme: production marks it `html[data-eink="true"]`, over whichever theme is chosen, and the new reader's e-ink colours are scoped to that attribute. A theme changes colours only; it never changes layout, type size or the reading place (M-30). | F316–F322 | DR 3.1; prod `app/src/main.tsx:53`, `app/src/lab/displayProfileStyles.ts` |
| R-198 | In Dark there is no teal or bright colour anywhere: accents, the ⁂, links and the focus ring use the muted grey. The one exception is the reader's own highlights, which keep their five colours at the Dark values in `../tokens/tokens.css`. | F319, F321, F073 | DR 3.2 |
| R-199 | On the phone, Appearance is in the t menu (there is no Aa button). | F152, F157 | DR 7.2 |
| R-202 | In the new reader the reading font of a reader who has never chosen one is EB Garamond. A reader who chose a font keeps it. Nothing is written to storage for this, and with the switch off production's default (Literata) stays (`../states/NEW-BEHAVIOUR.md` N-67). | F020 | DR 3.1a; prod `app/src/lab/labPrefs.ts:82-86`, `:239` |

---

## 22. Design silent → production stands

Each row is something the owner's decisions and the frames do not redefine. Build nothing new for it: keep production's behaviour and restyle only through the tokens.

| Area | What stands | Where in production |
|---|---|---|
| The library | Everything except two things: the book-opening motion, which M-01 and M-02 replace (DR 15.1), and the plumbing `../build/FLAG.md` § 3 names so that a book opened from the library carries the switch into the reader. Only those parts of the library's code may change (DR 1.2a). Shelves, search, adding books, its look and layout stay. | `app/public/lab/library_2/` (DR 1.2, 1.2a) |
| Folios on the spread | Production's estimated book-page numbers, printed on each leaf; the design restyles them and uses the same arithmetic for contents, search and notes (`../states/NEW-BEHAVIOUR.md` N-04) | `app/src/lab/labPrefs.ts:702` `labPageFolio()`, `:780` `labBookPageEstimate()` |
| Account, profile, follow requests | Pages and flows as they are; the t menu links to them | `app/src/lab/LabSuperMenu.tsx`, `app/src/lab/LabMenuRequest.tsx` (F159, F160) |
| Pricing, About, landing page, sign-up, billing, top-up checkout | As they are; reader states link to them | DR 1.2 |
| Onboarding beyond the title page; the Feature Tour | As they are | DR 1.2 |
| Who counts as phone, tablet, desktop | Production's device test | `app/src/lab/labChrome.ts:111`, `:141-156`; `app/src/lab/labDesktopLayout.ts:52-78` |
| The narrow-window breakpoint (`1100px`) and the `740px` floor for phone sideways | Production's values | `app/src/lab/lab.css:4306`; `app/src/lab/labDesktopLayout.ts:86` |
| Tap zones (`34%` / `32%` / `34%`), swipe thresholds, long-press timings | Production's values | `app/src/lab/labChrome.ts:1177-1338` |
| Previous / next page buttons under the page for mouse users | Kept (the frames do not draw them) | `app/src/lab/lab.css:1684-1708` |
| Every keyboard shortcut | Production's list | `app/src/lab/LabApp.tsx:7061-7083`; `app/src/lab/labChrome.ts:1142-1174`; `app/src/components/reader/deskBarShortcuts.ts` |
| Type-to-ask (typing over a selection starts a question) | Kept | `app/src/components/reader/deskBarShortcuts.ts:4-10` |
| Margin-reader keyboard scrolling | Kept | `app/src/lab/sharedReader/readerScrollKeys.ts:22-37`, `:103` |
| All reading-position logic and its timing constants | Kept unchanged | `app/src/lab/labPosition.ts`; repository `AGENTS.md` "Reader And Position Invariants"; `CLAUDE.md` "Reading-position invariants" |
| When "back to reading", "continue from last position" and "continue from chapter N" appear and go | Production's conditions | `app/src/lab/LabApp.tsx:8644-8667`; `app/src/lab/labFurtherPlace.ts` |
| Where ▶ starts narration; auto-advance into the next chapter; seeking by tapping a word | Kept | `app/src/lab/LabApp.tsx:6081-6102`, `:5172-5186`, `:3121` |
| Narration voices, guest limits, the daily listening trial | Kept | `app/src/lab/labAccountPrompt.ts:1-40`; `app/src/lab/labListenTrial.ts:16` |
| AI allowance, its enforcement, the 10 free guest actions | Kept | `app/src/lab/labAccountPrompt.ts:35`; `app/src/lab/labAiAllowance.ts` |
| Chat: one thread per book, synced, searchable; pinning to the newest line | Kept | `app/src/lab/LabAskPane.tsx` |
| Talk: connection, states, the mark's motion, the `8000 ms` connecting limit | Kept | `app/src/lab/labVoiceCall.ts`; `app/src/lab/VoiceOrb.tsx`; `app/src/lab/labChrome.ts:79` |
| Dictation in ask fields | Kept (F209–F212) | `app/src/lab/LabVoiceActionPanel.tsx` |
| The note editor's tools and autosave | Kept | `app/src/lab/LabSavedNote.tsx`; `app/src/lab/LabChapterNoteEditor.tsx` |
| Undo: what can be undone and for how long (`6000 ms`) | Kept | `app/src/lab/labHighlightUndo.ts:50-58`; `app/src/lab/LabApp.tsx:336` |
| The last-used highlight colour | Kept (`gold` is the design's soft ochre) | `app/src/lab/marginPhone/LabPhoneBar.tsx:56-62` |
| Marks made in another edition | Kept | `app/src/lab/sharedReader/crossEditionMarks.ts` |
| Edition switching keeping the paragraph | Kept | `app/src/lab/labEditionSwitch.ts:1-12` |
| Modern English being written on demand | Kept (F298–F300) | `app/src/lab/LabModernWait.tsx` |
| Search: scopes, ranking, result grouping | Kept | `app/src/lab/LabContentsV2.tsx:24-34` |
| Notes & highlights: filters, Copy all, Download | Kept | `app/src/lab/LabContentsV2.tsx:406-436` |
| Share as image: the card's content and the shared-link pages | Kept; only the checkboxes change (ink, DR 11.11) | `app/src/lab/LabShareSheet.tsx` (F097–F101) |
| Show page (the printed page view) | Kept | `app/src/lab/LabInTheBook.tsx` |
| Footnotes and figures | Kept (DR 16.4) | `app/src/lab/LabFootnote.tsx`; `app/src/lab/LabFigure.tsx` |
| Offline downloads ("Available offline") | Kept (F161) | `app/src/lab/LabOfflineRow.tsx` |
| Free mode (Original · Modern at the foot) | Kept (F327, F329; DR 7.11, 16.2a) | `app/src/lab/freeMode/` |
| Uploaded books: preparing, scans, original pages | Kept (F330–F334) | `app/src/lab/sharedReader/pdf/` |
| Full screen | Kept | `app/src/lab/LabApp.tsx:1433`, `:7081` |
| Phone bottom card: drag, flick and close thresholds; the Back gesture | Kept | `app/src/lab/marginPhone/LabPhoneCard.tsx:225-242`, `:353-362`; `app/src/lab/useBackCloses.ts` |
| Leaving for the library (the `180 ms` veil) | Kept | `app/src/lab/labLeaveForLibrary.ts` |
| Text-size range (`0.8`–`2.2`, step `0.1`) and its window-dependent default, font list, spacing and margin choices | Kept (R-193). The one change is the face of a reader who never chose one (R-202) | `app/src/lab/labPrefs.ts:40-103`, `:883-898`; `app/src/lab/LabV2Sheet.tsx:417-426` |
| How a theme is chosen, including follow-the-system; e-ink mode as `html[data-eink="true"]` | Kept (R-191, R-197) | `app/src/lab/labPrefs.ts:88`; `app/src/main.tsx:53` |
| Where the selection bar sits relative to the selection | Kept (R-088) | `app/src/components/reader/deskBarPlace.ts` |
| The character card for one person, opened by selecting a character's name | Kept, restyled like the define card (R-119) | `app/src/lab/LabApp.tsx:4686` |
| What a click on the page does while chat, Talk, catch me up or an Aa panel is open | Kept (R-073) | `app/src/lab/LabAskPane.tsx:152-161`; `app/src/lab/LabV2Sheet.tsx:350-353`; `app/src/lab/LabCatchUpSheet.tsx:262` |
| Privacy: what is stored and sent | Unchanged by this build | repository `AGENTS.md`, section "Privacy" |

---

## 23. Every "(designer default)" in this file

| Rule | What was decided here |
|---|---|
| R-036 | The order in which Escape closes things |
| R-037 | `?` opens the command list |
| R-038, R-039 | Tab order; opening a card from the keyboard |
| R-040 | Held page keys never queue turns |
| R-043 | Cards scroll inside; the page behind is frozen |
| R-061 | Header lit while a panel is open or focus is in it |
| R-071 | Where focus lands when a panel opens (other than contents and search) |
| R-084 | A phone card opened from another replaces it |
| R-097 | The "copied" line and its `2000 ms` |
| R-121 | A follow-up from a define card becomes a saved Ask |
| R-154 | Priority between quiet lines |
| R-165 | Marks and cards work on both Compare pages |
| R-179, R-180, R-181 | Accessible names for marks; live-region politeness; no announcement of the word marker |
| R-127 | In the Bible's contents "Bible" and the testament's crumb both open the top view; a view reached by a crumb or a row opens at the top of its list |
| R-203 | Where the contents list stands when it opens: the current row sixth from the top (phone: eighth), or the end of the list |
| R-204 | Short names in the phone's breadcrumb |
| R-100 | A card opened by a link does not end the first visit; the hint stays |
| R-153 | A link's hand-over is taken in the edition the link names |

---

## 24. Phone copy added by the owner's rulings of 11 Dec 2026

The words these rulings put on the phone (DESIGN-RULES.md 10.1, 10.5, 10.6a and 10.7), as the reader shows them:

| Where | Words |
|---|---|
| Search: the head over chat and card hits, so "show more" plainly belongs to "In the text" | "In chats and notes" |
| A contents row's and a notes chapter's marks, in words | "1 highlight", "{n} highlights", "1 note", "{n} notes", "1 AI card", "{n} AI cards" |
| The Bible's contents: a group's or a book's progress, counted in chapters at every level | "{n} of {total} chapters read" |
| The phone's welcome page, under the book's primer and summary | "swipe to turn" |

## The version list's words (Anders, 26 Dec 2026; DESIGN-RULES.md 15.6c)

Its title is "Select your version". Under the Bible's translations: "All in English, from Hebrew, Aramaic and Greek."

- Notes & highlights tools (Anders, 26 Dec 2026): "Copy all · Download · Readwise"; where the filters leave no room (a narrow phone) the three stand on their own line. Readwise saves the highlights and the reader's own notes as the file Readwise imports.

- An own PDF's original pages use this selection bar (Anders, 26 Dec 2026). There, where the PDF can be read aloud, More has one row more: "Listen from here", "Read aloud from this passage".

- **Print** (every book and PDF, both designs; t menu and Cmd+P / Ctrl+P; Anders, 27 Dec 2026): no window. The choices stand in the margin in Scroll, whose notes and answers step aside until it closes; on a small card under the bar over the book; in a bottom sheet on a phone. "Pages" ("This chapter", "Pages with notes", "The whole book"), "Beside the text" ("My notes", on; "AI answers", off), then "Print" and "Cancel". A chosen word is dark and underlined, on e-ink a filled shape. Paper is always Scroll's layout, each note level with its words, highlights always printed; a PDF prints its own pages with the notes beside them. The reader keeps its size, unseen, while the browser holds the page as paper: its place never moves.

## Chat's web search (Anders, 1 Jan 2027; the search-state mockup he approved)

When the companion searches the web for an answer in Chat or in an AI card (book and phone), the wait is one quiet line in place of the stars: the ⁂ in the accent, breathing, then "Searching the web…" in italic. Under the answer, over a hairline, one compact line names the sites the answer cites, each linked to the page the search returned: "Sources" · site · site. A search that failed or did not run says so plainly in the same place:

| Where | Words |
|---|---|
| The line under a searched answer | "Sources" |
| A search that failed | "The web search failed." |
| A search that did not run (the short-term limit) | "The web search did not run: too many searches in a minute." |
| Chat's retry, after either | "Search again" |
| A card's retry, after either (its own field asks again) | "Ask again to retry." |

## A long note opens as a page (Anders, 1 Jan 2027; the mockup he approved)

A note taller than its card fades at the card's foot and has no scroll area of its own; a control beside the card's × opens it as a page over the reader, the note on the left at the book's reading size and Ask in a column on the right. ×, Escape and a press outside close it. "⁂ Ask" on a long note's card opens the page with the caret in the Ask field.

| Where | Words |
|---|---|
| The control beside the card's × | "Open as a page" |
| The page's × | "Close note" |
| Over the note, before its place ("Your note · Genesis 2:1") | "Your note" |
| The Ask column's heading | "Ask about this note" |

## A big Ask becomes a card (Anders, 1 Jan 2027; the mockup he approved)

A question typed over a selection starts in the slim field in the selection's bar. Past one line the same field becomes an Ask card in place: the book's paper, a ruled line to write on, × at the top right, the label "Ask" at the foot, no spell-check underline. The edge facing the passage does not move. It grows to eight lines, then the field scrolls inside. Sent, the Ask card stands where it stood (in Scroll: in the margin, as Ask cards do), the question at its head with a rule at its left.

## Define as a pop-up in Scroll (Anders, 1 Jan 2027; the mockup he approved)

In Scroll on a desktop a word's Define is a small pop-up under the word, 380 wide: the word, its part of speech beside it ("noun": smaller, italic, grey), the meaning, and the field "Ask about this word". Escape, × and a click elsewhere close it and nothing is kept. A question sent from it moves it into the margin as a Define card (the word, the meaning, the question with a rule at its left, the answer, "Ask a follow-up", the bin), which is kept like an Explain card.
