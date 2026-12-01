# Danish (modern-da) repair — 7 books — coder handoff

Content only. These files replace the defective live Danish editions. No code, registry or onboarding changes are needed: the books already offer Danish.

## What to do

For each book below, check the old-file sha first. Then copy the file over the live file and deploy per AGENTS.md.

1. Run `sha256sum app/public/data/editions/<book>-modern-da.json`. It must match `old_live_da_sha12` in `MANIFEST.tsv`.
   - If it doesn't match, someone changed the live Danish after 2026-12-01. Stop and tell Anders.
2. Run `sha256sum app/public/data/editions/<book>-modern-en.json`. It must match the modern-en line in `<book>/review/SHA256SUMS.txt`, because the new Danish is aligned paragraph by paragraph to that English.
3. Run `cp books/wip/danish-repair-2026-12/<book>/<book>-modern-da.json app/public/data/editions/<book>-modern-da.json`.
4. Check each book in the reader by toggling between EN and DA. Confirm the paragraphs line up and the chapter titles show in Danish.

Books: macbeth, as-you-like-it, paradise-lost, jerusalem, faust-part-1, vindication-rights-of-woman, fear-and-trembling.

## What changed
| Book | Old live Danish | New |
|---|---|---|
| Macbeth | 806/840 paragraphs, 96 truncated | full re-translation, 840/840 |
| As You Like It | 17/23 scenes, 117 truncated | full re-translation, 23 scenes |
| Paradise Lost | 165 truncated; review also found most other paragraphs misaligned or paraphrased | 722 of 1188 paragraphs rewritten, all reviewed twice |
| Jerusalem | 18/17 chapters, misaligned, 161 truncated | full re-translation, 17 chapters |
| Faust I | 895/1060 paragraphs, 53 in English | full re-translation |
| Vindication | 500 paragraphs left in English | full re-translation |
| Fear and Trembling | 232/184 paragraphs, 58 truncated | full re-translation using Kierkegaard's own terms. The existing original-da (Kierkegaard 1843) is unchanged. |

Every paragraph was reviewed independently. Per-book details are in `<book>/review/REVIEW.md` and `danish-fixed-paragraphs.json`.

### Structure changes
- **Chapter titles:** all Danish. As You Like It now uses "Akt N, Scene M" and "Epilog".
- **Jerusalem:** chapter titles were rewritten for the 17-chapter structure. Section titles are now Første/Anden/Tredje Bog; they were English "Book One…" before.
- **Plays:** section and act labels use "Akt".

## English source issues found during review
These are not fixed here and are for the English owner:
- **As You Like It 12:127:** the line "Your accent is somewhat finer…" belongs to Orlando but is tagged ROSALIND, in the English and therefore in the Danish too.
- **Paradise Lost 10:18:** the English says "Her perfection far exceeded yours". Milton means Adam's perfection exceeded Eve's.
- **Jerusalem 3:28:** the English says "you, Strong" where it means Storm. The Danish uses Storm.
