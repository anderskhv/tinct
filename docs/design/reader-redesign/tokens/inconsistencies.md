# Inconsistencies between frames

What this file is: every place where two frames draw the same thing with different values, and the one value to build.
When to read it: before you copy a value from a frame listed here, and whenever a pixel comparison fails on one of these frames.
How it was made: the computed style of every element in all 351 reference pages was compared by class, layout and theme. "(designer default)" marks a ruling the designer made where no rule in `../DESIGN-RULES.md` settles the value. It is binding; all of them are listed in `../DESIGNER-DEFAULTS.md`.

## 1. Disagreements: build the value in the "Build this" column

Where the ruling differs from a frame, that frame's picture is wrong in that detail only. The reference page of the frame still matches its picture, so it carries the same wrong detail.

| # | What | Frames A | Value A | Frames B | Value B | Build this | Why |
|---|---|---|---|---|---|---|---|
| 1 | Dark theme: page, secondary text, accent | F073, F114–F117, F319, F321 | page `#1e1f22`, secondary text `#9c9890`, accent `#b3aea4` | F216–F218, F230, F232 (audio frames) | page `#202124`, secondary text `#8e8b85`, accent `#a19d95` | page `#1e1f22`, secondary text `#9c9890`, accent `#b3aea4` | The theme frames F319 and F321 define Dark; `../DESIGN-RULES.md` 3.2 names the same values. The audio frames were drawn from their own colour list. (designer default) |
| 2 | Dark theme: bar under the current chapter in contents | F114–F117 | `rgba(31,74,92,.13)` (teal) | F111–F113 (Book) | `rgba(31,74,92,.13)` | Dark: `rgba(179,174,164,.13)` (the Dark accent at the same strength). Book stays as drawn. | `../DESIGN-RULES.md` 3.2: Dark has no teal or blue anywhere. |
| 3 | Cloth of Moby-Dick | F323–F325, F328, F347–F349 | `linear-gradient(180deg, #24404d, #1a313b)` (teal) | F021 and 126 other spread frames | `linear-gradient(180deg, #2b392a, #212c21)` (sea-green) | `#2b392a` to `#212c21` | `../DESIGN-RULES.md` 2.7: the cloth is the colour taken from the book's cover, sea-green for Moby-Dick (`../build/data/cloth/cloth.json`). |
| 4 | The ⁂ sign in the primer line | F028–F031, F063–F073, F097–F099, F101 | book 400 14px, small caps, tracking 2.24px | F008, F017, F024 and every other frame | book 400 16.1px, no tracking | 16.1px, no tracking | The shared kit draws it at 1.15 x the 14px line, and every other frame agrees. (designer default) |
| 5 | Phone tool sheet "chat": label and top corners | F309 (keyboard up) | label italic 16px, sentence style; top radius 14px | F143–F145, F188–F192, F196, F204–F207, F212, F257, F260–F261, F269, F280, F286 | label small caps 14px, tracking 1.96px, 1px rule under it; top radius 22px | label small caps 14px with the rule. Radius: 22px; 14px only while the sheet sits on the keyboard. | Chat, Talk, catch me up and reading now are tool sheets in every other frame. (designer default) |
| 6 | Label of your note on the phone | F081 | "your note · loomings" | F077, F079, F310 | "your note" | "your note" | `../DESIGN-RULES.md` 11.6: the note card label is "your note". |
| 7 | Margin numbers on the phone | F026, F027 (phone sideways) | numbers beside the text | F025, F072, F080, F081 (phone upright) | no numbers; the passage keeps its thin underline | both as drawn: no numbers on the phone upright, numbers on the phone sideways | `../DESIGN-RULES.md` 7.4. The phone upright has no margin to print them in. |
| 8 | Margin reader: chapter head below the sheet top | F064, F071, F146, F148, F150, F155, F161, F163, F168, F171, F173, F178–F180 | 40px | F017 and the other margin-reader frames | 84px | 84px | F017–F019 are the frames that define the margin reader. The listed frames are panel and selection frames drawn on a sheet with another geometry. (designer default) |
| 9 | Margin reader: scroll area and its edge fades | F064, F071, F146, F148, F150, F155, F161, F163, F168, F171, F173, F178–F180 | runs to the window bottom (y 900); fades 18px top, 44px bottom | F017–F019 and the other margin-reader frames | ends at y 886 (14px of room under it); fades 26px top, 30px bottom | ends at y 886; fades 26px top, 30px bottom. While the audio ribbon shows: no bottom fade, the ribbon covers the last 58px. | Same reason as the row above. (designer default for the fade lengths) |
| 10 | Card in the notes column: padding and outline | F079 | padding 14px 16px 12px; outline `rgba(32,26,19,.06)`; note tools in the book face, 700, 14px | F056, F060, F089, F092, F096, F104–F105, F109, F181–F182, F253, F276, F282, F335–F337 | padding 13px 16px 12px; outline `rgba(32,26,19,.07)` | padding 13px 16px 12px; outline `rgba(32,26,19,.07)`; note tools system UI 700 13.5px (as F077) | F079 uses a card class no other frame uses; the other frames agree. (designer default) |
| 11 | AI use row in the t menu and in limit messages: padding | F158, F284–F286 | 6px 0 | F281–F283 | none | 6px 0 | It then lines up with the other rows of the menu. (designer default) |
| 12 | Right page of the spread while a panel is open | F147, F149, F151, F156, F158–F160, F162, F164, F167, F169, F172, F174, F177, F183–F187, F193–F195, F197–F203, F209–F211, F250, F256, F258–F259, F278–F279, F284–F285, F293, F295, F315, F326 | the right page has padding 6px 0 and a 1px bottom line `rgba(106,98,86,.12)` | F021 and every other spread frame | no padding, no line | no padding, no line | An accident of the drawing: a settings-row rule also matched the page (see `../reference/README.md` § 4, row 2: in quirks mode class names ignore case). Do not build it. |
| 13 | Chapter head rule in the audio frames | F023, F213–F249, F262–F267, F270 | opacity .9 | F008, F017, F024 | opacity 1 | opacity 1 | The audio frames redraw the page from their own style list. The shared kit is the reference for the page. (designer default) |
| 14 | Book shadow and cloth sheen in the audio frames | F023, F214, F221–F222, F229, F238–F242, F248, F262–F264 | shadow `0 30px 60px rgba(0,0,0,.5)`; sheen starts at `rgba(255,240,210,.06)` | F021 and every other Book spread frame | shadow `0 30px 60px rgba(0,0,0,.55)`; sheen starts at `rgba(255,240,210,.09)` | `rgba(0,0,0,.55)` and `rgba(255,240,210,.09)` | Same reason as the row above. (designer default) |
| 15 | Hyphenation | style rules of every frame | `hyphens: auto` | every picture | no word is hyphenated (the pages name no language, so the rule never applies) | hyphenate exactly as production does today (production's hyphenation and its acceptance check stay) | DESIGN-RULES 2.4. The pictures do not hyphenate only because the mock pages name no language. Line breaks in book text will therefore differ from the pictures; that is an allowed difference (`build/COMPARE.md`, "Book text breaks differently"). |

## 2. Differences that are intended: build each as drawn

These differ by layout or by state on purpose. They are listed so that nobody "fixes" them.

| # | What | Value in one place | Value in the other |
|---|---|---|---|
| 1 | Close × on a card | spread (F054–F055, F059, F082, F088, F091, F094–F095, F102–F103, F108, F252, F255, F268, F275, F281): system UI 14px, `#9a9183` | notes column (F056, F060, F079, F089, F092, F096, F104–F105, F109, F181–F182, F253, F276, F282, F335–F337): system UI 16px, `#6a6256`; phone sheet: 18px, `#9a9183` |
| 2 | Card body text | spread: 16.5px / 24.255px, `#1a1712` | notes column: 15.5px / 22.01px, `#2a251e`; phone sheet: 17.5px / 25.375px, `#1a1712` |
| 3 | Label of an answer card | desktop: small caps 12.5px, tracking 1.75px | phone answer sheet (F057, F062, F068, F081, F090, F093, F106–F107, F110, F254, F277, F283, F308–F310): italic 16px |
| 4 | Top corners of a phone sheet | answer sheets: 28px | tool sheets: 22px; on the keyboard: 14px |
| 5 | Link of a quiet line | on the dark room under the spread: `#d8cfb8`, middle dot `#8d876f` | on paper (margin reader, phone, title page, chapter end): accent `#1f4a5c`, middle dot `#6a6256` |
| 6 | Header text colour | over the spread room: `#b8b29f`; dimmed while reading: `#6f6a5c`, book title weight 500, back arrow and icons hidden | margin reader: `#3d372e`; while a panel is open: the open control ink, the rest `#4a443a` at opacity .55 |
| 7 | Book top on the spread | reading: y 97 | title page shown full screen (F002): y 90 |
| 8 | Chapter head sizes | spread: 34 / 21.25 / 14.87px | margin reader and phone sideways: 48 / 30 / 21px; phone: 29.76 / 18.6 / 13.02px |
| 9 | Scroll area of the margin reader in audio frames | reading: ends at y 886 | with the ribbon (F213, F216, F219–F220, F228, F230, F233–F237, F265): runs to y 842, the ribbon top |

## 3. Values no frame shows

Light, White, Dark and e-ink are drawn for the reading page (F316–F322), for contents in Dark (F114–F117), for highlights in Dark (F073) and for audio in Dark (F216–F218, F230, F232). No frame shows a card, a phone sheet, a settings panel, the selection bar, chat or Talk in those themes.
For those surfaces `tokens.css` gives a value marked `(designer default)`. Use it. `tokens.json` lists the affected themes per token in `designer_default`.
