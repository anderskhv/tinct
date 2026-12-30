# Dead Souls: worker brief (proofread + modern-en, then modern-da)

You are one of nine parallel workers on the Dead Souls content package. Anders (the owner) asked for Dead Souls with modern English and modern Danish. This is the **content-only** stage of `books/BOOK-TASK-WORKFLOW.md`: write only inside your own folder `books/wip/dead-souls/parts/wN/` (N = your worker number). No app code, registry, `app/**`, shared tooling, other workers' folders, merges to main, deploys or PRs.

**Zero API spend.** Every word of modern English and Danish is written by you in this conversation, paragraph by paragraph. Never call any AI API, never run `generate-editions.cjs` or `books/translate-da.py`, never use a script that writes or rewrites text. Scripts that only read, count or check are fine.

Read first: `books/AGENTS.md` (section "Modern English"), `books/DANISH.md`, `books/wip/dead-souls/GLOSSARY.md`, `books/wip/dead-souls/SOURCE.md`.

## Your chapters

| Worker | Chapters (edition numbers) | Scan leaves (all three IA scans share them) |
|---|---|---|
| w1 | 1–2 (Part One ch. 1–2) | 17–62 |
| w2 | 3–4 (Part One ch. 3–4) | 63–131 |
| w3 | 5–6 (Part One ch. 5–6) | 132–191 |
| w4 | 7–8 (Part One ch. 7–8) | 192–255 |
| w5 | 9–10 (Part One ch. 9–10) | 256–310 |
| w6 | 11 (Part One ch. 11) | 311–357 |
| w7 | 12–13 (Part Two ch. 1–2) | 359–416 |
| w8 | 14 (Part Two ch. 3) | 417–467 |
| w9 | 15–16 (Part Two ch. 4–5) | 468–549 |

Input: `books/wip/dead-souls/candidates/dead-souls-original-en.ocr-candidate.json` (Constance Garnett's translation, rebuilt from three OCR scans of the Modern Library printing, copyright 1923 by Mrs. Edward Garnett; see SOURCE.md). It still has OCR errors.

## Step 1: proofread your chapters of the Garnett text

Read every paragraph of your chapters. Fix OCR damage only; never "improve" Garnett.

- Typical damage: `r` or `P` for `?` before a closing quote (`there r”`), `|` or `T` for `I`, `‘` or `’` where `“`/`”` belongs (or the reverse), words split or joined (`con veyed`, `ofthe`), letters misread (`tlie`, `windew`, `bazser`), lost dashes, stray symbols (`~ + « » © =`), a dropped line (a sentence that does not join up), page headers (`DEAD SOULS`) or page numbers left in, and wrong paragraph breaks (a paragraph that starts mid-sentence, or two speakers' speeches run together where Garnett gives each its own paragraph).
- Evidence, in this order: (1) the three OCR texts, `https://archive.org/download/{id}/{id}_djvu.txt` for `deadsouls0000niko_r3g0`, `deadsouls0000niko_a6x8`, `bwb_W9-BDU-636`; (2) when they disagree or all look wrong, the page image `https://archive.org/download/deadsouls0000niko_r3g0/page/n{leaf}_w1000.jpg` (leaf numbers above; view it with the Read tool). Never guess a reading you cannot see: if a word cannot be settled, leave it and list it in your notes.
- Keep Garnett's spelling (British: colour, recognise), her ellipses, her bracketed manuscript-gap notes in Part Two, and her name spellings.
- Remove the two translator's footnotes if they show up in your text (they are recorded in SOURCE.md).
- Write the corrected chapters to `parts/wN/original-en.json` (same shape: `{"chapters":[{"number","title","section","paragraphs":[...]}]}`, your chapters only, same numbers and titles as the candidate).
- In `parts/wN/NOTES.md` list every change as `ch:¶ before → after (evidence)`, and any paragraph split or merge as an old → new paragraph map. Paragraph indices are 0-based.

## Step 2: modern English (`modern-en`)

From your corrected Garnett text, one modern paragraph per Garnett paragraph, same order and count. Rules (books/AGENTS.md "Modern English", binding):

- A real modern-English rendering, sentence by sentence, not a summary, not a light spelling pass. Garnett is already readable: still write a fresh modern reading edition.
- Keep every claim, detail, joke, digression, simile, list, aside to the reader and lyrical passage, in sequence. Gogol's long comic similes and the narrator's addresses to the reader are the book: keep them whole.
- Keep names exactly as Garnett spells them (GLOSSARY.md). Keep "soul(s)" for the serfs; keep "poem" where Gogol calls the book a poem; keep the manuscript-gap notes.
- Keep exclamation marks unless the sentence is genuinely restructured; keep the dialogue's social register (Nozdryov's bluster, Manilov's sugar, Sobakevitch's bluntness, Korobotchka's fretting, Plyushkin's whine). Do not soften period language or add explanations that are not in the text.
- Length: each paragraph usually at least 75% of Garnett's word count; check any that fall below.
- Paragraph N starts with the content of Garnett's paragraph N; never merge or split.
- Curly quotes “ ” ‘ ’, em dashes —, no `--`, no straight double quotes.
- Write `parts/wN/modern-en.json` in the same shape and with the same chapter numbers, titles, sections and paragraph counts as your `original-en.json`.

### Gate (mandatory, blocking)

Copy your two files into a scratch folder as `dead-souls-original-en.json` and `dead-souls-modern-en.json` (only your chapters are in them, so renumber nothing; use `--chapters` with your numbers), then run the committed gate against that folder without editing it:

```bash
python3 -c "import importlib.util,sys,pathlib; s=importlib.util.spec_from_file_location('g','books/classify-modern-en.py'); m=importlib.util.module_from_spec(s); s.loader.exec_module(m); m.EDITIONS_DIR=pathlib.Path(sys.argv[1]); sys.argv=['g','dead-souls','--gate','--per-chapter','--chapters',sys.argv[2]]; m.main()" /path/to/scratch 1-2
```

If the gate's chapter indexing expects the whole book, pad the scratch files with the other chapters from the candidate (both editions identical for those) and pass your own range. The gate must PASS for your range. Record its output in NOTES.md. Then read your first three paragraphs of each chapter, a middle stretch and the last three against Garnett once more.

Commit (`content(dead-souls): wN proofread Garnett and modern-en ch X–Y`) and push your branch.

## Step 3: modern Danish (`modern-da`), only after your modern-en passes the gate

Follow `books/DANISH.md` exactly and `GLOSSARY.md` (names in Danish transliteration; De/du per relationship; »…« and ›…‹; straight apostrophe; no sentence over 60 words). Translate paragraph for paragraph **from your accepted modern-en**; Garnett settles meaning and tone, and the Russian (Part One: `http://az.lib.ru/g/gogolx_n_w/text_0140.shtml`, Academy edition vol. 6; Part Two early redaction: `http://az.lib.ru/g/gogolx_n_w/text_0145_mertvye_dushi_tom_2-rannye-glavy.shtml`, both cp1251) may be consulted to settle meaning. Natural contemporary Danish, adult register, literary voice; no calques.

- Write `parts/wN/modern-da.json`, same shape and paragraph counts as your modern-en.
- Run `python3 -I books/tools/check-modern-da.py parts/wN/modern-en.json parts/wN/modern-da.json` until every chapter prints ok (or each remaining flag is explained in NOTES.md).
- New names or terms not in GLOSSARY.md: list them in NOTES.md under "Glossary additions" with the English beside them (do not edit GLOSSARY.md).
- Commit separately (`content(dead-souls): wN modern-da ch X–Y`) and push.

The independent Danish review is a separate run; do not review your own Danish as if it were that review.

## Commit footer (every commit)

```
Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01MT1m8mq3NtYNBEbe7tz8nU
```

No model names anywhere in repository files. Do not open a PR. When done, end your session with a ten-line summary: chapters, OCR fixes made, paragraph-structure changes, unresolved readings (ch:¶), gate result, Danish checker result, commits pushed.
