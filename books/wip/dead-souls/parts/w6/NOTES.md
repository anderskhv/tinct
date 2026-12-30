# w6 notes: Part One, Chapter 11 (edition chapter 11, scan leaves 311–357)

Input: `candidates/dead-souls-original-en.ocr-candidate.json`, chapter 11 (49 paragraphs, 14,445 words).
Output: `original-en.json` (46 paragraphs, 14,443 words) and `modern-en.json` (46 paragraphs, 14,397 words).

## Step 1: proofreading method

- Word-aligned the candidate against all three djvu.txt scans (`deadsouls0000niko_r3g0`, `deadsouls0000niko_a6x8`, `bwb_W9-BDU-636`) and read every disagreement; also searched the candidate for stray symbols, straight quotes, spaced dashes and broken ellipses, and read the whole chapter.
- Page images viewed (r3g0, `page/n{leaf}_w1000.jpg`): leaves 311, 312, 317, 324, 326, 327, 328, 337, 339, 341, 347, 351, 352. Page number N is leaf N+277 in this chapter (p. 34 = leaf 311).
- Garnett's spaced ellipsis (`. . .`) is what the page shows; damaged or unspaced ellipses were restored to it.
- No translator's footnote falls in this chapter.

## Paragraph structure (old candidate index → new index, 0-based)

| Old | New | Why |
|---|---|---|
| 0–9 | 0–9 | unchanged |
| 10 | 10, 11 | Tchitchikov's reply “So I am to go and run off to the market to sell him!” is its own paragraph on leaf 311; the OCR had run it into Selifan's speech as `% co I am … sell im!` |
| 11–19 | 12–20 | unchanged (shifted) |
| 20 + 21 | 21 | false break: “Alas! / the author …” runs on (lower-case start; no indent in any scan) |
| 22 | 22 | |
| 23 + 24 | 23 | false break before “For two months he was unwearying …”: no indent on leaf 324 |
| 25–31 | 24–30 | |
| 32 + 33 + 34 | 31 | false breaks before “It seemed as though fate itself …” (leaf 337) and “Now he could gain in one year …” (leaf 339): both lines start flush, no indent |
| 35–48 | 32–45 | |

The break before “And so here we have the full-length portrait …” (old 39, new 36) was checked on leaf 347 and is real (indented).

## Step 1: changes (`ch:¶ before → after (evidence)`, ¶ = candidate index before the restructuring above)

- 11:2 `hadn’t your”` → `hadn’t you?”` (bwb; r for ?)
- 11:9 `In two-hours’ time` → `In two hours’ time` (r3g0, bwb; image leaf 311)
- 11:9 `I’ll... I’ll` → `I’ll . . . I’ll` (image leaf 311)
- 11:10 `hindrance.” % co I am to go and run off to the market to sell im!` → `hindrance.” ¶ “So I am to go and run off to the market to sell him!”` (image leaf 311: separate paragraph)
- 11:11 `another like My safe` → `another like him. . . .”` (image leaf 312)
- 11:12 `when I want to sell I’ll sell him` → `when I want to sell him I’ll sell him` (all three scans; image leaf 312)
- 11:12 `I'll see to you` → `I’ll see to you` (quote style)
- 11:12 `now, I'll give you such a dressing ... you` → `now, I’ll give you such a dressing . . . you` (image leaf 312)
- 11:14 `the little — shops` → `the little shops` (r3g0, bwb)
- 11:14 `with . the short` → `with the short` (r3g0, bwb)
- 11:14 `window. - He` → `window. He` (r3g0, bwb)
- 11:15 `sort— which` → `sort—which` (line-end dash)
- 11:15 `our hero; settling` → `our hero, settling` (r3g0, bwb)
- 11:15 `anc their master` → `and their master` (misread letter)
- 11:16 `nature - crowned` → `nature crowned` (r3g0, bwb)
- 11:16 `my eyes. .. Ah` → `my eyes. . . . Ah` (image leaf 317)
- 11:17 `to - Selifan` → `to Selifan` (image leaf 317)
- 11:18 `“Tl hang you` → `“I’ll hang you` (image leaf 317)
- 11:19 `race along . . how` → `race along . . . how` (image leaf 317)
- 11:19 `night! .. . Heavenly` → `night! . . . Heavenly` (spaced ellipsis as printed)
- 11:19 `One wakes —and` → `One wakes—and` (line-start dash)
- 11:19 `appetite — for` → `appetite for` (all three scans)
- 11:20 `if he has - some` → `if he has some` (r3g0, bwb)
- 11:20 `very. stoutness` → `very stoutness` (stray point)
- 11:21 `But... perhaps` → `But . . . perhaps` (r3g0 spaced ellipsis)
- 11:22 `your -heart` → `your heart` (r3g0, a6x8)
- 11:22 `remain . and` → `remain and` (r3g0, bwb)
- 11:22 `you'll get on` → `you’ll get on` (quote style)
- 11:24 `“1’1l knock` → `“I’ll knock` (r3g0)
- 11:24 `I'll let you` → `I’ll let you` (quote style)
- 11:25 `‘The Lord` → `“The Lord` (image leaf 326)
- 11:25 `fully deceived? .”` → `dreadfully deceived. . . .”` (all three scans; image leaf 327)
- 11:26 `of -a-very.— old` → `of a very old` (r3g0, bwb)
- 11:26 `on ° the` → `on the` (r3g0, bwb)
- 11:27 `upward journey From` → `upward journey. From` (r3g0)
- 11:27 `Russia—‘“No, no,”` → `Russia—“No, no,”` (bwb)
- 11:27 `petitioner's hand` → `petitioner’s hand` (quote style)
- 11:27 `I. . . . . no, no!` → `I . . . no, no!` (bwb)
- 11:28 `together: ‘Why, hang` → `together: “Why, hang` (opening double quote)
- 11:28 `answered, “‘it’s divided` → `answered, “it’s divided` (a6x8)
- 11:28 `heads.” ‘The slow-witted` → `heads.” The slow-witted` (r3g0)
- 11:28 `what to do... the devil` → `what to do . . . the devil` (spaced ellipsis as printed)
- 11:29 `his long out fast` → `his long drawn-out fast` (all three scans)
- 11:29 `complexion, already ...` → `complexion, already . . .` (spaced ellipsis as printed)
- 11:30 `Officials . were` → `Officials were` (r3g0, bwb)
- 11:31 `line broke— don’t` → `line broke—don’t` (line-end dash)
- 11:31 `get hold of!” !””` → `get hold of!”` (r3g0, bwb)
- 11:33 `will interview your”` → `will interview you?”` (r3g0, bwb)
- 11:33 `not a, man` → `not a man` (r3g0, bwb)
- 11:33 `sangfroid` → `sang-froid` (all three scans)
- 11:33 `say: ‘Well, well!”` → `say: “Well, well!”` (opening double quote)
- 11:34 `further: “‘so that’s` → `further: “so that’s` (r3g0, bwb)
- 11:34 `brought into [63] I play` → `brought into play` (image leaf 341; page number)
- 11:34 `tried his — agreeable` → `tried his agreeable` (image leaf 341)
- 11:34 `flattery. which` → `flattery, which` (image leaf 341 (comma reads as point in OCR))
- 11:34 `escape a criminal charge But` → `escape trial on a criminal charge. But` (all three scans; image leaf 341 (lost point))
- 11:34 `no property!’ ”` → `no property!’”` (spacing of closing quotes)
- 11:35 `occurred ta him` → `occurred to him` (misread letter)
- 11:35 `peasants —by` → `peasants—by` (line-start dash)
- 11:35 `Why note I’ll` → `Why not? I’ll` (r3g0, bwb)
- 11:37 `and s0 on` → `and so on` (bwb)
- 11:39 `some thing great` → `something great` (bwb; line-end hyphen)
- 11:39 `something petty —has` → `something petty—has` (line-start dash)
- 11:40 `shown him — such` → `shown him—such` (r3g0 has no space)
- 11:41 `my lade”` → `my lad?”` (r3g0, bwb)
- 11:42 `private affairs— is it` → `private affairs—is it` (line-end dash)
- 11:42 `It really is... er. . . .` → `It really is . . . er. . . .` (spaced ellipsis as printed)
- 11:42 `understand! . . . .”` → `understand! . . .”` (r3g0)
- 11:42 `muscular youre man` → `muscular young man` (image leaf 351)
- 11:42 `yard dog —fled` → `yard dog—fled` (image leaf 351)
- 11:42 `they — would` → `they would` (image leaf 352)
- 11:42 `And — then like` → `And then like` (stray dash)
- 11:47 `feather. - Selifan` → `feather. Selifan` (stray mark)
- 11:47 `“(Damnation` → `“Damnation` (r3g0, bwb)
- 11:47 `all!”— how` → `all!”—how` (line-end dash)
- 11:47 `Wha was it` → `Who was it` (r3g0)
- 11:47 `people, —in` → `people,—in` (all three scans)
- 11:47 `screws— no` → `screws—no` (line-end dash)
- 11:47 `away! ... And` → `away! . . . And` (spaced ellipsis as printed)
- 11:48 `inspiration. . . Russia` → `inspiration. . . . Russia` (spaced ellipsis as printed)

## Readings left as printed (unresolved / not OCR damage)

- 11:31 (new index) “But both his fortune and all his foreign treasures were lost. other amateurs of such things turned up …”: the page (leaf 341) shows a point and a lower-case “other”; probably a printer's semicolon, but it cannot be settled from the page. Left as printed.
- 11:20 (new) “and one doses, sinks into forgetfulness”: all three scans read “doses” (a misprint for “dozes” in the printing). Left as printed in original-en; modern-en has “doze”.
- 11:22 (new) “take care of your kopeks”: printed so (all three scans), though Garnett spells “kopeck” elsewhere in the chapter. Left as printed.
- 11:34 (new) “belfrys”: printed so in all three scans. Left as printed.
- 11:21 (new) “saying, Fie! what a horrid man!” has no quotation marks in the printing; left as printed.

## Step 2: modern-en

Written paragraph by paragraph from the corrected Garnett text above; Garnett settles every reading (the Russian was not used for English content). Names as in GLOSSARY.md (Tchitchikov, Selifan, Petrushka, Pavlushka, Nozdryov, Manilov, Prince Hovansky, Shamsharev, Kifa Mokievitch, Moky Kifovitch); “poem” kept (“this poem”, “our poem”, “the poem that is now coming into the light”); “soul(s)” kept (“two hundred roubles a soul”); “the town of N.” kept; ranks as Garnett (civil councillor, collegiate councillor). Every paragraph is between 0.85 and 1.3 of Garnett's word count.

### Gate (books/classify-modern-en.py, unedited, scratch folder with chapters 1–10 padded identically from the candidate, `--chapters 11`)

```
  ch   11  sim 0.633  REAL        Part One, Chapter 11
dead-souls original-en -> modern-en  (1 chapters)
  weighted similarity : 0.633   (gate: <= 0.75)
  light+mechanical    : 0/1 = 0.0%   (gate: <= 5%)
  identical long paras: 0/38 = 0.0%   (gate: <= 5%)
  buckets: REAL-HEAVY 0  REAL 1  LIGHT 0  MECHANICAL 0
  wrapped scaffolding : 0   (gate: 0)
  truncated quotations: 0   (gate: 0)
GATE PASS
```

After the gate, ¶0–2, ¶24, ¶26 and ¶43–45 were read once more against Garnett.

Hashes (sha256): original-en.json `636de9b1c764fe69527c5fe13e31f75d742da1959ef64854fb6d7e46ec84eb09`; modern-en.json `26b0b4b74e4cc637c6abdd5033b91fd580bcf82e1169105356e7f052f9f832c7`.

## Step 3: modern-da

Translated paragraph by paragraph from the accepted modern-en above (46 paragraphs, 13,833 words); Garnett settled meaning and tone. Written by hand in the conversation; no script or API wrote any text.

- Chapter title proposed as «Første del, kapitel 11», section «Første del» (to harmonise with the other workers).
- Speech »…«, quotation inside speech ›…‹ (¶31: ›Vores far var et udyr …‹). Garnett's spaced ellipsis is rendered «…». Straight apostrophe only (hva').
- No sentence over 60 words (checked by counting; Gogol's long sentences in ¶14, ¶16, ¶17, ¶20, ¶22, ¶31, ¶34, ¶35, ¶37 and ¶39 are split inside the paragraph).
- Address (GLOSSARY): Tjitjikov to Selifan *du*, Selifan to Tjitjikov *De*; the courier to Selifan *du*; father to Pavlusjka *du*; the teacher to his pupils *du*; Tjitjikov and the petitioner *De*; the secretary to Tjitjikov *De*; the two customs officials' quarrel *du* (Russian ты: «du er en præstesøn»); the landowner to his steward *du*; the servants to Kifa Mokijevitj *De*, Kifa to the servants (plural) *I*; the author to his readers *I/jer*, the readers to the author *du*; the author to Russia, to the road and to the troika *du*, to the horses *I*.
- Unit: ¶17 "some six hundred miles" → «henved seks hundrede engelske mil» (the figure is kept; a Danish «mil» would multiply it). Yards → «alen» (¶19 moustaches «en alen lange»; ¶31 «hvor mange alen klæde»), pounds → «pund».

### Checker

`python3 -I books/tools/check-modern-da.py parts/w6/modern-en.json parts/w6/modern-da.json` → `ch 11: ok`.

### Glossary additions (not in GLOSSARY.md)

| Garnett / modern-en | Danish |
|---|---|
| Prince Hovansky (letters "signed by Prince Hovansky" = banknotes) | fyrst Khovanskij |
| Shamsharev (staff-captain) | Sjamsjarev |
| Pavlovskoe (the hamlet Tchitchikov imagines) | Pavlovskoje |
| the Palace of Justice | Justitspaladset |
| the Trustee Committee / Board of Trustees (mortgage office) | Formynderskabsrådet |
| the Customs Office / the customs | toldvæsenet / tolden; customs official = tolder |
| legal agent | sagfører |
| bogatyr | bogatyr (kept, no gloss, as in modern-en) |
| the Taurida and Kherson provinces | Taurien- og Kherson-guvernementerne |
| a Yaroslav peasant | en bonde fra Jaroslavl |
| "lapwings" (fussy women) | »viber« |
| magpie (piebald nag) | skade |
| "Not white were the snows" (song) | »Ikke hvid var sneen« |
| the Assessor (horse) | Assessoren |
| civil councillor (Tchitchikov's colleague) | statsråd (as GLOSSARY "state councillor") |

Hash (sha256): modern-da.json `8673ed24cd8c7bd8706afbc6b14dd03b25f0514d27fc12dea83f9871ba2686e2`.
