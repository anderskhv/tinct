# Review — One Hundred and Fifty Chapters

- **Greek:** 12 helpers corrected the Migne OCR chapter by chapter against the PG 150 page images. Each chunk passed these checks:
  - chapters are consecutive;
  - no Latin letters remain;
  - chapter boundaries were checked against the next heading;
  - chapter headings misread by the OCR were fixed;
  - dropped lines were restored from the images.

  Doubtful readings are listed in `greek-uncertain-readings.json`. Most are accents or breathings, plus misprints in Migne that were kept as printed. 150 paragraphs, about 23,100 Greek words.
- **Translation:** made from the Greek in 14 bundles with fixed terms: essence, energy, power, hypostasis, uncreated, grace, deification, intellect, image and likeness, participation. Each bundle passed the checker (number prefix, no Greek in the English, length, sentences of 55 words or fewer, no archaisms).
- **Independent review against the Greek:** 17 packets covering all 150 chapters. 31 failed and were replaced. The old text, new text and reason are in `english-fixed-paragraphs.json`. Main defects:
  - who acts or is acted on (ch. 3, 6, 34, 78, 91, 131);
  - negations and scope (ch. 122, 146);
  - lost conditional or concessive force (ch. 45, 53, 55);
  - Trinitarian precision (ch. 36: the Spirit's distinct mode of existence);
  - sentences over 55 words;
  - stiff English.

  Where Migne's Greek is corrupt (for example θεΐτας for διθεΐτας in ch. 147, ἀνούσιος in ch. 122), the English follows the plain sense.
- **Final mechanical check:** every paragraph starts with its number, no straight quotes, no spaced dashes, no Greek letters, no sentence over 55 words. About 30,000 English words.
- **Gate:** not applicable; there is no `original-en`.
- **Not done:** collation against a modern critical edition (Chrestou or Sinkewicz). Their readings are not public domain, and this edition reproduces Migne. Visual QA in the reader also remains.
