# Review — The Divine Names and The Mystical Theology

- **Structure:** 18 chapters, 140 paragraphs. `original-en` has 34,908 words and `modern-en` has 34,926; the alignment is exact.
- **Modern English:** written in 26 bundles, each passing the mechanical checker: no archaisms, sentences under 55 words, curly quotes, spaced em dashes.
- **Independent review:** 13 packets compared each `modern-en` paragraph against Rolt. 19 paragraphs failed and were replaced; the old and new text is in `english-fixed-paragraphs.json`.
- **Similarity gate:** `classify-modern-en.py --gate` passes, weighted similarity 0.570 (1 REAL-HEAVY, 17 REAL).
- **Baseline:** reviewers also found OCR errors in Rolt (see `SOURCE.md`); these were fixed in `original-en`.
- **Not done:** a visual QA in the reader. That belongs to the integration step.
