# Brief: the book opening (library cover → open book)

You are implementing a design Anders approved in mockups. Almost all the machinery exists already; this brief says exactly what changes, what must not change, and how to show your work. **Read all of it, then do step 0 and stop.**

## 1. The design in one paragraph

Clicking a cover in the library lifts it off the shelf and flies it to the middle of the screen as a closed book; after a breath the cover swings open on its spine. The inside of the cover is the **frontispiece** (the cover's picture, framed as a plate) and it faces the **title page**: author, title, the edition choice with a live sample sentence, *introduction · the cast*, **begin reading**, *add to shelf*. The binding is the cover's own colour and turns with the cover, so nothing changes colour. A reader who already has a place in the book gets a short version that goes straight on to their page in the reader.

## 2. Where things are

- **Start from `origin/main`** (it has the new covers, published 1 Dec, #941). Create your branch from it.
- The mockups live only on branch `claude/happy-brown-0x2zcz`. Get them with `git fetch origin claude/happy-brown-0x2zcz && git checkout FETCH_HEAD -- docs/design/` into a scratch copy, or read them with `git show`. Do not commit them to your branch.

| Mockup (`docs/design/`) | Use it for |
|---|---|
| `book-opening-motion-2026-12-04.html` | **The target.** Motion (first visit, returning reader, close, slow motion ×4, reduced motion), the landed title spread, and the beat table. `window.seek(ms, returning)` freezes any frame. |
| `bible-opening-stress-test-2026-12-04.html` | **The target for the Bible**: round frontispiece, four editions, maroon binding. Only its top section (the motion and landed spread) is in scope; the contents, Genesis and Psalms spreads below it are a later reader brief. |
| `book-opening-mobile-2026-12-04.html` | Phone page style only (step 4). Its half-title, colophon and contents pages are out of scope. |
| `book-opening-desktop-2026-12-04.html`, `design-directions-2026-12-04.html` | Context only. Older details there (a "read with an angle" link, a frontispiece caption, the closed book as a click-through page) are **superseded**. |

**This brief wins over every mockup.** If you find a difference not listed here, ask in step 0.

## 3. What changes and what does not

**Changes (library page only, `app/public/lab/library_2/`):**
- The open/close motion for a cover click (`motion.js`, `animateBook`, `openBook`, `closeBook` in `app.js`).
- What is inside the opened book: the author flap (`#book-slip` on `.cover-back`) and the tabbed intro (`renderIntro`) are replaced by the frontispiece and the title page. Their content moves (section 5); nothing is lost except "Compare with" (decision D2).
- The phone tour (`animateTour`, `tourProgress`, flap → "Continue →" → intro) becomes cover → title page (step 4).
- A new build script and one generated data file (section 6), plus the frontispiece images it produces.
- The checks that assert on the old flap/tabs (section 8), updated to the new flow.

**Does not change — do not touch, restyle or "tidy":**
- **The reader** (`/reader`, everything under `app/src/lab/`): its pages, pagination, chapter headings, the Bible chapter covers (`LabChapterCover`), Psalms setting (`labPoetry.ts`), primer / catch me up / recap (those are a separate reader brief).
- **The selection pop-up menu** (explain, ask, highlight, note…), **highlights** and their look, **notes**, the **margin** and chat/AI panel.
- **The settings menu**, the **edition sheet** (`LabV2Sheet`, including compare), themes, fonts, e-ink settings, audio.
- **Position and sync code**: `labPosition*`, `labPositionStore`, `useLabPositionSync`, `libraryTwoReading.ts` (call its existing API only), the reader hand-off format.
- **The rest of the library**: shelves, search, the reading table, Reading now / Continue paths (they already go straight to the reader; leave them), the librarian orb, menus, sign-in, pricing, the featured hero.
- **Cover artwork and `coverColor` in `bookRegistry.ts`.**
- Anything not named under "Changes". If you think something else must change, stop and ask.

## 4. The motion

Pure functions in `motion.js` replace `bookFrame`'s normalised 0–1 model: export the two plans and a frame function, e.g. `openingFrame(source, target, ms, plan)` → `{x, y, w, h, angle, slide, lift}`; unit-test them.

| Beat | First visit | Returning | What happens |
|---|---|---|---|
| Lift | 0–120 ms | 0–100 ms | Cover rises ~6 px, ×1.03, shadow deepens. **Starts on click**, while data loads in parallel. |
| Fly | 120–640 ms | 100–520 ms | Cover grows from its shelf rectangle to the closed book: the size of one page of the landed spread, centred on screen. Page edges slide out from behind it. Library dims to the reading-room background. `cubic-bezier(.2,.7,.2,1)`. |
| Rest | 640–780 ms | — | Still. If data is not ready, the rest beat holds until it is (show nothing extra). |
| Open | 780–1680 ms | 520–1060 ms | Cover rotates 0 → −180° about its left edge (perspective ~2600 px) while the book slides right by half a page so the spread ends centred. Right-hand board appears in the first 20 % of the turn. `cubic-bezier(.45,.05,.2,1)`. |
| Settle | 1560–1860 ms | 940–1200 ms | The back link fades in. |

- **Close** (back link, backdrop, Esc, browser/phone back): the same motion backwards, compressed to **650 ms**, into the cover's current shelf slot (re-measure: the library may have scrolled, or it was opened from search), then focus returns to that cover, as `closeBook` does today.
- **Input during the motion:** clicks and keys finish the motion and are swallowed (they must not close the book or hit the title page); input in the first 300 ms is ignored (no double-open); **Esc closes**.
- **Reduced motion and e-ink** (`reduced` in `app.js`): no motion, the open spread is simply there; close is instant. Same for returning readers.
- **Lighting during the turn:** at most ~30 % darkening on the cover's outside, ~10 % on its inside, ~22 % on the gutter edge of the right page. Pages must never read as grey.

## 5. The open book

**Binding (no colour change).** Both boards use the book's **binding colour** from the generated data (section 6): the board behind the right page, and the inside board attached to the turning cover, so the left half arrives with the cover. A slight top-to-bottom gradient of that colour is fine. No element may change colour, or fade in its own colour, after landing. Use the binding colour, not `--cover-tone` (`coverColor` is wrong for some books, e.g. the Bible's is brown while its cover is maroon).

**Left page: frontispiece.** The generated frontispiece image as a plate (1 px rule, 10 px paper, 1 px rule), centred, nothing else: no caption. A round plate where the data says `round` (the Bible). Books with no frontispiece (books readers added, typeset covers): the inside of the cover is plain paper.

**Right page: title page**, centred, top to bottom, as in the mockup's landed frame:
1. Author line in spaced small caps (`authorLine` from the data, else the catalogue author).
2. Title, EB Garamond 500 (~66 px desktop). Subtitle in italic only if the data has one.
3. ⁂ in teal.
4. **Edition pills**, one per selectable edition (`availableEditions()`), current one filled ink, label = the data's `editionLabel` override else `edition.label`. Wrap to more rows as needed. Picking one updates the sample at once and is what begin reading opens. Single-edition books: one filled pill.
5. **Sample** for the chosen edition from the data, in italic quotation marks; for the Bible a small-caps reference line under it ("genesis 1 : 1–2"). Height reserved from the start (no jump). No sample in the data → leave the line out.
6. *introduction · the cast* in small caps, teal (cast only when the book has characters).
7. **begin reading**: EB Garamond italic ~22 px, teal, 1 px underline. The primary action; it calls the existing `startReading()` unchanged.
8. *add to shelf*: small caps, muted, the existing save behaviour.
9. "TINCT" in spaced small caps at the foot.

**introduction** shows today's Preface plus the author section from the old flap (portrait, caption, biography) on the right page, scrolling within the page, with "← title page" at its top. **the cast** shows today's Characters content the same way. The `book_intro_viewed` funnel event fires when the title page is shown.

**Dark reader theme:** the pages follow the existing `.reader-dark` variant; the binding stays the binding colour.

## 6. Data, generated once (step 1)

Write `app/scripts/build-book-openings.mjs` that writes `app/public/lab/library_2/openings.json` and `app/public/lab/library_2/frontispieces/{id}.webp` (+ `@2x`). Commit the outputs. The library loads `openings.json` once; nothing is computed at runtime. Shape (values are examples):

```json
{ "moby-dick": {
    "binding": "#1d3540",
    "frontispiece": { "src": "frontispieces/moby-dick.webp", "shape": "rect" },
    "authorLine": null, "subtitle": "or, The Whale",
    "samples": { "original-en": { "text": "Call me Ishmael. …" }, "modern-en": { "text": "…" } },
    "editionLabel": {} },
  "bible": { "binding": "#4a1a19", "frontispiece": { "src": "frontispieces/bible.webp", "shape": "round" },
    "authorLine": "The Old and New Testaments",
    "samples": { "bsb-en": { "text": "In the beginning God created…", "ref": "Genesis 1:1–2" } } } }
```

- **binding**: the median colour of the cover's outer 4 % border in `/covers/v2/{id}.webp`, darkened ~8 %.
- **frontispiece**: crop the picture area of the cover using the layout in `docs/design/covers-library-2026-11-30/plan.json` (`layout` per id) and the image boxes in that folder's `render-all.cjs`: `band`, `arch`, `panel`, `plate` → their image box; `round` → the circle, `shape: "round"`; `full` → the middle band clear of title and author. Scale to the published cover size (they were re-rendered at double size). If Anders supplies the unlettered paintings from the cover run (decision D1), use those instead. No layout → omit the frontispiece.
- **samples**: the opening of chapter 1 of each edition, read at build time from `app/public/data/editions/` or `editions-chapters/` (whichever the book has). Skip epigraphs, salutations, headings and lines in `_italics_`; strip verse numbers; end at a sentence end, 80–200 characters; if the first sentence is longer, cut at a clause and end with "…". Print every sample to a review file `app/scripts/book-openings-review.md` for Anders.
- **overrides**: a hand-edited `app/scripts/book-openings-overrides.json` (subtitle, authorLine, sample text, editionLabel) merged last. Seed it with: Moby-Dick subtitle "or, The Whale"; Bible authorLine "The Old and New Testaments"; Bible edition labels "berean standard", "king james · 1611", "world english", "catholic · 73 books".

## 7. Returning readers

- In `openBook`, ask the existing API before choosing the plan: returning = `(await api.introductionProgress(book.id))` shows a place beyond chapter 1 page 1. For the Bible use `book.id = 'bible'`; the API already folds the biblical books in. Do not change `libraryTwoReading.ts`.
- Returning: the short plan; the pages under the cover are blank paper; the existing fade to paper (`body.leaving`) starts when the cover starts opening; then the existing `startReading()` path with the saved place. No title page.
- A finished book counts as returning.

## 8. Checks that will break (update them, in the same commit as the change)

These assert on `#slip-next`, `#book-slip`, `#slip-copy` or `[data-tab=characters]`:
- `app/scripts/check-reviewed-introductions.mjs`
- `app/scripts/check-library-public.mjs` (~136)
- `app/scripts/android/check-native.mjs` (~54–62)
- `app/e2e/library-add-to-tinct.spec.ts` (~498)

Update them to the new flow. Do not keep hidden legacy elements to satisfy them, and do not delete assertions; list every changed assertion in your PR description. Bump the `?v=` query on every changed library file and import (`index.html`, imports in `app.js`).

## 9. How to work

0. **Before writing code, reply with:** (a) the plan as a list of file changes per step; (b) every assumption you are making; (c) questions where this brief is unclear or conflicts with the code; (d) how you will verify each acceptance item. Then wait for Anders.
1. **Step 1: data.** Script, `openings.json`, frontispieces, review file. Show Anders a contact sheet of all frontispieces with their binding colours, and the samples file. Wait for sign-off.
2. **Step 2: desktop.** Motion + binding + title spread + introduction/cast, in one reviewable step (the flap sits where the frontispiece goes, so they cannot be reviewed apart).
3. **Step 3: returning readers.**
4. **Step 4: phone** (`destination().tour`): the cover grows to fill the screen, then turns away onto the title page (no frontispiece); remove the flap step and `tourProgress`. Back link top left; phone back closes. Only after desktop is signed off.

After steps 2–4: screenshots at 1440×900 and 390×844 of t = 0, 350, 700, 1000, 1250 ms and the end state (first visit), t = 300, 700 and end (returning), and t = 200, 450 ms of a close, each next to the matching mockup frame (`seek()`); plus a strip sampled every 40 ms where the binding pixels are measured to prove they never change colour.

Run `npm test`, the four checks above, `app/public/lab/library_2/checks/`, `app/scripts/check-library-*.mjs` and `app/e2e/library-*.spec.ts` before every push. Dev server: port 3001; the Playwright configs (in `app/e2e/`) default to 5173, so set `BASE_URL`; Chromium is `/opt/pw-browsers/chromium`. To test a returning reader, seed a position for the test user or stub `introductionProgress`.

**Do not deploy.** This overrides the deploy-after-verify default in `AGENTS.md`: it changes the reading experience, so Anders reviews it in the dev server first (CLAUDE.md, Escalate).

## 10. Acceptance

- [ ] First visit, desktop: frames match the mockup; lands on frontispiece + title page; the binding-pixel strip shows no colour change.
- [ ] Bible: maroon binding throughout, round frontispiece, four edition pills, the sample and reference change with the pick.
- [ ] Test books: Moby-Dick, Frankenstein, the Bible, a single-edition book, a book without characters, a book readers added (no frontispiece), a search-only book (War and Peace).
- [ ] Edition pick + begin reading opens `/reader` at chapter 1 in that edition.
- [ ] introduction and the cast open inside the book and return to the title page; add to shelf works as today.
- [ ] Returning reader (incl. any biblical book, and a finished book): short motion, lands at the saved place.
- [ ] Close: 650 ms backwards into the right slot (also after scrolling, and from search); focus returns to the cover; Tab stays inside the open book.
- [ ] Mid-motion clicks/keys only finish it; double-click opens once; Esc closes.
- [ ] Reduced motion and e-ink: no motion anywhere.
- [ ] Browser back from `/reader` restores the library correctly (bfcache `pageshow`).
- [ ] No layout shift when the sample loads; no console errors.
- [ ] Phone (390×844): cover grows full screen, turns to the title page; begin reading works; back closes.
- [ ] Everything in "Does not change" behaves exactly as before.

## 11. Decisions (defaults stand unless Anders says otherwise in step 0)

- **D1 Frontispiece source:** crops from the covers (section 6). Better, if Anders has them: the unlettered paintings from the 30 Nov cover run.
- **D2 "Compare with":** leaves the opening. The reader's edition sheet already offers compare; the default compare pairing stays as today.
- **D3 Returning readers do not see the title page.** Its parts stay reachable in the reader (edition sheet) and the library's existing book-detail route.
- **D4 Close speed:** 650 ms.
