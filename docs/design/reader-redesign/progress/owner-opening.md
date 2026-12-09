## Owner round 1 (9 Dec 2026), item 11: the book opening, option (a) round 2

Branch `nr/owner-opening`, cut from `origin/nr/owner-book` (#1006, not yet on `main`). The switch stays off for everyone; nothing changes with it off. Owner ruling of 9 Dec 2026 (owner round 1, item 11): "Yes option A. Ideally a slightly slower fade of the library background to the reader — but it's good." Built as prototyped (the owner-round review folder item11-opening-r2), with the one change: the library's fade into the reader's room ends at 820 ms on the spread (780 ms on the phone), after the board stands upright (643 ms) and before it lies open (1080 ms). The swing's timing is the prototype's. Questions: `QUESTIONS.md` Q-OR1-11 to Q-OR1-16.

### What was built

- **One motion, drawn by the reader's page** (`newReader/opening/openingRun.ts`, geometry and timing in `openingScene.ts`). The library navigates at the tap with a cross-document view transition. Its picture stays on top and fades into the room, under the book, which has a layer of its own. The cover lifts off the shelf into the closed hardback: the same 2× cover on its own ground widened to the board, the cloth spine at the hinge, the thickness at the fore-edge and tail. Its front board opens in place. The board's inside is the reader's own left half, so the last frame of the motion is the reader. Without cross-document view transitions, the library dims to the room under the cover (240 ms) and the reader's first frame is that same picture.
- **The landing.** On the spread: the title page (no cover) facing chapter 1. On the phone: chapter 1. There is no top bar, and a quiet ← returns to the library. The author block and the introduction are one turn back. The cover is gone from the title page everywhere. No place is written until the first turn from the landing.
- **Warm before the swing.** Hover, focus or press of a cover prefetches the reader's page (speculation rules) and the title page's three files; the hero's are fetched at idle. The library's scene loop and videos stop at the tap. The cover image decodes before the first frame and fonts are ready before the swing. The motion uses transform and opacity only, on composited layers. The box-shadow is never animated (`[data-nr-book-opening] .nr-book::after`), and the scene has no Georgia sketch page and no veil.
- **The fallbacks** (rule 15.1a):
  - (c) settle (fade in and rise 10 px, 360 ms) for direct links, own books, covers whose art runs to the edge, and loads over 1.5 s from the tap.
  - Reduced motion: a 200 ms cross-fade.
  - E-ink: no motion (the head script never loads the opening).
  - The shelf's cover leaves the library's picture only when the reader moves it. Even then it is taken as a picture of its own, not hidden. The library keeps showing it while the reader loads, and the reader's book takes over in the same place on the motion's first frame, once the 2× cover is decoded (it is also warmed on hover). Hiding it instead left an empty shelf for up to 0.7 s on a slow load, and showed a blank board for one frame before the cover decoded (both seen in real-time recordings and fixed).
- **Resuming a saved place** never runs the opening and never shows the title page.
- **The switch reaches the reader.** On a build whose shared reader is off by default (CI's build; a release turns it on), the library has it only from its address (`sharedReader=1`). A book opened in the new reader now carries it to the reader's link and its prefetch (FLAG.md § 3: the new reader needs the shared reader). Without this the reader opened without it and the opening never ran; the opening check timed out in CI.

### Evidence

| Check | Result |
|---|---|
| Hand-off pixel diff, last frame of the motion against the reader (`scripts/check-new-reader-opening.mjs`, new, in CI) | Desktop light 0.54 % / 0.04 %, dark 0.32 % / 0.00 % (any difference / over 96 levels; limits 3 % / 0.3 %). Phone light and dark 0 % / 0 %. 33 of 33 checks. |
| Resume a saved place | Opens at chapter 3, with no title page and no opening at any moment. |
| Switch off | No hand-off record, no overlay (opening check). Old-reader baseline (COMPARE § 8, strict): saved 18, second take 18/18, this build 18/18. |
| Place checks | 78/78 |
| S6 check | 24/24 (updated for the landing: [title page, chapter 1] on the spread; chapter 1 on the phone, one swipe back to the title page) |
| S6 compare | The ruling's frames pass with updated assertions (listed below). Fail the same way on the base build: F047, F050, F054, F098, F101, F302, F303. F001 and F003 are manual (the motion). F008 failed once in a full run: the landing had closed (top bar, chapter 1 on the left). It passed in 20 other runs, 16 of them under parallel load. Noted as a flake and not explained. |
| Frame timing (rAF deltas, real time; `opening.mjs measure`, SwiftShader GL compositing with CPU raster, warm HTTP cache) | Measured on a shared 4-core sandbox at load 8–14, so these are upper bounds, not a device's numbers. **The swing, when the cover motion ran:** desktop light 2 and 3 dropped frames in the two best runs (worst frame 50 and 33 ms), and up to 12 elsewhere. Desktop dark: 6 and 8 (worst 117 ms). Phone light: 0 dropped (worst 17 ms) in both runs that ran the motion. Every long frame inside the swing is render only (no script: pagination and React work stay out of it). **Fallback under load:** at this load the reader often took over 1.5 s from the tap to its first frame and settled (c) as designed (desktop 3 of 8 runs, phone 5 of 7). With 4× CPU throttle all 6 runs settled, so **the 4× target (at most about 2 dropped) could not be measured on the motion here**, and 0 dropped on desktop is not shown either. Both need a quiet machine or a real device. |
| Unit tests | `openingScene.newReader.test.ts` (new): 643 ms upright, room end 800–850 ms, geometry against the CSS formulas, the prototype's numbers, the room colours against `tokens.css`, record parsing, the cover's ground. |

Videos (60 fps, 1440 × 900 at 1× and 390 × 844 at 2×, light and dark). The "after" clips are frame-exact (each 1/60 s frame seeked and captured). The "before" clips are a real-time screencast of the build before this change, at about 8 fps capture on a loaded machine. Full size is in the owner-round review folder item11-opening-build; small copies are here:

- `owner-opening-after-desktop-light.mp4`, `owner-opening-after-desktop-dark.mp4`, `owner-opening-after-phone-light.mp4`, `owner-opening-after-phone-dark.mp4` (frame-exact)
- `owner-opening-after-desktop-light-realtime.mp4`, `owner-opening-after-phone-light-realtime.mp4` (real-time screencast, tap to landing, including the hand-off from the library)
- `owner-opening-before-desktop-light.mp4`, `owner-opening-before-phone-light.mp4`
- `owner-opening-reduced-motion.mp4`
- `owner-opening-strip-desktop.jpg` and `owner-opening-strip-phone.jpg` (every 50 ms from the tap)

### Needs the owner

- **Q-OR1-13.** The margin reader (the desktop default) and Compare have no spread to land on. They land on the first spread of the title page and introduction, with the title page on the left. Only the two-page layout lands on [title page | chapter 1].
- **Q-OR1-12.** Prefetch on hover, not prerender: a prerendered reader could write a place for a book never opened.

### Package files this round changed (owner approval for this round's package, frame and assertion edits)

- `DESIGN-RULES.md` 5.3, 15.1, 15.1a, 15.2, 15.3.
- `spec/MOTION.md`: the `opening-r2` source; easings `room` and `shade`; M-01 and M-02 rewritten.
- `DESIGNER-DEFAULTS.md`: D-016 and D-017 retired.
- `states/NEW-BEHAVIOUR.md` N-49; `ERRATA.md` rows for F001–F016 and F271; `build/STATE-PAGE.md` (`place.front`); `build/TESTS.md` S6.
- `states/states.json` (and the generated `STATES.md`, `fixture-changes.json`): F004, F009–F012, F015 and F016 now open on chapter 1 and step back to the title page (`place.front: last`, ArrowLeft). F007 steps with ArrowLeft.
- `build/compare/assertions/`: F002, F005, F006, F007, F008, F013, F014 and F271 follow the landing:
  - right folio "1"; the text region and the title page's box as built;
  - count-0 checks for the opening line, the author block and the introduction head on the landing;
  - new checks: no cover, and chapter 1's head on the right page.
- `build/check/validate-fixtures.mjs`: the landing route.
- `app/src/lab/readerBootEntry.test.ts`: the head script's size budget rises from 10000 to 10250 bytes (+160 bytes: the e-ink check is shared and the opening's loader is one line).
