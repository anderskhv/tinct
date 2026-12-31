# Integration notes: The Last of the Mohicans

Content package only. Nothing here touches `app/**`, the registry or covers. Follow `books/DANISH.md` §5 and `books/BOOK-TASK-WORKFLOW.md` in the separately assigned integration step.

## Files to place

| Staged file | Destination |
| --- | --- |
| `editions/the-last-of-the-mohicans-original-en.json` | `app/public/data/editions/the-last-of-the-mohicans-original-en.json` |
| modern-en assembled from `parts/modern-en.NN.json` | `app/public/data/editions/the-last-of-the-mohicans-modern-en.json` |
| modern-da assembled from `parts/modern-da.NN.json` | `app/public/data/editions/the-last-of-the-mohicans-modern-da.json` |
| `editions/*.footnotes.json` | check how other books carry author footnotes |
| `onboarding/the-last-of-the-mohicans.json`, `.da.json` | `app/public/data/onboarding/` |
| `primer/the-last-of-the-mohicans.en.json`, `.da.json` | `app/public/lab/library_2/primer-data/` |
| `intro-data/the-last-of-the-mohicans.json` | `app/public/lab/library_2/intro-data/` |
| `book-copy.json` (`books[]`) | append to `books/wip/remaining-content-20260929/book-copy.json`; `opening` goes to `book-openers.json` |

Parts are one JSON object per unit (`number`, `title`, `paragraphs`); assemble as `{ "chapters": [...] }` in unit order, with `sections: []`.

## Open items for the integration owner

- **Author portrait** for the flap: not sourced. Needs a public-domain or free-licence image with credit in `author-images.json` and `ATTRIBUTION.md`. Without it the flap falls back to the description, which must not ship.
- **Cover**: painted cover is an integration-step item.
- **Danish title** "Den sidste mohikaner": Anders to confirm (see `taxonomy.md`). No `localTitles` entry until then.
- **Source duplicates kept to preserve counts** (listed in `HANDOFF.md`): Chapter VI ¶38/39, XI ¶76/77, XIV ¶2 (stray caption), XVIII ¶34/35, XIX ¶59/60. Decide whether to drop them in all three editions together.
- **Footnotes**: Cooper's 26 footnotes are removed from the reading text; decide how to surface them.
- **Native Danish read** is still pending. The independent review in `review/` is a reviewer pass, not human review.
- **Acclaim**: none included; no quote was verified in a primary source.
- Primer passage quotes (`original-en`, unit numbers as chapterNumber) were matched against the edition text by script; re-check after the final edition is placed.
- `hasAudio: false` for all editions. Registry edition entries and `NARRATED_EDITIONS` per `books/DANISH.md` §5.
