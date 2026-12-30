# r5 review of w5: Dead Souls ch. 9–10 (Part One ch. 9–10), modern-en and modern-da

This is a model review, not a human one. A native Danish read is still pending.

- **Read:** all 135 paragraphs (100 + 35) of modern-en against w5's proofread Garnett, and of modern-da against modern-en. Paragraph counts are unchanged.
- **modern-en: 5 paragraphs changed** (`en.json`). Meaning 2 (10:9 the godfather is Mihail; 10:13 "hurriedly" restored). Reader stumbles 2 (9:97, 9:99). Terms 1 (10:13 Garnett's "chaise"). Typography 1 (10:4 Kopeykin's speech closed; Garnett's print leaves it open, and original-en keeps it that way).
- **modern-da: 18 paragraphs changed** (`da.json`, about 1 in 7.5). Meaning 5, including 9:94 «størjer» (tuna) changed to «stører» (sturgeon) and 10:4 «I er dit … I er dat». Danish an editor would not pass 10, mostly calques: «mellem djævelen og det dybe hav», «efter følgende linjer», «uden fejl», «deres bedre», «vogntrosse». Grammar and commas 6. Marks 1. Names and terms 0. du/De 0.
- **Gate** (unedited `classify-modern-en.py`, ch. 9–10 as positional 1-2): sim 0.694 / 0.692, weighted 0.693, 0 light, 0 identical, **GATE PASS**.
- **Checker's last line:** `ch 10: ok`. Both chapters are ok. The worker's explained ch. 10 quote flag is gone now that 10:4 is closed.
- **Open questions:**
  - 9:97, 10:0: w4 writes «inspektøren for medicinalkollegiet», w5 «inspektøren for medicinalvæsenet». Harmonise.
  - 10:19–31: w5 has Tjitjikov say *du* to Nozdrjov (Russian «что ты путаешь?»). The glossary says *De* with every landowner, and w4 records only Nozdrjov → Tjitjikov *du*. Harmonise.
  - 10:9: "eleven if not twelve stone" became «halvfjerds, hvis ikke femoghalvfjerds, kilo». w3 converts stone the same way.
  - 10:19: the proverb's "five miles" became «fem mil», while w3 writes «engelske mil» for exact miles. Loose distance, so allowed by the glossary, but confirm.
  - 10:25 original-en (w5's proofread Garnett, not in my remit): `‘If only Tchitchikov were here,” said he` should end with `’`. Left for whoever owns original-en.
- **Redo needed:** no. Both languages are faithful and complete, and the changes are local.
