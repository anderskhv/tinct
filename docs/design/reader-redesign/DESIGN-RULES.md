# Design rules — the owner's final decisions

What this file is: every design decision the owner (Anders) made for the reader redesign, consolidated into one current set of rules. Nothing here is history or an option.
When to read it: before building anything, and whenever a frame, the reference HTML or production behaviour leaves a question.
Authority: this file wins over every frame, every reference page and every other file in this package. `ERRATA.md` lists the frames known to contradict it.

Frame ids (F001–F351) refer to `frames.json`. Sections are the board sections (`01-open` … `22-own`).

---

## 1. Scope

1.1 This build changes the **reader** only: the live reader in `app/src/lab`, served at `/reader`, and the reader for uploaded books (PDFs).
1.2 Not in this build, leave exactly as production: the library, the account and profile pages, pricing and About, the landing page, sign-up and billing flows, the Feature Tour. Where a reader state links to one of them, link to production's existing page.
1.2a Two exceptions to 1.2. First: the book-opening motion starts in the library page's code (`app/public/lab/library_2/motion.js`, `app.js`). You may change that code for the opening motion of rule 15.1 only. Second: the plumbing `build/FLAG.md` names so that a book opened from the library carries the switch into the reader. The library's look, layout and every other behaviour stay untouched.
1.3 Danish ("Moderne Dansk") never appears anywhere in the reader: not as an edition, not as a label, not as a link.
1.4 Children's editions do not exist.
1.5 The reader keeps every production feature unless section 14 ("Removed") names it.

## 2. Look

2.1 Type: EB Garamond for book text and book titles. System UI font for app chrome (labels, buttons, menus). Never a monospaced font; figures use tabular numerals.
2.2 `⁂` marks AI actions. It is teal in the Book, Light and White themes.
2.3 Every colour, size and spacing comes from `tokens/tokens.css`. Do not introduce a value that is not a token.
2.4 Text is **justified** by default in every layout, on every device, with hyphenation as production does it. Alignment does not change when audio plays.
2.5 The AI layer is deliberately pale when not in use (AI margin numbers, collapsed AI notes, the first-visit hint). It becomes full strength when active (hovered, focused, opened). Do not raise its contrast. This is an owner decision made against an accessibility recommendation; do not "fix" it.
2.6 Small-caps labels and links keep the sizes drawn in the frames.
2.7 Each book has its own cloth colour, derived from its cover; a book with no entry (an uploaded or reader-added book) has the default cloth of `build/DATA.md` § 2. Moby-Dick's is sea-green `linear-gradient(180deg,#2b392a,#212c21)`. There are no per-book manual overrides. See `build/DATA.md`. In Book, Light and White the book's board shows 9px of the cloth beyond the page block, its page stacks included, on every side, with a woven texture. Dark has no board (owner ruling 9 Dec 2026 (owner round 1), item 1).
2.8 Each chapter opens with an engraved initial generated for that chapter (dark square, paper double rule, the letter in paper fill), three lines deep, text wrapping round it. One style, a different drawing per chapter. See `build/DATA.md`.
2.9 Text size. The frames show each layout at production's default text-size setting for that layout and window: 19.5px on the spread and 21.5px in the margin reader at 1440×900, 19px on the phone upright, 17.5px on the phone sideways. The text-size control keeps production's range, its steps and its window-dependent default. Every other setting scales the frame's size in proportion to production's scale value (size = frame size × setting ÷ default setting for that layout and window). Line height, initial, margins in ems and card text scale with it as production scales them.
2.9a On the spread and in Compare, a window at least 860px high sets book text 10% larger than the size in 2.9, with everything that scales with it (21.45px at 1440×900 at the default setting); a lower window keeps the 2.9 size. The line keeps about its old length on the larger book of rule 5.2 (owner ruling 9 Dec 2026 (owner round 1), item 2). Frames drawn before this ruling show 19.5px.
2.10 Readability first: book realism never covers the text block. No gradient, filter or transform lies over it, and no effect moves ink/paper contrast by more than 2%, measured on the text columns (owner ruling 9 Dec 2026 (owner round 1), item 1).

## 3. Themes

3.1 Themes: Book (default), Light, White, Dark, and e-ink mode. All exist in production; keep production's names, options and the way a theme is chosen (including any follow-the-system behaviour production has).
3.1a In the new reader the reading font of a reader who has never chosen one is EB Garamond. A reader who chose a font keeps it. With the switch off, production's default stays as it is.
3.1b E-ink draws the book as lines: a 1.5px board, 1px block and fold, stack lines at the fore-edges; borders only, no shadows or gradients (owner ruling 9 Dec 2026 (owner round 1), item 1). The page buttons beside the book stay clear, so they never cut the board's line.
3.2 Dark is a neutral charcoal, never brown, never blue: room a soft pool of light, `radial-gradient(90% 80% at 46% 44%, #1a1b1e, #111214 70%, #0d0e10)` (owner ruling 9 Dec 2026 (owner round 1), item 1; the margin reader's room stays `#151618`), page `#1e1f22`, text `#cfcac0`, accent `#b3aea4`. Dark has no board: the paper block lies in the dim room, its stack edges darker than the page, under a heavy soft shadow. The only warmth is a faint lamp lift on the left page, in the margin. The audio ribbon along the book's foot is a strip of the charcoal cloth `#26282b`. In Dark there is no teal or bright colour anywhere; accents are the muted grey above. The one exception is the reader's own highlights, which keep their five colours at the Dark values in `tokens/tokens.css` (F073).
3.3 The reader has no desk or table texture. Behind the book is a plain room colour or a soft pool of light, never a texture (owner ruling 9 Dec 2026 (owner round 1), item 1).

## 4. Layouts and devices

4.1 Wide desktop window: the reader chooses the layout in Aa → Appearance → Layout: **Margin** (margin reader), **Two-page** (spread), **Compare**.
4.2 Narrow desktop window: **one pane** — a single paged page, like the phone's page, not the margin reader. The breakpoint is production's existing breakpoint for leaving the two-column layouts.
4.3 Phone upright: one paged page.
4.4 Phone held sideways: the margin-reader layout (text with a notes column), no progress foot.
4.5 Tablet upright: one page with the spread's behaviour (cards open from the passage, panels flow from the top bar).
4.6 Tablet lying flat: the two-page spread, scaled so the book fills the height (pages about 4:5), centred, foot under the book.
4.7 Compare is offered on desktop and on a tablet lying flat (wherever production offers it today, except phones). There is no Compare on the phone, upright or sideways.
4.8 Uploaded books (PDFs) read in the margin-reader layout. Their header is the book's title and, once the book is open and has sections, the current section with ∨: "Symposium · The Gathering ∨". No edition part. While the book is being prepared or cannot become a Tinct book, the second part names that state and there is no ∨.
4.9 Other window sizes. The frames fix each layout at one window size. At every other size production's existing sizing logic decides how the layout fits the window, and it must give the frames' geometry at the frames' sizes. Nothing is hard-coded to 1440×900, 390×844 or any other frame size. `tokens/measurements.md` gives the geometry as formulas of the window.
4.10 Phone frames carry an empty band 50px high at the very top. It stands for the device's status area. Build it as the top safe-area inset (zero where the device has none), never as fixed space.

## 5. Two-page spread

5.1 An open book in a plain room, lit from the upper left (owner ruling 9 Dec 2026 (owner round 1), item 1; round 3.1). In Book, Light and White it lies on its cloth board (9px squares); in Dark the paper block lies on the table. The pages are flat: the only shape at their edge is a 3px dip into the gutter at the head, showing the spine hollow (no headband: the owner found it artificial); the turning leaf keeps the same dip. The fore-edges and tail show the individual leaves; the stacks follow progress (left read, right to come; from the book's page estimate, in 26 steps over the book) and meet the board with plain corners. The fold (crease, turn into the gutter, the right page's lit slope) stays inside the margins. Under the text the page is the flat paper colour: no effect may move ink/paper contrast by more than 2% (rule 2.10). Running heads, folios.
5.2 The largest book (owner ruling 9 Dec 2026 (owner round 1), item 2): only the top bar and the foot line keep their room. Geometry at 1440×900: header 56px high; book at x 44, y 65, 1352×794 (height `H − 106`, width `W − 88`, at most 1712px, centred); each page 676×794; outer margin 74px, inner margin 50px; text block 552px wide. The top and bottom page margins, the running head and the folio follow the page's height. The foot line stands 21px under the book. With no top bar and no foot (full screen, and chapter 1 right after the title page) the same book stands centred in the window, so nothing is laid out again when the bar returns. Exact values and formulas: `tokens/measurements.md`.
5.3 Where a chapter opens. Chapter 1 of a book opens on a right-hand page. Its left page carries no running head and no folio: on the landing of a book's first opening it carries the title page (rule 15.2; owner ruling 9 Dec 2026 (owner round 1), item 11, option A: "Yes option A. Ideally a slightly slower fade of the library background to the reader — but it's good."), otherwise it is blank. The introduction never faces chapter 1: its spreads stand before the landing, one page turn back. Every later chapter follows production's rule, unchanged: when the reader reads on (by page turn or narration) through a chapter whose last page stands on a left-hand page, the next chapter opens on the facing right-hand page (F240). In every other case it opens on the left-hand page of a new spread and runs on to the right (F047, F054): when the previous chapter ended on a right-hand page, and whenever the reader arrives at the chapter directly (from contents, a link, another device's place, or by opening the book there). The same holds while the chapter's text is loading. No page other than chapter 1's left page is ever without text.
5.3a No chapter head carries the book's title: not on the spread, in Compare, on the phone or in the margin reader, chapter 1 included (owner ruling 9 Dec 2026 (owner round 1), item 3, option A). The book's title stands on the title page and in the left running head. The chapter head is the chapter line at today's size with a short tapered rule under it (rule 8.1).
5.3b First-visit hint on the spread: one line in the pale AI grey (rule 2.5). On chapter 1's opening it sits directly under the "⁂ primer · summary" line; on any other page it is the quiet line under the book (F054).
5.4 The header dims while reading; while dimmed it shows only "Book · Chapter" in grey. It returns on pointer movement to the top or on any header focus.
5.5 Notes are small printed numbers in the outer margin: yours gold `#a67c12`, AI pale `#9fb0b6`. The passage a note belongs to carries a thin underline in the same colour.
5.5a A margin number appears at the moment production saves the item (a note, or an AI answer production keeps). An open card that is not saved yet has no number.
5.6 A card (your note, explain, ask, define, people — rule 11.8a) opens out of its number, under the selected line (above the line when it would otherwise pass the page's foot), and closes back into its number. The text never moves. While a card is open the rest of the spread dims slightly.
5.7 The page turn is one motion, the same with or without audio.
5.8 Under the book: "% of chapter"; a click switches to "% of book" (production behaviour). While the audio ribbon is up it takes this line's place; the line returns when the ribbon closes. Nothing else hides it. Production's previous-page and next-page buttons for the mouse stay where production has them, restyled with the tokens only (meta grey, no fill); the frames do not draw them.

## 6. Margin reader

6.1 One scrolling column that runs through the whole book. There is no setting for this.
6.2 Every chapter starts on a new sheet: the paper ends after the chapter-end line, 28px of room, then a new sheet begins with the chapter head.
6.3 No sheet carries the book title (rule 5.3a; owner ruling 9 Dec 2026 (owner round 1)). Every sheet starts with its chapter line ("CHAPTER 1.") and the chapter name.
6.4 The cloth border runs down the spine side (left) and along the top of each sheet.
6.5 A notes column sits to the right of the text. Each note is level with its passage. When two notes would overlap, the lower one sits 8px below the one above and returns to its own height when there is room.
6.6 Every passage-anchored AI action lands in the margin as a card beside its passage: Ask, Explain, Simplify, Evaluate, Counterpoint, primer, summary, catch me up. They do not open as header panels in this layout.
6.7 Chat is not a margin card: it opens from the t menu, as in every layout (rule 10.4).
6.8 The top bar fades while the reader scrolls down or reads, and returns when the reader scrolls upward or moves the pointer to the top.
6.9 No minimap bars on the left.
6.10 The first-visit hint is one line of grey text near the top of the sheet.

## 7. Phone

7.1 Top bar: book title, chapter pill, ▶, t. The pill reads number then name: "1 · Loomings ∨". If space is short, truncate the name, never the number.
7.1a Units without a number or without a name. The pill and the desktop header use production's label for the unit. Number and name: "1 · Loomings" (desktop "Chapter 1 — Loomings"). Name only: the name as the edition titles it ("Psalm 23", "Act 1, Scene 1", "Letter 1", "Page 3", "Epilogue — The Drama’s Done"); where such a name holds " — ", the phone pill shows the part before it ("Epilogue"). Number only: the unit word and the number ("Chapter 1"). A chapter whose name is a long argument: rule 16.3.
7.2 There is no Aa button on the phone: Appearance is in the t menu.
7.3 Foot: one unit per state: "page 3 of 20 · 14% of chapter"; a tap switches to book progress (production behaviour). Every phone foot uses this form, in every mode and for every kind of book; only the unit word changes ("of letter", "of act"). No frame's "1 / 15" form is built.
7.4 Phone upright shows **no margin note numbers**. A marked passage keeps its underline or highlight; tapping the marked text opens its card.
7.5 Sheets are bottom cards: chat, Talk, catch me up, reading now, every settings sheet, More, note cards, define, people, ask, explain.
7.6 Two exceptions: (a) contents — including its search and its notes & highlights tab — takes the full page, dropping from the chapter pill; (b) the t menu flows out of the top bar from the t, full width, the bar staying lit. Items chosen in the t menu then open as bottom cards.
7.7 When a bottom card is open, the page and the top bar dim under the same scrim. Exception: Appearance, Advanced and Font (rule 9.3). The t menu never dims the bar.
7.8 The first-visit hint is one line directly under the chapter head's "⁂ primer · summary" line: "hold any passage to highlight or ask".
7.9 The chat card is shorter than production's: it leaves the passage visible above it.
7.10 The selection bar never runs off the screen: two rows (actions above, colours below).
7.11 Free mode keeps its Original · Modern switch at the foot.
7.12 Tap zones for turning the page stay as production has them. A tap on marked text or on a control always wins over a page-turn zone.
7.13 A faint fold on the spine side of the page, inside the 26px margin: on the left edge of a right-hand page (the chapter's first, third, … page) and on the right edge of a left-hand page; it runs on under the top bar unless a panel hangs from the bar (rule 9.2c). No board, no stack (owner ruling 9 Dec 2026 (owner round 1), item 1).

## 8. Chapter start and end

8.1 Chapter head: "CHAPTER 1." · chapter name in italic · a short tapered rule, 34% of the measure and 2px high · the line "⁂ primer · summary" in small caps · the engraved initial. No book title (rule 5.3a; owner ruling 9 Dec 2026 (owner round 1), item 3, option A).
8.2 There is no "Before you start" label and no "primer for chapter 1" wording. The line is exactly "⁂ primer · summary". Where production has only one of the two for a unit, the line shows that one alone ("⁂ primer"). On the title page the line for the whole book reads "⁂ the whole book · primer · summary"; on a biblical book's half-title it is the ordinary line, and its two links open the primer and the summary of that book's chapter 1.
8.3 Chapter end: `⁂` tailpiece over "summary · next chapter →", then one quiet account line for signed-out readers: "keep your place on every device · create a free account".
8.4 On the spread, "next chapter →" is omitted when the next chapter is already on the facing page.
8.5 **Quiz me is removed from books**: not at chapter starts, not at chapter ends, not in the More list. It exists only for uploaded PDFs, where the quiz is open questions (the reader types a short answer and gets a short reply with a quoted line). Never multiple choice.
8.6 Catch me up lives in the t menu.
8.7 Primer, summary and catch me up carry no "Premium" mark. AI use is limited only by the allowance (rule 12.4).

## 9. Top bar and panels

9.1 Desktop header: ← back · "Moby-Dick · Chapter 1 — Loomings · original · 1851 ∨" · ▶ · Aa · t. The edition is always shown in the lit header. There is **no notebook button**.
9.2 Every desktop header control opens the same way, the "paper strip": the header turns to paper under the opened control and the panel continues it downward as one object. The bar flows into the panel through curved joins (rule 9.2b); the panel is never a separate box under the bar. This applies to the chapter line (contents), the book title (reading now), the edition control, Aa (Appearance, Advanced, Font) and t (the t menu and everything in it).
9.2a On the spread and in Compare the top bar is dark. While any panel is open there, the whole bar turns to paper, edge to edge, and returns to dark when the panel closes. In the margin reader the bar has the room's colour; while a panel is open there it takes the panel's paper colour, edge to edge, and returns when the panel closes (F111, F146, F155).
9.2b The join. This is a key feature of the desktop design. Bar and panel are one surface in one colour, with no border line and no gap between them. On each side of the panel where there is window beside it, the bar's bottom edge runs into the panel's side through a concave quarter-circle of radius 16px, filled with the panel's paper, tangent to the bar's bottom edge and to the panel's side: the outline of bar and panel together has no sharp inner corner (F112, F141, F295: both sides). A panel that reaches the window's edge (the panels from Aa and t) is flush with that edge: no join, no gap and a square foot corner on that side, and the join on its other side (F146, F155, F156). The panel's foot corners are rounded, radius 16px. The joins belong to the panel: they take its colour in every theme, appear and go with it, and lie above the scrim. Geometry: `tokens/measurements.md` § 2. A desktop panel with square top corners where it meets the bar is wrong, whatever else matches. Phone panels are not changed by this rule.
9.2c One colour. The bar and the panel it opens have **exactly** the same colour: the same token (`--nr-panel` on desktop: #f3efe6, dark theme #26282b; `--nr-paper` for the phone's bar and panels: #ede8dc, dark theme #1e1f22) and the same pixel value on screen, not nearly the same. Nothing may make them differ. The panel's shadow belongs to the whole shape of bar plus panel and falls on the page only: it never falls upward onto the bar. No line, border, shadow, gradient, tint or scrim lies on the bar above the panel or between the bar and the panel, and no opacity or blend makes one of them lighter or darker than the other. The same holds for the joins of rule 9.2b and for every header inside the panel (tabs row, trail, mini header): they are the same colour as the bar. A reader must not be able to see where the bar ends and the panel begins.
9.3 Panels the reader uses alongside the page do **not** dim it: Appearance, Advanced and Font (the page stays live at true colour and updates as the reader changes a setting), and on desktop the chat panel, the Talk panel and catch me up. Every other panel puts the scrim over the page: contents, reading now, the edition panel, the t menu and every settings panel other than the three above. On the phone, rule 7.7 decides. What a click on the page does while an undimmed panel is open is production's behaviour for that panel today.
9.4 One panel is open at a time. Escape, a click outside, or the trigger closes it and returns focus to the trigger.
9.5 Sub-panels have a back arrow (←) at top-left. They never use a button labelled with the parent's name.
9.6 Appearance keeps every production option (layout, theme, text size, font list with every production font, alignment, line spacing, paragraph spacing, margins, restore defaults).
9.7 The reading angle is a free-text field in AI settings. Book settings' last item is the row "Reading angle — In AI settings ›", which opens AI settings at that field. "Show compare" is not in Book settings (Compare is chosen in Aa → Layout only).
9.8 AI settings says "Summary" (not "Summary and Recap").

## 10. Contents, notes & highlights, search, chat

10.1 Contents is a list of rows, never a grid of bare chapter numbers. A chapter you have read keeps its title in ink and gets a small check mark after the title; the chapter number stays visible. The current chapter keeps its bar and its %.
10.2 The top row of contents has two tabs — "Contents" and "Notes & highlights", in the UI face — and a search icon. Notes & highlights are reached only through this tab.
10.3 Search: tapping the icon turns the top row into the search field. A ← at the left of the field returns to contents. The × always closes the panel. There is no permanently visible search line.
10.4 Chat lives in the t menu in every layout. Opening it shows the book's one thread (production keeps one thread per book, synced, with search over chats). Passage-anchored Ask and Explain are not chat.
10.5 The Bible's contents keeps its levels (Introduction · Old Testament / New Testament → groups → books → chapters as rows) with a breadcrumb in quiet meta grey and `›` separators; only the hovered and the current item are in ink. The testament names are headings of the top view, not rows. Contents opens in the biblical book the reader is in, at their chapter's row; the breadcrumb leads up. From inside one book the reader can reach any other in one step.
10.6 Title page and introduction are reachable from contents at any time.

## 11. Selecting, highlights, notes, cards

11.1 Selection bar: **Ask · Explain · Simplify · More**, then the highlighter with its colours, then note. "More" is the control's accessible name; it is drawn as "···". Where the bar sits relative to the selection (above or below, and its horizontal position) is decided by production's existing placement logic; the design changes the bar's look and contents, not its placement. The frames show one possible placement.
11.2 More is one fixed list, identical in every layout and for new and saved passages: Evaluate, Counterpoint, Copy, Share as image, Define, Show page. An item that does not apply is greyed, never removed. Define applies to a single word only. "People so far" and "Quiz me" are not in the list.
11.3 The highlight looks like a real highlighter applied with care: slightly uneven edges, text ink showing through. It has two strengths: a thin first pass (about 40% of the full ink) while selecting and while a passage is only being asked about, explained or defined; the full stroke once the reader highlights it. The thin pass fades when the card closes. A passage that only has a note (no highlight) is not marked with the highlighter at all: it carries the thin gold underline and its number (rule 5.5).
11.4 Colours: five, in this order: soft ochre (the default), rose, sage, sky, lavender, at the token values. The soft ochre takes the place of production's yellow, whose stored name is `gold`: the stored colour names do not change, and a highlight stored as `gold` is drawn in soft ochre. There is no loud yellow. On desktop the bar of a new selection shows the highlighter icon alone; pressing it highlights in the colour last used, and the bar of a saved highlight shows the five dots and "Remove" (rule 11.5). On the phone the bar's second row shows the five dots from the start (rule 7.10).
11.5 A saved highlight shows the same bar plus its colours; the way to delete it is the word "Remove", never a bare ×.
11.6 Your note card is labelled "your note" and keeps production's tools (bold, italic, list, Ask, minimise, delete, drag), drawn as in F077. Removing a note shows "note removed · undo".
11.7 The explain card is labelled "explain": no icon, no extra heading.
11.8 People cards and define cards have no heading; they start with the name or the word. Both close with × only and are never saved to notes & highlights.
11.8a A people card is production's character card for one person: it opens exactly as production opens it today (the reader selects a character's name). It stays. What is removed is the gallery of everyone ("People so far"), the link to it inside the card, and the More entry (section 14).
11.9 Define looks the same on every device: the sense that fits the passage first, other senses below, then the ask field.
11.10 Every AI ask field has production's three buttons at its right end: microphone, talk (three short bars), send (arrow up). The quiz answer field (PDFs) has microphone and send only.
11.11 Share as image: checkboxes are ink (a black check in a box). No blue anywhere in the share sheet.
11.12 Notes and highlights survive every state change: layout, theme, font, edition, sign-in, sync, errors.

## 12. AI states, limits, accounts

12.1 Every AI surface has designed states for: waiting, streaming, looking something up, failed, busy, interrupted, offline, "kept on this device only". Use production's wording where production has a string.
12.2 Errors, limits and prompts are quiet: one short italic line in the book's serif, meta grey, with a small-caps teal text link. No bold headline, no filled button, no sales copy, no "not now" link. This governs every message inside a reading surface: cards, chat, the ribbon, the lines under the book and on the page. Two things are outside it and are built as drawn: Talk's call controls (the round Reconnect, End and mute buttons are controls of a call, not prompts), and a whole page that failed to load (F273, F274: one sentence in ink, one italic line, text links).
12.3 A guest's eleventh AI action is answered, in the card or chat where it was asked, by one quiet line (rule 12.2) that offers a free account. The question they typed stays in the field, unsent, so it can be sent after sign-up. No separate account sheet opens by itself.
12.4 There is no per-feature Premium lock. Signed-in readers see the allowance only when it matters: running low, used up, with the $5 and $10 top-ups. Production's enforcement stays as it is.
12.5 Talk has every production state: connecting (with the AI disclosure), listening, thinking, speaking, muted, reconnect, microphone refused, minimised, and the guest limit.

## 13. Audio

13.1 The player is the cloth ribbon. It carries the "AI narration" label, the chapter's elapsed and total time as production shows them today, skip back and forward by equal amounts (30 seconds on desktop, 15 seconds on the phone), and the speed control.
13.2 One speed control everywhere — ribbon, Audio settings, phone: the tray list drawn in the speed-tray frames (`10-audio`, "speed" frames), fastest at the top. Range 0.5× to 3× in production's eleven steps of 0.25 (0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3). The frames draw eight rows; build eleven in the same row style.
13.3 The ribbon's audio-settings icon is not the talk glyph.
13.4 While the ribbon is up, the header ▶ becomes a stop that closes the ribbon: ■, a filled square as wide as the ▶ glyph, in the same colour and place (drawn in F219 and, on the phone, F223; sizes in `tokens/measurements.md`). No frame shows it on the spread, where the same square is built. There is one pause control, on the ribbon.
13.4a When the last word of the book has been read, the ribbon shows "the end · {title}", "replay" and "back to the library" (F237), and the header control is ▶ again; pressing it does what "replay" does. This ribbon leaves when the reader turns back a page, opens another chapter or leaves the book.
13.5 The voice is followed word by word. Everything before the current word turns grey `#6a6256`; the grey trails word by word.
13.5a A tap on any word on either page of the spread starts the voice from that word, and the spread stays exactly as it is: a right page never becomes a left page because of audio. The same holds for Pause, Play after a tap made while paused, and "back to the voice". Only when the voice runs off the right page does it turn the spread, one whole spread, by the ordinary page turn (13.8); a word the voice jumps to beyond the spread in view is shown on the spread a page turn would reach. A chapter that opens on the right-hand page (5.3) keeps its opening there. The place saved is the tapped or spoken word. Owner ruling 9 Dec 2026 (owner round 1), item 14: "I don't want a right page to ever turn into a left page because you're selecting audio... you click any word, it continues from there and doesn't jump." This applies to production with the switch off too.
13.6 No per-paragraph play buttons.
13.7 ▶ in the header starts narration where production starts it today. The design does not change the starting point.
13.8 At a chapter's end the voice rests two seconds, then continues into the next chapter (production auto-advance). On the spread it uses the ordinary page turn.
13.9 Guest limits and narration errors use production's wording, shortened to one line where the phone ribbon needs it (exact strings in `states/STATES.md`). They carry at most one link, and only one that does something ("create a free account", "retry"). There is no "keep reading" link.

## 14. Removed (authorised by the owner — remove without asking)

- The header notebook button (10.2 replaces it).
- The Cast: the "People so far" gallery, its entry in More, the "People so far →" link inside a people card, and any cast page. (The single-person people card stays: rule 11.8a.)
- Quiz me in books (8.5).
- The "Ask about this chapter" bar.
- The left minimap bars.
- The whole-book-scroll setting (6.1 makes it the only behaviour).
- Per-paragraph "listen from here" discs.
- "add to shelf" on the title page.
- Edition labels on the page while reading (the edition shows only in the header, on the title page and in Compare's page labels).
- Reading-angle cards, "why it still matters", acclaim quotes and any "not now" link in the reader.
- "Show compare" in Book settings.
- Per-feature Premium marks on AI actions.

## 15. Title page, opening, returning, the end

15.1 First opening of a book: the **new opening** replaces production's (owner ruling 9 Dec 2026 (owner round 1), item 11, option A: "Yes option A. Ideally a slightly slower fade of the library background to the reader — but it's good."). The cover lifts off the shelf and becomes the closed book: the cover on its own ground widened to the board, the cloth spine coming round at the hinge, the thickness at the fore-edge and tail. Its front board then opens in place on the spine and lands as the left half of the open book, carrying the title page; the board under it never moves. The library fades into the reader's room slowly, until after the board stands upright and before it lies open. Exact motion: `spec/MOTION.md` M-01 (spread layouts) and M-02 (phone and one pane). The cover is seen on the shelf and as the closed book, and never again: the title page carries no cover. Production's current order (the cover turns first, then the book zooms) and any other intermediate step are removed.
15.1a The opening is one continuous motion from the shelf to the landing. It rests on nothing but the closed book: when the reader is not ready to be opened onto, the closed book waits for it and the same motion opens later (no flap, no endpaper, no blank page, no loading screen). Where the cover cannot open truly, the open book settles in instead ((c), MOTION.md M-01): a reader not ready 1.5 s after the tap; a cover whose art runs to its edges (no plain ground to widen into the board); a direct link; a reader's own book; a browser with no way to hand the library's picture over. Reduced motion: a 200 ms cross-fade. E-ink: no motion. The first thing the reader can read or act on is the landing.
15.2 The landing is full screen: no top bar, no ▶, no t, no chapter pill. A quiet ← sits in the page's corner and returns to the library. On the spread the book lands on the title page (the left page) facing chapter 1's first page (the right page); on the phone and one pane it lands on chapter 1's first page. On a desktop layout with no spread (the margin reader, Compare) it lands on the first spread of the title page and introduction, the title page on the left. The author block and the introduction (on the phone, the title page, the author block and the introduction) are one page turn back from the landing. The way forward is the page turn, as in a printed book. There is no "start reading", "skip introduction" or "chapter 1 →" control anywhere on these pages. The top bar returns on the first turn inside chapter 1.
15.3 The title page: author in spaced caps, title, subtitle, edition pills ("original · 1851" / "modern english · ai"), difficulty as dots only, from production's three levels (Easy ●●○○○, Medium ●●●○○, Hard ●●●●○; the line is omitted when production has no level for the edition), and no cover. On the spread's landing it stands alone on chapter 1's left page, centred, without the opening line (chapter 1's first words face it). Elsewhere (the phone, the margin reader, Compare) the title page and introduction are one continuous page sequence: the title page as above with the opening line in the chosen edition (the first words of chapter 1 in that edition, cut at the last whole word within 100 characters, followed by "…", in quotation marks), then the author block, then the introduction; on the spread's front matter the author block and the introduction alone, two columns a spread.
15.4 Author block: a small portrait with the name and years beside it under a small "the author" label, with the short author note. It must be visibly separate from the introduction.
15.5 The introduction follows production's content only: opening, Structure, People & ideas. Nothing else in production's primer or introduction data is shown. Section heads are spaced capitals at the drawn size.
15.6 The modern edition's label is "modern english · ai" wherever an edition is labelled: the title page pills, the header, Compare's page labels, the rows of the edition panel. A running sentence may say "Modern English" ("modern english is ready · switch").
15.6a Edition names have one format, style · year ("original · 1851", "butler · 1900"), built from production's registry label. When the registry gives no year, the style stands alone ("original"). An uploaded book has no edition part at all.
15.6b Where production sells an edition for one book, the price stands on that edition's row in the Main version panel (F167) and nowhere else. Everywhere else the edition looks like any other; choosing it leads to production's purchase step.
15.7 Returning to a book already begun opens **directly at the reader's place**: no title page, no introduction, no opening motion to the title page. A brief "finding your place…" state shows while the place resolves.
15.8 When another device's place arrives late and moves the reader, or the reader jumps from contents or from notes & highlights, one quiet line offers the way back: "continue from chapter 5" / "continue from last position" / "back to reading" (Bible: "continue from Psalms 23"). It withdraws when the reader turns the page or scrolls on. Production's logic decides when it shows.
15.9 Changing edition mid-book keeps the reader on the same paragraph. A note made in the other edition stays, marked "made in the original · 1851".
15.10 The last page of a book is a closing page in the book's own style: "THE END", the dates begun and finished, the number of chapters in the edition as the contents lists them, the counts of highlights and notes, the hours listened (only if production already records listening time for the book; omitted when it does not or when the figure is zero), "summary of the book", share, back to the library. No quiz.

## 16. Compare, Bible, other book types

16.1 Compare: the original on the left page, modern English on the right, each page labelled ("original · 1851" / "modern english · ai"). Paragraph n starts at the same height on both pages: whichever page has the shorter paragraph gains the space after it. The left page dictates where pages break. When the right page's version of the last paragraph is longer than the room the left page gives it, the rest continues at the top of the next right-hand page, and both pages are level again from the next paragraph. One folio, centred under the gutter.
16.2 Bible text: verse numbers small in the line; Psalms and other poetry set as poetry; a half-title page between two biblical books; a quiet line when a translation lacks a book.
16.2a Free mode is production's guest reader at `/reader?book={id}&mode=free`. It keeps production's behaviour. Desktop header: the switch "original · modern · both" at the right before the t, in place of ▶ and Aa; no edition part (the switch names it). "Both" is Compare. Phone: the switch "original · modern" at the foot beside the page line (rules 7.3, 7.11). There is no "⁂ primer · summary" line, no narration and no Talk in free mode.
16.3 Plays, poems, long chapter arguments and the other edge cases in section `21-edges` follow their frames. A long chapter argument shows two lines then "…" and expands on click; the header uses "Book 17" alone when the chapter name is an argument.
16.4 Footnotes and figures: the design does not change them. Keep production's behaviour, restyled only through the tokens (text colour, meta grey, fonts).

## 17. Accessibility

17.1 Visible focus ring on every interactive element, on keyboard focus only: 2px solid, 2px offset. Colour: teal `--nr-focus-ring` on paper-coloured surfaces; the lighter `--nr-focus-ring-on-dark` on the dark room and dark top bar of the spread and Compare; the accent grey in Dark; black in e-ink.
17.2 Every icon-only control has an accessible name (t: "Tinct menu: chat, talk, settings").
17.3 Reduced motion: the opening, the page turn and card/panel motions become cross-fades.
17.4 Largest text size: the initial drops to two lines (from the size at which three lines of the initial would take more than a third of the text block's width; values in `tokens/measurements.md`); long words hyphenate. Smallest and largest sizes must not clip any card, panel or the ribbon.
17.5 Phone keyboard up: the sheet shrinks to the quoted line plus the field, pinned above the keyboard; the quoted line stays visible.
17.6 Rule 2.5 (pale AI layer) is the one deliberate exception to contrast targets.

## 18. Reading position — the rule above all

18.1 No change of layout, theme, font, text size, edition, panel, card, audio state, sign-in or sync may lose the reader's place. Follow the invariants in the repository's `AGENTS.md` ("Reader And Position Invariants"; `CLAUDE.md` "Reading-position invariants" points to them) and the live position code (`app/src/lab/labPosition*`). If a design rule here cannot be met without risking the place, the place wins: keep the place, log it in `QUESTIONS.md`.
