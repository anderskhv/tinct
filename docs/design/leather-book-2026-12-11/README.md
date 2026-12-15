# Leather-bound reading view (experiment, 11 December 2026)

What a Compare page could look like if the book were a real object: Romeo and Juliet, Act 1 Scene 4, the same layout and text as today's reader (no paragraph numbers), set on materials painted by Grok (`grok-imagine-image-2.0`). Nothing is built; this is a look study.

| Image | Book | Desk |
|---|---|---|
| `1-brown-calf-on-walnut.jpg` | Dark brown calf, gold ribbon | Oiled walnut, lamplight from the upper left |
| `2-oxblood-on-green-leather-desk.jpg` | Oxblood calf, gold ribbon | Green tooled-leather desk inset |
| `3-green-morocco-on-felt.jpg` | Green straight-grain morocco, burgundy ribbon | Charcoal wool felt |
| `4-navy-on-linen.jpg` | Navy pebble-grain, ivory ribbon | Oatmeal linen, daylight |

## How it is made

Grok paints only the **materials**: four desks, four leathers and one paper (`materials/`, prompts in `jobs.json`). The page itself is HTML: the real text in Literata (the reader's default font), laid on the painted paper with the ink multiplied into it. CSS adds what makes it read as an object: the leather showing as a board around the page block, stacked page edges at the fore-edge, the pages darkening and dipping into the gutter, a crease, headbands, a silk ribbon lying in the gutter, and the book's shadow on the desk.

This split matters for building it: the text stays live (selectable, reflowing, any size), and only a few texture images are added. A single painted photograph of an open book would look more photographic but cannot carry real, changing text.

## Rebuilding

- `./one.sh <id>` paints one material from `jobs.json` into `materials/` (needs `XAI_API_KEY`; uses curl, because Node's fetch drops the large responses through the proxy).
- `python3 make.py` writes one HTML page per variant; `node render.cjs calf-walnut oxblood-green morocco-felt navy-linen` screenshots them into `shots/` at 2x.

## Round 2: photographic (`photographic/`)

The owner found round 1 still looked digital. Round 2 starts from a photograph instead of building the book in CSS.

| Image | Book | Desk |
|---|---|---|
| `photographic/5-photo-brown-calf-on-walnut.jpg` | Brown calf | Walnut, lamplight |
| `photographic/6-photo-oxblood-on-tooled-desk.jpg` | Oxblood calf, deckled page block | Green tooled-leather desk |
| `photographic/7-photo-green-morocco-on-felt.jpg` | Green morocco | Charcoal felt, daylight |
| `photographic/8-photo-navy-on-linen.jpg` | Navy pebble-grain | Linen, daylight |

How:

1. Grok paints an overhead photograph of an open book with blank pages (`jobs.json`, two per material; the best one of each pair is used, the originals are in `photos/`).
2. `geom2.py` finds each page: the spine as the darkest line, the outer edges from a fill of the page, and the top and bottom edges traced column by column, so the dip into the gutter is kept (`geom/`).
3. `textpages.py` and `text.cjs` typeset the passage flat, as two pages with the paragraphs aligned, shrinking the type until it fits.
4. `warp.py` bends the text onto each page: a loft between the traced top and bottom edges, a quarter-cylinder roll into the spine (print foreshortens near the gutter), the edges' curl fading toward mid-page, then prints it into the paper (multiplied, warm black, slight ink spread and uneven density), so it takes the photo's own light and shadow.

`./run.sh <photo id>` runs steps 3 and 4 (about three minutes each). Needs OpenCV and SciPy (`pip install opencv-python-headless scipy`).

What this means for the product: a real reader would not warp live text every frame. The likely route is a fixed set of photographed (or painted) spreads per binding, with the page's geometry known in advance, and the text drawn into that geometry with a WebGL or CSS mesh. The look is achievable; it is a different rendering approach from today's flat pages.

## Round 3: flat and readable (`flat/`)

The owner liked round 2 but asked for readability first: pages that are not too curved, and a background that does not draw the eye.

| Image | Book | Surface |
|---|---|---|
| `flat/9-flat-navy-on-slate.jpg` | Navy | Dark slate cloth |
| `flat/10-flat-brown-calf-on-walnut.jpg` | Brown calf | Dark walnut |
| `flat/11-flat-green-morocco-on-felt.jpg` | Green morocco | Charcoal felt |
| `flat/12-flat-oxblood-on-green.jpg` | Oxblood | Dark green leather |

What changed from round 2:

- **Photographs.** A lay-flat binding lying open: both pages almost flat, a faint shadow at the spine, the book filling the frame on a dark, plain surface in shadow, with soft even light across both pages (`jobs.json`).
- **Bend.** The roll into the spine is a third of round 2's (radius 0.05 of the page), and the edges' curl is weaker and fades faster toward mid-page, so lines read straight.
- **Type.** Reading size: about 54 characters a line, never shrunk to fit; paragraphs that do not fit carry over to the next spread, on both pages together. Ink is darker and crisper.

Same pipeline as round 2 (`./run.sh <photo id>`).

## Round 4: page turn (`turn/`)

The owner asked for a short video of page turns on the round 3 navy book, and whether it would be slower than the redesign's turn.

| File | What it shows |
|---|---|
| `turn/13-turn-600ms.mp4` | Two forward turns (pages 15–16 → 17–18 → 19–20), each at the redesign's `600 ms`, 1920×1080, 60 fps |
| `turn/14-turn-slowed-1800ms.mp4` | The same turns slowed to `1800 ms`, to show the leaf in detail |
| `turn/13-turn-poster.jpg` | One frame mid-turn |

**Speed.** Not slower. The turn uses the same total as the redesign's M-06 (`600 ms`, easing `turn`, cubic-bezier(.45,0,.55,1)). M-06 runs it as two flat `scaleX` halves of `300 ms`; here it is one continuous leaf over `600 ms`, eased once. The interrupt rule (a new turn finishes the running one at once) and reduced motion (`200 ms` cross-fade) would carry over unchanged.

**What it would cost in the app.** The leaf is not CSS `scaleX`: it bends, magnifies as it rises, shades by angle and throws a shadow. In the browser that means drawing the leaf with WebGL or a canvas (a strip mesh hinged at the spine), with the two pages captured as textures at the start of each turn. That runs at 60 fps on current phones and laptops, but costs more battery and memory than M-06, and older phones would need the M-06 fallback. The text itself stays live DOM text whenever the book is at rest; only the leaf is a picture, and only for the `600 ms` it is moving. Each binding adds one photographed background (a few hundred KB as WebP), loaded once and cached.

**How it is made.** `spreads.sh` lays out three consecutive spreads from `rows2.json` on the round 3 navy photo (Act 1, Scene 4, paragraphs 7–30; the Queen Mab speech is split at sentence ends by `splitmab.py` so a page can end inside it). `turn.py` renders the frames: the leaf is a strip hinged at the spine whose angle runs 0 → π on the `turn` easing, with the outer half trailing so the paper bends; each column of the leaf carries a column of the photographed page (front: old right page; back: new left page); a camera above the middle of the frame magnifies the leaf as it rises; the page underneath darkens under a soft shadow. The videos are encoded with ffmpeg (H.264, CRF 18).

```
cd turn && ./spreads.sh
python3 -I turn.py ../flat/geom/navy-2.json fr600 600 sp1.jpg sp2.jpg sp3.jpg
ffmpeg -framerate 60 -i fr600/%05d.png -c:v libx264 -crf 18 -pix_fmt yuv420p -movflags +faststart 13-turn-600ms.mp4
```

## Round 5: single page (`single/`)

The owner asked for a single-page view in the same style. These are the redesign's **paged** one-page layouts: phone upright, tablet upright and a narrow desktop window (DESIGN-RULES 4.2, 4.3, 4.5; MOTION M-07). The **scrolling** single column, the margin reader, is round 6.

| File | What it shows |
|---|---|
| `single/15-single-phone.jpg` | Phone (9:16): one right-hand page close up, a sliver of the facing page and the spine shadow on the left, the page stack on the right; about 40 characters a line |
| `single/16-single-tablet.jpg` | Tablet (3:4): the same view with more of the binding; about 58 characters a line |
| `single/17-single-phone-turn-320ms.mp4` | Two page turns on the phone at the redesign's phone page change (M-07, `320 ms`, easing `turn`) |
| `single/18-single-phone-turn-slowed-1000ms.mp4` | The same turns slowed to `1000 ms` |

- **Photographs.** Grok close-ups of the right-hand page of the navy lay-flat book, page almost flat, soft even light, dark plain surround (`jobs.json`; used: `phone-2`, `tablet-1`).
- **Type.** One edition per page (the original here), running head "ROMEO AND JULIET", folio at the foot. Stage directions marked `_like this_` in the edition data are set in italic. Paragraphs that do not fit go to the next page; the type is never shrunk.
- **Turn.** The page lifts from the outer edge and turns over the spine to the left, leaving the frame; the next page is underneath. Same leaf model as round 4 (`turn1.py`); the back of the leaf is the blank paper. At `320 ms` it is no slower than M-07.

```
cd single
python3 -I geom1.py photos/phone-2.jpg geom/phone-2.json
./page.sh phone-2 40 0 3            # comp/phone-2-p1.jpg .. p3.jpg
./page.sh tablet-1 58 0 1
python3 -I turn1.py geom/phone-2.json photos/phone-2.jpg fr320 320 comp/phone-2-p1.jpg comp/phone-2-p2.jpg comp/phone-2-p3.jpg
```

## Round 6: the scrolling single column (`scroll/`)

The owner pointed out that the single-column view scrolls. In the redesign that is the margin reader (DESIGN-RULES 6; MOTION M-08): the default layout on a wide desktop window, and the layout of a phone held sideways. It is one native scroll through the whole book, with each chapter on its own sheet and a notes column on the right. Nothing is animated while the reader scrolls.

| File | What it shows |
|---|---|
| `scroll/19-scroll-reading.jpg` | Reading mid-scene, header quiet, an Explain note level with its passage (1440×900 at 2×) |
| `scroll/20-scroll-chapter-sheets.jpg` | The end of Act 1 Scene 4 (chapter-end line) and the next sheet, Scene 5, below it; header lit, your note in gold |
| `scroll/21-scroll-video.mp4` | About 12 s: four trackpad flicks with native-style momentum from mid-scene to the next sheet; the header goes quiet after 24px down (`240 ms`) and returns at the chapter-end line (`140 ms`), per M-09 (1920×1200, 60 fps) |

- **Geometry is the frame's** (`tokens/measurements.md`, "Margin reader: 1440 x 900"): header 56px; sheet x 104, width 984, padding 84/182/56 (64 on a sheet that ends a chapter); text 620px from x 286 in EB Garamond 21.5px, line height 1.5; 28px between sheets; notes column x 1118, width 300.
- **Materials.** Three Grok photographs, flattened and graded (`textures.py`): paper as a strip that tiles downwards (graded to the round 3 page colour), navy leather for the border down the spine side and along the top of each sheet (rule 6.4), dark slate linen for the room. The sheet casts a soft shadow on the cloth and darkens slightly toward the spine.
- **Changes from the frames.** The room is dark cloth instead of `#e4ddcd`, so the header and the notes column are set light on dark. The top and bottom fades of the scroll area are shortened to 12px and 16px, because a long fade reads as a dark band on a dark room.
- **No warping.** The paper here is flat, so this view needs no picture of the text. It is plain HTML and CSS: three background images (about 2 MB as JPEG at this size, much less as WebP) over live text. It scrolls natively and costs the same as the current margin reader. `scroll.html` is the working page.

```
cd scroll
python3 -I textures.py
python3 -I make.py ../../../../app/public/data/editions/romeo-and-juliet-original-en.json scroll.html
node still.cjs 19.png "Queen Mab hath@330" 1 2
node rec.cjs fr && ffmpeg -framerate 60 -i fr/%05d.jpg -c:v libx264 -crf 18 -pix_fmt yuv420p -movflags +faststart 21-scroll-video.mp4
```

## Round 7: side by side with the redesign, and the phone (`side-by-side/`)

The owner noted that round 6 looks very close to the redesign and asked to see them side by side, plus a phone version. These are made from the redesign's own reference pages (`../reader-redesign/reference/`), so the content, type, layout and notes are identical; `leather.css` changes only the materials (photographed paper, navy leather for the spine and top borders, dark slate linen for the room, light-on-dark header and notes, shorter fades).

| File | What it shows |
|---|---|
| `side-by-side/22-sbs-desktop-margin-reader.jpg` | F018 (margin reader) next to the leather version |
| `side-by-side/23-sbs-desktop-scroll.mp4` | Both scrolling with the same four flicks, frame for frame (2560 wide, 60 fps) |
| `side-by-side/24-sbs-phone-upright.jpg` | F025 (phone upright) next to a leather phone that scrolls; line breaks are identical |
| `side-by-side/25-phone-upright-scroll.mp4` | The leather phone scrolling (780×1688, 60 fps) |
| `side-by-side/26-sbs-phone-sideways.jpg` | F026 (phone sideways, the redesign's margin reader on the phone) next to the leather version |

- **What differs.** Only the materials. Layout, type, measure, notes and motion are the redesign's.
- **The scrolling phone (`phone-scroll.css`).** The redesign pages the phone held upright (DESIGN-RULES 4.3, MOTION M-07). This version turns that page into one scrolling sheet, as the margin reader works: the column flow becomes a single column, the sheet starts with the leather top border and slides under the top bar, a leather strip runs down the spine side, and the progress foot ("page 3 of 20 · 11% of chapter") is dropped as in the margin reader. It needs an owner decision to replace the paged phone.

```
cd side-by-side
R=../../reader-redesign/reference
node orig.cjs $PWD/$R/F018-mr-read.html 1440 900 1 o-F018.png
node skin.cjs $PWD/$R/F018-mr-read.html 1440 900 1 l-F018.png
node skin.cjs $PWD/$R/F025-rd-phone2.html 390 844 2 l-F025.png "Coenties Slip@20"     # phone, scrolling
node compose.cjs o-F018.png l-F018.png 1440 900 "Redesign" "Leather" sbs.png 1
node dual.cjs dfr                                                                     # side-by-side scroll frames
```

## Round 8: only the book swapped (`spread-swap/`)

The owner sent a screenshot of the two-page spread and asked for a version where only the book is replaced by the photographed book, with nothing else changed.

| File | What it is |
|---|---|
| `spread-swap/27-before-spread.png` | The owner's screenshot (1440×900) |
| `spread-swap/28-after-spread-leather-book.png` | The same screenshot with the round 3 navy book in place of the drawn book |

`swap.py` maps the navy photo onto the screenshot's book: spine to spine, page block to page block (a separate horizontal scale for each page, under 2% apart), cut to the screenshot's cover outline with its rounded corners. Outside that outline every pixel is the screenshot's own: room, header, arrows, "14% of chapter", the book's shadow. The page content is the screenshot's own too: each page's type area is divided by its own paper (text removed with a max filter) and multiplied into the photographed paper, so text, running heads, folios, margin numbers and underlines keep their exact positions and colours.

```
python3 -I swap.py 27-before-spread.png ../flat/photos/navy-2.jpg 28-after-spread-leather-book.png
```

### Round 8b: the margin reader, same treatment

| File | What it is |
|---|---|
| `spread-swap/29-before-margin-reader.jpg` | The owner's screenshot of the margin reader (the Bible, Genesis 1; 2419×1512) |
| `spread-swap/30-after-margin-reader-leather.png` | The same screenshot with the photographed materials on the sheet |

`swapmr.py`: the sheet's flat paper becomes the photographed paper (round 6 texture, the round 3 page colour); the screenshot's own spine shade and its fade into the room at the bottom are kept (modelled per column and per row and re-applied). The border keeps this book's binding colour (the Bible's oxblood) and takes the grain of the photographed leather. Everything on the sheet is the screenshot's own, multiplied in. Room, header and layout are untouched.

```
python3 -I swapmr.py 29-before-margin-reader.jpg ../scroll/paper.jpg ../scroll/leather.jpg 30-after-margin-reader-leather.png
```

## Round 9: the whole frame in the round 3/4 style (`spread-swap/`)

The owner pointed at the round 4 turn frames (navy book on dark slate cloth) and asked for the whole book in that style rather than on the light square room.

| File | What it is |
|---|---|
| `spread-swap/31-after-spread-dark-style.png` | The spread screenshot: the whole frame is the round 3 photograph, cloth included |
| `spread-swap/32-after-margin-reader-dark-style.jpg` | The margin reader screenshot on the same dark cloth |

- **Spread (`swap2.py`).** The navy photo is mapped over the full 1440×900 frame with the same spine, page and cover registration as round 8, so the cloth surrounds the book. The page content is multiplied in exactly as before. The header, the two page arrows and "14% of chapter" are re-set light on dark at their own positions (`chrome.py`: each pixel's ink amount is measured against the screenshot's local background, row by row, then painted in a light colour).
- **Margin reader (`swapmr2.py`).** The light room becomes the photographed cloth with the photo's soft light from the upper left. The sheet keeps the photographed paper and the spine shade, and now runs off the bottom of the window: the scroll continues, and the last line still fades as in the app. The oxblood board keeps the Bible's binding colour, takes the leather grain and runs the full height; the sheet casts a soft shadow on the cloth. The header is re-set light. Navy would work the same way for a book bound in navy.

Nothing about the layout moves: every line of text, number, underline and control is where the screenshot has it.

```
python3 swap2.py 27-before-spread.png ../flat/photos/navy-2.jpg 31-after-spread-dark-style.png
python3 swapmr2.py 29-before-margin-reader.jpg ../scroll/paper.jpg ../scroll/leather.jpg ../scroll/cloth.jpg 32.png
```

(Both import `chrome.py` from this folder, so run them from here without `-I`.)

## Handoff (`handoff/`)

The owner made the leather book the default look on 11 Dec 2026. Only the physical book changes, on desktop only (spread, Compare, margin reader). Every theme keeps its own room and chrome, Dark gets dark grained paper and no board (15 Dec: boardless Dark stands), and e-ink stays as lines. `handoff/HANDOFF.md` has the scope, the per-theme table, the gates and a ready prompt for the coding session. `leather-grain.webp` and `paper-grain.webp` are the web-ready seamless tiles; `make-tiles.py` rebuilds them.

## Round 10: the green book on a neutral ground (`flat/13-flat-green-on-neutral-ddd8cd.jpg`)

The owner asked for the round 3 green book (`flat/11-…`) on a neutral background, keeping its shadows, and chose the ground `#ddd8cd` (with the swatch's faint grain). `flat/neutral.py` cuts the book out of the felt. It then measures the photo's shadow along each edge of the book (the median across the whole edge, so the felt's texture and blotches drop out) and lays that shadow back along the same edges on the plain ground: deep under the foot, light at the sides, almost none at the head, as in the photo. Book, text and shadow positions are unchanged.

```
python3 neutral.py 11-flat-green-morocco-on-felt.jpg out '#ddd8cd'
```

## Round 11: the kit for production, six covers, taller book, chat dock (`plate/`)

On Anders's request (15 Dec 2026), after a screenshot of the current build: step-by-step instructions for the coding agents, six cover colours, and what the build gets wrong. Start at [`plate/STEPS.md`](plate/STEPS.md).

- **The cast shadow is now part of the plate.** `shadow-shade.webp` is cut from the same photograph. Its reach is computed from the foot line, so its letters stay on clean room colour, and the squeezed shadow is softened so it never reads as a box.
- **Stacks show reading progress by leaving leaves out** of the photograph, never by squeezing them.
- **`imageSmoothingQuality = 'high'` everywhere.** Without it the leather aliases into a weave.
- **Six covers** (`covers.json`, `covers/sheet.jpg`): Forest, Oxblood, Navy, Cognac, Black, Plum. Each is calibrated so the side boards show the chosen colour. Anders decided on 15 Dec that each book takes the nearest one; `cover-map.json` (built by `map-covers.py`) maps all 128 books.
- **Taller book.** One number, `--nr-book-h` (H − 108 since 14 Dec). `?band=` previews other heights, and the plate follows by itself.
- **Chat dock, as production lays it out.** Anders confirmed production's layout on 15 Dec with a screenshot: the book keeps its full height and narrows beside a 280 px panel in the bar's colour. The photograph is no longer squeezed with the text. During the 500 ms it moves as five strips (edges and gutter move, page middles stretch), and when it stops it is redrawn once in idle time; the swap is invisible. Every frame during the motion took ≤ 16.8 ms (`dock.js`).
- **Board redrawn for any room (15 Dec, evening).** The leather keeps only its grain from the photograph, laid on an even light measured by distance from the edge. The felt and the photo's shadow no longer show through (the dark notch under the spine, patches in the head's dip). The stacks' grey leaf lines are lighter, and the cast shadow takes the room's colour, deepened, instead of black. After Anders's second look, the shadow is drawn from the board's own outline (no square corners, no grey band), and the top bar is the room itself (no band, no rule). Third look: a faint wide shade on the room round the book (the edge stays sharp), and the left page stack mirrors the right one (the photo's lit left edge made its leaves nearly invisible).
- **Measured faults in the current build:** weave-like board, squeezed grey stacks, no cast shadow, gutter 119/255 against 206, a pale rim under the head, and a cooler board colour. With chat open, the photo would also be squeezed sideways.

![Book, Forest](plate/45-book-forest-1440.jpg)
![Chat open](plate/49-chat-book-forest-1440.jpg)
![Chat transition](plate/53-chat-transition-strip.jpg)
![Six covers](plate/covers/sheet.jpg)
