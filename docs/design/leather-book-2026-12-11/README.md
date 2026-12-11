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

The owner asked for a single-page view in the same style: the layout the redesign uses on a phone held upright, a tablet held upright and a narrow desktop window.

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
