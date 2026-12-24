# Measurements

What this file is: the measured geometry of every layout and the computed style of every component of the new reader.
When to read it: when you build or check a component. Find the component, copy the numbers. Colours and recurring sizes also exist as tokens in `tokens.css`; use the token where one exists.
How it was made: Chromium measured the pages in `../reference/` (which match the pictures in `../frames/` to within 0.5%). Nothing here was read off a picture by eye.

## How to read the tables

- All lengths are CSS px at the native viewport of the frame. `x, y` are from the window top-left.
- **Type** is `family weight size/line-height`. `book` = EB Garamond (`--nr-font-book`). `ui` = system UI (`--nr-font-ui`). `normal` line-height is the font default: 1.305 x the size for EB Garamond.
- **Selector** is the class path in the reference page (`parent > element`). Open the frame's file in `../reference/` and inspect that element to see everything else about it.
- **Where** lists the layout and the frames that show exactly these values. Themes other than Book are named.
- A part that looks the same in several components is listed once, in the first component that uses it.
- The full data, including parts with no visible box of their own, is in `measurements.json`.
- Where two frames disagree, `inconsistencies.md` says which value is right. The right value is the one printed here unless that file says otherwise.

## Contents

1. [Layouts](#1-layouts)
2. [Panels, cards and the audio ribbon: sizes and where they attach](#2-panels-cards-and-the-audio-ribbon)
3. [Phone bottom sheets](#3-phone-bottom-sheets)
4. [Tap targets](#4-tap-targets)
5. [Components](#5-components)

## 1. Layouts

### Two-page spread: 1440 x 900

Reference frame: F021. Device scale of the pictures: 1x.

**Owner ruling 9 Dec 2026 (owner round 1), item 2: the largest book.** Only the top bar and the foot line keep their room; the page margins at head and foot, the running head and the folio follow the page height; book text is 10% larger on a window at least 860px high (`../DESIGN-RULES.md` 2.9a, 5.2). The values below are the built values at 1440 x 900; the frames drawn before the ruling show the old book (x 64, y 97, 1312 x 720, text 19.5px). The board's own look (how far the cloth shows, the page stacks) is in `app/src/lab/newReader/realism/styles.css` (item 1).

**Owner ruling 10 Dec 2026 (book margins).** The board stood almost on the bar and about 30px from the window's sides, where the page-turn arrows (x 6–34) touched it. Now the board stands 24px (`--tui-space-6`) under the bar and the book 64px (`--tui-space-8` + `--tui-space-4`) from the window's sides. Under the board the band to the window's foot looks the same as the room above it ("the bottom (incl the footer) should have same space as top"): the foot line's 18px with the top's 24px shared round it, 12px above and 12px below, a 42px band. The book is `H − 145` high (was `H − 106`) and `W − 128` wide (was `W − 88`), still at most 1712px, at y 89; the foot line stands 26px under the pages (was 21px). The board's outer edge stands 45–54px from the window's side (by how full the stacks are), so the arrows keep at least 11px clear of it. Inside the page the head and foot margins are tighter, so every page holds one more line than the smaller book alone would ("we shud prolly fit one more line here"): top `clamp(36px, book height × .077, 66px)`, bottom `clamp(34px, book height × .068, 60px)`; the running head and the folio stand a furniture gap of `clamp(10px, book height × .019, 16px)` (about one line's leading) from the text block. The values below are this ruling's; a page holds 20 lines at 1440 x 900 (as before), 16 at 1280 x 720 (was 17), 26 at 1792 x 1120 and 30 at 2000 x 1250 (as before).

**Owner rulings 14 and 16 Dec 2026 (taller book, then 12 px lower).** These supersede the table below where they differ: the book is `W − 128` × `H − 114` at y 78 (1312 × 786 at 1440 × 900; it was `H − 108` at y 66 from 14 Dec), the foot line 17px under the pages (y 881). The head and foot margins are `clamp(32px, (book height + 6) × .068, 58px) − 3px` and `clamp(30px, (book height + 6) × .060, 52px) − 3px`, so the text block is as high as it was with the `H − 108` book (690.6px at 1440 × 900) and every page breaks where it did. Rule 5.2.

| Measure | Value | Measured from |
|---|---|---|
| Header height | 56px | box of .hdr |
| Room left of the book | 64px | book x |
| Room right of the book | 64px | window width - book right edge |
| Book top | 89px (the board's top edge 24px under the header's bottom edge, then the board's 9px) | book y |
| Room under the book | 56px (the board's 9px and stack tail 5px, then the 42px band with the foot line in its middle) | window height - book bottom |
| Book size | 1312 x 755px | box of .book |
| Cloth showing | the board: `app/src/lab/newReader/realism/styles.css` | cloth box - book box |
| Page size | 656 x 755px | box of .pg |
| Text block | 532 x 645.53px (20 lines of 32.175px) | box of .win |
| Text top / bottom margin | 58.14px / 51.34px (page height × .077 / × .068) | window box inside page box |
| Left page: outer / inner margin | 74px / 50px | window box inside page box |
| Right page: inner / outer margin | 50px / 74px | window box inside page box |
| Fold | x = 720px; text blocks are 100px apart across it | right page x |
| Running head | 26.79px below the page top (the head margin less its 17px box and the furniture gap of 14.35px), box 17px high, centred on the page | box of .rh |
| Folio | box bottom 20px above the page bottom (the foot margin less its 17px box and the furniture gap), box 17px high, centred on the page | box of .fol |
| Book text | 21.45px / 32.175px (19.5px × 1.1: the window is at least 860px high) | the text's computed size |
| Foot line | box top y = 870px (26px under the book, 12px under the board: the middle of the 42px band to the window's foot), 18px high, centred | box of .foot |
| Columns | 1 per page; the next page shows the next column | CSS columns on .flow: column-width = text block width |
| Margin numbers | box 30px wide. Left page: box right edge 10px left of the text, figures right-aligned. Right page: box left edge 16px right of the text, figures left-aligned. Box top = top of the passage's first line box + 5px (line box = 26px high for 19.5px text). | boxes of .mk |

| Element | Selector | Frame | x | y | width | height |
|---|---|---|---|---|---|---|
| Header | `.hdr` | F021 | 0 | 0 | 1440 | 56 |
| Back arrow | `.hdr > .back` | F021 | 30 | 16 | 19.09 | 24 |
| Book title . chapter | `.hdr > .trig` | F021 | 521.64 | 0 | 396.72 | 56 |
| Header icons | `.hdr > .hicons` | F021 | 1307.64 | 14.5 | 102.36 | 27 |
| Book (the paper) | `.book` | built | 64 | 89 | 1312 | 755 |
| Left page | `.pg.L` | built | 64 | 89 | 656 | 755 |
| Left text window | `.pg.L > .win` | built | 138 | 147.14 | 532 | 645.53 |
| Left running head | `.pg.L > .rh` | built | 64 | 115.79 | 656 | 17 |
| Left folio | `.pg.L > .fol` | built | 64 | 807 | 656 | 17 |
| Right page | `.pg.R` | built | 720 | 89 | 656 | 755 |
| Right text window | `.pg.R > .win` | built | 770 | 147.14 | 532 | 645.53 |
| Right running head | `.pg.R > .rh` | built | 720 | 115.79 | 656 | 17 |
| Folio | `.pg.R > .fol` | built | 720 | 807 | 656 | 17 |
| Foot line | `.foot` | built | 0 | 870 | 1440 | 18 |
| Margin number, left page | `.pg.L > .mk` | built | 98 | its line | 30 | 13.5 |
| Margin number, right page | `.pg.R > .mk` | built | 1318 | its line | 30 | 13.5 |

### Margin reader: 1440 x 900

Reference frame: F017, F018, F019. Device scale of the pictures: 1x.

| Measure | Value | Measured from |
|---|---|---|
| Header height | 56px; the header background is the room colour #e4ddcd | box of .hdr |
| Scroll area | y 56px to 886px, full width | box of .mrs |
| Room above the first sheet | 36px | sheet y - header height |
| Sheet | x 104px, width 936px (right edge 1040px): the measure plus 96px either side (owner rulings 10 Dec 2026: the notes closer to the text, the text 20% wider; was 984px); at 1280 the sheet takes the room the window leaves (896px) | box of .mpage |
| Sheet padding | top 84px, sides 96px (owner ruling 10 Dec 2026; was 182px), bottom 56px (64px when the sheet ends with the chapter-end line) | computed padding of .mpage |
| Text measure | 744px (620px × 1.2; owner ruling 10 Dec 2026), from x 200px; where the window is narrower, what it allows beside 96px of paper, never under 620px (704px at 1280) | box of .op |
| Room between two chapter sheets | 28px | F019: next sheet y - previous sheet bottom |
| Notes column | x 1070px, width 300px (30px right of the sheet; 126px from the text, was 212px); 240px wide at 1280, as before | box of .mnotes |
| Closed note | text block starts 16px inside the column; its number hangs 24px left of the column (number box x 1094px, 16px wide). Note top = top of the passage's first line box - 2px. | boxes of .mn and .mn > .k |
| Open card | x 1114px, width 304px | box of .mc7 |
| Columns | 1; the page scrolls |  |

| Element | Selector | Frame | x | y | width | height |
|---|---|---|---|---|---|---|
| Header | `.hdr` | F017 | 0 | 0 | 1440 | 56 |
| Scroll area | `.mrs` | F017 | 0 | 56 | 1440 | 830 |
| Scroll content (padding-top 36px) | `.mrs > .mrc` | F017 | 0 | 56 | 1440 | 6064.5 |
| Sheet (first, at scroll top) | `.mrc > .mpage` | F017 | 104 | 92 | 984 | 6000.5 |
| First-visit hint | `.mpage > .mhint` | F017 | 104 | 122 | 984 | 20.25 |
| Chapter head | `.mpage > .op` | F017 | 286 | 176 | 620 | 211 |
| Notes column | `.mrc > .mnotes` | F018 | 1118 | -764 | 300 | 0 |
| Sheet that ends a chapter | `.mrc > .mpage.endsheet` | F019 | 104 | -589 | 984 | 1090.67 |
| Next sheet | `.mrc > .mpage` | F019 | 104 | 529.67 | 984 | 1344 |
| Closed note in the notes column | `.mnotes > .mn` | F018 | 1118 | 121 | 300 | 38.69 |
| Open card in the notes column | `.mnotes > .mc7` | F056 | 1114 | 356 | 304 | 355 |

### Phone upright: 390 x 844

Reference frame: F025. Device scale of the pictures: 2x.

| Measure | Value | Measured from |
|---|---|---|
| Top bar | 92px high: 50px top safe-area inset + 42px bar; padding 50px 22px 0. The 50px is `env(safe-area-inset-top, 0px)`, 0 on a device with no inset ("Geometry as formulas of the window", Phone upright) | box and padding of .ptop |
| Text block | x 26px, y 102px, 338 x 684px (24 lines of 28.5px) (owner ruling 10 Dec 2026: "looks like there could be a few more lines on each page"; it was y 112, 338 x 627, 22 lines) | box of .pbody |
| Side margins | 26px / 26px |  |
| Top bar to text | 20px |  |
| Foot line | box top y = 801px, 17px high, centred; 62px under the text block; 26px above the screen bottom | box of .pfoot |
| Columns | 1; a swipe or tap shows the next column (column gap 40px in the flow) | CSS columns on .pflow |
| Margin numbers | none on the phone upright: a passage with a note keeps its thin underline; a tap on it opens the card | F025, F080 |
| Device scale | pictures are 780 x 1688 (2x) |  |

| Element | Selector | Frame | x | y | width | height |
|---|---|---|---|---|---|---|
| Top bar | `.ptop` | F025 | 0 | 0 | 390 | 92 |
| Chapter pill | `.ptop > .pill` | F025 | 119.83 | 57.5 | 125.45 | 27 |
| Top-bar icons | `.ptop > .ic` | F025 | 320.63 | 58.5 | 47.38 | 25 |
| Text block | `.pbody` | F025 | 26 | 102 | 338 | 684 |
| Foot line | `.pfoot` | F025 | 0 | 801 | 390 | 17 |

### Phone sideways: 844 x 390

Reference frame: F026, F027. Device scale of the pictures: 1x.

| Measure | Value | Measured from |
|---|---|---|
| Header | none: the sheet fills the height |  |
| Sheet | x 30px, width 610px, full height, on the room colour #e4ddcd | box of .spg |
| Text measure | 520px from x 80px (sheet padding 50px left, 40px right) | box of .stx |
| Margin numbers | x 660px (20px right of the sheet), 22 x 22px boxes, 13px figures | box of .snum |
| Card | 300px wide, right edge 160px from the screen edge | box of .scard |
| Columns | 1; the page scrolls |  |

| Element | Selector | Frame | x | y | width | height |
|---|---|---|---|---|---|---|
| Room | `.side > .sroom` | F026 | 0 | 0 | 844 | 390 |
| Sheet | `.side > .spg` | F026 | 30 | -10 | 610 | 410 |
| Text block | `.spg > .stx` | F026 | 80 | -871.25 | 520 | 4685.25 |
| Margin number (yours) | `.snums > .snum.mine` | F026 | 660 | 34 | 22 | 22 |
| Margin number (AI) | `.snums > .snum` | F026 | 660 | 139 | 22 | 22 |
| Card beside the text | `.side > .scard` | F027 | 384 | 171 | 300 | 110.69 |

### Tablet upright (one tall page): 1024 x 1366

Reference frame: F032, F033. Device scale of the pictures: 1x.

| Measure | Value | Measured from |
|---|---|---|
| Header height | 56px | box of .hdr |
| Room left of the book | 118px | book x |
| Room right of the book | 118px | window width - book right edge |
| Book top | 97px (41px under the header) | book y |
| Room under the book | 79px | window height - book bottom |
| Book size | 788 x 1190px | box of .book |
| Cloth showing | left 11px, top 11px, right 11px, bottom 13px | cloth box - book box |
| Page size | 788 x 1190px | box of .pg |
| Text block | 532 x 1060px | box of .win |
| Text top / bottom margin | 70px / 60px | window box inside page box |
| Left / right margin | 128px / 128px | window box inside page box |
| Folio | box bottom 28px above the page bottom, box 17px high, centred on the page | box of .fol |
| Foot line | box top y = 1318px (31px under the book), 18px high, centred | box of .foot |
| Columns | 1 per page; the next page shows the next column | CSS columns on .flow: column-width = text block width |

| Element | Selector | Frame | x | y | width | height |
|---|---|---|---|---|---|---|
| Header | `.hdr` | F032 | 0 | 0 | 1024 | 56 |
| Back arrow | `.hdr > .back` | F032 | 30 | 16 | 19.09 | 24 |
| Book title . chapter | `.hdr > .trig` | F032 | 313.64 | 0 | 396.72 | 56 |
| Header icons | `.hdr > .hicons` | F032 | 891.64 | 14.5 | 102.36 | 27 |
| Book (the paper) | `.book` | F032 | 118 | 97 | 788 | 1190 |
| Cloth | `.book > .cloth` | F032 | 107 | 86 | 810 | 1214 |
| The page | `.pg.R` | F032 | 118 | 97 | 788 | 1190 |
| Text window | `.pg.R > .win` | F032 | 246 | 167 | 532 | 1060 |
| Folio | `.pg.R > .fol` | F032 | 118 | 1242 | 788 | 17 |
| Foot line | `.foot` | F032 | 0 | 1318 | 1024 | 18 |
| Card | `.cv.tab > .xcard` | F033 | 356 | 418.44 | 430 | 150.5 |

### Tablet flat (the spread): 1366 x 1024

Reference frame: F034. Device scale of the pictures: 1x.

| Measure | Value | Measured from |
|---|---|---|
| Header height | 56px | box of .hdr |
| Room left of the book | 43px | book x |
| Room right of the book | 43px | window width - book right edge |
| Book top | 92px (36px under the header) | book y |
| Room under the book | 92px | window height - book bottom |
| Book size | 1280 x 840px | box of .book |
| Cloth showing | left 11px, top 11px, right 11px, bottom 13px | cloth box - book box |
| Page size | 640 x 840px | box of .pg |
| Text block | 532 x 705px | box of .win |
| Text top / bottom margin | 76px / 59px | window box inside page box |
| Left page: outer / inner margin | 66px / 42px | window box inside page box |
| Right page: inner / outer margin | 42px / 66px | window box inside page box |
| Fold | x = 683px; text blocks are 84px apart across it | right page x |
| Running head | 36px below the page top, box 17px high, centred on the page | box of .rh |
| Folio | box bottom 28px above the page bottom, box 17px high, centred on the page | box of .fol |
| Foot line | box top y = 970px (38px under the book), 18px high, centred | box of .foot |
| Columns | 1 per page; the next page shows the next column | CSS columns on .flow: column-width = text block width |

| Element | Selector | Frame | x | y | width | height |
|---|---|---|---|---|---|---|
| Header | `.hdr` | F034 | 0 | 0 | 1366 | 56 |
| Back arrow | `.hdr > .back` | F034 | 30 | 16 | 19.09 | 24 |
| Book title . chapter | `.hdr > .trig` | F034 | 484.64 | 0 | 396.72 | 56 |
| Header icons | `.hdr > .hicons` | F034 | 1233.64 | 14.5 | 102.36 | 27 |
| Book (the paper) | `.book` | F034 | 43 | 92 | 1280 | 840 |
| Cloth | `.book > .cloth` | F034 | 32 | 81 | 1302 | 864 |
| Left page | `.pg.L` | F034 | 43 | 92 | 640 | 840 |
| Left text window | `.pg.L > .win` | F034 | 109 | 168 | 532 | 705 |
| Left running head | `.pg.L > .rh` | F034 | 43 | 128 | 640 | 17 |
| Left folio | `.pg.L > .fol` | F034 | 43 | 887 | 640 | 17 |
| Right page | `.pg.R` | F034 | 683 | 92 | 640 | 840 |
| Right text window | `.pg.R > .win` | F034 | 725 | 168 | 532 | 705 |
| Right running head | `.pg.R > .rh` | F034 | 683 | 128 | 640 | 17 |
| Folio | `.pg.R > .fol` | F034 | 683 | 887 | 640 | 17 |
| Foot line | `.foot` | F034 | 0 | 970 | 1366 | 18 |

### Narrow window, the spread holds: 1100 x 760

Reference frame: F035. Device scale of the pictures: 1x.

**Owner ruling, Anders, 17 Dec 2026** ("we should stick with 2 page book until it's small enough we go to mobile style"): a narrow desktop window keeps the two-page spread down to 1070px wide and reads the phone layout below it, with nothing in between. This replaces the one pane of `../states/NEW-BEHAVIOUR.md` N-05 (until then F035 drew one page, 656 x 596 at x 222, y 95, text block 532 x 486). F035 is re-drawn as the spread at its own formulas ("Two-page spread and Compare, desktop" below): chapter 1 opens on the right-hand page (rule 5.3), the left page blank.

| Measure | Value | Measured from |
|---|---|---|
| Header height | 56px | box of .hdr |
| Room left and right of the book | 64px | book x; window width - book right edge |
| Book top | 78px | book y |
| Book size | 972 x 646px (`W − 128` by `H − 114`) | box of .book |
| Page size | 486 x 646px | box of .pg |
| Text block | 362 x 568.6px (page − 124 wide) | box of .win |
| Right page: inner / outer margin | 50px / 74px | window box inside page box |
| Foot line | box top y = 741px (17px under the book), 18px high, centred | box of .foot |
| Columns | 1 per page; the next page shows the next column | CSS columns on .flow: column-width = text block width |

| Element | Selector | Frame | x | y | width | height |
|---|---|---|---|---|---|---|
| Header | `.hdr` | F035 | 0 | 0 | 1100 | 56 |
| Back arrow | `.hdr > .back` | F035 | 30 | 16 | 19.09 | 24 |
| Book title . chapter | `.hdr > .trig` | F035 | 351.64 | 0 | 396.72 | 56 |
| Header icons | `.hdr > .hicons` | F035 | 967.64 | 14.5 | 102.36 | 27 |
| Book (the paper) | `.book` | F035 | 64 | 78 | 972 | 646 |
| Cloth | `.book > .cloth` | F035 | 53 | 67 | 994 | 670 |
| Left page | `.pg.L` | F035 | 64 | 78 | 486 | 646 |
| Right page | `.pg.R` | F035 | 550 | 78 | 486 | 646 |
| Text window | `.pg.R > .win` | F035 | 600 | 119.3 | 362 | 568.59 |
| Folio | `.pg.R > .fol` | F035 | 550 | 700 | 486 | 17 |
| Foot line | `.foot` | F035 | 0 | 741 | 1100 | 18 |

### Compare (desktop only): 1440 x 900

Reference frame: F323. Device scale of the pictures: 1x.

| Measure | Value | Measured from |
|---|---|---|
| Geometry | same book, pages, margins and text blocks as the two-page spread (the largest book, owner ruling 9 Dec 2026 (owner round 1)) | boxes equal the spread's |
| Edition labels | in place of the running heads: 14px small caps, box 18px high, where the running head stands (26.79px below the page top at 1440 x 900) | box of .rh.edl |
| Paragraph marks | 34px wide boxes each side of the fold (x 676 and 730), 13px figures; one pair at the top of each aligned paragraph | boxes of .cmpmk |
| Alignment | paragraph n starts at the same y on both pages; the left page sets the height | F323, F325 |

| Element | Selector | Frame | x | y | width | height |
|---|---|---|---|---|---|---|
| Header | `.hdr` | F323 | 0 | 0 | 1440 | 56 |
| Book (the paper) | `.book` | built | 64 | 89 | 1312 | 755 |
| Left page | `.pg.L` | built | 64 | 89 | 656 | 755 |
| Left edition label | `.pg.L > .rh.edl` | built | 64 | 115.79 | 656 | 18 |
| Left text window | `.pg.L > .win` | built | 138 | 147.14 | 532 | 645.53 |
| Right page | `.pg.R` | built | 720 | 89 | 656 | 755 |
| Right edition label | `.pg.R > .rh.edl` | built | 720 | 115.79 | 656 | 18 |
| Right text window | `.pg.R > .win` | built | 770 | 147.14 | 532 | 645.53 |
| Paragraph mark, left of the fold | `.book > .cmpmk.pn.L` | F323 | 676 | 176 | 34 | 13 |
| Paragraph mark, right of the fold | `.book > .cmpmk.pn.R` | F323 | 730 | 176 | 34 | 13 |
| Folio (one, centred on the fold) | `.pg.L > .fol` | built | 392 | 807 | 656 | 17 |
| Foot line | `.foot` | built | 0 | 870 | 1440 | 18 |

### Text size: production scale value → px

The text-size control is production's: a setting from 0.8 to 2.2 in steps of 0.1 (`app/src/lab/labPrefs.ts:40-41`, `app/src/lab/LabV2Sheet.tsx:417-426`). Do not add a setting and do not store px (`../DESIGN-RULES.md` 2.9).

1. **The default setting `d`** is the setting of a reader who has never moved the slider. Production computes it (`labReadingFontSize()`, `labPrefs.ts:895`). On the phone surface `d` = 1.0 (`labPrefs.ts:47`). On the desktop surface `d` = `round(window width × 0.00077 × 10) ÷ 10`, held between 1.0 and 1.4 (`labDesktopDefaultFontSize()`, `labPrefs.ts:883-888`). A phone held sideways and a tablet are on the desktop surface when they show the margin reader, the spread or the tall page, so they use the desktop formula.
2. **The size of book text** = frame size × setting ÷ `d`, where the frame size is the layout's size in the table and `d` is the default for the window the reader has now. A reader who has never moved the slider therefore reads at the frame size at every window width.
3. **Everything set in em follows the text size**: line height (1.5 × the size), the first-line indent, the initial (row "Two-line initial" below), margin numbers and card text scale by the same factor, setting ÷ `d`.
4. **Measures and page margins do not follow the text size.** They follow the window ("Geometry as formulas of the window").

The table gives the px for every setting at the window of the layout's frame. Column `d` is the default setting at that window; its px is the frame size.

| Layout | Surface | Frame window | Frame | `d` | 0.8 | 0.9 | 1.0 | 1.1 | 1.2 | 1.3 | 1.4 | 1.5 | 1.6 | 1.7 | 1.8 | 1.9 | 2.0 | 2.1 | 2.2 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Two-page spread (× 1.1 when the window is at least 860px high: 21.45px at `d`) | desktop | 1440 x 900 | F021 | 1.1 | 14.18 | 15.95 | 17.73 | **19.5** | 21.27 | 23.05 | 24.82 | 26.59 | 28.36 | 30.14 | 31.91 | 33.68 | 35.45 | 37.23 | 39 |
| Compare (× 1.1 as the spread) | desktop | 1440 x 900 | F323 | 1.1 | 14.18 | 15.95 | 17.73 | **19.5** | 21.27 | 23.05 | 24.82 | 26.59 | 28.36 | 30.14 | 31.91 | 33.68 | 35.45 | 37.23 | 39 |
| Margin reader | desktop | 1440 x 900 | F017 | 1.1 | 15.64 | 17.59 | 19.55 | **21.5** | 23.45 | 25.41 | 27.36 | 29.32 | 31.27 | 33.23 | 35.18 | 37.14 | 39.09 | 41.05 | 43 |
| Narrow window, the spread (owner ruling 17 Dec 2026; the spread's sizes, × 1.1 from 860px high) | desktop | 1100 x 760 | F035 | 1.0 | 15.6 | 17.55 | **19.5** | 21.45 | 23.4 | 25.35 | 27.3 | 29.25 | 31.2 | 33.15 | 35.1 | 37.05 | 39 | 40.95 | 42.9 |
| Tablet flat (the spread) | desktop | 1366 x 1024 | F034 | 1.1 | 14.18 | 15.95 | 17.73 | **19.5** | 21.27 | 23.05 | 24.82 | 26.59 | 28.36 | 30.14 | 31.91 | 33.68 | 35.45 | 37.23 | 39 |
| Tablet upright (one tall page) | desktop | 1024 x 1366 | F032 | 1.0 | 15.6 | 17.55 | **19.5** | 21.45 | 23.4 | 25.35 | 27.3 | 29.25 | 31.2 | 33.15 | 35.1 | 37.05 | 39 | 40.95 | 42.9 |
| Phone sideways | desktop | 844 x 390 | F026 | 1.0 | 14 | 15.75 | **17.5** | 19.25 | 21 | 22.75 | 24.5 | 26.25 | 28 | 29.75 | 31.5 | 33.25 | 35 | 36.75 | 38.5 |
| Phone upright | phone | 390 x 844 | F025 | 1.0 | 15.2 | 17.1 | **19** | 20.9 | 22.8 | 24.7 | 26.6 | 28.5 | 30.4 | 32.3 | 34.2 | 36.1 | 38 | 39.9 | 41.8 |

Default setting at other desktop window widths: 1.0 up to 1363px; 1.1 from 1364px to 1493px; 1.2 from 1494px to 1623px; 1.3 from 1624px to 1753px; 1.4 from 1754px.

### Geometry as formulas of the window

`W` and `H` are the window's width and height in CSS px. Nothing is fixed to a frame's window (`../DESIGN-RULES.md` 4.9). Each formula gives the frame's number at the frame's window; the last column shows it. Which layout a window gets is production's decision and does not change (`app/src/lab/labChrome.ts:141-157`, `app/src/lab/labDesktopLayout.ts:65-99`), except for a computer's narrow window, which keeps the spread down to 1070px and reads the phone layout below it (`../states/NEW-BEHAVIOUR.md` N-05, owner ruling 17 Dec 2026).

**Two-page spread and Compare, desktop, `W` from 1070px** (owner ruling, Anders, 17 Dec 2026: the spread holds down to 1070px, the narrowest spread whose column holds the phone's 17.8 em measure at 19.5px, `2 × (347 + 124) + 128`; below it a computer's window reads the phone layout, its page centred at 532px; `app/src/lab/labChrome.ts` `NR_SPREAD_MIN_WIDTH`)

| Measure | Formula | At 1440 x 900 (F021) |
|---|---|---|
| Header | 56px high, full width | 56 |
| Book width | `W − 128`, at most 1712px; the book is centred (owner ruling 10 Dec 2026: was `W − 88`) | 1312 |
| Room left and right of the book | `(W − book width) ÷ 2` | 64 |
| Book top | 89px (the board 24px under the bar; owner ruling 10 Dec 2026: was 65px); with no top bar and no foot (full screen, chapter 1 after the title page, the title page) `(H − book height) ÷ 2` | 89 |
| Book height | `H − 145` (owner ruling 10 Dec 2026: was `H − 106`) | 755 |
| Page width | book width ÷ 2 | 656 |
| Page margins | outer 74px, inner 50px; top `clamp(36px, book height × .077, 66px)`, bottom `clamp(34px, book height × .068, 60px)` (owner ruling 10 Dec 2026: were × .097 up to 78px and × .09 up to 72px) | 74, 50, 58.14, 51.34 |
| Running head, folio | furniture gap `clamp(10px, book height × .019, 16px)`; running head `top margin − 17px − gap` below the page top; folio box bottom `bottom margin − 17px − gap` above the page bottom | 26.79, 20 |
| Book text | the size of "Text size" × 1.1 when `H` ≥ 860px | 21.45px |
| Text block | `page width − 124` wide, book height less the two page margins high. It holds as many whole lines as fit | 532 x 645.53 (20 lines of 32.175px) |
| Foot line | box top = book bottom + 26px (owner ruling 10 Dec 2026: was 21px) | 870 |
| Audio ribbon (in the foot line's place) | top = book bottom + 5px, 34px high, the book's width; the board reaches 41px under the pages to hold it | 849 |

Owner ruling 9 Dec 2026 (owner round 1), item 2: the largest book. At 1280 x 720 the page held 17 lines (was 13), at 1000 x 520 11 lines (was 7). Owner ruling 10 Dec 2026 (book margins): 16 lines at 1280 x 720, 20 at 1440 x 900, 26 at 1792 x 1120, 30 at 2000 x 1250.

Production's spread has no room and no board: the two leaves fill the window. Under the switch these production values are replaced (`app/src/lab/lab.css:7119-7122`): `--desktop-pad-x` `clamp(28px, 3vw, 64px)` becomes the outer margin 74px; `--desktop-gutter` 56px becomes 100px (two inner margins); `--desktop-pad-top` 12px and `--desktop-pad-bottom` 30px become the page margins above. The room round the book (64px at the sides, 33px above, 56px below at 1440 x 900; owner ruling 10 Dec 2026) is new. Production's narrower values for windows up to 1100px (`lab.css:7358-7362`) are not used: the spread's formulas hold down to 1070px.

**Narrow window, desktop, `W` under 1070px: the phone layout** (owner ruling, Anders, 17 Dec 2026; replaces the one pane, `W` up to 1100px, of N-05)

| Measure | Formula | At 1000 x 760 |
|---|---|---|
| Layout | the phone layout ("Phone upright" below; `T` = 0), the device's own settings kept | phone |
| Text block | `min(W − 52, 532)` wide, centred in the window (a pointer that hovers; a phone or tablet keeps `W − 52`) | 532, x 234 |

**Tablet flat (the spread), tablet in landscape**

| Measure | Formula | At 1366 x 1024 (F034) |
|---|---|---|
| Header | 56px high, full width | 56 |
| Book width | `W − 86`; the book is centred | 1280 (room 43 each side) |
| Book top | 92px | 92 |
| Book height | `H − 184` | 840 |
| Page margins | outer 66px, inner 42px, top 76px, bottom 59px | 66, 42, 76, 59 |
| Text block | `page width − 108` wide, `H − 319` high | 532 x 705 |
| Foot line | box top = book bottom + 38px | 970 |

**Tablet upright (one tall page), tablet in portrait**

| Measure | Formula | At 1024 x 1366 (F032) |
|---|---|---|
| Header | 56px high, full width | 56 |
| Page width | 788px, or `W − 48` when that is less; the page is centred | 788 (room 118 each side) |
| Book top | 97px | 97 |
| Book height | `H − 176` | 1190 |
| Text block | 532px wide, or `page width − 96` when that is less, centred in the page; `H − 306` high; top margin 70px, bottom margin 60px | 532 x 1060 |
| Foot line | box top = book bottom + 31px | 1318 |

**Margin reader, desktop, `W` from 1070px**

| Measure | Formula | At 1440 x 900 (F017, F018) |
|---|---|---|
| Header | 56px high, full width | 56 |
| Scroll area | from y 56px to `H − 14` | 56 to 886 |
| Room left of the sheet | `W × 104 ÷ 1440`, held between 64px and 112px | 104 |
| Room right of the notes column | 22px, and all the width the other parts do not use | 22 |
| Gap between the sheet and the notes column | 30px | 30 |
| Notes column | 300px when `W` is 1440px or more. Below 1440px it is the first part to narrow: `300 − (1440 − W)`, never less than 240px. It reaches 240px at `W` = 1380px | 300 |
| Sheet width | `W − room left − 30 − notes column − 22`, at most 984px | 984 |
| Text measure | 620px, centred in the sheet | 620 |
| Sheet padding left and right | `(sheet width − 620) ÷ 2` | 182 |
| Sheet padding top and bottom | 84px and 56px (64px when the sheet ends with the chapter-end line) | 84, 56 |
| Open card | starts 4px left of the notes column and is 4px wider than it | x 1114, 304 wide |

At `W` = 1101px the formulas give: room left 79.5px, notes column 240px, sheet 729.5px, sheet padding 54.75px, measure 620px. The notes column narrows first (from 1440px down to 1380px); below 1380px the sheet narrows and the measure stays 620px. A computer's window under 1070px reads the phone layout, not the margin reader (owner ruling, Anders, 17 Dec 2026).

Under the switch these production values are replaced (`app/src/lab/sharedReader/continuousReader.css:35-40`): the measure `clamp(40rem, 50vw, 52rem)` becomes 620px; `--continuous-paper-pad` `clamp(28px, 3.4vw, 54px)` becomes the sheet padding above; the left margin `clamp(4rem, 7vw, 7rem)` becomes the room left of the sheet above; the card rail `clamp(20rem, 28vw, 26rem)` becomes the gap, the notes column and the 22px.

**Phone sideways (margin reader on a phone), `W` from 740px**

| Measure | Formula | At 844 x 390 (F026) |
|---|---|---|
| Header | none; the sheet fills the height | none |
| Sheet | x 30px, `W − 234` wide | x 30, 610 wide |
| Text measure | `sheet width − 90` (padding 50px left, 40px right) | 520 |
| Margin numbers | 20px right of the sheet, boxes 22 x 22px | x 660 |
| Card | 300px wide; its right edge is 160px from the right edge of the window | x 384 to 684 |

**Phone upright**

`T` is the top safe-area inset. The new reader reads it through the token `--nr-safe-top`, whose value is `env(safe-area-inset-top, 0px)`, as production's phone top bar reads the inset (`app/src/lab/lab.css:2169`). The frames draw `T` = 50px: the empty band at the top of every phone frame is this inset and nothing else (`../DESIGN-RULES.md` 4.10). On a device with no inset `T` is 0 and everything below moves up by 50px. The state page sets `T` to 50px for phone fixtures (`../build/STATE-PAGE.md` § 3, key `safeAreaTop`).

| Measure | Formula | At 390 x 844, `T` = 50 (F025) |
|---|---|---|
| Top bar | `T + 42` high; its padding is `T` 22px 0 | 92 |
| Text block | x 26px, y `T + 52`, `W − 52` wide (owner ruling 10 Dec 2026: "looks like there could be a few more lines on each page"; it was y 112, 338 x 627, 22 lines) | x 26, y 102, 338 wide |
| Text block height | the largest whole number of lines that fits in `H − T − 107` (12 px above the progress line at `H − 43`) | 684 (24 lines of 28.5px) |
| Foot line | box top = `H − 43`, 17px high | 801 |
| Bottom sheets and the audio ribbon | joined to the foot of the window | § 3 |

The frames draw no bottom inset. On a device with a bottom safe-area inset the foot line, the ribbon and the bottom sheets keep clear of it by adding `env(safe-area-inset-bottom, 0px)` under themselves, as production's phone footer does (`lab.css:6302`, `:6363`) (designer default).

### Rules that hold in every layout

| Rule | Value |
|---|---|
| Line height of book text | 1.5 x the font size |
| Paragraphs | justified; no space between paragraphs; first-line indent 1em on spread and phone, 1.2em in the margin reader and phone sideways; none on the first paragraph of a chapter |
| Hyphenation | as production does it today (`../DESIGN-RULES.md` 2.4). No word is hyphenated in any picture, because the frames set `hyphens:auto` but name no language. The state page therefore turns hyphenation off unless a fixture sets `hyphenation: true`, so that the compared screenshot breaks lines as the picture does (`../build/STATE-PAGE.md` § 3, key `hyphenation`; `inconsistencies.md` § 1, row 15). |
| Initial (drop cap) | square, spanning its lines exactly (owner ruling 11 Dec 2026, `../DESIGN-RULES.md` 2.8): side = (N − 1) × line height + cap × text size, N = 3 (2 for the two-line initial); margin-top (its drop into the first line) = line height ÷ 2 + ((ascent − descent) ÷ 2 − cap) × text size, so its top is the first line's capital height and its bottom the Nth line's baseline. Ascent, descent and cap in ems: EB Garamond 1.01, 0.30, 0.66; Literata 1.18, 0.31, 0.73; Libre Baskerville 0.97, 0.27, 0.77; Source Serif 4 1.04, 0.34, 0.68; Atkinson Hyperlegible 0.95, 0.29, 0.68. At EB Garamond and the default sizes: 71.4px on the spread (was 71), 78.7px in the margin reader (was 79), 69.5px on the phone (was 62), drop 8.7px (spread), 8.5px (phone). Floats left; margin-right 0.15 × its side. Was: fixed 71 / 79 / 62px with margin-top 8px (phone 7px), a few pixels short of the third baseline |
| Chapter head rule | 34% of the measure wide, 2px high, centred, under the chapter line and name, over the primer line; radial gradient from ink to transparent (owner ruling 9 Dec 2026 (owner round 1), item 3) |
| Window sizes other than the frames' | "Geometry as formulas of the window" above |
| Text sizes other than the frames' | "Text size: production scale value → px" above |
| Two-line initial | The initial is three lines deep. It is two lines deep when the three-line initial would be wider than a third of the text block: `three-line side × setting ÷ d > text block width ÷ 3` (`../DESIGN-RULES.md` 17.4). Two-line side = three-line side − one line of text, at the same text size (one line plus a capital: N = 2 in the initial's formula above), each × setting ÷ `d`. Its drop and right margin follow the same formula. At the frames' windows the test gives (with the side of rule 2.8, owner ruling 11 Dec 2026): phone upright, two lines from setting 1.7 (text 32.3px; was 1.9 with the fixed 62px side); phone sideways, spread, Compare, margin reader, one pane and both tablet layouts, never within the range. In a narrower window apply the same test to that window's text block (designer default for the two-line side). |

## 2. Panels, cards and the audio ribbon

**The menu scale (owner ruling 10 Dec 2026; `DESIGN-RULES.md` 10.1, 10.7, 10.8).** Every panel and menu now takes the t menu's scale, the `--nr-menu-*` tokens of `tokens.css`: 12px UI rows, tabs and filters; 11px hints, values, labels and figures; 14.5px book-face list text (13px for a quoted passage); a 16px panel title; 35px rows (contents 30px; phone tap areas 44px); 14px side padding; 14.5px icons. Desktop widths: Appearance, Advanced, Font and Audio settings 320px; Book settings and its pickers (Compare's picker included) 336px; contents 440px at x 550.25 (the Bible 456px at x 537); the edition panel 240px. Where a value below in this section is larger, the ruling wins; the frames of `UPDATES.md` update 5 were redrawn from the build.

Desktop panels hang from the header: top edge at y 56, no gap, no top radius, the header above them takes the panel colour. Widths are fixed; heights follow the content unless noted.

**Owner ruling 9 Dec 2026 (owner round 1): these values win over every row of this file that disagrees.**

- **The bar and its panels, scenario 5 (`../DESIGN-RULES.md` 9.2a, 9.2c; tokens `--nr-bar`, `--nr-bar-line`, `--nr-bar-shadow`).** The top bar, closed and open, in the margin reader, the spread, Compare and on the phone: background `--nr-bar` (Book #e9e3d5, Light #e2dccf, White #f2f2ef, Dark #222327, e-ink #ffffff), `box-shadow: inset 0 -1px 0 var(--nr-bar-line)` (rgba(32,26,19,.16); Dark rgba(255,255,255,.10); e-ink #000000). The bar never takes `--nr-panel` and casts no `--nr-sh-header-open`. A desktop panel: `top: 55px` (the header's height less 1px, over the bar's hairline), background `--nr-bar`, `border: 1px solid var(--nr-bar-line)` on its left, foot and right (none on a side flush with the window), `box-shadow: var(--nr-bar-shadow)` (`0 14px 32px rgba(30,24,14,.14)`; Dark `0 14px 32px rgba(0,0,0,.45)`; e-ink none), cut at the bar's bottom edge as below. Inside the panel `--nr-panel` is `--nr-bar`. Measured on screen: the bar `rgb(233,227,213)` (Book) and `rgb(34,35,39)` (Dark), identical closed and open; the pixels 2px above and 2px below a panel's top edge are identical.
- **The join, with the hairline.** For a panel at x, width w, a left join fills x − 16 … x by y 55 … 71 (the right join x + w … x + w + 16), in `--nr-bar` (its `background-color`), shaped by `mask-image: radial-gradient(circle at 0 100%, transparent 15.25px, #000 15.5px)`, with the hairline drawn along the curve: `radial-gradient(circle at 0 100%, transparent 15.25px, var(--nr-bar-line) 15.5px, var(--nr-bar-line) 16.25px, transparent 16.75px)`; `circle at 100% 100%` for a right join. The joins are placed from the panel's padding box (`left: -16px`), so the curve meets the panel's 1px side line and, at its top, the bar's hairline. Checks at 1440 wide: the t menu x 1208, w 232: one join at x 1193, y 55.
- **The t menu, about 20% smaller.** Desktop: x = window width − 232, w 232, rows 35px high, padding 0 14px, gap 10px, type 12px/1.4 system UI, icons 14.5px in a 16.5px box, ⁂ 14px, Aa 11.5px, chevron 14px, group padding 4px 0. Phone (W1): w 232, flush right, top `safe top + 41px`, background `--nr-bar`, `border-left` and `border-bottom` 1px `--nr-bar-line`, radius `0 0 0 16px`, one join on its left, `box-shadow: var(--nr-bar-shadow)`; rows 44px high (tap area), the same type; padding 4px 4px 8px. While it is open the phone bar's hairline stops 232 + 16px from the right edge, where the join begins; the open t has no ring and is set at weight 700 in `--nr-ink` (T1). The phone's full-page contents keeps `--nr-paper` and the bar's full hairline.
- **AI use row.** One button, 35px high (phone 44px), padding 0 14px, gap 10px, type 11px system UI in `--nr-meta`: "AI use", the 4px bar (radius 2px), the share used ("62%", tabular figures), "›". It opens Profile; it replaces "Resets 10 December".
- **The desktop header.** "Book · Chapter" is centred on the window and never moves; the quiet title keeps weight 600. The edition part stands in the icons row, before ▶, with 14px more space after it: 400 16px EB Garamond, sentence case, no letter-spacing, opacity .85, the ∨ 12px at opacity .7. In the margin reader the hidden bar is `transform: translateY(-100%)`, `opacity 0`.
- **Panel heads.** A panel shows ← or ×, never both (`../DESIGN-RULES.md` 9.5). Section labels ("Layout", "Theme", "Text size", "Voice", "Speed") are sentence case: 500 13px system UI, no letter-spacing, `--nr-meta`.

**One colour for bar and panel (`../DESIGN-RULES.md` 9.2c).** While a panel is open the bar's background, the panel's background and the joins are the same value: #f3efe6 (dark theme #26282b) on desktop, #ede8dc (dark theme #1e1f22) on the phone. The panel's shadow (`0 22px 44px rgba(30,24,14,.22)` on desktop) must not reach the bar: a shadow drawn on the panel alone reaches 22px up into the bar and darkens it by up to 8 levels just above the panel. Draw the shadow so that it is cut at the bar's bottom edge, for example `clip-path: inset(0 -140px -140px -140px)` on the panel as the reference pages do, or cast it from one element that has the outline of bar plus panel and lies under both. Measured in the frames after update 2: the pixel 2px above the panel's top edge and the pixel 2px below it are identical in all 79 frames with a panel under a bar.

**The join between bar and panel (`../DESIGN-RULES.md` 9.2b).** For a panel at x, width w: a left join fills the square x − 16 … x by y 56 … 72, a right join the square x + w … x + w + 16 by y 56 … 72. Inside the square the panel's colour fills everything farther than 16px from the square's outer bottom corner (left join: the point x − 16, 72; right join: x + w + 16, 72); the rest is clear and shows the page or the scrim. In CSS: `radial-gradient(circle at 0 100%, transparent 15.5px, var(--nr-panel) 16px)` for the left join and `circle at 100% 100%` for the right. A panel whose right edge is the window's right edge (x + w = window width: every panel from Aa and t) has the left join only, and its radius is `0 0 0 16px`. Checks at 1440 wide: contents F112 x 500.25, w 540: joins at x 484.25 and 1040.25. The t menu F155 x 1150, w 290: one join at x 1134. The edition panel F295 x 690.125, w 300: joins at x 674.125 and 990.125. Each join carries `data-testid="nr-panel-join"` (`../build/STATE-PAGE.md` § 6).

| Item | Layout | Frame | x | y | width | height | Radius | Note |
|---|---|---|---|---|---|---|---|---|
| Contents panel | margin | F111 | 500.2 | 56 | 540 | 744 | 0px 0px 16px 16px | Hangs from the header under the book title . chapter control. Fixed place: x 500.25, width 540. The Bible (F118): x 485.09, width 560. Since the owner ruling of 10 Dec 2026 (menu scale): x 550.25, width 440; the Bible x 537, width 456. |
| Contents panel, phone | phone | F113 | 0 | 92 | 390 | 752 | 0px | Drops from the chapter pill; covers the page from y 92 to the bottom. |
| Aa: Appearance | margin | F146 | 1040 | 56 | 400 | 548.2 | 0px 0px 0px 16px | Hangs from the right end of the header, right edge on the window edge. |
| Aa: Advanced | margin | F148 | 1040 | 56 | 400 | 477.2 | 0px 0px 0px 16px |  |
| Aa: Font | margin | F150 | 1040 | 56 | 400 | 379.2 | 0px 0px 0px 16px |  |
| t menu | margin | F155 | 1150 | 56 | 290 | 346 | 0px 0px 0px 16px |  |
| Book settings: Main version | margin | F163 | 1020 | 56 | 420 | 201.2 | 0px 0px 0px 16px |  |
| Audio settings | margin | F168 | 1040 | 56 | 400 | 647 | 0px 0px 0px 16px |  |
| AI settings | margin | F171 | 900 | 56 | 540 | 317.3 | 0px 0px 0px 16px |  |
| Chat | margin | F179 | 1000 | 56 | 440 | 800 | 0px 0px 0px 16px | Full height: ends 44px above the window bottom. |
| Talk | spread | F185 | 1080 | 56 | 360 | 374 | 0px 0px 0px 16px |  |
| Talk, minimised | spread | F202 | 1210 | 56 | 230 | 43 | 0px 0px 0px 16px |  |
| Catch me up | spread | F187 | 990 | 56 | 450 | 445.9 | 0px 0px 0px 16px |  |
| Selection bar | spread | F063 | 260.3 | 289.5 | 331.6 | 42 | 12px | Bottom edge 12px above the first line box of the selection (F063). |
| Selection bar, phone | phone | F065 | 12 | 281 | 366 | 100 | 14px | Two rows; 12px from each screen edge. |
| More list | spread | F066 | 1067.3 | 494.7 | 300 | 317.2 | 12px |  |
| Card: explain, spread | spread | F088 | 278 | 527.2 | 400 | 126.2 | 12px | 12px from the passage: under its last line (F091), or above its first line when it would pass the page foot (F088). The 17px arrow on the card edge points at the passage. |
| Card: define, spread | spread | F091 | 890 | 557 | 420 | 235.1 | 12px |  |
| Card: primer, spread | spread | F055 | 880 | 334.3 | 430 | 295.2 | 12px |  |
| Card: summary, spread | spread | F059 | 226.4 | 450.8 | 440 | 254.5 | 12px |  |
| Card: your note, spread | spread | F077 | 278 | 615.5 | 400 | 157 | 12px |  |
| Card in the notes column | margin | F089 | 1114 | 530.2 | 304 | 124 | 12px |  |
| Card, tablet upright | tablet upright | F033 | 356 | 418.4 | 430 | 150.5 | 12px |  |
| Card, phone sideways | phone sideways | F027 | 384 | 171 | 300 | 110.7 | 12px |  |
| Audio ribbon, spread | spread | built | 64 | 849 | 1312 | 34 | 0px | The lower cloth edge grows to hold it: full book width, under the pages, 5px under them; the board reaches the window's foot (owner ruling 9 Dec 2026 (owner round 1), item 2). F214 draws the old book (y 829). |
| Audio ribbon, margin reader | margin | F213 | 98 | 842 | 990 | 58 | 0px | Fixed to the window bottom, under the sheet: 6px wider than the sheet on the left. |
| Audio ribbon, phone (holder) | phone | F215 | 0 | 760 | 390 | 84 | 0px | Fixed to the screen bottom; the controls row is 44px high at y 772. |
| Speed tray | margin | F228 | 948 | 565.5 | 96 | 332 | 10px 10px 0px 0px | Rises from the speed chip; 96px wide; same on phone. The frame draws eight rows of 31px. Build eleven rows (`../DESIGN-RULES.md` 13.2): the tray is then 425px high and its top is at y 472.5. |

## 3. Phone bottom sheets

Every sheet is 390px wide and sits on the screen bottom. Height follows the content. Answer sheets: top radius 28px, padding 12px 22px 24px. Tool sheets: top radius 22px, padding 10px 22px 26px. Grab handle 38 x 5px, centred: 12px below the top edge on answer sheets, 10px on tool sheets, 9px on settings sheets. Scrim `--nr-scrim-sheet` behind every sheet except Appearance, Advanced and Font, which leave the page at true colour (`../DESIGN-RULES.md` 7.7, 9.3).

| Item | Layout | Frame | x | y | width | height | Radius | Note |
|---|---|---|---|---|---|---|---|---|
| Explain | phone | F090 | 0 | 679.6 | 390 | 164.4 | 28px 28px 0px 0px | Height follows the content. |
| Primer | phone | F057 | 0 | 455.4 | 390 | 388.6 | 28px 28px 0px 0px |  |
| Summary | phone | F062 | 0 | 520.4 | 390 | 323.6 | 28px 28px 0px 0px |  |
| More | phone | F068 | 0 | 346.2 | 390 | 497.8 | 28px 28px 0px 0px |  |
| Your note | phone | F081 | 0 | 660 | 390 | 184 | 28px 28px 0px 0px |  |
| Ask, typing | phone | F106 | 0 | 684 | 390 | 160 | 28px 28px 0px 0px |  |
| Chat | phone | F189 | 0 | 318 | 390 | 526 | 22px 22px 0px 0px |  |
| Talk | phone | F206 | 0 | 338 | 390 | 506 | 22px 22px 0px 0px |  |
| Catch me up | phone | F192 | 0 | 345.2 | 390 | 498.8 | 22px 22px 0px 0px |  |
| Reading now | phone | F143 | 0 | 631 | 390 | 213 | 22px 22px 0px 0px |  |
| Appearance | phone | F152 | 0 | 461.8 | 390 | 382.2 | 22px 22px 0px 0px |  |
| Book settings | phone | F165 | 0 | 578.8 | 390 | 265.2 | 22px 22px 0px 0px |  |
| Sheet on the keyboard | phone | F308 | 0 | 439 | 390 | 143 | 14px 14px 0px 0px | Sits on the keyboard top edge. |
| t menu (drops from the top bar) | phone | F157 | 0 | 92 | 390 | 404 | 0px 0px 22px 22px | Not a bottom sheet: flows from the top bar. |

## 4. Tap targets

Width and height are the drawn box. Where the drawn box is smaller than 44 x 44 on a phone layout, the note gives the hit area to build; the drawing does not change.

| Item | Layout | Frame | x | y | width | height | Radius | Note |
|---|---|---|---|---|---|---|---|---|
| Header: back arrow | spread | F021 | 30 | 16 | 19.1 | 24 | 0px | Hit area 44 x 56 (full header height) (designer default). |
| Header: book title . chapter | spread | F021 | 521.6 | 0 | 396.7 | 56 | 0px | Hit area = its box. |
| Header: play icon | margin | F111 | 1290 | 20 | 20 | 16 | 0px | Hit area 44 x 56, centred on the glyph (designer default). |
| Header: Aa | margin | F111 | 1340 | 17 | 20 | 22 | 0px | Hit area 44 x 56 (designer default). |
| Header: t | margin | F111 | 1390 | 14.5 | 20 | 27 | 0px | Hit area 44 x 56 (designer default). |
| Phone: chapter pill | phone | F025 | 119.8 | 57.5 | 125.5 | 27 | 999px | Hit area 44px high (designer default). |
| Phone: t | phone | F143 | 350.6 | 55.5 | 28.4 | 31 | 999px | Hit area 44 x 44 (designer default). |
| Selection bar button | spread | F063 | 285.2 | 294.5 | 45.2 | 32 | 8px |  |
| Selection bar button, phone | phone | F065 | 34.9 | 286 | 43 | 38 | 8px | Hit area 44px high (designer default). |
| Swatch | spread | F070 | 529.6 | 622.2 | 20 | 20 | 50% | 8px apart. |
| Swatch, phone | phone | F065 | 66 | 341 | 28 | 28 | 50% | Hit area 44 x 44 (designer default). |
| More list item | spread | F066 | 1073.3 | 500.7 | 288 | 49.4 | 8px |  |
| Card close x | spread | F088 | 650.7 | 541.2 | 9.3 | 17 | 0px | Hit area 32 x 32 on desktop, 44 x 44 on phone (designer default). |
| Ask field | spread | F088 | 296 | 599.5 | 364 | 42 | 16px |  |
| Ask field, phone | phone | F090 | 22 | 772 | 346 | 48 | 18px |  |
| Ask buttons (mic, Talk, send): each icon | spread | F088 | 565 | 607.5 | 26 | 26 | 0px | 26 x 26 each, 4px apart. Phone hit area 44px high (designer default). |
| Panel switch-row icon | margin | F111 | 932.2 | 64.5 | 30 | 30 | 8px |  |
| Contents row | margin | F111 | 534.2 | 203 | 472 | 32 | 0px |  |
| Contents row, phone | phone | F113 | 22 | 240 | 346 | 34 | 0px | Hit area 44px high (designer default). |
| Settings row | margin | F146 | 1060 | 508.2 | 360 | 46 | 0px |  |
| t menu row | margin | F155 | 1150 | 106 | 290 | 44 | 0px |  |
| Slider knob | margin | F146 | 1130.8 | 477.2 | 18 | 18 | 50% | Hit area 44 x 44 (designer default). |
| Edition pill | spread | F005 | 1026.1 | 317 | 154.7 | 30 | 999px |  |
| Edition pill, phone | phone | F009 | 184.4 | 191 | 146 | 27 | 999px | Hit area 44px high (designer default). |
| Ribbon: play / pause | spread | F214 | 120 | 830 | 32 | 32 | 50% |  |
| Ribbon: play / pause, phone | phone | F215 | 52 | 775 | 38 | 38 | 50% | Hit area 44 x 44 (designer default). |
| Ribbon: speed chip | spread | F214 | 1279.8 | 833.5 | 34.2 | 25 | 999px | Hit area 44px high on phone (designer default). |
| Speed tray row | margin | F228 | 948 | 721.5 | 96 | 31 | 0px |  |
| Talk: end call | spread | F185 | 1317 | 329 | 54 | 54 | 50% |  |
| Margin number | spread | F021 | 98 | 290 | 30 | 13.5 | 0px | Hit area 44px wide and one text line high, centred on the figure (designer default). Two numbers on neighbouring lines never share a hit area. |
| Header: stop ■ | margin | F219 | 1311.7 | 24.3 | 7.3 | 7.3 | 1px | Shown in place of ▶ while the ribbon is up (`../DESIGN-RULES.md` 13.4). A filled square, 7.33 x 7.33px (11/24 of the icon's 16 x 16px box), corner radius 1px, centred in the box, in the colour of ▶ (`--nr-chrome-paper` in the margin reader, `--nr-chrome` on the spread). F213, F216, F219, F220, F228, F230 and F265 draw it. The spread's audio frames draw the header quiet, so no frame shows ■ on the spread: build the same square in the same box there. The square is as wide as the ▶ glyph of the same icon (7.33 x 9.33px, F237). Hit area as "Header: play icon". |
| Header: stop ■, phone | phone | F223 | 328 | 67.6 | 6.9 | 6.9 | 0.9px | A filled square, 6.88 x 6.88px (11/24 of the icon's 15 x 15px box), corner radius 0.94px, centred in the box, in `--nr-ink`. F215, F218, F223–F227, F231, F232, F249, F266, F267 and F270 draw it. The ▶ glyph of the same icon is 6.88 x 8.75px (F247). Hit area 44 x 44 (designer default). |

## 5. Components

### Desktop header

Frames: F021, F022, F018, F112, F111, F146, F155, F319, F114. F021 = header shown on the spread. F022 = dimmed while reading. F018 = margin reader. F112/F111 = a panel is open: the header turns to the panel colour, the open control is ink, the others are #4a443a at opacity .55.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Back arrow at the left of the header | `.hdr > span.back` | spread: F021 | 19.1 x 24 | ui 400 20px/normal | #b8b29f | none | none | 0px | none | 0px | ← |
| Book title in the header | `.trig > span.bk` | spread: F021 | 78.6 x 22 | book 600 17px/normal | #b8b29f | none | none | 0px | none | 0px | Moby-Dick |
| The middle dot between book title and chapter | `.trig > span.dot` | spread: F021 | 3.2 x 21 | book 400 16px/normal | #b8b29f opacity 0.5 | none | none | 0px | none | 0px | · |
| Chapter in the header | `.trig > i` | spread: F021 | 138.4 x 21 | book 400 16px/normal italic | #b8b29f opacity 0.85 | none | none | 0px | none | 0px | Chapter 1 — Loomings |
| Edition control in the header ("· original · 1851 ∨") | `.trig > span.ed` | spread: F021 | 146.5 x 19 | book 400 15px/normal, tracking 1.8px, small caps | #b8b29f opacity 0.85 | none | none | 0px | none | 0px | · original · 1851 ∨ |
| Header icon | `.hicons > svg` | spread: F021 | 16 x 16 | book 400 16px/normal | #b8b29f | none | none | 0px | none | 0px |  |
| Book title in the header | `.trig > span.bk` | spread: F022 | 77.2 x 22 | book 500 17px/normal | #6f6a5c | none | none | 0px | none | 0px | Moby-Dick |
| The middle dot between book title and chapter | `.trig > span.dot` | spread: F022 | 3.2 x 21 | book 400 16px/normal | #6f6a5c opacity 0.5 | none | none | 0px | none | 0px | · |
| Chapter in the header | `.trig > i` | spread: F022 | 138.4 x 21 | book 400 16px/normal italic | #6f6a5c opacity 0.85 | none | none | 0px | none | 0px | Chapter 1 — Loomings |
| The small "v" after the chapter name | `.trig > span.v` | spread: F022 | 8.8 x 16 | book 400 12px/normal | #6f6a5c opacity 0.7 | none | none | 0px | none | 0px | ∨ |
| Back arrow at the left of the header | `.hdr > span.back` | margin: F018 | 19.1 x 24 | ui 400 20px/normal | #3d372e | none | none | 0px | none | 0px | ← |
| Book title in the header | `.trig > span.bk` | margin: F018 | 78.6 x 22 | book 600 17px/normal | #3d372e | none | none | 0px | none | 0px | Moby-Dick |
| The middle dot between book title and chapter | `.trig > span.dot` | margin: F018 | 3.2 x 21 | book 400 16px/normal | #3d372e opacity 0.5 | none | none | 0px | none | 0px | · |
| Chapter in the header | `.trig > i` | margin: F018 | 138.4 x 21 | book 400 16px/normal italic | #3d372e opacity 0.85 | none | none | 0px | none | 0px | Chapter 1 — Loomings |
| Edition control in the header ("· original · 1851 ∨") | `.trig > span.ed` | margin: F018 | 146.5 x 19 | book 400 15px/normal, tracking 1.8px, small caps | #3d372e opacity 0.85 | none | none | 0px | none | 0px | · original · 1851 ∨ |
| Header icon | `.hicons > svg` | margin: F018 | 16 x 16 | book 400 16px/normal | #3d372e | none | none | 0px | none | 0px |  |
| Desktop header bar (56 px) | `.chrome.r5h.s-a.opened > div.hdr` | spread: F112; margin: F111 | 1440 x 56 | book 400 16px/normal | #4a443a | #f3efe6 | none | 0px | rgba(32,26,19,0.13) 0px 1px 0px 0px, rgba(30,24,14,0.1) 0px 10px 24px 0px | 0px |  |
| Back arrow at the left of the header | `.hdr > span.back` | spread: F112; margin: F111, F146, F155 | 19.1 x 24 | ui 400 20px/normal | #4a443a opacity 0.55 | none | none | 0px | none | 0px | ← |
| Book title in the header | `.trig > span.bk` | spread: F112; margin: F111 | 78.6 x 22 | book 600 17px/normal | #4a443a opacity 0.55 | none | none | 0px | none | 0px | Moby-Dick |
| The middle dot between book title and chapter | `.trig > span.dot` | spread: F112; margin: F111, F146, F155 | 3.2 x 21 | book 400 16px/normal | #4a443a opacity 0.5 | none | none | 0px | none | 0px | · |
| Italic / icon | `.ch.on > i` | spread: F112; margin: F111 | 183.9 x 21 | book 400 16px/normal italic | #1a1712 | none | none | 0px | none | 0px | Chapter 4 — The Counterpane |
| Edition control in the header ("· original · 1851 ∨") | `.trig > span.ed` | spread: F112; margin: F111 | 146.5 x 19 | book 400 15px/normal, tracking 1.8px, small caps | #4a443a opacity 0.55 | none | none | 0px | none | 0px | · original · 1851 ∨ |
| Icon | `.hi.hi-play > svg` | spread: F112; margin: F111 | 16 x 16 | book 400 16px/normal | #4a443a | none | none | 0px | none | 0px |  |
| Desktop header bar (56 px) | `.chrome.opened > div.hdr` | margin: F146, F155 | 1440 x 56 | book 400 16px/normal | #4a443a | #f3efe6 | none | 0px | rgba(32,26,19,0.13) 0px 1px 0px 0px, rgba(30,24,14,0.1) 0px 10px 24px 0px | 0px |  |
| Book title in the header | `.trig > span.bk` | margin: F146, F155 | 78.6 x 22 | book 600 17px/normal | #4a443a | none | none | 0px | none | 0px | Moby-Dick |
| Chapter in the header | `.trig > i` | margin: F146, F155 | 138.4 x 21 | book 400 16px/normal italic | #4a443a opacity 0.85 | none | none | 0px | none | 0px | Chapter 1 — Loomings |
| Edition control in the header ("· original · 1851 ∨") | `.trig > span.ed` | margin: F146, F155 | 146.5 x 19 | book 400 15px/normal, tracking 1.8px, small caps | #4a443a opacity 0.85 | none | none | 0px | none | 0px | · original · 1851 ∨ |
| Header icon | `.hicons > svg` | margin: F146, F155 | 16 x 16 | book 400 16px/normal | #4a443a opacity 0.55 | none | none | 0px | none | 0px |  |
| The header control whose panel is open | `.hicons > span.tab` | margin: F146 | 19.3 x 22 | book 600 17px/normal | #1a1712 | none | none | 0px | none | 0px | Aa |
| The "t" in the header | `.hicons > span.ht` | margin: F146 | 7 x 27 | book 500 21px/normal | #4a443a opacity 0.55 | none | none | 0px | none | 0px | t |
| The header control whose panel is open | `.hicons > span.ht.tab` | margin: F155 | 7 x 27 | book 500 21px/normal | #1a1712 | none | none | 0px | none | 0px | t |
| Back arrow at the left of the header | `.hdr > span.back` | spread dark: F319 | 19.1 x 24 | ui 400 20px/normal | #9c9890 | none | none | 0px | none | 0px | ← |
| Book title in the header | `.trig > span.bk` | spread dark: F319 | 78.6 x 22 | book 600 17px/normal | #9c9890 | none | none | 0px | none | 0px | Moby-Dick |
| The middle dot between book title and chapter | `.trig > span.dot` | spread dark: F319; margin dark: F114 | 3.2 x 21 | book 400 16px/normal | #9c9890 opacity 0.5 | none | none | 0px | none | 0px | · |
| Chapter in the header | `.trig > i` | spread dark: F319 | 138.4 x 21 | book 400 16px/normal italic | #9c9890 opacity 0.85 | none | none | 0px | none | 0px | Chapter 1 — Loomings |
| Edition control in the header ("· original · 1851 ∨") | `.trig > span.ed` | spread dark: F319 | 146.5 x 19 | book 400 15px/normal, tracking 1.8px, small caps | #9c9890 opacity 0.85 | none | none | 0px | none | 0px | · original · 1851 ∨ |
| Header icon | `.hicons > svg` | spread dark: F319 | 16 x 16 | book 400 16px/normal | #9c9890 | none | none | 0px | none | 0px |  |
| Desktop header bar (56 px) | `.chrome.r5h.s-a.opened > div.hdr` | margin dark: F114 | 1440 x 56 | book 400 16px/normal | #9c9890 | #26282b | none | 0px | rgba(255,255,255,0.08) 0px 1px 0px 0px, rgba(30,24,14,0.1) 0px 10px 24px 0px | 0px |  |
| Back arrow at the left of the header | `.hdr > span.back` | margin dark: F114 | 19.1 x 24 | ui 400 20px/normal | #9c9890 opacity 0.55 | none | none | 0px | none | 0px | ← |
| Book title in the header | `.trig > span.bk` | margin dark: F114 | 78.6 x 22 | book 600 17px/normal | #9c9890 opacity 0.55 | none | none | 0px | none | 0px | Moby-Dick |
| Italic / icon | `.ch.on > i` | margin dark: F114 | 183.9 x 21 | book 400 16px/normal italic | #e6e1d6 | none | none | 0px | none | 0px | Chapter 4 — The Counterpane |
| Edition control in the header ("· original · 1851 ∨") | `.trig > span.ed` | margin dark: F114 | 146.5 x 19 | book 400 15px/normal, tracking 1.8px, small caps | #9c9890 opacity 0.55 | none | none | 0px | none | 0px | · original · 1851 ∨ |
| Icon | `.hi.hi-play > svg` | margin dark: F114 | 16 x 16 | book 400 16px/normal | #9c9890 | none | none | 0px | none | 0px |  |

### Phone top bar

Frames: F025, F113, F157, F321. F113 = chapter pill open (contents). F157 = t open.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Bold | `.ptop > b` | phone: F025, F113, F157 | 78.6 x 22 | book 600 17px/normal | #1a1712 | none | none | 0px | none | 0px | Moby-Dick |
| The middle dot between book title and chapter | `.ptop > span.dot` | phone: F025, F113, F157 | 3.2 x 21 | book 400 16px/normal | #6a6256 | none | none | 0px | none | 0px | · |
| Chapter pill in the phone top bar | `.ptop > span.pill` | phone: F025, F157 | 125.5 x 27 | book 400 15px/normal italic | #1a1712 | rgba(32,26,19,0.07) | none | 999px | none | 4px 14px | 1 · Loomings |
| The small "v" in the chapter pill | `.pill > span.cv2` | phone: F025, F157 | 8.8 x 19 | book 400 12px/normal | #6a6256 | none | none | 0px | none | 0px | ∨ |
| Icon | `.ic > svg` | phone: F025, F113, F157 | 15 x 15 | book 400 16px/normal | #1a1712 | none | none | 0px | none | 0px |  |
| Chapter pill in the phone top bar (open) | `.ptop > span.pill.open` | phone: F113 | 168.1 x 27 | book 400 15px/normal italic | #1a1712 | #ede8dc | none | 999px | rgba(32,26,19,0.18) 0px 0px 0px 1px | 4px 14px | 4 · The Counterpane |
| The small "v" in the chapter pill | `.pill.open > span.cv2` | phone: F113 | 8.8 x 19 | book 400 12px/normal | #6a6256 | none | none | 0px | none | 0px | ∧ |
| The "t" button in the phone top bar (open) | `.ic > span.pt.open` | phone: F157 | 28.4 x 31 | book 500 19px/normal | #1a1712 | #ede8dc | none | 999px | rgba(32,26,19,0.18) 0px 0px 0px 1px | 3px 11px | t |
| Bold | `.ptop > b` | phone dark: F321 | 78.6 x 22 | book 600 17px/normal | #cfcac0 | none | none | 0px | none | 0px | Moby-Dick |
| The middle dot between book title and chapter | `.ptop > span.dot` | phone dark: F321 | 3.2 x 21 | book 400 16px/normal | #9c9890 | none | none | 0px | none | 0px | · |
| Chapter pill in the phone top bar | `.ptop > span.pill` | phone dark: F321 | 125.5 x 27 | book 400 15px/normal italic | #cfcac0 | rgba(207,202,192,0.08) | none | 999px | none | 4px 14px | 1 · Loomings |
| The small "v" in the chapter pill | `.pill > span.cv2` | phone dark: F321 | 8.8 x 19 | book 400 12px/normal | #9c9890 | none | none | 0px | none | 0px | ∨ |
| Icon | `.ic > svg` | phone dark: F321 | 15 x 15 | book 400 16px/normal | #cfcac0 | none | none | 0px | none | 0px |  |

### Chapter head, primer line and initial

Frames: F008, F017, F024, F026, F338, F339, F340, F341, F327, F287. F338-F341 are the long-title cases. F327 carries the Modern English credit.

**Owner ruling 9 Dec 2026 (owner round 1), item 3, option A.** No chapter head carries the book's title (`../DESIGN-RULES.md` 5.3a, 6.3, 8.1); the frames above still draw it, and the rows for it and for the 62% rule under it are gone from this table. The head starts with the chapter line, `18px × u` below the top of the text block (as padding of the head, so it never moves the page: `u` = .7083 on the spread, 1 in the margin reader, .62 on the phone; × the text-size factor). The chapter line, the chapter name and the primer line keep today's sizes. Between the name (or the chapter line, when there is no name) and the primer line stands a short tapered rule: 34% of the measure wide, 2px high, centred, `14px × u` under the name and `16px × u` over the primer line; `radial-gradient(50% 50% at 50% 50%, ink 0, ink 50%, ink at 45% 85%, transparent 100%)`, in e-ink a 1px black line. At 1440×900: 187.7px wide on the spread (measure 552px), 210.8px in the margin reader, 114.9px on the phone.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Small-caps opening words | `.first.op1 > span.sc` | spread: F008 | 179 x 26 | book 400 19.5px/29.25px, tracking 0.78px, small caps | #1a1712 | none | none | 0px | none | 0px | Ishmael goes to sea |
| "CHAPTER 1." line | `.op > div.ch` | spread: F008, F338, F339, F287 | 532 x 21.2 | book 600 21.25px/21.25px, tracking 1.91px | #1a1712 | none | none | 0px | none | 0px 0px 0px 1.91px | CHAPTER 1. |
| Chapter name in italic | `.op > div.cn` | spread: F008, F287 | 532 x 19 | book 400 14.87px/normal italic | #6a6256 | none | none | 0px | none | 0px | Loomings. |
| The primer line under the chapter name ("⁂ primer  | `.op > div.ai` | spread: F008, F339, F287; margin: F017; phone: F024, F340, F341; phone sideways: F026 | 532 x 21 | book 400 14px/normal, tracking 2.24px, small caps | #1f4a5c | none | none | 0px | none | 0px | primer · summary |
| The ⁂ sign | `.ai > span.ast` | spread: F008, F339, F287; margin: F017; phone: F024, F340, F341; phone sideways: F026 | 11.6 x 21 | book 400 16.1px/normal | #1f4a5c | none | none | 0px | none | 0px | ⁂ |
| Icon | `.dc > svg` | spread: F008, F338, F339, F287 | 71 x 71 | book 400 19.5px/29.25px | #1a1712 | none | none | 0px | none | 0px |  |
| "CHAPTER 1." line | `.op > div.ch` | margin: F017, F327; phone sideways: F026 | 620 x 30 | book 600 30px/30px, tracking 2.7px | #1a1712 | none | none | 0px | none | 0px 0px 0px 2.7px | CHAPTER 1. |
| Chapter name in italic | `.op > div.cn` | margin: F017, F327; phone sideways: F026 | 620 x 27 | book 400 21px/normal italic | #6a6256 | none | none | 0px | none | 0px | Loomings. |
| Icon | `.dc > svg` | margin: F017, F327 | 79 x 79 | book 400 21.5px/32.25px | #1a1712 | none | none | 0px | none | 0px |  |
| "CHAPTER 1." line | `.op > div.ch` | phone: F024, F340, F341 | 338 x 18.6 | book 600 18.6px/18.6px, tracking 1.67px | #1a1712 | none | none | 0px | none | 0px 0px 0px 1.67px | CHAPTER 1. |
| Chapter name in italic | `.op > div.cn` | phone: F024, F341 | 338 x 17 | book 400 13.02px/normal italic | #6a6256 | none | none | 0px | none | 0px | Loomings. |
| Element .phint | `.ai > div.phint` | phone: F024 | 338 x 19 | book 400 14.5px/normal italic | #6a6256 opacity 0.9 | none | none | 0px | none | 0px | hold any passage to highlight or ask |
| Icon | `.dc > svg` | phone: F024, F340, F341 | 62 x 62 | book 400 19px/28.5px | #1a1712 | none | none | 0px | none | 0px |  |
| Icon | `.dc > svg` | phone sideways: F026 | 79 x 79 | book 400 17.5px/26.25px | #1a1712 | none | none | 0px | none | 0px |  |
| Note text of an entry | `.op > div.ai.nn` | spread: F338 | 532 x 21 | book 400 14px/normal, tracking 2.24px, small caps | #1f4a5c | none | none | 0px | none | 0px | primer · summary |
| The ⁂ sign | `.ai.nn > span.ast` | spread: F338 | 11.6 x 21 | book 400 16.1px/normal | #1f4a5c | none | none | 0px | none | 0px | ⁂ |
| A long chapter name set whole ("argument") | `.op > div.cn.arg` | spread: F339 | 489.4 x 60.2 | book 400 14.87px/20.08px italic | #6a6256 | none | none | 0px | none | 0px | Telemachus and his mother meet—Ulysses a |
| A long chapter name set whole ("argument") | `.op > div.cn.arg` | phone: F340 | 310.9 x 87.8 | book 400 13.02px/17.58px italic | #6a6256 | none | none | 0px | none | 0px | Telemachus and his mother meet—Ulysses a |
| "Modern English made by AI" credit under the chapter head | `.op > div.credit` | margin: F327 | 620 x 19 | book 400 15px/normal italic | #6a6256 | none | none | 0px | none | 0px | Modern English made with AI from Herman  |

### Primer (card from the primer line)

Frames: F055, F056, F057.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Card on the spread (explain, define, ask, your note, primer, summary) | `.cv > div.xcard` | spread: F055 | 430 x 295.2 | book 400 16px/normal | #1a1712 | #f6f2ea | none | 12px | rgba(32,26,19,0.14) 0px 0px 0px 1px, rgba(0,0,0,0.22) 0px 16px 36px 0px | 14px 18px 12px |  |
| Small arrow that ties a card to its line | `.xcard > i.arrow` | spread: F055 | 17 x 17 | book 400 16px/normal italic | #1a1712 | #f6f2ea | none | 0px | rgba(32,26,19,0.14) -1px -1px 0px 0px | 0px |  |
| Card label row | `.xcard > div.lb` | spread: F055 | 394 x 18 | book 400 12.5px/normal, tracking 1.75px, small caps | #6a6256 | none | none | 0px | none | 0px | primer |
| The ⁂ sign | `.lb > span.ast` | spread: F055; margin: F056 | 10.1 x 18 | book 400 14px/normal | #1f4a5c | none | none | 0px | none | 0px | ⁂ |
| Close (x) | `.lb > span.x` | spread: F055 | 9.3 x 17 | ui 400 14px/normal | #9a9183 | none | none | 0px | none | 0px | × |
| Small head in a card | `.cb > h4` | spread: F055; phone: F057 | 394 x 17 | book 400 12.5px/normal, tracking 1.75px, small caps | #1f4a5c | none | none | 0px | none | 0px | Where you are |
| Body paragraph | `.cb > p` | spread: F055 | 394 x 48.5 | book 400 16.5px/24.25px | #1a1712 | none | none | 0px | none | 0px | The first chapter. No ship yet: Ishmael, |
| Italic / icon | `p > i` | spread: F055 | 32.8 x 22 | book 400 16.5px/24.25px italic | #1a1712 | none | none | 0px | none | 0px | hypos |
| Ask field | `.xcard > div.askf` | spread: F055 | 394 x 42 | book 400 16px/normal | #6a6256 | rgba(255,255,255,0.35) | 1px solid #cfc6b4 | 16px | none | 4px 8px 4px 14px |  |
| Placeholder of the ask field | `.askf > span.aph` | spread: F055 | 276 x 21 | book 400 15.5px/normal italic | #9a9183 | none | none | 0px | none | 0px | Ask a follow-up |
| Ask button icon (microphone, Talk, send) | `.ab > svg` | spread: F055; margin: F056; phone: F057 | 26 x 26 | book 400 16px/normal | #6a6256 | none | none | 0px | none | 4px |  |
| Card in the margin reader's notes column | `.mnotes > div.mc7` | margin: F056 | 304 x 355 | book 400 16px/normal | #1a1712 | #f6f2ea | none | 12px | rgba(40,30,15,0.16) 0px 10px 30px 0px, rgba(32,26,19,0.07) 0px 0px 0px 1px | 13px 16px 12px |  |
| Card label row | `.mc7 > div.lb` | margin: F056 | 272 x 20 | book 400 12.5px/normal, tracking 1.75px, small caps | #6a6256 | none | none | 0px | none | 0px | primer |
| Close (x) | `.lb > span.x` | margin: F056 | 10.6 x 20 | ui 400 16px/normal | #6a6256 | none | none | 0px | none | 0px | × |
| Small head in a card | `.cb > h4` | margin: F056 | 272 x 16 | book 400 12px/normal, tracking 1.68px, small caps | #6a6256 | none | none | 0px | none | 0px | Where you are |
| Body paragraph | `.cb > p` | margin: F056 | 272 x 66 | book 400 15.5px/22.01px | #2a251e | none | none | 0px | none | 0px | The first chapter. No ship yet: Ishmael, |
| Italic / icon | `p > i` | margin: F056 | 30.8 x 21 | book 400 15.5px/22.01px italic | #2a251e | none | none | 0px | none | 0px | hypos |
| Ask field | `.mc7 > div.askf` | margin: F056 | 272 x 42 | book 400 16px/normal | #6a6256 | rgba(255,255,255,0.35) | 1px solid #cfc6b4 | 16px | none | 4px 8px 4px 14px |  |
| Placeholder of the ask field | `.askf > span.aph` | margin: F056 | 154 x 19 | book 400 14.5px/normal italic | #9a9183 | none | none | 0px | none | 0px | Ask a follow-up |
| Phone bottom sheet | `.ph > div.psheet` | phone: F057 | 390 x 388.6 | book 400 16px/normal | #1a1712 | #f4f0e8 | none | 28px 28px 0px 0px | rgba(0,0,0,0.18) 0px -8px 30px 0px | 12px 22px 24px |  |
| Grab handle of a phone sheet | `.psheet > div.grab` | phone: F057 | 38 x 5 | book 400 16px/normal | #1a1712 | #d6cdbb | none | 3px | none | 0px |  |
| Phone sheet label row | `.psheet > div.lab` | phone: F057 | 346 x 22 | book 400 16px/normal italic | #6a6256 | none | none | 0px | none | 0px | primer |
| The ⁂ sign | `.lab > span.ast` | phone: F057 | 11.6 x 21 | book 400 16px/normal | #1f4a5c | none | none | 0px | none | 0px | ⁂ |
| Close (x) | `.lab > span.x` | phone: F057 | 11.9 x 21 | ui 400 18px/normal | #9a9183 | none | none | 0px | none | 0px | × |
| Body paragraph | `.cb > p` | phone: F057 | 346 x 76.1 | book 400 17.5px/25.38px | #1a1712 | none | none | 0px | none | 0px | The first chapter. No ship yet: Ishmael, |
| Italic / icon | `p > i` | phone: F057 | 34.8 x 23 | book 400 17.5px/25.38px italic | #1a1712 | none | none | 0px | none | 0px | hypos |
| Ask field (big) | `.psheet > div.askf.big` | phone: F057 | 346 x 48 | book 400 16px/normal | #6a6256 | rgba(255,255,255,0.35) | 1px solid #cfc6b4 | 18px | none | 4px 8px 4px 14px |  |
| Placeholder of the ask field | `.askf.big > span.aph` | phone: F057 | 228 x 22 | book 400 17px/normal italic | #9a9183 | none | none | 0px | none | 0px | Ask a follow-up |

### Chapter end line

Frames: F058, F059, F060, F061. Copy: "summary · next chapter →". The quiet account line under it shows only when not signed in.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| The ⁂ sign | `.tail > div.ast` | spread: F058, F059; margin: F060; phone: F061 | 532 x 26 | book 400 26px/26px | #1f4a5c | none | none | 0px | none | 0px | ⁂ |
| An anchor that belongs to an AI note | `.acts2 > span.anc.aw` | spread: F058 | 64.8 x 18 | book 400 14px/normal, tracking 2.24px, small caps | #1f4a5c | none | none | 0px | none | 0px | summary |
| Short rule above a quiet line | `.quiet.endq > div.qrule` | spread: F058 | 44 x 1 | book 400 19.5px/29.25px | #1a1712 | none | top: 1px solid rgba(106,98,86,0.35) | 0px | none | 0px |  |
| Paragraph | `.quiet.endq > p` | spread: F058; phone: F061 | 393.3 x 23.9 | book 400 16.5px/23.93px italic | #6a6256 | none | none | 0px | none | 0px | keep your place on every device · |
| Link | `p > a` | spread: F058; phone: F061 | 201.3 x 22 | book 400 16.5px/23.93px, tracking 2.31px, small caps | #1f4a5c | none | none | 0px | none | 0px | create a free account |
| An anchor that belongs to an AI note (on) | `.acts2 > span.anc.aw.on` | spread: F059; margin: F060 | 64.8 x 18 | book 400 14px/normal, tracking 2.24px, small caps | #1f4a5c | none | none | 0px | #1f4a5c 0px -1.5px 0px 0px inset | 0px | summary |
| Separator | `.acts2 > span.sep` | margin: F060; phone: F061 | 5 x 18 | book 400 14px/normal, tracking 2.24px, small caps | #6a6256 | none | none | 0px | none | 0px | · |
| "next chapter →" | `.acts2 > span.anc.aw.nx` | margin: F060 | 117.6 x 18 | book 400 14px/normal, tracking 1.68px, small caps | #1f4a5c | none | none | 0px | none | 0px | next chapter → |
| Chapter end actions ("summary  | `.tail > div.acts2` | phone: F061 | 338 x 18 | book 400 14px/normal, tracking 2.24px, small caps | #1f4a5c | none | none | 0px | none | 0px | summarynext chapter → |
| Short rule above a quiet line | `.quiet.endq > div.qrule` | phone: F061 | 44 x 1 | book 400 19px/28.5px | #1a1712 | none | top: 1px solid rgba(106,98,86,0.35) | 0px | none | 0px |  |

### Selection bar

Frames: F063, F064, F065, F067, F070. F067 = on a saved highlight ("Remove"). F070 = colour names under the swatches.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Selection bar | `.cv > div.sbar` | spread: F063, F066 (331.6 wide: ⁂, Ask, Explain, Simplify, ···); F067, F070, F071 (510.8 wide: the same and the five swatches, with "Remove" on a saved highlight). The width follows the content | 331.6 x 42 or 510.8 x 42 | ui 500 14px/14px | #1a1712 | #f6f2ea | none | 12px | rgba(32,26,19,0.15) 0px 0px 0px 1px, rgba(0,0,0,0.24) 0px 10px 26px 0px | 0px 5px 0px 4px |  |
| The ⁂ sign | `.sbar > span.ast` | spread: F063, F067, F070; margin: F064 | 10.9 x 19 | book 400 15px/normal | #1f4a5c | none | none | 0px | none | 0px | ⁂ |
| One button of the selection bar | `.sbar > span.b` | spread: F063, F067, F070; margin: F064 | 45.2 x 32 | ui 500 14px/14px | #1a1712 | none | none | 8px | none | 0px 10px | Ask |
| The three dots of More | `.b.more > span.dots` | spread: F063, F070 | 17 x 14 | ui 700 14px/14px, tracking 1px | #4a443a | none | none | 0px | none | 0px | ··· |
| Separator line | `.sbar > span.sp` | spread: F063, F067, F070; margin: F064 | 1 x 20 | ui 500 14px/14px | #1a1712 | rgba(32,26,19,0.15) | none | 0px | none | 0px |  |
| Icon | `.b.ic > svg` | spread: F063, F067, F070; margin: F064 | 19 x 19 | ui 500 14px/14px | #4a443a | none | none | 0px | none | 0px |  |
| Selection bar | `.mr > div.sbar` | margin: F064 | 331.6 x 42 | ui 500 14px/14px | #1a1712 | #f6f2ea | none | 12px | rgba(32,26,19,0.15) 0px 0px 0px 1px, rgba(0,0,0,0.24) 0px 10px 26px 0px | 0px 5px 0px 4px |  |
| "More" button (on) | `.sbar > span.b.more.on` | margin: F064; spread: F067 | 37 x 32 | ui 500 14px/14px | #1f4a5c | rgba(31,74,92,0.1) | none | 8px | none | 0px 10px |  |
| The three dots of More | `.b.more.on > span.dots` | margin: F064; spread: F067 | 17 x 14 | ui 700 14px/14px, tracking 1px | #4a443a | none | none | 0px | none | 0px | ··· |
| Selection bar (ph) | `.ph > div.sbar.ph` | phone: F065 | 366 x 100 | ui 500 15px/15px | #1a1712 | #f6f2ea | none | 14px | rgba(32,26,19,0.15) 0px 0px 0px 1px, rgba(0,0,0,0.24) 0px 10px 26px 0px | 5px 5px 7px 4px |  |
| The ⁂ sign | `.sbar.ph > span.ast` | phone: F065 | 10.9 x 19 | book 400 15px/normal | #1f4a5c | none | none | 0px | none | 0px | ⁂ |
| One button of the selection bar | `.sbar.ph > span.b` | phone: F065 | 43 x 38 | ui 500 15px/15px | #1a1712 | none | none | 8px | none | 0px 8px | Ask |
| The three dots of More | `.b.more > span.dots` | phone: F065 | 18 x 15 | ui 700 15px/15px, tracking 1px | #4a443a | none | none | 0px | none | 0px | ··· |
| Separator line | `.sbar.ph > span.sp` | phone: F065 | 1 x 20 | ui 500 15px/15px | #1a1712 | rgba(32,26,19,0.15) | none | 0px | none | 0px |  |
| Swatch: lavender | `.sbar.ph > span.sw.lav` | phone: F065 | 28 x 28 | ui 500 15px/15px | #1a1712 | #ad90dc | none | 50% | rgba(32,26,19,0.18) 0px 0px 0px 1px inset | 0px |  |
| Swatch: sky | `.sbar.ph > span.sw.sky` | phone: F065 | 28 x 28 | ui 500 15px/15px | #1a1712 | #7fa9dc | none | 50% | rgba(32,26,19,0.18) 0px 0px 0px 1px inset | 0px |  |
| Swatch: sage | `.sbar.ph > span.sw.sage` | phone: F065 | 28 x 28 | ui 500 15px/15px | #1a1712 | #8db87c | none | 50% | rgba(32,26,19,0.18) 0px 0px 0px 1px inset | 0px |  |
| Swatch: rose | `.sbar.ph > span.sw.rose` | phone: F065 | 28 x 28 | ui 500 15px/15px | #1a1712 | #e08a98 | none | 50% | rgba(32,26,19,0.18) 0px 0px 0px 1px inset | 0px |  |
| Swatch: soft ochre | `.sbar.ph > span.sw.ochre` | phone: F065 | 28 x 28 | ui 500 15px/15px | #1a1712 | #cfa65c | none | 50% | rgba(32,26,19,0.18) 0px 0px 0px 1px inset | 0px |  |
| Icon | `.b.ic > svg` | phone: F065 | 19 x 19 | ui 500 15px/15px | #4a443a | none | none | 0px | none | 0px |  |
| Swatch: soft ochre (on) | `.sbar > span.sw.ochre.on` | spread: F067 | 20 x 20 | ui 500 14px/14px | #1a1712 | #cfa65c | none | 50% | #f6f2ea 0px 0px 0px 2px, #1a1712 0px 0px 0px 3.5px | 0px |  |
| Swatch: rose | `.sbar > span.sw.rose` | spread: F067, F070 | 20 x 20 | ui 500 14px/14px | #1a1712 | #e08a98 | none | 50% | rgba(32,26,19,0.18) 0px 0px 0px 1px inset | 0px |  |
| Swatch: sage | `.sbar > span.sw.sage` | spread: F067 | 20 x 20 | ui 500 14px/14px | #1a1712 | #8db87c | none | 50% | rgba(32,26,19,0.18) 0px 0px 0px 1px inset | 0px |  |
| Swatch: sky | `.sbar > span.sw.sky` | spread: F067, F070 | 20 x 20 | ui 500 14px/14px | #1a1712 | #7fa9dc | none | 50% | rgba(32,26,19,0.18) 0px 0px 0px 1px inset | 0px |  |
| Swatch: lavender | `.sbar > span.sw.lav` | spread: F067, F070 | 20 x 20 | ui 500 14px/14px | #1a1712 | #ad90dc | none | 50% | rgba(32,26,19,0.18) 0px 0px 0px 1px inset | 0px |  |
| "Remove" (on a saved highlight) | `.sbar > span.b.rmv8` | spread: F067, F070 | 67.2 x 32 | ui 400 13.5px/normal | #6a6256 | none | none | 8px | none | 0px 10px 0px 6px | Remove |
| Swatch: soft ochre | `.sbar > span.sw.ochre` | spread: F070 | 20 x 20 | ui 500 14px/14px | #1a1712 | #cfa65c | none | 50% | rgba(32,26,19,0.18) 0px 0px 0px 1px inset | 0px |  |
| Swatch: sage (on) | `.sbar > span.sw.sage.on` | spread: F070 | 20 x 20 | ui 500 14px/14px | #1a1712 | #8db87c | none | 50% | #f6f2ea 0px 0px 0px 2px, #1a1712 0px 0px 0px 3.5px | 0px |  |
| Colour name under a swatch | `.sbar > span.tip` | spread: F070 | 48 x 25 | ui 400 12.5px/normal | #f3eee2 | #2a251e | none | 7px | none | 5px 9px | Sage |

### More list

Frames: F066, F068. Desktop: a list above the bar. Phone: a bottom sheet.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| The More list | `.cv > div.smore` | spread: F066 | 300 x 317.2 | ui 400 16px/normal | #1a1712 | #f6f2ea | none | 12px | rgba(32,26,19,0.15) 0px 0px 0px 1px, rgba(0,0,0,0.26) 0px 16px 36px 0px | 6px |  |
| Answer | `.mi > span.a` | spread: F066; phone: F068 | 20 x 18 | book 400 14px/normal | #1f4a5c | none | none | 0px | none | 0px | ⁂ |
| Bold | `.mi > b` | spread: F066 | 252 x 18.1 | ui 500 14.5px/18.12px | #1a1712 | none | none | 0px | none | 0px | Evaluate |
| Hint line of a More item | `.mi > span.h` | spread: F066 | 252 x 16.2 | ui 400 12.5px/16.25px | #6a6256 | none | none | 0px | none | 0px | Does it still hold? Searches the web |
| A group of rows (More list, t menu) | `.smore > div.grp` | spread: F066 | 288 x 202.5 | ui 400 16px/normal | #1a1712 | none | top: 1px solid rgba(32,26,19,0.12) | 0px | none | 4px 0px 0px |  |
| Quotation inside an answer | `.cb > div.quote` | phone: F068 | 346 x 44.8 | book 400 16px/22.4px italic | #6a6256 | none | none | 0px | none | 0px | “But these are all landsmen; of week day |
| Bold | `.mi > b` | phone: F068 | 318 x 20.6 | ui 500 16.5px/20.62px | #1a1712 | none | none | 0px | none | 0px | Evaluate |
| Hint line of a More item | `.mi > span.h` | phone: F068 | 318 x 17.6 | ui 400 13.5px/17.55px | #6a6256 | none | none | 0px | none | 0px | Does it still hold? Searches the web |
| A group of rows (More list, t menu) | `.cb > div.grp` | phone: F068 | 346 x 241.7 | book 400 17.5px/25.38px | #1a1712 | none | top: 1px solid rgba(32,26,19,0.12) | 0px | none | 4px 0px 0px |  |

### Card: explain

Frames: F088, F089, F090, F033, F027. F033 = tablet upright. F027 = phone sideways (card class .scard).

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Small arrow that ties a card to its line | `.xcard > i.arrow` | spread: F088 | 17 x 17 | book 400 16px/normal italic | #1a1712 | #f6f2ea | none | 0px | rgba(32,26,19,0.14) 1px 1px 0px 0px | 0px |  |
| Scrim behind a phone sheet | `.ph > div.scrimp` | phone: F090 | 390 x 844 | ui 400 16px/normal | #1a1712 | rgba(48,40,26,0.34) | none | 0px | none | 0px |  |
| Card on the spread (explain, define, ask, your note, primer, summary) | `.cv.tab > div.xcard` | tablet upright: F033 | 430 x 150.5 | book 400 16px/normal | #1a1712 | #f6f2ea | none | 12px | rgba(32,26,19,0.14) 0px 0px 0px 1px, rgba(0,0,0,0.22) 0px 16px 36px 0px | 14px 18px 12px |  |
| Small arrow that ties a card to its line | `.xcard > i.arrow` | tablet upright: F033 | 17 x 17 | book 400 16px/normal italic | #1a1712 | #f6f2ea | none | 0px | rgba(32,26,19,0.14) -1px -1px 0px 0px | 0px |  |
| Card label row | `.xcard > div.lb` | tablet upright: F033 | 394 x 18 | book 400 12.5px/normal, tracking 1.75px, small caps | #6a6256 | none | none | 0px | none | 0px | explain |
| Close (x) | `.lb > span.x` | tablet upright: F033 | 9.3 x 17 | ui 400 14px/normal | #9a9183 | none | none | 0px | none | 0px | × |
| Body paragraph | `.cb > p` | tablet upright: F033 | 394 x 48.5 | book 400 16.5px/24.25px | #1a1712 | none | none | 0px | none | 0px | Ishmael is broke: no money and nothing a |
| Ask field | `.xcard > div.askf` | tablet upright: F033 | 394 x 42 | book 400 16px/normal | #6a6256 | rgba(255,255,255,0.35) | 1px solid #cfc6b4 | 16px | none | 4px 8px 4px 14px |  |
| Placeholder of the ask field | `.askf > span.aph` | tablet upright: F033 | 276 x 21 | book 400 15.5px/normal italic | #9a9183 | none | none | 0px | none | 0px | Ask a follow-up |
| Ask button icon (microphone, Talk, send) | `.ab > svg` | tablet upright: F033 | 26 x 26 | book 400 16px/normal | #6a6256 | none | none | 0px | none | 4px |  |

### Card: ask

Frames: F102, F103, F104, F105, F106, F107, F108, F109, F110. F102/F104/F106 = typing. F103/F105/F107 = answer. F108-F110 = waiting / arriving.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Quoted passage in an answer | `.cb > div.aquote` | spread: F102; margin: F104; phone: F106 | 384 x 21 | book 400 15px/21px italic | #5c5447 | none | left: 2px solid #d9cfbb | 0px | none | 0px 0px 0px 10px | “There is magic in it.” |
| Typed text | `.askf > span.typed` | spread: F102 | 266 x 21 | book 400 16px/normal italic | #2a251e | none | none | 0px | none | 0px | What magic does he mean? |
| Text caret | `.typed > i.caret` | spread: F102; phone: F106 | 1.5 x 18 | book 400 16px/normal italic | #2a251e | #1a1712 | none | 0px | none | 0px |  |
| Your question in an answer | `.cb > div.aq` | spread: F103; margin: F105, F109; phone: F107, F110 | 404 x 21 | book 400 15px/21px italic | #6a6256 | none | none | 0px | none | 0px | What magic does he mean? |
| Typed text | `.askf > span.typed` | margin: F104 | 154 x 37 | book 400 15px/normal italic | #2a251e | none | none | 0px | none | 0px | What magic does he mean? |
| Text caret | `.typed > i.caret` | margin: F104 | 1.5 x 18 | book 400 15px/normal italic | #2a251e | #1a1712 | none | 0px | none | 0px |  |
| Typed text | `.askf.big > span.typed` | phone: F106 | 228 x 21 | book 400 16px/normal italic | #2a251e | none | none | 0px | none | 0px | What magic does he mean? |
| Italic / icon | `.dots8 > i` | spread: F108; phone: F110 | 4.4 x 29 | book 400 22px/normal | #6a6256 | none | none | 0px | none | 0px | · |
| Italic / icon | `.dots8 > i` | spread: F108; phone: F110 | 4.4 x 29 | book 400 22px/normal | #6a6256 opacity 0.6 | none | none | 0px | none | 0px | · |
| Italic / icon | `.dots8 > i` | spread: F108; phone: F110 | 4.4 x 29 | book 400 22px/normal | #6a6256 opacity 0.3 | none | none | 0px | none | 0px | · |
| Caret at the end of an answer that is arriving | `p > span.caret8` | margin: F109 | 1.5 x 15.5 | book 400 15.5px/22.01px | #2a251e | #1a1712 | none | 0px | none | 0px |  |

### Card: your note

Frames: F077, F078, F079, F081, F083. The phone sheet label is "your note" (the frame F081 still reads "your note · loomings": see inconsistencies.md).

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Card on the spread (explain, define, ask, your note, primer, summary) (mine) | `.cv > div.xcard.mine` | spread: F077, F078 | 400 x 157 | book 400 16px/normal | #1a1712 | #f6f2ea | none | 12px | #e0b437 3px 0px 0px 0px inset, rgba(32,26,19,0.14) 0px 0px 0px 1px, rgba(0,0,0,0.22) 0px 16px 36px 0px | 14px 18px 12px |  |
| Small arrow that ties a card to its line | `.xcard.mine > i.arrow` | spread: F077, F078 | 17 x 17 | book 400 16px/normal italic | #1a1712 | #f6f2ea | none | 0px | rgba(32,26,19,0.14) -1px -1px 0px 0px | 0px |  |
| Card label row | `.xcard.mine > div.lb` | spread: F077, F078 | 364 x 19 | book 400 12.5px/normal, tracking 1.75px, small caps | #6a6256 | none | none | 0px | none | 0px | your note |
| Drag grip | `.lb > span.grip` | spread: F077, F078, F083 | 9.2 x 17 | book 400 12.5px/normal | #b3aa98 | none | none | 0px | none | 0px | ⠿ |
| Bold | `.lb > b` | spread: F077, F078, F083 | 6.2 x 17 | book 500 12.5px/normal, small caps | #a67c12 | none | none | 0px | none | 0px | 3 |
| Icon | `.ntop > svg` | spread: F077, F078, F083 | 17 x 17 | ui 400 15px/normal, tracking 1.75px | #9a9183 | none | none | 0px | none | 0px |  |
| Text of your note | `.ned.done > p.mynote` | spread: F077, F083 | 364 x 42 | book 400 16px/normal italic | #2a251e | none | none | 0px | none | 0px | He makes running away to sea sound like  |
| Bold | `.ntools > b` | spread: F077, F078, F083; phone: F081 | 8.9 x 16 | ui 700 13.5px/normal | #6a6256 | none | none | 0px | none | 0px | B |
| Italic / icon | `.ntools > i` | spread: F077, F078, F083; phone: F081 | 3.6 x 16 | ui 400 13.5px/normal italic | #6a6256 | none | none | 0px | none | 0px | I |
| "ask" in the note tools | `.ntools > span.nask` | spread: F077, F078, F083; phone: F081 | 37.4 x 18 | book 400 13.5px/normal, tracking 1.89px, small caps | #1f4a5c | none | none | 0px | none | 0px | ask |
| The ⁂ sign | `.nask > span.ast` | spread: F077, F078, F083; phone: F081 | 9.8 x 18 | book 400 13.5px/normal | #1f4a5c | none | none | 0px | none | 0px | ⁂ |
| Note editor | `.xcard.mine > div.ned` | spread: F078 | 364 x 34 | book 400 16px/normal | #1a1712 | none | bottom: 1px solid #cfc6b4 | 0px | none | 2px 0px 8px |  |
| Typed text | `.ned > span.typed` | spread: F078 | 233.9 x 22 | book 400 16.5px/normal italic | #2a251e | none | none | 0px | none | 0px | Needles point north; we point at water |
| Text caret | `.typed > i.caret` | spread: F078 | 1.5 x 18 | book 400 16.5px/normal italic | #2a251e | #1a1712 | none | 0px | none | 0px |  |
| Phone bottom sheet (mine) | `.ph.nums > div.psheet.mine` | phone: F081 | 390 x 184 | book 400 16px/normal | #1a1712 | #f4f0e8 | none | 28px 28px 0px 0px | #e0b437 0px 3px 0px 0px inset, rgba(0,0,0,0.18) 0px -8px 30px 0px | 12px 22px 24px |  |
| Grab handle of a phone sheet | `.psheet.mine > div.grab` | phone: F081 | 38 x 5 | book 400 16px/normal | #1a1712 | #d6cdbb | none | 3px | none | 0px |  |
| Phone sheet label row | `.psheet.mine > div.lab` | phone: F081 | 346 x 22 | book 400 16px/normal italic | #6a6256 | none | none | 0px | none | 0px | your note · loomings |
| Icon | `.ntop > svg` | phone: F081 | 17 x 17 | ui 400 18px/normal | #9a9183 | none | none | 0px | none | 0px |  |
| Text of your note | `.ned.done > p.mynote` | phone: F081 | 346 x 69 | book 400 17.5px/normal italic | #2a251e | none | none | 0px | none | 0px | He makes running away to sea sound like  |
| Card on the spread (explain, define, ask, your note, primer, summary) (mine) | `.cv > div.xcard.mine.long8` | spread: F083 | 400 x 329 | book 400 16px/normal | #1a1712 | #f6f2ea | none | 12px | #e0b437 3px 0px 0px 0px inset, rgba(32,26,19,0.14) 0px 0px 0px 1px, rgba(0,0,0,0.22) 0px 16px 36px 0px | 14px 18px 12px |  |
| Small arrow that ties a card to its line | `.xcard.mine.long8 > i.arrow` | spread: F083 | 17 x 17 | book 400 16px/normal italic | #1a1712 | #f6f2ea | none | 0px | rgba(32,26,19,0.14) 1px 1px 0px 0px | 0px |  |
| Card label row | `.xcard.mine.long8 > div.lb` | spread: F083 | 364 x 19 | book 400 12.5px/normal, tracking 1.75px, small caps | #6a6256 | none | none | 0px | none | 0px | your note |

### Card: define

Frames: F091, F092, F093. No heading line: the card starts with the word.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Defined word | `.cb > div.dw8` | spread: F091; phone: F093 | 384 x 25 | book 500 19px/normal | #1a1712 | none | none | 0px | none | 0px | reveries |
| Sense line of a definition (on) | `.cb > div.dsense8.on` | spread: F091 | 384 x 45.5 | book 400 16.5px/22.77px | #1a1712 | none | none | 0px | none | 0px | daydreams: being lost in thought, as if  |
| Bold | `.dsense8.on > b` | spread: F091; margin: F092; phone: F093 | 28 x 15 | ui 600 12px/normal, tracking 0.48px | #1f4a5c | none | none | 0px | none | 0px | here |
| Sense line of a definition | `.cb > div.dsense8` | spread: F091 | 384 x 22.8 | book 400 16.5px/22.77px | #4a443a | none | none | 0px | none | 0px | a fanciful idea or notion. |
| Bold | `.dsense8 > b` | spread: F091; margin: F092; phone: F093 | 8 x 15 | ui 600 12px/normal, tracking 0.48px | #6a6256 | none | none | 0px | none | 0px | 2 |
| Defined word | `.cb > div.dw8` | margin: F092 | 272 x 25 | book 500 19px/normal | #2a251e | none | none | 0px | none | 0px | reveries |
| Sense line of a definition (on) | `.cb > div.dsense8.on` | margin: F092 | 272 x 42.8 | book 400 15.5px/21.39px | #1a1712 | none | none | 0px | none | 0px | daydreams: being lost in thought, as if  |
| Sense line of a definition | `.cb > div.dsense8` | margin: F092 | 272 x 21.4 | book 400 15.5px/21.39px | #4a443a | none | none | 0px | none | 0px | a fanciful idea or notion. |
| Sense line of a definition (on) | `.cb > div.dsense8.on` | phone: F093 | 346 x 48.3 | book 400 17.5px/24.15px | #1a1712 | none | none | 0px | none | 0px | daydreams: being lost in thought, as if  |
| Sense line of a definition | `.cb > div.dsense8` | phone: F093 | 346 x 24.1 | book 400 17.5px/24.15px | #4a443a | none | none | 0px | none | 0px | a fanciful idea or notion. |

### Cards: evaluate, counterpoint

Frames: F094, F095, F096.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Quiet status line inside a card ("I'll look that up.") | `.cb > p.ql8a` | spread: F094 | 404 x 24.2 | book 400 16.5px/24.25px italic | #6a6256 | none | none | 0px | none | 0px | I’ll look that up. |
| Bold | `p > b` | spread: F095 | 43.3 x 22 | book 700 16.5px/24.25px | #1a1712 | none | none | 0px | none | 0px | Partly. |
| Element .src8 | `.cb > div.src8` | spread: F095 | 424 x 67.7 | book 400 13.5px/18.23px | #6a6256 | none | top: 1px solid rgba(106,98,86,0.22) | 0px | none | 8px 0px 0px |  |
| Italic / icon | `div > i` | spread: F095 | 85.8 x 18 | book 400 13.5px/18.23px italic | #6a6256 | none | none | 0px | none | 0px | Scientific Reports |

### Note removed · undo

Frames: F085, F086, F087.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Italic / icon | `.ql8 > i` | spread: F085 | 73.5 x 19 | book 400 15px/21.75px italic | #b8b29f | none | none | 0px | none | 0px | note removed |
| Separator | `.ql8 > span.sep` | spread: F085 | 3 x 19 | book 400 15px/21.75px italic | #8d876f | none | none | 0px | none | 0px | · |
| Link of the quiet line | `.ql8 > a` | spread: F085 | 40.7 x 19 | book 400 15px/21.75px, tracking 1.8px, small caps | #d8cfb8 | none | none | 0px | none | 0px | undo |
| Strip that holds the quiet line at the foot of the margin reader | `.mr > div.mql8` | margin: F086 | 984 x 54 | ui 400 16px/normal | #eee7d0 | none + linear-gradient(rgba(228,221,205,0), #e4ddcd 40%) | none | 0px | none | 0px |  |
| Italic / icon | `.ql8 > i` | margin: F086 | 108 x 21 | book 400 16px/23.2px italic | #6a6256 | none | none | 0px | none | 0px | highlight removed |
| Separator | `.ql8 > span.sep` | margin: F086 | 3.2 x 21 | book 400 16px/23.2px italic | #6a6256 | none | none | 0px | none | 0px | · |
| Link of the quiet line | `.ql8 > a` | margin: F086 | 41.2 x 21 | book 400 16px/23.2px, tracking 1.92px, small caps | #1f4a5c | none | none | 0px | none | 0px | undo |
| Italic / icon | `.ql8 > i` | phone: F087 | 68.5 x 18 | book 400 14px/20.3px italic | #6a6256 | none | none | 0px | none | 0px | note removed |
| Separator | `.ql8 > span.sep` | phone: F087 | 2.8 x 18 | book 400 14px/20.3px italic | #6a6256 | none | none | 0px | none | 0px | · |
| Link of the quiet line | `.ql8 > a` | phone: F087 | 37.2 x 18 | book 400 14px/20.3px, tracking 1.68px, small caps | #1f4a5c | none | none | 0px | none | 0px | undo |

### Margin numbers and closed notes

Frames: F021, F018, F026, F082, F034, F319. AI number #9fb0b6, your number #a67c12. Same printed figures for both.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Margin number on the spread and phone | `.pg.L > div.mk` | spread: F021, F082; tablet flat: F034 | 30 x 13.5 | book 500 13.5px/13.5px | #9fb0b6 | none | none | 0px | none | 0px | 1 |
| Margin number on the spread and phone (mine) | `.pg.L > div.mk.mine` | spread: F021, F082; tablet flat: F034 | 30 x 13.5 | book 500 13.5px/13.5px | #a67c12 | none | none | 0px | none | 0px | 3 |
| Margin number on the spread and phone | `.pg.R > div.mk` | spread: F021; tablet flat: F034 | 30 x 13.5 | book 500 13.5px/13.5px | #9fb0b6 | none | none | 0px | none | 0px | 5 |
| Margin number on the spread and phone (mine) | `.pg.R > div.mk.mine` | spread: F021; tablet flat: F034 | 30 x 13.5 | book 500 13.5px/13.5px | #a67c12 | none | none | 0px | none | 0px | 6 |
| The note's number | `.mn > span.k` | margin: F018 | 16 x 17 | book 500 13px/normal, tracking 1.04px, uppercase | #9fb0b6 | none | none | 0px | none | 0px | 1 |
| The note's label ("explain", "your note") | `.mn > div.mlb` | margin: F018 | 284 x 16 | book 400 12px/normal, tracking 1.68px, small caps | #b0a796 | none | none | 0px | none | 0px | explain |
| The note's text | `.mn > div.tx` | margin: F018 | 284 x 21.7 | book 400 15.5px/21.7px | #a39b8b | none | none | 0px | none | 0px | Manhattan, given an old, slightly Dutch  |
| The note's number | `.mn.mine > span.k` | margin: F018 | 16 x 17 | book 500 13px/normal, tracking 1.04px, uppercase | #a67c12 | none | none | 0px | none | 0px | 2 |
| The note's label ("explain", "your note") | `.mn.mine > div.mlb` | margin: F018 | 284 x 16 | book 400 12px/normal, tracking 1.68px, small caps | #8a6a1f | none | none | 0px | none | 0px | your note |
| The note's text | `.mn.mine > div.tx` | margin: F018 | 284 x 46.2 | book 400 16.5px/23.1px italic | #2a251e | none | none | 0px | none | 0px | Everyone ends up at the edge, staring. S |
| Stack mark | `.pg.L > div.mk` and `.pg.L > div.mk.mine` in one place | spread: F082 | 30 x 13.5 | book 500 13.5px/13.5px | #9fb0b6 and #a67c12 | none | none | 0px | none | 0px | 1 and 2, one on the other. When two or more notes start on the same line, their numbers are drawn in the same box (x 98, y 494.75 in F082), each in its own colour, in order, the last on top. No other glyph marks the stack. A click on the box opens the chooser card of F082. A note that starts on the next line has its own box one line lower (number 3, y 524) |
| One sideways margin number (mine) | `.snums > div.snum.mine` | phone sideways: F026 | 22 x 22 | book 500 13px/13px | #a67c12 | none | none | 50% | none | 0px | 2 |
| One sideways margin number | `.snums > div.snum` | phone sideways: F026 | 22 x 22 | book 500 13px/13px | #9fb0b6 | none | none | 50% | none | 0px | 3 |
| Margin number on the spread and phone | `.pg.L > div.mk` | spread dark: F319 | 30 x 13.5 | book 500 13.5px/13.5px | #8f8b84 | none | none | 0px | none | 0px | 1 |
| Margin number on the spread and phone (mine) | `.pg.L > div.mk.mine` | spread dark: F319 | 30 x 13.5 | book 500 13.5px/13.5px | #c2bba9 | none | none | 0px | none | 0px | 3 |
| Margin number on the spread and phone | `.pg.R > div.mk` | spread dark: F319 | 30 x 13.5 | book 500 13.5px/13.5px | #8f8b84 | none | none | 0px | none | 0px | 5 |
| Margin number on the spread and phone (mine) | `.pg.R > div.mk.mine` | spread dark: F319 | 30 x 13.5 | book 500 13.5px/13.5px | #c2bba9 | none | none | 0px | none | 0px | 6 |

### Contents panel

Frames: F111, F112, F113, F114, F116. Read chapters: ink + check mark. Current chapter: accent number, percent, 2px bar.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Scrim behind a desktop panel | `.mr > div.scrimd` | margin: F111; margin dark: F114 | 1440 x 844 | ui 400 16px/normal | #eee7d0 | rgba(40,32,20,0.1) | none | 0px | none | 0px |  |
| Panel under the header (contents) (s-a) | `.mr > div.pan.s-a` | margin: F111 | 540 x 744 | book 400 16px/normal | #1a1712 | #f3efe6 | none | 0px 0px 16px 16px | rgba(30,24,14,0.22) 0px 22px 44px 0px | 0px |  |
| Switch row: contents  | `.clipa > div.cswitch` | margin: F111; spread: F112 | 540 x 48 | ui 400 15px/normal | #6a6256 | none | bottom: 1px solid rgba(32,26,19,0.13) | 0px | none | 0px 20px 0px 34px |  |
| The chosen item (edition pill, tab, theme, speed) | `.cswitch > span.on` | margin: F111; spread: F112 | 63.9 x 48 | ui 400 15px/48px | #1a1712 | none | none | 0px | #1a1712 0px -2px 0px 0px inset | 0px | Contents |
| Icon | `.tb-i.srch > svg` | margin: F111; spread: F112; phone: F113 | 20 x 20 | ui 400 15px/normal | #6a6256 | none | none | 0px | none | 0px |  |
| Icon | `.tb-i.x2 > svg` | margin: F111; spread: F112; phone: F113 | 20 x 20 | ui 400 15px/normal | #6a6256 | none | none | 0px | none | 0px |  |
| Front matter list | `.lin > div.fm` | margin: F111; spread: F112; phone: F113 | 472 x 77 | book 400 16px/normal | #1a1712 | none | bottom: 1px solid rgba(106,98,86,0.18) | 0px | none | 0px 0px 12px |  |
| Italic / icon | `.tt > i` | margin: F111; spread: F112 | 66.6 x 23 | book 400 18px/18px italic | #3c362d | none | none | 0px | none | 0px | Title page |
| Leader dots | `.row.fmr > span.ld` | margin: F111; spread: F112 | 342.9 x 1 | book 400 18px/18px | #1a1712 | none | bottom: 1px dotted rgba(106,98,86,0.5) | 0px | none | 0px |  |
| Roman folio of a front matter row | `.row.fmr > span.fo` | margin: F111; spread: F112 | 12.4 x 16.9 | book 400 16.92px/16.92px | #6a6256 | none | none | 0px | none | 0px | iii |
| Chapter number | `.row.read > span.no` | margin: F111; spread: F112 | 34 x 18 | book 400 18px/18px | #1a1712 | none | none | 0px | none | 0px | 1 |
| Chapter title | `.row.read > span.tt` | margin: F111; spread: F112 | 89 x 18 | book 400 18px/18px | #1a1712 | none | none | 0px | none | 0px | Loomings |
| Check mark of a read chapter | `.tt > span.ck8` | margin: F111; spread: F112; phone: F113 | 11.1 x 15 | ui 500 12.5px/normal | #7d8a72 | none | none | 0px | none | 0px | ✓ |
| Percent read | `.mkg > svg.pm` | margin: F111; spread: F112; margin dark: F114 | 20 x 9 | book 400 18px/18px | #a67c12 | none | none | 0px | none | 0px |  |
| Leader dots | `.row.read > span.ld` | margin: F111; spread: F112 | 296.9 x 1 | book 400 18px/18px | #1a1712 | none | bottom: 1px dotted rgba(106,98,86,0.25) | 0px | none | 0px |  |
| Roman folio of a front matter row | `.row.read > span.fo` | margin: F111; spread: F112; margin dark: F114 | 8.1 x 16.9 | book 400 16.92px/16.92px | #a39b8b | none | none | 0px | none | 0px | 1 |
| Chapter number | `.row.cur > span.no` | margin: F111; spread: F112 | 34 x 18 | book 400 18px/18px | #1f4a5c | none | none | 0px | none | 0px | 4 |
| Chapter title | `.row.cur > span.tt` | margin: F111; spread: F112 | 124 x 18 | book 400 18px/18px | #1a1712 | none | none | 0px | none | 0px | The Counterpane |
| Leader dots | `.row.cur > span.ld` | margin: F111; spread: F112 | 270.9 x 1 | book 400 18px/18px | #1a1712 | none | bottom: 1px dotted rgba(106,98,86,0.5) | 0px | none | 0px |  |
| Bold | `.fo > b` | margin: F111; spread: F112 | 27.1 x 22 | book 500 16.92px/16.92px italic | #1f4a5c | none | none | 0px | none | 0px | 34% |
| Progress bar under the current row | `.row.cur > span.bar` | margin: F111; spread: F112 | 438 x 1.5 | book 400 18px/18px | #1a1712 | rgba(31,74,92,0.13) | none | 0px | none | 0px |  |
| Italic / icon | `.bar > i` | margin: F111; spread: F112 | 148.9 x 1.5 | book 400 18px/18px italic | #1a1712 | #1f4a5c | none | 0px | none | 0px |  |
| Chapter number | `.row > span.no` | margin: F111; spread: F112 | 34 x 18 | book 400 18px/18px | #6a6256 | none | none | 0px | none | 0px | 5 |
| Chapter title | `.row > span.tt` | margin: F111; spread: F112 | 63.2 x 18 | book 400 18px/18px | #1a1712 | none | none | 0px | none | 0px | Breakfast |
| Leader dots | `.row > span.ld` | margin: F111; spread: F112 | 342.6 x 1 | book 400 18px/18px | #1a1712 | none | bottom: 1px dotted rgba(106,98,86,0.5) | 0px | none | 0px |  |
| Roman folio of a front matter row | `.row > span.fo` | margin: F111; spread: F112 | 16.2 x 16.9 | book 400 16.92px/16.92px | #6a6256 | none | none | 0px | none | 0px | 49 |
| Scrim behind a desktop panel (dark) | `.cv > div.scrimd.dark` | spread: F112 | 1440 x 844 | ui 400 16px/normal | #eee7d0 | rgba(0,0,0,0.28) | none | 0px | none | 0px |  |
| Panel under the header (contents) (s-a) | `.cv > div.pan.s-a` | spread: F112 | 540 x 744 | book 400 16px/normal | #1a1712 | #f3efe6 | none | 0px 0px 16px 16px | rgba(30,24,14,0.22) 0px 22px 44px 0px | 0px |  |
| Phone panel that drops from the chapter pill (r5p full) | `.ph > div.pdrop.r5p.full` | phone: F113 | 390 x 752 | book 400 16px/normal | #1a1712 | #ede8dc | none | 0px | rgba(32,26,19,0.13) 0px -1px 0px 0px | 0px |  |
| Switch row: contents  | `.pdrop.r5p.full > div.cswitch` | phone: F113 | 390 x 46 | ui 400 15px/normal | #6a6256 | none | bottom: 1px solid rgba(32,26,19,0.13) | 0px | none | 0px 12px 0px 22px |  |
| The chosen item (edition pill, tab, theme, speed) | `.cswitch > span.on` | phone: F113 | 63.9 x 46 | ui 400 15px/46px | #1a1712 | none | none | 0px | #1a1712 0px -2px 0px 0px inset | 0px | Contents |
| Italic / icon | `.tt > i` | phone: F113 | 64.8 x 23 | book 400 17.5px/17.5px italic | #3c362d | none | none | 0px | none | 0px | Title page |
| Leader dots | `.row.fmr > span.ld` | phone: F113 | 227.2 x 1 | book 400 17.5px/17.5px | #1a1712 | none | bottom: 1px dotted rgba(106,98,86,0.5) | 0px | none | 0px |  |
| Roman folio of a front matter row | `.row.fmr > span.fo` | phone: F113 | 4 x 16.4 | book 400 16.45px/16.45px | #6a6256 | none | none | 0px | none | 0px | i |
| Chapter number | `.row.read > span.no` | phone: F113 | 34 x 17.5 | book 400 17.5px/17.5px | #1a1712 | none | none | 0px | none | 0px | 1 |
| Chapter title | `.row.read > span.tt` | phone: F113 | 87 x 18 | book 400 17.5px/17.5px | #1a1712 | none | none | 0px | none | 0px | Loomings |
| Percent read | `.mkg > svg.pm` | phone: F113; phone dark: F116 | 20 x 9 | book 400 17.5px/17.5px | #a67c12 | none | none | 0px | none | 0px |  |
| Leader dots | `.row.read > span.ld` | phone: F113 | 173.1 x 1 | book 400 17.5px/17.5px | #1a1712 | none | bottom: 1px dotted rgba(106,98,86,0.25) | 0px | none | 0px |  |
| Roman folio of a front matter row | `.row.read > span.fo` | phone: F113; phone dark: F116 | 7.9 x 16.4 | book 400 16.45px/16.45px | #a39b8b | none | none | 0px | none | 0px | 1 |
| Chapter number | `.row.cur > span.no` | phone: F113 | 34 x 17.5 | book 400 17.5px/17.5px | #1f4a5c | none | none | 0px | none | 0px | 4 |
| Chapter title | `.row.cur > span.tt` | phone: F113 | 120.6 x 17.5 | book 400 17.5px/17.5px | #1a1712 | none | none | 0px | none | 0px | The Counterpane |
| Leader dots | `.row.cur > span.ld` | phone: F113 | 149.1 x 1 | book 400 17.5px/17.5px | #1a1712 | none | bottom: 1px dotted rgba(106,98,86,0.5) | 0px | none | 0px |  |
| Bold | `.fo > b` | phone: F113 | 26.4 x 22 | book 500 16.45px/16.45px italic | #1f4a5c | none | none | 0px | none | 0px | 34% |
| Progress bar under the current row | `.row.cur > span.bar` | phone: F113 | 312 x 1.5 | book 400 17.5px/17.5px | #1a1712 | rgba(31,74,92,0.13) | none | 0px | none | 0px |  |
| Italic / icon | `.bar > i` | phone: F113 | 106.1 x 1.5 | book 400 17.5px/17.5px italic | #1a1712 | #1f4a5c | none | 0px | none | 0px |  |
| Chapter number | `.row > span.no` | phone: F113 | 34 x 17.5 | book 400 17.5px/17.5px | #6a6256 | none | none | 0px | none | 0px | 5 |
| Chapter title | `.row > span.tt` | phone: F113 | 61.4 x 17.5 | book 400 17.5px/17.5px | #1a1712 | none | none | 0px | none | 0px | Breakfast |
| Leader dots | `.row > span.ld` | phone: F113 | 210.9 x 1 | book 400 17.5px/17.5px | #1a1712 | none | bottom: 1px dotted rgba(106,98,86,0.5) | 0px | none | 0px |  |
| Roman folio of a front matter row | `.row > span.fo` | phone: F113 | 23.7 x 16.4 | book 400 16.45px/16.45px | #6a6256 | none | none | 0px | none | 0px | 102 |
| Panel under the header (contents) (s-a) | `.mr > div.pan.s-a` | margin dark: F114 | 540 x 744 | book 400 16px/normal | #cfcac0 | #26282b | none | 0px 0px 16px 16px | rgba(30,24,14,0.22) 0px 22px 44px 0px | 0px |  |
| Switch row: contents  | `.clipa > div.cswitch` | margin dark: F114 | 540 x 48 | ui 400 15px/normal | #9c9890 | none | bottom: 1px solid rgba(255,255,255,0.08) | 0px | none | 0px 20px 0px 34px |  |
| The chosen item (edition pill, tab, theme, speed) | `.cswitch > span.on` | margin dark: F114 | 63.9 x 48 | ui 400 15px/48px | #cfcac0 | none | none | 0px | #cfcac0 0px -2px 0px 0px inset | 0px | Contents |
| Icon | `.tb-i.srch > svg` | margin dark: F114; phone dark: F116 | 20 x 20 | ui 400 15px/normal | #9c9890 | none | none | 0px | none | 0px |  |
| Icon | `.tb-i.x2 > svg` | margin dark: F114; phone dark: F116 | 20 x 20 | ui 400 15px/normal | #9c9890 | none | none | 0px | none | 0px |  |
| Front matter list | `.lin > div.fm` | margin dark: F114; phone dark: F116 | 472 x 77 | book 400 16px/normal | #cfcac0 | none | bottom: 1px solid rgba(106,98,86,0.18) | 0px | none | 0px 0px 12px |  |
| Italic / icon | `.tt > i` | margin dark: F114 | 66.6 x 23 | book 400 18px/18px italic | #cfcac0 opacity 0.8 | none | none | 0px | none | 0px | Title page |
| Leader dots | `.row.fmr > span.ld` | margin dark: F114 | 342.9 x 1 | book 400 18px/18px | #cfcac0 | none | bottom: 1px dotted rgba(106,98,86,0.5) | 0px | none | 0px |  |
| Roman folio of a front matter row | `.row.fmr > span.fo` | margin dark: F114 | 12.4 x 16.9 | book 400 16.92px/16.92px | #cfcac0 opacity 0.8 | none | none | 0px | none | 0px | iii |
| Chapter number | `.row.read > span.no` | margin dark: F114 | 34 x 18 | book 400 18px/18px | #cfcac0 | none | none | 0px | none | 0px | 1 |
| Chapter title | `.row.read > span.tt` | margin dark: F114 | 89 x 18 | book 400 18px/18px | #cfcac0 | none | none | 0px | none | 0px | Loomings |
| Check mark of a read chapter | `.tt > span.ck8` | margin dark: F114; phone dark: F116 | 11.1 x 15 | ui 500 12.5px/normal | #a19d95 | none | none | 0px | none | 0px | ✓ |
| Leader dots | `.row.read > span.ld` | margin dark: F114 | 296.9 x 1 | book 400 18px/18px | #cfcac0 | none | bottom: 1px dotted rgba(106,98,86,0.25) | 0px | none | 0px |  |
| Chapter number | `.row.cur > span.no` | margin dark: F114 | 34 x 18 | book 400 18px/18px | #b3aea4 | none | none | 0px | none | 0px | 4 |
| Chapter title | `.row.cur > span.tt` | margin dark: F114 | 124 x 18 | book 400 18px/18px | #cfcac0 | none | none | 0px | none | 0px | The Counterpane |
| Leader dots | `.row.cur > span.ld` | margin dark: F114 | 270.9 x 1 | book 400 18px/18px | #cfcac0 | none | bottom: 1px dotted rgba(106,98,86,0.5) | 0px | none | 0px |  |
| Bold | `.fo > b` | margin dark: F114 | 27.1 x 22 | book 500 16.92px/16.92px italic | #b3aea4 | none | none | 0px | none | 0px | 34% |
| Progress bar under the current row | `.row.cur > span.bar` | margin dark: F114 | 438 x 1.5 | book 400 18px/18px | #cfcac0 | rgba(31,74,92,0.13) | none | 0px | none | 0px |  |
| Italic / icon | `.bar > i` | margin dark: F114 | 148.9 x 1.5 | book 400 18px/18px italic | #cfcac0 | #b3aea4 | none | 0px | none | 0px |  |
| Chapter number | `.row > span.no` | margin dark: F114 | 34 x 18 | book 400 18px/18px | #9c9890 | none | none | 0px | none | 0px | 5 |
| Chapter title | `.row > span.tt` | margin dark: F114 | 63.2 x 18 | book 400 18px/18px | #cfcac0 | none | none | 0px | none | 0px | Breakfast |
| Leader dots | `.row > span.ld` | margin dark: F114 | 342.6 x 1 | book 400 18px/18px | #cfcac0 | none | bottom: 1px dotted rgba(106,98,86,0.5) | 0px | none | 0px |  |
| Roman folio of a front matter row | `.row > span.fo` | margin dark: F114 | 16.2 x 16.9 | book 400 16.92px/16.92px | #9c9890 | none | none | 0px | none | 0px | 49 |
| Phone panel that drops from the chapter pill (r5p full) | `.ph > div.pdrop.r5p.full` | phone dark: F116 | 390 x 752 | book 400 16px/normal | #cfcac0 | #1e1f22 | none | 0px | rgba(255,255,255,0.08) 0px -1px 0px 0px | 0px |  |
| Switch row: contents  | `.pdrop.r5p.full > div.cswitch` | phone dark: F116 | 390 x 46 | ui 400 15px/normal | #9c9890 | none | bottom: 1px solid rgba(255,255,255,0.08) | 0px | none | 0px 12px 0px 22px |  |
| The chosen item (edition pill, tab, theme, speed) | `.cswitch > span.on` | phone dark: F116 | 63.9 x 46 | ui 400 15px/46px | #cfcac0 | none | none | 0px | #cfcac0 0px -2px 0px 0px inset | 0px | Contents |
| Italic / icon | `.tt > i` | phone dark: F116 | 64.8 x 23 | book 400 17.5px/17.5px italic | #cfcac0 opacity 0.8 | none | none | 0px | none | 0px | Title page |
| Leader dots | `.row.fmr > span.ld` | phone dark: F116 | 227.2 x 1 | book 400 17.5px/17.5px | #cfcac0 | none | bottom: 1px dotted rgba(106,98,86,0.5) | 0px | none | 0px |  |
| Roman folio of a front matter row | `.row.fmr > span.fo` | phone dark: F116 | 4 x 16.4 | book 400 16.45px/16.45px | #cfcac0 opacity 0.8 | none | none | 0px | none | 0px | i |
| Chapter number | `.row.read > span.no` | phone dark: F116 | 34 x 17.5 | book 400 17.5px/17.5px | #cfcac0 | none | none | 0px | none | 0px | 1 |
| Chapter title | `.row.read > span.tt` | phone dark: F116 | 87 x 18 | book 400 17.5px/17.5px | #cfcac0 | none | none | 0px | none | 0px | Loomings |
| Leader dots | `.row.read > span.ld` | phone dark: F116 | 173.1 x 1 | book 400 17.5px/17.5px | #cfcac0 | none | bottom: 1px dotted rgba(106,98,86,0.25) | 0px | none | 0px |  |
| Chapter number | `.row.cur > span.no` | phone dark: F116 | 34 x 17.5 | book 400 17.5px/17.5px | #b3aea4 | none | none | 0px | none | 0px | 4 |
| Chapter title | `.row.cur > span.tt` | phone dark: F116 | 120.6 x 17.5 | book 400 17.5px/17.5px | #cfcac0 | none | none | 0px | none | 0px | The Counterpane |
| Leader dots | `.row.cur > span.ld` | phone dark: F116 | 149.1 x 1 | book 400 17.5px/17.5px | #cfcac0 | none | bottom: 1px dotted rgba(106,98,86,0.5) | 0px | none | 0px |  |
| Bold | `.fo > b` | phone dark: F116 | 26.4 x 22 | book 500 16.45px/16.45px italic | #b3aea4 | none | none | 0px | none | 0px | 34% |
| Progress bar under the current row | `.row.cur > span.bar` | phone dark: F116 | 312 x 1.5 | book 400 17.5px/17.5px | #cfcac0 | rgba(31,74,92,0.13) | none | 0px | none | 0px |  |
| Italic / icon | `.bar > i` | phone dark: F116 | 106.1 x 1.5 | book 400 17.5px/17.5px italic | #cfcac0 | #b3aea4 | none | 0px | none | 0px |  |
| Chapter number | `.row > span.no` | phone dark: F116 | 34 x 17.5 | book 400 17.5px/17.5px | #9c9890 | none | none | 0px | none | 0px | 5 |
| Chapter title | `.row > span.tt` | phone dark: F116 | 61.4 x 17.5 | book 400 17.5px/17.5px | #cfcac0 | none | none | 0px | none | 0px | Breakfast |
| Leader dots | `.row > span.ld` | phone dark: F116 | 210.9 x 1 | book 400 17.5px/17.5px | #cfcac0 | none | bottom: 1px dotted rgba(106,98,86,0.5) | 0px | none | 0px |  |
| Roman folio of a front matter row | `.row > span.fo` | phone dark: F116 | 23.7 x 16.4 | book 400 16.45px/16.45px | #9c9890 | none | none | 0px | none | 0px | 102 |

### Contents panel: the Bible

Frames: F118, F119, F120, F121, F124, F126.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Breadcrumb (Bible) | `.clipa > div.crumb` | margin: F118, F119, F120, F121 | 560 x 42 | ui 400 14.5px/42px | #1a1712 | none | bottom: 1px solid rgba(32,26,19,0.13) | 0px | none | 0px 24px 0px 34px |  |
| Current row / current crumb | `.crumb > span.cur` | margin: F118, F119, F120, F121 | 33.8 x 42 | ui 400 14.5px/42px | #1a1712 | none | none | 0px | none | 0px | Bible |
| "your place" link | `.crumb > span.place` | margin: F118, F119 | 156.5 x 16 | ui 400 13.5px/normal | #6a6256 | none | none | 0px | none | 0px | your place ·  ↩ |
| Bold | `.place > b` | margin: F118, F119; phone: F124 | 58.8 x 16 | ui 400 13.5px/normal | #6a6256 | none | none | 0px | none | 0px | Psalm 23 |
| Testament head | `.lin > div.thead` | margin: F118; phone: F124 | 492 x 19 | book 400 13.5px/normal, tracking 2.97px, uppercase | #6a6256 | none | none | 0px | none | 0px | Old Testament |
| Group name | `.grow > span.gn` | margin: F118 | 112.1 x 20.3 | book 400 18.5px/20.35px | #1a1712 | none | none | 0px | none | 0px | The Pentateuch |
| Percent read | `.mkg > svg.pm` | margin: F118, F119 | 20 x 9 | book 400 18.5px/20.35px | #a67c12 | none | none | 0px | none | 0px |  |
| Element .gr | `.grow > span.gr` | margin: F118 | 252.3 x 19 | book 400 15px/normal italic | #6a6256 | none | none | 0px | none | 0px | Genesis – Deuteronomy |
| Group progress | `.grow > span.gp` | margin: F118; phone: F124 | 71.8 x 19 | book 400 15px/normal italic | #6a6256 | none | none | 0px | none | 0px 0px 0px 12px | 1 of 5 read |
| Chevron | `.grow > span.chev` | margin: F118; phone: F124 | 5.8 x 19 | ui 400 15px/normal | #6a6256 opacity 0.7 | none | none | 0px | none | 0px | › |
| Group name | `.grow.cur > span.gn` | margin: F118 | 127.1 x 20.3 | book 400 18.5px/20.35px | #1a1712 | none | none | 0px | none | 0px | Wisdom & Poetry |
| Element .gr | `.grow.cur > span.gr` | margin: F118 | 243.9 x 19 | book 400 15px/normal italic | #6a6256 | none | none | 0px | none | 0px | Job – Song of Solomon |
| Bold | `.gp > b` | margin: F118, F119; phone: F124 | 53.2 x 19 | book 500 15px/normal italic | #1f4a5c | none | none | 0px | none | 0px | Psalm 23 |
| Chevron | `.grow.cur > span.chev` | margin: F118; phone: F124 | 5.8 x 19 | ui 400 15px/normal | #6a6256 opacity 0.7 | none | none | 0px | none | 0px | › |
| Breadcrumb link | `.crumb > span.lk` | margin: F119, F120, F121; phone: F126 | 30.3 x 16 | ui 400 13px/normal | #6a6256 | none | none | 0px | none | 0px | Bible |
| Italic / icon | `.crumb > i` | margin: F119, F120, F121 | 5.6 x 42 | ui 400 14.5px/42px | #6a6256 opacity 0.6 | none | none | 0px | none | 0px | › |
| Bible book name | `.brow.read > span.bn` | margin: F119 | 25 x 20.3 | book 400 18.5px/20.35px | #1a1712 | none | none | 0px | none | 0px | Job |
| Leader dots | `.brow.read > span.ld` | margin: F119 | 369.3 x 1 | book 400 18.5px/20.35px | #1a1712 | none | bottom: 1px dotted rgba(106,98,86,0.4) | 0px | none | 0px |  |
| Group progress | `.brow.read > span.gp` | margin: F119 | 37.9 x 19 | book 400 15px/normal italic | #6a6256 | none | none | 0px | none | 0px 0px 0px 12px | read |
| Chevron | `.brow.read > span.chev` | margin: F119 | 5.8 x 19 | ui 400 15px/normal | #6a6256 opacity 0.7 | none | none | 0px | none | 0px | › |
| Bible book name | `.brow.cur > span.bn` | margin: F119 | 48.4 x 20.3 | book 400 18.5px/20.35px | #1a1712 | none | none | 0px | none | 0px | Psalms |
| Leader dots | `.brow.cur > span.ld` | margin: F119 | 318.6 x 1 | book 400 18.5px/20.35px | #1a1712 | none | bottom: 1px dotted rgba(106,98,86,0.4) | 0px | none | 0px |  |
| Chevron | `.brow.cur > span.chev` | margin: F119 | 5.8 x 19 | ui 400 15px/normal | #6a6256 opacity 0.7 | none | none | 0px | none | 0px | › |
| Progress bar under the current row | `.brow.cur > span.bar` | margin: F119 | 120 x 1.5 | book 400 18.5px/20.35px | #1a1712 | rgba(31,74,92,0.12) | none | 0px | none | 0px |  |
| Italic / icon | `.bar > i` | margin: F119 | 14.4 x 1.5 | book 400 18.5px/20.35px italic | #1a1712 | rgba(31,74,92,0.55) | none | 0px | none | 0px |  |
| Bible book name | `.brow > span.bn` | margin: F119 | 61.8 x 20.3 | book 400 18.5px/20.35px | #1a1712 | none | none | 0px | none | 0px | Proverbs |
| Leader dots | `.brow > span.ld` | margin: F119 | 284.2 x 1 | book 400 18.5px/20.35px | #1a1712 | none | bottom: 1px dotted rgba(106,98,86,0.4) | 0px | none | 0px |  |
| Group progress | `.brow > span.gp` | margin: F119 | 86.2 x 19 | book 400 15px/normal italic | #6a6256 | none | none | 0px | none | 0px 0px 0px 12px | 11 of 31 read |
| Chevron | `.brow > span.chev` | margin: F119 | 5.8 x 19 | ui 400 15px/normal | #6a6256 opacity 0.7 | none | none | 0px | none | 0px | › |
| Progress bar under the current row | `.brow > span.bar` | margin: F119 | 120 x 1.5 | book 400 18.5px/20.35px | #1a1712 | rgba(31,74,92,0.12) | none | 0px | none | 0px |  |
| Next group link | `.lin > div.nextg` | margin: F119 | 492 x 36 | book 400 16px/normal | #6a6256 | none | top: 1px solid rgba(32,26,19,0.13) | 0px | none | 14px 0px 0px |  |
| Italic / icon | `.nextg > i` | margin: F119 | 85.7 x 19 | book 400 14.5px/normal italic | #6a6256 | none | none | 0px | none | 0px | Isaiah – Daniel |
| Chevron | `.nextg > span.chev` | margin: F119 | 5.8 x 19 | ui 400 15px/normal | #6a6256 opacity 0.7 | none | none | 0px | none | 0px | › |
| Bible book head in contents | `.clipa > div.bhead` | margin: F120, F121 | 560 x 52 | book 400 16px/normal | #1a1712 | none | bottom: 1px solid rgba(32,26,19,0.13) | 0px | none | 0px 24px 0px 34px |  |
| Book title in spaced capitals | `.bhead > span.bt` | margin: F120, F121 | 59.2 x 29 | book 500 22px/normal | #1a1712 | none | none | 0px | none | 0px | Psalms |
| Book summary line ("150 psalms  | `.bhead > span.bs` | margin: F120, F121 | 115 x 19 | book 400 15px/normal italic | #6a6256 | none | none | 0px | none | 0px | 150 psalms · 18 read |
| "other books" switch | `.bhead > span.bsw` | margin: F120, F121; phone: F126 | 89.9 x 16 | ui 400 13.5px/normal | #6a6256 | none | none | 0px | none | 0px | other books ∨ |
| Chapter number | `.crow.read > span.no` | margin: F120, F121 | 42 x 36 | book 400 17.5px/36px | #1a1712 | none | none | 0px | none | 0px | 1 |
| Chapter title | `.crow.read > span.tt` | margin: F120, F121 | 138.8 x 36 | book 400 17.5px/36px | #1a1712 | none | none | 0px | none | 0px | Blessed is the man |
| Chapter number | `.crow > span.no` | margin: F120, F121 | 42 x 36 | book 400 17.5px/36px | #6a6256 | none | none | 0px | none | 0px | 9 |
| Chapter title | `.crow > span.tt` | margin: F120, F121 | 321.8 x 36 | book 400 17.5px/36px | #1a1712 | none | none | 0px | none | 0px | I will give thanks to the LORD with all  |
| Percent read | `.mkg > svg.pm` | margin: F120, F121 | 20 x 9 | book 400 17.5px/36px | #a67c12 | none | none | 0px | none | 0px |  |
| Chapter number | `.crow.cur > span.no` | margin: F120, F121 | 42 x 36 | book 500 17.5px/36px | #1f4a5c | none | none | 0px | none | 0px | 23 |
| Chapter title | `.crow.cur > span.tt` | margin: F120, F121 | 182.2 x 36 | book 400 17.5px/36px | #1a1712 | none | none | 0px | none | 0px | The LORD is my shepherd |
| Bold | `.fo > b` | margin: F120, F121 | 28.1 x 23 | book 500 17.5px/36px italic | #1f4a5c | none | none | 0px | none | 0px | 40% |
| Progress bar under the current row | `.crow.cur > span.bar` | margin: F120, F121 | 450 x 1.5 | book 400 17.5px/36px | #1a1712 | rgba(31,74,92,0.13) | none | 0px | none | 0px |  |
| Italic / icon | `.bar > i` | margin: F120, F121 | 180 x 1.5 | book 400 17.5px/36px italic | #1a1712 | #1f4a5c | none | 0px | none | 0px |  |
| Breadcrumb (Bible) | `.pdrop.r5p.full > div.crumb` | phone: F124, F126 | 390 x 38 | ui 400 13.5px/38px | #1a1712 | none | bottom: 1px solid rgba(32,26,19,0.13) | 0px | none | 0px 16px 0px 22px |  |
| Current row / current crumb | `.crumb > span.cur` | phone: F124, F126 | 31.5 x 38 | ui 400 13.5px/38px | #1a1712 | none | none | 0px | none | 0px | Bible |
| Group name | `.grow > span.gn` | phone: F124 | 106.1 x 19.2 | book 400 17.5px/19.25px | #1a1712 | none | none | 0px | none | 0px | The Pentateuch |
| Percent read | `.mkg > svg.pm` | phone: F124 | 20 x 9 | book 400 17.5px/19.25px | #a67c12 | none | none | 0px | none | 0px |  |
| Group name | `.grow.cur > span.gn` | phone: F124 | 120.3 x 19.2 | book 400 17.5px/19.25px | #1a1712 | none | none | 0px | none | 0px | Wisdom & Poetry |
| Italic / icon | `.crumb > i` | phone: F126 | 5.2 x 38 | ui 400 13.5px/38px | #6a6256 opacity 0.6 | none | none | 0px | none | 0px | › |
| Bible book head in contents | `.pdrop.r5p.full > div.bhead` | phone: F126 | 390 x 46 | book 400 16px/normal | #1a1712 | none | bottom: 1px solid rgba(32,26,19,0.13) | 0px | none | 0px 16px 0px 22px |  |
| Book title in spaced capitals | `.bhead > span.bt` | phone: F126 | 53.8 x 26 | book 500 20px/normal | #1a1712 | none | none | 0px | none | 0px | Psalms |
| Book summary line ("150 psalms  | `.bhead > span.bs` | phone: F126 | 107.3 x 18 | book 400 14px/normal italic | #6a6256 | none | none | 0px | none | 0px | 150 psalms · 18 read |
| Chapter number | `.crow.read > span.no` | phone: F126 | 34 x 34 | book 400 16.5px/34px | #1a1712 | none | none | 0px | none | 0px | 1 |
| Chapter title | `.crow.read > span.tt` | phone: F126 | 131.9 x 34 | book 400 16.5px/34px | #1a1712 | none | none | 0px | none | 0px | Blessed is the man |
| Chapter number | `.crow > span.no` | phone: F126 | 34 x 34 | book 400 16.5px/34px | #6a6256 | none | none | 0px | none | 0px | 9 |
| Chapter title | `.crow > span.tt` | phone: F126 | 302 x 34 | book 400 16.5px/34px | #1a1712 | none | none | 0px | none | 0px | I will give thanks to the LORD with all  |
| Percent read | `.mkg > svg.pm` | phone: F126 | 20 x 9 | book 400 16.5px/34px | #a67c12 | none | none | 0px | none | 0px |  |
| Chapter number | `.crow.cur > span.no` | phone: F126 | 34 x 34 | book 500 16.5px/34px | #1f4a5c | none | none | 0px | none | 0px | 23 |
| Chapter title | `.crow.cur > span.tt` | phone: F126 | 171.8 x 34 | book 400 16.5px/34px | #1a1712 | none | none | 0px | none | 0px | The LORD is my shepherd |
| Bold | `.fo > b` | phone: F126 | 26.5 x 22 | book 500 16.5px/34px italic | #1f4a5c | none | none | 0px | none | 0px | 40% |
| Progress bar under the current row | `.crow.cur > span.bar` | phone: F126 | 312 x 1.5 | book 400 16.5px/34px | #1a1712 | rgba(31,74,92,0.13) | none | 0px | none | 0px |  |
| Italic / icon | `.bar > i` | phone: F126 | 124.8 x 1.5 | book 400 16.5px/34px italic | #1a1712 | #1f4a5c | none | 0px | none | 0px |  |

Where the list stands when contents opens (`../spec/INTERACTION.md` R-203). Measured on the reference pages; the offset is how far the list is scrolled.

| Value | Desktop and tablets | Phone |
|---|---|---|
| Padding above the first row | 12px | 12px |
| Height of a chapter row in a biblical book | 36px | 34px |
| The current row is | the sixth row from the top | the eighth row from the top |
| Offset for current row n (the first row is n = 1) | (n − 6) × 36px, never under 0 | (n − 8) × 34px, never under 0 |
| Paper under the last row when the list stands at its end | 50px | 134px |
| Largest offset | 12px + rows × 36px + 50px − the list's height | 12px + rows × 34px + 134px − the list's height |
| The list's height at the frames' window | 602px (y 198 to 800) | 622px (y 222 to 844) |

| Frame | Rows, current row | Offset by the rule | Offset in the reference page |
|---|---|---|---|
| F120, F122 | 150, row 23 | 17 × 36 = 612px | 612px |
| F121, F123 | 31, row 28 | 22 × 36 = 792px, but the end comes first: 12 + 31 × 36 + 50 − 602 = 576px | 576px |
| F126 | 150, row 23 | 15 × 34 = 510px | 510px |
| F127 | 31, row 28 | 20 × 34 = 680px, but the end comes first: 12 + 31 × 34 + 134 − 622 = 578px | 578px |
| F111–F116 (Moby-Dick, chapter 4) | Title page, Introduction and chapters 1–3 stand above the current row: it is the sixth row | 0px | 0px |

### Contents panel: search

Frames: F128, F129, F130, F131, F132, F313, F314. F313/F314 = no matches.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Search result row | `.clipa > div.cswitch.srow` | margin: F128, F131, F132, F313; spread: F129 | 540 x 48 | ui 400 15px/normal | #6a6256 | none | bottom: 1px solid rgba(32,26,19,0.13) | 0px | none | 0px 20px 0px 24px |  |
| Back arrow left of the search field | `.cswitch.srow > span.bk8` | margin: F128, F131, F132, F313; spread: F129 | 16.2 x 48 | ui 400 17px/48px | #6a6256 | none | none | 0px | none | 0px | ← |
| Icon | `.tb-field > svg` | margin: F128, F131, F132, F313; spread: F129 | 19 x 19 | book 400 18px/48px italic | #6a6256 | none | none | 0px | none | 0px |  |
| Typed text | `.tb-field > span.typed` | margin: F128, F131, F132, F313; spread: F129 | 42.6 x 48 | book 400 18px/48px | #1a1712 | none | none | 0px | none | 0px | whale |
| Text caret | `.typed > i.caret` | margin: F128, F131, F132, F313; spread: F129 | 1.5 x 19 | book 400 18px/48px italic | #1a1712 | #1a1712 | none | 0px | none | 0px |  |
| The chosen item (edition pill, tab, theme, speed) | `.scope > span.on` | margin: F128, F131, F132, F313; spread: F129; phone: F130, F314 | 28.1 x 23 | book 400 14px/normal, tracking 2.24px, small caps | #1a1712 | none | none | 0px | #1f4a5c 0px -1.5px 0px 0px inset | 0px 0px 5px | All |
| Search result group head | `.lin > div.shd` | margin: F128, F132; spread: F129; phone: F130 | 472 x 19 | book 400 13px/normal, tracking 2.86px, uppercase | #6a6256 | none | none | 0px | none | 0px | Chapter titles |
| The More list | `.lin > div.smore` | margin: F128; spread: F129; phone: F130 | 438 x 18 | book 400 13.5px/normal, tracking 2.16px, small caps | #6a6256 | none | none | 0px | none | 0px | 10 more chapters |
| One search hit | `.lin > div.shit` | margin: F128, F132; spread: F129; phone: F130 | 472 x 81.5 | book 400 16px/normal | #1a1712 | none | bottom: 1px solid rgba(32,26,19,0.13) | 0px | none | 9px 0px |  |
| Where the hit is | `.shit > div.shw` | margin: F128; spread: F129; phone: F130 | 472 x 17 | book 400 13px/normal, tracking 1.82px, small caps | #6a6256 | none | none | 0px | none | 0px | Chapter 1 · Loomings |
| Subtitle | `.shit > div.st` | margin: F128; spread: F129 | 472 x 45.5 | book 400 16.5px/22.77px | #1a1712 | none | none | 0px | none | 0px | Chief among these motives was the overwh |
| The More list (c) | `.lin > div.smore.c` | margin: F128; spread: F129; phone: F130 | 472 x 18 | book 400 13.5px/normal, tracking 2.16px, small caps | #1f4a5c | none | none | 0px | none | 0px | show more · 773 remaining |
| Search result row | `.pdrop.r5p.full > div.cswitch.srow` | phone: F130, F314 | 390 x 46 | ui 400 15px/normal | #6a6256 | none | bottom: 1px solid rgba(32,26,19,0.13) | 0px | none | 0px 12px 0px 18px |  |
| Back arrow left of the search field | `.cswitch.srow > span.bk8` | phone: F130, F314 | 16.2 x 46 | ui 400 17px/46px | #6a6256 | none | none | 0px | none | 0px | ← |
| Icon | `.tb-field > svg` | phone: F130, F314 | 19 x 19 | book 400 16.5px/46px italic | #6a6256 | none | none | 0px | none | 0px |  |
| Typed text | `.tb-field > span.typed` | phone: F130, F314 | 42.6 x 46 | book 400 18px/46px | #1a1712 | none | none | 0px | none | 0px | whale |
| Text caret | `.typed > i.caret` | phone: F130, F314 | 1.5 x 19 | book 400 18px/46px italic | #1a1712 | #1a1712 | none | 0px | none | 0px |  |
| Subtitle | `.shit > div.st` | phone: F130 | 346 x 64.1 | book 400 15.5px/21.39px | #1a1712 | none | none | 0px | none | 0px | Chief among these motives was the overwh |
| Italic / icon | `.ql8c > i` | margin: F131, F313; phone: F314 | 425.2 x 21 | book 400 16px/23.2px italic | #6a6256 | none | none | 0px | none | 0px | Showing conversations saved on this devi |
| Page link of an entry | `.lin > div.crow.go` | margin: F132 | 516 x 36 | book 400 17.5px/36px | #1a1712 | rgba(31,74,92,0.07) | none | 8px | none | 0px 12px |  |
| Chapter number | `.crow.go > span.no` | margin: F132 | 42 x 36 | book 400 17.5px/36px | #6a6256 | none | none | 0px | none | 0px | 28 |
| Chapter title | `.crow.go > span.tt` | margin: F132 | 354.6 x 36 | book 400 17.5px/36px | #1a1712 | none | none | 0px | none | 0px | — The wicked flee when no one pursues |
| Bold | `.tt > b` | margin: F132 | 81.8 x 23 | book 500 17.5px/36px | #1f4a5c | none | none | 0px | none | 0px | Proverbs 28 |
| Roman folio of a front matter row | `.crow.go > span.fo` | margin: F132 | 27.3 x 36 | book 400 17.5px/36px | #6a6256 | none | none | 0px | none | 0px 0px 0px 10px | ↵ |
| Verse hit | `.shit > div.st.vs2` | margin: F132 | 492 x 22.8 | book 400 16.5px/22.77px | #1a1712 | none | none | 0px | none | 0px | ¹ The wicked flee when no one pursues, b |
| Breadcrumb in search results | `.lin > div.crumbs2` | margin: F132 | 492 x 18 | book 400 14px/normal italic | #6a6256 | none | none | 0px | none | 0px | Proverbs · Wisdom & Poetry · Old Testame |
| Link | `.ql8c > a` | margin: F313; phone: F314 | 139.4 x 19 | book 400 15px/21.75px, tracking 1.8px, small caps | #1f4a5c | none | none | 0px | none | 0px | search for whale |
| Quiet line inside a list row | `.lin > div.ql8c` | phone: F314 | 338 x 23.2 | book 400 16px/23.2px italic | #6a6256 | none | none | 0px | none | 0px | · |

### Contents panel: notes & highlights

Frames: F134, F135, F136, F137, F139, F311, F312. F311/F312 = nothing saved yet.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| The chosen item (edition pill, tab, theme, speed) | `.nhtabs > span.on` | margin: F134, F137, F139, F311; spread: F135 | 16.4 x 22 | ui 400 14px/normal | #1a1712 | none | none | 0px | #1a1712 0px -1.5px 0px 0px inset | 0px 0px 5px | All |
| Copy all / Download | `.nhtabs > span.nhact` | margin: F134, F137, F139, F311; spread: F135; phone: F136, F312 | 132.8 x 21 | ui 400 13.5px/normal | #6a6256 | none | none | 0px | none | 0px 0px 5px | Copy allDownload |
| Italic / icon | `.nhact > i` | margin: F134, F137, F139, F311; spread: F135; phone: F136, F312 | 3.9 x 16 | ui 400 13.5px/normal | #6a6256 | none | none | 0px | none | 0px | · |
| Chapter number | `.nhh > span.no` | margin: F134, F137; spread: F135; phone: F136 | 30 x 22 | book 400 17px/normal | #6a6256 | none | none | 0px | none | 0px | 1 |
| Italic / icon | `.nhh > i` | margin: F134, F137; spread: F135; phone: F136 | 61.7 x 22 | book 400 17px/normal italic | #1a1712 | none | none | 0px | none | 0px | Loomings |
| Count | `.nhh > span.cnt` | margin: F134, F137; spread: F135; phone: F136 | 8.4 x 16 | ui 400 13px/normal | #6a6256 | none | none | 0px | none | 0px | 4 |
| One entry | `.lin > div.nhi` | margin: F134, F137; spread: F135 | 472 x 62.4 | book 400 16px/normal | #1a1712 | none | bottom: 1px solid rgba(32,26,19,0.13) | 0px | none | 8px 64px 8px 30px |  |
| Marker stroke under a quoted passage | `.nq > span.mkr` | margin: F134, F137; spread: F135; phone: F136 | 346.7 x 43.7 | book 400 16px/22.72px | #1a1712 | none + linear-gradient(176deg, rgba(214,172,96,0) 0px, rgba(214,172,96,0) 14%, rgba(214,172,96,0.2) 18%, rgba(214,172,96,0) 24%), linear-gradient(100d | none | 2px 7px 3px 8px / 5px 3px 7px 4px | none | 0px 3px | There now is your insular city of the Ma |
| Page link of an entry | `.nhi > span.go` | margin: F134, F137; spread: F135; phone: F136 | 19 x 18 | book 400 13.5px/normal | #6a6256 | none | none | 0px | none | 0px | p. 2 |
| Icon | `.del > svg` | margin: F134, F137; spread: F135; phone: F136 | 17 x 17 | book 400 16px/normal | #b0a796 | none | none | 0px | none | 0px |  |
| Note text of an entry (mine) | `.nhi > div.nn.mine` | margin: F134, F137; spread: F135; phone: F136 | 378 x 43.4 | book 400 15.5px/21.7px italic | #2a251e | none | none | 0px | #c9a64a 2px 0px 0px 0px inset | 0px 0px 0px 10px | He makes running away to sea sound like  |
| The primer line under the chapter name ("⁂ primer  | `.nhi > div.nn.ai` | margin: F134; spread: F135; phone: F136 | 378 x 42 | book 400 15px/21px | #6a6256 | none | none | 0px | none | 0px | Explain · The stuff of indoor walls: peo |
| The ⁂ sign | `.nn.ai > span.ast` | margin: F134; spread: F135; phone: F136 | 10.9 x 19 | book 400 15px/21px | #1f4a5c | none | none | 0px | none | 0px | ⁂ |
| Marker stroke under a quoted passage | `.nq > span.mkr` | margin: F134; spread: F135; phone: F136 | 256.5 x 21 | book 400 16px/22.72px | #1a1712 | none + linear-gradient(176deg, rgba(159,192,224,0) 0px, rgba(159,192,224,0) 14%, rgba(159,192,224,0.2) 18%, rgba(159,192,224,0) 24%), linear-gradient( | none | 2px 7px 3px 8px / 5px 3px 7px 4px | none | 0px 3px | meditation and water are wedded for ever |
| Marker stroke under a quoted passage | `.nq > span.mkr` | margin: F134; spread: F135; phone: F136 | 380.1 x 43.7 | book 400 16px/22.72px | #1a1712 | none + linear-gradient(176deg, rgba(231,160,166,0) 0px, rgba(231,160,166,0) 14%, rgba(231,160,166,0.2) 18%, rgba(231,160,166,0) 24%), linear-gradient( | none | 2px 7px 3px 8px / 5px 3px 7px 4px | none | 0px 3px | I stuffed a shirt or two into my old car |
| Marker stroke under a quoted passage | `.nq > span.mkr` | margin: F134; spread: F135; phone: F136 | 376.3 x 43.7 | book 400 16px/22.72px | #1a1712 | none + linear-gradient(176deg, rgba(169,201,154,0) 0px, rgba(169,201,154,0) 14%, rgba(169,201,154,0.2) 18%, rgba(169,201,154,0) 24%), linear-gradient( | none | 2px 7px 3px 8px / 5px 3px 7px 4px | none | 0px 3px | a long, limber, portentous, black mass o |
| The chosen item (edition pill, tab, theme, speed) | `.nhtabs > span.on` | phone: F136, F312 | 15.9 x 21 | ui 400 13.5px/normal | #1a1712 | none | none | 0px | #1a1712 0px -1.5px 0px 0px inset | 0px 0px 5px | All |
| One entry | `.lin > div.nhi` | phone: F136 | 346 x 85.2 | book 400 16px/normal | #1a1712 | none | bottom: 1px solid rgba(32,26,19,0.13) | 0px | none | 8px 50px 8px 22px |  |
| Summary line ("301 entries  | `.lin > div.nhsum8` | margin: F137 | 472 x 16 | ui 400 13px/normal | #6a6256 | none | none | 0px | none | 0px | 301 entries · 10 chapters |
| Fold chevron of a chapter group | `.nhh > span.chev8` | margin: F137 | 6 x 16 | book 400 12px/normal | #6a6256 | none | none | 0px | none | 0px | ▸ |
| Undo row | `.lin > div.nhi.und8` | margin: F137 | 472 x 40.2 | book 400 16px/normal | #1a1712 | none | bottom: 1px solid rgba(32,26,19,0.13) | 0px | none | 2px 64px 10px 30px |  |
| Quiet line inside a list row | `.nhi.und8 > div.ql8c` | margin: F137 | 370 x 23.2 | book 400 16px/23.2px italic | #6a6256 | none | none | 0px | none | 0px | · |

### Reading now

Frames: F141, F142, F143, F144, F145.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Panel under the header (contents) (s-a) | `.mr > div.pan.s-a.ui` | margin: F141 | 380 x 177 | ui 400 14.5px/19.57px | #1a1712 | #f3efe6 | none | 0px 0px 16px 16px | rgba(30,24,14,0.22) 0px 22px 44px 0px | 0px |  |
| Panel label | `.rnow > div.slab` | margin: F141; spread: F142 | 348 x 14 | ui 600 11px/normal, tracking 1.1px, uppercase | #8b8274 | none | none | 0px | none | 0px | Reading now |
| Book row in reading now (on) | `.rnow > div.rbook.on` | margin: F141; spread: F142 | 348 x 77 | ui 400 14.5px/19.57px | #1a1712 | rgba(32,26,19,0.05) | none | 10px | none | 10px |  |
| Picture | `.rbook.on > img` | margin: F141; spread: F142 | 38 x 57 | ui 400 14.5px/19.57px | #1a1712 | none | none | 2px | rgba(0,0,0,0.3) 0px 1px 3px 0px | 0px |  |
| Bold | `span > b` | margin: F141; spread: F142 | 181.6 x 22 | book 500 17px/normal | #1a1712 | none | none | 0px | none | 0px | Moby-Dick |
| Italic / icon | `span > i` | margin: F141; spread: F142 | 181.6 x 16.9 | ui 400 12.5px/16.88px | #7a7266 | none | none | 0px | none | 0px | Chapter 4 — The Counterpane |
| Library row | `.rnow > div.mrow.rlib` | margin: F141; spread: F142 | 348 x 44 | ui 400 14.5px/normal | #1a1712 | none | top: 1px solid rgba(32,26,19,0.13) | 0px | none | 0px 10px |  |
| Icon | `.mrow.rlib > svg` | margin: F141; spread: F142 | 18 x 18 | ui 400 14.5px/normal | #6a6256 | none | none | 0px | none | 0px |  |
| Chevron | `.mrow.rlib > span.chev` | margin: F141; spread: F142 | 15.3 x 20 | ui 400 16px/normal | #6a6256 opacity 0.7 | none | none | 0px | none | 0px | → |
| Panel under the header (contents) (s-a) | `.cv > div.pan.s-a.ui` | spread: F142 | 380 x 177 | ui 400 14.5px/19.57px | #1a1712 | #f3efe6 | none | 0px 0px 16px 16px | rgba(30,24,14,0.22) 0px 22px 44px 0px | 0px |  |
| Phone bottom sheet (r5) | `.ph > div.psheet.r5` | phone: F143, F144, F145 | 390 x 213 | book 400 16px/normal | #1a1712 | #f4f0e8 | none | 22px 22px 0px 0px | rgba(0,0,0,0.18) 0px -8px 30px 0px | 10px 22px 26px |  |
| Grab handle of a phone sheet | `.psheet.r5 > div.grab` | phone: F143, F144, F145 | 38 x 5 | book 400 16px/normal | #1a1712 | #d6cdbb | none | 3px | none | 0px |  |
| Phone sheet label row | `.psheet.r5 > div.lab` | phone: F143, F144, F145 | 346 x 32 | book 400 14px/normal, tracking 1.96px, small caps | #6a6256 | none | bottom: 1px solid rgba(106,98,86,0.14) | 0px | none | 0px 0px 10px | reading now |
| Picture | `.bk3 > img` | phone: F143, F144, F145 | 44 x 66 | book 400 16px/normal | #1a1712 | none | none | 2px | rgba(32,26,19,0.2) 0px 0px 0px 1px, rgba(0,0,0,0.18) 0px 3px 8px 0px | 0px |  |
| Book title in the switcher | `div > div.t3` | phone: F143, F144, F145 | 129.8 x 23 | book 500 20px/23px | #1a1712 | none | none | 0px | none | 0px | Moby-Dick |
| Chapter line in the switcher | `div > div.c3` | phone: F143, F144, F145 | 129.8 x 19 | book 400 15px/normal italic | #6a6256 | none | none | 0px | none | 0px | Chapter 1 — Loomings |
| Check mark | `.bk3 > span.chk` | phone: F143, F144, F145 | 15.1 x 22 | book 400 17px/normal | #1f4a5c | none | none | 0px | none | 0px | ✓ |
| "library" link | `.bsw > div.lib` | phone: F143, F144, F145 | 346 x 36 | book 400 14px/normal, tracking 2.24px, small caps | #1f4a5c | none | top: 1px solid rgba(106,98,86,0.16) | 0px | none | 13px 0px 2px | library |
| Icon | `.lib > svg` | phone: F143, F144, F145 | 18 x 18 | book 400 14px/normal, tracking 2.24px, small caps | #6a6256 | none | none | 0px | none | 0px |  |
| Arrow | `.lib > span.ar` | phone: F143, F144, F145 | 15.3 x 20 | ui 400 16px/normal | #6a6256 | none | none | 0px | none | 0px | → |
| PDF tag | `.bk3 > span.pdf8` | phone: F144, F145 | 40 x 60 | ui 400 11px/normal | #6a6256 | #ddd5c4 | none | 0px | none | 0px | PDF |
| Italic / icon | `.ql8f > i` | phone: F145 | 191.5 x 19 | book 400 15px/21.75px italic | #6a6256 | none | none | 0px | none | 0px | Showing books saved on this device. |

### Aa panels: Appearance, Advanced, Font

Frames: F146, F147, F148, F150, F152, F153, F154, F177.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Panel that hangs from the right of the header (Aa, t, chat, Talk, catch me up) | `.kt.t-book.mrd > div.hang` | margin: F146, F148, F150 | 400 x 548.2 | ui 400 15px/21px | #1a1712 | #f3efe6 | none | 0px 0px 0px 16px | rgba(30,24,14,0.22) 0px 22px 44px 0px | 0px |  |
| Panel head row | `.hang > div.sh-h` | margin: F146, F148, F150; spread: F147, F177 | 400 x 53.2 | ui 400 15px/21px | #1a1712 | none | bottom: 1px solid rgba(106,98,86,0.16) | 0px | none | 16px 20px 12px |  |
| Panel title | `.sh-h > span.st` | margin: F146, F148, F150; spread: F147, F177; phone: F152, F153, F154 | 103.1 x 24.2 | book 500 22px/24.2px | #1a1712 | none | none | 0px | none | 0px | Appearance |
| Close (x) | `.sh-h > span.x` | margin: F146, F148, F150; spread: F147, F177; phone: F152, F153, F154 | 11.9 x 21 | ui 400 18px/normal | #6a6256 | none | none | 0px | none | 0px | × |
| Section label | `.sb > div.sl` | margin: F146, F148, F150; spread: F147, F177; phone: F152, F153, F154 | 360 x 14 | ui 600 11px/normal, tracking 1.32px, uppercase | #6a6256 | none | none | 0px | none | 0px | Layout |
| Layout row (r) | `.sb > div.r.ck.lay` | margin: F146; spread: F147 | 360 x 54 | ui 400 15px/21px | #1a1712 | none | bottom: 1px solid rgba(106,98,86,0.12) | 0px | none | 6px 0px |  |
| Layout icon | `.r.ck.lay > i.li` | margin: F146; spread: F147 | 46 x 32 | ui 400 15px/21px italic | #1a1712 | #f7f3ea | none | 4px | #cfc6b4 0px 0px 0px 1px inset | 0px |  |
| Bold | `.li > b` | margin: F146; spread: F147 | 24 x 22 | ui 700 15px/21px italic | #1a1712 | none + repeating-linear-gradient(#a49b8a 0px, #a49b8a 1px, rgba(0,0,0,0) 1px, rgba(0,0,0,0) 4px) | none | 0px | none | 0px |  |
| Row label | `.r.ck.lay > span.lab2` | margin: F146; spread: F147 | 257.3 x 38 | ui 400 15px/21px | #1a1712 | none | none | 0px | none | 0px | Margin |
| Small text | `.lab2 > small` | margin: F146; spread: F147 | 257.3 x 16 | ui 400 13px/normal | #6a6256 | none | none | 0px | none | 0px | Flowing text with room for passage cards |
| Tick at the right of a row | `.r.ck.lay > span.tk2` | margin: F146 | 18 x 22.4 | ui 400 16px/22.4px | #1f4a5c | none | none | 0px | none | 0px | ✓ |
| Bold | `.li > b` | margin: F146; spread: F147 | 17 x 22 | ui 700 15px/21px italic | #1a1712 opacity 0.55 | none + repeating-linear-gradient(#a49b8a 0px, #a49b8a 1px, rgba(0,0,0,0) 1px, rgba(0,0,0,0) 4px) | none | 0px | none | 0px |  |
| Chosen theme | `.thm > div.on` | margin: F146; spread: F147; phone: F152 | 82.5 x 79 | ui 400 12.5px/normal | #1a1712 | none | none | 0px | none | 0px | Book |
| Italic / icon | `.on > i` | margin: F146; spread: F147; phone: F152 | 82.5 x 58 | book 400 19px/normal | #1a1712 | #ede8dc | none | 10px | rgba(32,26,19,0.16) 0px 0px 0px 1px inset, #ede8dc 0px 0px 0px 2px, #1a1712 0px 0px 0px 3.5px | 0px | Aa |
| Italic / icon | `div > i` | margin: F146; spread: F147; phone: F152 | 82.5 x 58 | book 400 19px/normal | #14110d | #f6f3ec | none | 10px | rgba(32,26,19,0.16) 0px 0px 0px 1px inset | 0px | Aa |
| Italic / icon | `div > i` | margin: F146; spread: F147; phone: F152 | 82.5 x 58 | book 400 19px/normal | #1a1a1a | #ffffff | none | 10px | rgba(32,26,19,0.16) 0px 0px 0px 1px inset | 0px | Aa |
| Italic / icon | `div > i` | margin: F146; spread: F147; phone: F152 | 82.5 x 58 | book 400 19px/normal | #c9c6c0 | #2a2b2c | none | 10px | rgba(32,26,19,0.16) 0px 0px 0px 1px inset | 0px | Aa |
| Small / large A at the ends of the size slider | `.sld > span.aA` | margin: F146; spread: F147; phone: F152 | 11.1 x 21 | book 400 16px/normal | #6a6256 | none | none | 0px | none | 0px | A |
| Slider track (also the audio progress track) | `.sld > span.trk` | margin: F146, F148; spread: F147, F177; phone: F152, F153 | 304.3 x 2 | ui 400 15px/21px | #1a1712 | #d3cab8 | none | 0px | none | 0px |  |
| Filled part of the track | `.trk > i` | margin: F146, F148; spread: F147, F177; phone: F152, F153 | 54.8 x 2 | ui 400 15px/21px italic | #1a1712 | #1a1712 | none | 0px | none | 0px |  |
| Knob | `.trk > b` | margin: F146, F148; spread: F147, F177; phone: F152, F153 | 18 x 18 | ui 700 15px/21px | #1a1712 | #fffdf8 | none | 50% | rgba(32,26,19,0.25) 0px 0px 0px 1px, rgba(0,0,0,0.18) 0px 1px 3px 0px | 0px |  |
| Small / large A at the ends of the size slider (big) | `.sld > span.aA.big` | margin: F146; spread: F147; phone: F152 | 16.6 x 31 | book 400 24px/normal | #6a6256 | none | none | 0px | none | 0px | A |
| Settings row | `.sb > div.r` | margin: F146, F148; spread: F147, F177; phone: F152, F153 | 360 x 46 | ui 400 15px/21px | #1a1712 | none | bottom: 1px solid rgba(106,98,86,0.12) | 0px | none | 6px 0px |  |
| Row chevron | `.r > span.chv` | margin: F146, F148; spread: F147, F177; phone: F152, F153 | 6.5 x 23.8 | ui 400 17px/23.8px | #6a6256 | none | none | 0px | none | 0px | › |
| "restore defaults" | `.sb > span.quietlink` | margin: F146, F148; spread: F147, F177; phone: F152, F153 | 360 x 18 | book 400 13.5px/normal, tracking 1.89px, small caps | #6a6256 | none | none | 0px | none | 0px | restore defaults |
| Panel that hangs from the right of the header (Aa, t, chat, Talk, catch me up) | `.cv > div.hang` | spread: F147, F177 | 400 x 548.2 | ui 400 15px/21px | #1a1712 | #f3efe6 | none | 0px 0px 0px 16px | rgba(30,24,14,0.22) 0px 22px 44px 0px | 0px |  |
| Back arrow in a panel head | `.sh-h > span.bka` | margin: F148, F150; phone: F152, F153, F154; spread: F177 | 19.1 x 20 | ui 400 20px/20px | #1a1712 | none | none | 0px | none | 0px | ← |
| Icon | `.si > svg` | margin: F148; phone: F153; spread: F177 | 18 x 18 | ui 400 15px/21px | #6a6256 | none | none | 0px | none | 0px |  |
| Slider value | `.sld > span.num` | margin: F148; phone: F153; spread: F177 | 40 x 17 | ui 400 14px/normal | #1a1712 | none | none | 0px | none | 0px | 1.48 |
| Row that can be ticked (r) | `.sb > div.r.ck` | margin: F150; phone: F154; spread: F177 | 360 x 46 | ui 400 15px/21px | #1a1712 | none | bottom: 1px solid rgba(106,98,86,0.12) | 0px | none | 6px 0px |  |
| Row value | `.r.ck > span.val` | margin: F150; phone: F154 | 115.5 x 21 | Literata 400 14.5px/normal | #6a6256 | none | none | 0px | none | 0px | Call me Ishmael. |
| Row value | `.r.ck > span.val` | margin: F150; phone: F154 | 105.1 x 22 | book 400 16.5px/normal | #6a6256 | none | none | 0px | none | 0px | Call me Ishmael. |
| Row value | `.r.ck > span.val` | margin: F150; phone: F154 | 115.7 x 17 | Libre Baskerville 400 13.5px/normal | #6a6256 | none | none | 0px | none | 0px | Call me Ishmael. |
| Row value | `.r.ck > span.val` | margin: F150; phone: F154 | 114.9 x 20 | Source Serif 4 400 14.5px/normal | #6a6256 | none | none | 0px | none | 0px | Call me Ishmael. |
| Row value | `.r.ck > span.val` | margin: F150; phone: F154 | 96.3 x 16 | Atkinson Hyperlegible 400 13px/normal | #6a6256 | none | none | 0px | none | 0px | Call me Ishmael. |
| Phone settings sheet | `.ph > div.psh` | phone: F152, F153, F154 | 390 x 382.2 | ui 400 15px/21px | #1a1712 | #f4f0e8 | none | 22px 22px 0px 0px | rgba(0,0,0,0.18) 0px -8px 30px 0px | 0px 0px 26px |  |
| Grab handle of a phone sheet | `.psh > div.grab` | phone: F152, F153, F154 | 38 x 5 | ui 400 15px/21px | #1a1712 | #d6cdbb | none | 3px | none | 0px |  |
| Panel head row | `.psh > div.sh-h` | phone: F152, F153, F154 | 390 x 45.2 | ui 400 15px/21px | #1a1712 | none | bottom: 1px solid rgba(106,98,86,0.16) | 0px | none | 8px 20px 12px |  |
| Tick at the right of a row | `.r.ck > span.tk2` | spread: F177 | 18 x 22.4 | ui 400 16px/22.4px | #1f4a5c | none | none | 0px | none | 0px | ✓ |

### t menu

Frames: F155, F156, F157, F158, F160.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Scrim behind a hanging panel (lite) | `.kt.t-book.mrd > div.scrim.lite` | margin: F155 | 1440 x 844 | ui 400 16px/normal | #eee7d0 | rgba(40,32,20,0.12) | none | 0px | none | 0px |  |
| t menu row (Chat or Talk half) | `.split > div.mr` | margin: F155; spread: F156, F158, F160; phone: F157 | 145 x 44 | ui 400 15px/21px | #1a1712 | none | none | 0px | none | 0px 18px | Chat |
| The ⁂ sign | `.ic2.ai > span.ast` | margin: F155; spread: F156, F158, F160; phone: F157 | 12.3 x 22 | book 400 17px/normal | #1f4a5c | none | none | 0px | none | 0px | ⁂ |
| t menu row (Chat or Talk half) | `.split > div.mr` | margin: F155; spread: F156, F158, F160; phone: F157 | 145 x 44 | ui 400 15px/21px | #1a1712 | none | none | 0px | rgba(106,98,86,0.16) 1px 0px 0px 0px inset | 0px 18px | Talk |
| Icon | `.ic2.ai > svg` | margin: F155; spread: F156, F158, F160; phone: F157 | 18 x 18 | ui 400 15px/21px | #1f4a5c | none | none | 0px | none | 0px |  |
| t menu row | `.grp > div.mr` | margin: F155; spread: F156, F158, F160; phone: F157 | 290 x 44 | ui 400 15px/21px | #1a1712 | none | none | 0px | none | 0px 18px | Catch me up |
| A group of rows (More list, t menu) | `.tm > div.grp` | margin: F155; spread: F156, F158, F160; phone: F157 | 290 x 189 | ui 400 15px/21px | #1a1712 | none | top: 1px solid rgba(106,98,86,0.16) | 0px | none | 6px 0px |  |
| Row chevron | `.mr > span.ch` | margin: F155; spread: F156, F158, F160; phone: F157 | 6.5 x 23.8 | ui 400 17px/23.8px | #6a6256 | none | none | 0px | none | 0px | › |
| Icon | `.ic2 > svg` | margin: F155; spread: F156, F158, F160; phone: F157 | 18 x 18 | ui 400 15px/21px | #6a6256 | none | none | 0px | none | 0px |  |
| Scrim behind a hanging panel (lite) | `.cv > div.scrim.lite` | spread: F156, F158, F160 | 1440 x 844 | ui 400 16px/normal | #eee7d0 | rgba(10,10,8,0.2) | none | 0px | none | 0px |  |
| Scrim behind a phone sheet (top) | `.ph > div.scrimp.top` | phone: F157 | 390 x 752 | ui 400 16px/normal | #1a1712 | rgba(48,40,26,0.34) | none | 0px | none | 0px |  |
| Phone panel that flows from the top bar (t menu) (full tm8) | `.ph > div.phang.full.tm8` | phone: F157 | 390 x 404 | ui 400 15px/21px | #1a1712 | #ede8dc | none | 0px 0px 22px 22px | rgba(0,0,0,0.16) 0px 22px 34px 0px | 0px |  |
| A group of rows (More list, t menu) | `.tm > div.grp` | spread: F158 | 290 x 83 | ui 400 15px/21px | #1a1712 | none | top: 1px solid rgba(106,98,86,0.16) | 0px | none | 12px 18px 14px |  |
| Label | `.aiuse8 > span.l` | spread: F158 | 36.8 x 15 | ui 400 12.5px/normal | #6a6256 | none | none | 0px | none | 0px | AI use |
| Usage bar track | `.aiuse8 > span.t` | spread: F158 | 93.6 x 4 | ui 400 12.5px/normal | #6a6256 | rgba(106,98,86,0.18) | none | 2px | none | 0px |  |
| Italic / icon | `.t > i` | spread: F158 | 59.9 x 4 | ui 400 12.5px/normal italic | #6a6256 | #8a8070 | none | 0px | none | 0px |  |
| Settings row | `.aiuse8 > span.r` | spread: F158 | 99.6 x 46 | ui 400 12.5px/normal | #6a6256 | none | none | 0px | none | 6px 0px | Resets 1 January |
| Element .req8 | `.mr > span.req8` | spread: F160 | 92.2 x 15 | ui 400 12.5px/normal | #8e3b2f | none | none | 0px | none | 0px | 1 follow request |

### Book, Main version, Audio and AI settings

Frames: F161, F163, F165, F166, F167, F168, F170, F171, F174, F175, F176.

**Owner ruling 9 Dec 2026 (owner round 1):** in Audio settings the rows "Speed list in Audio settings", "Chosen speed" and the hint text "Every voice is AI narration." below are superseded. Build the speed row (`NrSpeedControl`): one row, min-height 50px in Audio settings (44px in the tray), "Speed" in ui 400 15px (14px in the tray); at its right a window 196 x 36 whose ends fade (mask: transparent → black at 30% and 70% → transparent), the figures in slots 56px wide, ui 400 14px with tabular figures in the secondary colour, the chosen one ui 600 15px in ink; behind it a pill 56 x 32, radius 9px, fill ink at 8% (on the cloth: the cloth's ink at 14%). The track slides 180ms `cubic-bezier(.2,.8,.2,1)` to the chosen figure; none while dragging, with reduced motion or on e-ink. The Audiobook row is one line: "Audiobook" at the left, the edition's plain name at the right in ui 14px, the secondary colour, then › 10px after it. Book settings' row "Main version" reads "Edition".

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Edition name | `.val > span.edn` | margin: F161; phone: F165 | 116.8 x 21 | book 400 15.5px/normal, tracking 1.55px, small caps | #6a6256 | none | none | 0px | none | 0px | original · 1851 |
| Check mark | `.r > span.chk` | margin: F161; phone: F165 | 14.2 x 22.4 | ui 400 16px/22.4px | #1f4a5c | none | none | 0px | none | 0px | ✓ |
| Row label | `.r > span.lab2` | margin: F161, F168; phone: F165, F170 | 100.7 x 38 | ui 400 15px/21px | #1a1712 | none | none | 0px | none | 0px | Reading angle |
| Edition name | `.lab2 > span.edn` | margin: F163; phone: F166; spread: F167 | 127.8 x 22 | book 400 17px/normal, tracking 1.7px, small caps | #1a1712 | none | none | 0px | none | 0px | original · 1851 |
| Difficulty dots | `.lab2 > span.dots` | margin: F163; phone: F166; spread: F167 | 127.8 x 17 | book 400 13px/normal, tracking 1.56px, small caps | #6a6256 | none | none | 0px | none | 0px | difficulty ●●●●○ |
| Tick at the right of a row | `.r.ck > span.tk2` | margin: F163, F168; phone: F166, F170 | 18 x 22.4 | ui 400 16px/22.4px | #1f4a5c | none | none | 0px | none | 0px | ✓ |
| Small text | `.lab2 > small` | phone: F165, F170 | 100.7 x 16 | ui 400 13px/normal | #6a6256 | none | none | 0px | none | 0px | In AI settings |
| Row value | `.r.ck > span.val` | spread: F167 | 31.7 x 19 | book 400 15px/normal | #6a6256 | none | none | 0px | none | 0px | $2.99 |
| Row value | `.r.ck > span.val` | margin: F168; phone: F170 | 31.7 x 19.6 | ui 400 14px/19.6px | #6a6256 | none | none | 0px | none | 0px | male |
| Speed list in Audio settings | `.sb > div.spd8` | margin: F168; phone: F170 | 112 x 222 | ui 400 15px/21px | #d9d3c2 | none + linear-gradient(#2b392a, #212c21) | none | 10px | none | 8px 0px |  |
| Chosen speed | `.spd8 > span.on` | margin: F168; phone: F170 | 112 x 25.8 | book 400 15px/21.75px | #f3eee2 | none | none | 0px | none | 2px 0px 2px 44px | 1× |
| Hint text | `.sb > div.hint2` | margin: F168, F171; phone: F170, F175, F176; spread: F174 | 360 x 18.8 | ui 400 13px/18.85px | #6a6256 | none | none | 0px | none | 0px | Every voice is AI narration. |
| Tabs (This book  | `.hang > div.tabs2` | margin: F171; spread: F174 | 540 x 39.6 | ui 400 15px/21px | #1a1712 | none | bottom: 1px solid rgba(106,98,86,0.16) | 0px | none | 0px 20px |  |
| Chosen tab | `.tabs2 > span.on` | margin: F171; spread: F174; phone: F175, F176 | 65.8 x 38.6 | ui 500 14px/19.6px | #1a1712 | none | none | 0px | #1a1712 0px -2px 0px 0px inset | 10px 0px 9px | This book |
| Text area | `.sb > div.ta2` | margin: F171; spread: F174; phone: F175, F176 | 500 x 84 | book 400 16.5px/23.1px italic | #9a9183 | rgba(255,255,255,0.4) | 1px solid #cfc6b4 | 14px | none | 11px 46px 11px 14px | For example: I’m preparing a seminar on  |
| Icon | `.mic > svg` | margin: F171; phone: F175 | 26 x 26 | book 400 16.5px/23.1px italic | #6a6256 | none | none | 0px | none | 4px |  |
| Grid column head | `.lgrid > span.hd` | spread: F174 | 86 x 17.5 | ui 400 12.5px/17.5px | #6a6256 | none | none | 0px | none | 0px | Brief |
| Grid cell | `.lgrid > span.c` | spread: F174 | 86 x 32 | ui 400 11px/15.4px | #b3aa98 | none | none | 9px | #d3cab8 0px 0px 0px 1px inset | 0px | ○ |
| The chosen item (edition pill, tab, theme, speed) (c) | `.lgrid > span.c.on` | spread: F174 | 86 x 32 | ui 400 13px/18.2px | #1a1712 | #f7f3ea | none | 9px | #1a1712 0px 0px 0px 1.3px inset | 0px | ● |
| "Reset to defaults" | `.sb > div.rlink` | spread: F174; phone: F176 | 500 x 18.2 | ui 400 13px/18.2px | #6a6256 | none | none | 0px | none | 0px | Reset to defaults |
| Section label | `.uplrow > div.sl` | spread: F174; phone: F176 | 139.8 x 14 | ui 600 11px/normal, tracking 1.32px, uppercase | #6a6256 | none | none | 0px | none | 0px | Your instructions |
| "Upload .md" | `.uplrow > span.upl` | spread: F174; phone: F176 | 94.7 x 26 | ui 400 13px/normal | #1a1712 | none | none | 999px | #cfc6b4 0px 0px 0px 1px inset | 5px 12px | Upload .md |
| "Per action" fold | `.sb > div.peract` | spread: F174; phone: F176 | 500 x 18.9 | ui 400 13.5px/18.9px | #6a6256 | none | none | 0px | none | 0px | ▸  (optional): Explain, Ask, Primer, Sum |
| Bold | `.peract > b` | spread: F174; phone: F176 | 65.1 x 16 | ui 500 13.5px/18.9px | #1a1712 | none | none | 0px | none | 0px | Per action |
| Tabs (This book  | `.psh > div.tabs2` | phone: F175, F176 | 390 x 39.6 | ui 400 15px/21px | #1a1712 | none | bottom: 1px solid rgba(106,98,86,0.16) | 0px | none | 0px 20px |  |
| Grid column head | `.lgrid.ph2 > span.hd` | phone: F176 | 64 x 17.5 | ui 400 12.5px/17.5px | #6a6256 | none | none | 0px | none | 0px | Brief |
| Grid cell | `.lgrid.ph2 > span.c` | phone: F176 | 64 x 32 | ui 400 11px/15.4px | #b3aa98 | none | none | 9px | #d3cab8 0px 0px 0px 1px inset | 0px | ○ |
| The chosen item (edition pill, tab, theme, speed) (c) | `.lgrid.ph2 > span.c.on` | phone: F176 | 64 x 32 | ui 400 13px/18.2px | #1a1712 | #f7f3ea | none | 9px | #1a1712 0px 0px 0px 1.3px inset | 0px | ● |

### Chat

Frames: F178, F179, F184, F189, F193, F194, F195, F197, F315. F193-F195 = waiting, arriving, looking it up. F315 = empty.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Hanging panel label row ("chat", "talk", "catch me up") | `.hang > div.lb2` | margin: F178, F179; spread: F184, F193, F194, F195… | 440 x 46 | book 400 13px/normal, tracking 1.82px, small caps | #6a6256 | none | bottom: 1px solid rgba(106,98,86,0.14) | 0px | none | 15px 20px 10px | chat |
| The ⁂ sign | `.lb2 > span.ast` | margin: F178, F179; spread: F184, F193, F194, F195… | 10.9 x 19 | book 400 15px/normal | #1f4a5c | none | none | 0px | none | 0px | ⁂ |
| Panel tools (minimise, close) | `.lb2 > span.tools` | margin: F178, F179; spread: F184, F193, F194, F195… | 27.6 x 20 | ui 400 16px/normal | #9a9183 | none | none | 0px | none | 0px | –  × |
| "4 earlier messages" | `.thread > div.more8` | margin: F178; spread: F197 | 400 x 16 | ui 400 13.5px/normal | #6a6256 | none | none | 0px | none | 0px | 4 earlier messages |
| Chapter divider in a thread | `.thread > div.div` | margin: F178, F179; spread: F184, F193, F194, F195…; phone: F189 | 400 x 17 | book 400 12.5px/normal, tracking 2px, small caps | #6a6256 | none | none | 0px | none | 0px | chapter 3 — the spouter-inn |
| Your message | `.thread > div.q` | margin: F178, F179; spread: F184, F193, F194, F195…; phone: F189 | 366 x 64.5 | book 400 16.5px/24.25px italic | #2a251e | rgba(32,26,19,0.055) | none | 12px 12px 4px | none | 8px 12px | Why does the landlord keep joking about  |
| Answer paragraph | `.a > p` | margin: F178, F179; spread: F184, F193, F194, F195…; phone: F189 | 400 x 72.8 | book 400 16.5px/24.25px | #1a1712 | none | none | 0px | none | 0px | He is teasing Ishmael: the “dark complex |
| Ask field (big) | `.footask > div.askf.big` | margin: F178, F179; spread: F184, F193, F194, F195… | 400 x 48 | ui 400 15px/21px | #6a6256 | rgba(255,255,255,0.35) | 1px solid #cfc6b4 | 18px | none | 4px 8px 4px 14px |  |
| Placeholder of the ask field | `.askf.big > span.aph` | margin: F178, F179; spread: F184, F193, F194, F195… | 282 x 22 | book 400 17px/normal italic | #9a9183 | none | none | 0px | none | 0px | Ask a follow-up |
| Ask button icon (microphone, Talk, send) | `.ab > svg` | margin: F178, F179; spread: F184, F193, F194, F195… | 26 x 26 | ui 400 15px/21px | #6a6256 | none | none | 0px | none | 4px |  |
| Quotation inside an answer | `.a > p.quote` | margin: F179; spread: F184, F193, F194, F195; phone: F189 | 400 x 48.5 | book 400 16.5px/24.25px italic | #1a1712 | none | none | 0px | none | 0px | “With a philosophical flourish Cato thro |
| The ⁂ sign | `.lab > span.ast` | phone: F189 | 12.1 x 18 | book 400 14px/normal, tracking 1.96px, small caps | #1f4a5c | none | none | 0px | none | 0px | ⁂ |
| Ask field (big) | `.footask > div.askf.big` | phone: F189 | 346 x 48 | book 400 16px/normal | #6a6256 | rgba(255,255,255,0.35) | 1px solid #cfc6b4 | 18px | none | 4px 8px 4px 14px |  |
| The ⁂ sign | `.a.dots8 > span.ast` | spread: F193 | 14.5 x 26 | book 400 20px/normal | #1f4a5c | none | none | 0px | none | 0px | ⁂ |
| Italic / icon | `.a.dots8 > i` | spread: F193 | 4 x 26 | book 400 20px/normal | #6a6256 opacity 0.7 | none | none | 0px | none | 0px | · |
| Italic / icon | `.a.dots8 > i` | spread: F193 | 4 x 26 | book 400 20px/normal | #6a6256 opacity 0.45 | none | none | 0px | none | 0px | · |
| Italic / icon | `.a.dots8 > i` | spread: F193 | 4 x 26 | book 400 20px/normal | #6a6256 opacity 0.25 | none | none | 0px | none | 0px | · |
| Caret at the end of an answer that is arriving | `p > span.caret8` | spread: F194 | 1.5 x 16.5 | book 400 16.5px/24.25px | #1a1712 | #1a1712 | none | 0px | none | 0px |  |
| Quiet status line inside a card ("I'll look that up.") | `.a > p.ql8a` | spread: F195 | 400 x 24.2 | book 400 16.5px/24.25px italic | #6a6256 | none | none | 0px | none | 0px | I’ll look that up. |
| Ask field (big) | `div > div.askf.big` | spread: F315 | 400 x 48 | ui 400 15px/21px | #6a6256 | rgba(255,255,255,0.35) | 1px solid #cfc6b4 | 18px | none | 4px 8px 4px 14px |  |

### Talk

Frames: F185, F190, F198, F199, F201, F202, F203, F206, F208.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Talk orb drawing | `.orb > svg` | spread: F185, F203 | 150 x 150 | ui 400 15px/21px | #1a1712 | none | none | 0px | none | 0px |  |
| Talk status ("Listening") | `.talk > div.stat` | spread: F185, F199, F201, F203; phone: F190, F206 | 67.2 x 25 | book 400 19px/normal italic | #1a1712 | none | none | 0px | none | 0px | Listening |
| Italic / icon | `div > i` | spread: F185, F198, F199, F201…; phone: F190, F206 | 54 x 54 | ui 500 15px/normal | #1a1712 | none | none | 50% | #c6bca9 0px 0px 0px 1.2px inset | 0px |  |
| Icon | `i > svg` | spread: F185, F198, F199, F203; phone: F190, F206 | 24 x 24 | ui 500 15px/normal | #1a1712 | none | none | 0px | none | 0px |  |
| End call | `div > i.end` | spread: F185, F198, F199, F201…; phone: F190, F206 | 54 x 54 | ui 500 15px/normal | #fbf6ee | #8e3b2f | none | 50% | none | 0px |  |
| Icon | `.end > svg` | spread: F185, F198, F199, F201…; phone: F190, F206 | 24 x 24 | ui 500 15px/normal | #fbf6ee | none | none | 0px | none | 0px |  |
| Talk orb drawing | `.orb > svg` | phone: F190, F206 | 176 x 176 | book 400 16px/normal | #1a1712 | none | none | 0px | none | 0px |  |
| Icon | `.orb.faint > svg` | spread: F198, F201 | 150 x 150 | ui 400 15px/21px | #1a1712 | none | none | 0px | none | 0px |  |
| Talk status ("Listening") (dim) | `.talk > div.stat.dim` | spread: F198 | 132.5 x 25 | book 400 19px/normal italic | #6a6256 | none | none | 0px | none | 0px | Connecting to AI… |
| Italic / icon | `.ql8f > i` | spread: F198, F203 | 176.9 x 19 | book 400 15px/21.75px italic | #6a6256 | none | none | 0px | none | 0px | you are talking with an AI voice |
| Icon | `.orb.think > svg` | spread: F199 | 150 x 150 | ui 400 15px/21px | #1a1712 | none | none | 0px | none | 0px |  |
| The chosen item (edition pill, tab, theme, speed) | `div > i.on` | spread: F201 | 54 x 54 | ui 500 15px/normal | #ede8dc | #1a1712 | none | 50% | none | 0px |  |
| Icon | `.on > svg` | spread: F201 | 24 x 24 | ui 500 15px/normal | #ede8dc | none | none | 0px | none | 0px |  |
| Minimised Talk | `.cv > div.hang.tmini8` | spread: F202 | 230 x 43 | ui 400 15px/21px | #1a1712 | #f3efe6 | none | 0px 0px 0px 16px | rgba(30,24,14,0.22) 0px 22px 44px 0px | 0px |  |
| Hanging panel label row ("chat", "talk", "catch me up") | `.hang.tmini8 > div.lb2` | spread: F202 | 230 x 43 | book 400 13px/normal, tracking 1.82px, small caps | #6a6256 | none | bottom: 1px solid rgba(106,98,86,0.14) | 0px | none | 11px 16px | talk · listening |
| Element .said8 | `.talk > div.said8` | spread: F203 | 150.8 x 43.5 | book 400 15px/21.75px | #6a6256 | none | none | 0px | none | 0px | On to the next chapter. |
| Italic / icon | `.said8 > i` | spread: F203 | 150.8 x 19 | book 400 15px/21.75px italic | #6a6256 | none | none | 0px | none | 0px | “Go on to the next chapter.” |
| Link | `.ql8f > a` | spread: F203 | 37.4 x 19 | book 400 14.5px/21.02px, tracking 1.74px, small caps | #1f4a5c | none | none | 0px | none | 0px | undo |

### Dictation in an ask field

Frames: F209, F210, F211, F212.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Dictation waveform (big) | `div > div.askf.big.dict8` | spread: F209, F210 | 400 x 48 | ui 400 15px/21px | #6a6256 | rgba(255,255,255,0.35) | 1px solid #cfc6b4 | 18px | none | 4px 8px 4px 14px |  |
| Placeholder of the ask field | `.askf.big.dict8 > span.aph` | spread: F209; phone: F212 | 312 x 22 | book 400 17px/normal | #1a1712 | none | none | 0px | none | 0px | Listening — tap stop to finish |
| Stop button while dictating | `.ab > i.stop8` | spread: F209 | 14 x 14 | ui 400 15px/21px italic | #6a6256 | #8e3b2f | none | 3px | none | 0px |  |
| Placeholder of the ask field | `.askf.big.dict8 > span.aph` | spread: F210 | 282 x 22 | book 400 17px/normal italic | #9a9183 | none | none | 0px | none | 0px | Writing down what you said… |
| Dictation waveform (big) | `div > div.askf.big.dict8` | phone: F212 | 346 x 48 | book 400 16px/normal | #6a6256 | rgba(255,255,255,0.35) | 1px solid #cfc6b4 | 18px | none | 4px 8px 4px 14px |  |
| Stop button while dictating | `.ab > i.stop8` | phone: F212 | 14 x 14 | book 400 16px/normal italic | #6a6256 | #8e3b2f | none | 3px | none | 0px |  |

### Catch me up

Frames: F181, F182, F186, F187, F191, F192.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Entry text | `.e.here > div.s` | margin: F181, F182 | 174.6 x 42.6 | book 400 15px/21.3px | #1a1712 | none | none | 0px | none | 0px | Chapter 1 — Loomings, at the start |
| Card in the margin reader's notes column (up) | `.mnotes > div.mc7.up` | margin: F182 | 304 x 454.6 | book 400 16px/normal | #1a1712 | #f6f2ea | none | 12px | rgba(40,30,15,0.16) 0px 10px 30px 0px, rgba(32,26,19,0.07) 0px 0px 0px 1px | 13px 16px 12px |  |
| Card label row | `.mc7.up > div.lb` | margin: F182 | 272 x 20 | book 400 12.5px/normal, tracking 1.75px, small caps | #6a6256 | none | none | 0px | none | 0px | catch me up |
| Entry text | `.e > div.s` | margin: F182 | 248 x 42.6 | book 400 15px/21.3px | #1a1712 | none | none | 0px | none | 0px | Ishmael goes to sea whenever he feels gr |
| Ask field | `.mc7.up > div.askf` | margin: F182 | 272 x 42 | book 400 16px/normal | #6a6256 | rgba(255,255,255,0.35) | 1px solid #cfc6b4 | 16px | none | 4px 8px 4px 14px |  |
| Entry text | `.e.here > div.s` | spread: F186, F187; phone: F191, F192 | 350 x 22.5 | book 400 15.5px/22.48px italic | #6a6256 | none | none | 0px | none | 0px | Chapter 1 — Loomings, at the start |
| Ask field | `div > div.askf` | spread: F186, F187 | 376 x 42 | ui 400 15px/21px | #6a6256 | rgba(255,255,255,0.35) | 1px solid #cfc6b4 | 16px | none | 4px 8px 4px 14px |  |
| Entry text (line) | `.e > div.s.line` | spread: F187; phone: F192 | 380 x 23.9 | book 400 16.5px/23.93px | #4a443a | none | none | 0px | none | 0px | Ishmael goes to sea whenever he feels gr |
| Entry text | `.e > div.s` | spread: F187; phone: F192 | 380 x 119.6 | book 400 16.5px/23.93px | #1a1712 | none | none | 0px | none | 0px | At the Spouter-Inn the landlord, Peter C |
| Ask field (big) | `div > div.askf.big` | phone: F191, F192 | 346 x 48 | book 400 16px/normal | #6a6256 | rgba(255,255,255,0.35) | 1px solid #cfc6b4 | 18px | none | 4px 8px 4px 14px |  |

### Audio ribbon and speed tray

Frames: F213, F214, F215, F216, F219, F220, F228, F231, F233, F237, F248, F262. The ribbon is the book cloth. F219 = loading. F220 = paused. F228/F231 = speed tray. F233 = "back to the voice". F248/F262 = messages.

**Owner ruling 9 Dec 2026 (owner round 1):** the rows "Speed tray", "\"speed\" label of the tray" and "Chosen speed in the tray" below are superseded. The tray is a tab of the cloth (the fill the tray had, #263225 on Moby-Dick's cloth; radius 10px 10px 0 0, the tray shadow) whose foot stands on the ribbon's top edge and whose right side stands 14px inside the ribbon's right end (clear of the spread's folio); padding 6px 14px 6px 18px; it holds the speed row (`NrSpeedControl`): one row, min-height 50px in Audio settings (44px in the tray), "Speed" in ui 400 15px (14px in the tray); at its right a window 196 x 36 whose ends fade (mask: transparent → black at 30% and 70% → transparent), the figures in slots 56px wide, ui 400 14px with tabular figures in the secondary colour, the chosen one ui 600 15px in ink; behind it a pill 56 x 32, radius 9px, fill ink at 8% (on the cloth: the cloth's ink at 14%). The track slides 180ms `cubic-bezier(.2,.8,.2,1)` to the chosen figure; none while dragging, with reduced motion or on e-ink.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Ribbon holder, margin reader | `.cv.mr.t-book > div.ribM` | margin: F213, F219, F220, F228… | 990 x 58 | ui 400 16px/normal | #eee7d0 | none + linear-gradient(#2b392a, #212c21) | none | 0px | rgba(0,0,0,0.08) 0px -1px 0px 0px | 0px |  |
| Icon | `.ic > svg` | margin: F213, F219, F220, F228…; spread: F214, F248, F262; phone: F215, F231 | 24 x 24 | ui 400 16px/normal | #ebe3cf | none | none | 0px | none | 0px |  |
| Play / pause button | `.rib > span.pp` | margin: F213, F220, F228; spread: F214; phone: F215, F231 | 32 x 32 | ui 400 16px/normal | #263225 | #ebe3cf | none | 50% | none | 0px |  |
| Play / pause icon | `.pp > svg` | margin: F213, F220, F228, F233…; spread: F214, F248, F262; phone: F215, F231 | 14 x 14 | ui 400 16px/normal | #263225 | none | none | 0px | none | 0px |  |
| Separator line | `.rib > span.sep` | margin: F213, F219, F220, F228; spread: F214 | 1 x 18 | ui 400 16px/normal | #ebe3cf | rgba(235,227,207,0.22) | none | 0px | none | 0px |  |
| "ai narration" label | `.ttl > span.ain8` | margin: F213, F219, F220, F228; spread: F214 | 90.8 x 17 | book 400 12.5px/normal, tracking 2px, small caps | rgba(235,227,207,0.6) | none | none | 0px | none | 0px | ai narration |
| Dot | `.ttl > i.dt8` | margin: F213, F219, F220, F228; spread: F214 | 5.6 x 18 | book 400 14px/normal, tracking 2.8px, small caps | rgba(235,227,207,0.6) | none | none | 0px | none | 0px | · |
| Filled part of the track | `.trk > i` | margin: F213, F219, F220, F228; spread: F214; phone: F215, F231 | 14.9 x 2 | ui 400 16px/normal italic | #ebe3cf | #ebe3cf | none | 1px | none | 0px |  |
| Knob | `.trk > b` | margin: F213, F219, F220, F228; spread: F214; phone: F215, F231 | 11.3 x 11.3 | ui 700 16px/normal | #ebe3cf | #ebe3cf | none | 0px | none | 0px |  |
| Time | `.rib > span.tm` | margin: F213, F219, F220, F228; spread: F214 | 65.2 x 18 | book 400 14px/normal | rgba(235,227,207,0.6) | none | none | 0px | none | 0px | 0:28 / 14:12 |
| Speed chip | `.chipw > span.chip` | margin: F213, F219, F220, F233…; spread: F214, F248, F262 | 34.2 x 25 | book 400 15px/normal | #ebe3cf | none | none | 999px | rgba(235,227,207,0.22) 0px 0px 0px 1px inset | 3px 9px | 1× |
| Icon | `.ic.sl8 > svg` | margin: F213, F219, F220, F228…; spread: F214, F248, F262; phone: F215, F231 | 20 x 20 | ui 400 16px/normal | #ebe3cf | none | none | 0px | none | 0px |  |
| Ribbon holder, phone | `.cv.ph.t-book > div.ribP` | phone: F215, F231 | 390 x 84 | ui 400 16px/normal | #1a1712 | none + linear-gradient(#2b392a, #212c21) | none | 0px | none | 0px |  |
| "ai narration" label (p) | `.mid > span.ain8.p` | phone: F215, F231 | 153.8 x 15 | book 400 11.5px/normal, tracking 1.84px, small caps | rgba(235,227,207,0.6) | none | none | 0px | none | 0px | ai narration · loomings |
| Time | `.mid > span.tm` | phone: F215, F231 | 153.8 x 17 | book 400 13px/normal | rgba(235,227,207,0.6) | none | none | 0px | none | 0px | 0:19 / 14:12 |
| Speed chip | `.chipw > span.chip` | phone: F215 | 32.2 x 25 | book 400 15px/normal | #ebe3cf | none | none | 999px | rgba(235,227,207,0.22) 0px 0px 0px 1px inset | 3px 8px | 1× |
| Ribbon holder, margin reader | `.cv.mr.t-dark > div.ribM` | margin dark: F216 | 990 x 58 | ui 400 16px/normal | #eee7d0 | #26282b | none | 0px | rgba(0,0,0,0.08) 0px -1px 0px 0px | 0px |  |
| Icon | `.ic > svg` | margin dark: F216 | 24 x 24 | ui 400 16px/normal | #c9c4ba | none | none | 0px | none | 0px |  |
| Play / pause button | `.rib > span.pp` | margin dark: F216 | 32 x 32 | ui 400 16px/normal | #26282b | #c9c4ba | none | 50% | none | 0px |  |
| Play / pause icon | `.pp > svg` | margin dark: F216 | 14 x 14 | ui 400 16px/normal | #26282b | none | none | 0px | none | 0px |  |
| Separator line | `.rib > span.sep` | margin dark: F216 | 1 x 18 | ui 400 16px/normal | #c9c4ba | rgba(201,196,186,0.18) | none | 0px | none | 0px |  |
| "ai narration" label | `.ttl > span.ain8` | margin dark: F216 | 90.8 x 17 | book 400 12.5px/normal, tracking 2px, small caps | rgba(201,196,186,0.55) | none | none | 0px | none | 0px | ai narration |
| Dot | `.ttl > i.dt8` | margin dark: F216 | 5.6 x 18 | book 400 14px/normal, tracking 2.8px, small caps | rgba(201,196,186,0.55) | none | none | 0px | none | 0px | · |
| Filled part of the track | `.trk > i` | margin dark: F216 | 14.9 x 2 | ui 400 16px/normal italic | #c9c4ba | #c9c4ba | none | 1px | none | 0px |  |
| Knob | `.trk > b` | margin dark: F216 | 11.3 x 11.3 | ui 700 16px/normal | #c9c4ba | #c9c4ba | none | 0px | none | 0px |  |
| Time | `.rib > span.tm` | margin dark: F216 | 65.2 x 18 | book 400 14px/normal | rgba(201,196,186,0.55) | none | none | 0px | none | 0px | 0:28 / 14:12 |
| Speed chip | `.chipw > span.chip` | margin dark: F216 | 34.2 x 25 | book 400 15px/normal | #c9c4ba | none | none | 999px | rgba(201,196,186,0.18) 0px 0px 0px 1px inset | 3px 9px | 1× |
| Icon | `.ic.sl8 > svg` | margin dark: F216 | 20 x 20 | ui 400 16px/normal | #c9c4ba | none | none | 0px | none | 0px |  |
| Leader dots | `.rib > span.pp.ld` | margin: F219 | 32 x 32 | ui 400 16px/normal | #ebe3cf | none | none | 50% | rgba(235,227,207,0.22) 0px 0px 0px 1px inset | 0px |  |
| Icon | `.ic.spin > svg` | margin: F219 | 19.7 x 19.7 | ui 400 16px/normal | #ebe3cf | none | none | 0px | none | 0px |  |
| "cancel" while loading | `.rib > span.cancel` | margin: F219 | 50.5 x 17 | book 400 13px/normal, tracking 2.34px, small caps | rgba(235,227,207,0.6) | none | none | 0px | none | 0px | cancel |
| Speed tray | `.chipw.open > span.tray1` | margin: F228; phone: F231 | 96 x 332 | ui 400 16px/normal | #ebe3cf | #263225 | none | 10px 10px 0px 0px | rgba(0,0,0,0.18) 0px -10px 24px 0px | 12px 0px 52px |  |
| "speed" label of the tray | `.tray1 > span.tl` | margin: F228; phone: F231 | 96 x 20 | book 400 12px/normal, tracking 2.4px, small caps | rgba(235,227,207,0.6) | none | none | 0px | none | 0px 0px 4px | speed |
| Chosen speed in the tray | `.tray1 > span.on` | margin: F228; phone: F231 | 96 x 31 | book 400 16px/normal | #ebe3cf | none | none | 0px | none | 5px 0px 5px 22px | 1.25× |
| Speed chip | `.chipw.open > span.chip` | margin: F228 | 52.1 x 25 | book 400 15px/normal | #ebe3cf | rgba(235,227,207,0.22) | none | 999px | none | 3px 9px | 1.25× |
| Speed chip | `.chipw.open > span.chip` | phone: F231 | 32.2 x 25 | book 400 15px/normal | #ebe3cf | rgba(235,227,207,0.22) | none | 999px | none | 3px 8px | 1× |
| Play / pause button | `.rib.has-msg > span.pp` | margin: F233; spread: F248, F262 | 32 x 32 | ui 400 16px/normal | #263225 | #ebe3cf | none | 50% | none | 0px |  |
| Separator line | `.rib.has-msg > span.sep` | margin: F233; spread: F248, F262 | 1 x 18 | ui 400 16px/normal | #ebe3cf | rgba(235,227,207,0.22) | none | 0px | none | 0px |  |
| Link on the ribbon | `.rmsg > a` | margin: F233; spread: F248, F262 | 151 x 18 | book 400 14px/normal, tracking 2.24px, small caps | #ebe3cf | none | none | 0px | none | 0px | back to the voice ↓ |
| Play / pause button | `.rib.has-msg.endst > span.pp` | margin: F237 | 32 x 32 | ui 400 16px/normal | #263225 | #ebe3cf | none | 50% | none | 0px |  |
| Separator line | `.rib.has-msg.endst > span.sep` | margin: F237 | 1 x 18 | ui 400 16px/normal | #ebe3cf | rgba(235,227,207,0.22) | none | 0px | none | 0px |  |
| Message text | `.rmsg.end > span.te` | margin: F237 | 152.1 x 18 | book 400 14px/normal, tracking 2.24px, small caps | #ebe3cf | none | none | 0px | none | 0px | the end · moby-dick |
| Italic / icon | `.rmsg.end > i` | margin: F237 | 5 x 18 | book 400 14px/normal, tracking 2.24px, small caps | rgba(235,227,207,0.6) | none | none | 0px | none | 0px | · |
| Link | `.rmsg.end > a` | margin: F237 | 70.2 x 18 | book 400 14px/normal, tracking 2.24px, small caps | #ebe3cf | none | none | 0px | none | 0px | ↺ replay |
| Message text | `.rmsg > span.te` | spread: F248, F262 | 200.7 x 18 | book 400 14px/normal, tracking 2.24px, small caps | #ebe3cf | none | none | 0px | none | 0px | 5 free minutes used today |
| Italic / icon | `.rmsg > i` | spread: F248, F262 | 5 x 18 | book 400 14px/normal, tracking 2.24px, small caps | rgba(235,227,207,0.6) | none | none | 0px | none | 0px | · |

### Audio: word by word

Frames: F225, F217. Read words take the trail colour; the current word has the wash. Colour changes over 280ms.
Inside a saved highlight (no frame; owner ruling 9 Dec 2026, owner round 1, DESIGN-RULES 13.5b) the current word's fill is `--nr-audio-word-in-highlight` with no shadow and radius `--nr-r-word-in-highlight` (1px).

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| One word (audio frames) (r) | `.first > span.w.r` | phone: F225 | 16.7 x 25 | book 400 19px/28.5px | #6a6256 | none | none | 3px | none | 0px | all |
| Screen-reader copy of the initial letter | `.w.r > span.sr` | phone: F225 | 1 x 1 | book 400 19px/28.5px | #6a6256 | none | none | 0px | none | 0px | C |
| One word (audio frames) (c) | `.first > span.w.c` | phone: F225 | 80.3 x 25 | book 400 19px/28.5px | #1a1712 | rgba(204,160,80,0.27) | none | 3px | rgba(204,160,80,0.27) 0px 0px 0px 2.5px | 0px | precisely— |
| One word (audio frames) | `.first > span.w` | phone: F225 | 48.3 x 25 | book 400 19px/28.5px | #1a1712 | none | none | 3px | none | 0px | having |
| One word (audio frames) | `p > span.w` | phone: F225 | 43.7 x 25 | book 400 19px/28.5px | #1a1712 | none | none | 3px | none | 0px | There |
| One word (audio frames) (r) | `.first > span.w.r` | spread dark: F217 | 17.1 x 26 | book 400 19.5px/29.25px | #8e8b85 | none | none | 3px | none | 0px | all |
| Screen-reader copy of the initial letter | `.w.r > span.sr` | spread dark: F217 | 1 x 1 | book 400 19.5px/29.25px | #8e8b85 | none | none | 0px | none | 0px | C |
| One word (audio frames) (r) | `p > span.w.r` | spread dark: F217 | 44.8 x 26 | book 400 19.5px/29.25px | #8e8b85 | none | none | 3px | none | 0px | There |
| One word (audio frames) (c) | `p > span.w.c` | spread dark: F217 | 43.7 x 26 | book 400 19.5px/29.25px | #cfcac0 | rgba(207,202,192,0.14) | none | 3px | rgba(207,202,192,0.14) 0px 0px 0px 2.5px | 0px | desks. |
| One word (audio frames) | `p > span.w` | spread dark: F217 | 38.5 x 26 | book 400 19.5px/29.25px | #cfcac0 | none | none | 3px | none | 0px | How |

### Quiet lines ("continue from…", welcome back, account)

Frames: F037, F042, F044, F045, F046, F048, F051, F053, F014, F016, F085.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Link of the quiet line | `.ql8.solo > a` | phone: F046 | 183.4 x 18 | book 400 14px/20.3px, tracking 1.68px, small caps | #1f4a5c | none | none | 0px | none | 0px | continue from chapter 5 |
| Link of the quiet line | `.ql8.solo > a` | spread: F048 | 226.5 x 19 | book 400 15px/21.75px, tracking 1.8px, small caps | #d8cfb8 | none | none | 0px | none | 0px | continue from last position |
| Paragraph | `.quiet.tpq > p` | spread: F014 | 339.5 x 22.5 | book 400 15.5px/22.48px italic | #6a6256 | none | none | 0px | none | 0px | an account keeps your place on every dev |
| Link | `p > a` | spread: F014; phone: F016 | 90.1 x 21 | book 400 15.5px/22.48px, tracking 2.17px, small caps | #1f4a5c | none | none | 0px | none | 0px | create one |
| Paragraph | `.quiet.tpq.off > p` | phone: F016 | 338 x 44.9 | book 400 15.5px/22.48px italic | #6a6256 | none | none | 0px | none | 0px | offline · this book opens when you’re co |

### Title page and author block

Frames: F005, F006, F009, F013.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Frame round the cover picture | `.frontis > div.fr` | spread: F005, F006, F013 | 390 x 585 | book 400 19.5px/29.25px | #1a1712 | none | none | 0px | rgba(32,26,19,0.25) 0px 0px 0px 1px, #ede8dc 0px 0px 0px 10px, rgba(32,26,19,0.25) 0px 0px 0px 11px | 0px |  |
| Cover picture | `.fr > img` | spread: F005, F006, F013 | 390 x 585 | book 400 19.5px/29.25px | #1a1712 | none | none | 0px | none | 0px |  |
| Back arrow on the title page | `.pg.L.plain > div.tpb8` | spread: F005, F006, F013 | 20.1 x 21 | ui 400 21px/21px | #6a6256 opacity 0.8 | none | none | 0px | none | 0px | ← |
| Author name in spaced capitals | `.tpm > div.au` | spread: F005, F006, F013; phone: F009 | 532 x 18 | book 400 14px/normal, tracking 3.64px | #6a6256 | none | none | 0px | none | 0px 0px 0px 3.64px | HERMAN MELVILLE |
| Book title | `.tpm > div.ti` | spread: F005, F006, F013 | 532 x 58 | book 500 58px/58px | #1a1712 | none | none | 0px | none | 0px | Moby-Dick |
| Subtitle | `.tpm > div.st` | spread: F005, F006, F013 | 532 x 29 | book 400 22px/normal italic | #6a6256 | none | none | 0px | none | 0px | or, The Whale |
| Chosen edition pill | `.eds > span.on` | spread: F005, F006, F013 | 154.7 x 30 | book 400 13.5px/normal, tracking 1.35px, small caps | #ede8dc | #1a1712 | 1px solid #1a1712 | 999px | none | 5px 14px | modern english · ai |
| Difficulty dots line | `.tpm > div.diff` | spread: F005, F006, F013; phone: F009 | 532 x 18 | book 400 13.5px/normal, tracking 1.62px, small caps | #6a6256 | none | none | 0px | none | 0px | difficulty ●●○○○ |
| Sample sentence of the chosen edition | `.tpm > div.sample` | spread: F005, F006, F013 | 402.5 x 50.8 | book 400 17.5px/25.38px italic | #1a1712 | none | none | 0px | none | 0px | “Call me Ishmael. Some years ago — never |
| Author block | `.tpflow > div.auth7` | spread: F005, F006, F013 | 532 x 132.4 | book 400 19.5px/29.25px | #1a1712 | none | top: 1px solid rgba(32,26,19,0.16) | 0px | none | 16px 0px 0px |  |
| Author portrait | `.auth7 > img` | spread: F005, F006, F013 | 56 x 70 | book 400 19.5px/29.25px | #1a1712 | none | none | 0px | rgba(32,26,19,0.25) 0px 0px 0px 1px, #ede8dc 0px 0px 0px 3px, rgba(32,26,19,0.2) 0px 0px 0px 4px | 0px |  |
| "the author" label | `.atx > div.alab` | spread: F005, F006, F013; phone: F009 | 460 x 15 | book 400 12.5px/15px, tracking 2.25px, small caps | #6a6256 | none | none | 0px | none | 0px | the author |
| Author name | `.atx > div.an` | spread: F005, F006, F013 | 460 x 24.7 | book 500 19px/24.7px, tracking 0.95px, small caps | #1a1712 | none | none | 0px | none | 0px | Herman Melville |
| Author one-line description | `.atx > div.ao` | spread: F005, F006, F013 | 460 x 20.9 | book 400 15.5px/20.93px italic | #6a6256 | none | none | 0px | none | 0px | American novelist, poet and former sailo |
| Author paragraph | `.atx > p.abio` | spread: F005, F006, F013; phone: F009 | 460 x 46.8 | book 400 16.5px/23.43px | #1a1712 | none | none | 0px | none | 0px | He worked aboard whaling ships as a youn |
| Tapered rule under a head | `.sub.ih > i.tr` | spread: F005, F006, F013 | 179.7 x 2 | book 500 18px/21.6px italic, tracking 3.6px, uppercase | #1a1712 | none + radial-gradient(50% 50%, #1a1712 0px, #1a1712 50%, rgba(26,23,18,0.5) 82%, rgba(0,0,0,0) 100%) | none | 0px | none | 0px |  |
| First paragraph of the introduction | `.tpflow > p.first.op1` | spread: F005, F006, F013 | 1184 x 585 | book 400 19.5px/29.25px | #1a1712 | none | none | 0px | none | 0px | because life ashore is making him danger |
| Section label ("structure", "people and ideas") | `.tpflow > div.sub2` | spread: F005, F006, F013; phone: F009 | 532 x 16.2 | book 500 13.5px/16.2px, tracking 2.97px, uppercase | #6a6256 | none | none | 0px | none | 0px 0px 0px 2.97px | structure |
| Structure item | `.tpflow > p.pi` | spread: F005, F006, F013 | 532 x 146.2 | book 400 19.5px/29.25px | #1a1712 | none | none | 0px | none | 0px | ·  Ishmael goes to sea when life ashore  |
| Chapter range in a structure item | `.pi > span.rr` | spread: F005, F006, F013 | 132.2 x 26 | book 400 19.5px/29.25px, tracking 0.97px, small caps | #1a1712 | none | none | 0px | none | 0px | Chapters 1–27 |
| Italic / icon | `.pi > i` | spread: F005, F006, F013 | 196.2 x 26 | book 400 19.5px/29.25px italic | #1a1712 | none | none | 0px | none | 0px | A bed, a friend and a ship. |
| People/ideas item | `.tpflow > p.pp` | spread: F005, F006, F013 | 532 x 147.4 | book 400 19.5px/29.25px | #1a1712 | none | none | 0px | none | 0px | ·  He can describe squeezing whale oil a |
| Name in a people/ideas item | `.pp > span.nm` | spread: F005, F006, F013 | 71.6 x 26 | book 400 20.28px/30.42px, tracking 1.22px, small caps | #1a1712 | none | none | 0px | none | 0px | Ishmael |
| Italic / icon | `.pp > i` | spread: F005, F006, F013 | 287.7 x 26 | book 400 19.5px/29.25px italic | #1a1712 | none | none | 0px | none | 0px | Sailor and collector of explanations. |
| Edition pill under the pointer | `.eds > span.hov` | spread: F006 | 128.9 x 30 | book 400 13.5px/normal, tracking 1.35px, small caps | #1a1712 | none | 1px solid #1a1712 | 999px | none | 5px 14px | original · 1851 |
| Book title | `.tpm > div.ti` | phone: F009 | 338 x 46 | book 500 46px/46px | #1a1712 | none | none | 0px | none | 0px | Moby-Dick |
| Subtitle | `.tpm > div.st` | phone: F009 | 338 x 25 | book 400 19px/normal italic | #6a6256 | none | none | 0px | none | 0px | or, The Whale |
| Chosen edition pill | `.eds > span.on` | phone: F009 | 146 x 27 | book 400 12.5px/normal, tracking 1.25px, small caps | #ede8dc | #1a1712 | 1px solid #1a1712 | 999px | none | 4px 11px | modern english · ai |
| Sample sentence of the chosen edition | `.tpm > div.sample` | phone: F009 | 280.5 x 71.8 | book 400 16.5px/23.93px italic | #1a1712 | none | none | 0px | none | 0px | “Call me Ishmael. Some years ago — never |
| Author block | `.tpflow > div.auth7` | phone: F009 | 338 x 171.6 | book 400 19px/28.5px | #1a1712 | none | top: 1px solid rgba(32,26,19,0.16) | 0px | none | 16px 0px 0px |  |
| Author portrait | `.auth7 > img` | phone: F009 | 48 x 60 | book 400 19px/28.5px | #1a1712 | none | none | 0px | rgba(32,26,19,0.25) 0px 0px 0px 1px, #ede8dc 0px 0px 0px 3px, rgba(32,26,19,0.2) 0px 0px 0px 4px | 0px |  |
| Author name | `.atx > div.an` | phone: F009 | 277 x 41.8 | book 500 17.5px/22.75px, tracking 0.88px, small caps | #1a1712 | none | none | 0px | none | 0px | Herman Melville |
| Author one-line description | `.atx > div.ao` | phone: F009 | 277 x 19.6 | book 400 14.5px/19.57px italic | #6a6256 | none | none | 0px | none | 0px | American novelist, poet and former sailo |
| Tapered rule under a head | `.sub.ih > i.tr` | phone: F009 | 113.8 x 2 | book 500 16px/19.2px italic, tracking 3.2px, uppercase | #1a1712 | none + radial-gradient(50% 50%, #1a1712 0px, #1a1712 50%, rgba(26,23,18,0.5) 82%, rgba(0,0,0,0) 100%) | none | 0px | none | 0px |  |
| First paragraph of the introduction | `.tpflow > p.first.op1` | phone: F009 | 716 x 700 | book 400 19px/28.5px | #1a1712 | none | none | 0px | none | 0px | because life ashore is making him danger |
| Small-caps opening words | `.first.op1 > span.sc` | phone: F009 | 170.7 x 25 | book 400 19px/28.5px, tracking 0.76px, small caps | #1a1712 | none | none | 0px | none | 0px | Ishmael goes to sea |
| Structure item | `.tpflow > p.pi` | phone: F009 | 338 x 199.5 | book 400 19px/28.5px | #1a1712 | none | none | 0px | none | 0px | ·  Ishmael goes to sea when life ashore  |
| Chapter range in a structure item | `.pi > span.rr` | phone: F009 | 126.9 x 25 | book 400 19px/28.5px, tracking 0.95px, small caps | #1a1712 | none | none | 0px | none | 0px | Chapters 1–27 |
| Italic / icon | `.pi > i` | phone: F009 | 196.9 x 25 | book 400 19px/28.5px italic | #1a1712 | none | none | 0px | none | 0px | A bed, a friend and a ship. |
| People/ideas item | `.tpflow > p.pp` | phone: F009 | 338 x 229.1 | book 400 19px/28.5px | #1a1712 | none | none | 0px | none | 0px | ·  He can describe squeezing whale oil a |
| Name in a people/ideas item | `.pp > span.nm` | phone: F009 | 71.2 x 26 | book 400 19.76px/29.64px, tracking 1.19px, small caps | #1a1712 | none | none | 0px | none | 0px | Ishmael |
| Italic / icon | `.pp > i` | phone: F009 | 253.4 x 25 | book 400 19px/28.5px italic | #1a1712 | none | none | 0px | none | 0px | Sailor and collector of explanations. |
| Back arrow on the title page | `.ph.notop.full7 > div.tpb8` | phone: F009 | 20.1 x 21 | ui 400 21px/21px | #6a6256 opacity 0.8 | none | none | 0px | none | 0px | ← |
| "the whole book  | `.tpm > div.wb8` | spread: F013 | 532 x 18 | book 400 14px/normal, tracking 1.96px, small caps | #1f4a5c | none | none | 0px | none | 0px | the whole book · primer · summary |
| The ⁂ sign | `.wb8 > span.ast` | spread: F013 | 10.1 x 18 | book 400 14px/normal, small caps | #1f4a5c | none | none | 0px | none | 0px | ⁂ |

### The End page

Frames: F301, F302, F303.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Message text | `.theend8 > div.te` | spread: F301; margin: F302 | 197.8 x 39 | book 400 30px/normal, tracking 9.6px | #1a1712 | none | none | 0px | none | 0px | THE END |
| Tapered rule under the book title | `.theend8 > div.rule` | spread: F301 | 60 x 1 | book 400 19.5px/29.25px | #1a1712 | none | top: 1px solid rgba(106,98,86,0.5) | 0px | none | 0px |  |
| Italic / icon | `.bk > i` | spread: F301; margin: F302; phone: F303 | 192.7 x 25 | book 400 19px/28.5px italic | #1a1712 | none | none | 0px | none | 0px | Moby-Dick; or, The Whale |
| "begun  | `.theend8 > div.dates` | spread: F301; margin: F302; phone: F303 | 248.8 x 21 | book 400 16px/normal italic | #6a6256 | none | none | 0px | none | 0px | begun 14 November · finished 7 December |
| Count | `.theend8 > div.cnt` | spread: F301; margin: F302; phone: F303 | 403.4 x 18 | book 400 14px/normal, tracking 1.4px, small caps | #6a6256 | none | none | 0px | none | 0px | 135 chapters · 41 highlights · 12 notes  |
| The ⁂ sign | `.theend8 > div.ast` | spread: F301; margin: F302; phone: F303 | 17.4 x 36 | book 400 24px/36px | #1f4a5c | none | none | 0px | none | 0px | ⁂ |
| Chapter end actions ("summary  | `.theend8 > div.acts2` | spread: F301; margin: F302; phone: F303 | 161.2 x 18 | book 400 14px/normal, tracking 2.24px, small caps | #1f4a5c | none | none | 0px | none | 0px | summary of the book |
| Link | `.acts3 > a` | spread: F301; margin: F302; phone: F303 | 199.7 x 18 | book 400 14px/normal, tracking 1.96px, small caps | #1f4a5c | none | none | 0px | none | 0px | share: finished Moby-Dick |
| Separator | `.acts3 > span.sep` | spread: F301; margin: F302; phone: F303 | 4.8 x 18 | book 400 14px/normal, tracking 1.96px, small caps | #6a6256 | none | none | 0px | none | 0px | · |
| One chapter sheet of the margin reader | `.mrc > div.mpage.endsheet8` | margin: F302 | 984 x 560 | book 400 21.5px/32.25px | #1a1712 | #ede8dc + linear-gradient(90deg, rgba(40,30,15,0.14), rgba(60,45,25,0.04) 24px, rgba(0,0,0,0) 44px) | none | 0px | rgba(32,26,19,0.08) 0px 0px 0px 1px | 84px 182px 56px |  |
| Tapered rule under the book title | `.theend8 > div.rule` | margin: F302 | 60 x 1 | book 400 21.5px/32.25px | #1a1712 | none | top: 1px solid rgba(106,98,86,0.5) | 0px | none | 0px |  |
| Message text | `.theend8 > div.te` | phone: F303 | 158.3 x 31 | book 400 24px/normal, tracking 7.68px | #1a1712 | none | none | 0px | none | 0px | THE END |
| Tapered rule under the book title | `.theend8 > div.rule` | phone: F303 | 60 x 1 | book 400 19px/28.5px | #1a1712 | none | top: 1px solid rgba(106,98,86,0.5) | 0px | none | 0px |  |

### Bible: verse and poetry setting

Frames: F287, F288, F289, F290, F291, F292.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Verse paragraph | `div > p.vs8` | spread: F287, F288 | 532 x 58.5 | book 400 19.5px/29.25px | #1a1712 | none | none | 0px | none | 0px | Jesus replied, “Truly, truly, I tell you |
| Verse number | `.vs8 > sup.vn8` | spread: F287, F288, F290 | 5.2 x 14 | ui 600 11.31px/0px | #1f4a5c | none | none | 0px | none | 0px | ³ |
| Poetry line continuation | `div > p.first.pl8.f` | spread: F289 | 532 x 58.5 | book 400 19.5px/29.25px | #1a1712 | none | none | 0px | none | 0px | or the choirmaster. To the tune of “The  |
| Screen-reader copy of the initial letter | `.first.pl8.f > span.sr` | spread: F289 | 1 x 1 | book 400 19.5px/29.25px | #1a1712 | none | none | 0px | none | 0px | F |
| Poetry line (Psalms) (c) | `div > p.pl8.c` | spread: F289 | 532 x 29.2 | book 400 19.5px/29.25px | #1a1712 | none | none | 0px | none | 0px 0px 0px 50.7px | My God, my God, |
| Poetry line (Psalms) | `div > p.pl8` | spread: F289 | 532 x 29.2 | book 400 19.5px/29.25px | #1a1712 | none | none | 0px | none | 0px 0px 0px 27.3px | I cry out by day, O my God, |
| Verse number | `.pl8 > sup.vn8` | spread: F289 | 5.1 x 14 | ui 600 11.31px/0px | #1f4a5c | none | none | 0px | none | 0px | ² |
| Verse paragraph | `.endtx > p.vs8` | spread: F290 | 532 x 58.5 | book 400 19.5px/29.25px | #1a1712 | none | none | 0px | none | 0px | “Remember the law of My servant Moses, t |
| Verse paragraph | `div > p.vs8` | margin: F291 | 620 x 64.5 | book 400 21.5px/32.25px | #1a1712 | none | none | 0px | none | 0px | Jesus replied, “Truly, truly, I tell you |
| Verse number | `.vs8 > sup.vn8` | margin: F291 | 5.8 x 15 | ui 600 12.47px/0px | #1f4a5c | none | none | 0px | none | 0px | ³ |
| Poetry line continuation | `div > p.first.pl8.f` | phone: F292 | 338 x 28.5 | book 400 19px/28.5px | #1a1712 | none | none | 0px | none | 0px | Psalm of David. |
| Screen-reader copy of the initial letter | `.first.pl8.f > span.sr` | phone: F292 | 1 x 1 | book 400 19px/28.5px | #1a1712 | none | none | 0px | none | 0px | A |
| Poetry line (Psalms) (c) | `div > p.pl8.c` | phone: F292 | 338 x 28.5 | book 400 19px/28.5px | #1a1712 | none | none | 0px | none | 0px 0px 0px 49.4px | The LORD is my shepherd; |
| Poetry line (Psalms) | `div > p.pl8` | phone: F292 | 338 x 28.5 | book 400 19px/28.5px | #1a1712 | none | none | 0px | none | 0px 0px 0px 26.6px | He makes me lie down in green pastures; |
| Verse number | `.pl8 > sup.vn8` | phone: F292 | 5 x 14 | ui 600 11.02px/0px | #1f4a5c | none | none | 0px | none | 0px | ² |

### Compare

Frames: F323, F324, F326, F327, F329. Compare is desktop only. F327/F329 = free mode switch.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Edition label over a page | `.pg.L > div.rh.edl` | compare: F323, F324 | 656 x 18 | book 400 14px/normal, tracking 2.52px, small caps | #1f4a5c | none | none | 0px | none | 0px | original · 1851 |
| Paragraph | `.cwin > p` | compare: F323, F324 | 532 x 175.5 | book 400 19.5px/29.25px | #1a1712 | none | none | 0px | none | 0px | There now is your insular city of the Ma |
| Edition label over a page | `.pg.R > div.rh.edl` | compare: F323, F324 | 656 x 18 | book 400 14px/normal, tracking 2.52px, small caps | #1f4a5c | none | none | 0px | none | 0px | modern english · ai |
| Paragraph number (L) | `.book > div.cmpmk.pn.L` | compare: F323, F324 | 34 x 13 | book 400 13px/13px, tracking 0.26px | #8a8273 | none | none | 0px | none | 0px | ¶2 |
| Paragraph number (R) | `.book > div.cmpmk.pn.R` | compare: F323, F324 | 34 x 13 | book 400 13px/13px, tracking 0.26px | #8a8273 | none | none | 0px | none | 0px | ¶2 |
| "CHAPTER 1." line | `.op > div.ch` | compare: F324 | 532 x 21.2 | book 600 21.25px/21.25px, tracking 1.91px | #1a1712 | none | none | 0px | none | 0px 0px 0px 1.91px | CHAPTER 1. |
| Chapter name in italic | `.op > div.cn` | compare: F324 | 532 x 19 | book 400 14.87px/normal italic | #6a6256 | none | none | 0px | none | 0px | Loomings. |
| The primer line under the chapter name ("⁂ primer  | `.op > div.ai` | compare: F324 | 532 x 21 | book 400 14px/normal, tracking 2.24px, small caps | #1f4a5c | none | none | 0px | none | 0px | primer · summary |
| The ⁂ sign | `.ai > span.ast` | compare: F324 | 11.6 x 21 | book 400 16.1px/normal | #1f4a5c | none | none | 0px | none | 0px | ⁂ |
| First paragraph of a chapter (holds the initial) | `div > p.first` | compare: F324 | 532 x 497.2 | book 400 19.5px/29.25px | #1a1712 | none | none | 0px | none | 0px | all me Ishmael. Some years ago—never min |
| Icon | `.dc > svg` | compare: F324 | 71 x 71 | book 400 19.5px/29.25px | #1a1712 | none | none | 0px | none | 0px |  |
| Screen-reader copy of the initial letter | `.first > span.sr` | compare: F324 | 1 x 1 | book 400 19.5px/29.25px | #1a1712 | none | none | 0px | none | 0px | C |
| Separator | `.fsw > span.sep` | margin: F327 | 5.1 x 19 | book 400 15px/normal, tracking 2.1px, small caps | #3d372e opacity 0.6 | none | none | 0px | none | 0px | · |
| The chosen item (edition pill, tab, theme, speed) | `.fsw > span.on` | margin: F327; phone: F329 | 62 x 20 | book 400 15px/normal, tracking 2.1px, small caps | #1a1712 | none | none | 0px | #1f4a5c 0px -1.5px 0px 0px inset | 0px 0px 1px | modern |
| Separator | `.fsw > span.sep` | phone: F329 | 5.1 x 19 | book 400 15px/normal, tracking 2.1px, small caps | #6a6256 opacity 0.6 | none | none | 0px | none | 0px | · |

### Error and offline lines

Frames: F252, F253, F254, F255, F256, F258, F259, F268, F271, F273, F274.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Italic / icon | `.ql8 > i` | spread: F252, F255, F268; margin: F253; phone: F254 | 240.9 x 43.5 | book 400 15.5px/22.48px italic | #6a6256 | none | none | 0px | none | 0px | The answer could not be loaded. Please t |
| Separator | `.ql8 > span.sep` | spread: F252, F255; margin: F253; phone: F254 | 3.1 x 21 | book 400 15.5px/22.48px italic | #6a6256 | none | none | 0px | none | 0px | · |
| Link of the quiet line | `.ql8 > a` | spread: F252, F255; margin: F253; phone: F254 | 75.9 x 21 | book 400 15.5px/22.48px, tracking 1.86px, small caps | #1f4a5c | none | none | 0px | none | 0px | try again |
| Quiet line inside the Talk panel | `.a > div.ql8f` | spread: F256 | 396 x 21.8 | book 400 15px/21.75px italic | #6a6256 | none | none | 0px | none | 0px | · |
| The chosen item (edition pill, tab, theme, speed) | `div > i.on` | spread: F258 | 106.7 x 54 | ui 400 14px/normal | #ede8dc | #1a1712 | none | 999px | none | 0px 18px | Reconnect |
| The ⁂ sign | `.err8 > div.ast` | spread: F273; phone: F274 | 17.4 x 36 | book 400 24px/36px | #1f4a5c | none | none | 0px | none | 0px | ⁂ |
| Error message | `.err8 > p.m` | spread: F273; phone: F274 | 281.6 x 28.5 | book 400 19px/28.5px | #1a1712 | none | none | 0px | none | 0px | This edition is temporarily unavailable. |
| Paragraph | `.err8 > p` | spread: F273; phone: F274 | 216.2 x 25.5 | book 400 17px/25.5px italic | #6a6256 | none | none | 0px | none | 0px | Your place and your notes are kept. |

### Guest and allowance limits

Frames: F275, F276, F277, F278, F281, F282, F283, F284.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| "Kept on this device" line with the typed question | `.cb > div.askf.kept8` | spread: F275 | 404 x 42 | book 400 16.5px/24.25px | #6a6256 | rgba(255,255,255,0.35) | 1px solid #cfc6b4 | 16px | none | 4px 8px 4px 14px |  |
| Typed text | `.askf.kept8 > span.typed` | spread: F275; phone: F277 | 286 x 21 | book 400 16px/normal italic | #1a1712 | none | none | 0px | none | 0px | What magic does he mean? |
| Ask button icon (microphone, Talk, send) | `.ab > svg` | spread: F275 | 26 x 26 | book 400 16.5px/24.25px | #6a6256 | none | none | 0px | none | 4px |  |
| "Kept on this device" line with the typed question | `.cb > div.askf.kept8` | margin: F276 | 272 x 42 | book 400 15.5px/22.01px | #6a6256 | rgba(255,255,255,0.35) | 1px solid #cfc6b4 | 16px | none | 4px 8px 4px 14px |  |
| Typed text | `.askf.kept8 > span.typed` | margin: F276 | 154 x 19 | book 400 15px/normal italic | #1a1712 | none | none | 0px | none | 0px | What magic does he mean? |
| Ask button icon (microphone, Talk, send) | `.ab > svg` | margin: F276 | 26 x 26 | book 400 15.5px/22.01px | #6a6256 | none | none | 0px | none | 4px |  |
| "Kept on this device" line with the typed question | `.cb > div.askf.kept8` | phone: F277 | 346 x 42 | book 400 17.5px/25.38px | #6a6256 | rgba(255,255,255,0.35) | 1px solid #cfc6b4 | 16px | none | 4px 8px 4px 14px |  |
| Ask button icon (microphone, Talk, send) | `.ab > svg` | phone: F277 | 26 x 26 | book 400 17.5px/25.38px | #6a6256 | none | none | 0px | none | 4px |  |
| "Kept on this device" line with the typed question (big) | `.footask > div.askf.big.kept8` | spread: F278 | 400 x 48 | ui 400 15px/21px | #6a6256 | rgba(255,255,255,0.35) | 1px solid #cfc6b4 | 18px | none | 4px 8px 4px 14px |  |
| Typed text | `.askf.big.kept8 > span.typed` | spread: F278 | 282 x 21 | book 400 16px/normal italic | #6a6256 | none | none | 0px | none | 0px | Why Cato? |
| Quiet line inside the Talk panel | `.footask > div.ql8f` | spread: F278 | 396 x 43.5 | book 400 15px/21.75px italic | #6a6256 | none | none | 0px | none | 0px | ·  · |
| Settings row | `.aiuse8 > span.r` | spread: F281; margin: F282; phone: F283 | 178.1 x 15 | ui 400 12.5px/normal | #6a6256 | none | none | 0px | none | 0px | Running low. Resets 1 January |
| Label | `.aiuse8 > span.l` | margin: F282; phone: F283 | 36.8 x 15 | ui 400 12.5px/normal | #6a6256 | none | none | 0px | none | 0px | AI use |
| Usage bar track | `.aiuse8 > span.t` | margin: F282; phone: F283 | 115.6 x 4 | ui 400 12.5px/normal | #6a6256 | rgba(106,98,86,0.18) | none | 2px | none | 0px |  |
| Italic / icon | `.t > i` | margin: F282; phone: F283 | 115.6 x 4 | ui 400 12.5px/normal italic | #6a6256 | #8a8070 | none | 0px | none | 0px |  |
| Link | `.tops8 > a` | margin: F282; phone: F283 | 41.5 x 25 | ui 400 14px/normal | #1f4a5c | none | none | 999px | rgba(31,74,92,0.45) 0px 0px 0px 1px inset | 4px 12px | $5 |

### Edition control and Modern English waiting

Frames: F295, F296, F297, F298, F299, F300.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Panel that hangs from the right of the header (Aa, t, chat, Talk, catch me up) | `.cv > div.hang.edp8` | spread: F295 | 300 x 166.8 | ui 400 15px/21px | #1a1712 | #f3efe6 | none | 0px 0px 16px 16px | rgba(30,24,14,0.22) 0px 22px 44px 0px | 0px |  |
| Edition name | `.wait > div.we` | spread: F298 | 532 x 17 | book 400 13px/normal, tracking 3.12px, uppercase | #6a6256 | none | none | 0px | none | 0px | Tinct Modern English · ai |
| Book title | `.wait > div.wt` | spread: F298 | 532 x 41.8 | book 500 38px/41.8px | #1a1712 | none | none | 0px | none | 0px | Great Expectations |
| Chapter | `.wait > div.wc` | spread: F298 | 532 x 26 | book 400 20px/normal italic | #6a6256 | none | none | 0px | none | 0px | Chapter 1 |
| Status line | `.wait > div.wl` | spread: F298 | 532 x 23 | book 400 18px/normal italic | #1a1712 | none | none | 0px | none | 0px | Writing this page. About 2 minutes. |
| Progress bar | `.wait > div.wbar` | spread: F298 | 240 x 2 | book 400 19.5px/29.25px | #1a1712 | #d8cfbd | none | 0px | none | 0px |  |
| Italic / icon | `.wbar > i` | spread: F298 | 64.8 x 2 | book 400 19.5px/29.25px italic | #1a1712 | #1a1712 | none | 0px | none | 0px |  |
| Progress text | `.wait > div.wm2` | spread: F298 | 532 x 16 | ui 400 13px/normal | #6a6256 | none | none | 0px | none | 0px | 12 of 45 paragraphs in this chapter writ |
| "read the original meanwhile" | `.wait > div.wlink` | spread: F298 | 532 x 19 | book 400 15px/normal, tracking 2.4px, small caps | #1f4a5c | none | none | 0px | none | 0px | read the original meanwhile |
| Fine print | `.wait > div.wfine` | spread: F298 | 532 x 19 | book 400 15px/normal italic | #6a6256 | none | none | 0px | none | 0px | You’ll see a note when Modern English is |
| Edition name | `.wait.pm > div.we` | phone: F299 | 338 x 17 | book 400 13px/normal, tracking 3.12px, uppercase | #6a6256 | none | none | 0px | none | 0px | Tinct Modern English · ai |
| Book title | `.wait.pm > div.wt` | phone: F299 | 338 x 41.8 | book 500 38px/41.8px | #1a1712 | none | none | 0px | none | 0px | Great Expectations |
| Chapter | `.wait.pm > div.wc` | phone: F299 | 338 x 26 | book 400 20px/normal italic | #6a6256 | none | none | 0px | none | 0px | Chapter 1 |
| Status line | `.wait.pm > div.wl` | phone: F299 | 338 x 23 | book 400 18px/normal italic | #1a1712 | none | none | 0px | none | 0px | Writing this page. About 2 minutes. |
| Progress bar | `.wait.pm > div.wbar` | phone: F299 | 240 x 2 | book 400 19px/28.5px | #1a1712 | #d8cfbd | none | 0px | none | 0px |  |
| Italic / icon | `.wbar > i` | phone: F299 | 64.8 x 2 | book 400 19px/28.5px italic | #1a1712 | #1a1712 | none | 0px | none | 0px |  |
| Progress text | `.wait.pm > div.wm2` | phone: F299 | 338 x 16 | ui 400 13px/normal | #6a6256 | none | none | 0px | none | 0px | 12 of 45 paragraphs in this chapter writ |
| "read the original meanwhile" | `.wait.pm > div.wlink` | phone: F299 | 338 x 19 | book 400 15px/normal, tracking 2.4px, small caps | #1f4a5c | none | none | 0px | none | 0px | read the original meanwhile |
| Fine print | `.wait.pm > div.wfine` | phone: F299 | 338 x 19 | book 400 15px/normal italic | #6a6256 | none | none | 0px | none | 0px | You’ll see a note when Modern English is |

### Share a passage

Frames: F097, F099, F100.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Share sheet | `.cv > div.shs` | spread: F097 | 580 x 423.5 | ui 400 14px/normal | #1a1712 | #f3eee2 | none | 16px | rgba(32,26,19,0.12) 0px 0px 0px 1px, rgba(0,0,0,0.35) 0px 24px 60px 0px | 18px 22px |  |
| Share title | `.shs > div.sh1` | spread: F097 | 536 x 20 | book 400 13px/normal, tracking 3.12px, uppercase | #6a6256 | none | none | 0px | none | 0px | Share as image |
| Close (x) | `.sh1 > span.x` | spread: F097; phone: F099 | 11.2 x 20 | ui 400 17px/normal, uppercase | #8d8477 | none | none | 0px | none | 0px | × |
| Preview | `.shs > div.pv` | spread: F097 | 536 x 271.5 | ui 400 14px/normal | #1a1712 | #e3dccd | none | 10px | none | 22px |  |
| Shared card image | `.pv > div.qimg` | spread: F097 | 440 x 227.5 | book 400 14px/normal | #1a1712 | #ede8dc | none | 0px | rgba(60,45,25,0.18) 0px 2px 12px 0px | 30px 34px 26px |  |
| Card head | `.qimg > div.qh` | spread: F097; phone: F099, F100 | 372 x 16 | book 400 12px/normal, tracking 2.4px, small caps | #6a6256 | none | none | 0px | none | 0px | moby-dick · chapter 1 |
| Surrounding text | `.qimg > div.ctx` | spread: F097 | 372 x 69.8 | book 400 15.5px/23.25px | #9a9183 | none | none | 0px | none | 0px | …If they but knew it, almost all men in  |
| Toggle (on) | `.opts > span.tgl.on` | spread: F097; phone: F099 | 149.3 x 28 | ui 400 13.5px/normal | #1a1712 | none | none | 999px | #cfc6b4 0px 0px 0px 1px inset | 6px 12px 6px 8px | Surrounding text |
| Italic / icon | `.tgl.on > i` | spread: F097; phone: F099 | 16 x 16 | ui 700 11px/normal | #1a1712 | none | none | 5px | #1a1712 0px 0px 0px 1.5px inset | 0px | ✓ |
| Toggle | `.opts > span.tgl` | spread: F097 | 180.1 x 28 | ui 400 13.5px/normal | #4a443a | none | none | 999px | #cfc6b4 0px 0px 0px 1px inset | 6px 12px 6px 8px | Read free at tinct.app |
| Italic / icon | `.tgl > i` | spread: F097 | 16 x 16 | ui 400 11px/normal | #4a443a | none | none | 5px | #1a1712 0px 0px 0px 1.5px inset | 0px |  |
| Icon | `span > svg` | spread: F097; phone: F099 | 16 x 16 | ui 400 13.5px/normal | #3d372e | none | none | 0px | none | 0px |  |
| Share sheet | `.ph > div.shs.phs` | phone: F099 | 390 x 465.5 | ui 400 14px/normal | #1a1712 | #f3eee2 | none | 24px 24px 0px 0px | rgba(32,26,19,0.12) 0px 0px 0px 1px, rgba(0,0,0,0.35) 0px 24px 60px 0px | 12px 18px 26px |  |
| Grab handle of a phone sheet | `.shs.phs > div.grab` | phone: F099 | 38 x 5 | ui 400 14px/normal | #1a1712 | #d6cdbb | none | 3px | none | 0px |  |
| Share title | `.shs.phs > div.sh1` | phone: F099 | 354 x 20 | book 400 13px/normal, tracking 3.12px, uppercase | #6a6256 | none | none | 0px | none | 0px | Share as image |
| Preview | `.shs.phs > div.pv` | phone: F099 | 354 x 256.5 | ui 400 14px/normal | #1a1712 | #e3dccd | none | 10px | none | 14px |  |
| Shared card image | `.pv > div.qimg` | phone: F099 | 300 x 228.5 | book 400 14px/normal | #1a1712 | #ede8dc | none | 0px | rgba(60,45,25,0.18) 0px 2px 12px 0px | 22px 22px 18px |  |
| Surrounding text | `.qimg > div.ctx` | phone: F099 | 256 x 60.8 | book 400 13.5px/20.25px | #9a9183 | none | none | 0px | none | 0px | …If they but knew it, almost all men in  |
| Card foot | `.qimg > div.tg` | phone: F099, F100 | 256 x 17 | book 400 13px/normal italic | #6a6256 | none | none | 0px | none | 0px | Read free at tinct.app |
| Element .pri | `.shacts > span.pri` | phone: F099 | 110.9 x 30 | ui 400 13.5px/normal | #f3eee2 | #1a1712 | none | 9px | none | 7px 11px | Share |
| Icon | `.pri > svg` | phone: F099 | 16 x 16 | ui 400 13.5px/normal | #f3eee2 | none | none | 0px | none | 0px |  |
| Shared-card page | `.ph > div.qpage` | phone: F100 | 390 x 844 | book 400 16px/normal | #1a1712 | #ece7db | none | 0px | none | 150px 22px 0px |  |
| Shared card image | `.qpage > div.qimg` | phone: F100 | 346 x 245.5 | book 400 16px/normal | #1a1712 | #ede8dc | none | 0px | rgba(60,45,25,0.18) 0px 2px 12px 0px | 26px 26px 22px |  |
| Surrounding text | `.qimg > div.ctx` | phone: F100 | 294 x 65.2 | book 400 14.5px/21.75px | #9a9183 | none | none | 0px | none | 0px | …If they but knew it, almost all men in  |
| Link | `.qpage > a` | phone: F100 | 80.2 x 23 | book 400 18px/normal | #1f4a5c | none | none | 0px | none | 0px | Moby-Dick |
| Element .cr | `.qpage > div.cr` | phone: F100 | 330 x 42 | book 400 15px/21px italic | #6a6256 | none | none | 0px | none | 0px | Herman Melville · Chapter 1 — Loomings · |

### Your own PDF and Quiz me (PDF only)

Frames: F330, F331, F333, F335, F336, F337.

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| The "t" button in the phone top bar | `.prep8 > div.pt` | margin: F330, F331 | 440 x 42 | book 400 32px/normal | #1a1712 | none | none | 0px | none | 0px | Field notes, 2026 |
| PDF line | `.prep8 > div.ps` | margin: F330, F331 | 440 x 21 | book 400 16px/normal italic | #6a6256 | none | none | 0px | none | 0px | your PDF · 84 pages |
| Subtitle (done) | `.prep8 > div.st.done` | margin: F330 | 440 x 30.4 | book 400 16px/30.4px | #1a1712 | none | none | 0px | none | 0px 0px 0px 24px | Opening the PDF… |
| Subtitle | `.prep8 > div.st.now` | margin: F330 | 440 x 30.4 | book 400 16px/30.4px italic | #1a1712 | none | none | 0px | none | 0px 0px 0px 24px | Checking the text and chapters… |
| Subtitle | `.prep8 > div.st` | margin: F330 | 440 x 30.4 | book 400 16px/30.4px | #6a6256 | none | none | 0px | none | 0px 0px 0px 24px | Saving your Tinct book… |
| Progress bar under the current row | `.prep8 > div.bar` | margin: F330 | 440 x 3 | book 400 21.5px/32.25px | #1a1712 | rgba(106,98,86,0.18) | none | 2px | none | 0px |  |
| Italic / icon | `.bar > i` | margin: F330 | 202.4 x 3 | book 400 21.5px/32.25px italic | #1a1712 | #1f4a5c | none | 2px | none | 0px |  |
| Italic / icon | `.ql8 > i` | margin: F330 | 388.5 x 19 | book 400 15px/21.75px italic | #6a6256 | none | none | 0px | none | 0px | You can leave this page; the book appear |
| Element .m8 | `.prep8 > p.m8` | margin: F331 | 440 x 51 | book 400 17px/25.5px | #1a1712 | none | none | 0px | none | 0px | This PDF has no recognised text, so it o |
| PDF page | `.mrc > div.pdfs` | margin: F333 | 760 x 1100 | Georgia 400 19px/29.45px | #151515 | #fbfaf6 | none | 0px | rgba(32,26,19,0.1) 0px 0px 0px 1px | 96px 84px 0px |  |
| PDF page head | `.pdfs > div.pdh` | margin: F333 | 592 x 17 | Georgia 400 15px/normal, tracking 3px | #444444 | none | none | 0px | none | 0px | SYMPOSIUM |
| Paragraph | `.pdx > p` | margin: F333 | 592 x 382.7 | Georgia 400 19px/29.45px | #151515 | none | none | 0px | none | 0px | Concerning the things about which you as |
| A passage that carries a note (anchor) | `p > span.anc` | margin: F333 | 72.8 x 21 | Georgia 400 19px/29.45px | #151515 | none | none | 0px | none | 0px | Phalerum |
| A passage that carries a note (anchor) (mine) | `p > span.anc.mine` | margin: F333 | 248.9 x 21 | Georgia 400 19px/29.45px | #151515 | none + linear-gradient(rgba(0,0,0,0) 90%, rgba(196,150,30,0.62) 90%, rgba(196,150,30,0.62) 97%, rgba(0,0,0,0) 97%) | none | 0px | none | 0px | the speeches in praise of love |
| PDF page number | `.pdfs > div.pdn` | margin: F333 | 760 x 17 | Georgia 400 15px/normal | #444444 | none | none | 0px | none | 0px | 12 |
| Card in the margin reader's notes column (wide up) | `.mnotes > div.mc7.wide.up` | margin: F335, F336, F337 | 304 x 122.1 | book 400 16px/normal | #1a1712 | #f6f2ea | none | 12px | rgba(40,30,15,0.16) 0px 10px 30px 0px, rgba(32,26,19,0.07) 0px 0px 0px 1px | 13px 16px 12px |  |
| Card label row | `.mc7.wide.up > div.lb` | margin: F335, F336, F337 | 272 x 20 | book 400 12.5px/normal, tracking 1.75px, small caps | #6a6256 | none | none | 0px | none | 0px | quiz me |
| Your message | `.qz > div.q` | margin: F335, F336 | 272 x 20.1 | book 500 15.5px/20.15px | #2a251e | none | none | 0px | none | 0px | Writing questions… |
| Italic / icon | `.dots8 > i` | margin: F335 | 4.4 x 29 | book 400 22px/normal | #6a6256 | none | none | 0px | none | 0px | · |
| Italic / icon | `.dots8 > i` | margin: F335 | 4.4 x 29 | book 400 22px/normal | #6a6256 opacity 0.6 | none | none | 0px | none | 0px | · |
| Italic / icon | `.dots8 > i` | margin: F335 | 4.4 x 29 | book 400 22px/normal | #6a6256 opacity 0.3 | none | none | 0px | none | 0px | · |
| Question counter | `.qz > div.qn8` | margin: F336, F337 | 272 x 17 | book 400 13px/normal, tracking 1.56px, small caps | #6a6256 | none | none | 0px | none | 0px | 2 of 3 |
| Element .ans | `.qz > div.ans` | margin: F336 | 272 x 19.6 | book 400 14.5px/19.57px italic | #2a251e | none | none | 0px | #cfc6b4 2px 0px 0px 0px inset | 0px 0px 0px 10px | Passengers get seasick. |
| Reply to a quiz answer | `.qz > div.rep` | margin: F336, F337 | 272 x 40 | book 400 14.5px/20.01px | #4a443a | none | none | 0px | none | 0px | His main reason is money: sailors are pa |
| Bold | `.rep > b` | margin: F336, F337 | 42.2 x 19 | book 600 14.5px/20.01px | #1f4a5c | none | none | 0px | none | 0px | Nearly. |
| Link | `.acts4 > a` | margin: F336, F337 | 91.9 x 18 | book 400 14px/normal, tracking 1.68px, small caps | #1f4a5c | none | none | 0px | none | 0px | show answer |
| Separator | `.acts4 > span.sep` | margin: F336 | 4.5 x 18 | book 400 14px/normal, tracking 1.68px, small caps | #6a6256 | none | none | 0px | none | 0px | · |
| Ask field | `.mc7.wide.up > div.askf` | margin: F336 | 272 x 42 | book 400 16px/normal | #6a6256 | rgba(255,255,255,0.35) | 1px solid #cfc6b4 | 16px | none | 4px 8px 4px 14px |  |

### Focus ring, key hints, keyboard-up sheets

Frames: F304, F036, F308, F309, F310. Focus ring: outline 2px solid `--nr-focus-ring` (#1f4a5c) on paper-coloured surfaces, `--nr-focus-ring-on-dark` (#6fa8c4, as F304 draws it on the spread's dark top bar) on the dark room and top bar, border-radius 5px. F304 draws it 5px away from the control; build `outline-offset: 2px` (`../DESIGN-RULES.md` 17.1; `../ERRATA.md`).

| Part | Selector | Where | Width x height | Type | Colour | Fill | Border | Radius | Shadow | Padding | Text in the frame |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Key hint line in full screen | `.cv > div.tip8` | spread: F304, F036 | 223.3 x 28 | ui 400 13px/normal | #f2ede2 | #2a2620 | none | 6px | none | 6px 10px | Tinct menu: chat, talk, settings · t |
| Phone bottom sheet (kbs8) | `.ph > div.psheet.kbs8` | phone: F308, F309, F310 | 390 x 143 | book 400 16px/normal | #1a1712 | #f4f0e8 | none | 14px 14px 0px 0px | rgba(0,0,0,0.18) 0px -8px 30px 0px | 12px 22px 24px |  |
| Phone sheet label row | `.psheet.kbs8 > div.lab` | phone: F308, F309, F310 | 346 x 22 | book 400 16px/normal italic | #6a6256 | none | none | 0px | none | 0px | ask |
| Ask field (big) | `.psheet.kbs8 > div.askf.big` | phone: F308, F309 | 346 x 48 | book 400 16px/normal | #6a6256 | rgba(255,255,255,0.35) | 1px solid #cfc6b4 | 18px | none | 4px 8px 4px 14px |  |
| Element .sm8 | `.cb > p.sm8` | phone: F309 | 346 x 24.1 | book 400 16.62px/24.11px | #6a6256 | none | none | 0px | none | 0px | An old name for the people of Manhattan… |
| Note editor | `.psheet.kbs8 > div.ned` | phone: F310 | 346 x 34 | book 400 16px/normal | #1a1712 | none | bottom: 1px solid #cfc6b4 | 0px | none | 2px 0px 8px |  |
| Typed text | `.ned > span.typed` | phone: F310 | 104.9 x 22 | book 400 16.5px/normal italic | #2a251e | none | none | 0px | none | 0px | The sea as a spell |
| Text caret | `.typed > i.caret` | phone: F310 | 1.5 x 18 | book 400 16.5px/normal italic | #2a251e | #1a1712 | none | 0px | none | 0px |  |

