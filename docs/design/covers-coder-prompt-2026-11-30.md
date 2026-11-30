Coding task, assigned by Anders: publish the approved new book covers.

Source, on branch claude/happy-brown-0x2zcz (git fetch origin claude/happy-brown-0x2zcz):
- docs/design/covers-children-2026-11-30/ : 9 covers (<id>.webp), plan.json, briefs, render-layouts.cjs, plan_check.py
- docs/design/covers-library-2026-11-30/ : 114 covers (covers/<id>.webp), plan.json, briefs.py, build_plan.py, render-all.cjs, paint-all.cjs
- DECISIONS.md entries of 30 Nov 2026 (cover variety, titles, layouts, children's shelves, library covers, approval)
Approved covers are final: do not repaint, recrop or restyle any of them. The five Conjecture Institute books keep their covers.

Do, on a new branch from main:
1. Render at double size. The webp files are 540x810. Re-render all 123 from their plan.json and source paintings at deviceScaleFactor 2 (1080x1620), using the renderers in those folders unchanged except the scale. The paintings (out/<id>.jpg, newcovers/<id>-<n>-painting.jpg) are not in the repo: ask Anders for them if you cannot find them; if they are unavailable, ship the 540x810 files rather than upscale, and say so.
2. Replace app/public/covers/v2/<id>.webp for all 123 books. Keep every replaced file, unchanged, in app/public/covers/archive-2026-11/ so any cover can be rolled back.
3. The library prefers its own painting for 15 books (PAINTED_COVER_IDS in app/public/lab/book-cover.js: frankenstein, jekyll-and-hyde, candide, julius-caesar, the-prince, meditations, jane-eyre, odyssey, crime-and-punishment, pride-and-prejudice, to-the-lighthouse, iliad, the-republic, confessions, nicomachean-ethics). Those must show the new cover too, on every surface book-cover.js serves. Choose the smallest correct change (replace their assets/<id>.jpg and thumbs, or drop them from the list so covers/v2 is used), keep the old files in the archive folder, then rerun node scripts/build-cover-derivatives.mjs and keep src/libraryCoverDerivatives.test.ts and the other cover tests passing. Hardcoded cover paths (for example library_2/reading-table.js) must still resolve.
4. Treasure Island has no cover today: give it its new one wherever covers are registered.
5. Update app/scripts/make-book-cover.mjs so new books get covers the same way: the six layouts (band, arch, round, full, panel, plate), the per-book title typefaces, auto-fitted titles, ground and ink from the palette in build_plan.py, and a contrast check that refuses any title below 4.5:1 against its ground (measured against the brightest 2% behind the title on full-picture covers). Remove the old style note ("dark ... one quiet symbolic subject, centred low"). Update books/BOOK-TASK-WORKFLOW.md where it describes covers. Fonts must be bundled locally, not loaded from Google at build time.
6. Bump the cover cache tags or versioned URLs so returning visitors and the service worker get the new files; check share images and SEO pages that embed covers.

Rules: read CLAUDE.md and AGENTS.md first and follow AGENTS.md for publication. Run npm test and npm run build. Before publishing, take screenshots of the library (desktop 1440x900 and phone 390x844), the reading table, a reader book switcher and three book intros, and compare every cover on screen with the approved file. Log what you did in DECISIONS.md.
