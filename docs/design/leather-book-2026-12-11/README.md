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
