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
| F235, F240 | "⁂ primer for chapter 2" | "⁂ primer · summary" | 8.2 |
| F235 | Book title above chapter 2 in the margin reader | Chapter 2's sheet starts with "CHAPTER 2." | 6.3 |
| F065 | Colour dots in reverse order | Soft ochre first, then production's colours in production's order (as F067, F072) | 11.4 |
| F055, F077, F088, F102, F108 and every other spread frame with a card open | The page at full strength behind an open card | The rest of the spread fades to opacity .78 while a card is open | 5.6, MOTION M-15 |
| F228–F232, F168 | Eight speed rows; the order differs between the tray and Audio settings | Eleven rows (0.5× to 3× in steps of 0.25), fastest at the top, the same list in the tray, in Audio settings and on the phone | 13.2 |
| Any spread frame | No previous/next page buttons under the book | Production's buttons stay, restyled | 5.8 |
| F323–F325, F328, F347–F349 | Moby-Dick cloth in teal `#24404d → #1a313b` | Sea-green `#2b392a → #212c21` (the cloth table in `build/data/cloth/cloth.json` wins for every book) | 2.7 |
| F047, F287–F290, F342, F343 | Other books drawn with older cloth colours | The cloth table wins | 2.7 |
| F216–F218, F230, F232 | Dark theme in slightly different greys (`#202124`, `#8e8b85`, `#a19d95`) | The Dark tokens (page `#1e1f22`, accent `#b3aea4`) | 3.2 |
| F114–F117 | Teal current-chapter bar in Dark | Accent grey `rgba(179,174,164,.13)`; no teal in Dark | 3.2 |
| F081 | Label "your note · loomings" | "your note" | 11.6 |
| Every frame | No word of book text is hyphenated | Hyphenate as production does; line breaks may differ from the picture | 2.4 |
| F343, F287 | A sea motif (rigging, shells) on the initial of a book that is not Moby-Dick | Sea motifs are for Moby-Dick only; other books use vines, patchwork or rope by the rule in `build/DATA.md` § 1 | 2.8 |

The full list of measured disagreements between frames, each with its ruling, is `tokens/inconsistencies.md`. It and this file agree; if they ever do not, this file wins.
