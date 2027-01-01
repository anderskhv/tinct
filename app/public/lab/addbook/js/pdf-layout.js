'use strict';
// Tinct · Add a book: a PDF page's layout labels (step 2 of clean PDF conversion, docs/pdf-conversion-fidelity-2026-12-31.md).
//
// The converter's own lines (pdf-scan.js textRows) are grouped into blocks: lines of one size, close below one
// another and over the same stretch of the page (a paragraph, a footnote, a running head, a sidebar's box). Each
// block has an id on its page ("b1", "b2", … in the order textRows gives its first line) and its geometry, size,
// face and text. Only this text and geometry is sent to be labelled (never the file or a picture of a page); the
// labeller (app/src/pdfLayout.ts, the Worker's /api/pdf-layout) answers a label for each block and, where columns
// or sidebars interleave, the page's reading order. pdf-text.js then keeps notes, drops furniture, keeps epigraphs
// and orders regions by them (documentLines). Without labels nothing here runs and the conversion is as before.
//
// The same file and converter rules give the same blocks on every device, so labels kept for a file (by its hash,
// on the account) fit every conversion of it; a page whose blocks differ from the labelled ones (its `sig`) is left
// as the converter reads it.
(function (global) {
  /** The labels, as app/src/pdfLayout.ts LAYOUT_LABELS (a test holds the two lists equal). */
  const LAYOUT_LABELS = ['body', 'note', 'header', 'footer', 'page_number', 'caption', 'table', 'figure', 'epigraph', 'front_matter', 'contents'];
  /** Changes whenever the blocks or what the converter does with a label change: labels kept under another version are not used. */
  const LAYOUT_VERSION = 1;
  /** The most characters of a block's text sent: its start and its end. */
  const HEAD_CHARS = 240, TAIL_CHARS = 80;

  const GRID = new Set(['table', 'figure']);
  const FURNITURE = new Set(['header', 'footer', 'page_number']);
  const median = list => { if (!list.length) return 0; const s = [...list].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] };

  // A page's blocks: each line joins the nearest open block above it of its size (within 8%) whose last line is at most
  // 1.9 lines above and overlaps it across at least half the narrower of the two; else it opens a block. Lines come in
  // textRows' order (top to bottom, left to right), so two columns side by side are two blocks each stretch.
  // -> [{ id, rows: [row indices], x, x2, top, bottom, size, font }] (top and bottom: baselines, in the page's own units)
  function pageBlocks(p) {
    const blocks = [];
    (p.rows || []).forEach((r, i) => {
      if (!r || !String(r.text || '').trim()) return;
      let best = null, bestGap = Infinity;
      for (const b of blocks) {
        const last = p.rows[b.rows.at(-1)];
        if (Math.abs(last.size - r.size) > Math.max(last.size, r.size) * 0.08) continue;
        const gap = last.y - r.y;
        if (gap <= 0.1 || gap > Math.max(last.size, r.size) * 1.9) continue;
        const overlap = Math.min(b.x2, r.x2) - Math.max(b.x, r.x);
        if (overlap < Math.min(b.x2 - b.x, r.x2 - r.x) * 0.5) continue;
        // A line far wider than the block (a heading across both columns over a column's text) opens its own.
        if (b.rows.length >= 2 && r.x2 - r.x > (b.x2 - b.x) * 1.35 + r.size) continue;
        if (gap < bestGap) { best = b; bestGap = gap }
      }
      if (best) { best.rows.push(i); best.x = Math.min(best.x, r.x); best.x2 = Math.max(best.x2, r.x2); best.bottom = r.y }
      else blocks.push({ id: 'b' + (blocks.length + 1), rows: [i], x: r.x, x2: r.x2, top: r.y, bottom: r.y, size: r.size, font: r.font || null });
    });
    return blocks;
  }

  const shorten = text => text.length <= HEAD_CHARS + TAIL_CHARS + 5 ? text : text.slice(0, HEAD_CHARS).trimEnd() + ' … ' + text.slice(-TAIL_CHARS).trimStart();
  const sigOf = (blocks, p) => blocks.length + ':' + blocks.reduce((n, b) => n + b.rows.reduce((m, i) => m + (p.rows[i].words || 0), 0), 0);

  // What is sent to be labelled: each page's size, the body text's size, and each block's place (points from the page's
  // top left), size, face (f1, f2, … numbered by first use in the document), words and text (its start and end when long).
  // -> { pages: [{ n, w, h, body, sig, blocks: [{ id, x, y, w, h, size, font, words, text }] }], blocks: Map(n -> blocks) }
  function payload(pages) {
    const fonts = new Map();
    const fontId = name => { if (!name) return 'f0'; if (!fonts.has(name)) fonts.set(name, 'f' + (fonts.size + 1)); return fonts.get(name) };
    const bodyOf = global.TinctPdfScan?.bodyOf;
    const body = bodyOf ? bodyOf(pages.flatMap(p => p.rows || [])) : null;
    const byPage = new Map(), out = [];
    for (const p of pages) {
      if (!p) continue;
      const blocks = pageBlocks(p);
      byPage.set(p.n, blocks);
      if (!blocks.length) continue;
      const top = (p.y0 || 0) + (p.h || 792), x0 = p.x0 || 0;
      out.push({
        n: p.n, w: Math.round(p.w || 612), h: Math.round(p.h || 792), body: body ? Math.round(body.size * 10) / 10 : null, sig: sigOf(blocks, p),
        blocks: blocks.map(b => {
          const text = b.rows.map(i => p.rows[i].text).join(' ').replace(/\s+/g, ' ').trim();
          return {
            id: b.id, x: Math.round(b.x - x0), y: Math.max(0, Math.round(top - b.top - b.size)), w: Math.round(b.x2 - b.x), h: Math.round(b.top - b.bottom + b.size),
            size: Math.round(b.size * 10) / 10, font: fontId(b.font), words: b.rows.reduce((n, i) => n + (p.rows[i].words || 0), 0), text: shorten(text),
          };
        }),
      });
    }
    return { pages: out, blocks: byPage };
  }

  // A labeller's answer, checked: { [page]: { sig, labels: { id: label }, order: [id] | null } }. An unknown label is
  // body (no label); an order that does not name each of the page's blocks once is dropped (the converter's own order stays).
  function checked(answer, byPage) {
    const out = new Map();
    const list = Array.isArray(answer?.pages) ? answer.pages : [];
    for (const page of list) {
      const n = Number(page?.n ?? page?.page);
      const blocks = byPage.get(n);
      if (!Number.isInteger(n) || !blocks || out.has(n)) continue;
      const ids = new Set(blocks.map(b => b.id));
      const labels = {};
      for (const item of Array.isArray(page.labels) ? page.labels : []) {
        if (item && ids.has(item.id) && LAYOUT_LABELS.includes(item.label) && item.label !== 'body') labels[item.id] = item.label;
      }
      const order = Array.isArray(page.order) ? page.order.filter(id => typeof id === 'string') : [];
      const whole = order.length === ids.size && new Set(order).size === ids.size && order.every(id => ids.has(id));
      out.set(n, { sig: typeof page.sig === 'string' ? page.sig : null, labels, order: whole ? order : null });
    }
    return out;
  }

  // The pages with their rows labelled (new row objects; the given pages are untouched): a labelled row carries `label`
  // (and `noteStart` on a note block's first line, `noteMark` on a note's number set apart beside its text, `lineSet` on
  // an epigraph set as short lines); every row of a page
  // with an order carries `rank` (its block's place in it) and `blockX` (where its block starts). A page whose blocks are not those labelled (`sig`) keeps its
  // rows. -> { pages, applied: the number of pages labelled }
  function annotate(pages, byPage, answer) {
    const found = checked(answer, byPage);
    let applied = 0;
    const out = pages.map(p => {
      const got = p && found.get(p.n), blocks = p && byPage.get(p.n);
      if (!got || !blocks || (got.sig && got.sig !== sigOf(blocks, p))) return p;
      if (!Object.keys(got.labels).length && !got.order) return p;
      const rows = p.rows.slice();
      const width = Math.max(1, ...blocks.map(b => b.x2 - b.x));
      // A table's or a figure's blocks next to one another in the order share a place: among them the converter's own
      // order (line by line across the table) stands, as without labels; the order only places the table as a whole.
      let rank = null;
      if (got.order) {
        rank = new Map();
        got.order.forEach((id, k) => {
          const prev = got.order[k - 1], grid = id => GRID.has(got.labels[id]);
          rank.set(id, k && grid(id) && grid(prev) ? rank.get(prev) : k);
        });
      }
      // A note's number set apart as its own small block ("2" raised beside "Weber states…") opens the note; the note's
      // text beside it runs on from it rather than opening another.
      const runsOn = new Set(), marks = new Set();
      for (const mark of blocks) {
        if (got.labels[mark.id] !== 'note' || !/^[\d*†‡§¶]{1,3}$/u.test(String(p.rows[mark.rows[0]].text).trim()) || mark.rows.length > 1) continue;
        const text = blocks.find(b => b !== mark && got.labels[b.id] === 'note' && Math.abs(b.top - mark.top) < Math.max(b.size, mark.size) * 1.2 && b.x >= mark.x - b.size);
        if (text) { runsOn.add(text.id); marks.add(mark.id) }
      }
      for (const b of blocks) {
        // Furniture is a line or two of a few words (a running head, a folio): a longer block labelled so is read as body.
        const blockWords = b.rows.reduce((n, i) => n + (p.rows[i].words || 0), 0);
        const label = FURNITURE.has(got.labels[b.id]) && (b.rows.length > 2 || blockWords > 15) ? undefined : got.labels[b.id];
        const lineSet = label === 'epigraph' && median(b.rows.map(i => p.rows[i].x2 - p.rows[i].x)) < width * 0.55;
        b.rows.forEach((i, k) => {
          rows[i] = {
            ...rows[i],
            ...(label ? { label } : {}),
            ...(label === 'note' && k === 0 && !runsOn.has(b.id) ? { noteStart: true } : {}),
            ...(marks.has(b.id) ? { noteMark: true } : {}),
            ...(lineSet ? { lineSet: true } : {}),
            ...(rank ? { rank: rank.get(b.id), blockX: b.x } : {}),
          };
        });
      }
      applied++;
      return { ...p, rows };
    });
    return { pages: out, applied };
  }

  global.TinctPdfLayout = { LAYOUT_LABELS, LAYOUT_VERSION, pageBlocks, payload, checked, annotate };
})(typeof window !== 'undefined' ? window : globalThis);
