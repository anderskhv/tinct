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

## Round 2 (16 December): library, hardcovers, scroll mode, phone

- Studies `fromlib` (variants `before`, `after`, `return`, `scroll`), `row` (still: `flat`, `cased`, `inset`) and `scrollread`.
- `?covers=flat|cased|leather|inset` picks the cover style (`inset` = painting set into the book's leather; recommended).
- `?phone=1` uses the phone layout: one right-hand page, book mode only; at widths above 600 px it uses the tablet layout.
- `?mode=scroll` builds scroll mode: the margin reader as a sheet between two leather rollers, modern | original side by side.
- `library/` holds the production library screenshots (desk, phone) and eight cover paintings; `scroll-text.js` holds Romeo and Juliet 1.4 from the editions.
- `media/j/` holds the round 2 videos (desk 1080 × 676, phone 540 × 1168) and stills.
