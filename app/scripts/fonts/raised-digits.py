"""
The raised digits ⁰ ⁴–⁹ for EB Garamond (public/fonts/tinct-fonts.css). The self-hosted files carry only ¹ ² ³, so a
footnote number past 3 fell back to another typeface (27 Dec 2026). Made from the font's own figures, scaled and
weighted to its own "²"; the licence (SIL OFL) allows it.

  python3 scripts/fonts/raised-digits.py       (needs fonttools and brotli; run once, the woff2 files are committed)
"""
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.fontBuilder import FontBuilder

FACES = {'normal': 'public/fonts/9947e6f6-SlGUmQSNjdsmc35JDF1K5GR1SDk_YAPI.woff2', 'italic': 'public/fonts/ec8d65df-SlGWmQSNjdsmc35JDF1K5GRweDs1ZyHKpWg.woff2'}
RAISED = {0x2070: '0', **{0x2070 + n: str(n) for n in range(4, 10)}}

def bounds(font, name):
    glyphs = font.getGlyphSet(); pen = BoundsPen(glyphs); glyphs[name].draw(pen); return pen.bounds, glyphs[name].width

for style, path in FACES.items():
    regular = instancer.instantiateVariableFont(TTFont(path), {'wght': 400})
    # Small figures need a heavier drawing to look as dark as the words beside them.
    sturdy = instancer.instantiateVariableFont(TTFont(path), {'wght': 620})
    cmap = regular.getBestCmap()
    (_, low, _, high), raised_width = bounds(regular, cmap[0xB2])
    (_, two_low, _, two_high), two_width = bounds(sturdy, cmap[ord('2')])
    scale = (high - low) / (two_high - two_low)
    narrow = raised_width / two_width if .8 < raised_width / (two_width * scale) < 1.2 else scale
    print(style, 'scale', round(scale, 3), 'width', round(narrow, 3))
    glyphs, metrics, codes = {'.notdef': TTGlyphPen(None).glyph()}, {'.notdef': (500, 0)}, {}
    source = sturdy.getGlyphSet()
    for code, digit in RAISED.items():
        name = f'uni{code:04X}'; pen = TTGlyphPen(None)
        drawn = DecomposingRecordingPen(source); source[cmap[ord(digit)]].draw(drawn)
        drawn.replay(TransformPen(pen, (narrow, 0, 0, scale, 0, low - two_low * scale)))
        glyph = pen.glyph(); glyphs[name] = glyph; codes[code] = name
        glyph.recalcBounds(None); metrics[name] = (round(source[cmap[ord(digit)]].width * narrow), getattr(glyph, 'xMin', 0))
    build = FontBuilder(regular['head'].unitsPerEm, isTTF=True)
    build.setupGlyphOrder(list(glyphs)); build.setupCharacterMap(codes); build.setupGlyf(glyphs); build.setupHorizontalMetrics(metrics)
    hhea, os2 = regular['hhea'], regular['OS/2']
    build.setupHorizontalHeader(ascent=hhea.ascent, descent=hhea.descent, lineGap=hhea.lineGap)
    build.setupNameTable({'familyName': 'Tinct Raised Digits', 'styleName': 'Italic' if style == 'italic' else 'Regular'})
    build.setupOS2(sTypoAscender=os2.sTypoAscender, sTypoDescender=os2.sTypoDescender, sTypoLineGap=os2.sTypoLineGap, usWinAscent=os2.usWinAscent, usWinDescent=os2.usWinDescent, fsSelection=os2.fsSelection)
    build.setupPost(); build.font.flavor = 'woff2'; build.save(f'public/fonts/tinct-raised-digits-{style}.woff2')
