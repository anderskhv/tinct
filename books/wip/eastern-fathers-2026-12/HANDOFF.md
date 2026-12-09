# Eastern Church Fathers — content handoff (2026-12-09)

**Why:** a reader asked for "the Eastern early Church Fathers: St. Maximus the Confessor, St. Dionysius the Areopagite, St. Gregory Palamas". These three packages give the core work of each that can be published from public-domain sources.

| Package | Editions | Size | Source |
| --- | --- | --- | --- |
| `divine-names-and-mystical-theology/` | `original-en` (Rolt 1920), `modern-en` | 18 ch., 140 ¶, ~35k words | CCEL Rolt text, public domain |
| `four-hundred-chapters-on-love/` | `original-grc`, `modern-en` (Tinct translation) | 5 units, 403 ¶, ~23k words | Philokalia Greek text, public domain |
| `one-hundred-and-fifty-chapters/` | `original-grc` (Migne PG 150), `modern-en` (Tinct translation) | 6 units, 150 ¶, ~30k words | Migne PG 150, public domain |

Each package has `SOURCE.md` (rights), `taxonomy.md`, `INTEGRATION.md`, `onboarding/`, and in `review/` a `REVIEW.md`, the paragraphs fixed in review and `SHA256SUMS.txt`. Raw sources are in `books/raw/<id>/`.

**Gaps and decisions for the integrator:**
- **Maximus and Palamas:** no public-domain English translation exists, so the books pair the Greek with our own translation. There is no `original-en`. Check that the edition picker handles a Greek-only original.
- **Dionysius:** no Greek edition. The clean digital Greek is in copyright, and the Migne OCR would need full correction. Possible follow-up.
- **Palamas's *Triads*:** not possible. Only copyrighted editions are complete.
- **Covers:** every book needs a painted cover at integration.
- **Narration:** not started for any of the three.
- **Visual QA:** belongs to integration.
- **Not done:** no app code, registry, deploy, PR or merge. Content only, per `books/BOOK-TASK-WORKFLOW.md`.
