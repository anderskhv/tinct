# r4 review: w4, Part One chapters 7–8 (modern-en and modern-da)

- Chapters reviewed: 7 (111 ¶) and 8 (50 ¶); every paragraph read, modern-en against Garnett and modern-da against modern-en. Counts unchanged.
- modern-en: 2 paragraphs changed — meaning 1 (7:83 “bricklayer” → “brickmaker”), stumble 1 (8:20 “at once … at once”). Names, terms and marks: no changes needed.
- modern-da: 27 paragraphs (36 edits) — meaning 6, Danish an editor would not pass 17, grammar/spelling 9, names and terms 4, du/De 0, marks 0. About one paragraph in six; no chapter needs redoing.
- Gate (books/classify-modern-en.py, padded scratch, ch 7–8): weighted similarity 0.671, REAL 2, GATE PASS.
- Checker (books/tools/check-modern-da.py) last line: `ch 8: ok`.
- Glossary conflicts with other workers: «kalesche» (w4) vs «kaleche» (glossary, w1–w9) — aligned to «kaleche»; «Sprechen Sie Deutsch, Ivan Andreitch» (w4) vs «Ivan Andreitj» (glossary, w5) — aligned to Andreitj; «Moskvatidende» (w4 8:14) vs «Moskva-Tidende» (w5) — left, for HARMONISE; «allesammen/altsammen» (w2, w3, w5, w9) vs «alle sammen/alt sammen» (w1, w6–w8, w4) — w4 made consistent, book-wide choice for HARMONISE.
- Open questions: 7:7 Fryrov/Fyrov (worker suggests HARMONISE: Fyrov); 7:71, 8:48 «den øverste præst» for the head priest (протопоп), «provsten» may read better; 8:44 “trump third in hand” rests on the printed “rump”; «kaleche» is the glossary spelling, DDO has «kalesche».
- This is a model review, not human review: a native Danish read of chapters 7–8 is still pending.
- Logs: en.json, da.json (chapter, i, before, after, why). Every change made by hand; no AI API calls.
