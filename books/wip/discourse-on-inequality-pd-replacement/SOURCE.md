# Source and rights: A Discourse upon the Origin and Foundation of the Inequality among Mankind (London: R. and J. Dodsley, 1761)

Retrieved 9 Dec 2026.

## Why the live text must go

The live `discourse-on-inequality-original-en` is G. D. H. Cole's translation (Dent, Everyman, 1913; Project Gutenberg #46333). Cole died in 1959, so it is protected in the UK and EU until the end of 2029. The live `modern-en` and `modern-da` were made from it. The live `original-fr` (Rousseau, 1755) is public domain and is not affected.

## The replacement

**Jean-Jacques Rousseau, *A Discourse upon the Origin and Foundation of the Inequality among Mankind*. By John James Rousseau, Citizen of Geneva. London: printed for R. and J. Dodsley, in Pall-mall, MDCCLXI [1761].** Anonymous translation. Collation lx, 260 pp.: dedication to the Republic of Geneva, preface, advertisement concerning the notes, the question, the discourse in two parts, and Rousseau's notes (pp. 185-260). English Short Title Catalogue T62622.

### Witnesses

| Witness | Where | Notes | OCR sha256 |
|---|---|---|---|
| A: 1761, Princeton Theological Seminary copy | Internet Archive `discourseuponor00rous` | Title page (OCR): "LONDON: Printed for R. and J. Dodsley, in Pallmall. MDCCLXI." Complete to "FINIS". | `1aa8440cabf92debb58892b3d547d610220cec1a4c7be3ba5e10f009dcbb4888` |
| B: 1761, John Adams Library copy (Boston Public Library) | Internet Archive `discourseuponori00rous` | Same edition, with Adams's manuscript annotations in the margins (they garble the OCR in places). Complete to "FINIS". | `78f0c25549918855034efbf319533fc6d41ca22c46efdf253f056a09f0a952d3` |
| C: Harvard Classics, vol. 34 (P. F. Collier, 1910), ed. Charles W. Eliot | Project Gutenberg #11136 (release 1 Feb 2004, updated 28 Oct 2024) | The same translation, with spelling and capitals modernised, giving only the Question and the Discourse (no dedication, preface or notes). The Gutenberg transcriber's note: "The name of the translator was not given". | `b294cf035727fa5e9c71b9e77e0e608b475de82a66128711c336a2a73ac71fe1` |

### Rights evidence

- The translation was printed in 1761 without a translator's name (witness A and B title pages; witness C transcriber's note). Any translator of a 1761 book died long before 1956, and a work published anonymously in 1761 is in the public domain everywhere.
- The Harvard Classics edition (1910) is public domain in the US (published before 1930). Its editor, Charles W. Eliot, died in 1926, so any editorial contribution is public domain in the UK and EU as well. Its changes are typographic (long s, capitals, "tho'" to "though").
- Rousseau died in 1778.

### How the edition is made

- **Question, exordium, Part 1, Part 2:** witness C verbatim (italic markers and the transcriber's note removed). Checked against the 1761 OCR (witness A) with long s read as s: sequence agreement 0.949 over 25,146 words, and every difference of six words or more on the 1761 side is page furniture (running heads, signatures, catchwords), Adams's marginalia, or the notes section, which C omits by design. C therefore carries the complete 1761 text of these parts.
- **Dedication, preface, the Horace-style epigraph from Persius, and the advertisement concerning the notes:** transcribed from witnesses A and B (their OCR layers merged and the long s resolved), then proofread by hand into the spelling convention of C: long s as s, common nouns in lower case, period spellings kept ("chuse", "shew", "'tis", "cotemporaries"). The two damaged spots were read from the raw OCR: "at a proper season" (end of the citizens' paragraph) and the signature block.
- **Rousseau's notes (pp. 185-260):** not yet in the edition. `extracts/notes-1761-ocr-draft.json` holds an unproofread, machine-normalised draft (about 14,800 words) for the next stage.
- The title page's Aristotle epigraph ("Non in depravatis...") is not included, as in the live edition.
