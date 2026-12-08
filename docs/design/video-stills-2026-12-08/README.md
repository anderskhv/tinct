# Video stills: the new reader, two-page spread

High-resolution stills of the reader redesign for use in a video. These are the approved design drawings, not screenshots of the live app (the new reader is built but not switched on yet).

Every still is 4320 × 2700 px (16:10, three times the 1440 × 900 design size), PNG, rendered from the design's reference pages with EB Garamond loaded.

| File | What it shows |
|---|---|
| `01-chapter-opens-F008-…png` | Moby-Dick, chapter 1 opening on the right page: title, ruled line, chapter head, illuminated drop cap. Full screen, no bar. The cleanest hero shot. |
| `02-reading-F028-…png` | Mid-chapter reading with the bar on top: underlined passages with numbered margin marks, % of chapter at the foot. |
| `03-explain-F088-…png` | A passage explained in place: a small card under "lath and plaster" with a follow-up field. |
| `04-chat-F184-…png` | The chat panel opened from the bar, with a two-question conversation about the chapter. |
| `05-listening-F214-…png` | Narration playing: the spoken word lit, read text dimmed, player under the book. |
| `06-psalm-23-F289-…png` | The Bible in its oxblood cloth: Psalm 23 set as poetry, verse numbers, drop cap. |
| `07-dark-F319-…png` | The same reading spread in the dark theme. |

## Using them in a video

- For a 16:9 frame (3840 × 2160 or 1920 × 1080), scale to fit the height and let the dark background fill the sides, or crop 1/18 of the height off the top and bottom. Cropping is safe for 01; on the others it trims the top bar.
- The dark green or blue around the book is the "cloth" of each book's binding; it is part of the design, not a background to remove.
- Slow push-ins and pans work well at this resolution: a 2× zoom on any area is still sharper than 4K.

## More frames or other sizes

There are 351 design frames, 143 of them two-page spreads. Browse them all in `../reader-redesign/frames/` (1440 × 900 PNGs) or `../reader-redesign/reference/index.html`. To render any of them sharp, add its id to `PICKS` in `render.cjs` and run, from the repository root:

```
node docs/design/video-stills-2026-12-08/render.cjs 3        # scale 3 = 4320 × 2700; 2 = 2880 × 1800
node docs/design/video-stills-2026-12-08/render.cjs 3 F088   # only one frame
```

It needs Playwright with Chromium and network access to Google Fonts (it stops if the book font fails to load).
