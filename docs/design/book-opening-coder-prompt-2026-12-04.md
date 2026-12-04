# Brief: the book opening (library cover → open book)

You are implementing a design that Anders has approved in mockups. This brief describes what changes in **existing** code; most of the machinery already exists. Read the whole brief before starting, then do step 0 and stop.

## The design, in one paragraph

Clicking a cover in the library lifts it off the shelf, flies it to the middle of the screen as a closed book, pauses for a breath, then the cover swings open on its spine. The inside of the cover is the **frontispiece** (the cover's painting, framed as a plate) and it faces the **title page** (title, the edition choice with a live sample sentence, a few quiet links, and "begin reading"). The binding around the pages is the cover's own colour and turns with the cover, so nothing changes colour. A reader who already has a place in the book gets a shorter version that goes straight on to their page in the reader.

## The spec is the mockups

Open these in a browser and play them; where this brief and a mockup disagree, ask.

| File (in `docs/design/`) | What it shows |
|---|---|
| `book-opening-motion-2026-12-04.html` | The motion, playable: first visit, returning reader, close, slow motion ×4, reduced motion. Beat table at the bottom. |
| `book-opening-desktop-2026-12-04.html` | The front matter spreads at rest (spread 2 is the title spread this brief builds). |
| `book-opening-mobile-2026-12-04.html` | Phone: the same pages one at a time. |
| `bible-opening-stress-test-2026-12-04.html` | The same opening for the Bible (four editions, round frontispiece). |
| `design-directions-2026-12-04.html` | Context only: all of the day's directions and which are agreed. |

The mockups were built with scripts in a scratch area, not in this repo. Treat them as the visual target, not as code to copy.

## What exists today (verified 4 December; re-check line numbers)

- **The library is static HTML + plain JS modules**, not React: `app/public/lab/library_2/index.html`, `app.js`, `motion.js`, `catalogue.js`, `styles.css`, served at `/library` (`app/vite.config.ts` ~302).
- **A cover-to-centre animation already exists.** `coverButton()` → `openBook(book, canvas)` (`app.js` ~239) → `animateBook(to)` (~224, 1500 ms open, 650 ms close, instant under `reduced`). Geometry: `destination()` and `bookFrame()` in `motion.js`. **Today the cover opens first, at the shelf, then zooms** (`bookFrame`: open over t 0–.48, zoom over .48–1).
- The overlay is `#book-overlay` → `#book-shape` → `#paper` (`#intro`) and `#turning-cover` with `.cover-front` (canvas `#moving-cover`) and `.cover-back` (`#book-slip`, the author "flap": portrait, caption, biography).
- The intro (`renderIntro()`, `app.js` ~247–295) has tabs Preface / Characters / Pick edition and buttons "Begin reading →", "＋ Add to shelf", "← Back".
- Below 1100 px wide (or short screens) `destination()` returns a full-screen **tour** layout with `animateTour()`; that is the phone path.
- **Begin reading** → `startReading()` → `readerDestination()` (`catalogue.js` ~107) → `api.readerDestination` (`app/src/libraryTwoReading.ts` ~275–326), which writes the sessionStorage hand-off `tinct:lab-reader-handoff` and returns `/reader`; `location.assign('/reader')`; leaving fades to paper (`body.leaving`).
- The cover tone already exists: `--cover-tone` from `book.coverTone` (from `coverColor` in `bookRegistry.ts` via the catalogue).
- `reduced` in `app.js` (~21) is true for prefers-reduced-motion **or** e-ink.
- Saved places: the library's private `placeFor(bookId)` / `introductionProgress(bookId)` in `libraryTwoReading.ts`. Bible places are keyed per biblical book (`genesis`, `psalms`…), not `bible`.
- Edition lists: `Book.editions` in `bookRegistry.ts`; Bible: `bibleEditions()` in `app/src/lab/labPrefs.ts`. Library side: `availableEditions()` / `choices()` in `app.js`.
- Chapter text: `/data/editions-chapters/{bookId}-{editionKey}/ch0001.json` → `paragraphs[]` (check the exact folder naming per edition before relying on it).

## What to build

### A. Motion (`motion.js`, `app.js`)
1. Reorder the motion: **fly first, then open.** Beats and timings (first visit / returning):

   | Beat | First visit | Returning | What happens |
   |---|---|---|---|
   | Lift | 0–120 ms | 0–100 ms | Cover rises ~6 px, scale ×1.03, shadow deepens. |
   | Fly | 120–640 ms | 100–520 ms | Cover grows from its shelf rectangle to the closed book, centred (the right-hand page's size, centred on screen). Page block (page edges) slides out from behind it. Library dims to the reading-room background. Easing `cubic-bezier(.2,.7,.2,1)`. |
   | Rest | 640–780 ms | none | Closed book, still. |
   | Open | 780–1680 ms | 520–1060 ms | Cover rotates 0 → −180° about its left edge (perspective ~2600 px) while the whole book slides right by half a page so the spread ends centred. Easing `cubic-bezier(.45,.05,.2,1)`. Right-hand board appears in the first 20 % of the turn. |
   | Settle | 1560–1860 ms | 940–1200 ms | Quiet chrome (back link) fades in. |

2. **Skip:** any click, key or wheel during the motion jumps to the end state.
3. **Close** (back link, backdrop, Esc, browser back as today) plays the same motion backwards and returns the cover to its shelf slot, then restores focus to the cover (the existing `closeBook` behaviour).
4. **Reduced motion / e-ink:** keep today's behaviour (instant). Do not add new motion paths for them.
5. Lighting during the turn must stay subtle: at most ~30 % darkening on the cover's outside, ~10 % on its inside, ~22 % on the gutter side of the right page. The pages must never read as grey.

### B. Binding (no colour change)
- The board behind the right page and the board on the inside of the cover are both `var(--cover-tone)`; the inside board is attached to the turning cover, so the left half of the binding arrives with the cover. **No element may change colour or fade in its own colour after landing.** (This was the bug in an earlier mockup: a fixed teal binding faded in under a maroon Bible.)

### C. The title spread (replaces the flap and the tabs)
- **Left page (inside of the cover): frontispiece.** The cover painting without lettering, framed as a plate (1 px rule, 10 px paper, 1 px rule), centred, with nothing else. Round covers (layout `round`, e.g. the Bible) get a round plate. Source of the image: see Decision 1.
- **Right page: title page**, top to bottom, centred: author in spaced small caps; title (EB Garamond 500, ~66 px desktop); subtitle in italic if the book has one; ornament ⁂ in teal; the **edition choice**; the **sample sentence**; a row of small-caps links **introduction · the cast** (cast only where the book has characters); **begin reading**; **add to shelf**; "TINCT" in spaced small caps at the foot.
- **Edition choice:** pills, the current one filled ink. Two editions → one row; up to four → two rows (Bible). Picking one updates the sample instantly and is what "begin reading" opens.
- **Sample sentence:** the opening of chapter 1 in the chosen edition, cut at a sentence end, ~120–200 characters, in italic, wrapped in quotation marks, verse numbers stripped. Fetch lazily; reserve its height so the page does not jump.
- **introduction** opens today's Preface content plus the author section from today's flap (portrait, biography) **inside the book**, on the right page, with a back link to the title page. **the cast** opens today's Characters content the same way. Nothing is removed, only moved.
- No "read with an angle" link (it has no UI today).
- Phone (tour layout): the cover grows to fill the screen, then turns away onto the title page; frontispiece is skipped on phone.

### D. Returning readers
- If the book (for the Bible: any biblical book) has a saved place, the short motion runs and then hands straight to `/reader` through the existing `readerDestination()` path with the saved place. No title page. The existing fade to paper covers the page load.
- Where the library today already goes straight to `/reader` (Reading now, Continue, the shelf), add the short motion only if it is a one-line change; otherwise leave those paths alone and note it.

## Out of scope (do not touch)
- The reader (`app/src/lab/**`), its pagination, and **all position code** (`labPosition*`, `useLabPositionSync`). The opening lives entirely in the library page. If you believe a reader change is needed, stop and ask.
- Contents and dedication spreads, chapter one as a spread, page-curl turns, the Bible contents spread, Psalms line setting (`labPoetry.ts` joins Psalms lines on purpose today; changing that is a separate decision).
- Cover artwork itself, pricing, sign-up, AI features.

## Decisions (defaults are the recommendation; Anders confirms in step 0)
1. **Frontispiece source.** Best: the unlettered paintings from the 30 Nov cover run (Anders may have them; they were never committed). Default if not: crop the picture region out of each cover using its layout from `docs/design/covers-library-2026-11-30/plan.json` + the layout boxes in `render-all.cjs` (`band`, `arch`, `round`, `panel`, `plate`: the image box; `full`: the middle band, clear of title and author). Pre-generate these crops as static files with a script; never crop at runtime.
2. **Returning-reader paths:** only cover clicks in the main library grid get the motion (D, second bullet).
3. **Timing totals:** ~1.9 s first visit, ~1.2 s returning. If it feels slow in the browser, scale all beats together; do not drop the rest beat.

## How to work (this is what keeps mistakes cheap)
0. **Before writing code:** reply with (a) the plan as a short list of file changes, (b) every assumption you are making, (c) questions where this brief is unclear or conflicts with the code, (d) how you will verify each acceptance item below. Then wait for Anders.
1. Make the change in small commits on a branch: motion reorder → binding → title spread → returning readers.
2. Keep the motion math in pure functions in `motion.js` and unit-test them (beat boundaries, end states, reverse = mirror).
3. After each step, capture Playwright screenshots of the stage at 1440×900 and 390×844 at t = 0, 350, 700, 1000, 1250 ms and the end state (pause the animation and seek, as the mockup's `seek()` does), and put them next to the matching mockup frames for Anders. Use `/opt/pw-browsers/chromium`; the dev server is on port 3001 (set `BASE_URL`, the Playwright configs default to 5173).
4. Run `npm test` and the existing library checks (`app/public/lab/library_2/checks/`, `app/scripts/check-library-*.mjs`, `e2e/library-*.spec.ts`) before every push.
5. **Do not deploy.** Push the branch and share screenshots; Anders reviews it live in the dev server first. This is a change to the reading experience, so it needs his sign-off (CLAUDE.md, Escalate).

## Acceptance
- [ ] First visit, desktop: motion matches the mockup frames; ends on frontispiece + title page; nothing changes colour at any frame.
- [ ] Bible: maroon binding throughout, round frontispiece, four edition pills, sample changes with the pick (Genesis 1:1–2 differs by edition).
- [ ] Edition pick + begin reading opens `/reader` at chapter 1 in that edition.
- [ ] introduction / the cast open inside the book and come back to the title page; add to shelf works as today.
- [ ] Returning reader (book or any biblical book with a saved place): short motion, lands at the saved place in `/reader`.
- [ ] Close plays backwards to the right shelf slot (also after scrolling the library while open, and when opened from search) and focus returns to the cover.
- [ ] Any click/key mid-motion skips to the end; no double-open on double click.
- [ ] Reduced motion and e-ink: instant, no motion.
- [ ] Phone (390×844): cover grows full screen, turns to the title page; begin reading works.
- [ ] `npm test` and the library checks pass; no console errors.
