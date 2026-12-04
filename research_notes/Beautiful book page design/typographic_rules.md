# Typographic rules for a beautiful book page (canonical authorities → screen)

Scope: concrete, sourced rules from Bringhurst, Tschichold, Butterick, Rutter and the canons of page construction, plus their CSS equivalents, for a classics reading app (Tinct). Where a rule could not be verified from a fetched source, it is listed under Gaps, not Findings.

## 1. Measure, type size and leading (Bringhurst, Butterick, Rutter)

### Takeaway
The authorities converge on about 45–75 characters per line (66 ideal) for a single column of serif text. Butterick stretches the upper end to 90. Line spacing is 120–145% of the type size. Print body is 10–12 pt; screen body is 15–25 px. On the web, set the measure in em (about 33em ≈ 66 characters) and line-height as a unitless number.

### Cited Findings
- Bringhurst: "Anything from 45 to 75 characters is widely regarded as a satisfactory length of line" for a single-column page in a serifed text face at text size. "The 66-character line (counting both letters and spaces) is widely regarded as ideal." — [Rutter, Elements of Typographic Style Applied to the Web, 2.1.2](http://webtypography.net/2.1.2)
- Bringhurst: for multi-column work "a better average is 40 to 50 characters." — [webtypography.net 2.1.2](http://webtypography.net/2.1.2)
- Rutter (CSS): an average character is about 0.5em, so a 33em box holds about 66 characters. Em-based ("elastic") widths keep the measure constant when the reader changes text size. Fixed px widths do not: a 400px box gives about 66 characters at 12px but about 50 at 16px. — [webtypography.net 2.1.2](http://webtypography.net/2.1.2)
- Butterick: "The average line length should be 45–90 characters (including spaces)." As a rule of thumb, a line holds about 2–3 lowercase alphabets. Set the basic length with page margins, not paragraph indents. He calls inattention to line length the major flaw of many responsive layouts. — [Practical Typography: Line length](https://practicaltypography.com/line-length.html); [Summary of key rules](https://practicaltypography.com/summary-of-key-rules.html)
- **Disagreement:** Bringhurst's upper limit is 75 (66 ideal). Butterick's is 90. — sources above.
- Butterick: "Point size should be 10–12 points in printed documents, 15–25 pixels on the web." — [Summary of key rules](https://practicaltypography.com/summary-of-key-rules.html)
- Butterick: "Line spacing should be 120–145% of the point size." Set CSS `line-height` "preferably without units." Fonts set at the same point size can look different sizes, and smaller-looking fonts need less line spacing. — [Practical Typography: Line spacing](https://practicaltypography.com/line-spacing.html)
- Bringhurst rule 2.2.1: "Choose a basic leading that suits the typeface, text and measure." Rule 2.2.2: "Add and delete vertical space in measured intervals" (vertical rhythm). — [webtypography.net TOC](http://webtypography.net/toc), [2.2.1](http://webtypography.net/2.2.1)
- Rutter (CSS): use a unitless multiplier, e.g. `font: 12pt/1.25 …`. Values of 1.3 or higher are common for web text, and his own site uses 1.5. Values below 1 suit only short display text. — [webtypography.net 2.2.1](http://webtypography.net/2.2.1)
- Bringhurst rule 3.1.1: "Don't compose without a scale" (use a fixed set of related sizes for the type hierarchy). — [webtypography.net TOC](http://webtypography.net/toc)
- The four most important choices for body text are point size, line spacing, line length and font. — [Butterick summary](https://practicaltypography.com/summary-of-key-rules.html)

### Inferences
- For Tinct on screen, aim for a `max-width` of about 30–34em on the text column (about 60–70 characters) with body `line-height` around 1.35–1.5. Long-measure screens and older readers favour the upper part of that range. On phones the measure is often under 45 characters. Accept that, but don't shrink the type to gain characters: stay at 16px or more within Butterick's 15–25px range.
- EB Garamond has a small x-height for its point size. By Butterick's logic, it needs a larger CSS size (about 19–21px) than a large-x-height face to read comfortably. It needs somewhat less line-height than a large-x-height face.

### Gaps
- I could not fetch verbatim text for Bringhurst's numeric leading examples (e.g. "11/13") or his comment that dark faces and long measures need more lead. I have not cited these.

## 2. Page proportions and margins (Van de Graaf, Tschichold, Rosarivo, Bringhurst)

### Takeaway
The classic book canon uses a 2:3 page with margins inner:top:outer:bottom = 2:3:4:6, i.e. 1/9 and 2/9 of the page dimensions. The text block has the same proportion as the page, and its height equals the page width. Bringhurst says the proportions that make good page shapes also make good text-block shapes.

### Cited Findings
- Van de Graaf canon: the margins are 1/9 and 2/9 of the page size, and the text block has the same proportions as the page. On a 2:3 page the margins are inner:top:outer:bottom = 2:3:4:6, so the inner margin is half the outer. For a page of proportion 1:R the margins are 1:R:2:2R. The text-block height equals the page width. — [Wikipedia: Canons of page construction](https://en.wikipedia.org/wiki/Canons_of_page_construction)
- Tschichold's "golden canon" uses the same 2:3 page and 2:3:4:6 margins. Tschichold saw it as equivalent to Rosarivo's "typographical divine proportion," which is based on simple integer ratios. He also describes a medieval manuscript framework with margins of 1:1:2:3 on a 2:3 page, with the text area in (approximately) the golden section. — [Wikipedia: Canons of page construction](https://en.wikipedia.org/wiki/Canons_of_page_construction)
- Rosarivo measured Renaissance books (Gutenberg, Schöffer, Jenson) with compass and ruler. He called Gutenberg's 2:3 ratio the "secret number," and his method divides the page into ninths. — [Wikipedia: Canons of page construction](https://en.wikipedia.org/wiki/Canons_of_page_construction)
- Gutenberg's half-folio page (30.7 × 44.5 cm) is about 0.690, closer to 2:3 (0.667) than to the golden ratio (0.618). — [Wikipedia: Canons of page construction](https://en.wikipedia.org/wiki/Canons_of_page_construction)
- Bringhurst holds that the proportions useful for page shapes are equally useful for positioning the text block. This was often true in medieval books, while Renaissance typographers often preferred a text block whose proportion differed from the page. — [Wikipedia: Canons of page construction](https://en.wikipedia.org/wiki/Canons_of_page_construction)
- Tschichold's Penguin covers measured 110 × 180 mm and "conformed to the golden ratio." — [Wikipedia: Penguin Composition Rules](https://en.wikipedia.org/wiki/Penguin_Composition_Rules)

### Inferences
- A screen is a single page, not a two-page spread, so the inner < outer asymmetry has no spine to justify it. The parts that transfer are: bottom margin > top margin (about 2:1 in the canon, top:bottom = 3:6), generous margins overall, and a text block that sits optically above centre.
- On desktop, a two-page paginated reader could apply the 2:3:4:6 relation literally to each page of the spread. On a single page, centre horizontally and keep a bottom margin about 1.5–2× the top.

### Gaps
- I could not verify Bringhurst's catalogue of page shapes (e.g. his named proportions such as 15:24, octagon, 3:4, 5:8, golden section) from a fetched source. Only the general statement above is cited.

## 3. Justification, word spacing and hyphenation

### Takeaway
Justified text must be hyphenated. Word spacing should be tight and even (Tschichold: about the width of an "i"). Bringhurst limits hyphenation to at least 2 characters left behind and 3 carried forward, and no more than 3 consecutive hyphenated lines. Ragged setting is acceptable where it suits the text.

### Cited Findings
- Butterick: "Always use hyphenation with justified text." — [Summary of key rules](https://practicaltypography.com/summary-of-key-rules.html)
- Bringhurst rule titles: 2.1.1 "Define the word space to suit the size and natural letterfit of the font." 2.1.3 "Set ragged if ragged setting suits the text and page." 2.1.10 "Don't stretch the space until it breaks." 2.4.1 "At hyphenated line-ends, leave at least two characters behind and take at least three forward." 2.4.3 "Avoid more than three consecutive hyphenated lines." 2.4.5 "Hyphenate according to the conventions of the language." 2.1.4 "Use a single word space between sentences." — [webtypography.net TOC](http://webtypography.net/toc)
- Tschichold (Penguin Composition Rules, 1947): "All text composition should be as closely word-spaced as possible. As a rule, the spacing should be about a middle space or the thickness of an 'i' in the type size used." "Wide spaces should be strictly avoided. Words may be freely broken whenever necessary to avoid wide spacing, as breaking words is less harmful to the appearance of the page than too much space between words." Full point, colon and semicolon take the same space as the rest of the line. — [Penguin Composition Rules transcription (PDF)](https://cdn.jsdelivr.net/gh/ezgranet/mywebsite/docs/tsch.pdf). The transcription is unofficial, but its text matches the section list on [Wikipedia](https://en.wikipedia.org/wiki/Penguin_Composition_Rules).
- **Disagreement / emphasis:** Tschichold accepts frequent hyphenation over loose spacing. Bringhurst caps runs at three consecutive hyphenated lines. Both rank even spacing above minimal hyphenation. — sources above.

### Inferences (CSS translation)
- `text-align: justify; hyphens: auto;` with `lang="en"` set on the content (browser hyphenation needs a language). Add `hyphenate-limit-chars: 6 2 3;` (word ≥ 6, ≥ 2 before, ≥ 3 after, matching Bringhurst 2.4.1) where supported. Consecutive-hyphen limits (`hyphenate-limit-lines`) are poorly supported in browsers, so the 3-line rule generally can't be enforced in CSS.
- On narrow phone columns (under about 40 characters), justified browser text produces rivers because browsers use greedy line-breaking. Prefer `text-align: left` (ragged right) with hyphenation on small screens, as Bringhurst 2.1.3 allows. Keep justification for wider columns.

### Gaps
- I did not fetch MDN pages for `hyphens` / `hyphenate-limit-chars` in this pass, so current browser support numbers are unverified.

## 4. Paragraphs, chapter openings, drop caps/versals, section breaks

### Takeaway
Mark paragraphs with a first-line indent, not space between. Bringhurst calls for at least an en, Tschichold for one em, Butterick for 1–4× the point size, and Rutter suggests the indent may equal the line-height. Never indent the first paragraph of a chapter or the first paragraph after a heading or section break. Chapter heads are "dropped a few lines" (sunk). Unheaded section breaks get an asterisk or ornament plus extra space, never space alone. Drop caps sit within the text: their top aligns optically with the top of the first line, and their base aligns with a text baseline.

### Cited Findings
- Bringhurst rules: 2.3.1 "Set opening paragraphs flush left." 2.3.2 "In continuous text mark all paragraphs after the first with an indent of at least one en." 2.3.3 "Add extra lead before and after block quotations." 2.3.4 "Indent or center verse quotations." — [webtypography.net TOC](http://webtypography.net/toc). Bringhurst also calls the simple indent "the plainest, most unmistakable yet unobtrusive way of marking paragraphs." — [webtypography.net 2.3.2](http://webtypography.net/2.3.2)
- Rutter (CSS): `p + p { text-indent: 1em; }` (or an indent equal to the line-height, making a square), with paragraph margins zeroed. There is "no upper limit" on indent size. — [webtypography.net 2.3.2](http://webtypography.net/2.3.2)
- Butterick: "Use first-line indents that are one to four times the point size of the text." Alternatively use 4–10 points of space between paragraphs. "Don't use both." — [Summary of key rules](https://practicaltypography.com/summary-of-key-rules.html)
- **Disagreement on indent size:** at least 1 en (Bringhurst), exactly 1 em (Tschichold), 1–4 em (Butterick), up to one line-height (Rutter). — sources above.
- Tschichold: "The indent of the paragraph should be the em of the fount body. Omit indents in the first line of the first paragraph of any text and at the beginning of a new section that comes under a sub-heading. It is not necessary to set the first word in small capitals, but if this is done … the word should be letter-spaced in the same way as the running title." — [Penguin Composition Rules (PDF)](https://cdn.jsdelivr.net/gh/ezgranet/mywebsite/docs/tsch.pdf)
- Tschichold on section breaks: unheaded parts of a chapter "should be divided not only by an additional space, but always by one or more asterisks of the fount body. As a rule, one asterisk is sufficient. Without them it is impossible to see whether a part ends at the bottom of a page or not." — [Penguin Composition Rules (PDF)](https://cdn.jsdelivr.net/gh/ezgranet/mywebsite/docs/tsch.pdf)
- Tschichold on sinking chapter openings: "As a rule, chapter headings should be dropped a few lines." Major divisions (preliminaries, appendix, index) begin on a right-hand page. — [Penguin Composition Rules (PDF)](https://cdn.jsdelivr.net/gh/ezgranet/mywebsite/docs/tsch.pdf)
- Bringhurst 4.1.4 is titled "Mark each beginning and resumption of the text" (in Ch. 4, "Structural Forms & Devices"). His sample layouts distinguish an elevated (raised) cap from a drop cap, e.g. a drop cap in Aldus 42 pt mortised line by line. He notes that "versals too are generally red or another color in preference to black" where the budget permits (rubrication). — [Gwern index of Bringhurst Ch. 4 dropcaps excerpt](https://gwern.net/doc/design/typography/dropcap/index); excerpt PDF is scanned. These details are as reported in search snippets of that excerpt, and I could not read them verbatim.
- MyFonts/Fontology on initials: a raised initial simply shares the first line's baseline. For a dropped initial, "the top of the character should align optically with the top of the opening word or words," and "the base … should also appear to align with a line of the text copy." The initial should "fit snugly" in the copy, with indent usually less than the line spacing. Round letters should "extend slightly into the left margin and below the baseline," and a T's crossbar should project into the margin. For a letter with an irregular right side (A, L, R, E), bring the first line close to the letter. An opening quote mark should be sized between the initial and the text size. Completing the first word(s) in capitals "makes the transition from large initial letter to text-size lowercase characters smoother." — [Fonts.com Fontology: Raised and Dropped Initials](https://www.myfonts.com/pages/fontscom-learning-fontology-level-4-fine-typography-raised-and-dropped-initials)
- CSS `initial-letter: <size> <sink>`: `initial-letter: 3` is 3 lines tall with its baseline on line 3 (a classic 3-line drop cap). `3 1` makes it a raised cap. `3 2` is raised one line. It applies to `::first-letter`. MDN marks it "Limited availability" (not Baseline), and WebKit has needed `-webkit-initial-letter`. — [MDN: initial-letter](https://developer.mozilla.org/en-US/docs/Web/CSS/initial-letter)

### Inferences
- Recommended Tinct chapter opening:
  - sink the chapter heading (start about ⅓ down the first page/screen);
  - first paragraph flush left;
  - optionally a 2–3-line drop cap via `initial-letter` (it handles cap-height/baseline alignment automatically), with a float-based fallback where unsupported;
  - the remainder of the first word (or first line) in letter-spaced small caps, per Tschichold;
  - `p + p` indent of 1em;
  - a centered asterisk/ornament for internal breaks, followed by a flush-left paragraph.
- Drop caps must handle a leading quotation mark (include the quote in `::first-letter`, which CSS does by default, and size it smaller). They must also handle short first paragraphs (fewer lines than the cap's sink).

### Gaps
- I could not access Bringhurst's verbatim text in 4.1.4 on exactly how many lines a versal should drop, or his wording that the initial's top aligns to the cap height of the first line. Commonly cited practice is 2–4 lines, but I have no verified Bringhurst quote for it.

## 5. Headings, running heads, folios, small caps, figures, widows

### Takeaway
Use small caps (letter-spaced) for running heads and contents. Put the book title on the verso and the chapter title on the recto. Set folios in the text face and size, in arabic figures. Letter-space all caps and small caps by 5–12%. Never fake small caps. Use text (old-style) figures in running text and titling (lining) figures with caps. Never start a page with the last line of a paragraph (a widow).

### Cited Findings
- Tschichold: "Use small capitals for running headlines and in contents pages. They must always be slightly letter-spaced." Running heads carry "the title of the book on the left-hand page, and the contents of the chapter on the right." Words in capitals "must always be letter-spaced," and word spaces in lines of caps or small caps should not exceed an en. All display lines in the same fount get the same spacing throughout the book. — [Penguin Composition Rules (PDF)](https://cdn.jsdelivr.net/gh/ezgranet/mywebsite/docs/tsch.pdf)
- Tschichold on folios: "set in the same size and face as the text, and in arabic numerals." Front matter uses lowercase roman numerals. — [Penguin Composition Rules (PDF)](https://cdn.jsdelivr.net/gh/ezgranet/mywebsite/docs/tsch.pdf)
- Tschichold on figures: "Do not mix old style text composition with modern face figures." Numbers under 100 should be spelled out in text. In dates, use the fewest possible figures, joined by an en rule. — [Penguin Composition Rules (PDF)](https://cdn.jsdelivr.net/gh/ezgranet/mywebsite/docs/tsch.pdf). (The transcription's numerals were lost in PDF extraction. The "100" is from the standard text of the rules, and I have not verified it from this copy.)
- Tschichold on dashes and punctuation: use spaced en rules instead of unspaced em rules. The ellipsis is three full points set without spaces between them. Put thin spaces before ? ! : ; (a French-style practice). Use single quotes first, double quotes inside. — [Penguin Composition Rules (PDF)](https://cdn.jsdelivr.net/gh/ezgranet/mywebsite/docs/tsch.pdf)
- Tschichold on poetry: set it smaller than prose. Centre titles on the measure, not on the first line. Treat the beginning of each poem as a chapter opening (small caps etc.). Indent the first line of each new stanza rather than relying on extra leading, which is ambiguous at page breaks. — [Penguin Composition Rules (PDF)](https://cdn.jsdelivr.net/gh/ezgranet/mywebsite/docs/tsch.pdf)
- Tschichold on plays: character names in caps + small caps, stage directions in italic within square brackets. — same source.
- Bringhurst rules: 2.1.6 "Letterspace all strings of capitals and small caps, and all long strings of digits." 3.2.1 "Use titling figures with full caps, and text figures in all other circumstances." 3.2.2 "For abbreviations and acronyms in the midst of normal text, use spaced small caps." 2.4.8 "Never begin a page with the last line of a multi-line paragraph" (widows "have a past but not a future"). — [webtypography.net TOC](http://webtypography.net/toc), [2.4.8](http://webtypography.net/2.4.8)
- Butterick: "If you don't have real small caps, don't use them at all." "Use 5–12% extra letterspacing with all caps and small caps." "All caps are fine for less than one line of text." "Use bold or italic as little as possible, and not together." Use centered text sparingly. — [Summary of key rules](https://practicaltypography.com/summary-of-key-rules.html)
- Rutter (CSS): `widows` / `orphans` set the minimum lines kept at a page/column boundary (his example uses 4). Use `page-break-inside`/`break-inside: avoid` and avoid breaks after headings. His original note on poor browser support dates from the CSS2 era. — [webtypography.net 2.4.8](http://webtypography.net/2.4.8)
- CSS `text-wrap: pretty` uses a slower, better line-breaking algorithm for body copy, aiming to minimise orphans (short last lines). `text-wrap: balance` evens out the line lengths of short blocks such as headings. It is limited to 6 lines or fewer in Chromium and 10 or fewer in Firefox. MDN lists `text-wrap` as Baseline widely available since March 2024 (individual values vary). — [MDN: text-wrap](https://developer.mozilla.org/en-US/docs/Web/CSS/text-wrap)

### Inferences (CSS)
- Small caps: `font-variant-caps: all-small-caps` (or `small-caps` for mixed case) only if the font has a real `smcp`/`c2sc` feature, which EB Garamond does. Add `letter-spacing: 0.05–0.1em`.
- Figures: `font-variant-numeric: oldstyle-nums proportional-nums` in body text. Use lining figures in all-caps headings.
- Ligatures: keep `font-variant-ligatures: common-ligatures`.
- Headings: `text-wrap: balance`. Body: `text-wrap: pretty`.
- In a CSS multi-column paginated reader (as Tinct uses), set `orphans`/`widows: 2` on `p`, and `break-after: avoid` on headings.
- Running head: the book title (verso) / chapter title (recto) in letter-spaced small caps. In a single-page screen reader, use the chapter title only. Folio in the text face and size, in old-style figures.

### Gaps
- I did not verify Ellen Lupton (Thinking with Type), Chicago Manual of Style, or Spiekermann specifics in this pass. No claims from them are included.
- I could not verify Bringhurst's guidance on headings/subheads (section 4.2) or ornaments verbatim.

## 6. Colour / rubrication

### Takeaway
Red (or another colour) is the traditional choice for versals and other markers of structure. Apply it sparingly to initials, section marks or running heads, never to body text.

### Cited Findings
- Bringhurst (Ch. 4 excerpt, via search snippet): in scribal and typographic tradition, where budget permits, "versals too are generally red or another color in preference to black." — [Gwern dropcap index / Bringhurst Ch. 4 excerpt](https://gwern.net/doc/design/typography/dropcap/index) (snippet-level; I could not read it verbatim).

### Inferences
- Tinct's accent `#1f4a5c` (deep teal) could serve as the "rubric" colour for drop caps, section ornaments and running-head small caps. The canon favours red. Teal on paper is a legitimate modern substitute if contrast stays at WCAG AA or better for small-cap text.

### Gaps
- I found no verified numeric guidance (e.g. contrast or proportion of coloured elements) from the canonical authors.
