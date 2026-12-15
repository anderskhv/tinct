# Adventures of Huckleberry Finn (Twain) — integration notes (for the separately assigned integration step)

1. Register `original-en`, `modern-en` and `modern-da` from `editions/`. Defaults after acceptance: primary `modern-en`, Compare `original-en`; Danish selectable. Paragraph correspondence is exact, so saved positions survive edition switches.
2. Id: `adventures-of-huckleberry-finn`. The live registry already contains `odyssey` and `iliad` (Homer translations) and Shakespeare plays; none of them collide with this id.
3. Danish edition label: reuse the label used for the other Danish editions; check `app/src/data/libraryTaxonomy.ts` `langs` and the edition picker.
4. Taxonomy: proposal in `taxonomy.md`.
5. Onboarding: copy `onboarding/adventures-of-huckleberry-finn.json` to `app/public/data/onboarding/{id}.json` and the `.da.json` file next to it; no acclaim. The cast is in both files.
5b. Primer: copy `primer-data/{id}.en.json` and `.da.json` to `app/public/lab/library_2/primer-data/`. Intro page: copy `intro-data/{id}.json` to `app/public/lab/library_2/intro-data/`; the Danish variant `intro-data/{id}.da.json` has no existing loader convention (no other book has one), so check at integration whether the reader loads a language-suffixed intro file before shipping it. The primer `opening` is the opening line.
5c. Danish search titles: none proposed (title not verified; see HANDOFF.md).
5d. DANISH.md step 7: `'adventures-of-huckleberry-finn/modern-da'` goes into `OFFERED_DANISH_EDITIONS` only with Anders's go-ahead for this book; the content note (HANDOFF.md) comes first.
6. Narration: not started; text is final only after acceptance.
7. Privacy: no personal-data change.
