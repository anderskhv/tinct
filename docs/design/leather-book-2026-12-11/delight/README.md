# Delight study — leather book

Design reference only. Nothing here changes the app.

Eight moments that make the leather book behave like a book: opening the cover, turning a page,
the ribbon bookmark, lifting the corner, thumbing the stack, ink highlights, finishing the book, and
the headband plus a pool of light. `study.html` shows each one before and after, with its timing,
light and shade, cost and production notes, and the four open decisions.

- `index.html` — the plate reference (forked from `../plate/index.html`) with the study layer loaded.
- `delight.js` — every study as a pure function of time: `study.setup(name, 'before'|'after')`, then `study.frame(ms)`.
  `?play=turn` (or open, ribbon, peek, thumb, ink, finish) plays one live; `?clean=1` hides the tools.
- `capture.cjs` — records the studies frame by frame with Playwright and encodes with ffmpeg.
- `media/` — the before/after videos (1080 × 676, H.264) and stills used by `study.html`.

Serve `docs/design/leather-book-2026-12-11/` (for example `python3 -m http.server 8765`) and open
`/delight/study.html` or `/delight/index.html?play=open&progress=0`.
