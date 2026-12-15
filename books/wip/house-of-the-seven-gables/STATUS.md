# The House of the Seven Gables: content status (work in progress, not for merge)

Updated 15 Dec 2026. Request: issue #1079. Branch `claude/issue-1079-20261215-1255`.

| Piece | State |
| --- | --- |
| `SOURCE.md`, `raw.txt` | Done. Gutenberg #77, Title/Author validated, SHA-256 recorded. |
| `editions/…-original-en.json` | Done. 22 units (Preface = chapter 1, Hawthorne's I–XXI = chapters 2–22), 937 paragraphs, 103,015 words. |
| `modern-en` | **8 of 22 units written** by hand as `parts/en/NN*.json` (Preface and chapters I–VII). Gate on those units: PASS, weighted similarity 0.719, 0 light/mechanical, 0 identical long paragraphs. Next: chapter VIII "The Pyncheon of To-day" (unit 9). Gate not yet re-run on unit 8. |
| merged `modern-en` edition file | Not yet built. It is assembled from `parts/en/` once all 22 units exist, then the whole-book gate runs. Not committed while partial. |
| `modern-da` | Not started (starts after modern-en passes the whole-book gate). |
| Onboarding, introduction pieces, primer, Danish extras | Not started. |
| `taxonomy.md`, `HANDOFF.md` | Not started. Agreed: House `novel`, form `novel`, era `modern`, shelf `gothic-novels` primary, `american-novels` second. |

Parts file naming: `parts/en/NN.json` or `NNa/NNb.json`, where NN is the unit number (01 = Preface). Each file is a JSON list of paragraph strings in order; the unit's parts concatenate to exactly the original's paragraph count.
