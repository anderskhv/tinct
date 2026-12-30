# w7 notes: chapters 12–13 (Part Two, Chapters 1–2), scan leaves 359–416

Input: `candidates/dead-souls-original-en.ocr-candidate.json` (12: 102 ¶, 13: 105 ¶).
Output: `original-en.json` (12: 85 ¶, 13: 104 ¶), `modern-en.json` (same counts), `modern-da.json` (same counts).

Evidence: the three IA djvu texts (`deadsouls0000niko_r3g0`, `deadsouls0000niko_a6x8`, `bwb_W9-BDU-636`) and the r3g0 page images `n359`–`n415` (leaf = printed page + 277; leaf 360 = p. [83]). One bwb image (leaf 414) was used to settle "man"/"men".

## Paragraph structure (old candidate index → new index, 0-based)

The candidate split many narrative paragraphs at sentence starts that are flush-left (continuation lines) in the printed page. Every merge below was checked on the page image (paragraph starts are indented in this printing; the merged lines are not). Two candidate paragraphs had swallowed a following paragraph (lost line breaks), which are split again.

Chapter 12 (merges; image in brackets):
- 2 + 3 → 2 [n359]
- 26 + 27 → 25 [n366]
- 29 + 30 → 27 [n368: "With the best of intentions" flush at page top]
- 33 + 34 → 30 [n370]
- 35 + 36 → 31 [n372]
- 37 + 38 → 32 [n373: Tyentyetnikov's speech continues, "If I concern" flush]
- 44 + 45 + 46 + 47 → 38 [n378]
- 53 + 54 → 44 [n385]
- 61 + 62 → 51 [n391]
- 65 + 66 + 67 → 54 [n394]
- 71 + 72 → 58 [n397]
- 81 + 82 → 67 [n399]
- 83 + 84 → 68 [n399]
- 85 + 86 → 69 [n399]

Full map, ch 12: 0–1→0–1; 2+3→2; 4–25→3–24; 26+27→25; 28→26; 29+30→27; 31→28; 32→29; 33+34→30; 35+36→31; 37+38→32; 39–43→33–37; 44–47→38; 48–52→39–43; 53+54→44; 55–60→45–50; 61+62→51; 63–64→52–53; 65–67→54; 68–70→55–57; 71+72→58; 73–80→59–66; 81+82→67; 83+84→68; 85+86→69; 87–101→70–84.

Chapter 13:
- 35 + 36 → 35 [n408: "Ulinka put in hastily" flush]
- 41 → 40, 41 (split) [n408: candidate had lost "clean’?”" and run on into the general's reply “I have never heard it.”, a separate paragraph]
- 53 + 54 → 53 [n410: ". . . “It was a most disgraceful action" flush]
- 64 + 65 → 63 [n412: "You’ll dine with me" flush]
- 91 + 92 → 89 [n414: "What a fool you will make of him!" flush]
- 104 → 101, 102, 103 (split) [n415: "kind . . .”" ends Tchitchikov's paragraph; “As to give you my dead souls?” is the general's own paragraph; "(Here there is a gap in the manuscript.)" is set on its own line]

Full map, ch 13: 0–34→0–34; 35+36→35; 37–40→36–39; 41→40+41; 42–52→42–52; 53+54→53; 55–63→54–62; 64+65→63; 66–90→64–88; 91+92→89; 93–103→90–100; 104→101+102+103.

## OCR corrections (`ch:¶ before → after (evidence)`)

Indices are the **old candidate indices** unless marked "(new)".

- 12:2 `rises higher — than` → `rises higher than` (r3g0, bwb; image n359)
- 12:9 `Petersburg even...”` → `Petersburg even . . .”` (image n360)
- 12:11 `character.;` → `character.` (r3g0)
- 12:16 `know your Why,` → `know you? Why,` (r3g0)
- 12:20 `looked. out` → `looked out` (all scans)
- 12:26 `and . ulterior` → `and ulterior` (r3g0, bwb)
- 12:26 `naked. ness` → `nakedness` (line-end hyphen; image n366)
- 12:26 `school. fellows` → `schoolfellows` (line-end hyphen; Garnett's 'schoolfellow' in 12:48–49)
- 12:28 `destined to — enjoy` → `destined to enjoy` (r3g0, bwb; image n367)
- 12:30 `understand. thing went wrong` → `understand. Everything went wrong` (all scans: 'Every-/thing')
- 12:32 `very strange DBA Des OfUr LS sensation` → `very strange sensation` (running head noise; image n370)
- 12:34 `heart and - soul` → `heart and soul` (r3g0, bwb; image n370)
- 12:36 `a ca. after` → `a career after` (bwb 'ca-/reer'; image n372)
- 12:36 `mean by itp` → `mean by it?` (bwb; image n372)
- 12:40 `he Was approaching` → `he was approaching` (all scans)
- 12:41 `came back . to him` → `came back to him` (r3g0)
- 12:41 `“Tyentyetnikov’s’; and` → `“Tyentyetnikov’s”; and` (a6x8)
- 12:41 `“Whose - prairies` → `“Whose prairies` (r3g0)
- 12:41 `“Tyentyetnikov’s’; when` → `“Tyentyetnikov’s”; when` (a6x8 pattern; image n374)
- 12:41 `within him — - burst` → `within him burst` (image n375)
- 12:41 `haven't` → `haven’t` (house apostrophe; image n375)
- 12:44 `you ordered us to be given a mug of what reply` → `you ordered us to be given a mug of vodka”; what reply` (r3g0 (line lost in candidate))
- 12:46 `sewing and . making` → `sewing and making` (image n378)
- 12:46 `their ' kitchen` → `their kitchen` (image n378)
- 12:46 `will you ' bring` → `will you bring` (image n378)
- 12:48 `hung hie head` → `hung his head` (r3g0, bwb)
- 12:48 `better not to . have` → `better not to have` (r3g0)
- 12:48 `from heaven I and earth` → `from heaven and earth` (r3g0)
- 12:50 `mean? . Did` → `mean? Did` (r3g0)
- 12:51 `utter that ae word` → `utter that all-powerful word` (a6x8, r3g0)
- 12:51 `all-powerful. word.` → `all-powerful word.` (r3g0)
- 12:52 `some-- thing` → `something` (line-end hyphen; r3g0)
- 12:52 `could I not help` → `could not help` (r3g0)
- 12:53 `could never have I said` → `could never have said` (r3g0; image n384)
- 12:55 `carved of moulded` → `carved or moulded` (bwb 'carved or'; 'moulded' on n387; sense)
- 12:56 `broken oft all` → `broken off all` (sense; image n387 region)
- 12:58 `begged him to - make` → `begged him to make` (r3g0)
- 12:59 `eau-deCologne` → `eau-de-Cologne` (line-end hyphen; Garnett's form in 12:62)
- 12:61 `dress-coat, — a pair` → `dress-coat, a pair` (r3g0, bwb; image n391)
- 12:62 `patent leather - boots` → `patent leather boots` (image n391)
- 12:65 `landing. stage` → `landing stage` (line-end hyphen/period noise; Garnett 'landing stage' in 12:43)
- 12:68 `visited. but` → `visited, but` (image n395 (broken comma; lower-case 'but'))
- 12:68 `stagSpered` → `staggered` (image n396 'stag-/gered')
- 12:68 `laughed; at him` → `laughed at him` (image n396)
- 12:68 `were to ' be seen` → `were to be seen` (r3g0)
- 12:70 `arrangement: of` → `arrangements of` (image n397 'arrange-/ments of')
- 12:72 `Andrey Ivanovitch, said nothing` → `Andrey Ivanovitch said nothing` (image n397 (no comma before 'said'))
- 12:74 `the word thou’?”` → `the word ‘thou’?”` (sense; r3g0)
- 12:75 `his voice.;` → `his voice.` (image n399)
- 12:90 `“] don’t` → `“I don’t` (r3g0)
- 13:0 `Corinthian capitals, Everywhere` → `Corinthian capitals. Everywhere` (r3g0)
- 13:1 `mixed up together - in him` → `mixed up together in him` (r3g0)
- 13:4 `your Excellency . .”` → `your Excellency . . .”` (image n405)
- 13:10 `He says: ‘If only I could in some way he says. ‘I know how to honour the men who have saved their country.` → `He says: ‘If only I could in some way . . .’ he says. ‘I know how to honour the men who have saved their country. . . .’ ”` (image n405)
- 13:11 `what does he . . . .. Why` → `what does he mean? . . . Why` (bwb; image n405)
- 13:16 `writing . . a history` → `writing . . . a history` (image n405)
- 13:42 `your Excellency knows.` → `your Excellency knows . . .”` (image n408)
- 13:43 `“T don’t` → `“I don’t` (r3g0)
- 13:44 `“ . There was` → `“. . . There was` (image n408)
- 13:44 `on the prince’s estate. They said` → `on the prince’s estate.’ They said` (image n409)
- 13:45 `“T don’t` → `“I don’t` (r3g0)
- 13:47 `“T can` → `“I can` (r3g0; image n409)
- 13:48 `‘Ah,” said they` → `‘Ah,’ said they` (image n409)
- 13:48 `. . . “We have come` → `. . . ‘We have come` (image n409)
- 13:49 `said the general. .` → `said the general.` (image n410)
- 13:53 `“T don’t` → `“I don’t` (r3g0; image n410)
- 13:54 `. “It was` → `. . . “It was` (image n410)
- 13:55 `‘Love us clean’? .. .”` → `‘Love us clean’? . . .”` (image n410)
- 13:57 `“Love us dirty, for any one will love us clean.’ Ha` → `“‘Love us dirty, for any one will love us clean.’ Ha` (image n410)
- 13:58 `began 2 quivering` → `began quivering` (r3g0)
- 13:62 `funny trick I the rogues` → `funny trick the rogues` (r3g0)
- 13:64 `don’t he angry` → `don’t be angry` (sense; r3g0)
- 13:64 `We are not te. blame` → `We are not to blame` (sense; r3g0)
- 13:66 `Excellency .. .”` → `Excellency . . .”` (image n412)
- 13:69 `” Sain the general` → `” said the general` (image n412)
- 13:72 `‘Love us clean...”` → `‘Love us clean . . .’ ”` (image n412)
- 13:80 `how’s thatr”` → `how’s that?”` (image n412)
- 13:81 `began as follows: have an uncle` → `began as follows: “I have an uncle` (r3g0; image n413)
- 13:81 `‘I don’t know my nephew,” he says; perhaps` → `‘I don’t know my nephew,’ he says; ‘perhaps` (image n413)
- 13:81 `my three hundred too.” ”` → `my three hundred too.’ ”` (image n413)
- 13:85 `passed away and died. . So,` → `passed away and died. . . . So,` (image n413)
- 13:85 `giving me my inheritance.` → `giving me my inheritance.”` (bwb; image n413)
- 13:86 `The valet appeared His` → `The valet appeared. His` (sense; image n414)
- 13:87 `to you?” '` → `to you?”` (image n414)
- 13:93 `‘Tchitchikov` → `Tchitchikov` (r3g0)
- 13:95 `is he very aged? How` → `is he very aged? How old is he?”` (r3g0; image n414)
- 13:97 `my good men.` → `my good man.` (bwb; image of bwb leaf 414)
- 13:98 `keep it quiet: tres.` → `keep it quiet. . . .”` (image n415)
- 13:104 `if your Excellency would be so “As to give` → `if your Excellency would be so kind . . .”` + new paragraph `“As to give …` (image n415)
- 13:41 `…will love us “I have never heard it.”` → `…will love us clean’?”` + new paragraph `“I have never heard it.”` (r3g0; image n408)
- 12:33(new) `however can your . . .` → `however can you? . . .` (image n373)
- 13:44(new) `‘We'll come.’` → `‘We’ll come.’` (house apostrophe)
- 13:63(new) `You'll dine` → `You’ll dine` (house apostrophe)
- 13:67(new) `“You'll allow` → `“You’ll allow` (house apostrophe)
- 13:86(new) `we'll come` → `we’ll come` (house apostrophe)
(13:104: the line break shown above marks the paragraph split listed under structure; the gap note was also split off as its own paragraph.)

## Left as printed (not OCR damage), and unresolved readings

- 12:36 (new) / candidate 12:42 "“Our dead master, we have lived to see you again!”": all three scans and image n375 read "dead". Possibly a printer's error for "dear", but it is what the page prints; kept. modern-en keeps "dead".
- 12:36 (new) "an expression at which only a Russian peasant could help laughing": all scans agree; kept.
- 12:40 (new) / candidate 12:49 "“When the post brought him newspapers": an opening quote mark with no speech, in all three scans (printer's stray mark). Kept in original-en; modern-en has no quote mark. Not settled from an image.
- 13:70 (new) "“How does it go?” he said, … ‘Love us clean . . .’ ”": the print has no second opening double quote before ‘Love (image n412); kept.
- Ellipses: the candidate's mixed forms ("even...", "master...", "devotion ...") are left as they are except where the image was checked; Garnett prints spaced ". . .".
- Name spelling: Garnett prints "Alexander Petrovitch" once (new 12:28) and "Alexandr" everywhere else; original-en keeps both as printed; modern-en harmonises to "Alexandr".
- No translator's footnotes occur in these chapters.

## modern-en

Written paragraph by paragraph from the corrected Garnett. Names as Garnett spells them. Kept: "soul(s)", the narrator's addresses, the general's "thou" (the familiar form is the point of 12:44, 12:59–68), "collegiate secretary", "actual civil councillor", "civil councillor", "cantonist", "Voltaire armchair", the manuscript-gap note.
Paragraphs under 85% of Garnett's word count are all short dialogue lines shortened only by contractions (13:31, 13:34, 13:36, 13:75, 13:85, 13:99, 13:100); none drops content.

### Gate (scratch folder padded with the other chapters from the candidate, identical in both editions; range 12–13)

```
  ch   12  sim 0.658  REAL        Part Two, Chapter 1
  ch   13  sim 0.664  REAL        Part Two, Chapter 2
dead-souls original-en -> modern-en  (2 chapters)
  weighted similarity : 0.660   (gate: <= 0.75)
  light+mechanical    : 0/2 = 0.0%   (gate: <= 5%)
  identical long paras: 0/138 = 0.0%   (gate: <= 5%)
  buckets: REAL-HEAVY 0  REAL 2  LIGHT 0  MECHANICAL 0
  wrapped scaffolding : 0   (gate: 0)
  truncated quotations: 0   (gate: 0)
GATE PASS
```

The first full draft scored 0.770 (FAIL); the ten longest paragraphs of ch 12 and ten of ch 13 were rewritten more freely (same content, new sentences) and the gate re-run. Re-read after the gate: first three, a middle stretch (12:38–44, 13:40–51) and last three paragraphs of each chapter against Garnett.

## modern-da

Translated paragraph by paragraph from the accepted modern-en above (gate PASS); Garnett for tone; the Russian early redaction (az.lib.ru text_0145, cp1251) consulted for forms of address. Chapter titles «Anden del, kapitel 1/2», section «Anden del» (to harmonise with the other workers' Part Two titles).

### Address (du/De)

- Tjitjikov ↔ Tentetnikov, Tjitjikov → the general, Tjitjikov → Ulinka («Deres Excellence», as Garnett's "your Excellency"): De throughout.
- The general → Tjitjikov: De until the dinner invitation (13:63), then **du** from 13:67 («Du tillader vel, at jeg klæder om …»), following the Russian («Ты мне позволишь одеваться при тебе?», later «Ну, брат, извини», «тебе мертвых душ»). The switch is Gogol's irony after the "thou" quarrel; keep it.
- The general's "thou" to Tentetnikov (12:44, 12:59–68): rendered «du» / «sagde du til ham»; Tentetnikov's reply to the general in De.
- Uncle Onufrij → nephew: du; nephew → uncle: De (12:31–33).
- Peasants, the old nurse and the husbands → the master: du (Russian folk «ты»; 12:36, 12:38). Officials → the German steward: du; the steward → the officials: «de herrer»; the steward → officials as a group (his invitation): I.
- Grigorij ↔ Perfiljevna: du. Ulinka ↔ her father: du. The general → his valet: du.

### Glossary additions (English → Danish)

| modern-en | modern-da |
|---|---|
| Mihailo | Mikhajlo |
| Grigory | Grigorij |
| Perfilyevna | Perfiljevna |
| Alexandr Petrovitch | Aleksandr Petrovitj |
| Fyodor Ivanovitch ("Fedka, the Bun") | Fjodor Ivanovitj («Fedka, Bollen») |
| Onufry Ivanovitch | Onufrij Ivanovitj |
| Fyodor Fyodorovitch Lyenitsyn | Fjodor Fjodorovitj Lenitsyn |
| Countess Boldyrev; Princess Yuzyakin | grevinde Boldyrev; fyrstinde Jusjakin |
| Uncle Pimen; the "Akulka" tavern | onkel Pimen; kroen »Akulka« |
| Assessor (the bay trace horse); "the rascally horse" | Assessoren; »det skurkagtige øg« |
| Kostroma, Yaroslavl, Nizhni | Kostroma, Jaroslavl, Nizjnij |
| Prince Gukzovsky; Count Trehmetyev | fyrst Gukzovskij; grev Trekhmetjev |
| collegiate secretary | kollegiesekretær |
| actual civil councillor (Onufry) | virkelig statsråd (glossary) |
| civil councillor (Tchitchikov's dream rank) | statsråd (glossary "state councillor") |
| cantonist | kantonist |
| "Love us dirty, for anyone will love us clean" | »Elsk os beskidte, for rene vil enhver elske os« |
| "Forward!" | »Fremad!« |
| your Excellency / his Excellency | Deres Excellence / hans Excellence |
| police captain | politikaptajnen (glossary) |
| eau-de-Cologne | eau de Cologne |
| miles (eight, eight hundred, twenty thousand) | mil (loose distances, per glossary) |

### Checker

```
$ python3 -I books/tools/check-modern-da.py parts/w7/modern-en.json parts/w7/modern-da.json
ch 12: ok
ch 13: ok
```

A read-only sentence-length count found three sentences over 60 words (12:41, 12:61, 13:0); each was split; none remains.

### Open questions for the Danish review

- 12:39 "martin" (Garnett; kept in modern-en): Danish «svale» follows modern-en. The Russian has «мартын», a gull («måge»); the reviewer may prefer «måge» on the Russian's authority, and modern-en "martin" may then want a harmonising note.
- 12:36 «Vores døde herre»: follows the printed "dead master" (see original-en notes); if the integration step decides "dead" is a misprint for "dear", both modern editions change («kære herre»).
