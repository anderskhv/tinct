# The House of Mirth: integration notes (for the separately assigned integration step)

Content stage only. No app, registry, taxonomy or script file was touched. Never merge or deploy without Anders's go-ahead.

## Files

| Staging file | Goes to |
|---|---|
| `editions/the-house-of-mirth-original-en.json` | `app/public/data/editions/the-house-of-mirth-original-en.json` |
| `editions/the-house-of-mirth-modern-en.json` | `app/public/data/editions/the-house-of-mirth-modern-en.json` |
| `editions/the-house-of-mirth-modern-da.json` | `app/public/data/editions/the-house-of-mirth-modern-da.json` (aligned: true; Danish publication stays held until Anders says go, see DANISH.md step 7) |
| `extras/the-house-of-mirth.onboarding.{en,da}.json` | `app/public/data/onboarding/the-house-of-mirth.{en,da}.json` |
| `extras/the-house-of-mirth.primer.{en,da}.json` | `app/public/lab/library_2/primer-data/the-house-of-mirth.{en,da}.json` |
| `extras/the-house-of-mirth.intro.{en,da}.json` | introduction-page data (author block, hook, preface, orientation) |

## Registry and taxonomy (to propose, not done)

- Book id `the-house-of-mirth`; editions `original-en`, `modern-en`, `modern-da`; Compare default is the English original.
- Form: novel. Shelf: `american-novels` (Anders, 15 Dec 2026), not `english-novels`. Era value: check whether a 1900s value exists; otherwise the one Pride and Prejudice uses, and flag it.
- Structure: sections Book 1 (chapters 1–15) and Book 2 (16–29), chapter numbers continuous, following `crime-and-punishment`. Danish section titles: Første bog / Anden bog.
- `wordCount`: about 131,000 (source count 130,827 incl. 23 scene-break paragraphs); recompute at integration. `estimatedTime` in onboarding says ~9 hours; recheck against that figure.
- Blurb: use the first paragraph of onboarding `about`.
- `acclaim` is empty on purpose: no quote has been verified against a primary source.
- Cover: made at integration with `make-book-cover.mjs` (see BOOK-TASK-WORKFLOW.md). The author flap uses `intro.*.json` `author`.
- Danish search title: none. No established Danish title was confirmed, and none was invented. Anders to say if he wants one; the book is searched under the English title.
- Wharton's `years` in the author block: 1862–1937.

## Content notes to show readers

Period antisemitism (Rosedale and others), kept as written; death by an overdose of a sleeping draught (chloral) at the end, no spoiler in the hook. Both are in the primer `context`.

## State of the checks

- original-en: Standard Ebooks, cross-checked against Gutenberg #284 (`SOURCE.md`).
- modern-en: similarity gate PASS (weighted 0.726 against 0.75, a thin margin; chapters 11–14 first to revisit), truncation audit 0. Evidence in `qa/`.
- modern-da: translated by hand from modern-en, independently reviewed by hand (29 review logs); `check-modern-da.py` prints ok for all 29 chapters (1,891 paragraphs, same count as modern-en).
- Chapter titles in modern-da are `Første bog, kapitel N` / `Anden bog, kapitel N`.

## Not done (be explicit)

- **No native-speaker review** of any Danish text, including the Danish extras. Never describe Danish as human-reviewed.
- modern-da had a by-hand independent review pass by a Claude reviewer (all 29 chapters, `review/`). Replacements were not re-read by a second reviewer.
- Danish extras were drafted from the English extras, then given a by-hand review pass on 16 Dec 2026 (`extras/REVIEW-EXTRAS.md`).
- Open points for Anders: du/De harmonisation (`review/REVIEW.md`); ch 8 ¶7 "motion-picture syndicate" wording; ch 15 ¶71 "Windward Liner Antilles". Decided: "plantagemusik" (ch 13) stays (Anders, 16 Dec 2026).
- Nothing in `app/` has been run or visually QA'd; page-by-page QA belongs to integration.
