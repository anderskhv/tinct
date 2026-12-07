# Errata — frames that contradict the rules

What this file is: the known places where a frame (PNG or reference page) shows something the owner later decided against, or where two frames disagree. For each, the ruling.
When to read it: before building any frame listed here, and whenever a frame seems to contradict `DESIGN-RULES.md`.
The rule always wins over the frame. If you find a contradiction that is not listed, `DESIGN-RULES.md` still wins; add the frame to `QUESTIONS.md`.

The compare script must not fail a frame for a difference listed here. `build/COMPARE.md` § 5 says how to register an erratum as an expected difference.

| Frames | What the frame shows | Ruling (build this) | Rule |
|---|---|---|---|
| F018 | The margin reader's top bar fully lit while reading | The top bar fades while reading and returns on upward scroll | 6.8, MOTION M-09 |
| F233–F236, F243–F246 | ‖ (pause) in the header during audio | ■ in the header while the ribbon is up, as F219 draws it (phone: F223): a filled square in the colour and place of ▶ (`tokens/measurements.md`, "Header: stop ■"). ■ stops narration and closes the ribbon. Pause is on the ribbon only | 13.4 |
| F243–F247 | Phone pill "Chapter 1 — …" (F246 "Chapter 2 — …", F247 "Epilogue — …") | F243–F245: "1 · Loomings ∨". F246: "2 · The Carpet-Bag ∨". F247: "Epilogue ∨" | 7.1, 7.1a |
| F235, F236, F240–F242, F246 | "⁂ primer for chapter 2" (F242: "⁂ primer for the epilogue") | "⁂ primer · summary" | 8.2 |
| F235, F236 | Book title above chapter 2 in the margin reader | Chapter 2's sheet starts with "CHAPTER 2." | 6.3 |
| F237, F242, F247 | Ribbon link "back to library" | "back to the library" | 13.4a |
| F240, F241 | "summary · next chapter →" at the end of chapter 1 while chapter 2 opens on the facing page | "summary" alone | 8.4 |
| F290 | Half-title line "⁂ primer for the book" | "⁂ primer · summary", the ordinary line. It opens the primer and the summary of chapter 1 of the biblical book; production has no primer and no summary for a single biblical book | 8.2 |
| F246 | Ribbon label "LOOMINGS" on the first page of chapter 2 | "ai narration · the carpet-bag": the label names the chapter being read | 13.1 |
| F262 | Ribbon "daily narration limit reached · keep reading" | "daily narration limit reached", with no link: production's visible words (`app/src/lab/LabApp.tsx:8637`) in the ribbon's label style, the same on the phone. The line's accessible name is production's full sentence, "The narration budget for today is used up. You can keep reading." (`app/src/lab/labNarration.ts:312`) | 13.9 |
| F065 | Colour dots in reverse order | Soft ochre first, then production's colours in production's order (as F067, F072) | 11.4 |
| F055, F077, F088, F102, F108 and every other spread frame with a card open | The page at full strength behind an open card | The rest of the spread fades to opacity .78 while a card is open | 5.6, MOTION M-15 |
| F168–F170, F228–F232, F250, F251 | Eight speed rows; the order differs between the tray and Audio settings | Eleven rows (0.5× to 3× in steps of 0.25), fastest at the top, the same list in the tray, in Audio settings and on the phone | 13.2 |
| Any spread frame | No previous/next page buttons under the book | Production's buttons stay, restyled | 5.8 |
| F323–F325, F328, F347–F349 | Moby-Dick cloth in teal `#24404d → #1a313b` | Sea-green `#2b392a → #212c21` (the cloth table in `build/data/cloth/cloth.json` wins for every book) | 2.7 |
| F047, F287–F290, F342, F343 | Other books drawn with older cloth colours | The cloth table wins | 2.7 |
| F114–F117, F216–F218, F230, F232 | Dark theme in slightly different greys (`#202124`, `#8e8b85`, `#a19d95`) | The Dark tokens (page `#1e1f22`, secondary text `#9c9890`, accent `#b3aea4`) | 3.2 |
| F114–F117 | Teal current-chapter bar in Dark | Accent grey `rgba(179,174,164,.13)`; no teal in Dark | 3.2 |
| F081 | Label "your note · loomings" | "your note" | 11.6 |
| Every frame | No word of book text is hyphenated | Hyphenate as production does; line breaks may differ from the picture | 2.4 |
| F047, F287, F288, F291, F341, F343, F345 | A sea motif (waves, shells, rigging) on the initial of a book that is not Moby-Dick | Sea motifs are for Moby-Dick only; other books use vines, patchwork or rope by the rule in `build/DATA.md` § 1 | 2.8 |
| F287, F339 | The left page blank; the chapter opens on the right page | The fixture opens the chapter directly, so the chapter opens on the left-hand page of the spread and runs on to the right-hand page. No page is blank. The frame is compared `structural` | 5.3 |
| F272 | The left page blank while chapter 2 loads | The left page carries the end of chapter 1, as F240 draws it: the fixture reaches chapter 2 by a page turn from chapter 1's last left-hand page. The frame is compared `structural` | 5.3 |
| F008 | The left page before chapter 1 carries the running head "INTRODUCTION" and the folio "x" | That page carries no running head and no folio. The ← stays in its corner | 5.3 |
| F020 | The first-visit hint at the top of the right page, above the book title, in `#6a6256` | The hint sits directly under the "⁂ primer · summary" line, centred on the page, in the pale AI grey of the hint, `--nr-hint` (`#8a8273`, as F017) | 5.3b |
| F022 | "∨" after the chapter in the dimmed header | The dimmed header shows only "Moby-Dick · Chapter 1 — Loomings" | 5.4 |
| F147, F149, F151, F156, F158, F160, F162, F164, F167, F169, F172, F174, F177, F183–F187, F193–F195, F197–F203, F209–F211, F250, F256, F258, F259, F278, F279, F284, F285, F293, F295, F315, F326 | No line under the book while a panel, the chat, Talk or catch me up is open | The line under the book stays ("14% of chapter" at the fixture's place). Only the audio ribbon takes its place | 5.8 |
| F117–F123, F132 | Header edition part "· original · 1851 ∨" on a Bible frame | The translation's short name: "Berean Standard ∨" | 9.1 |
| F177, F293, F294 | The page behind the panel shows Moby-Dick text (F294 also the Moby-Dick title) | The fixture's own book: Hamlet (F177), The Bible at Tobit 1 (F293, F294) | `states/STATES.md` (the fixture) |
| F293, F294 | Rows "World English Bible, Catholic" and "King James Version" | Production's edition labels: "World English Bible, Catholic Edition", "King James Version (1611)" | `README.md` § 4 (production stands) |
| F258, F260 | Talk heading "Connection lost" | Production's "Disconnected" | 12.1 |
| F264 | Ribbon "audio could not start · try again" | Production's words: "audio couldn’t start · retry" | 13.9 |
| F300 | Foot line "modern english is ready · switch to it" | "modern english is ready · switch" (production's word) | 12.1 |
| F331 | "This PDF has no recognised text, so it opens as its original pages only." | Production's sentence: "This PDF needs recognised text before it can become a Tinct book. You can keep reading its original pages." | 12.1 |
| F330 | Header "Field notes, 2026 · Preparing ∨" | "Field notes, 2026 · Preparing", no ∨ | 4.8 |
| F331 | Header "Your books · Survey 1911 (scan) ∨" | "Survey 1911 (scan) · Original pages", no ∨: the title slot holds the PDF's title and the second part names the state | 4.8 |
| F338, F339, F343 | Edition part without the middle dot: "original 1813", "butler 1900", "original 1674" | One format, style · year: "original · 1813", "butler · 1900", "original · 1674" | 9.1, 15.6a |
| F177, F342, F350, F351 | Edition part "· original · 1851 ∨" on Hamlet (F177); "· original ∨" on The Brothers Karamazov (F342) and on every small header of the two boards (F350, F351) | Style · year from the registry label (`app/src/data/bookRegistry.ts`). Hamlet: "original" (the label "Original Text" has no year). The Brothers Karamazov: "garnett · 1912". On the boards: Moby-Dick "original · 1851", Frankenstein "original · 1831", Pride and Prejudice "original · 1813", The Odyssey "butler · 1900", Crime and Punishment "garnett · 1914", The Bible "Berean Standard" | 15.6a, 9.1 |
| F295 | Header "Loomings· ORIGINAL · 1851 ∧" with no space before the dot | The header of F020 with ∧ in place of ∨ while the edition panel is open: "Moby-Dick · Chapter 1 — Loomings · original · 1851 ∧" | 9.1 |
| F298, F299 | Edition label "Tinct Modern English · AI" | "modern english · ai" | 15.6 |
| F301–F303 | "135 chapters · 41 highlights · 12 notes · 9 hours listened" | The chapter count is the number of entries in the edition's contents (the fixture's Moby-Dick: "136 chapters"). "9 hours listened" stands only when production records listening time for the book and the figure is above zero | 15.10 |
| F339, F340 | Header and pill "Book 17 — Telemachus and his mother meet…"; F340 sets the argument in five lines | "Book 17" alone (phone pill "Book 17 ∨"); the argument shows two lines, then "…", and opens on a click | 16.3 |
| F341 | Phone pill "A Case of Id… ∨" with no number | "3 · A Case of… ∨" | 7.1 |
| F345 | Phone foot "1 / 8 of letter · 0%" | "page 1 of 8 · 0% of letter" | 7.3 |
| F329 | Phone foot "1 / 15" in free mode | "page 1 of 15 · 0% of chapter", at the right of the "ORIGINAL · MODERN" band | 7.3 |
| F327 | Free mode header still shows "· original · 1851 ∨" | No edition part in free mode; the switch "original · modern · both" names the edition | `states/NEW-BEHAVIOUR.md` N-66 (designer default) |
| F327 | The first-visit hint in the notes column, on two lines | One line near the top of the sheet, as F017 | 6.10 |
| F328 | The ordinary Compare header in free mode | The free-mode header: the switch with "both" underlined in place of "· compare ∨"; no ▶, no Aa | `states/NEW-BEHAVIOUR.md` N-66 |
| F335, F336 | Three buttons in the quiz answer field | Two: microphone and send | 11.10 |
| F335–F337 | Header "Moby-Dick · Chapter 1 — Loomings · your PDF ∨" and Moby-Dick text standing in for the uploaded book | The fixture's own book: header "Symposium · The Gathering ∨" with no edition part, and the text of the text set `own-symposium` (`states/states.json`, `canned_text`). The words "your PDF" never stand in the header. The frame is compared `structural` | 4.8 |
| F137, F138 | The summary line "301 entries · 10 chapters" after one entry was removed; rows of chapter 3 that quote “Landlord, I’ll not sleep with him.”, which is not in the edition's text | The count after the removal: "300 entries · 10 chapters". The list is in reading order and quotes the edition's text (the set `moby-301-entries` in `states/states.json`), so its rows are not the picture's rows. The frame is compared `structural` | `states/STATES.md` F137 (designer default) |
| F304 | The focus ring drawn 5px away from the t | `outline-offset: 2px`; colour `--nr-focus-ring-on-dark` here (the spread's dark top bar), `--nr-focus-ring` on paper-coloured surfaces | 17.1 |
| F177, F326 | The page dimmed behind the Advanced panel (F177) and the Appearance panel (F326) | Appearance, Advanced and Font do not dim the page. The frame is compared `structural` | 9.3 |
| F333, F334 | An uploaded PDF's original pages drawn as set text | The reader draws the pages of the PDF itself. The frame is compared `structural` | `build/COMPARE.md` § 5 |
| F271 | The lit header "Moby-Dick · Title page ∨ ▶ Aa t" and the foot "Title page" on the offline title page | No header and no foot on the title page. The quiet ← stays in the page's corner | 15.2 |
| F061, F062 | Body text set ragged-right | Justified, as on every other phone page (F245 shows the same page justified) | 2.4 |
| F306 | A stretched line ("coral reefs—commerce") at the largest text size | The frame's line breaks are not matched. Long words hyphenate and no line is stretched | 17.4 |
| F257 | The busy line below the fold of the chat card | After the failure the thread scrolls so the line is in view | `states/STATES.md` F257 (designer default) |
| F028–F031, F063–F073, F097–F099, F101 | The ⁂ in the primer line at 14px, small caps, tracking 2.24px | 16.1px, no tracking, as every other frame | 2.3 |
| F309 | Phone chat sheet label in italic 16px | Small caps 14px with the 1px rule under it; top radius 22px, 14px only while the sheet sits on the keyboard | 2.3 |
| F064, F071, F146, F148, F150, F155, F161, F163, F168, F171, F173, F178–F180 | Margin reader: chapter head 40px below the sheet top; scroll area to the window bottom with 18px and 44px fades | Chapter head 84px below the sheet top; scroll area ends at y 886; fades 26px top, 30px bottom | 2.3 |
| F079 | Note card with × only; padding 14px 16px 12px, outline `rgba(32,26,19,.06)`, tools in the book face | The note card of F077: drag handle, gold number, "YOUR NOTE", minimise, delete, then "B", "I", "•" and "⁂ ASK". Padding 13px 16px 12px, outline `rgba(32,26,19,.07)`, tools in system UI 700 13.5px | 11.6, 2.3 |
| F082 | The chooser reads "3 notes on this line" and lists note 3. The passage of note 3 starts on the next line, and its number 3 has its own place there | The chooser lists the notes whose passages start on the clicked line: "2 notes on this line", rows 1 and 2. Number 3 keeps its own place one line lower | `spec/INTERACTION.md` R-113 (designer default) |
| F281–F283 | "AI use" row with no padding | Padding 6px 0, as in the t menu | 2.3 |
| F147, F149, F151, F156, F158–F160, F162, F164, F167, F169, F172, F174, F177, F183–F187, F193–F195, F197–F203, F209–F211, F250, F256, F258, F259, F278, F279, F284, F285, F293, F295, F315, F326 | The right page has padding 6px 0 and a 1px bottom line while a panel is open | No padding, no line | 2.3 |
| F023, F213–F249, F262–F267, F270 | Chapter head rule at opacity .9 in the audio frames | Opacity 1 | 2.3 |
| F023, F214, F221, F222, F229, F238–F242, F248, F262–F264 | Book shadow `rgba(0,0,0,.5)` and cloth sheen from `rgba(255,240,210,.06)` in the audio frames | Shadow `0 30px 60px rgba(0,0,0,.55)`; sheen from `rgba(255,240,210,.09)` | 2.3 |

How to read the table:

- A row that names frame ids is read by `build/compare/compare.cjs`. It prints the ruling on that frame's report entry and lets an accepted region stand for it (`build/COMPARE.md` § 5).
- Each row is also in the `errata` list of every frame it names in `states/states.json`, and is the block **Errata** of that frame in `states/STATES.md`. `build/check/check-refs.py` fails when the two differ. To change a ruling: edit the row here, then run `python3 -I build/check/make-states-md.py --sync-errata`.
- "Any spread frame" and "Every frame" rows name no id. The first is declared once in `build/compare/assertions/_accept.json`. The second is covered by the text regions of `build/COMPARE.md` § 5.
- A frame whose ruling changes more than 15% of its picture is compared `structural`, not `pixel` (`build/COMPARE.md` § 5). These frames are F137, F138, F177, F272, F287, F326, F333–F337, F339. Their rows say so.
- The words a ruling puts in place of the frame's words are in the frame's `copy` list in `states/states.json` with the status of the new words. A copy assertion uses the ruling's words.

The measured disagreements between frames, with both values, are in `tokens/inconsistencies.md` § 1. It and this file agree; if they ever do not, this file wins.
