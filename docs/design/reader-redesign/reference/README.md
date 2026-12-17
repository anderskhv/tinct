# Reference pages

What this folder is: one live HTML page per frame (351), drawing exactly what the frame picture shows, so every element can be inspected in a browser.
When to read it: whenever a picture in `../frames/` does not tell you a size, a colour, a font or how a part is built. Open the page with the same id and inspect.
What it is not: app code. The pictures plus `../tokens/` are the contract; these pages are the inspectable drawing of that contract.

## 1. How to use it

1. Find the frame id (for example `F088`) in `../frames.json` or in `index.html`.
2. Open `reference/F088-<name>.html` in Chromium. Set the window to the viewport named in the comment at the top of the file (device toolbar in DevTools). The page is drawn at a fixed size and does not respond to other sizes.
3. Inspect any element: the Computed pane gives its exact values. The same values are tabulated in `../tokens/measurements.md`.
4. Take colours and recurring sizes from `../tokens/tokens.css`, not from the page. The tokens are authoritative. Where a page and a token differ, `../tokens/inconsistencies.md` explains why and the token wins.
5. Build the app's own components. Do not copy this markup or these class names into the app: they are the designer's drawing shorthand. Test ids and component names come from `../build/STATE-PAGE.md`.

Order of authority: `../DESIGN-RULES.md`, then `../tokens/` (with `inconsistencies.md`), then the picture, then the reference page.

## 2. What is here

| Path | What it is |
|---|---|
| `Fnnn-<name>.html` | One page per frame, 351 in all. Static: no script runs. Animations are frozen at the moment the picture shows. |
| `index.html` | All frames by section, with a thumbnail and links to the page and to the picture. |
| `manifest.json` | For each frame: id, name, file, picture, viewport, device scale, theme, layout, stylesheet, source set, section, caption. |
| `fidelity.json` | Pixel comparison of every page with its picture. |
| `css/reader.css` | The one shared stylesheet (95 KB): the kit and every later correction merged in cascade order. Used by 304 pages. |
| `css/audio.css` | Stylesheet of the 45 audio pages (13 KB). They were drawn on their own board that reuses class names with other rules, so they cannot share `reader.css`. |
| `css/opening-motion.css`, `css/phone-cover.css` | Stylesheets of the two stills F001 and F003. |
| `assets/` | 31 pictures (covers, portraits, textures), each stored once and named by its content hash. `assets/index.json` lists them. |

Counts: 143 two-page spread 1440 × 900, 121 phone upright 390 × 844, 74 margin reader 1440 × 900, 4 compare 1440 × 900 (desktop only), 2 phone sideways 844 × 390, 2 tablet upright 1024 × 1366, 1 desktop opening motion (stage 1240 × 741), 1 phone cover (drawn at 301 × 621), 1 tablet flat 1366 × 1024, 1 narrow window 1100 × 760, the two-page spread (re-drawn 17 Dec 2026), 1 desktop sheet 1440 × 900 (not a reader layout). Themes: 335 Book, 12 Dark (charcoal), 2 e-ink, 1 Light, 1 White. Folder size: 13.5 MB.

Each page starts with a comment that gives: frame id and name, caption, section, viewport, device scale, theme, layout, the picture it matches and its stylesheet.

Fonts: the pages load EB Garamond (and, on the Font panel pages, the sample faces) from Google Fonts. Without a network the browser falls back to Georgia and every measure shifts; measure only with the fonts loaded.

## 3. Fidelity

Every page was screenshotted at its native viewport and device scale and compared with its picture. Result: **351 of 351 pass**, 0 fail. 224 pages have no pixel beyond the tolerance; 32 are identical bit for bit.

| Rule | Value |
|---|---|
| A pixel differs when | any colour channel is more than 16 of 255 away |
| A page passes when | fewer than 0.5% of its pixels differ, and no 48 x 48 device-pixel tile has 10% or more differing pixels |
| Largest share of differing pixels | F003 0.4289%, F074 0.33%, F121 0.0786% |
| Worst single tile | F003 7.29%, F074 6.12%, F009 6.03% |

What the remaining differences are: sub-pixel anti-aliasing of letter-spaced titles and of text under a transform. No element is missing, moved or recoloured on any page.

To check again, run the compare script of `../build/COMPARE.md` in reference mode.

## 4. Things to know before you trust a detail

| # | Fact | What it means for you |
|---|---|---|
| 1 | The pages have no doctype on purpose. The design sheets were drawn in quirks mode; a doctype moves text by a fraction of a pixel in 39 frames. | Do not carry quirks mode into the app. Use the computed numbers in `../tokens/measurements.md`; they hold in standards mode. |
| 2 | In quirks mode class names ignore case. A rule for `.r` (settings row) also matches the right page `.pg.R`. This drew a stray 1px line and 6px padding on the right page in the spread frames that have a panel open. | The stray line is not design. See `../tokens/inconsistencies.md` row 12. When you read a rule in `reader.css`, check the Computed pane, not the rule alone. |
| 3 | The pages name no language, so `hyphens:auto` never hyphenates. | Hyphenate book text exactly as production does today (`../DESIGN-RULES.md` 2.4). For the comparison the state page turns hyphenation off, so the screenshot breaks lines as the picture does (`../build/STATE-PAGE.md` § 3, key `hyphenation`). |
| 4 | `reader.css` holds rules from nine drawing boards. A rule that only one board had is written `:where(.rs-<board>) …` and switches on the `rs-<board>` class of `<html>`. `:where` adds no specificity. Some rules in the file match nothing; they are harmless. | The scope classes are bookkeeping. They are not themes or layouts. Section 5 lists them. |
| 5 | Elements the drawing had hidden with `display:none` were removed when their removal changed nothing. F247 keeps six hidden elements because sibling rules depend on them. | An element you expect may simply not be in this state's page. Look at the frame of the state that shows it. |
| 5a | A node of a page that the picture does not show is not design. This covers every node with `display:none`, `visibility:hidden` or opacity 0, every node covered by another, and every node outside the window. Some pages keep such nodes from the drawing they were made from (F001 keeps the title page under the closed cover and a hidden "← Library" line; F247 keeps six hidden elements). | Build only what the picture shows and what `../states/STATES.md` says. Never copy a control or a word from a node the picture does not show. The shelf of library books and the "add to shelf" link were removed from F001: the reader has no shelf control (`../DESIGN-RULES.md` section 14). |
| 6 | Book text is one long column flow; a page shows one column of it. Other columns sit off-screen (negative x, or x beyond the window). | Ignore boxes outside the viewport when you inspect. |
| 7 | Highlight strokes are inline SVG in a `div.kmark` placed behind the text. They are the output of the production marker (`app/src/lab/careHighlight.ts`) with the inks in `../tokens/tokens.css`. | Do not copy the SVG. Call the marker with the token inks. |
| 8 | Engraved initials are inline SVG in `.dc`. The full set is in `../build/data/initials/`. | Use the data set, not the inline copy. |
| 9 | F001 (desktop opening) and F003 (phone cover) are stills of a motion. They are drawn at fractional sizes (1240 x 740.55 and 300.5 x 621.03 CSS px) and shifted by 1px and 0.8px to land on the picture's pixel grid. | They show one moment only. The motion is specified in `../spec/MOTION.md`. Do not measure layout from these two pages. |
| 10 | F023 (the leaf turns) and the audio pages were captured during a 280ms colour fade of the words. The pages show the settled colours. | Word colours: `--nr-audio-trail` and `--nr-audio-word`. |
| 11 | The audio pages redraw the reading page from their own board. Small values differ from the kit (rule opacity, book shadow, Dark colours). | For the page itself use a non-audio frame. `../tokens/inconsistencies.md` rows 1, 13, 14. |
| 12 | Seven frames show a teal cloth for Moby-Dick; some panel frames show the margin reader with another sheet geometry. | `../tokens/inconsistencies.md` lists each with the value to build. |
| 13 | Cards, sheets, panels, the selection bar, chat and Talk are drawn in the Book theme only. | Their values in other themes are in `../tokens/tokens.css`, marked `(designer default)`. |
| 14 | The cover picture of Moby-Dick spells the title "Moby Dick", without a hyphen. It is production's cover file, shown as it is. | Do not change the cover. Every title the reader sets in type is "Moby-Dick", with the hyphen. |
| 15 | The pages draw e-ink (F320, F322) and the themes with drawing classes on the page. | In the app e-ink is `data-eink="true"` on `<html>` over the chosen theme, and a theme is `data-theme` (`../tokens/tokens.css`, head comment). |

## 5. Scope classes on `<html>`

| Class | Frames | Drawn on |
|---|---|---|
| `rs-opening` | F001 | the desktop opening still |
| `rs-round7` | F002, F004–F012, F014–F019, F024, F026–F027, F033, F056, F060, F074–F076, F089, F102–F107, F181–F182 | title page, margin reader, returning, asking |
| `rs-cover` | F003 | the phone cover still |
| `rs-round8` | F013, F034, F036–F054, F082–F087, F091–F096, F108–F110, F252–F255, F268, F273–F277, F281–F283, F287–F292, F296–F297, F300–F310, F330–F331, F334–F337 | define, limits, errors, Bible, The End, accessibility |
| `rs-kit` | F020–F022, F025, F032, F035, F055, F058–F059, F061, F077–F078, F088, F090, F316–F322 | the shared kit: reading pages, cards, themes |
| `rs-audio` | F023, F213–F249, F262–F267, F270 | audio ribbon, word by word, endings (own stylesheet) |
| `rs-gaps3` | F028–F031, F298–F299, F327, F329 | progress foot, free mode, Modern English waiting |
| `rs-edges` | F057, F062, F271–F272, F338–F345 | long titles, verse, plays, letters, offline, loading |
| `rs-gaps1` | F063–F073, F097–F101 | selection, More, highlights, share |
| `rs-misc` | F079–F081, F323–F325, F328, F332–F333, F346–F351 | Compare, initials, cloth, your own PDF, note frames |
| `rs-contents` | F111–F142, F311–F314 | contents, search, notes & highlights |
| `rs-panels` | F143–F180, F183–F212, F250–F251, F256–F261, F269, F278–F280, F284–F286, F293–F295, F315, F326 | Aa, t menu, settings, chat, Talk, catch me up, reading now, their error and limit states |

## 6. Class vocabulary

The classes you will meet when you inspect a page. A class marked with a digit (`…7`, `…8`) is a later addition and behaves like any other.

### Theme

| Class | Meaning |
|---|---|
| `.kt` | Theme root. Carries the theme custom properties. Always paired with one t-* class. |
| `.t-book` | Book theme (default). |
| `.t-light` | Light theme. |
| `.t-white` | White theme. |
| `.t-dark` | Dark (charcoal) theme. |
| `.t-eink` | e-ink theme. |
| `.gold` | Marks a frame that uses the gold "your note" numbers (all current frames do; no visual effect by itself). |

### Layout surfaces

| Class | Meaning |
|---|---|
| `.cv` | Canvas of a desktop frame (the whole 1440 x 900 window). |
| `.room` | The plain room behind the book (spread). |
| `.lamp` | Soft lamp light over the room (spread). |
| `.book` | The open book: holds cloth, pages and fold. |
| `.cloth` | The cloth board showing round the pages. |
| `.block` | The paper block (page edges) under the two pages. |
| `.pg` | One page of the spread. L = left page, R = right page. |
| `.plain` | A page with no running head and no folio (title page, frontispiece). |
| `.sh` | Page shading layer (lamp from the left, gutter shadow). |
| `.fold` | The fold line between the two pages. |
| `.win` | Text window of a page: the area the text may occupy. |
| `.flowwin` | Clipping box of the text window. |
| `.flow` | The column flow. One column per page; the frame shows a slice of it. |
| `.rh` | Running head (book title left page, chapter name right page). |
| `.fol` | Folio (page number). |
| `.foot` | Line under the book: progress ("14% of chapter") or a quiet line. |
| `.tog` | Progress text in the foot; a tap switches chapter/book. |
| `.mr` | Margin reader canvas. (Inside .tm the same class name is one menu row.) |
| `.mrs` | Margin reader scroll area (under the header). |
| `.mrc` | Margin reader scroll content (page sheets + notes column). |
| `.mpage` | One chapter sheet of the margin reader. |
| `.endsheet` | A sheet that ends with the chapter-end line. |
| `.mnotes` | Notes column of the margin reader (300 px, right of the sheet). |
| `.mroom` | Room behind the margin reader sheet (panel frames). |
| `.mscroll` | Margin reader scroll area (panel frames). |
| `.mtxt` | Text block of the margin reader sheet (panel frames). |
| `.mcol` | Notes column (panel frames). |
| `.ph` | Phone canvas (390 x 844). |
| `.ptop` | Phone top bar. |
| `.pill` | Chapter pill in the phone top bar. |
| `.cv2` | The small "v" in the chapter pill. |
| `.ic` | Icon group at the right of the phone top bar; on the audio ribbon, one icon button. |
| `.pt` | The "t" button in the phone top bar. |
| `.pbody` | Phone text area. |
| `.pflowwin` | Clipping box of the phone text area. |
| `.pflow` | Phone column flow (one column per page). |
| `.pfoot` | Phone foot line ("page 3 of 20 . 11% of chapter") or a quiet line. |
| `.side` | Phone sideways canvas. |
| `.sroom` | Room behind the sideways sheet. |
| `.spg` | Sideways page sheet. |
| `.stx` | Sideways text block. |
| `.snums` | Sideways margin-number column. |
| `.snum` | One sideways margin number. |
| `.tab` | On .cv: tablet-upright variant. In the header: the control whose panel is open. |
| `.tfl8` | Tablet-flat variant of the spread. |
| `.fullscr` | Full-screen frame (no header). |
| `.notop` | Phone frame without the top bar. |
| `.full7` | Phone full-screen page (title page). |

### Header

| Class | Meaning |
|---|---|
| `.chrome` | Layer that holds header and foot. |
| `.hdr` | Desktop header bar (56 px). |
| `.dim` | Header dimmed while reading. |
| `.back` | Back arrow at the left of the header. |
| `.trig` | Centre control of the header: book title . chapter. |
| `.bk` | Book title in the header. |
| `.dot` | The middle dot between book title and chapter. |
| `.ed` | Edition control in the header ("· original · 1851 ∨"). |
| `.where` | Chapter text shown in the audio frames' header. |
| `.v` | The small "v" after the chapter name. |
| `.hicons` | Icon group at the right of the header. |
| `.hi` | One header icon (hi-play, hi-aa, hi-t name which). |
| `.hic` | Header icon group in the audio frames. |
| `.ht` | The "t" in the header. |
| `.dot8` | Dot on the "t": a follow request is waiting. |
| `.fsw` | Original . Modern switch in the header (free mode). |

### Book text and notes on the page

| Class | Meaning |
|---|---|
| `.op` | Chapter head block. |
| `.bt` | Book title in spaced capitals. |
| `.rule` | Tapered rule under the book title. |
| `.ch` | "CHAPTER 1." line. |
| `.cn` | Chapter name in italic. |
| `.ai` | The primer line under the chapter name ("⁂ primer . summary"). |
| `.ast` | The ⁂ sign. |
| `.long` | Chapter head with a long book title (set smaller, two lines). |
| `.arg` | A long chapter name set whole ("argument"). |
| `.credit` | "Modern English made by AI" credit under the chapter head. |
| `.first` | First paragraph of a chapter (holds the initial). |
| `.dc` | The engraved initial (drop cap). |
| `.sr` | Screen-reader copy of the initial letter. |
| `.sc` | Small-caps opening words. |
| `.txt` | Body text container. |
| `.chbreak` | Break between two chapters in one flow. |
| `.anc` | A passage that carries a note (anchor). Its number sits in the margin. |
| `.aw` | An anchor that belongs to an AI note. |
| `.mine` | Belongs to the reader (your note / your number). |
| `.sel` | Selected text. |
| `.sel2` | A saved highlight that is selected again. |
| `.w` | One word (audio frames). r = already read, c = current word. |
| `.kmark` | Highlight marker stroke (inline SVG behind the words). |
| `.hl-ochre` | Highlight, soft ochre (default). |
| `.hl-gold` | Highlight, yellow. |
| `.hl-rose` | Highlight, rose. |
| `.hl-sage` | Highlight, sage. |
| `.hl-sky` | Highlight, sky. |
| `.hl-lav` | Highlight, lavender. |
| `.mk` | Margin number on the spread and phone. |
| `.mn` | One note in the margin reader's notes column. |
| `.k` | The note's number. |
| `.mlb` | The note's label ("explain", "your note"). |
| `.tx` | The note's text. |
| `.endtx` | Last lines of a chapter. |
| `.tail` | Chapter end block: ⁂ and the actions line. |
| `.acts2` | Chapter end actions ("summary . next chapter →"). |
| `.acts` | Chapter end actions (audio frames). |
| `.nx` | "next chapter →". |
| `.endflow` | Flow that ends with the chapter end block. |
| `.quiet` | A quiet line: italic serif sentence with a small-caps link. |
| `.endq` | Quiet account line under the chapter end. |
| `.qrule` | Short rule above a quiet line. |
| `.ql8` | Quiet line in the foot ("continue from chapter 4"). |
| `.mql8` | Strip that holds the quiet line at the foot of the margin reader. |
| `.solo` | Quiet line made of the link only. |
| `.ql8f` | Quiet line inside the Talk panel. |
| `.ql8c` | Quiet line inside a list row. |
| `.ql8a` | Quiet status line inside a card ("I'll look that up."). |
| `.tip8` | Key hint line in full screen. |
| `.finding8` | State: finding your place (page shown faint). |
| `.vs` | A verse (Bible). |
| `.vn8` | Verse number. |
| `.vs8` | Verse paragraph. |
| `.pl8` | Poetry line (Psalms). |
| `.f` | Poetry line continuation. |
| `.bhd0` | "THE BIBLE" over a book head. |
| `.bhd` | Bible chapter head ("Psalm 23"). |
| `.theend8` | The End page. |
| `.dates` | "begun . finished" dates on The End page. |

### Title page and introduction

| Class | Meaning |
|---|---|
| `.frontis` | Frontispiece (cover picture) on the left page. |
| `.fr` | Frame round the cover picture. |
| `.tpb8` | Back arrow on the title page. |
| `.tpflow` | Title page flow (title, author, introduction). |
| `.tpm` | Title block. |
| `.au` | Author name in spaced capitals. |
| `.ti` | Book title. |
| `.st` | Subtitle. (In panels: the panel title.) |
| `.eds` | Edition pills. |
| `.on` | The chosen item (edition pill, tab, theme, speed). |
| `.hov` | Edition pill under the pointer. |
| `.diff` | Difficulty dots line. |
| `.sample` | Sample sentence of the chosen edition. |
| `.wb8` | "the whole book . primer . summary" line. |
| `.tpq` | Quiet line on the title page. |
| `.off` | Offline variant. |
| `.auth7` | Author block. |
| `.atx` | Author text column. |
| `.alab` | "the author" label. |
| `.an` | Author name. |
| `.ao` | Author one-line description. |
| `.abio` | Author paragraph. |
| `.sub` | Introduction head. |
| `.ih` | Introduction head with rule. |
| `.tr` | Tapered rule under a head. |
| `.op1` | First paragraph of the introduction. |
| `.sub2` | Section label ("structure", "people and ideas"). |
| `.pi` | Structure item. |
| `.rr` | Chapter range in a structure item. |
| `.pp` | People/ideas item. |
| `.nm` | Name in a people/ideas item. |

### Selection bar and More

| Class | Meaning |
|---|---|
| `.sbar` | Selection bar. |
| `.b` | One button of the selection bar. |
| `.more` | "More" button. |
| `.sw` | Swatch row. |
| `.ochre` | Swatch: soft ochre. |
| `.rose` | Swatch: rose. |
| `.sage` | Swatch: sage. |
| `.sky` | Swatch: sky. |
| `.lav` | Swatch: lavender. |
| `.tip` | Colour name under a swatch. |
| `.rmv8` | "Remove" (on a saved highlight). |
| `.brk8` | Row break of the phone selection bar. |
| `.smore` | The More list. |
| `.mi` | One item of the More list. |
| `.h` | Hint line of a More item. |
| `.grp` | A group of rows (More list, t menu). |

### Cards, sheets and ask fields

| Class | Meaning |
|---|---|
| `.xcard` | Card on the spread (explain, define, ask, your note, primer, summary). |
| `.arrow` | Small arrow that ties a card to its line. |
| `.mc7` | Card in the margin reader's notes column. |
| `.mcard` | Card in the notes column (panel frames). |
| `.psheet` | Phone bottom sheet. |
| `.r5` | Tool sheet variant (chat, Talk, catch me up, reading now). |
| `.kbs8` | Sheet above the keyboard. |
| `.kb8` | Keyboard. |
| `.kr` | Keyboard row. |
| `.scrimp` | Scrim behind a phone sheet. |
| `.grab` | Grab handle of a phone sheet. |
| `.lb` | Card label row. |
| `.lab` | Phone sheet label row. |
| `.x` | Close (x). |
| `.l` | Label. |
| `.cb` | Card body. |
| `.aq` | Your question in an answer. |
| `.aquote` | Quoted passage in an answer. |
| `.quote` | Quotation inside an answer. |
| `.dots8` | Waiting dots. |
| `.caret8` | Caret at the end of an answer that is arriving. |
| `.kept8` | "Kept on this device" line with the typed question. |
| `.tops8` | Top-up choices. |
| `.dw8` | Defined word. |
| `.dsense8` | Sense line of a definition. |
| `.askf` | Ask field. |
| `.big` | Larger variant (phone). |
| `.aph` | Placeholder of the ask field. |
| `.typed` | Typed text. |
| `.caret` | Text caret. |
| `.ab` | The three ask buttons: microphone, Talk, send. |
| `.dict` | Dictation state of the ask field. |
| `.dict8` | Dictation waveform. |
| `.stop8` | Stop button while dictating. |
| `.ned` | Note editor. |
| `.done` | Finished state. |
| `.mynote` | Text of your note. |
| `.ntools` | Note tools row (B, I, list, ask, minimise, delete). |
| `.nask` | "ask" in the note tools. |
| `.ntop` | Top tools of the note card. |
| `.grip` | Drag grip. |
| `.tools` | Panel tools (minimise, close). |
| `.err8` | Error block on the page. |
| `.m` | Error message. |
| `.acts3` | Actions under an error. |
| `.acts4` | Actions under a quiz answer. |
| `.qz` | Quiz block (uploaded PDFs only). |
| `.qn8` | Question counter. |
| `.rep` | Reply to a quiz answer. |

### Panels and their rows

| Class | Meaning |
|---|---|
| `.pan` | Panel under the header (contents). |
| `.s-a` | Contents panel shape. |
| `.scrimd` | Scrim behind a desktop panel. |
| `.scrim` | Scrim behind a hanging panel. |
| `.lite` | Light scrim. |
| `.clipa` | Clipping box of a panel. |
| `.cswitch` | Switch row: contents . notes & highlights, search and close. |
| `.tb-i` | Icon button in the switch row. |
| `.x2` | Close in the switch row. |
| `.srch` | Search button. |
| `.bk8` | Back arrow left of the search field. |
| `.tb-field` | Search field. |
| `.lst` | List area. |
| `.lin` | List inner. |
| `.chs` | Chapter list. |
| `.row` | Chapter row. |
| `.read` | Row of a chapter that was read. |
| `.cur` | Current row / current crumb. |
| `.no` | Chapter number. |
| `.tt` | Chapter title. |
| `.ck8` | Check mark of a read chapter. |
| `.mkg` | Marks of a row (% read, notes count). |
| `.pm` | Percent read. |
| `.bar` | Progress bar under the current row. |
| `.fm` | Front matter list. |
| `.fmr` | Front matter row. |
| `.fo` | Roman folio of a front matter row. |
| `.ld` | Leader dots. |
| `.pdrop` | Phone panel that drops from the chapter pill. |
| `.full` | Full-page variant. |
| `.r5p` | Phone panel variant. |
| `.open` | Opened control. |
| `.opened` | Frame state: a panel is open. |
| `.crumb` | Breadcrumb (Bible). |
| `.lk` | Breadcrumb link. |
| `.place` | "your place" link. |
| `.bhead` | Bible book head in contents. |
| `.bsw` | "other books" switch. |
| `.bs` | Book summary line ("150 psalms . 18 read"). |
| `.thead` | Testament head. |
| `.grow` | Group row. |
| `.gn` | Group name. |
| `.gp` | Group progress. |
| `.chev` | Chevron. |
| `.brow` | Bible book row. |
| `.bn` | Bible book name. |
| `.nextg` | Next group link. |
| `.crow` | Chapter number grid row. |
| `.crumbs2` | Breadcrumb in search results. |
| `.scope` | Search scope tabs. |
| `.srow` | Search result row. |
| `.shd` | Search result group head. |
| `.shit` | One search hit. |
| `.shw` | Where the hit is. |
| `.vs2` | Verse hit. |
| `.nhtabs` | Notes & highlights tabs. |
| `.nhact` | Copy all / Download. |
| `.nhh` | Notes & highlights chapter head. |
| `.cnt` | Count. |
| `.nhi` | One entry. |
| `.nq` | Quoted passage of an entry. |
| `.mkr` | Marker stroke under a quoted passage. |
| `.nn` | Note text of an entry. |
| `.go` | Page link of an entry. |
| `.del` | Delete. |
| `.nhsum8` | Summary line ("301 entries . 10 chapters"). |
| `.chev8` | Fold chevron of a chapter group. |
| `.und8` | Undo row. |
| `.rnow` | Reading now panel. |
| `.slab` | Panel label. |
| `.rbook` | Book row in reading now. |
| `.rlib` | Library row. |
| `.mrow` | Row in reading now. |
| `.lib` | "library" link. |
| `.ar` | Arrow. |
| `.bk3` | Book in the phone switcher. |
| `.t3` | Book title in the switcher. |
| `.c3` | Chapter line in the switcher. |
| `.pdf8` | PDF tag. |
| `.hang` | Panel that hangs from the right of the header (Aa, t, chat, Talk, catch me up). |
| `.phang` | Phone panel that flows from the top bar (t menu). |
| `.tm8` | t-menu variant of the phone panel. |
| `.psh` | Phone settings sheet. |
| `.sh-h` | Panel head row. |
| `.bka` | Back arrow in a panel head. |
| `.sb` | Panel body. |
| `.sl` | Section label. |
| `.r` | Settings row. |
| `.ck` | Row that can be ticked. |
| `.lay` | Layout row. |
| `.li` | Layout icon. |
| `.lab2` | Row label. |
| `.val` | Row value. |
| `.chv` | Row chevron. |
| `.chk` | Check mark. |
| `.tk2` | Tick at the right of a row. |
| `.rgap` | Gap between row groups. |
| `.thm` | Theme chooser. |
| `.sld` | Slider row. |
| `.aA` | Small / large A at the ends of the size slider. |
| `.trk` | Slider track (also the audio progress track). |
| `.si` | Slider icon. |
| `.num` | Slider value. |
| `.quietlink` | "restore defaults". |
| `.hint2` | Hint text. |
| `.edn` | Edition name. |
| `.dots` | Difficulty dots. |
| `.tabs2` | Tabs (This book . General). |
| `.ta2` | Text area. |
| `.mic` | Microphone in a text area. |
| `.lgrid` | Answer-length grid. |
| `.hd` | Grid column head. |
| `.c` | Grid cell. |
| `.rlink` | "Reset to defaults". |
| `.uplrow` | "Your instructions" row. |
| `.upl` | "Upload .md". |
| `.peract` | "Per action" fold. |
| `.spd8` | Speed list in Audio settings. |
| `.tm` | t menu. |
| `.split` | Chat | Talk split row. |
| `.ic2` | Menu icon. |
| `.aiuse8` | AI use row with the usage bar. |
| `.t` | Usage bar track. |
| `.lb2` | Hanging panel label row ("chat", "talk", "catch me up"). |
| `.thread` | Chat thread. |
| `.div` | Chapter divider in a thread. |
| `.q` | Your message. |
| `.a` | Answer. |
| `.more8` | "4 earlier messages". |
| `.footask` | Ask field at the foot of a panel. |
| `.talk` | Talk panel body. |
| `.orb` | Talk orb. |
| `.stat` | Talk status ("Listening"). |
| `.ctl` | Talk controls. |
| `.end` | End call. |
| `.faint` | Faint state. |
| `.think` | Thinking state. |
| `.tmini8` | Minimised Talk. |
| `.cu` | Catch me up body. |
| `.tl` | Timeline. (On the audio ribbon tray: the "speed" label.) |
| `.e` | Timeline entry. |
| `.s` | Entry text. |
| `.line` | One-line entry. |
| `.here` | "You are here" entry. |
| `.up` | Card moved up in the notes column. |
| `.wide` | Wide notes-column card. |

### Audio

| Class | Meaning |
|---|---|
| `.rib` | Audio ribbon. |
| `.ribM` | Ribbon holder, margin reader. |
| `.ribP` | Ribbon holder, phone. |
| `.rb` | Book with a ribbon. |
| `.pp` | Play / pause. |
| `.spin` | Loading spinner. |
| `.sep` | Separator. |
| `.ttl` | "ai narration . chapter" title. |
| `.ain8` | "ai narration" label. |
| `.dt8` | Dot. |
| `.mid` | Middle column of the phone ribbon. |
| `.p` | Phone variant. |
| `.tm` | Time ("0:28 / 14:12"). (In a hanging panel .tm is the t menu.) |
| `.chipw` | Speed chip holder. |
| `.chip` | Speed chip. |
| `.tray1` | Speed tray. |
| `.sl8` | Audio settings icon. |
| `.rmsg` | Message on the ribbon. |
| `.te` | Message text. |
| `.has-msg` | Ribbon that shows a message. |
| `.cancel` | "cancel" while loading. |
| `.endst` | End state of the ribbon. |
| `.epi-q` | Quiet line at the end of the book. |
| `.pwin` | Phone text window (audio frames). |
| `.clip` | Clipping box. |
| `.pic` | Phone top-bar icons (audio frames). |
| `.leaf` | The turning leaf. |
| `.lsh` | Shade on the turning leaf. |

### Compare

| Class | Meaning |
|---|---|
| `.cwin` | Compare text window. |
| `.edl` | Edition label over a page. |
| `.cmpmk` | Paragraph mark between the pages. |
| `.pn` | Paragraph number. |
| `.ccell` | Compare cell. |

### Share

| Class | Meaning |
|---|---|
| `.shs` | Share sheet. |
| `.sh1` | Share title. |
| `.pv` | Preview. |
| `.opts` | Options. |
| `.tgl` | Toggle. |
| `.shacts` | Share actions. |
| `.qpage` | Shared-card page. |
| `.qimg` | Shared card image. |
| `.qh` | Card head. |
| `.qq` | Quoted passage. |
| `.ctx` | Surrounding text. |
| `.tg` | Card foot. |

### Modern English waiting page

| Class | Meaning |
|---|---|
| `.wait` | Modern English waiting page. |
| `.wt` | Book title. |
| `.wc` | Chapter. |
| `.we` | Edition name. |
| `.wl` | Status line. |
| `.wbar` | Progress bar. |
| `.wm2` | Progress text. |
| `.wfine` | Fine print. |
| `.wlink` | "read the original meanwhile". |

### Your own PDF

| Class | Meaning |
|---|---|
| `.prep8` | PDF being prepared. |
| `.ps` | PDF line. |
| `.pdfs` | PDF page. |
| `.pdh` | PDF page head. |
| `.pdx` | PDF page text. |
| `.pdn` | PDF page number. |

### Other

| Class | Meaning |
|---|---|
| `.zoomw` | Zoomed detail frame. |
| `.csheet` | Cloth colour sheet. |
| `.nums` | Frame with margin numbers on the phone. |
| `.dark` | Dark control state. |
| `.sp` | Spread canvas (audio frames) / author line on the cover. |
| `.wrap` | Wrapper of a still frame. |
