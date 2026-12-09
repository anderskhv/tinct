# Source and rights: The Social Contract, tr. Henry J. Tozer (1895)

Retrieved 9 Dec 2026. Every claim below names the primary evidence it rests on.

## Why the live text must go

The live `social-contract-original-en` (and the `modern-en` and `modern-da` made from it) is G. D. H. Cole's translation (Dent, Everyman, 1913; Project Gutenberg #46333). Cole died in 1959. The translation is public domain in the US (published before 1930), but under life + 70 it stays protected in the UK and EU until the end of 2029. It is the only English text the live book has.

## The replacement

**Jean-Jacques Rousseau, *The Social Contract, or Principles of Political Right*, translated with an historical and critical introduction and notes by Henry J. Tozer, M.A. (Lond.). London: Swan Sonnenschein, May 1895.** Only Tozer's translation of Rousseau's text and Rousseau's own footnotes are used. Tozer's 96-page introduction, his endnotes and the 1895 preface are not used.

### Witnesses (scans)

| Witness | Where | What it is | OCR file sha256 |
|---|---|---|---|
| A: 1895 first edition | Internet Archive `india.history.resource.94272` (copy of the Bombay Branch of the Royal Asiatic Society) | Metadata: "Swan Sonnenschein and Co. (London)", 1895; creators "Rousseau, Jean Jacques; Tozer, Henry J. (Tr.)". The scan lacks several leaves (printed pp. 104, 157-164 and parts of others) and clips the right edge of pp. 228-229. | `1dd271d2186f32215eba3c1a5fcc1e3806137f9053fd6c04f58c1d3d0f5915f9` (`94272_djvu.txt`) |
| B: third edition, as reprinted | Internet Archive `in.ernet.dli.2015.38197` (Digital Library of India; Visva-Bharati copy) | Imprint page (OCR): "First published—May, 1895; Reprinted—January, 1898; ... January, 1905; ... 1912; ... January, 1924". "Preface to the Third Edition": "In the present edition the preface printed in the first and second editions has been omitted, and a few amendments have been made." A reader has underlined some passages, which garbles the OCR there. | `0886cadec9b4301eafaab3b19bd8cf2ce1fb54b09d0af12cf7270fc8e74e9b85` (`...Ed-3_djvu.txt`) |

Text basis: witness A wherever its scan has the page; witness B supplies the pages A lacks. Where the two OCR layers disagree, the reading was settled against the page images of B (rendered from its PDF) or by agreement of both layers. The pages supplied from B and every page-image transcription are listed per chapter in `work/scNN.json` (`source_note`). B is Tozer's own revised text ("a few amendments"), so the same translator and the same rights apply to both.

### Rights evidence

- **Publication:** 1895 (witness A metadata; witness B imprint page, "First published—May, 1895"). Public domain in the United States (published before 1930).
- **Translator identity:** the title page names "Henry J. Tozer, M.A. (Lond.)". The University of London *Historical Record (1836-1912)* (1912) lists "Tozer, Henry John: Philos. & Econ. 1893" among its M.A. graduates. The *India Office List* (1935, Internet Archive `in.ernet.dli.2015.533074`, record of services) reads: "TOZER, Henry John, M.A., late India Office.—Clerk, 2nd class, acctnt.-gen.'s dept., 19th Jan., 1882; B.A. (honours), London univ., 1889; M.A. (phil. and pol. econ.), 1893; ... retd., June, 1925." He also wrote *British India and its Trade* (Harper, 1902). He is a different person from Henry Fanshawe Tozer (1829-1916), the Oxford geographer, whom the "d. 1916" in the assignment brief appears to conflate with him.
- **Death:** the British Library's *Untold Lives* blog post "Henry John Tozer – India, Rousseau and sanitation in St Pancras" (June 2020) states that he died in October 1943 and that in 1939 he and his wife Amy lived in Kensington Park Gardens, Notting Hill. Status of this evidence: the post was found through a search index on 9 Dec 2026, but the page itself could not be retrieved that day (blogs.bl.uk now serves an archive loader, and the Wayback Machine was offline). **Open item before release:** retrieve the post, or the GRO death index / probate calendar entry for Henry John Tozer, Kensington, 1943, and record the exact passage here.
- **Corroboration of a pre-1956 death independent of that post:** he entered the India Office as a clerk in January 1882 and retired in June 1925, which puts his birth in the early 1860s; to be alive in 1956 he would have been over 90.
- **Conclusion:** if he died in 1943, the translation entered the public domain in the UK and EU on 1 Jan 2014. Rousseau died in 1778. Rousseau's footnotes are Rousseau's text in Tozer's translation.

### Alternative public-domain English texts considered

- *A Treatise on the Social Compact* (London: T. Becket and P. A. De Hondt, 1764), anonymous. A hand-keyed transcription exists (ECCO-TCP K107868.000, "Free"). Archaic and less readable than Tozer; it is the fallback if the Tozer death record cannot be confirmed.
- Rose M. Harrington's translation (New York: Putnam, 1893). The translator's dates are not established; not pursued.
- Charles Edwyn Vaughan (1915) and Gerard Hopkins (1947) are later and were not considered further.

## Tinct conventions applied to Tozer's text

- Tozer's note-reference numerals, page heads, catchwords and line-end hyphens are removed. Rousseau's own footnotes are moved out of the text into a footnote sidecar (`editions/social-contract-original-en.footnotes.json`, the format of `app/public/data/footnotes/`), anchored to the words the marker follows. No marker is left in the edition text.
- Italic is not kept (the editions carry plain text); a few Latin terms keep their ligatures (curiæ, centuriæ).
- Spelling, punctuation and Tozer's wording are otherwise as printed. Where a word is supplied from witness B or a page image, the chapter file says so.
