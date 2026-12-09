# Review — Four Hundred Chapters on Love

- **Structure:** 5 chapters, 403 paragraphs, aligned exactly between `original-grc` (18,957 Greek words) and `modern-en` (about 23,200 words).
- **Translation:** made from the Greek in 13 bundles with fixed terms: ἀπάθεια dispassion, προσπάθεια attachment, λογισμός thought, νοῦς intellect, θεωρία contemplation, φιλαυτία self-love, κενοδοξία vainglory, ἀκηδία listlessness, μνησικακία resentment, λόγοι inner principles, λύπη sorrow, προαίρεσις free choice. Each bundle passed the checker: every paragraph keeps its number prefix, no Greek appears in the English, and the length is plausible.
- **Independent review against the Greek:** 9 packets covering all 403 paragraphs. 32 paragraphs failed and were replaced; the old text, new text and reason are in `english-fixed-paragraphs.json`. The fixes were for:
  - reversed or misassigned agents (II.37: Christ, not Stephen, prays "they do not know"; III.18; IV.39);
  - lost comparisons, conditions or purpose clauses;
  - drift from the fixed terms (λύπη, γνώμη);
  - stiff English.
- **Consistency pass:** American spelling throughout. πορνεία is always "fornication".
- **Gate:** `classify-modern-en.py` compares against `original-en`, which this book does not have, so the gate does not apply. Fidelity was checked by the review against the Greek instead.
- **Not done:** collating the Greek against PG 90 (see `SOURCE.md`) and a visual QA in the reader.
