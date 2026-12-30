# Dead Souls: status

Content stage (books/BOOK-TASK-WORKFLOW.md). Requested by Anders on 30 Dec 2026, with modern Danish ("also add modern danish"). **Content handed off for integration; not published.** Nothing in `app/`, the registry or live data was touched.

| Part | State |
|---|---|
| Source and rights | Constance Garnett's translation (Modern Library printing, US copyright 1923; Garnett d. 1946): public domain in the US and the EU. Hogarth (1915) considered and rejected for fidelity. SOURCE.md |
| `original-en` (Garnett) | Rebuilt from three OCR scans, then proofread chapter by chapter against the scans and page images (parts/w1–w9/NOTES.md, every change listed). 16 chapters, 2,114 paragraphs, 154,421 words |
| `modern-en` | Written paragraph by paragraph by workers w1–w9; independently reviewed paragraph by paragraph against Garnett (review/r1–r9: 27 paragraphs changed). 2,114 paragraphs, 150,703 words. Whole-book similarity gate **PASS** (weighted 0.673; light+mechanical 0/16; identical long paragraphs 2/1,472) |
| `modern-da` | From the accepted modern-en (DANISH.md); independently reviewed paragraph by paragraph (207 paragraphs changed), then harmonised (HARMONISE.md). 2,114 paragraphs, 146,705 words. `check-modern-da.py`: all 16 chapters ok. **Native Danish read pending** (the reviews are model reviews) |
| Alignment | original-en, modern-en and modern-da: same 16 chapters and the same paragraph count in every chapter; no empty paragraphs |
| Treatment gate | `node books/tools/check-book-treatment.mjs --package books/wip/dead-souls --warnings`: ok, 0 warnings |
| Onboarding EN / DA | `onboarding/dead-souls.json`, `onboarding/dead-souls.da.json`; four acclaim quotes verified from primary sources by an independent fact-check (factcheck/) |
| Introduction page | book-copy.json, intro-data/, primer/ (EN and DA), opening.json, author-portrait.json (Commons file identified; bytes and sha256 at integration) |
| Taxonomy | taxonomy.json: Fiction; The Russians (primary) and Satire; novel; 19th century; 1842 |
| Characters | characters/dead-souls.proposal.json (34 entities with aliases) |
| Cover | not made (integration step; xAI painting, about $0.04) |
| Narration | none generated; English eligibility per the Grok contract at integration |

## Edition hashes (sha256)

- `editions/dead-souls-original-en.json` `f65894f8209839047902df151d8056edc8e57e496f77c44fa5ddf1577d140467`
- `editions/dead-souls-modern-en.json` `4250a42ee9bd2fa7b50403aed353ed09692370d673ba0a4a15e80de7baaa784f`
- `editions/dead-souls-modern-da.json` `8a25a31d86d42993efc83100ed746cf9a344d91651ac82f4e18c42feb29ffa48`

## Open questions for Anders

1. Danish search title: «Døde sjæle» is the title the Danish edition and onboarding use. Its use in published Danish translations could not be confirmed from this environment (Danish library and Wikipedia sites were unreachable or rate-limited), so it is not proposed for `danishTitles.ts` until checked.
2. Part One ch. 10 ¶8: Garnett prints "the Sun of the Fatherland" (the journal is *Son of the Fatherland*, as in ch. 2). original-en and modern-en keep her reading; Danish has «Fædrelandets Søn». Correct modern-en?
3. Part Two ch. 1 ¶36 (edition ch. 12): Garnett's "Our dead master" may be a misprint for "dear"; both editions keep "dead".
4. Period language kept as Garnett has it, for the native read: Part One ch. 4 ¶171 and ch. 6 ¶86 ("Jewish").
5. Part One ch. 4 ¶274: "so alluring a scene" follows Garnett's "seductive"; the Russian соблазнительной here means scandalous (r2).
