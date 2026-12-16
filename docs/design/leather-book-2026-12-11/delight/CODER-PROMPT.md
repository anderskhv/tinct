# Prompt for the coding session: leather book, Book and Scroll modes, Original by default

Paste everything below the line into a new Claude Code session on `anderskhv/tinct` (default branch). It is
self-contained; the session needs no other context.

---

You are assigned a coding and release task on Tinct (Anders, 16 December 2026). Build the reader design in
`docs/design/leather-book-2026-12-11/delight/PROPOSAL.md` and change the default edition to the original. Follow
`AGENTS.md` and `CLAUDE.md` exactly (deploy-after-verify, never raw wrangler, zero Anthropic API spend, reader position
invariants, privacy notice).

## Get the design

The design lives on branch `claude/native-app-layer`, not on `main`. Do not merge that branch. Bring only the design
folder into your own branch from `main`:

    git fetch origin claude/native-app-layer
    git checkout origin/claude/native-app-layer -- docs/design/leather-book-2026-12-11

Read in this order:

1. `docs/design/leather-book-2026-12-11/delight/PROPOSAL.md`: the spec. Start with its "Q&A: what changes and what
   doesn't" section: those are the points most easily misread. Rulings, layout by device, names, timings,
   easing, sizes and the acceptance list. **It wins over anything else, including the videos.**
2. The owner's review page, with every video: https://claude.ai/artifact/KgQ3qxiqBnJw7rEnn3oAwM. The same media is in
   `delight/media/p/`.
3. `delight/delight.js`: the reference studies the videos were recorded from. They are pure functions of time, so you
   can step any frame: `S.fromlib` (shelf to book), `S.open` (board, flyleaf, first page), `S.turntab`,
   `S.scrollread` / `S.scrollend` / `S.fromlib.scrollFrame` (Scroll mode), and `S.phonemorph` (phone).
   - Serve them with `python3 -m http.server 8765` from `docs/design/leather-book-2026-12-11` and open
     `http://localhost:8765/delight/index.html?covers=inset`.
   - Capture a frame or a video with `node delight/capture.cjs`; the job format is at its top.
   - The studies are drawings of the intended result, not code to copy. Build it in the app's own components.

## What must not change

- **The text page.** One change only: remove the rule under the chapter title, everywhere. Otherwise chapter heads,
  Primer · Summary, the hint line, drop caps, speaker names, stage directions, folios, type sizes and measure all stay as production sets them now. Book and Scroll change the frame
  around the text, never the text. References: `media/p/ref-page-frankenstein.jpg` and
  `media/p/ref-title-frankenstein.jpg`.
- **The title page component** (`.nr-tp`, `app/src/lab/newReader/opening/NrFrontMatter.tsx`) keeps its words and
  behaviour, apart from these changes in the spec:
  - the whole-book line set like today's Colossians title page (⁂ on its own line, then
    "Primer · Character gallery · Summary" in plain italic, widely spaced, halfway between the difficulty line and the account band; no "The whole book" label, not link-styled);
  - no ← on the title page inside the book (Book, Scroll); the phone keeps its ←;
  - the account line moved to a tinted band at the page's foot.
- **The phone reader.** Only the way into it changes, and the front-matter pages go (see step 3).
- **Compare.** It gets the same opening; once open, its spread is laid out as today.
- **Reading position.** It is never lost when you rotate an iPad, switch Book ↔ Scroll, or change edition.

## Work in this order: one PR each, each shipped before the next

1. **Original is the default edition** (Anders, 16 Dec 2026). This replaces the 25 Sep 2026 ruling.
   - New readers read the book's original English text by default, and Compare defaults to Tinct Modern English
     where the book has one.
   - The policy lives in one module, `app/src/data/editionDefaults.ts` (`defaultPrimaryEditionKey`,
     `defaultCompareEditionKey`). Also update:
     - the boot fallback in `app/src/lab/readerBoot.ts` (it assumes `modern-en` when no edition is named);
     - any hard-coded default in `app/public/lab/library_2/app.js` (`settleEdition`, `choices`, `pairedCompare`);
     - the onboarding and handoff paths;
     - the tests that encode the old default.
   - Keep these as they are:
     - a reader's saved edition always wins;
     - machine-made originals (`MACHINE_MADE_ORIGINALS`, e.g. Fear and Trembling) are never a default;
     - the Bible keeps the Berean Standard Bible unless Anders says otherwise.
   - For translated books, "original" means the classic public-domain English translation (`original-en`), never a
     non-English text (`original-ru` etc.).
   - Log the change in `DECISIONS.md`.
2. **Names and layout by device.**
   - Two-page → Book, Margin → Scroll, theme Book → Paper, "Whole-book scroll" → "Continue into the next chapter"
     (`app/src/i18n/readerCopy.ts`).
   - iPad upright = the phone reader; iPad sideways = Book (`app/src/lab/labDesktopLayout.ts` and its test). Cite the
     16 Dec ruling where the test cites the 4 Nov one.
3. **Title page changes, front matter, turn tabs, quiet top bar.**
   - The front-matter pages (Introduction, Structure, People & ideas, The author) go on every surface; the title page
     leads straight to chapter 1.
     - Introduction and Structure become the whole-book Primer.
     - People becomes the Character gallery.
     - Both open from the whole-book line, where today's whole-book Primer opens.
     - The author block and ideas are dropped.
   - The whole-book line and the account band, on every surface.
   - The page-turn tabs (`lab-page-prev` / `lab-page-next`):
     - stay on the stacked page edges;
     - show only while a pointer is over the book (150 ms fade);
     - hide as soon as a key turns the page, until the pointer moves again;
     - never show on touch.
   - Every opening lands with the top bar in its quiet state, as after a phone page turn. On desktop that means only
     "← Title · Chapter", faint; the edition menu, play, Aa and t appear on pointer hover at the top and on keyboard
     focus.
   - The progress line is never part of an animation; it simply appears at the end.
4. **Book mode opening** (desktop and iPad sideways):
   - hardcover covers with the painting set into the leather;
   - the flight from the shelf;
   - the board swinging open;
   - six marbled endpapers, seen once, beside the title page. The endpaper is exactly a page's size and shape (not the
     whole board), and the flyleaf turns as that same shape, so the blank leaf lands precisely on the marble: no marble
     round its edges, no fade, no growth as it settles;
   - the flyleaf (today's title page);
   - turning the title page leads straight into the book: its back is a clean blank page, so page 1 opens on the
     right, with no second marble;
   - paging back from chapter 1 turns the flyleaf back over the endpaper;
   - page stacks follow reading progress all the way: no left stack on the first page (the board meets the page and
     the endpaper), growing as you read; the right stack thins to none at the end. Change `plateGeometry.ts`
     `layout()` from "at most 70% cut" to the full stack, and pass progress everywhere the plate is drawn;
   - from a direct link, a refresh or a shared URL: no flight, and the closed book lies on the reading room's neutral
     background (never the library) and opens; a returning reader goes straight to their page.
5. **Scroll mode:**
   - the rollers;
   - the unroll on opening;
   - the lower roller belonging to the chapter's end;
   - the top roller fixed;
   - the top bar that hides on scroll down and returns in full on scroll up;
   - the title page at the head of the sheet.
6. **Phone opening:**
   - the book lifts at its own 2:3 shape and turns so its pages show;
   - the board swings open to a small spread (marbled endpaper | title page);
   - the page grows to the screen and lands on today's title page;
   - reduced motion: a 200 ms crossfade.

Put the visual work (steps 3–6) behind the new reader (`newReader`), as the rest of that reader is. Step 1 applies
to everyone.

## Prove each step before you merge it

- `npm test` and `npm run build` from `app/` pass, and the build has no uncommitted imports (see the Pre-Deploy
  Checklist in `CLAUDE.md`).
- **Frame by frame for every animation.**
  - Record your build at 30 fps with Playwright at the same sizes as the reference: 1440 × 900 desktop and
    390 × 844 phone.
  - Put contact sheets of your frames next to the reference video's frames at the same timestamps.
  - Go through the acceptance list in `PROPOSAL.md` one item at a time. No item may appear in any frame.
- For step 1:
  - open a book signed out in a private window and confirm it opens in the original;
  - confirm that a book you already read in Modern English still opens in Modern English.
- Re-read your diff adversarially before each push.

Then release each step as `AGENTS.md` says: merge to `main` once your own checks pass. Anders does not need to
approve the merge. Run the smoke test, and check the change on https://tinct.app with `?newReader=1`.

## Report

After each step, tell Anders in a few lines:

- what shipped, with the PR link;
- one side-by-side image: reference frame | your frame;
- anything in the spec you could not match, and why.

If a spec point is impossible, stop on that point and ask Anders. Do not invent a different design.
