# The House of the Seven Gables: content status (work in progress, not for merge)

Updated 15 Dec 2026. Request: issue #1079. Branch `claude/issue-1079-20261215-1935` (carries all earlier work).

| Piece | State |
| --- | --- |
| `SOURCE.md`, `raw.txt` | Done. Gutenberg #77, Title/Author validated, SHA-256 recorded. |
| `editions/…-original-en.json` | Done. 22 units (Preface = chapter 1, Hawthorne's I–XXI = chapters 2–22), 937 paragraphs, 103,015 words. |
| `modern-en` | **20 of 22 units written** (unit 20 chapter XIX 'Alice's Posies', 62 paragraphs, gate 0.651 PASS; units 1-20 together PASS, 0.650, 0 light/mechanical, 1 of 785 identical long paragraphs) (earlier: unit 19 chapter XVIII 'Governor Pyncheon', 28 paragraphs, gate 0.606 PASS; units 1-19 together PASS, 0.650, 0 light/mechanical, 1 of 728 identical long paragraphs) (earlier: unit 18 chapter XVII 'The Flight of Two Owls', 50 paragraphs, gate 0.696 PASS; units 1-18 together PASS, 0.652, 0 light/mechanical, 1 of 700 identical long paragraphs) (earlier: unit 17 chapter XVI 'Clifford's Chamber', 35 paragraphs, gate 0.598 PASS; units 1-17 together PASS, 0.650, 0 light/mechanical, 1 of 656 identical long paragraphs) (earlier: unit 16 chapter XV 'The Scowl and Smile', 49 paragraphs, gate 0.695 PASS; units 1-16 together PASS, 0.653, 0 light/mechanical, 1 of 626 identical long paragraphs) (earlier: unit 15 chapter XIV 'Phœbe's Good-bye', 45 paragraphs, gate 0.633 PASS; units 1-15 together PASS, 0.650, 0 light/mechanical, 1 of 580 identical long paragraphs) (earlier: unit 14 (unit 14 chapter XIII 'Alice Pyncheon', 95 paragraphs, gate 0.652 PASS; units 1-14 together PASS, 0.650, 0 light/mechanical, 1 of 541 identical long paragraphs) (unit 11 gate 0.527, unit 12 0.604, unit 13 0.566, all PASS; units 1–13 together PASS, 0.650, 0 light/mechanical, 0 identical long paragraphs) by hand as `parts/en/NN*.json` (Preface and chapters I–XIII). Gate on units 1–9: PASS, weighted similarity 0.680; units 8–10: PASS, 0.584 (limit 0.75), 0 light/mechanical, 0 identical long paragraphs; units 8 and 9 score 0.585 and 0.554. Next: chapter XX "The Flower of Eden" (unit 21). |
| merged `modern-en` edition file | Not yet built. It is assembled from `parts/en/` once all 22 units exist, then the whole-book gate runs. Not committed while partial. |
| `modern-da` | Not started (starts after modern-en passes the whole-book gate). |
| Onboarding, introduction pieces, primer, Danish extras | Not started. |
| `taxonomy.md`, `HANDOFF.md` | Not started. Agreed: House `novel`, form `novel`, era `modern`, shelf `gothic-novels` primary, `american-novels` second. |

Parts file naming: `parts/en/NN.json` or `NNa/NNb.json`, where NN is the unit number (01 = Preface). Each file is a JSON list of paragraph strings in order; the unit's parts concatenate to exactly the original's paragraph count.
