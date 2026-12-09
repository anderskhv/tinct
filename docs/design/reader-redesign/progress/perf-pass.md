# Perf pass: the new reader's work before ready (V3), paused 9 Dec 2026

Branch `perf/new-reader-before-ready`, based on `ci/v3-stable-median` (#996). No PR opened. Paused on the owner's
ruling (9 Dec): the slower load is accepted until the design is finished, then a trimming pass. V3 now reports
instead of failing; `V3_ENFORCE=1` turns enforcement back on for that pass.

## Done (work in progress, committed, not yet through CI)

Only import boundaries, lazy wrappers and one build step. No style rule or component was edited.

- **Panels (S2) leave the first page.** `newReaderSeam.ts` no longer asks for `newReader/panels` beside the core.
  `loadNewReaderPanels()` loads the panels together with the audio components and the title page. It runs once
  `data-reader-ready` turns true (idle callback, 300 ms timeout), at the reader's first pointer, touch or key before
  that, or when LabApp asks for a panel while they are still pending (an effect after `superSheet`'s state). LabApp
  keeps its rule that no panel of either kind draws until they have settled.
- **Audio components (S5) leave the core chunk.** `core/index.ts` re-exports `audio/lazy.tsx` instead of
  `audio/index.ts`. The ribbon, speed tray, Audio settings and speed list are stand-ins that load the module when they
  first render and then draw the real component with the same props. The chapter time functions and `NrPageSlide`
  stay static. `NR_AUDIO_VOICES` is a live binding, filled when the module arrives (panels wait for audio, so a panel
  that draws Audio settings has the voices).
- **The title page (S6) leaves the opening chunk.** `opening/index.ts` exports `NrFrontMatter` and `loadFrontData`
  from `opening/lazyFront.tsx`, a stand-in over `opening/front.ts`. A first opening from the library still waits for
  it before the first paint. `frontCoverSrc` is no longer re-exported from `opening/index.ts` (nothing used it).
- **CSS split by what it styles, not by file.** `scripts/newReaderCssSplit.ts` is a Vite plugin: `x.css?nr=first`
  holds the rules that can style a first page and `?nr=later` holds the rest. A rule is "later" only when every
  selector names a part that exists only in a panel, sheet, ribbon, tray, scrim or the front matter (outside `:not()`).
  `newReaderStyles.ts` imports the first parts in the old cascade order. `laterStyles.ts` imports the later parts in
  the old order and is imported by `panels/index.ts`, `audio/index.ts` and `opening/front.ts`, so it arrives before
  any of them draws. Rest-state rules in the panels and audio files (the t dot, the quiet bar's play, the slide layer,
  the end-of-book margin rule, the hearing word) stay on the first page. A scripted cascade check of every later rule
  against every first rule that used to follow it found only pairs that can never match the same element.
  `src/lab/newReader/newReaderCssSplit.test.ts` checks that the split loses and duplicates nothing, keeps the parts
  in order and keeps the first-page rules first.
- **`newReaderStyles` in the first wave.** The seam imports it beside the core. LabApp's after-first-render
  `import()` is removed. Its chunk keeps the `newReader*` name that `check-new-reader-off.mjs` looks for.

## Measured (local; the cloud box had load average 30–47 on 4 cores, so wall times are not trustworthy)

- Before ready, switch on: **~70 KB gzip in 9 requests → 42.3 KB in 8** (V2 printed 42.3 KB). The first-page CSS is
  59.7 KB raw (was 111 KB); the later CSS is 51.7 KB raw. The core chunk is 12.4 KB gzip (was 15.3), the opening
  chunk 4.2 KB (was 7). Panels 13.4 KB, audio 4.6 KB, front 4.7 KB and later CSS 8.3 KB now load after ready.
- `check-new-reader-s1.mjs` on the new build: 28 of 29. V3 printed ×1.099 (on 2447, off 2226 ms). The one fail was
  V4's long-task check, which `main`'s build also failed 3 of 3 times on the same box under the same load.
- Main-thread profile (baseline): with the switch on, the largest single cost is `NrHeader`'s `useLayoutEffect`. It
  forces a full style and layout pass during the first commit (`getBoundingClientRect`, then `--nr-quiet-shift`), at
  about 45 ms self time on this box. Style recalculation is about 25–45 ms above switch-off. This pass did not touch
  either.
- Not done: 5 alternating V3 runs against `main`'s build (the box was too loaded to finish them), CI's V3 on this
  branch, first-open panel latencies, the compare slices S1/S2/S5/S6, the old-reader baseline, and the place and
  switch-off checks.

## Left for the trimming pass

1. Push to CI with `V3_ENFORCE=1` and read the honest ratio. Locally the box is too noisy.
2. Run the compare slices (S1, S2, S5, S6), the old-reader 18/18, the place and switch-off checks and the unit tests on
   this branch. Measure first-open latency for the T menu, contents and Aa, both cold (clicked at ready) and warm.
3. The `NrHeader` quiet-shift layout effect (S1, owner-chrome's file). A cheaper measurement, or one that does not
   force layout inside the commit, is probably the biggest remaining saving. It is a behaviour change, so it needs that
   owner.
4. The initials table (890 KB raw, 13.8 KB gzip) is awaited before render. Loading only the drawing the first page
   shows needs the letter before render (or a per-letter split); V9's "one request" still holds with that.
5. Starting the core chunk from the head script (`data-new-reader` is known there) would take its fetch off the
   critical path. It needs the hashed chunk names stamped into the boot script.
6. S7 (#982) has its own `loadNewReaderLater` for editions. When it merges, the two after-first-page loaders could
   share one trigger (`afterFirstPage` in `newReaderSeam.ts`).
