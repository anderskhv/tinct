#!/usr/bin/env python3
"""Builds the mockups from the live pages (snapshots/, saved from tinct.app on 16 Dec 2026).

Only these change, so the words, headings, order, links and structured data stay exactly as served today:
  - the stylesheets (fonts CSS, app bundle, chapter-page.css, the hub's inline style) give way to ../seo.css;
  - script and cover addresses point at local copies (mock/assets/);
  - the binding's colour is set on the page (--leather, --leather-2, from the leather-book package's cover map);
  - the book page gains one line, the book's description (the shelf hub's blurb for the book), under the author.
A design-only line at the top of <head> reads ?theme=light|dark|white|book and stores it the way the reader does
(tinct-lab-prefs), so scene-layout.js applies it; production does not need it.

    python3 build-mocks.py        then serve this folder and open mock/book.html, mock/chapter.html, mock/shelf.html
"""
import json, re
from pathlib import Path

HERE = Path(__file__).parent
LB = HERE.parent / 'leather-book-2026-12-11/plate'
COVER_MAP = json.loads((LB / 'cover-map.json').read_text())['books']
LEATHERS = {c['id']: c for c in json.loads((LB / 'covers.json').read_text())['covers']}

def leather(book_id):
    c = LEATHERS[COVER_MAP.get(book_id, 'forest')]
    return f"--leather:{c['top']};--leather-2:{c['bottom']}"

THEME_PARAM = ("<script>/* design mock only: ?theme= */(function(){var t=new URLSearchParams(location.search).get('theme');"
               "if(t){try{localStorage.setItem('tinct-lab-prefs',JSON.stringify({theme:t}))}catch(e){}"
               "document.documentElement.setAttribute('data-theme',t)}})()</script>")

def common(html):
    html = re.sub(r'<link rel="stylesheet"[^>]*>\n?', '', html)
    html = html.replace('<head>', '<head>\n' + THEME_PARAM, 1)
    html = html.replace('</title>', '</title>\n<link rel="stylesheet" href="../seo.css">', 1)
    html = re.sub(r'/read/scene-page\.js\?v=\w+', 'assets/scene-page.js', html)
    html = re.sub(r'/read/scene-layout\.js\?v=\w+', 'assets/scene-layout.js', html)
    return html

def reader_page(src, out, blurb=None):
    html = common((HERE / 'snapshots' / src).read_text())
    book = re.search(r'data-book-id="([^"]+)"', html).group(1)
    # the reader's font settings give way to the page's own type; the binding's colour is set instead
    html = re.sub(r'(<div class="lab [^"]*"[^>]*?) style="[^"]*"', lambda m: f'{m.group(1)} style="{leather(book)}"', html, count=1)
    if blurb:
        html = re.sub(r'(<p class="book-head-author">[^<]*</p>)', rf'\1\n<p class="book-head-blurb">{blurb}</p>', html, count=1)
    (HERE / 'mock' / out).write_text(html)

def hub(src, out):
    html = common((HERE / 'snapshots' / src).read_text())
    html = re.sub(r'<style>.*?</style>', '', html, flags=re.S)
    html = html.replace('<html lang="en" data-tui-theme="dark">', '<html lang="en" class="tinct-hub" data-theme="light">')
    html = re.sub(r'src="/covers/v2/([\w-]+)\.webp\?v=\d+"', r'src="assets/covers/\1.webp"', html)
    html = re.sub(r'<li><a href="/read/([\w-]+)"', lambda m: f'<li style="{leather(m.group(1))}"><a href="/read/{m.group(1)}"', html)
    (HERE / 'mock' / out).write_text(html)

def blurb_of(book_id):
    h = (HERE / 'snapshots/shelf.html').read_text()
    m = re.search(rf'href="/read/{book_id}".*?<span class="hub-blurb">([^<]*)</span>', h, re.S)
    return m.group(1) if m else None

if __name__ == '__main__':
    reader_page('book.html', 'book.html', blurb=blurb_of('pride-and-prejudice'))
    reader_page('ch.html', 'chapter.html')
    hub('shelf.html', 'shelf.html')
    print('mock/book.html, mock/chapter.html, mock/shelf.html')
