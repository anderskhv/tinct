'use strict';
// Tinct · Add a book: a text PDF as Tinct text, the edition the Tinct reader reflows. No
// network and no AI: the PDF's own text layer, read the same way on every device (the same
// file converts to the same chapters, paragraphs and words, so a place is the same place).
//   1. Lines (js/pdf-scan.js textRows), without running heads and feet or page numbers
//      (furniture), in reading order: a page set in two columns is read column by column
//      between the lines that run across it, else top to bottom. Captions ("Figure 2. …") and
//      the small lettering inside figures are left out.
//      Rows on the same baseline in a column are one line (an equation and its number, "(2)").
//      Lettering stacked over another line (a label over an arrow, "constructor"; the chain of
//      labels above it), a table's cells beside its caption and the brackets of a display
//      formula ("⎛ ⎞") are left out too.
//      A numbered section heading in its own face or size ("1.1 Construction tasks", converter
//      2) is a heading, never the first words of the paragraph below it.
//   2. Paragraphs: a new one after a vertical gap of more than 1.5 lines, at a line indented
//      by more than 1 em from the line before, or after a short line ending a sentence
//      (. ? ! : "). A block set in from the margin (an abstract, a quotation) runs on line by
//      line (converter 2: before, every line of an indented abstract was a paragraph); a
//      reference list set with hanging indents keeps each entry whole.
//      Across a page or a column, the text runs on when the next line starts in lower case or
//      the line before ends without a full stop (and, in a book that indents its paragraphs,
//      when the next line is not indented).
//   3. Words broken at a line end ("under-" + "standing") are joined, unless the hyphenated
//      word stands elsewhere in the document ("self-evident") or its first part is a prefix the
//      document hyphenates in other words ("non-" + "existence", as "non-zero"); soft hyphens
//      (U+00AD) go.
//   4. Footnotes (smaller than the body, in the bottom quarter of the page, starting with a
//      marker) are collected after their chapter under a "Notes" heading.
//   5. Chapters: the scan's (outline, printed contents or headings); without any, chapters of
//      20 pages ("Pages 1–20"), or the whole document under its title when it is shorter.
//   5b. Crops (converter 3): a displayed formula, a figure or a table found on a page (pages[i].regions,
//      js/pdf-regions.js) stands in the text as a picture of the page where it sits: a paragraph of
//      its own (U+FFFC + its id, as an EPUB's pictures: app/src/lab/labFigures.ts), its caption
//      beneath it, the text it holds out of the running text (kept as its `alt`). One holding running
//      text is not taken. Without regions (a device that cannot draw them) the text is as converter 2's.
//   5c. Layout labels (step 2, js/pdf-layout.js), only when a labeller answered (Premium, signed in, online; the
//      Worker's /api/pdf-layout, off behind a server flag): a block labelled a note goes to the chapter's Notes; a
//      running head or foot or a page number in the page's outer band is furniture; an epigraph is kept though set
//      small; a printed contents page leaves the text; a page's reading order, when given, orders its regions.
//      Every label is checked against the page first (a note in the upper part of a page, or furniture away from its
//      edges, is read as before), and a page without labels converts exactly as without a labeller.
//   6. Each paragraph keeps the page it starts on (pages[i]) and where it runs onto the next
//      page ([paragraph, word, page] in pageBreaks), so a place converts between this edition
//      and the PDF's pages both ways (placeOf / pageOf; app/src/lab/userBook/pdfAnchors.ts).
// A document without a text layer (textPages 0) has no Tinct text: convert() returns null.
// Used by the Tinct reader (app/src/lab/userBook/pdfEdition.ts loads it as window.TinctPdfText)
// and Add a book's viewer (js/reader.js); the tests import this file directly.
(function (global) {
  // Rules that change any chapter, paragraph or word get a new number (userEdition.ts).
  // 2 (16 Oct 2026): indented blocks run on, numbered subheadings, figure labels left out.
  // 3 (16 Oct 2026): formulas, figures and tables as crops of the page, where the device draws them.
  // Rebuild older editions with corrected sloped rows and wrapped headings; places migrate by PDF page.
  // 5 (29 Oct 2026): a two-column page with a narrow gutter is read column by column (textRows' gutter).
  // 6 (29 Oct 2026): first-line paragraph indents are not a hanging indent; chapter headings past line 40;
  // a figure inside a paragraph's run follows the paragraph.
  // 7 (30 Oct 2026): scanned books: word-box OCR lines, lower-case run-ons, repeated lines kept unless at the same
  // height, superscript signs, lists at a book's start and drop-cap letters (30 Oct 2026 corpus).
  //   31 Oct 2026, same corpus: a scan is known by its one font and wandering sizes too; its drop-cap paragraphs are found
  //   by their inset lines and restored by word pairs; the lines beside a drop cap run on; a chapter's printed title is
  //   matched by likeness and its label line skipped; small-type pages (an index) stay; OCR's "1" for "!" and its carets go;
  //   a publisher's numbered lists at either end of the book leave the text.
  // 8 (31 Oct 2026): scans: page numbers as OCR misreads them ("i6i M", "129 i"), a chapter's label line opens its chapter,
  // OCR's "V" and "l" for "?" and "!", and drop caps read from the page where the device draws it (readCap).
  // 9: keep attributed opening verse, distinguish a missing initial from a missing word.
  // 10 (27 Dec 2026): footnote numbers stay on their words as raised digits; a line that stops on "and", "of" or a comma runs
  // on before a capital ("Adam Smith and" | "Karl Marx").
  // 11 (30 Dec 2026): hyphens an earlier layout left inside the lines of an English text are joined ("lit-erary"), the
  // book's compounds kept (staleHyphens); a contents of "Part One" and "Chapter 1" labels gives the chapters and parts
  // and leaves the text (labelContents); a dedication page before the first chapter is a section of its own, "Dedication",
  // its name, greeting and signature set as lines (leadPages).
  // 12 (31 Dec 2026): a browser's line-end hyphen (U+2010, "pub‐" | "lic") and a word in capitals broken at a line's end
  // ("SO-" | "TOMAYOR") are joined by the rule of 11, compounds kept (joinDash); a line set in synthetic italic is text
  // (pdf-scan.js textRows `shear`); a line repeated inside the page but not from page to page, a letter's heading, is
  // text, not a running head (pdf-scan.js furniture `runs`).
  const PDF_TEXT_CONVERTER = 12;
  const CHAPTER_PAGES = 20;
  const S = () => global.TinctPdfScan;

  const median = list => { if (!list.length) return 0; const s = [...list].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] };
  const norm = s => String(s || '').toLowerCase().replace(/­/g, '').replace(/[^\p{L}\p{N}]+/gu, '');
  const TERMINAL = /[.?!:"”’)\]]$/;
  const FOOTNOTE_MARK = /^(?:\d{1,3}|[*†‡§¶])(?:[.)]?\s|\s*\p{Lu})/u;
  const CAPTION = /^(?:fig(?:ure)?|table|tab|plate|chart|diagram)\.?\s*\d+/i;
  // A numbered section heading: "2.", "1.1", "3.15" and its title.
  const SECTION = /^(?:\d{1,2}\.(?:\d{1,2}\.?)*)\s+[\p{Lu}\p{Lt}]/u;
  const EQUATION_NUMBER = /^\(\d{1,3}(?:\.\d{1,3})?[a-z]?\)$/;
  // The pieces a display formula's tall brackets are set in (U+239B–U+23AD).
  const BRACKET_PIECES = /[\u239B-\u23AD]/g;

  /* ---------- Columns ---------- */
  // A page set in two columns: at least 8 lines on each side of the middle, their starts more
  // than 0.35 of the page apart, and lines narrower than 0.48 of the page. Returns, for each
  // row, 0 (left), 1 (right) or 'span' (across the page), or null for a page in one column.
  function columnsOf(rows, x0, w) {
    const mid = x0 + w / 2, slack = w * 0.02;
    const side = rows.map(r => r.x2 <= mid + slack ? 0 : r.x >= mid - slack ? 1 : 'span');
    const left = rows.filter((r, i) => side[i] === 0 && r.words >= 3), right = rows.filter((r, i) => side[i] === 1 && r.words >= 3);
    if (left.length < 8 || right.length < 8) return null;
    if (median(right.map(r => r.x)) - median(left.map(r => r.x)) <= 0.35 * w) return null;
    if (median([...left, ...right].map(r => r.x2 - r.x)) >= 0.48 * w) return null;
    return side;
  }
  // Rows in reading order: in two columns, each band between rows across the page is read left
  // column first, then right; else top to bottom (textRows' order).
  function readingOrder(rows, x0, w) {
    const side = columnsOf(rows, x0, w);
    if (!side) return rows.map(r => ({ ...r, col: 0 }));
    const out = [];
    let band = [[], []];
    const flush = () => { out.push(...band[0], ...band[1]); band = [[], []] };
    rows.forEach((r, i) => {
      if (side[i] === 'span') { flush(); out.push({ ...r, col: 'span' }) }
      else band[side[i]].push({ ...r, col: side[i] });
    });
    flush();
    return out;
  }

  /* ---------- Pages to lines ---------- */
  // The top and bottom tenth of a page, where running heads and feet are set.
  const edge = (p, r) => r.y - p.y0 > p.h * 0.9 || r.y - p.y0 < p.h * 0.1;
  // pages: [{ n, x0, y0, w, h, rows }] (rows from textRows). Returns the document's lines in
  // reading order, each { n, col, kind: 'body' | 'heading' | 'foot', … the row }.
  // keep(p, r): a row that stays text whatever else (a chapter's title inside a figure's crop).
  function documentLines(pages, title = '', keep = () => false, rules = PDF_TEXT_CONVERTER) {
    const api = S();
    const isFurniture = api.furniture(pages, title, { runs: rules >= 12 });
    // Where running heads and feet are set (the line, its size), from those found repeating:
    // a head that changes from chapter to chapter, set in the same place, is one too. The slot is exact: a looser one
    // (31 Oct 2026, tried) let one line wrongly called furniture take the first or last line of every page of Pride and Prejudice.
    const slots = new Set();
    for (const p of pages) for (const r of p.rows) if (!api.isPageNumber(r.text) && isFurniture(p, r) && edge(p, r)) slots.add(Math.round(r.y - p.y0) + '|' + r.size);
    const inSlot = (p, r) => edge(p, r) && r.words <= 12 && slots.has(Math.round(r.y - p.y0) + '|' + r.size);
    const kept = pages.map(p => ({ ...p, rows: p.rows.filter(r => keep(p, r) || keptNote(p, r, api) || (!isFurniture(p, r) && !inSlot(p, r) && !labelledFurniture(p, r) && r.text.trim())) }));
    const body = api.bodyOf(kept.flatMap(p => p.rows));
    if (!body) return { lines: [], body: null, scanned: false };
    const scanned = isScan(kept.flatMap(p => p.rows), body);
    const out = [];
    let endnotes = false;
    for (const [pageIndex, p] of kept.entries()) {
      // A printed Notes section is part of the text. A run of numbered
      // citations is neither a diagram nor a set of footnotes to move.
      const noteHead = rules >= 9 && p.rows.find(r => /^(?:endnotes|notes|references)\s*$/i.test(r.text));
      const numbered = r => /^\d{1,3}[.,)]\s+\p{Lu}/u.test(r.text);
      const citations = (endnotes || noteHead) && p.rows.filter(r => (!noteHead || r.y < noteHead.y) && numbered(r)).length >= 3;
      endnotes = !!(citations && (endnotes || noteHead));
      const inNotes = r => endnotes && (!noteHead || r.y <= noteHead.y);
      // Formulas, figures and tables kept as crops of the page (converter 3): their own text leaves the
      // running text, and each stands where it sits, as a line of its own.
      const { rows, pictures } = picturesOf(p, body, keep, rules >= 9 && scanned, r => inNotes(r) && numbered(r), pages[pageIndex].rows);
      // A scan's page set small throughout (an index, a bibliographical note; Problems of Philosophy, 30 Oct 2026 corpus) is
      // text, not the lettering inside a figure: its own body size tells small from smaller.
      const local = scanned ? api.bodyOf(rows) : null, small = (local && local.chars >= 300 && local.size < body.size ? local.size : body.size) * 0.8;
      const ordered = byRank(sameBaseline(readingOrder([...rows.map(r => ({ ...r, text: r.text.replace(BRACKET_PIECES, ' ').replace(/\s+/g, ' ').trim() })).filter(r => r.text), ...pictures].sort((a, b) => b.y - a.y || a.x - b.x), p.x0 || 0, p.w || 612), body), p);
      // Separately set verse above a signed attribution. Require a consistent
      // left edge, a gap above the verse and multiple mid-sentence capitals.
      const verse = new Set();
      if (rules >= 9 && p.n === 1) ordered.forEach((credit, end) => {
        if (!/^[—–]\s*\p{Lu}/u.test(credit.text) || credit.words > 16 || credit.size < body.size * .6) return;
        const last = ordered[end - 1];
        if (!last || credit.x < last.x + body.size * 2 || last.y - credit.y > body.size * 2) return;
        let start = end;
        while (start && Math.abs(ordered[start - 1].x - last.x) < body.size &&
          ordered[start - 1].y - ordered[start].y < body.size * 2 && !ordered[start - 1].figure) start--;
        const block = ordered.slice(start, end);
        if (block.length < 4 || (start && ordered[start - 1].y - block[0].y < body.size * 2.5)) return;
        if (block.filter((line, j) => j && /[,;:]$/.test(block[j - 1].text) && /^\p{Lu}/u.test(line.text)).length < 2) return;
        for (let j = start; j <= end; j++) verse.add(j);
      });
      const left = columnLeft(ordered, body);
      const labels = stackedLabels(ordered, body, left);
      let inFoot = false, caption = null, bodySeen = false;
      const start = out.length;
      for (let [i, r] of ordered.entries()) {
        if (inNotes(r) && !r.figure) {
          out.push({ ...r, n: p.n, kind: noteHead && r.y === noteHead.y ? 'heading' : 'body', citation: numbered(r) });
          continue;
        }
        if (verse.has(i)) { out.push({ ...r, n: p.n, kind: 'line' }); continue }
        // OCR often reads a centred printer's ornament as stray letters or a note.
        if (rules >= 9 && scanned && /^\*(?:[kKoOxXF* ]{0,8})$/.test(r.text) &&
          Math.abs((r.x + r.x2) / 2 - p.x0 - p.w / 2) < p.w * .09 &&
          ordered[i - 1]?.y - r.y > body.size * 1.65 && (!ordered[i + 1] || r.y - ordered[i + 1].y > body.size * 1.65)) {
          out.push({ ...r, n: p.n, text: '* * *', kind: 'line' }); continue;
        }
        // Layout labels (5c): a note block, checked against the page, goes to the chapter's notes; an epigraph stays.
        if (r.label === 'note' && !r.figure && labelledNote(p, r, body)) { out.push({ ...r, n: p.n, kind: 'foot' }); caption = null; inFoot = false; continue }
        if (r.label === 'epigraph' && !r.figure) { out.push({ ...r, n: p.n, kind: r.lineSet ? 'line' : 'body' }); caption = null; inFoot = false; continue }
        if (labels.has(i)) continue;
        if (r.figure) { out.push({ ...r, n: p.n, kind: 'figure' }); caption = null; inFoot = false; continue }
        const low = r.y - p.y0 < p.h * 0.25;
        if (caption && isCell(r, caption, left, body) && caption.y - r.y < body.size * 6) continue;
        // A caption and the lines that continue it, close below, in its own size.
        if (CAPTION.test(r.text) && r.size <= body.size * 1.05) {
          // A table's or a diagram's cells set just above its caption (not at the column's margin,
          // a few words each) are part of it.
          // A line labelled a table's (5c) stays: the labels place the table whole, so its cells are not taken as the caption's.
          while (out.length > start && out.at(-1).label !== 'table' && isCell(out.at(-1), r, left, body)) { const cell = out.pop(); r = { ...r, y: Math.max(r.y, cell.y) } }
          caption = r; continue;
        }
        if (caption && r.size === caption.size && caption.y - r.y < r.size * 1.8 && r.col === caption.col) { caption = r; continue }
        caption = null;
        if (r.size < body.size * 0.92 && low && (FOOTNOTE_MARK.test(r.text) || inFoot)) { inFoot = true; out.push({ ...r, n: p.n, kind: 'foot' }); continue }
        inFoot = false;
        // The lettering inside a figure or a chart: small text that is not a note. On a scan a chapter's title set smaller than
        // its text ("THE EXISTENCE OF MATTER" under "CHAPTER II" at 8 against 11; Problems of Philosophy, In the Land of the Blue
        // Gown) stands in capitals above the page's first line of text: it stays, as a heading.
        const smallTitle = scanned && !bodySeen && r.size >= small * 0.7 && r.words <= 12 && !/\p{Ll}{2}/u.test(r.text) && api.headingLike(r);
        if (r.size < small && !smallTitle) continue;
        if (r.words >= 6 && Math.abs(r.size - body.size) <= body.size * 0.25) bodySeen = true;
        let heading = smallTitle || (r.size >= body.size * 1.15 && r.words <= 16 && api.headingLike(r)) || subheading(r, body, p);
        // On a scan a chapter's first line beside its drop cap gets a tall box ("R. SHERLOCK HOLMES, who"; The Hound of the
        // Baskervilles): a line running on into the body text below it (lower case, or this one broken) is the paragraph's.
        if (heading && scanned) {
          const below = ordered.slice(i + 1).find(q => !q.figure && q.col === r.col && q.y < r.y - 0.5 && q.x < r.x2 && q.x2 > r.x);
          const runsOn = /^\p{Ll}/u.test(below?.text || '') || /\p{L}-$/u.test(r.text) || /\s(?:and|or|the|a|an|of|to|in|was|were|had|has|is|who|which|that|but|for|with|at|on|by|he|she|it|they|we|i|his|her|their|my|our|as|so|if|when|while)$/i.test(r.text);
          if (below && r.y - below.y < Math.max(r.size, below.size) * 1.8 && Math.abs(below.size - body.size) <= body.size * 0.25 && runsOn && !/[.!?:]$/.test(r.text)) heading = false;
        }
        if (rules >= 9 && scanned && r.words >= 2 && r.words <= 12 &&
          (r.text.match(/\p{Lu}/gu) || []).length >= 8 && (r.text.match(/\p{Ll}/gu) || []).length <= 4 &&
          Math.abs((r.x + r.x2) / 2 - p.x0 - p.w / 2) < p.w * .09 &&
          (!i || ordered[i - 1].y - r.y > body.size * 1.65) && ordered[i + 1] && r.y - ordered[i + 1].y > body.size * 1.65) heading = true;
        out.push({ ...r, n: p.n, kind: heading ? 'heading' : 'body' });
      }
    }
    return { lines: out, body, scanned };
  }
  // Layout labels (5c). A running head or foot or a page number is furniture only in the page's outer band (15%) and
  // short: a labeller's slip never takes running text. A note is one in the page's lower part (below its top 40%) and
  // not set larger than the body. A contents line is short and on a page with at least three of them (fromPages).
  const FURNITURE_LABELS = new Set(['header', 'footer', 'page_number']);
  const labelledFurniture = (p, r) => FURNITURE_LABELS.has(r.label) && r.words <= 15 && (r.y - p.y0 > p.h * 0.85 || r.y - p.y0 < p.h * 0.15);
  const labelledNote = (p, r, body) => r.size <= body.size * 1.02 && r.y - p.y0 < p.h * 0.6;
  // A note's own number set apart ("2" beside "Weber states…") is not a page number: a labelled note line in the page's
  // lower part stays, unless it is a lone number in the outer band with no note text beside it (noteMark).
  const keptNote = (p, r, api) => r.label === 'note' && r.y - p.y0 < p.h * 0.6 && !!r.text.trim() && (r.noteMark || !(edge(p, r) && api.isPageNumber(r.text)));
  // A page's lines in its labelled reading order (rank: the block's place in it), else as they are. A line without a
  // rank (a picture) keeps its place after the line before it. Each line's column is where its block starts (blocks
  // starting within a tenth of the page of one another are one column), so a paragraph runs on from the foot of one
  // column to the head of the next as it does between columns the converter found itself.
  function byRank(rows, p) {
    if (!rows.some(r => Number.isInteger(r.rank))) return rows;
    const starts = [...new Set(rows.filter(r => Number.isFinite(r.blockX)).map(r => r.blockX))].sort((a, b) => a - b), cols = new Map();
    let col = -1, from = -Infinity;
    for (const x of starts) { if (x - from > (p.w || 612) * 0.1) { col++; from = x } cols.set(x, 'c' + col) }
    let last = -1;
    const keyed = rows.map((r, i) => { if (Number.isInteger(r.rank)) last = r.rank; return { r, key: Number.isInteger(r.rank) ? r.rank : last + 0.5, i } });
    return keyed.sort((a, b) => a.key - b.key || a.i - b.i).map(k => cols.has(k.r.blockX) ? { ...k.r, col: cols.get(k.r.blockX) } : k.r);
  }

  // A scan's text layer: words in their own boxes (textRows' ocr), or one font throughout a long book, its line sizes
  // wandering (an OCR layer set line by line: In the Land of the Blue Gown) or not (Problems of Philosophy's, set by mupdf;
  // 31 Oct 2026). A born-digital book has its bold and italic faces.
  function isScan(rows, body) {
    if (rows.filter(r => r.ocr).length >= rows.length * 0.5) return true;
    const oneFont = new Set(rows.filter(r => r.font).map(r => r.font)).size <= 1;
    return oneFont && (S().noisySizes(rows, body) || rows.length >= 3000);
  }

  // An equation and its number ("(2)", "(1.48)") set far apart on one baseline are one line.
  function sameBaseline(rows, body) {
    const out = [];
    for (const r of rows) {
      const prev = out.at(-1);
      if (prev && prev.col === r.col && EQUATION_NUMBER.test(r.text) && Math.abs(prev.y - r.y) < Math.max(2, body.size * 0.3) && r.x >= prev.x2 - 1) {
        out[out.length - 1] = { ...prev, x2: r.x2, text: prev.text + ' ' + r.text, words: prev.words + r.words, chars: prev.chars + 1 + r.chars, font: prev.font === r.font ? prev.font : null };
      } else out.push(r);
    }
    return out;
  }
  // Lettering stacked over another line of the page, closer than a line can be set (a label over
  // an equation's arrow: "constructor", "cell", "programmable constructor"), and the short rows
  // stacked on such a label ("program", "⇓"); never a line starting at the column's margin.
  // Indices into rows.
  function stackedLabels(rows, body, left) {
    const out = new Set();
    const inset = r => { const m = left(r.col) ?? Math.min(...rows.map(o => o.x)); return r.x - m > body.size * 2 };
    const short = r => r.words <= 4 && r.chars <= 40 && r.size < body.size * 1.15 && inset(r);
    const overlaps = (a, b) => a.x < b.x2 && a.x2 > b.x && a.col === b.col;
    rows.forEach((r, i) => {
      if (!short(r)) return;
      const tight = Math.min(r.size, body.size) * 0.95;
      if (rows.some((o, j) => j !== i && !short(o) && overlaps(r, o) && Math.abs(o.y - r.y) >= Math.max(2, body.size * 0.3) && Math.abs(o.y - r.y) < tight)) out.add(i);
    });
    // Upwards from each label: short rows set close above it, over the same line.
    for (let pass = 0; pass < 4; pass++) {
      rows.forEach((r, i) => {
        if (out.has(i) || !short(r)) return;
        if (rows.some((o, j) => out.has(j) && overlaps(r, o) && r.y > o.y && r.y - o.y < body.size * 1.4)) out.add(i);
      });
    }
    return out;
  }
  // The left margin of each column on a page: where most of its body-size lines start.
  function columnLeft(rows, body) {
    const by = new Map();
    for (const r of rows) {
      if (Math.abs(r.size - body.size) > body.size * 0.1 || r.words < 6) continue;
      const k = String(r.col), x = Math.round(r.x);
      if (!by.has(k)) by.set(k, new Map());
      by.get(k).set(x, (by.get(k).get(x) || 0) + 1);
    }
    const out = new Map();
    for (const [k, xs] of by) out.set(k, Number([...xs].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0]));
    return col => out.get(String(col));
  }
  // A cell of a table or a label of a diagram beside its caption: off the column's margin, under
  // or over the caption's width, a few words, not a sentence, not a heading.
  function isCell(r, caption, left, body) {
    if (!r || r.figure || r.kind === 'heading' || r.kind === 'foot' || r.kind === 'figure' || r.col !== caption.col) return false;
    const margin = left(r.col), reach = body.size * 4;
    return margin != null && r.x - margin > body.size * 2 && r.words <= 6 && !/[.?!,]["”’)]?$/.test(r.text)
      && r.x < caption.x2 + reach && r.x2 > caption.x - reach;
  }
  // A numbered section heading ("1.1 Construction tasks", "2. Motivations") set apart from the
  // body by its face or size: a short line that is not a sentence.
  function subheading(r, body, p) {
    if (!SECTION.test(r.text) || r.words > 12 || /[.,;:]$/.test(r.text)) return false;
    if (r.font === body.font && Math.abs(r.size - body.size) < body.size * 0.08) return false;
    if (r.x2 - r.x > (p.w || 612) * 0.6) return false;
    return S().headingLike(r);
  }

  /* ---------- Crops: formulas, figures and tables as pictures of the page ---------- */
  // A row's place on its page, in page fractions from the top left (as pdf-regions.js gives regions).
  const rowBox = (p, r) => {
    const x0 = p.x0 || 0, w = p.w || 612, top = (p.y0 || 0) + (p.h || 792);
    return { l: (r.x - x0) / w, r: (r.x2 - x0) / w, cy: (top - r.y - r.size * 0.3) / (p.h || 792) };
  };
  const within = (q, b, grow = 0) => q.cy >= b.y - grow && q.cy <= b.y + b.h + grow && (Math.min(q.r, b.x + b.w) - Math.max(q.l, b.x)) >= Math.max(0.0001, (q.r - q.l) * 0.5);
  // Running text: a body-size line of eight words or more, mostly letters.
  const prose = (r, body) => r.words >= 8 && Math.abs(r.size - body.size) <= body.size * 0.12 && (r.text.match(/\p{L}/gu) || []).length >= r.text.replace(/\s/g, '').length * 0.7;
  // A page's regions (p.regions: pdf-regions.js pageRegions, with each crop's `id` and drawn size),
  // checked against its text: a figure or a table holding three lines of running text, or a formula
  // holding two, is not taken (findFigures read a page of prose as ink): its text stays text. The
  // rows each one holds become its `alt` (what the companion and a search read where it stands), those
  // in its caption's box its caption, and both leave the running text.
  // -> { rows: the page's rows left, pictures: one line for each region, where its top sits }
  function picturesOf(p, body, keep = () => false, scanText = false, citation = () => false, originalRows = []) {
    const regions = (p.regions || []).filter(g => g && g.id && g.w > 0 && g.h > 0);
    if (!regions.length) return { rows: p.rows, pictures: [] };
    const boxes = p.rows.map(r => rowBox(p, r));
    const taken = new Set(), pictures = [];
    for (const g of regions) {
      const inside = [], inCaption = [];
      p.rows.forEach((r, i) => {
        // A chapter's title set over a picture stays text: the chapter starts at it (31 Oct 2026).
        if (taken.has(i) || keep(p, r)) return;
        if (g.captionBox && within(boxes[i], g.captionBox)) inCaption.push(i);
        else if (within(boxes[i], g)) inside.push(i);
      });
      // A running head removed above must not reappear as an empty equation crop.
      if (scanText && g.kind === 'equation' && !inside.length &&
        originalRows.some(r => !p.rows.includes(r) && edge(p, r) && within(rowBox(p, r), g))) continue;
      if (inside.filter(i => citation(p.rows[i])).length >= 2) continue;
      if (scanText && g.kind === 'equation' && inside.length === 1 &&
        /^(?:\*[kKoOxXF* ]{0,8}|\p{Ll}{3,}[.!?][>®*]?)$/u.test(p.rows[inside[0]].text)) continue;
      const running = inside.filter(i => prose(p.rows[i], body)).length;
      if (running >= (g.kind === 'equation' ? 2 : 3)) continue;
      for (const i of [...inside, ...inCaption]) taken.add(i);
      const text = list => clean(list.map(i => p.rows[i].text).join(' ').replace(BRACKET_PIECES, ' '));
      const x0 = p.x0 || 0, w = p.w || 612, top = (p.y0 || 0) + (p.h || 792);
      pictures.push({
        figure: { ...g, alt: text(inside), caption: text(inCaption) || g.caption || '' },
        x: x0 + g.x * w, x2: x0 + (g.x + g.w) * w, y: top - g.y * (p.h || 792), size: body.size, words: 0, chars: 999, text: FIGURE_MARK + g.id, font: null,
      });
    }
    return { rows: p.rows.filter((r, i) => !taken.has(i)), pictures };
  }
  const FIGURE_MARK = '\uFFFC';
  // "(1)", "(2.3)": the number a formula is set with, to name it.
  const EQUATION_TAG = /\((\d{1,3}(?:\.\d{1,3})?[a-z]?)\)(?!.*\(\d)/;
  function figureOf(g, number) {
    const tag = g.kind === 'equation' ? EQUATION_TAG.exec(g.alt || '') : null;
    const label = g.label || (g.kind === 'equation' ? (tag ? `Equation (${tag[1]})` : 'Equation') : 'Figure');
    return {
      id: g.id, number, src: 'asset:' + g.id, label,
      ...(g.caption ? { caption: g.caption } : {}),
      ...(g.alt ? { alt: g.alt } : {}),
      ...(g.css?.width > 0 && g.css?.height > 0 ? { width: Math.round(g.css.width), height: Math.round(g.css.height) } : {}),
      fit: g.kind === 'equation' ? 'text' : 'column',
      kind: g.kind,
    };
  }

  /* ---------- Lines to paragraphs ---------- */
  const wordCount = text => text.split(/\s+/).filter(Boolean).length;
  // Words printed with a hyphen inside a line ("self-evident"), lower case: a word broken at a
  // line end in the same place keeps its hyphen.
  // A short first part the document sets with a hyphen in two words or more ("non-zero",
  // "non-residual") is a prefix it hyphenates: "non-" + "existence" keeps its hyphen too.
  function hyphenatedWords(lines) {
    const out = new Set(), firsts = new Map();
    for (const l of lines) for (const m of l.text.matchAll(/\p{L}+-\p{L}+/gu)) {
      const word = m[0].toLowerCase();
      if (out.has(word)) continue;
      out.add(word);
      const first = word.slice(0, word.indexOf('-'));
      if (first.length <= 5) firsts.set(first, (firsts.get(first) || 0) + 1);
    }
    out.prefixes = new Set([...firsts].filter(([, n]) => n >= 2).map(([first]) => first));
    return out;
  }
  // Join a line onto the text before it: a word broken at the line end is joined (keeping its
  // hyphen when the hyphenated word stands elsewhere), else a space between.
  // OCR reads an exclamation mark as the figure one ("Good heavens 1 I cried", "Oh, you 1 Here"): after a word, before a
  // capital or a quotation mark, on a scan (30 Oct 2026 corpus). Not after a word that counts ("Chapter 1 The Cyclone").
  const COUNTED = /\b(?:chapter|chap|part|book|act|scene|vol|volume|no|page|p|pp|figure|fig|table|section|sect|number|stave|canto|plate|verse|psalm|line|note|step|item|edition|ed)\.?$/i;
  // A caret is no mark of a book: OCR makes it of a picture's initial ("'T^HE extract", "follow -^ the course"; Hound).
  // So it reads a question mark as "V" and an exclamation mark as "l" too ("that is not mad V Nevertheless", Sartor Resartus).
  const MARK = { 1: '!', l: '!', V: '?' };
  const bang = (text, ocr) => !ocr ? text : text.replace(/(\p{Ll}) (1|(?<=\p{L}{3} )[lV])(?= [\p{Lu}"“‘'])/gu, (m, w, mark, at, s) => COUNTED.test(s.slice(0, at + w.length)) ? m : w + MARK[mark])
    .replace(/(?<=\p{L})\^+(?=\p{L})/gu, '').replace(/(^|\s)[^\s\p{L}\p{N}]*\^[^\s\p{L}\p{N}]*(?=\s|$)/gu, '$1').replace(/\s{2,}/g, ' ').trim();
  const bangEnd = (text, next) => /\p{Ll} 1$|\p{L}{2}\p{Ll} [lV]$/u.test(text) && /^[\p{Lu}"“‘']/u.test(next) && !COUNTED.test(text.slice(0, -2)) ? text.slice(0, -2) + MARK[text.slice(-1)] : text;
  // Converter 12 (`hyphenated.dash`: the compounds the book prints inside its lines, with either hyphen, lower case and
  // with "-"; `hyphenated.lineEnd` in an English text: staleHyphens' judge, the book's own words and the English
  // patterns). A browser prints the hyphen it breaks a word with as U+2010 ("pub‐" | "lic"), which was left with a space
  // after it: it is joined, and kept only in a compound the book prints inside a line too ("home‐made" beside
  // "home-made"). A compound's own hyphen is U+002D, so the book's words decide, not whether both halves are words
  // ("ex‐plained", "con‐sent"). A word in capitals broken at a line's end ("SO-" | "TOMAYOR," a court's small capitals)
  // is judged as a hyphen left inside a line (rule 11), and a compound in capitals is kept without a space ("NORTH-WEST").
  function joinDash(text, next, hyphenated) {
    const soft = text.match(/(\p{L}+)‐$/u);
    if (soft && /^\p{Ll}/u.test(next)) {
      const rest = next.match(/^\p{L}+/u)[0];
      return hyphenated.dash.has((soft[1] + '-' + rest).toLowerCase()) ? text + next : text.slice(0, -1) + next;
    }
    const judge = hyphenated.lineEnd;
    const caps = judge && text.match(/(?<![\p{L}\p{N}\-‐])(\p{Lu}{2,})[-‐]$/u);
    const restCaps = caps && next.match(/^(\p{Lu}{2,})(?![\p{Ll}\p{N}\-‐])/u);
    if (restCaps) return judge(caps[1].toLowerCase(), restCaps[1].toLowerCase()) ? text.slice(0, -1) + next : text + next;
    return null;
  }
  function joinLine(text, next, hyphenated, ocr = false) {
    if (ocr) text = bangEnd(text, next);
    if (/\p{L}­$/u.test(text) && /^\p{L}/u.test(next)) return text.slice(0, -1) + next;
    if (hyphenated.dash) { const joined = joinDash(text, next, hyphenated); if (joined !== null) return joined }
    const broken = text.match(/(\p{L}+)-$/u);
    if (broken && /^\p{Ll}/u.test(next)) {
      const rest = next.match(/^\p{L}+/u)[0];
      const keep = hyphenated.has((broken[1] + '-' + rest).toLowerCase()) || !!hyphenated.prefixes?.has(broken[1].toLowerCase());
      return keep ? text + next : text.slice(0, -1) + next;
    }
    return text + ' ' + next;
  }
  const clean = text => text.replace(/­/g, '').replace(/\s+/g, ' ').trim();

  /* ---------- English hyphenation patterns (converter 11) ---------- */
  // The en-US patterns the reader hyphenates with (the hyphenation.en-us package, read by hypher in src/lab/labHyphenate.ts),
  // kept in this file so a book converts the same on every device and in every reader that runs it (the Tinct reader and
  // the margin reader alike), with nothing to fetch. src/lab/userBook/pdfReflowedBook.test.ts checks they are the
  // package's own and break words exactly as hypher does.
  const EN_HYPHENATION = { leftmin: 2, rightmin: 3, patterns: {
    3: "x1qei2e1je1f1to2tlou2w3c1tue1q4tvtw41tyo1q4tz4tcd2yd1wd1v1du1ta4eu1pas4y1droo2d1psw24sv1dod1m1fad1j1su4fdo2n4fh1fi4fm4fn1fopd42ft3fu1fy1ga2sss1ru5jd5cd1bg3bgd44uk2ok1cyo5jgl2g1m4pf4pg1gog3p1gr1soc1qgs2oi2g3w1gysk21coc5nh1bck1h1fh1h4hk1zo1ci4zms2hh1w2ch5zl2idc3c2us2igi3hi3j4ik1cab1vsa22btr1w4bp2io2ipu3u4irbk4b1j1va2ze2bf4oar1p4nz4zbi1u2iv4iy5ja1jeza1y1wk1bk3fkh4k1ikk4k1lk1mk5tk1w2ldr1mn1t2lfr1lr3j4ljl1l2lm2lp4ltn1rrh4v4yn1q1ly1maw1brg2r1fwi24ao2mhw4kr1cw5p4mkm1m1mo4wtwy4x1ar1ba2nn5mx1ex1h4mtx3i1muqu2p3wx3o4mwa1jx3p1naai2x1ua2fxx4y1ba2dn1jy1cn3fpr2y1dy1i",
    4: "4dryn2itni4on1inn1im_up3nik4ni4dy5giye4tyes4_ye44ab_nhe4nha4abe2n2gyn1guy1ery5eep2pe4abry3lay3lone4wne4v1nesy3chn1erne2q3neo1nenp2seps4hy2cey5lu2nedne2cyme44nk2y5at2adine2b2ne_y5ac2p1tp2ten1den1cun1cryn5dp2th4adup4twpub3ae4rxu3ayn5gaff4pue4n2au4p1ppuf4n2atag1ipu4mag1na2gon4asx3tix1t2pu2na4gya3haa3heah4la3ho_ti2a5ian2an5puspu2tnak4_th2n1kl_te4_ta4mu4u4mupmun23mum2alex4ob_sy25ynxal1i_st4y1o4xi5cxi5a4alm_si2_sh2m5sixhu4m4sh4m3r4amam2py2rabm2pixhi2yo5dr2ai4m1pmo2vmos2x2edmo2r4n1la2mor2asx3c2xas5yom4x4apxam3nme44mokrbi2nne44andy4osp4ot3noemn4omn4a4m1n4nog4m1l2angws4l1posw3shwri4wra4yp3iwom11wo2m2izrb4ow4nopo4pr2cem2isrd2iano4mig4y3pomi3awiz55mi_no4n4m1fme4v2re_wir42mes1menme2mme2gre1o2med4me_4nop4m5c4m1bwil21noureu2whi4w3ev4maprev2w1era2plpo4crfu4r4fyy5pu2maha3pu2mab2a2rn1p4npi44lyb4lya2p3nwam42l1w1lut4luplu3or1glluf4lu5a2wacltu2y3rol1tr4vv4r3guyr4rl1te4rh_nru4ar1il2sel4sc4l1rl5prl4plys4c4lovri3ar4ib4lof3lo_ar2par3q_os3ll4oll2i4as_ri1o3vokl2levoi44p1mlka35vo_ns4cas4ll1izr4iqr2is3vivl1it3lika2tan2sen2slrle42l3hlgo3l5gal5frns3mvi4p3ley_od2r2meles24athr4myle2al3drv1inldi4l2de2vilnt2il3civik4lce42l1b4lavv3ifrno4r3nua1trr2ocnt4sy4sok4syks4la2tuk4sck3ouko5ryss4a2tyau4b4klyys1tnu1akis4au3rki4pro4ek4ima2va5ki_nu4dn4umn3uokes4k1erav1irok2ke4g1keek2ed_me2aw3ikal4aws4k5agk3ab3ka_aye4ays4veg3jo4p5ba_4vedjew3n1v24ve_ja4pzar23vatizi4n1w41batba4z2b1bb2beix4o4i5w4b1d4be_rox5nym4nyp4n3za4ittr3por1r4i1ti1bel2ith2itei2su4rs2r1sars4cr2seis1p3betvag4i2sor1shbe3wr1sioad34b3hbi2bbi4d3bie3isf4ise2is_1bilr1sp5va_r5sw_le2uz4eir1ibi2tuxu3r1tiu1v2i1raze4nze4pb2l2uu4mo1biip3iz1eripe4b4louts44b1m4b3no3br3bodi4osbo4eru3aio4mi1ol4io_3booo1ce4inyin1u2insru2n2inn4inl4inkrv4e2inioch42iner3vo4indpi2np4idbt4lb4tob3trry4cry3t2in_o4elbu4ni2muim1i5saiil3v4ilnil1iil5fs1apo3er4b5w5by_bys4_in1sau4i1lazet4u2suo3ev2z1ii2go4igius1p5saw4s5bo2fi4ifti3fl4if_i3etsch2usc22ie4i2dui4dri2diid5dpi3au3ruz4ils1cuz4is4s5d4se_se4a2ce_2ici4ich3ceii1bri5bo1ceni1blse2g5seiibe43cepi2aniam4ur2li2al2i1acet4hy2scew41phy4ch_5phuhu4thu4gche2h4tyh4shur1durc44hr44h5p5sev5sexu1ra4s3fup3p2s3gph3t2sh_ho4g2h1n_he23ciau3pl4h1mci5ch2lozo4m4ciihi2vhi4p2cim2cin4phsu1peu1ouo1geu5osheu4sho4he4th1es4shwun5zun5ysi1bunu45cizo4glck3ihep5he2nh4ed1sioph2l5hazsi2rcly4zte4_ge21siscoe22cog5siu1siv5siz_ga24skes1l2s2leha4m2s1ms3ma1ogyo1h2u1ni3gus3gun2guegu4acov1gth3_eu3g4ros1n4_es3u2nez4zyum2pu1mi3som_ev2oig4cri2gov15goos4opgon2ul5v5goeu3lugob53go_2c1t4ph_g1nog1nic2te4sov4ulsgn4ag4myc4twcud5c4ufc4uipe2t3glo1gleul2igla4_eg23giz3cun5givgi4u3gir5gio1cusul4e2spagil4g1ic5gi__eb4cze41d2a5da_u1laggo44daf2dagg2gege4v1geo1gen2ged3dato1la2ge_ol2dol2i5daypek4p4eed1d42de_4gazol2tuiv3ol2vo2lys1sa2gamgaf4o2meui4n2ui2pe2cd4em4fugi4jku3fl3ufaf2tyf4to1denu4du4pe_2f3sfri2de1ps1si4f5pfos5d3eqs4sls4snfo2rss2tdes25fon4p1b_ci23payss5w2st_de1tf4l2de1v2fin4dey4d1fd4gast2idg1id2gyd1h25di_ud5dfi3au4cy_ch4pav43didu3cud1iff2fyu3crd1inst4r4f1ffev4fer11dio2fedfe4bdir2s2ty4fe_dis1on1au3ca4f5bon1c2ondd5k25far4fagpa1peys45eyc1exps4ul2dlyp4ale3whon3s3do_e1wa5doee5vud4oge1visu2msu2nub4euav4su2rp4ai6rk_d4or3dosu1atdo4v3doxp4adoo4k4swoo2padre4eus4e3upe5un2ophet5z4syc3syl4y3hoy1ads4pd4swd4syd2tho4wo3ta_du2c4etn2tabta2luac4es4wdu4g2ess4uabdu4n4duptav4st5bow1io1pr5dyn2tawe1sp2t1bop1uead1tz4et4chopy5ea4l4t1d4te_2tyle1si4esh1tee4tyat1cr4twoteg4es2c4eru1teoer1s2eroea2tte4po1rat1wh3tusea2v3teu3texer1i2e1ber1h4tey2t1f4t1ge3br2th_th2e4thle1ce3tumec2i2ths2erb1tia4tueer1aou5vtud2tif22tige1potu1aou4lttu41timt5toos4le1cre2pat4swe5owe1cue4ottsh4eos4e1ort4sce3ol4edieo2ge5of1tio4eno4enn5tiq4edoti4u1tive3my1tiz4othee2ct5laee2ft5lo4t1mee2mtme4e1meem5bcoi4to3be5exo1ry2tof1effel2iel2ftos24t1pe1la1traos2ceig2ei5de5ico2soe1h45egyeg5n",
    5: "_ach4e4go_e4goseg1ule5gurtre5feg4iceher4eg5ibeger44egaltre4mei5gle3imbe3infe1ingtra3beir4deit3eei3the5ity5triae4jud3efiteki4nek4la2trime4la_e4lactri4v4toute4law5toure3leaefil45elece4ledto2rae5len4tonye1lestro3ve4fic4tonoto3mytom4bto2mato5ice5limto2gre3lioe2listru5i4todo4ellaee4tyello4e5locel5ogeest4el2shel4tae5ludel5uge4mace4mage5man2t1n2ee2s4ee4p1e2mele4metee4naemi4eee4lyeel3i3tled3tle_e4mistlan4eed3iem3iztrus4emo4gti3zaem3pie4mule4dulemu3ne4dritiv4aedon2e4dolti3tle5neae5neeen3emtis4pti5sotis4m3tisee3newti3sae5niee5nile3nioedi5zen3ite5niu5enized1ited3imeno4ge4nosen3oven4swti5oc4t1s2en3uaen5ufe3ny_4en3zed3ibe3diae4oi4ede4s3tini4ed3deo3ret2ina2e2dae4culeo4toe5outec4te4t3t2t4tes2t1ine5pel4timpe2corephe4e4plie2col5tigutu3arti5fytu4bie3pro3tienep4sh5tidie4putt4icoeci4t4tick2ti2bec3imera4bti4aber3ar4tuf45tu3ier4bler3che4cib2ere_4thooecca54thil3thet4thea3turethan4e4cade4bitere4qe4ben5turieret4tur5oeav5oeav5itu5ry4tess4tes_ter5ve1rio4eriter4iueri4v1terier3m4ter3cte5pe4t1waer3noeast3er5obe5rocero4rer1oue3assea5sp1tent4ertler3twtwis4eru4t3tende1s4a3tenc5telsear2te2scateli4e3scres5cue1s2ee2sec3tel_te5giear5kear4cte5diear3ae3sha2t1ede5ande2sice2sid5tecttece44teattype3ty5phesi4uea4gees4mie2sole3acte2sone1a4bdys5pdy4sedu4petaun4d3uleta5sytas4e4tare4tarctar4ata5pl2estrta5mo4talke2surtal3idu5eleta4bta5lae3teoua5naet1ic4taf4etin4ta5doe5tir4taciuan4id1ucad1u1ae3trae3tre2d1s2syn5ouar2d4drowet3uaet5ymdro4pdril4dri4b5dreneu3rouar3ieute44draieu5truar3te2vasdop4pe5veadoo3ddoni4u4belsum3iev1erdoli4do4laev3idevi4le4vinevi4ve5voc2d5ofdo5dee4wage5wee4d1n4ewil54d5lue3wit2d3lou3ber5eye_u1b4i3dledfa3blfab3rfa4ce3dle_fain4suit3su5issu2g34d5lasu4b3fa3tasu1al4fato1di1vd2iti5disiuci4bfeas4di1redi4pl4feca5fectdio5gfe3life4mofen2d4st3wuc4it5ferr5diniucle3f4fesf4fie4stry1dinaf4flydi3ge3dictd4icedia5bs4tops1tle5stirs3tifs4ties1ticfic4is5tias4ti_4ficsfi3cuud3ers3thefil5iste2w4filyudev45finas4tedfi2nes2talfin4ns2tagde2tode4suflin4u1dicf2ly5ud5isu5ditde1scd2es_der5sfon4tu4don5dermss4lid4erhfor4is4siede2pudepi4fra4tf5reade3pade3nufril4frol5ud4side3nou4eneuens4ug5infu5el5dem_s5setfu5nefu3rifusi4fus4s4futade5lode5if4dee_5gal_3galiga3lo2d1eds3selg5amos2s5cssas3u1ing4ganouir4mgass4gath3uita4deaf5dav5e5dav44dato4darygeez44spotspor4s4pon4gelydark5s4ply4spio4geno4genydard5ge3omg4ery5gesigeth54getoge4tydan3g4g1g2da2m2g3gergglu5dach4gh3inspil4gh4to4cutr1gi4agia5rula5bspho5g4icogien5s2pheulch42sperspa4n5spai3c4utu1lenul4gigir4lg3islcu5pycu3picu4mic3umecu2maso5vi5glasu5liagli4bg3lig5culiglo3r4ul3mctu4ru1l4og4na_c3terul1tig2ning4nio4ultug4noncta4b4c3s2cru4dul5ulsor5dgo3isum5absor5ccris4go3nic4rinson4gsona45gos_cri5fcre4vum4bi5credg4raigran25solvsoft3so4ceunat44graygre4nco5zi4gritcoz5egruf4cow5ag5stecove4cos4es5menun4ersmel44corbco4pl4gu4tco3pacon5tsman3gy5racon3ghach4hae4mhae4th5aguha3lac4onecon4aun4ims3latu2ninhan4gs3ket5colocol5ihan4kuni3vhap3lhap5ttras4co4grhar2dco5agsir5aclim45sionhas5shaun44clichaz3acle4m1head3hearun3s4s3ingun4sws2ina2s1in4silysil4eh5elohem4p4clarhena45sidiheo5r1c4l4h4eras5icc2c1itu4orsh3ernshor4h3eryci3phshon34cipecion45cinoc1ingc4inahi5anhi4cohigh5h4il2shiv5h4ina3ship3cilihir4lhi3rohir4phir4rsh3iohis4ssh1inci4lau5pia4h1l4hlan44cier5shevcia5rhmet4ch4tish1erh5ods3cho2hoge4chi2z3chitho4mahome3hon4aho5ny3hoodhoon45chiouptu44ura_ho5ruhos4esew4ihos1p1housu4ragses5tu4rasur4behree5se5shs1e4s4h1s24chedh4tarht1enht5esur4fru3rifser4os4erlhun4tsen5gur1inu3riosen4dhy3pehy3phu1ritces5tur3iz4cesa4sencur4no4iancian3i4semeia5peiass45selv5selfi4atu3centse1le4ceniib5iaib3inseg3ruros43cencib3li3cell5cel_s5edli5bun4icam5icap4icar4s4ed3secticas5i4cayiccu44iceour4pe4ced_i5cidsea5wi2cipseas4i4clyur4pi4i1cr5icrai4cryic4teictu2ccon4urti4ic4umic5uoi3curcci4ai4daiccha5ca4thscof4ide4s4casys4cliscle5i5dieid3ios4choid1itid5iui3dlei4domid3owu5sadu5sanid5uous4apied4ecany4ield3s4cesien4ei5enn4sceii1er_i3esci1estus3ciuse5as4cedscav5if4frsca4pi3fieu5siau3siccan4eiga5bcan5d4calous5sli3gibig3ilig3inig3iti4g4lus1trig3orig5oti5greigu5iig1ur2c5ah4i5i44cag4cach4ca1blusur4sat3usa5tab5utoi3legil1erilev4uta4b4butail3iail2ibil3io3sanc2ilitil2izsal4t5bustil3oqil4tyil5uru3tati4magsa5losal4m4ute_4imetbu3res3act5sack2s1ab4imitim4nii3mon4utelbumi4bu3libu4ga4inav4utenbsor42b5s2u4tis4briti3neervi4vr3vic4inga4inger3vey4ingir3ven4ingo4inguu4t1li5ni_i4niain3ioin1isbo4tor5uscrunk5both5b5ota5bos42i1no5boriino4si4not5borein3seru3in2int_ru4glbor5di5nusut5of5bor_uto5gioge4io2grbon4au5tonru3enu4touion3iio5phior3ibod3iio5thi5otiio4toi4ourbne5gb3lisrt4shblen4ip4icr3triip3uli3quar4tivr3tigrti4db4le_b5itzira4bi4racird5ert5ibi4refbi3tri4resir5gibi5ourte5oir4isr3tebr4tagbin4diro4gvac3uir5ul2b3ifis5agis3arisas52is1cis3chbi4eris3erbi5enrson3be5yor5shais3ibisi4di5sisbe3tw4is4krs3es4ismsbe5trr3secva4geis2piis4py4is1sbe3sp4bes4be5nuval5ois1teis1tirrys4rros44be5mis5us4ita_rron4i4tagrri4vi3tani3tatbe3lorri4or4reoit4esbe1libe5gu4itiarre4frre4cbe3giit3igbe3dii2tim2itio4itisrp4h4r3pet4itonr4peait5rybe3debe3dai5tudit3ul4itz_4be2dbeat3beak4ro4varo4tyros4sro5roiv5ioiv1itror3i5root1roomval1ub3berva5mo4izarva5piron4eban3ijac4qban4ebal1ajer5srom4prom4iba4geazz5i5judgay5alax4idax4ickais4aw4ly3awaya1vorav5ocav3igke5liv3el_ve4lov4elyro1feke4tyv4erdv4e2sa5vanav3ag5k2ick4illkilo5au1thk4in_4ves_ro3crkin4gve4teaun5dk5ishau4l2au3gu4kleyaugh3ve4tyk5nes1k2noat3ulkosh4at5uekro5n4k1s2at5uaat4that5te5vianat4sk5vidil4abolaci4l4adela3dylag4nlam3o3landrob3la4tosr4noular4glar3ilas4ea4topr3nivr3nita2tomr5nica4toglbin44l1c2vi5gnat3ifat1ica5tiar3neyr5net4ati_ld5isat4hol4driv2incle4bileft55leg_5leggr4nerr3nel4len_3lencr4nar1lentle3phle4prvin5dler4e3lergr3mitl4eroat5evr4mio5lesq3lessr3menl3eva4vingrma5cvio3lvi1ou4leyevi5rovi3so4l1g4vi3sulgar3l4gesate5cat5apli4agli2amr3lo4li4asr4lisli5bir4ligr2led4lics4vitil4icul3icyl3idaat5ac3lidirk4lel4iffli4flr3ket3lighvit3r4vityriv3iri2tulim3ili4moris4pl4inar3ishris4clin3ir4is_li5og4l4iqlis4pas1trl2it_as4shas5phri2pla4socask3ia3sicl3kallka4ta3sibl4lawashi4l5leal3lecl3legl3lel5riphas4abar2shrin4grin4ear4sarin4dr2inal5lowarre4l5met3rimol4modlmon42l1n2a3roorim5ilo4civo4la5rigil5ogo3loguri5et5longlon4iri1erlood5r4icolop3il3opmlora44ricir4icerib3a5los_v5oleri4agria4blos4tlo4taar2mi2loutar2izar3iolpa5bl3phal5phi4rhall3pit5voltar4im3volv2l1s2vom5ivori4l4siear4fllt5agar4fivo4rylten4vo4talth3ia3reeltis4ar4drw5ablrgo4naraw4lu3brluch4lu3cilu3enwag5olu5idlu4ma5lumia5raur5gitwait5luo3rw5al_luss4r5gisar4atl5venrgi4nara3pwar4tar3alwas4tly5mely3no2lys4l5ysewa1teaque5ma2car3gicma4clr3get5magnwed4nmaid54maldrg3erweet3wee5vwel4lapoc5re4whwest3ap3in4aphires2tr4es_mar3vre5rumas4emas1t5matemath3rero4r4eriap5atr1er4m5bilre1pumbi4vapar4a5nuran3ul4med_an3uare5lure1lian4twre5itmel4tan2trre4fy4antomen4are3fire2fe4menemen4imens4re1de3ment2r2edme5onre4awwin4g5reavme4tare3anme1tere1alm4etr3wiserdin4rdi4aan4stwith3an2span4snan2samid4amid4gan5otwl4esr4dalm4illmin4a3mindrcum3rc4itr3charcen4min4tm4inumiot4wl3ina3niumis5lan3ita3nip4mithan3ioan1gla3neuws4per2bina3nena5neem4ninw5s4tan1dl4mocrrbi4fmo2d1mo4gomois2xac5ex4agor4bagmo3mer4baba3narrau4ta5monrare4rar5cra5nor4aniam1inr2amiam5ifra4lomo3spmoth3m5ouf3mousam3icxer4ixe5roraf4tr5aclm3petra3bixhil5mpi4aam3ag3quetm5pirmp5is3quer2que_qua5vmpov5mp4tram5ab3alyz4m1s25alyt4alysa4ly_ali4exi5di5multx4ime4aldia4laral3adal5abak1enain5opu3trn4abu4nac_na4can5act5putexpe3dna4lia4i4n4naltai5lya3ic_pur4rag5ulnank4nar3c4narenar3inar4ln5arm3agognas4c4ag4l4ageupul3cage4oaga4na4gab3nautnav4e4n1b4ncar5ad5umn3chaa3ducptu4rpti3mnc1innc4itad4suad3owad4len4dain5dana5diua3ditndi4ba3dion1ditn3dizn5ducndu4rnd2we3yar4n3eara3dianeb3uac4um5neckac3ulp4siba3cio5negene4laac1inne5mine4moa3cie4nene4a2cine4poyc5erac1er2p1s2pro1tn2erepro3lner4rych4e2nes_4nesp2nest4neswpri4sycom4n5evea4carab3uln4gabn3gelpre3vpre3rycot4ng5han3gibng1inn5gitn4glangov4ng5shabi5an4gumy4erf4n1h4a5bannhab3a5bal3n4iani3anni4apni3bani4bl_us5ani5dini4erni2fip3petn5igr_ure3_un3up3per_un5op3pennin4g_un5k5nis_p5pel_un1en4ithp4ped_un1ani3tr_to4pympa3_til4n3ketnk3inyn5ic_se2ny4o5gy4onsnmet44n1n2_ru4d5pounnni4vnob4lpo4tan5ocly4ped_ro4qyper5noge4pos1s_ri4gpo4ry1p4or_res2no4mono3my_ree2po4ninon5ipoin2y4poc5po4gpo5em5pod_4noscnos4enos5tno5tayp2ta3noun_ra4cnowl3_pi2tyra5m_pi4eyr5ia_out3_oth32n1s2ns5ab_or3t_or1d_or3cplu4mnsid1nsig4y3s2eys3ion4socns4pen5spiploi4_odd5nta4bpli4n_ni4cn5tib4plignti2fpli3a3plannti4p1p2l23ysis2p3k2ys3ta_mis1nu5enpi2tun3uinp3ithysur4nu1men5umi3nu4nyt3icnu3trz5a2b_li4t_li3o_li2n_li4g_lev1_lep5_len4pion4oard3oas4e3pi1ooat5ip4inoo5barobe4l_la4mo2binpind4_ju3rob3ul_is4i_ir5rp4in_ocif3o4cil_in3so4codpi3lopi3enocre33piec5pidipi3dep5ida_in2kod3icodi3oo2do4odor3pi4cypian4_ine2o5engze3rooe4ta_im3m_id4l_hov5_hi3b_het3_hes3_go4r_gi4bpho4ro5geoo4gero3gie3phobog3it_gi5azo5ol3phizo4groogu5i4z1z22ogyn_fes3ohab5_eye55phieph1icoiff4_en3sph4ero3ing_en3go5ism_to2qans3v_el5d_eer4bbi4to3kenok5iebio5mo4lanper1v4chs_old1eol3erpe5ruo3letol4fi_du4co3liaper3op4ernp4erio5lilpe5ono5liop4encpe4la_do4tpee4do5livcin2q3pediolo4rol5pld3tabol3ub3pedeol3uno5lusedg1le1loaom5ahoma5l2p2edom2beom4bl_de3o3fich3pe4ao4met_co4ro3mia_co3ek3shao5midom1inll1fll3teapa2teo4monom3pi3pare_ca4tlue1pon4aco3nanm2an_pa4pum2en_on5doo3nenng1hoon4guon1ico3nioon1iso5niupa3nypan4ao3nou_bri2pain4ra1oronsu4rk1hopac4tpa4ceon5umonva5_ber4ood5eood5i6rks_oop3io3ordoost5rz1scope5dop1erpa4ca_ba4g_awn4_av4i_au1down5io3pito5pon1sync_as1s_as1p_as3ctch1c_ar5so5ra_ow3elo3visov4enore5auea1mor3eioun2d_ant4orew4or4guou5etou3blo5rilor1ino1rio_ang4o3riuor2miorn2eo5rofoto5sor5pe3orrhor4seo3tisorst4o3tif_an5cor4tyo5rum_al3tos3al_af1tos4ceo4teso4tano5scros2taos4poos4paz2z3wosi4ue3pai",
    6: "os3ityos3itoz3ian_os4i4ey1stroos5tilos5titxquis3_am5atot3er_ot5erso3scopor3thyweek1noth3i4ot3ic_ot5icao3ticeor3thiors5enor3ougor3ityor3icaouch5i4o5ria_ani5mv1ativore5sho5realus2er__an3teover3sov4erttot3icoviti4o5v4olow3dero4r3agow5esto4posiop3ingo5phero5phanthy3sc3operaontif5on3t4ionten45paganp3agattele2gonspi4on3omyon4odipan3elpan4tyon3keyon5est3oncil_ar4tyswimm6par5diompro5par5elp4a4ripar4isomo4gepa5terst5scrpa5thy_atom5sta1tio5miniom3icaom3ic_ss3hatsky1scpear4lom3ena_ba5naol3umer1veilpedia4ped4icolli4er1treuo5liteol3ishpeli4epe4nano5lis_pen4thol3ingp4era_r1thoup4erago3li4f_bas4er1krauperme5ol5id_o3liceper3tio3lescolass4oi3terpe5tenpe5tiz_be5raoi5son_be3smphar5iphe3nooi5letph4es_oi3deroic3esph5ingr3ial_3ognizo5g2ly1o1gis3phone5phonio5geneo4gatora3mour2amenofit4tof5itera3chupi4ciepoly1eod5dedo5cureoc3ula1pole_5ocritpee2v1param4oc3raco4clamo3chetob5ingob3a3boast5eoke1st3nu3itpi5thanuf4fentu3meoerst2o3chasplas5tn3tinepli5ernti4ernter3sntre1pn4s3esplum4bnsati4npre4cns4moonon1eqnor5abpo3et5n5lessn5oniz5pointpoly5tnon4agnk3rup3nomicng1sprno5l4inois5i4n3o2dno3blenni3aln5keroppa5ran3itor3nitionis4ta5nine_ni3miznd3thrmu2dron3geripray4e5precipre5copre3emm3ma1bpre4lan5gerep3rese3press_can5cmedi2c5pri4e_ce4la3neticpris3op3rocal3chain4er5ipros3en4erarnera5bnel5iz_cit5rne4gatn5d2ifpt5a4bjanu3aign4itn3chisn5chiln5cheon4ces_nau3seid4iosna3talnas5tinan4itnanci4na5mitna5liahnau3zput3er2n1a2bhex2a3hatch1multi3hair1sm4pousg1utanmpo3rim4p1inmp5iesmphas4rach4empar5iraf5figriev1mpara5mo5seyram3et4mora_rane5oran4gemo3ny_monol4rap3er3raphymo3nizgno5morar5ef4raril1g2nacg1leadmoni3ara5vairav3elra5ziemon5gemon5etght1wemoi5sege3o1dmma5ryr5bine3fluoren1dixmis4ti_de3ra_de3rie3chasrch4err4ci4bm4inglm5ineedu2al_3miliame3tryrdi4er_des4crd3ingdi2rerme5thimet3alre5arr3mestim5ersadi2rende2ticdes3icre4cremen4temensu5re3disred5itre4facmen4dede2mosmen5acmem1o3reg3ismel5onm5e5dyme3died2d5ibren4te5mediare5pindd5a5bdata1bmba4t5cle4arma3tisma5scemar4lyre4spichs3huma5riz_dumb5re3strre4terbrus4qre3tribio1rhre5utiman3izre4valrev3elbi1orbbe2vie_eas3ire5vilba1thyman5is5maniamal4tymal4lima5linma3ligmag5inav3ioul5vet4rg3inglus3teanti1dl5umn_ltur3a_el3emltera4ltane5lp5ingloun5dans5gra2cabllos5etlor5ouric5aslo5rie_enam35ricidri4cie5lope_rid5erri3encri3ent_semi5lom3errig5an3logicril3iz5rimanlob5allm3ingrim4pell5out5rina__er4ril5linal2lin4l3le4tl3le4nriph5eliv3er_ge5og_han5k_hi3er_hon3olin3ea1l4inel4im4p_idol3_in3ci_la4cy_lath5rit3iclim4blrit5urriv5elriv3et4l4i4lli4gra_leg5elif3errk4linlid5er4lict_li4cor5licioli4atorl5ish_lig5a_mal5o_man5a_mer3c5less_rm5ersrm3ingy3thinle5sco3l4erilera5b5lene__mon3ele4matld4erild4erela4v4ar1nis44lativ_mo3rola5tanlan4telan5etlan4dllab3ic_mu5takin4dek3est_ro5filk3en4dro5ker5role__of5te4jestyys3icaron4al5izont_os4tlron4tai4v3ot_pe5tero3pelrop3ici5voreiv5il__pio5n_pre3mro4the_ran4tiv3en_rov5eliv3ellit3uati4tramr5pentrp5er__rit5ui4tismrp3ingit5ill_ros5tit3ica4i2tici5terirre4stit3era4ita5mita4bi_row5dist4lyis4ta_is4sesrsa5tiissen4is4sal_sci3erse4crrs5er_islan4rse5v2yo5netish5opis3honr4si4bis5han5iron_ir4minrtach4_self5iri3turten4diri5dei4rel4ire4de_sell5r4tieriq3uidrtil3irtil4lr4tilyr4tistiq5uefip4re4_sing4_ting4yn3chrru3e4lion3at2in4th_tin5krum3pli4no4cin3ityrun4ty_ton4aruti5nymbol5rvel4i_top5irv5er_r5vestin5geni5ness_tou5s_un3cein3cerincel45ryngei4n3auim3ulai5miniimi5lesac3riim5ida_ve5rasalar4ima5ryim3ageill5abil4istsan4deila5rai2l5am_wil5ii4ladeil3a4bsa5voright3iig3eraab5erd4ific_iff5enif5eroi3entiien5a45ie5gaidi5ou3s4cieab5latidi4arid5ianide3al4scopyab5rogid5ancic3ulaac5ardi2c5ocic3ipaic5inase2c3oi4carai4car_se4d4ei2b5riib5iteib5it_ib5ertib3eraac5aroi4ativ4ian4tse4molsen5ata5ceouh4warts5enedhus3t4s5enin4sentd4sentlsep3a34s1er_hun5kehu4min4servohro3poa5chethov5el5se5umhouse3sev3enho5senhort3eho5rishor5at3hol4ehol5arh5odizhlo3riac5robhis3elhion4ehimer4het4edsh5oldhe2s5ph5eroushort5here5aher4bahera3p3side_5sideshen5atsi5diz4signahel4lyact5ifhe3l4ihe5do55sine_h5ecathe4canad4dinsion5aad5er_har4lehard3e3sitioha5rasha3ranhan4tead3icahang5oadi4ersk5inesk5ing5hand_han4cyhan4cislith5hala3mh3ab4lsmall32g5y3n5gui5t3guard5smithad5ranaeri4eag5ellag3onia5guerso4labsol3d2so3licain5in4grada3s4on_gor5ougo5rizgondo5xpan4dait5ens5ophyal3end3g4o4ggnet4tglad5i5g4insgin5ge3g4in_spen4d2s5peog3imen5gies_3spher5giciagh5outsp5ingge5nizge4natge5lizge5lisgel4inxi5miz4gativgar5n4a5le5oga3nizgan5isga5mets5sengs4ses_fu4minfres5cfort5assi4erss5ilyfore5tfor5ayfo5ratal4ia_fon4dessur5aflo3ref5lessfis4tif1in3gstam4i5stands4ta4p5stat_fin2d5al5levs5tero4allicstew5afight5fi5del5ficie5ficiafi3cer5stickf3icena5log_st3ingf3icanama5ra5stockstom3a5stone2f3ic_3storef2f5iss4tradam5ascs4trays4tridf5fin_fend5efeath3fault5fa3thefar5thfam5is4fa4mafall5eew3inge5verbeven4ie5vengevel3oev3ellev5asteva2p5euti5let5roset3roget5rifsy5rinet3ricet5onaam5eraam5ilyami4noamor5ieti4noe5tidetai5loethod3eten4dtal5enes5urramp5enan3ageta5loge5strotan4detanta3ta5pere3ston4es2toes5times3tigta3rizestan43analy4taticta4tures4prean3arces3pertax4ises5onaes3olue5skintch5etanar4ies4i4ntead4ie2s5ima3natiande4sesh5enan3disan4dowang5iete5geres5ences5ecres5cana4n1icte2ma2tem3at3tenanwrita45erwau4tenesert3era3nieser3set5erniz4erniter4nis5ter3de4rivaan3i3fter3isan4imewo5vener3ineeri4ere3rient3ess_teth5e5ericke1ria4er3ester5esser3ent4erenea5nimier5enaer3emoth3easthe5atthe3iser5el_th5ic_th5icaere3in5thinkere5coth5odea5ninee3realan3ishan4klier4che5anniz4erandti4atoanoth5equi3lep5utat4ic1uan4scoe4probep3rehe4predans3poe4precan4surantal4e3penttim5ulep5anceo5rol3tine_eop3aran4tiewin4deap5eroen3ishen5icsen3etren5esten5esien5eroa3pheren3dicap3itae4nanten5amoem5ulaa3pituti3zen5emnize5missem5ishap5olaem5ine3tles_t5let_em1in2apor5iem3icaem5anael3op_el4labapos3te3liv3el5ishaps5esweath3e3lierel3icaar3actwa5verto3nate3libee4l1erel3egato3rietor5iza5radeelaxa4aran4gto3warelan4dej5udie5insttra5chtraci4ar5av4wa5gere5git5arbal4ar5easeg5ing4voteetrem5iar3enta5ressar5ial4tricsvor5abe3finetro5mitron5i4tronyar3iantro3sp5eficia3rieted5uloed3icae4d1erec3ulaec4tane4cremeco5roec3orae4concar5o5de4comme4cluse4clame5citeec5ifya5ronias3anta5sia_tu4nis2t3up_ecan5ce4belstur3ise4bel_eav3ene4a3tue5atifeath3ieat5eneart3eear4ilear4icear5eseam3ereal3oueal5erea5geread5iedum4be4ducts4duct_duc5eras3tenasur5adrea5rat3abl4d5outdo3natdom5izdo5lor4dlessu4bero3dles_at3alou3ble_d4is3tdirt5idi5niz3dine_at5ech5di3endi4cam1d4i3ad3ge4tud5estdev3ilde3strud3iedud3iesdes3tide2s5oat3egovis3itde4nardemor5at3en_uen4teuer4ilde5milat3eraugh3en3demicater5nuil5izdeli4ede5comde4cildecan4de4bonv3io4rdeb5it4dativ2d3a4bat3estu5laticu4tie5ulcheul3dercuss4icu5riaath5em3cultua5thenul3ingul5ishul4lar4vi4naul4liscu5ityctim3ic4ticuuls5esc5tantultra3ct5angcros4ecrop5ocro4pl5critiath5omum4blycre3at5vilitumor5oat5i5b5crat_cras5tcoro3ncop3iccom5ercol3orun5ishco3inc5clareat3ituunt3abat5ropun4tescit3iz4cisti4cista4cipicc5ing_cin3em3cinatuper5s5videsup3ingci2a5b5chini5videdupt5ib5vide_at4tag4ch1inch3ersch3er_ch5ene3chemiche5loure5atur4fercheap3vi5aliat3uravet3er4ch3abc5e4taau5sib3cessives4tece5ram2cen4e4cedenccou3turs5erur5tesur3theaut5enur4tiecav5al4cativave4nover3thcar5omca5percan4tycan3izcan5iscan4icus4lin3versecal4laver3ieca3latca5dencab3in3butiobuss4ebus5iebunt4iv4eresuten4i4u1t2iv3erenu3tineut3ingv4erelbroth35u5tizbound34b1orabon5at5vere_bom4bibol3icblun4t5blespblath5av3erav5enuebi3ogrbi5netven3om2v1a4bvac5ilbi3lizbet5izbe5strva5liebe5nigbbi4nabas4siva5nizbari4aav5ernbarbi5av5eryvel3liazi4eravi4er",
    7: "_dri5v4ban5dagvar5iedbina5r43bi3tio3bit5ua_ad4derution5auti5lizver5encbuf4ferus5terevermi4ncall5incast5ercas5tigccompa5z3o1phros5itiv5chanicuri4fico5stati5chine_y5che3dupport54v3iden5cific_un4ter_at5omiz4oscopiotele4g5craticu4m3ingv3i3liz4c3retaul4li4bcul4tiscur5a4b4c5utiva5ternauiv4er_del5i5qdem5ic_de4monsdenti5fdern5izdi4latou4b5ingdrag5on5drupliuar5ant5a5si4tec5essawo4k1enec5ifiee4compear5inate4f3eretro5phewide5sp5triciatri5cesefor5ese4fuse_oth5esiar5dinear4chantra5ventrac4tetrac4itar5ativa5ratioel5ativor5est_ar5adisel5ebraton4alie4l5ic_wea5rieel5igibe4l3ingto5cratem5igraem3i3niemoni5oench4erwave1g4a4pillavoice1ption5eewill5inent5age4enthesvaude3vtill5inep5recaep5ti5bva6guer4erati_tho5rizthor5it5thodicer5ence5ternitteri5zater5iesten4tage4sage_e4sagese4sert_an5est_e4sertse4servaes5idenes5ignaesis4tees5piraes4si4btal4lisestruc5e5titioounc5erxe4cutota5bleset5itiva4m5atoa4matis5stratu4f3ical5a5lyst4ficatefill5instern5isspend4gani5zasqual4la4lenti4g3o3nas5ophiz5sophicxpecto55graph_or5angeuri4al_4graphy4gress_smol5d4hang5erh5a5nizharp5enhar5terhel4lishith5erhro5niziam5eteia4tricic4t3uascour5au2r1al_5scin4dover4nescan4t55sa3tiou5do3ny_ven4de_under5ty2p5al_anti5sylla5bliner4arturn3ari5nite_5initioinsur5aion4eryiphras4_tim5o5_ten5an_sta5blrtroph4_se5rieiq3ui3t5i5r2izis5itiviso5mer4istral5i5ticki2t5o5mtsch3ie_re5mittro3fiti4v3er_i4vers_ros5per_pe5titiv3o3ro_ped5alro5n4is_or5ato4jestierom5ete_muta5bk5iness4latelitr4ial__mist5i_me5terr4ming_lev4er__mar5tilev4eralev4ers_mag5a5liar5iz5ligaterit5ers_lat5errit5er_r5ited__im5pinri3ta3blink5er_hon5ey5litica_hero5ior5aliz_hand5irip5lic_gen3t4tolo2gylloqui5_con5grt1li2erbad5ger4operag_eu4lertho3donter2ic__ar4tie_ge4ome_ge5ot1_he3mo1_he3p6a_he3roe_in5u2tpara5bl5tar2rht1a1mintalk1a5ta3gon_par5age_aster5_ne6o3f_noe1thstyl1is_poly1s5pathic_pre1ampa4tricl3o3niz_sem4ic_semid6_semip4_semir45ommend_semiv4lea4s1a_spin1oom5etryspher1o_to6poglo4ratospe3cio3s2paceso2lute_we2b1l_re1e4ca5bolicom5erseaf6fishside5swanal6ysano5a2cside5stl5ties_5lumniasid2ed_anti1reshoe1stscy4th1s4chitzsales5wsales3cat6tes_augh4tlau5li5fom5atizol5ogizo5litiorev5olure5vertre5versbi5d2ifbil2lab_earth5pera5blro1tronro3meshblan2d1blin2d1blon2d2bor1no5ro1bot1re4ti4zr5le5quperi5stper4malbut2ed_but4tedcad5e1moist5enre5stalress5ibchie5vocig3a3roint5er4matizariv1o1lcous2ticri3tie5phisti_be5stoog5ativo2g5a5rr3a3digm4b3ingre4posir4en4tade4als_od5uctsquasis6quasir6re5fer_p5trol3rec5olldic1aiddif5fra3pseu2dr5ebrat5metric2d1lead2d1li2epro2g1epre1neuod5uct_octor5apoin3came5triem5i5liepli5narpara3memin5glim5inglypi4grappal6matmis4er_m5istryeo3graporth1riop1ism__but4tio3normaonom1icfeb1ruafermi1o_de4moio5a5lesodit1icodel3lirb5ing_gen2cy_n4t3ingmo5lestration4get2ic_4g1lishobli2g1mon4ismnsta5blmon4istg2n1or_nov3el3ns5ceivno1vembmpa5rabno4rarymula5r4nom1a6lput4tinput4tedn5o5miz_cam4penag5er_nge5nesh2t1eoun1dieck2ne1skiifac1etncour5ane3backmono1s6mono3chmol1e5cpref5ac3militapre5tenith5i2lnge4n4end5est__capa5bje1re1mma1la1ply5styr1kovian_car5olprin4t3lo2ges_l2l3ishprof5it1s2tamp",
    8: "lead6er_url5ing_ces5si5bch5a5nis1le1noidlith1o5g_chill5ilar5ce1nym5e5trych5inessation5arload4ed_load6er_la4c3i5elth5i2lyneg5ativ1lunk3erwrit6er_wrap3arotrav5es51ke6linga5rameteman3u1scmar1gin1ap5illar5tisticamedio6c1me3gran3i1tesima3mi3da5bves1titemil2l1agv1er1eigmi6n3is_1verely_e4q3ui3s5tabolizg5rapher5graphicmo5e2lasinfra1s2mon4ey1lim3ped3amo4no1enab5o5liz_cor5nermoth4et2m1ou3sinm5shack2ppo5sitemul2ti5uab5it5abimenta5rignit1ernato5mizhypo1thani5ficatuad1ratu4n5i4an_ho6r1ic_ua3drati5nologishite3sidin5dling_trib5utin5glingnom5e1non1o1mistmpos5itenon1i4so_re5stattro1p2istrof4ic_g2norespgnet1ism5glo5binlem5aticflow2er_fla1g6elntrol5lifit5ted_treach1etra1versl5i5ticso3mecha6_for5mer_de5rivati2n3o1me3spac6i2t3i4an_thy4l1antho1k2er_eq5ui5to4s3phertha4l1amt3ess2es3ter1geiou3ba3dotele1r6ooxi6d1iceli2t1isonspir5apar4a1leed1ulingea4n3iesoc5ratiztch3i1er_kil2n3ipi2c1a3dpli2c1abt6ap6athdrom3e5d_le6icesdrif2t1a_me4ga1l1prema3cdren1a5lpres2plipro2cess_met4ala3do5word1syth3i2_non1e2m_post1ampto3mat4rec5ompepu5bes5cstrib5utqu6a3si31stor1ab_sem6is4star3tliqui3v4arr1abolic_sph6in1de5clar12d3aloneradi1o6gs3qui3tosports3wsports3cra5n2hascro5e2cor3bin1gespokes5wspi2c1il_te3legrcroc1o1d_un3at5t_dictio5cat1a1s2buss4ingbus6i2esbus6i2erbo2t1u1lro5e2las1s2pacinb1i3tivema5rine_r3pau5li_un5err5r5ev5er__vi2c3arback2er_ma5chinesi5resid5losophyan3ti1n2sca6p1ersca2t1olar2rangesep3temb1sci2uttse3mes1tar3che5tsem1a1ph",
    9: "re4t1ribuuto5maticl3chil6d1a4pe5able1lec3ta6bas5ymptotyes5ter1yl5mo3nell5losophizlo1bot1o1c5laratioba6r1onierse1rad1iro5epide1co6ph1o3nscrap4er_rec5t6angre2c3i1prlai6n3ess1lum5bia_3lyg1a1miec5ificatef5i5nites2s3i4an_1ki5neticjapan1e2smed3i3cinirre6v3ocde2c5linao3les3termil5li5listrat1a1gquain2t1eep5etitiostu1pi4d1v1oir5du1su2per1e6_mi1s4ers3di1methy_mim5i2c1i5nitely_5maph1ro15moc1ra1tmoro6n5isdu1op1o1l_ko6r1te1n3ar4chs_phi2l3ant_ga4s1om1teach4er_parag6ra4o6v3i4an_oth3e1o1sn3ch2es1to5tes3toro5test1eror5tively5nop5o5liha2p3ar5rttrib1ut1_eth1y6l1e2r3i4an_5nop1oly_graph5er_5eu2clid1o1lo3n4omtrai3tor1_ratio5na5mocratiz_rav5en1o",
    10: "se1mi6t5ic3tro1le1um5sa3par5iloli3gop1o1am1en3ta5bath3er1o1s3slova1kia3s2og1a1myo3no2t1o3nc2tro3me6c1cu2r1ance5noc3er1osth1o5gen1ih3i5pel1a4nfi6n3ites_ever5si5bs2s1a3chu1d1ri3pleg5_ta5pes1trproc3i3ty_s5sign5a3b3rab1o1loiitin5er5arwaste3w6a2mi1n2ut1erde3fin3itiquin5tes5svi1vip3a3r",
    11: "pseu3d6o3f2s2t1ant5shimi1n2ut1estpseu3d6o3d25tab1o1lismpo3lyph1onophi5lat1e3ltravers3a3bschro1ding12g1o4n3i1zat1ro1pol3it3trop1o5lis3trop1o5lesle3g6en2dreeth1y6l1eneor4tho3ni4t",
    12: "3ra4m5e1triz1e6p3i3neph1",
  } };
  let enTrie = null;
  // Where the patterns break a word: the offsets after which a hyphen may stand ("literary" -> [3, 5]).
  function enBreaks(word) {
    if (!enTrie) {
      enTrie = {};
      for (const [size, list] of Object.entries(EN_HYPHENATION.patterns)) for (const pattern of list.match(new RegExp('.{1,' + size + '}', 'g'))) {
        let node = enTrie;
        for (const ch of pattern.replace(/[0-9]/g, '')) node = node[ch.charCodeAt(0)] ??= {};
        node.points = pattern.split(/\D/).map(n => Number(n) || 0);
      }
    }
    const w = '_' + String(word).toLowerCase() + '_', n = w.length, points = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      let node = enTrie;
      for (let j = i; j < n; j++) {
        node = node[w.charCodeAt(j)];
        if (!node) break;
        if (node.points) node.points.forEach((v, k) => { if (v > points[i + k]) points[i + k] = v });
      }
    }
    const out = [];
    for (let i = 1; i < n - 1; i++) if (i > EN_HYPHENATION.leftmin && i < n - EN_HYPHENATION.rightmin && points[i] % 2) out.push(i - 1);
    return out;
  }

  /* ---------- Hyphens left inside lines (converter 11) ---------- */
  // A text layer reflowed from a hyphenated print keeps the old line ends' hyphens inside its new lines ("a lit-erary
  // diary", "some-thing"). The book's own words are the dictionary, with the English hyphenation patterns the
  // reader breaks words with (`breaks(word)`: the offsets a hyphen may stand at; enBreaks). In order:
  //   1. the word the two halves make stands elsewhere in the book by itself ("something"): joined;
  //   2. a word before its ending ("steady-ing", "bold-er", "dangerous-ly"): joined;
  //   3. the second half is a word of the book ("lean-to", "thirty-three", "safe-deposit", "eye-dropper": "dropper" as
  //      "drop" with an ending), the compound with an ending ("lean-tos" beside "lean-to"), or a word of the book of four
  //      letters or more before four letters or more ("thought-stultifying"), or a first part that makes compounds
  //      ("self-", "mid-", "semi-", "thirty-"): kept, as a compound;
  //   4. the hyphen stands where the patterns break the joined word ("lit-erary": lit|er|ary): joined;
  //   5. neither half is a word of the book and the joined word has six letters or more ("misdemea-nors"): joined;
  //   6. else kept.
  // Only in a book that shows such hyphens: at least five hyphens joined whose second half is no word of the book, and
  // three tenths of the hyphens inside its lines. A book that only prints compounds keeps every one. A hyphen in a word of three
  // parts or more ("son-in-law"), before a capital or a figure, or in an address, is never touched.
  const INLINE_HYPHEN = /(?<![\p{L}\p{N}\-‐\/.@_])(\p{L}+)[-‐](\p{Ll}+)(?![\p{L}\p{N}]|[-‐]\p{L})/gu;
  const WORD_ENDINGS = ['s', 'es', 'd', 'ed', 'ing', 'er', 'ers', 'ly', 'est'];
  // First parts that make compounds before any word ("self-", "mid-", "semi-", "one-"): kept unless rule 1 joins them.
  const COMPOUND_HEAD = /^(?:self|non|mid|semi|half|well|ill|all|ex|quasi|pseudo|anti|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred)$/;
  const BARE_ENDING = /^(?:ing|ings|ed|er|ers|est|ly|ness|less|ment|ments|ful|ity|ism|ist|ous|ive)$/;
  function staleHyphens(texts, breaks = enBreaks) {
    const words = new Map(), pairs = new Set();
    let broken = false;
    for (const text of texts) {
      // A word broken at a line's end is no two words: neither "under-" nor the next line's "standing" counts.
      const tokens = String(text).split(/\s+/).filter(Boolean);
      tokens.forEach((raw, i) => {
        if ((i === 0 && broken) || /[-‐]$/.test(raw)) return;
        const token = raw.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '').toLowerCase();
        if (/^\p{L}+$/u.test(token)) words.set(token, (words.get(token) || 0) + 1);
      });
      broken = /\p{L}[-‐]$/u.test(String(text).trim());
      for (const m of String(text).matchAll(INLINE_HYPHEN)) pairs.add(m[1].toLowerCase() + '-' + m[2]);
    }
    const isWord = w => {
      if (words.has(w)) return true;
      for (const end of WORD_ENDINGS) {
        if (!w.endsWith(end) || w.length - end.length < 3) continue;
        const stem = w.slice(0, -end.length);
        if (words.has(stem) || words.has(stem + 'e') || (stem.length >= 4 && stem.at(-1) === stem.at(-2) && words.has(stem.slice(0, -1)))) return true;
      }
      return false;
    };
    const verdicts = new Map();
    const judge = (a, b) => {
      const first = a.toLowerCase(), key = first + '-' + b;
      if (verdicts.has(key)) return verdicts.get(key);
      const joined = first + b, wordA = isWord(first), wordB = isWord(b);
      const compound = WORD_ENDINGS.some(end => b.length > end.length && b.endsWith(end) && pairs.has(first + '-' + b.slice(0, -end.length)) && !judge(a, b.slice(0, -end.length)).join);
      let join = false;
      if (words.has(joined)) join = true;
      else if (wordA && BARE_ENDING.test(b)) join = true;
      else if (wordB || compound || COMPOUND_HEAD.test(first) || (wordA && first.length >= 4 && b.length >= 4)) join = false;
      else if (typeof breaks === 'function' && (breaks(joined) || []).includes(a.length)) join = true;
      else if (!wordA && joined.length >= 6) join = true;
      const verdict = { join, sure: join && !wordB };
      verdicts.set(key, verdict);
      return verdict;
    };
    let all = 0, stale = 0;
    for (const text of texts) for (const m of String(text).matchAll(INLINE_HYPHEN)) { all++; if (judge(m[1], m[2]).sure) stale++ }
    const on = stale >= 5 && stale >= all * 0.3;
    return { on, found: all, stale, judge: (a, b) => judge(a, b).join, fix: text => on ? String(text).replace(INLINE_HYPHEN, (m, a, b) => judge(a, b).join ? a + b : m) : text };
  }

  /* ---------- A contents of numbered labels (converter 11) ---------- */
  // A contents that lists "Part One" and "Chapter 1", "Chapter 2" … without page numbers (an e-book's): the scan reads
  // its numbers as pages ("Chapter" on pages 1, 2, 3 …). The book's structure is the contents' order instead: each part,
  // chapter and other entry ("Prologue", "About the e-Book") starts at the first line after the contents that prints it
  // alone, at the top of a page or as a heading; an entry not found so is passed over. Used when it lists three chapters
  // or more numbered one after another through the book, and four fifths of them are found. Returns { pages, entries,
  // drop } or null.
  const NUMBER_WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen',
    'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const NUMBER_TENS = ['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  function labelNumber(word) {
    const w = String(word).toLowerCase().replace(/\s+/g, '-');
    if (/^\d{1,3}$/.test(w)) return Number(w);
    if (/^[ivxlc]{1,7}$/.test(w)) return romanNumber(w);
    const unit = NUMBER_WORDS.indexOf(w);
    if (unit >= 0) return unit + 1;
    const [tens, ones] = w.split('-'), t = NUMBER_TENS.indexOf(tens);
    if (t < 0) return null;
    if (!ones) return (t + 2) * 10;
    const o = NUMBER_WORDS.indexOf(ones);
    return o >= 0 && o < 9 ? (t + 2) * 10 + o + 1 : null;
  }
  const LABEL_LINE = /^(chapter|part|book)\s+([ivxlc]{1,7}|\d{1,3}|[a-z]+(?:[-\s][a-z]+)?)\.?$/i;
  const labelOf = text => {
    const m = LABEL_LINE.exec(String(text).trim());
    const n = m ? labelNumber(m[2]) : null;
    return n ? { unit: m[1].toLowerCase(), n } : null;
  };
  const sentenceCase = text => String(text).trim().toLowerCase().replace(/(^|\s)\p{Ll}/gu, s => s.toUpperCase());
  // The contents is read from its pages' own rows (pages[n - 1].rows): an entry at a page's top or foot that a chapter's
  // heading repeats would be taken for a running head among the lines (doc: the pages as fromPages has them).
  function labelContents(lines, doc) {
    const pageCount = doc.length, edge = Math.max(12, pageCount * 0.1), byPage = new Map();
    for (const p of doc) if (p.n <= edge + 4) byPage.set(p.n, p.rows.filter(r => String(r.text).trim()));
    const heading = l => /^(?:table of )?contents$/i.test(l.text.trim());
    const first = [...byPage.keys()].sort((a, b) => a - b).find(n => n <= edge && byPage.get(n).slice(0, 3).some(heading));
    if (!first) return null;
    // The pages after it whose lines are mostly labels; a last page of one or two lines when it lists the chapters that
    // come next (and perhaps an "Epilogue"): a part's title page, "PART ONE" alone, is none.
    const contents = new Set([first]);
    let lastChapter = 0;
    const chaptersOn = on => on.map(l => labelOf(l.text)).filter(x => x?.unit === 'chapter');
    for (const x of chaptersOn(byPage.get(first))) lastChapter = x.n;
    for (let n = first + 1; byPage.has(n); n++) {
      const on = byPage.get(n), labels = on.filter(l => labelOf(l.text)).length, more = chaptersOn(on);
      const next = more.length > 0 && more.every((x, i) => x.n === lastChapter + 1 + i) && on.every(l => labelOf(l.text)?.unit === 'chapter' || (!labelOf(l.text) && l.words <= 10));
      if (!on.length || (on.length < 3 ? !next : labels < on.length * 0.6)) break;
      contents.add(n);
      if (more.length) lastChapter = more.at(-1).n;
    }
    // Its entries in order: labels, and other titles ("Prologue", "About the e-Book") of at most ten words.
    const listed = [];
    // On the first page, only the lines after its heading (a title or running head above "Contents" is no entry).
    const firstRows = byPage.get(first), after = firstRows.slice(firstRows.findIndex(heading) + 1);
    for (const l of [...after, ...[...contents].filter(n => n !== first).flatMap(n => byPage.get(n))]) {
      const text = l.text.trim(), label = labelOf(text);
      if (heading(l)) continue;
      if (label) listed.push({ ...label, text });
      else if (l.words <= 10 && /\p{L}/u.test(text) && !/\d$/.test(text)) listed.push({ unit: 'title', n: 0, text });
    }
    const chapters = listed.filter(x => x.unit === 'chapter');
    if (chapters.length < 3) return null;
    // Chapters count up by one through the book: numbers that start again in each part would give two chapters one title.
    for (let i = 1; i < chapters.length; i++) if (chapters[i].n !== chapters[i - 1].n + 1) return null;
    const last = Math.max(...contents), from = lines.findIndex(l => l.n > last);
    if (from < 0) return null;
    const atTop = k => { let i = 0; for (let j = k - 1; j >= 0 && lines[j].n === lines[k].n; j--) if (lines[j].kind !== 'figure') i++; return i < 3 };
    const found = [];
    let at = from;
    for (const x of listed) {
      for (let k = at; k < lines.length; k++) {
        const l = lines[k];
        if (!(l.kind === 'heading' || atTop(k))) continue;
        if (x.unit === 'title' ? !(l.words <= 10 && norm(l.text) === norm(x.text)) : !((y => y && y.unit === x.unit && y.n === x.n)(l.words <= 3 && labelOf(l.text)))) continue;
        found.push({ ...x, k, text: l.text.trim() });
        at = k + 1;
        break;
      }
    }
    if (found.filter(x => x.unit === 'chapter').length < chapters.length * 0.8) return null;
    // A part's label line is no line of the text: it stands above its first chapter's heading (`dividers`), with what its
    // page prints under it ("The Valley") when that page holds nothing else, under 40 words.
    const entries = [], drop = new Set();
    let pending = [];
    found.forEach((x, i) => {
      if (x.unit === 'part' || x.unit === 'book') {
        const l = lines[x.k], next = found[i + 1], divider = { title: sentenceCase(x.text) };
        drop.add(l);
        if (!next || lines[next.k].n !== l.n) {
          const under = lines.filter((m, j) => j > x.k && m.n === l.n && m.kind !== 'figure');
          if (under.length && under.reduce((t, m) => t + m.words, 0) < 40) { divider.lines = under.map(m => m.text.trim()); for (const m of under) drop.add(m) }
        }
        pending.push(divider);
        return;
      }
      // A chapter is "Chapter 4" however its label is printed ("CHAPTER IV", "Chapter Four"); `printed` is the line its page
      // prints, which splitChapters takes for its title.
      const label = x.unit === 'title' ? (x.text === x.text.toUpperCase() ? sentenceCase(x.text) : x.text) : `Chapter ${x.n}`;
      entries.push({ id: 'c' + entries.length, kind: 'chapter', label, printed: x.text, page: lines[x.k].n, parent: null, ...(pending.length ? { dividers: pending } : {}) });
      pending = [];
    });
    return { pages: contents, entries, drop };
  }

  /* ---------- Before the first chapter (converter 11) ---------- */
  // A dedication before the first chapter, on a page of its own ("To Ann", "For my mother", "Dedicated to …" on a page
  // of at most 120 words; a letter opening "Dear Marta," in its first three lines, of at most 250), is a section of its
  // own named "Dedication", which the reader heads without a number (editions/own.ts), never a chapter of the book with
  // an initial. Its short lines without a sentence's end (a name, "Dear Marta,", the signature) are lines, which no
  // initial draws; the rest are its paragraphs (dedicationParagraphs).
  const SALUTATION = /^[Dd]ear\s+\p{Lu}[^,]{0,40},$/u;
  // In capitals or with a capital, never a sentence running on from a page before ("for his patience …").
  const DEDICATION_START = /^(?:To|For|TO|FOR)\s+\S|^(?:[Dd]edicat(?:ed|ion)|DEDICAT(?:ED|ION))\b/;
  // The lines before the first chapter by page: [{ n, lines, dedication }].
  // A page whose first line is the book's title ("TO KILL A MOCKINGBIRD") or set larger than the text is a title page.
  function leadPages(lead, { title = '', size = 0 } = {}) {
    const byPage = new Map(), key = norm(title);
    for (const l of lead) (byPage.get(l.n) || byPage.set(l.n, []).get(l.n)).push(l);
    return [...byPage].map(([n, on]) => {
      const text = on.filter(l => l.kind !== 'figure'), words = text.reduce((t, l) => t + l.words, 0);
      const head = text[0] ? norm(text[0].text) : '', titled = !!head && !!key && (key.startsWith(head) || head.startsWith(key));
      const large = !!text[0] && size > 0 && text[0].size > size * 1.15;
      const dedication = !!text.length && !titled && !large && ((words <= 120 && text[0].words <= 8 && DEDICATION_START.test(text[0].text.trim())) || (words <= 250 && text.slice(0, 3).some(l => SALUTATION.test(l.text.trim()))));
      return { n, lines: on, dedication };
    });
  }
  // The dedication's paragraphs: [{ text, kind, page }], its lines that stand alone set as lines (no initial draws them).
  function dedicationParagraphs(on, geo, hyphenated, indents, scanned, rules) {
    const alone = l => l.words <= 4 && !TERMINAL.test(l.text.trim());
    const out = [];
    let run = [];
    const flush = () => { if (run.length) out.push(...paragraphsOf(run, geo, hyphenated, indents, scanned, rules).paras.map(p => ({ text: p.text, kind: null, page: p.page }))); run = [] };
    for (const l of on) { if (l.kind === 'figure') continue; if (alone(l)) { flush(); out.push({ text: clean(l.text), kind: 'line', page: l.n }) } else run.push(l) }
    flush();
    return out.filter(p => p.text);
  }


  // Column geometry per page and column: where its lines start and end, its line pitch, a hanging
  // indent (`hang`: a reference list's entries), and its justified blocks set in from the margin.
  function geometry(lines) {
    const by = new Map();
    for (const l of lines) {
      if (l.kind !== 'body') continue;
      const k = l.n + '|' + l.col;
      if (!by.has(k)) by.set(k, []);
      by.get(k).push(l);
    }
    const out = new Map();
    let carry = null;
    for (const [k, list] of by) {
      const gaps = [];
      for (let i = 1; i < list.length; i++) { const g = list[i - 1].y - list[i].y; if (g > 0 && g < list[i].size * 3) gaps.push(g) }
      const left = Math.min(...list.map(l => l.x)), right = Math.max(...list.map(l => l.x2));
      let hang = hangOf(list, left, right);
      // A list running on from the page or column before: its entries at the top belong to it.
      if (carry && (!hang || Math.abs(hang.d - carry) <= 1)) {
        hang ??= { d: carry, lines: new Set() };
        for (const l of list) { if (!(atMargin(l, left) || Math.abs(l.x - left - hang.d) <= 1)) break; if (hang.lines.has(l)) break; hang.lines.add(l) }
      }
      carry = hang && hang.lines.has(list.at(-1)) ? hang.d : null;
      out.set(k, { left, right, pitch: median(gaps) || list[0].size * 1.3, hang, blocks: blocksOf(list, left) });
    }
    return out;
  }
  const atMargin = (l, left) => l.x - left <= l.size * 0.5;
  // A hanging indent: lines at the margin followed by lines set in by the same amount, at least
  // three times, where the line at the margin runs on (not the short last line of a paragraph, as
  // before a book's indented first lines). The lines it holds, from its first entry on: { d, lines }, or null.
  function hangOf(list, left, right) {
    const by = new Map();
    for (let i = 1; i < list.length; i++) {
      const m = list[i - 1], l = list[i];
      if (!atMargin(m, left) || l.x - left <= l.size || l.x - left > l.size * 4) continue;
      const d = Math.round(l.x - left), ends = m.x2 - m.x < (right - left) * 0.8 && TERMINAL.test(m.text);
      const n = by.get(d) || { runs: 0, all: 0, sentences: 0, from: i - 1 };
      n.all++; if (!ends) n.runs++; if (TERMINAL.test(m.text)) n.sentences++;
      by.set(d, n);
    }
    // Paragraphs indented on their first line follow a line ending a sentence, even one set full to a justified
    // column's edge; a list's entries mostly run on from their first line (ResNet, 29 Oct 2026: its indented
    // paragraphs read as a hanging indent, a paragraph a line).
    // The list ends with its last line set in: prose below a bulleted list is no list (Intel SDM, 30 Oct 2026).
    for (const [d, n] of by) {
      if (!(n.runs >= 3 && n.runs >= n.all * 0.67 && n.sentences < n.all * 0.9)) continue;
      let to = list.length - 1;
      while (to > n.from && Math.round(list[to].x - left) !== d) to--;
      return { d, lines: new Set(list.slice(n.from, to + 1)) };
    }
    return null;
  }
  // Justified blocks set in from the margin (an abstract, a long quotation): three lines or more
  // starting at the same place, those before the last ending together. Each line -> its block's right edge.
  function blocksOf(list, left) {
    const out = new Map();
    let run = [];
    const close = () => {
      if (run.length >= 3) {
        const body = run.slice(0, -1), edge = Math.max(...body.map(l => l.x2));
        const flush = body.filter(l => edge - l.x2 <= 2).length;
        if (flush >= 2 && flush >= body.length * 0.7) for (const l of run) out.set(l, edge);
      }
      run = [];
    };
    for (const l of list) {
      if (l.x - left > l.size && run.length && Math.abs(l.x - run[0].x) <= 1) run.push(l);
      else { close(); if (l.x - left > l.size) run.push(l) }
    }
    close();
    return out;
  }

  // Paragraphs of one chapter's lines: [{ text, kind, page, breaks: [[word, page]] }] and its notes.
  // A line cannot end a paragraph on one of these. A comma counts on a born-digital page only: OCR reads full stops as commas
  // (Strauss, Ten Essays: "…something that is," closes a paragraph).
  const UNFINISHED = /(?:^|\s)(?:and|or|of|the|a|an|to|in|with|by|for|from|as|at|on|but|that|which|than|is|was|were|are|his|her|its|their)$/u;
  function paragraphsOf(lines, geo, hyphenated, indents, scanned = lines.some(l => l.ocr), rules = PDF_TEXT_CONVERTER) {
    const paras = [], notes = [];
    let cur = null, prev = null, note = null;
    const waiting = [];
    const flush = () => { if (cur) paras.push(cur); paras.push(...waiting.splice(0)); cur = null; prev = null };
    for (const l of lines) {
      // A figure set inside a paragraph's run (at the top of the next column, "have also" | Figure 1 |
      // "greatly benefited") waits until the paragraph ends (29 Oct 2026).
      if (l.kind === 'figure') { const fig = { text: l.text, kind: null, page: l.n, breaks: [], figure: l.figure }; if (cur && cur.kind !== 'heading' && l.figure?.kind !== 'equation') waiting.push(fig); else { flush(); paras.push(fig) } continue }
      if (l.kind === 'line' || l.kind === 'byline') { flush(); paras.push({ text: l.text, kind: l.kind, page: l.n, breaks: [] }); continue }
      if (l.kind === 'foot') {
        if (!note || FOOTNOTE_MARK.test(l.text) || l.noteStart || l.n !== note.last.n) { if (note) notes.push(note); note = { text: l.text, page: l.n, breaks: [], last: l } }
        else { note.text = joinLine(note.text, l.text, hyphenated); note.last = l }
        continue;
      }
      if (l.kind === 'heading') {
        if (cur?.kind === 'heading' && prev && prev.n === l.n && prev.y - l.y < l.size * 1.8 && Math.abs(prev.size - l.size) < 0.6) { cur.text = joinLine(cur.text, l.text, hyphenated); prev = l; continue }
        flush();
        cur = { text: l.text, kind: 'heading', page: l.n, breaks: [] }; prev = l;
        continue;
      }
      const g = geo.get(l.n + '|' + l.col) || { left: l.x, right: l.x2, pitch: l.size * 1.3 };
      const indented = l.x - g.left > l.size * 1.0;
      let fresh = !cur || cur.kind === 'heading';
      if (!fresh) {
        if (prev.n === l.n && prev.col === l.col) {
          const pg = geo.get(prev.n + '|' + prev.col) || g;
          // In a justified block set in from the margin (an abstract), a line is short against the block.
          const edge = g.blocks.get(l) !== undefined && g.blocks.get(l) === g.blocks.get(prev) ? g.blocks.get(l) : null;
          const short = edge != null ? prev.x2 < edge - (edge - prev.x) * 0.2 : prev.x2 - prev.x < (pg.right - pg.left) * 0.8;
          const gap = prev.y - l.y > g.pitch * 1.5, ends = short && TERMINAL.test(prev.text);
          // Set in further than the line before: a first line, a display, a quotation.
          // On a scan the lines beside a drop cap step in by its width, the first by a little less ("IR HENRY BASKERVILLE and" |
          // "Dr. Mortimer were ready"; Hound): a line stepping in from one already set in runs on.
          const stepIn = l.x - prev.x > l.size * 1.0 && !(scanned && prev.x - g.left > prev.size);
          if (g.hang?.lines.has(l)) fresh = gap || atMargin(l, g.left) || l.x - (g.left + g.hang.d) > l.size;
          else if (edge != null) fresh = gap || stepIn || ends;
          // On a scan a line set in after one set in that runs on (the lines beside a drop cap) is the same paragraph.
          else fresh = gap || (indented && !(scanned && prev.x - g.left > prev.size && l.x >= prev.x - l.size * 0.5 && !TERMINAL.test(prev.text) && prev.x2 - prev.x >= (pg.right - pg.left) * 0.5)) || stepIn || ends;
        } else {
          // Onto the next column or page.
          const runsOn = /^\p{Ll}/u.test(l.text) || !TERMINAL.test(prev.text);
          const pg = geo.get(prev.n + '|' + prev.col) || g;
          const full = prev.x2 - prev.x >= (pg.right - pg.left) * 0.8;
          // In a reference list, an entry starts at the margin; its indented lines run on.
          fresh = g.hang?.lines.has(l) ? atMargin(l, g.left) : !(runsOn || (indents && full && !indented));
        }
      }
      // A line starting in lower case after one that does not end a sentence, or ends in a broken word, runs
      // on: OCR jitters the left margin and sets a hyphen's second half in from it ("re-" | "gards", 30 Oct
      // 2026 corpus). On a born-digital page only after a full line, so table cells and code stay apart; never
      // after a dot leader, which ends a form field or a contents entry ("box 1 ..... 1a" | "b Household").
      const unfinished = rules >= 10 && prev && (UNFINISHED.test(prev.text) || (!scanned && /\p{L},$/u.test(prev.text)));
      if (fresh && cur && cur.kind !== 'heading' && prev && (/^\p{Ll}/u.test(l.text) || (unfinished && /^[“‘"']?\p{Lu}\p{L}/u.test(l.text) && Math.abs(l.size - prev.size) < 0.6)) && !/\.{4,}/.test(prev.text)
        && (!TERMINAL.test(prev.text) || /\p{L}-$/u.test(prev.text))) {
        const pg = geo.get(prev.n + '|' + prev.col) || g;
        const fullPrev = prev.x2 - prev.x >= (pg.right - pg.left) * 0.8 && prev.words >= 5;
        const tooFar = prev.n === l.n && prev.col === l.col && prev.y - l.y > g.pitch * 2.2;
        if (((scanned && /^\p{Ll}/u.test(l.text)) || fullPrev) && !tooFar) fresh = false;
      }
      // A line opening with a bullet is a list item of its own ("• Pentium® processors" | "• P6 family processors").
      if (!fresh && cur && cur.kind !== 'heading' && /^[•▪◦‣●■□–]\s/u.test(l.text) && /^[•▪◦‣●■□–]\s/u.test(cur.text)) fresh = true;
      if (l.citation) fresh = true;
      if (fresh) {
        flush();
        cur = { text: l.text, kind: null, page: l.n, breaks: [], inset: scanned && l.x - g.left > l.size * 1.5 };
        // Where a drop cap would stand: from the margin to the set-in lines, from above the first to below the last of them.
        if (cur.inset) cur.cap = { n: l.n, x0: g.left - l.size * 0.4, x1: l.x - l.size * 0.15, top: l.y + l.size * 1.6, bottom: l.y - l.size * 0.4, size: l.size };
        prev = l; continue;
      }
      if (l.n !== prev.n) cur.breaks.push([wordCount(clean(cur.text)), l.n]);
      cur.text = joinLine(cur.text, l.text, hyphenated, scanned);
      // A drop cap's paragraph: its first lines set in from the margin, the rest at it (restoreDropCaps).
      if (cur.inset && atMargin(l, g.left)) cur.margin = true;
      else if (cur.cap && !cur.margin && l.n === cur.cap.n && l.x - g.left > l.size * 1.5) cur.cap.bottom = Math.min(cur.cap.bottom, l.y - l.size * 0.4);
      prev = l;
    }
    flush();
    if (note) notes.push(note);
    // OCR's "1" for "!" closing a paragraph ("Good heavens 1").
    const done = p => ({ text: clean(scanned && !p.kind ? p.text.replace(/(\p{Ll}) (1|(?<=\p{L}{3} )[lV])$/u, (m, w, mark) => COUNTED.test(p.text.slice(0, -2)) ? m : w + MARK[mark]) : p.text), kind: p.kind, page: p.page, breaks: p.breaks, ...(p.figure ? { figure: p.figure } : {}), ...(p.inset && p.margin ? { dropCap: true, cap: p.cap } : {}) });
    return { paras: paras.map(done).filter(p => p.text), notes: notes.map(done).filter(p => p.text) };
  }

  /* ---------- Chapters ---------- */
  // The scan's entries that start chapters: leaves (a part with chapters under it is not one), by page.
  function chapterEntries(scan) {
    const entries = (scan?.entries || []).filter(e => e && typeof e.label === 'string' && Number.isInteger(e.page));
    return entries.filter(e => e.kind !== 'part' || !entries.some(c => c.parent === e.id)).sort((a, b) => a.page - b.page);
  }
  // Where each chapter starts in the lines: at its title on its page (the title lines are the
  // chapter's title, not its text), else at the page's first line.
  // A title's letters and figures, its label's numeral as a number: "CHAPTER IV." and "Chapter 4" (the house style
  // a scan's entries are shown in, pdfEdition.ts houseStyledScan) are one title.
  const LABEL_WORD = /\b(chapter|chap|book|part|act|canto|stave)\.?\s+([ivxlc]{1,7})\b/gi;
  const romanNumber = r => { const v = { i: 1, v: 5, x: 10, l: 50, c: 100 }; let t = 0, prev = 0; for (const ch of r.toLowerCase().split('').reverse()) { const n = v[ch] || 0; t += n < prev ? -n : n; prev = Math.max(prev, n) } return t };
  const canon = t => norm(String(t || '').replace(LABEL_WORD, (m, w, r) => `${w} ${romanNumber(r)}`));
  // A short label the scan misread ("CHABTEB VI." for the entry "Chapter 6"): its number and its look agree.
  function sameLabel(text, label) {
    const a = /^\s*(\S{4,9})\s+([IVXLCHUnmi]{1,7}|\d{1,3})[.,]?\s*$/.exec(String(text)), b = /^\s*(chapter|chap\.?)\s+([IVXLC]{1,7}|\d{1,3})\.?\s*$/i.exec(String(label));
    if (!a || !b) return false;
    // As OCR misreads numerals: "L" for I, "in" for III.
    const num = x => /^\d+$/.test(x) ? Number(x) : romanNumber(x.replace(/[Ll1|]/g, 'I').replace(/[HUn]/g, 'II').replace(/m/g, 'III').replace(/i/g, 'I'));
    return num(a[2]) === num(b[2]) && /^c/i.test(a[1]) && [...'hapter'].filter(c => a[1].toLowerCase().includes(c)).length >= 3;
  }
  // Whether a line is an entry's title as its page prints it: the same letters and figures, the label's numeral as a number
  // ("1 — The River Bank" | "THE RIVER BANK"), a misread label ("CHABTEB VI."), or on a scan nearly the same letters
  // ("Baskeryille" | "BASKERVILLE", 31 Oct 2026).
  const LABEL_ONLY = /^(?:chapter|chap\.?|book|part|act|stave|canto)[\s.:,]+[IVXLCJl\d]{1,7}[.:,]?$/i;
  function titleOf(label) {
    const want = canon(label), named = canon(String(label).replace(/^\s*(?:\d{1,3}|[IVXLC]{1,7})\s*(?:[.—–:-]\s*)/i, ''));
    return { want, named };
  }
  // whole: the text is two lines joined, so only the whole title counts (a paragraph's last line before a heading is not its title).
  function matchesTitle(text, label, { want, named }, scanned, whole = false) {
    const one = canon(text);
    if (!one || !want) return false;
    if (want === one || (named.length >= 4 && named !== want && named === one)) return true;
    if (!whole && (sameLabel(text, label) || (want.endsWith(one) && one.length >= 4 && want.length - one.length <= 4) || (one.endsWith(want) && want.length >= 4))) return true;
    const alike = (a, b) => a.length >= 6 && b.length >= 6 && Math.abs(a.length - b.length) <= 3 && S().likeness(a, b) >= (a.length >= 12 && b.length >= 12 ? 0.72 : 0.8);
    return scanned && (alike(one, want) || (named.length >= 6 && alike(one, named)));
  }
  function splitChapters(lines, scan, pageCount, scanned = lines.some(l => l.ocr)) {
    const entries = chapterEntries(scan);
    const out = [];
    if (!entries.length) {
      const title = scan?.title || '';
      for (let from = 1; from <= pageCount; from += CHAPTER_PAGES) {
        const to = Math.min(pageCount, from + CHAPTER_PAGES - 1);
        out.push({ title: pageCount <= CHAPTER_PAGES && title ? title : `Pages ${from}–${to}`, lines: lines.filter(l => l.n >= from && l.n <= to) });
      }
      return out;
    }
    const starts = [];
    let at = 0;
    for (const e of entries) {
      let i = lines.findIndex((l, k) => k >= at && l.n >= e.page);
      if (i < 0) i = lines.length;
      const title = titleOf(e.label), { want, named } = title;
      const skip = new Set();
      // The title as printed on its page (over one or two lines): a heading first, else any line.
      const from = i;
      find: for (const headingOnly of [true, false]) {
        // A heading anywhere on its page (a two-column page's second column starts past line 40: ResNet's
        // "2. Related Work", 29 Oct 2026); any other line only near the top.
        for (let k = from; k < lines.length && lines[k].n === e.page && (headingOnly || k < from + 40); k++) {
          if (headingOnly && lines[k].kind !== 'heading') continue;
          const one = canon(lines[k].text), two = k + 1 < lines.length && lines[k + 1].n === e.page ? one + canon(lines[k + 1].text) : one;
          if (!one || !want) continue;
          if (matchesTitle(lines[k].text, e.label, title, scanned) || (e.printed && lines[k].text.trim() === e.printed)) { i = k; skip.add(k); break find }
          if (want === two || (two !== one && matchesTitle(lines[k].text + ' ' + lines[k + 1].text, e.label, title, scanned, true))) { i = k; skip.add(k); skip.add(k + 1); break find }
        }
      }
      // The chapter's label line just above its title ("CHAPTER IV" | "SIR HENRY BASKERVILLE") is the title's too: the reader's
      // house style numbers the title itself (31 Oct 2026).
      if (skip.size) for (let k = Math.max(from, i - 2); k < i; k++) if (lines[k].n === e.page && lines[k].words <= 3 && LABEL_ONLY.test(lines[k].text.trim().replace(/,$/, '.'))) skip.add(k);
      // A label line opening the chapter whose title was not found on the page is the title's stand-in, not its first words.
      if (!skip.size && i < lines.length && lines[i].n === e.page && lines[i].words <= 3 && LABEL_ONLY.test(lines[i].text.trim().replace(/,$/, '.'))) skip.add(i);
      // On a scan whose title could not be matched (hand lettering OCR read as marks: Oz's "CKb^pter" | "TKe Cyclorve"), the
      // heading lines the page opens with are that title, not text.
      if (scanned && !skip.size) for (let k = i; k < Math.min(lines.length, i + 4) && lines[k].n === e.page && lines[k].words <= 12 && (lines[k].kind === 'heading' || (lines[k].words <= 3 && !/\p{Ll}/u.test(lines[k].text))); k++) if (lines[k].kind === 'heading') skip.add(k);
      // The title printed again on the chapter's first pages (a half-title, then its opening page) is the title too.
      for (let k = i + 1; scanned && k < lines.length && lines[k].n <= e.page + 3; k++) {
        const t = canon(lines[k].text);
        if (lines[k].words <= 12 && t.length >= 4 && (t === want || t === named)) skip.add(k);
      }
      // On a scan the chapter starts at its label line just above the title, so the chapter before does not end on it
      // ("CHAPTER II" closing chapter I of The Hound of the Baskervilles, 31 Oct 2026 corpus).
      if (scanned && skip.size) { const label = Math.min(...skip); if (label < i && label >= i - 2) i = label }
      starts.push({ e, i, skip });
      at = i;
    }
    // An entry not found on its page (a contents line, "7.6. Algorithms 67") gives way to a later entry found there:
    // the lines above that one's title stay with the chapter before.
    for (let k = starts.length - 2; k >= 0; k--) {
      const s = starts[k], next = starts[k + 1];
      if (!s.skip.size && next.skip.size && next.e.page === s.e.page) s.i = next.i;
    }
    // Text before the first chapter (a preface without an entry) is a chapter under the book's title. On a scan its
    // pages of little text leave it (a title page, a half-title, a library's inscriptions and their pictures: the
    // reader shows the title and author above the text; Three Men in a Boat, 30 Oct 2026 corpus).
    // Whether the book is a scan is the whole book's (a sparse front page is too short for the word-box test).
    const before = lines.slice(0, starts[0].i);
    const wordsOn = new Map();
    for (const l of before) if (l.kind !== 'figure') wordsOn.set(l.n, (wordsOn.get(l.n) || 0) + l.words);
    // A page of prose: two lines or more of six words or more, mostly in lower case (a bookplate's capitals are none).
    const proseLines = new Map();
    for (const l of before) {
      const letters = (l.text.match(/\p{L}/gu) || []).length, lower = (l.text.match(/\p{Ll}/gu) || []).length;
      if (l.kind !== 'figure' && l.words >= 6 && lower >= letters * 0.6) proseLines.set(l.n, (proseLines.get(l.n) || 0) + 1);
    }
    const prose = new Set([...proseLines].filter(([, k]) => k >= 2).map(([n]) => n));
    const leadLines = scanned ? before.filter(l => (wordsOn.get(l.n) || 0) >= 40 && prose.has(l.n)) : before;
    const lead = leadLines.filter(l => l.kind === 'body');
    if (lead.length && lead.reduce((n, l) => n + l.words, 0) >= 20) out.push({ title: scan.title || '', lines: leadLines, lead: true });
    // All the lines before the first chapter, whatever was kept of them (converter 11 looks for a dedication there).
    out.before = before;
    starts.forEach((s, k) => {
      const end = k + 1 < starts.length ? starts[k + 1].i : lines.length;
      out.push({ title: s.e.label, entry: s.e, lines: lines.slice(s.i, end).filter((l, j) => !s.skip.has(s.i + j)) });
    });
    return out;
  }

  /* ---------- A drop cap read from the page ---------- */
  // Where the device can draw the page (convert's options.pixels), the picture beside a drop-cap paragraph's first lines is
  // matched against the capitals A–Z of ten book faces (Liberation Serif, FreeSerif, DejaVu Serif, Charter and Caladea,
  // regular and bold), each drawn in a 12 × 12 box: its shape and its width against its height. A plain capital reads at once ("W" for
  // "E spent two very pleasant days" in Three Men in a Boat, "M" for "R. SHERLOCK HOLMES"); an ornamented one (Pride and
  // Prejudice's) matches no face well and is left to the book's words (31 Oct 2026 corpus).
  // Per face and letter: one byte of width to height (× 50), then 144 cells of ink, 0–9, two to a byte.
  const CAP_FACES = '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';
  const CAP_GRID = 12;
  let capTemplates = null;
  function capFaces() {
    if (capTemplates) return capTemplates;
    const raw = typeof atob === 'function' ? atob(CAP_FACES) : Buffer.from(CAP_FACES, 'base64').toString('binary');
    const size = 1 + CAP_GRID * CAP_GRID / 2, out = [];
    for (let at = 0, k = 0; at + size <= raw.length; at += size, k++) {
      const cells = new Float64Array(CAP_GRID * CAP_GRID);
      for (let i = 0; i < CAP_GRID * CAP_GRID / 2; i++) { const b = raw.charCodeAt(at + 1 + i); cells[2 * i] = b >> 4; cells[2 * i + 1] = b & 15 }
      out.push({ letter: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[k % 26], aspect: raw.charCodeAt(at) / 50, cells });
    }
    return (capTemplates = out);
  }
  const correlation = (a, b) => {
    let ma = 0, mb = 0;
    for (let i = 0; i < a.length; i++) { ma += a[i]; mb += b[i] }
    ma /= a.length; mb /= b.length;
    let n = 0, da = 0, db = 0;
    for (let i = 0; i < a.length; i++) { n += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2 }
    return n / Math.sqrt(da * db || 1);
  };
  // image: { width, height, data } in grey (0 black–255 white, one byte a pixel); size: a text line's size in its pixels.
  // -> { letter, score, next } (next: the second letter's score), or null where no shape a line and a half tall stands.
  function readCap(image, size) {
    const { width: w, height: h, data: d } = image;
    if (!w || !h || d.length < w * h) return null;
    // Ink: darker than Otsu's threshold between paper and print.
    const hist = new Array(256).fill(0);
    for (let i = 0; i < w * h; i++) hist[d[i]]++;
    let sum = 0;
    for (let t = 0; t < 256; t++) sum += t * hist[t];
    let sB = 0, wB = 0, best = 0, th = 128;
    for (let t = 0; t < 256; t++) {
      wB += hist[t]; if (!wB) continue;
      const wF = w * h - wB; if (!wF) break;
      sB += t * hist[t];
      const v = wB * wF * (sB / wB - (sum - sB) / wF) ** 2;
      if (v > best) { best = v; th = t }
    }
    const ink = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) ink[i] = d[i] <= th ? 1 : 0;
    // The capital: the largest shape at least a line and a half tall, with the specks inside its box.
    const label = new Int32Array(w * h).fill(-1), shapes = [];
    for (let i = 0; i < w * h; i++) {
      if (!ink[i] || label[i] >= 0) continue;
      const stack = [i], s = { x0: w, y0: h, x1: -1, y1: -1, n: 0 };
      label[i] = shapes.length;
      while (stack.length) {
        const j = stack.pop(), x = j % w, y = (j / w) | 0;
        s.n++; if (x < s.x0) s.x0 = x; if (x > s.x1) s.x1 = x; if (y < s.y0) s.y0 = y; if (y > s.y1) s.y1 = y;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const X = x + dx, Y = y + dy;
          if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
          const q = Y * w + X;
          if (ink[q] && label[q] < 0) { label[q] = shapes.length; stack.push(q) }
        }
      }
      shapes.push(s);
    }
    const tall = shapes.filter(s => s.y1 - s.y0 + 1 >= size * 1.4).sort((a, b) => b.n - a.n)[0];
    if (!tall) return null;
    const box = { ...tall };
    for (const s of shapes) if (s !== tall && s.x0 >= box.x0 - 2 && s.x1 <= box.x1 + 2 && s.y0 >= box.y0 - 2 && s.y1 <= box.y1 + 2) {
      box.x0 = Math.min(box.x0, s.x0); box.x1 = Math.max(box.x1, s.x1); box.y0 = Math.min(box.y0, s.y0); box.y1 = Math.max(box.y1, s.y1);
    }
    const bw = box.x1 - box.x0 + 1, bh = box.y1 - box.y0 + 1, m = Math.max(bw, bh), step = m / CAP_GRID, ox = (m - bw) / 2, oy = (m - bh) / 2;
    const cells = new Float64Array(CAP_GRID * CAP_GRID);
    for (let j = 0; j < CAP_GRID; j++) for (let i = 0; i < CAP_GRID; i++) {
      let on = 0, all = 0;
      const ya = Math.floor(j * step), yb = Math.max(ya + 1, Math.floor((j + 1) * step)), xa = Math.floor(i * step), xb = Math.max(xa + 1, Math.floor((i + 1) * step));
      for (let y = ya; y < yb; y++) for (let x = xa; x < xb; x++) {
        const X = Math.round(box.x0 - ox + x), Y = Math.round(box.y0 - oy + y);
        all++;
        if (X >= box.x0 && X <= box.x1 && Y >= box.y0 && Y <= box.y1 && ink[Y * w + X]) on++;
      }
      cells[j * CAP_GRID + i] = 9 * on / Math.max(1, all);
    }
    const aspect = bw / bh, score = new Map();
    for (const t of capFaces()) {
      const v = correlation(cells, t.cells) - 0.5 * Math.abs(Math.log(aspect / t.aspect));
      if (!score.has(t.letter) || v > score.get(t.letter)) score.set(t.letter, v);
    }
    const ranked = [...score].sort((a, b) => b[1] - a[1]);
    return { letter: ranked[0][0], score: ranked[0][1], next: ranked[1][1] };
  }
  // A capital read clearly: like one face's letter, and plainly more than like any other letter.
  const clearCap = r => !!r && r.score >= 0.75 && r.score - r.next >= 0.25;
  const capKey = cap => cap.n + '|' + Math.round(cap.x0) + '|' + Math.round(cap.top);

  // A scan's drop cap is a picture the OCR does not read: a chapter's first paragraph opens on capitals that are
  // no word ("HEN we discussed", "R. SHERLOCK HOLMES"), maybe after a stray mark ("‘HEN"). The letter that makes
  // the book's word four times more common than the capitals as they stand goes back (Pride and Prejudice,
  // Three Men in a Boat, 30 Oct 2026 corpus). A short line ("ACT I.") or a roman number is left alone.
  // The paragraph is a chapter's first two, the first after a heading inside it ("PREFACE," | "HE chief beauty"), or one
  // whose first lines are set in from the margin and the rest at it (the drop cap's room; a synopsis may come before it:
  // Three Men in a Boat). The letter is the one making the commonest word read with the word after ("SO far", not "TO far"),
  // or where the pairs are silent, the commonest word; a word in its own right ("HE") is left when no pair tells.
  // The marks OCR made of the picture before the capitals ("'[7^ ROM this point") go with it.
  // letters: the capitals read from the page (readCap), by capKey; asks: where a capital could be read, for convert to draw.
  // A capital read clearly picks the letter among those the book's words allow; and where the drop cap took the whole first
  // word ("is a truth universally acknowledged" under an "I"; "no objection was made" under an "A"), the word the book most
  // often reads before the first word left, beginning with that letter, goes back.
  function restoreDropCaps(paras, vocab, pairs = new Map(), letters = null, asks = null, rules = PDF_TEXT_CONVERTER) {
    for (let k = 0, seen = 0; k < paras.length; k++) {
      const p = paras[k];
      if (p.kind === 'heading' || p.kind === 'line' || p.figure) continue;
      const prev = paras[k - 1], headed = prev && (prev.kind === 'heading' || (wordCount(prev.text) <= 3 && !/\p{Ll}/u.test(prev.text)));
      if (seen++ >= 4 && !headed && !p.dropCap) continue;
      // The initial read as a letter of its own ("S O, on the following evening"): one word with the capitals after it.
      p.text = p.text.replace(/^([^\p{L}]*)([A-Z]) ([A-Z]{1,11})(?=[.,;:'’]?\s)/u, (m0, junk, a, b) => (vocab.get((a + b).toLowerCase()) || 0) >= 3 ? junk + a + b : m0);
      const m = /^([^\p{L}]*)(?:[a-z](?=[A-Z]{2}))?([A-Z]{1,12})((?:['’]S)?[.,;:'’]?)(\s+)(\p{L}+)?/u.exec(p.text);
      // A capital is drawn and read only at a chapter's opening (after a synopsis too: Three Men in a Boat's runs over a few
      // paragraphs), and only where it would tell: the text opens in lower case, or on capitals a letter in front of would make
      // a word of the book's (each drawing costs a phone a page drawn).
      const opening = headed || seen <= 2 || (p.dropCap && seen <= 8);
      const lower = /^\p{Ll}/u.test(p.text), tells = lower || (!!m && [...'abcdefghijklmnopqrstuvwxyz'].some(L => (vocab.get(L + m[2].toLowerCase()) || 0) >= 2));
      const read = opening && tells && p.cap && letters ? letters.get(capKey(p.cap)) : null, clear = clearCap(read) ? read.letter : null;
      if (opening && tells && p.cap && asks) asks.push({ key: capKey(p.cap), ...p.cap });
      if (clear && lower) {
        const first = (/^\p{L}+/u.exec(p.text) || [''])[0].toLowerCase();
        // A visible initial and the OCR suffix may already make the word.
        // Prefer that reading when both the word and its continuation recur.
        const joined = clear.toLowerCase() + first;
        const next = p.text.toLowerCase().match(/^\p{L}+\s+(\p{L}+)/u)?.[1];
        if (rules >= 9 && (vocab.get(joined) || 0) >= 3 &&
          ((pairs.get(joined + ' ' + next) || 0) >= 2 || (vocab.get(joined) || 0) > 3 * (vocab.get(first) || 0))) {
          p.text = clear + p.text;
          continue;
        }
        let word = null, most = 2, uses = 0;
        for (const [pair, n] of pairs) {
          const [a, b] = pair.split(' ');
          if (b !== first || a[0] !== clear.toLowerCase() || n < most || (n === most && (vocab.get(a) || 0) <= uses)) continue;
          word = a; most = n; uses = vocab.get(a) || 0;
        }
        if (word) {
          paras[k] = { ...p, text: clear + word.slice(1) + ' ' + p.text, breaks: (p.breaks || []).map(([w, n]) => [w + 1, n]) };
          continue;
        }
      }
      if (m) m[1] = m[1].replace(/[^"“‘]/g, ''); // Of the marks, only an opening quotation mark stays.
      if (!m || wordCount(p.text) < 4 || (/^[IVXLC]+$/.test(m[2]) && m[3] === '.') || (/^(?:ACT|SCENE|BOOK|PART|CHAPTER|CANTO|STAVE)$/.test(m[2]) && /^[IVXLC\d]/.test(m[5] || ''))) continue;
      // The capitals as they stand count themselves once, in the words and in the pairs.
      const quote = m[1], x = m[2].toLowerCase(), self = (vocab.get(x) || 1) - 1, next = (m[5] || '').toLowerCase();
      const pairOf = w => next ? pairs.get(w + ' ' + next) || 0 : 0, own = Math.max(0, pairOf(x) - 1);
      let best = null, n = 0, pair = 0;
      for (const L of 'abcdefghijklmnopqrstuvwxyz') {
        const c = vocab.get(L + x) || 0, q = pairOf(L + x);
        if (c >= 3 && (q > pair || (q === pair && c > n))) { n = c; pair = q; best = L }
      }
      // The capital read from the page, where the book uses the word it makes ("W" + "E spent": "WE", not "HE").
      if (clear && (vocab.get(clear.toLowerCase() + x) || 0) >= 2) { best = clear.toLowerCase(); n = Infinity }
      if (best && (n > self * 4 || (pair >= 2 && pair > own * 2))) paras[k] = { ...p, text: quote + best.toUpperCase() + m[2] + m[3] + m[4] + p.text.slice(m.index + m[0].length - (m[5] || '').length) };
    }
  }

  /* ---------- The edition ---------- */
  // pages: [{ n, x0, y0, w, h, rows }] for every page of the document; scan: TinctPdfScan.scan's
  // result (its title, author, language, chapters and textPages). Returns the edition, or null
  // for a document with no text layer.
  // The pages near a book's start that are lists (a printed contents, a list of illustrations, a publisher's list of
  // titles: most lines ending on a number or a leader), on a scan or headed Contents. The reader has its own chapter
  // menu (The Importance of Being Earnest's Methuen lists, 30 Oct 2026 corpus).
  // A publisher's list numbers its titles first ("1 The Mighty Atom" | "2 Jane"), and stands at a scan's end too, where only
  // such a list goes: a book's index, its lines ending on page numbers, is the book's (The Origin of Species).
  function listPages(lines, pageCount, scanned = lines.some(l => l.ocr)) {
    const out = new Set(), edge = Math.max(12, pageCount * 0.1);
    const numbered = l => /^(?:\d{1,3}|\d \d|i ?o)\s+\p{Lu}/u.test(l.text);
    for (const n of new Set(lines.filter(l => l.n <= edge || (scanned && l.n > pageCount - edge)).map(l => l.n))) {
      const on = lines.filter(l => l.n === n && l.kind !== 'figure'), back = n > edge;
      const listed = on.filter(l => (!back && (/(?:\d{1,3}|\b[ivxlc]{1,6})\s*\.?$/i.test(l.text) || /\.{3,}|(?:\.\s){2,}/.test(l.text))) || (scanned && numbered(l))).length;
      if (on.length >= 4 && ((listed >= on.length * 0.4 && scanned) || /^(?:contents|list of (?:illustrations|chapters|plates)|illustrations)\b/i.test(on[0].text))) out.add(n);
    }
    return out;
  }
  // A scan's front matter that is the library's or the scanner's, not the book's: a due-date card ("THE PERSON
  // CHARGING THIS MATERIAL IS RE-"), a scanner's notice, a catalogue stamp; and the pictures of its covers and
  // endpapers, on pages before the one facing the title page (Three Men in a Boat, 30 Oct 2026 corpus).
  const LIBRARY_LINE = /person charging this material|latest date stamped below|to renew,? call|theft, mutilation|this book is due|date due\b|digitized by( the)? internet archive|archive\.org\/details|no known copyright restrictions|the original of this book is in|university library\b.*\bgift of|with funding from/i;
  function frontMatter(lines, pageCount, title, scanned = lines.some(l => l.ocr)) {
    const front = lines.filter(l => l.n <= Math.max(12, pageCount * 0.1));
    if (!scanned) return new Set();
    const out = new Set(), key = norm(title || '').slice(0, 24);
    const titlePage = key.length >= 6 ? front.find(l => l.kind !== 'figure' && norm(l.text).length >= 4 && key.startsWith(norm(l.text).slice(0, 24)))?.n : undefined;
    for (const n of new Set(front.map(l => l.n))) {
      const on = front.filter(l => l.n === n), words = on.filter(l => l.kind !== 'figure').reduce((t, l) => t + l.words, 0);
      const notice = on.filter(l => LIBRARY_LINE.test(l.text));
      if (notice.length && words < 120) for (const l of on) out.add(l);
      else for (const l of notice) out.add(l);
      if (titlePage && n < titlePage - 1) for (const l of on) if (l.kind === 'figure') out.add(l);
    }
    return out;
  }
  function fromPages(pages, scan, letters = null, asks = null, rules = PDF_TEXT_CONVERTER) {
    if (!scan || !(scan.textPages > 0)) return null;
    // Each chapter's title on its page stays a line of text, inside a figure's crop or not.
    const titled = new Map();
    for (const e of chapterEntries(scan)) (titled.get(e.page) || titled.set(e.page, []).get(e.page)).push({ label: e.label, title: titleOf(e.label) });
    const allRows = pages.flatMap(p => p.rows), rawBody = S().bodyOf(allRows), anyScan = !!rawBody && isScan(allRows, rawBody);
    const keep = (p, r) => r.words <= 12 && !edge(p, r) && (titled.get(p.n) || []).some(t => matchesTitle(r.text, t.label, t.title, anyScan));
    const documented = documentLines(pages, scan.title, keep, rules), body = documented.body, scanned = documented.scanned;
    const lists = listPages(documented.lines, pages.length, scanned), junk = frontMatter(documented.lines, pages.length, scan.title, scanned);
    // On a scan, a short line of OCR noise ("S33 t) VS>fyl"): each of its words has a figure or mark inside it and
    // is used nowhere else in the book.
    const used = new Map();
    for (const l of documented.lines) for (const w of l.text.split(/\s+/)) used.set(w, (used.get(w) || 0) + 1);
    const noise = l => scanned && l.kind !== 'line' && l.kind !== 'figure' && l.words <= 4 && l.text.split(/\s+/).filter(Boolean).every(w => /\p{L}/u.test(w) ? /[\d^>|<{}\\]|\p{L}[)(\]]/u.test(w) && used.get(w) === 1 : !/^\d{1,4}$/.test(w));
    // Converter 11: a contents of numbered labels gives the chapters and parts (labelContents), and leaves the text.
    const structure = rules >= 11 ? labelContents(documented.lines.filter(l => !junk.has(l) && !noise(l)), pages) : null;
    const chapterScan = structure ? { ...scan, entries: structure.entries } : scan;
    // Layout labels (5c): a printed contents page's short lines leave the text (the reader has its own contents).
    const contentsCount = new Map();
    for (const l of documented.lines) if (l.label === 'contents') contentsCount.set(l.n, (contentsCount.get(l.n) || 0) + 1);
    const labelledContents = l => l.label === 'contents' && l.words <= 16 && contentsCount.get(l.n) >= 3;
    let lines = documented.lines.filter(l => !lists.has(l.n) && !junk.has(l) && !noise(l) && !labelledContents(l) && !(structure && (structure.pages.has(l.n) || structure.drop.has(l)))).map(l => scanned && /\^| [1lV] /.test(l.text) ? { ...l, text: bang(l.text, true) } : l).filter(l => l.text);
    if (!lines.some(l => l.kind === 'body')) return null;
    // Converter 11: hyphens an earlier layout left inside the lines of an English text (staleHyphens).
    let lineEnd = null;
    if (rules >= 11 && /^en\b/i.test(scan.language || '')) {
      const hyphens = staleHyphens(lines.map(l => l.text));
      if (hyphens.on) lines = lines.map(l => { const text = hyphens.fix(l.text); return text === l.text ? l : { ...l, text } });
      lineEnd = hyphens.judge;
    }
    const hyphenated = hyphenatedWords(lines);
    // Converter 12: hyphens at a line's end in U+2010 and in capitals (joinDash).
    if (rules >= 12) {
      hyphenated.dash = new Set(lines.flatMap(l => [...l.text.matchAll(/\p{L}+[-‐]\p{L}+/gu)].map(m => m[0].toLowerCase().replace('‐', '-'))));
      hyphenated.lineEnd = lineEnd;
    }
    const geo = geometry(lines);
    const bodyLines = lines.filter(l => l.kind === 'body');
    const indents = bodyLines.filter(l => { const g = geo.get(l.n + '|' + l.col); return g && l.x - g.left > l.size }).length >= bodyLines.length * 0.03;
    const titleKey = norm(scan.title), authorKey = norm(scan.author);
    // On a scan, how often each word is used, and each pair of words in a row: a drop cap's lost letter is the one that
    // makes a common word, read with the word after it ("SO far" over "TO far").
    const vocab = new Map(), pairs = new Map();
    if (scanned) for (const l of lines) {
      const words = l.text.toLowerCase().match(/\p{L}+/gu) || [];
      words.forEach((w, i) => { vocab.set(w, (vocab.get(w) || 0) + 1); if (i) { const k = words[i - 1] + ' ' + w; pairs.set(k, (pairs.get(k) || 0) + 1) } });
    }
    const chapters = [];
    let figureCount = 0;
    // Converter 11: a dedication page before the first chapter is a section of its own, "Dedication", beside the text
    // before the first chapter (leadPages), in the order they are printed.
    const parts = splitChapters(lines, chapterScan, pages.length, scanned);
    if (rules >= 11 && parts.before?.length) {
      const pagesBefore = leadPages(parts.before, { title: scan.title, size: body.size }), at = pagesBefore.findIndex(page => page.dedication);
      if (at >= 0) {
        // The text before the first chapter that was kept (parts[0], `lead`), less the dedication's page, on each side of it.
        const lead = parts[0]?.lead ? parts[0] : null, n = pagesBefore[at].n;
        const side = keep => (lead ? lead.lines : []).filter(l => l.n !== n && keep(l.n));
        const enough = list => list.filter(l => l.kind === 'body').reduce((t, l) => t + l.words, 0) >= 20;
        const before = side(p => p < n), after = side(p => p > n);
        const own = { title: 'Dedication', lines: pagesBefore[at].lines, dedication: true };
        // In the order printed; text on both sides stays one part under the book's title, before the dedication.
        const list = enough(before) && enough(after) ? [{ ...lead, lines: [...before, ...after] }, own]
          : enough(before) ? [{ ...lead, lines: before }, own] : enough(after) ? [own, { ...lead, lines: after }] : [own];
        parts.splice(0, lead ? 1 : 0, ...list);
      }
    }
    // The book's own title and byline stand above its first running text (below): not above a dedication.
    let opened = false;
    for (const part of parts) {
      let chapterLines = part.lines;
      if (part.dedication) {
        const items = dedicationParagraphs(chapterLines, geo, hyphenated, indents, scanned, rules);
        if (items.length) chapters.push({ number: chapters.length + 1, title: part.title, paragraphs: items.map(p => p.text), pages: items.map(p => p.page), kinds: items.map(p => p.kind) });
        continue;
      }
      // Before the document's first running text: its own title and byline are the book's, shown above it.
      if (!opened) {
        const first = chapterLines.findIndex(l => l.kind === 'body' && l.words >= 6 && Math.abs(l.size - body.size) <= body.size * 0.05);
        // Text before any chapter (or a document without chapters): the rest of a title block set
        // larger than the text on the first page (a paper's affiliations and date) is the book's
        // too (converter 2). A page measured on it was no page of reading (16 Oct 2026).
        const titleBlock = (l, i) => (part.lead || !chapterEntries(chapterScan).length) && i < first && l.n === lines[0]?.n && l.size > body.size * 1.1;
        chapterLines = chapterLines.filter((l, i) => !titleBlock(l, i) && (i >= first || ![titleKey, authorKey, ...(rules >= 10 && authorKey ? [norm('by ' + scan.author)] : [])].includes(norm(l.text)) || !norm(l.text)));
      }
      // Keep a small affiliation with the byline instead of presenting it as the opening sentence.
      if (rules >= 9 && !opened && authorKey && chapterLines[1]?.kind === 'line' &&
        chapterLines[0].kind === 'body' && chapterLines[0].size < body.size && chapterLines[0].words <= 10 &&
        chapterLines[0].y - chapterLines[1].y > body.size * 3) chapterLines[0] = { ...chapterLines[0], kind: 'byline' };
      const { paras, notes } = paragraphsOf(chapterLines, geo, hyphenated, indents, scanned, rules);
      if (vocab.size) restoreDropCaps(paras, vocab, pairs, letters, asks, rules);
      if (!paras.length && !notes.length) continue;
      const all = notes.length ? [...paras, { text: 'Notes', kind: 'heading', page: notes[0].page, breaks: [] }, ...notes] : paras;
      const chapter = { number: chapters.length + 1, title: part.title || scan.title || `Pages ${all[0].page}`, paragraphs: all.map(p => p.text), pages: all.map(p => p.page) };
      if (all.some(p => p.kind)) chapter.kinds = all.map(p => p.kind || null);
      const pageBreaks = [];
      all.forEach((p, i) => { for (const [word, page] of p.breaks) pageBreaks.push([i, word, page]) });
      if (pageBreaks.length) chapter.pageBreaks = pageBreaks;
      if (notes.length) chapter.notes = paras.length;
      if (rules >= 11 && part.entry?.dividers) chapter.dividers = part.entry.dividers;
      const pictures = all.filter(p => p.figure);
      if (pictures.length) chapter.figures = pictures.map(p => figureOf(p.figure, ++figureCount));
      chapters.push(chapter);
      opened = true;
    }
    if (!chapters.length) return null;
    return { format: 'tinct-user-edition-v1', converter: rules, source: 'pdf', title: scan.title || '', author: scan.author || '', language: scan.language || '', chapters, droppedImages: 0 };
  }

  // pdf: a pdf.js document; options.scan: its scan (TinctPdfScan.scan); options.items(n) may
  // supply a page's text items; options.regions(n, page, items) the page's crops (pdf-regions.js
  // pageRegions, each with its `id` and drawn size `css`; app/src/lab/userBook/pdfEdition.ts draws
  // them); options.pixels(n, box) a piece of page n drawn in grey, { width, height, data } one byte a pixel (box: x0, x1,
  // top, bottom in the page's own units, and the page's x0, y0, w, h), where a drop cap stands (readCap; pdfEdition.ts draws
  // it); options.live() turns false to stop (null is returned).
  // Pages are read `concurrency` at a time (pdf.js parses one in its worker while another is drawn
  // here) and put together in page order, so the edition is the one a page at a time gives; options.pace(),
  // when given, is waited for before each page (reader.js: in idle time only). Its
  // stages are performance measures: 'tinct:pdf-text:pages' (text and regions), 'tinct:pdf-text:model'.
  const now = () => global.performance?.now?.() ?? Date.now();
  const measure = (name, start) => { try { global.performance?.measure?.(name, { start }) } catch {} };
  // options.labels(pages), when given: the layout labeller (5c; app/src/lab/userBook/pdfLayoutLabels.ts), asked with each
  // page's blocks (js/pdf-layout.js payload) and answering { pages: [{ page, sig, labels: [{ id, label }], order }] } or
  // null. Anything it throws, or a page it does not answer, converts as without it.
  async function convert(pdf, { rules = PDF_TEXT_CONVERTER, scan, items, regions, pixels = null, live = () => true, concurrency = 4, pace = null, onProgress, labels = null } = {}) {
    if (!scan || !(scan.textPages > 0)) return null;
    const api = S();
    const count = pdf.numPages, pages = new Array(count), started = now();
    let next = 1, stop = false, completed = 0;
    onProgress?.(0, count);
    const read = async n => {
      const page = await pdf.getPage(n);
      const [x0, y0, x1, y1] = page.view;
      const list = items ? await items(n) : (await page.getTextContent()).items;
      const found = regions ? await regions(n, page, list).catch(() => []) : [];
      pages[n - 1] = { n, x0, y0, w: x1 - x0, h: y1 - y0, rows: api.textRows(list, { raise: rules >= 10, shear: rules >= 12 }), ...(found?.length ? { regions: found } : {}) };
    };
    const lane = async () => {
      while (!stop && next <= count) {
        if (pace) { await pace(); if (stop || next > count) break }
        const n = next++;
        try { await read(n); onProgress?.(++completed, count) } catch (e) { stop = true; throw e }
        if (!live()) stop = true;
      }
    };
    await Promise.all(Array.from({ length: Math.max(1, Math.min(count, Math.floor(concurrency) || 1)) }, lane));
    if (stop) return null;
    measure('tinct:pdf-text:pages', started);
    const built = now(), asks = pixels ? [] : null;
    // Labels only under the current rules: a book kept under earlier rules converts as it did, its places unmoved.
    const { pages: model, applied } = await labelled(pages, rules === PDF_TEXT_CONVERTER ? labels : null, live);
    if (!live()) return null;
    let edition = fromPages(model, scan, null, asks, rules);
    // Drop caps read from the page where the device can draw it: the edition is made again with their letters.
    if (asks?.length && live()) {
      const letters = new Map();
      for (const ask of asks.slice(0, 400)) {
        if (letters.has(ask.key)) continue;
        const page = pages[ask.n - 1];
        try {
          const image = page && await pixels(ask.n, { x0: ask.x0, x1: ask.x1, top: ask.top, bottom: ask.bottom, page: { x0: page.x0, y0: page.y0, w: page.w, h: page.h } });
          const read = image && readCap(image, ask.size * image.width / Math.max(1, ask.x1 - ask.x0));
          if (read) letters.set(ask.key, read);
        } catch { /* a page that cannot be drawn keeps its words */ }
      }
      if (!live()) return null;
      if ([...letters.values()].some(clearCap)) edition = fromPages(model, scan, letters, null, rules);
    }
    // A text made with layout labels says so (their version), so it can be told from one made without.
    if (edition && applied) edition.layout = global.TinctPdfLayout.LAYOUT_VERSION;
    measure('tinct:pdf-text:model', built);
    return edition;
  }

  // The pages with the labeller's labels on their rows (js/pdf-layout.js annotate), or as they are.
  async function labelled(pages, labels, live) {
    const layout = global.TinctPdfLayout;
    if (typeof labels !== 'function' || !layout || !live()) return { pages, applied: 0 };
    try {
      const sent = layout.payload(pages);
      if (!sent.pages.length) return { pages, applied: 0 };
      const answer = await labels(sent.pages);
      return answer ? layout.annotate(pages, sent.blocks, answer) : { pages, applied: 0 };
    } catch { return { pages, applied: 0 } }
  }

  /* ---------- Places: text <-> page (app/src/lab/userBook/pdfAnchors.ts, the same rules) ---------- */
  const isNotes = (chapter, i) => Number.isInteger(chapter.notes) && i >= chapter.notes;
  // The words of each paragraph on each page: [{ chapter, paragraph, word (first on the page), words, page }].
  function spans(chapter) {
    const out = [];
    (chapter.paragraphs || []).forEach((text, i) => {
      const total = wordCount(text);
      const cuts = (chapter.pageBreaks || []).filter(b => b[0] === i).sort((a, b) => a[1] - b[1]);
      let word = 0, page = chapter.pages?.[i] ?? 1;
      for (const [, at, next] of cuts) { out.push({ paragraph: i, word, words: Math.max(0, at - word), page }); word = at; page = next }
      out.push({ paragraph: i, word, words: Math.max(0, total - word), page });
    });
    return out;
  }
  // The page a place in the text is on, and how far down it (by words): { page, frac }.
  function pageOf(edition, place) {
    const chapter = (edition?.chapters || []).find(c => c.number === place.chapterNumber);
    if (!chapter || !Array.isArray(chapter.pages)) return null;
    const list = spans(chapter);
    const word = Math.max(0, place.wordIndex || 0);
    const here = list.filter(s => s.paragraph === place.paragraphIndex);
    const span = here.filter(s => s.word <= word).at(-1) || here[0];
    if (!span) return null;
    // A note stands at the top of the page it was printed on (it is none of the page's own words).
    if (isNotes(chapter, span.paragraph)) return { page: span.page, frac: 0 };
    const onPage = list.filter(s => s.page === span.page && !isNotes(chapter, s.paragraph));
    const total = onPage.reduce((n, s) => n + s.words, 0);
    let before = 0;
    for (const s of onPage) { if (s === span) break; before += s.words }
    before += Math.min(span.words, word - span.word);
    return { page: span.page, frac: total > 0 ? Math.round((before / total) * 10000) / 10000 : 0 };
  }
  // The place in the text at a page and how far down it: the text that starts on that page, the
  // word `frac` of the way through its words (frac 0: the first, a paragraph running on from the
  // page before included); a page with no text of its own (a figure) gives the text before it.
  function placeOf(edition, page, frac = 0) {
    const chapters = (edition?.chapters || []).filter(c => Array.isArray(c.pages));
    let before = null;
    for (const chapter of chapters) {
      const list = spans(chapter).filter(s => !isNotes(chapter, s.paragraph));
      const onPage = list.filter(s => s.page === page && s.words > 0);
      if (onPage.length) {
        const total = onPage.reduce((n, s) => n + s.words, 0);
        let target = Math.min(total - 1, Math.max(0, Math.round((frac || 0) * total)));
        for (const s of onPage) {
          if (target < s.words) return { chapterNumber: chapter.number, paragraphIndex: s.paragraph, wordIndex: s.word + target };
          target -= s.words;
        }
      }
      for (const s of list) if (s.page < page && s.words > 0) before = { chapterNumber: chapter.number, paragraphIndex: s.paragraph, wordIndex: s.word };
    }
    if (before) return before;
    const first = chapters[0];
    return first ? { chapterNumber: first.number, paragraphIndex: 0, wordIndex: 0 } : null;
  }
  // The edition a PDF opens in on this device (Anders, 19 Oct 2026: a PDF's view is chosen per device;
  // only the place syncs): the reader's own choice here ('text' / 'pages'); else this device's kept
  // default (phone-edition / desk-edition); else the device's rule or the scan's default; null when
  // nothing is known yet. The place's edition (where it was last read, here or on another device)
  // never decides (app/src/lab/userBook/pdfEditions.ts pdfEditionChoice, the same rule).
  function choice(own, kept, layoutDefault) {
    for (const e of [own, kept]) if (e === 'text' || e === 'pages') return e;
    if (layoutDefault === 'text') return 'text';
    if (layoutDefault === 'pages' || layoutDefault === 'pages-only') return 'pages';
    return null;
  }
  // A stored Tinct text this code can read as it is (its rules, not another version's).
  const usable = e => !!e && e.format === 'tinct-user-edition-v1' && (e.source === 'pdf' ? [8, 9, 10, 11, PDF_TEXT_CONVERTER].includes(e.converter) : e.source === 'ocr') && Array.isArray(e.chapters) && e.chapters.length > 0;

  // convert's options.pixels as a browser draws them: the page by pdf.js at 200 dpi (the scale the letters were measured at),
  // on white, in grey. Null without a document; a turned page, or one that cannot be drawn, gives none.
  function drawnPixels(pdf) {
    if (typeof document === 'undefined') return null;
    return async (n, box) => {
      const page = await pdf.getPage(n), k = 200 / 72, pg = box.page;
      if ((page.rotate || 0) % 360) return null;
      const w = Math.round((box.x1 - box.x0) * k), h = Math.round((box.top - box.bottom) * k);
      if (w < 4 || h < 4 || w > 2000 || h > 2000) return null;
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const g = c.getContext('2d', { willReadFrequently: true });
      if (!g) return null;
      try {
        g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
        await page.render({ canvasContext: g, viewport: page.getViewport({ scale: k }), transform: [1, 0, 0, 1, -(box.x0 - pg.x0) * k, -(pg.h - (box.top - pg.y0)) * k] }).promise;
        const d = g.getImageData(0, 0, w, h).data, data = new Uint8Array(w * h);
        for (let i = 0; i < w * h; i++) data[i] = Math.round(d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11);
        return { width: w, height: h, data };
      } finally { c.width = c.height = 0 }
    };
  }

  global.TinctPdfText = { PDF_TEXT_CONVERTER, convert, staleHyphens, enBreaks, EN_HYPHENATION, labelContents, leadPages, drawnPixels, readCap, fromPages, columnsOf, readingOrder, pageOf, placeOf, usable, choice };
})(typeof window !== 'undefined' ? window : globalThis);
