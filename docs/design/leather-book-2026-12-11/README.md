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
