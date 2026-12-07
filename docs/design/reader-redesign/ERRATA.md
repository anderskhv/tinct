# Errata — frames that contradict the rules

What this file is: the known places where a frame (PNG or reference page) shows something the owner later decided against, or where two frames disagree. For each, the ruling.
When to read it: before building any frame listed here, and whenever a frame seems to contradict `DESIGN-RULES.md`.
The rule always wins over the frame. If you find a contradiction that is not listed, `DESIGN-RULES.md` still wins; add the frame to `QUESTIONS.md`.

The compare script must not fail a frame for a difference listed here; `build/COMPARE.md` says how to register an erratum as an expected difference.

| Frames | What the frame shows | Ruling (build this) | Rule |
|---|---|---|---|
| F018 | The margin reader's top bar fully lit while reading | The top bar fades while reading and returns on upward scroll | 6.8, MOTION M-09 |
| F233, F235, F243 | ‖ (pause) in the header during audio | ■ stop in the header while the ribbon is up; pause is on the ribbon only | 13.4 |
| F243 | Phone pill "Chapter 1 — …" | "1 · Loomings ∨" | 7.1 |
| F235, F236, F240–F242, F246 | "⁂ primer for chapter 2" (F242: "⁂ primer for the epilogue") | "⁂ primer · summary" | 8.2 |
| F235 | Book title above chapter 2 in the margin reader | Chapter 2's sheet starts with "CHAPTER 2." | 6.3 |
| F246 | Ribbon label "LOOMINGS" on the first page of chapter 2 | "ai narration · the carpet-bag": the label names the chapter being read | 13.1 |
| F065 | Colour dots in reverse order | Soft ochre first, then production's colours in production's order (as F067, F072) | 11.4 |
| F055, F077, F088, F102, F108 and every other spread frame with a card open | The page at full strength behind an open card | The rest of the spread fades to opacity .78 while a card is open | 5.6, MOTION M-15 |
| F168–F170, F228–F232, F250, F251 | Eight speed rows; the order differs between the tray and Audio settings | Eleven rows (0.5× to 3× in steps of 0.25), fastest at the top, the same list in the tray, in Audio settings and on the phone | 13.2 |
| Any spread frame | No previous/next page buttons under the book | Production's buttons stay, restyled | 5.8 |
| F323–F325, F328, F347–F349 | Moby-Dick cloth in teal `#24404d → #1a313b` | Sea-green `#2b392a → #212c21` (the cloth table in `build/data/cloth/cloth.json` wins for every book) | 2.7 |
| F047, F287–F290, F342, F343 | Other books drawn with older cloth colours | The cloth table wins | 2.7 |
| F216–F218, F230, F232 | Dark theme in slightly different greys (`#202124`, `#8e8b85`, `#a19d95`) | The Dark tokens (page `#1e1f22`, secondary text `#9c9890`, accent `#b3aea4`) | 3.2 |
| F114–F117 | Teal current-chapter bar in Dark | Accent grey `rgba(179,174,164,.13)`; no teal in Dark | 3.2 |
| F081 | Label "your note · loomings" | "your note" | 11.6 |
| Every frame | No word of book text is hyphenated | Hyphenate as production does; line breaks may differ from the picture | 2.4 |
| F047, F287, F288, F291, F341, F343, F345 | A sea motif (waves, shells, rigging) on the initial of a book that is not Moby-Dick | Sea motifs are for Moby-Dick only; other books use vines, patchwork or rope by the rule in `build/DATA.md` § 1 | 2.8 |
| F287 | The left page blank at John 3 | The left page carries the end of the previous chapter (John 2); only the first chapter of a whole book has a blank left page | 5.3 |
| F117–F123, F132 | Header edition part "· original · 1851 ∨" on a Bible frame | The translation's short name: "Berean Standard ∨" | 9.1 |
| F177, F293, F294 | The page behind the panel shows Moby-Dick text (F294 also the Moby-Dick title) | The fixture's own book: Hamlet (F177), The Bible at Tobit 1 (F293, F294) | `states/STATES.md` (the fixture) |
| F293, F294 | Rows "World English Bible, Catholic" and "King James Version" | Production's edition labels: "World English Bible, Catholic Edition", "King James Version (1611)" | `README.md` § 4 (production stands) |
| F258, F260 | Talk heading "Connection lost" | Production's "Disconnected" | 12.1 |
| F264 | Ribbon "audio could not start · try again" | Production's words: "audio couldn’t start · retry" | 13.9 |
| F300 | Foot line "modern english is ready · switch to it" | "modern english is ready · switch" (production's word) | 12.1 |
| F331 | "This PDF has no recognised text, so it opens as its original pages only." | Production's sentence: "This PDF needs recognised text before it can become a Tinct book. You can keep reading its original pages." | 12.1 |
| F338, F339, F343 | Edition part without the middle dot: "original 1813", "butler 1900", "original 1674" | One format, style · year: "original · 1813", "butler · 1900", "original · 1674" | 9.1, 15.3 |
| F339, F340 | Header and pill "Book 17 — Telemachus and his mother meet…"; F340 sets the argument in five lines | "Book 17" alone (phone pill "Book 17 ∨"); the argument shows two lines, then "…", and opens on a click | 16.3 |
| F341 | Phone pill "A Case of Id… ∨" with no number | "3 · A Case of… ∨" | 7.1 |
| F345 | Phone foot "1 / 8 of letter · 0%" | "page 1 of 8 · 0% of letter" | 7.3 |
| F327 | Free mode header still shows "· original · 1851 ∨" | No edition part in free mode; the switch "original · modern · both" names the edition | `states/NEW-BEHAVIOUR.md` N-66 (designer default) |
| F328 | The ordinary Compare header in free mode | The free-mode header: the switch with "both" underlined in place of "· compare ∨"; no ▶, no Aa | `states/NEW-BEHAVIOUR.md` N-66 |
| F335, F336 | Three buttons in the quiz answer field | Two: microphone and send | 11.10 |
| F304 | The focus ring drawn 5px away from the t | `outline-offset: 2px`; colour `--nr-focus-ring-on-dark` here (the spread's dark top bar), `--nr-focus-ring` on paper-coloured surfaces | 17.1 |
| F326 | The page dimmed behind the Appearance panel | Appearance does not dim the page | 9.3 |
| F257 | The busy line below the fold of the chat card | After the failure the thread scrolls so the line is in view | `states/STATES.md` F257 (designer default) |
| F028–F031, F063–F073, F097–F099, F101 | The ⁂ in the primer line at 14px, small caps, tracking 2.24px | 16.1px, no tracking, as every other frame | 2.3 |
| F309 | Phone chat sheet label in italic 16px | Small caps 14px with the 1px rule under it; top radius 22px, 14px only while the sheet sits on the keyboard | 2.3 |
| F064, F071, F146, F148, F150, F155, F161, F163, F168, F171, F173, F178–F180 | Margin reader: chapter head 40px below the sheet top; scroll area to the window bottom with 18px and 44px fades | Chapter head 84px below the sheet top; scroll area ends at y 886; fades 26px top, 30px bottom | 2.3 |
| F079 | Note card padding 14px 16px 12px, outline `rgba(32,26,19,.06)`, tools in the book face | Padding 13px 16px 12px, outline `rgba(32,26,19,.07)`, tools in system UI 700 13.5px (as F077) | 2.3 |
| F281–F283 | "AI use" row with no padding | Padding 6px 0, as in the t menu | 2.3 |
| F147, F149, F151, F156, F158–F160, F162, F164, F167, F169, F172, F174, F177, F183–F187, F193–F195, F197–F203, F209–F211, F250, F256, F258, F259, F278, F279, F284, F285, F293, F295, F315, F326 | The right page has padding 6px 0 and a 1px bottom line while a panel is open | No padding, no line | 2.3 |
| F023, F213–F249, F262–F267, F270 | Chapter head rule at opacity .9 in the audio frames | Opacity 1 | 2.3 |
| F023, F214, F221, F222, F229, F238–F242, F248, F262–F264 | Book shadow `rgba(0,0,0,.5)` and cloth sheen from `rgba(255,240,210,.06)` in the audio frames | Shadow `0 30px 60px rgba(0,0,0,.55)`; sheen from `rgba(255,240,210,.09)` | 2.3 |

How to read the table: a row that names frame ids is read by `build/compare/compare.cjs`, which prints the ruling on that frame's report entry and lets an accepted region stand for it (`build/COMPARE.md` § 5). The same ruling is the line **Erratum** in the frame's block in `states/STATES.md` (`errata` in `states/states.json`). "Any spread frame" and "Every frame" rows name no id: the first is declared once in `build/compare/assertions/_accept.json`, the second is covered by the text regions of `build/COMPARE.md` § 5.

The measured disagreements between frames, with both values, are in `tokens/inconsistencies.md` § 1. It and this file agree; if they ever do not, this file wins.
