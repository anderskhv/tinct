# Builds plan.json: Adler's ten-year reading plan (Great Books of the Western World, 2nd edition, 1990), as listed
# year by year on the LibriVox wiki (pages "Great_Books_of_the_Western_World_Year_One" ... "_Ten", fetched 10 Dec 2026).
# Each reading is matched by hand to the books in Tinct's registry on main (checked 11 Dec 2026) (TINCT below, in reading order per year).
# FRAC gives the share of a Tinct book a part-reading covers, for a rough time estimate (years 1-2 only).
# Run: python3 -I make-plan.py <dir with yOne.txt ... yTen.txt> <titles.json from the live library>
import re, json, sys
src, titles = sys.argv[1], json.load(open(sys.argv[2]))
YEARS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten']
TINCT = {
 1: [['apology', 'crito'], [], ['the-republic'], ['nicomachean-ethics'], ['aristotle-politics'], [], ['bible'], ['confessions'], ['the-prince'], [], ['essays-montaigne'], ['hamlet'], ['second-treatise'], ['social-contract'], [], ['us-founding-documents', 'federalist-papers'], ['wealth-of-nations'], ['democracy-in-america'], ['communist-manifesto'], [], []],
 2: [['iliad'], ['oresteia'], ['oedipus-rex', 'antigone'], ['the-histories'], [], ['poetics'], ['nicomachean-ethics'], [], [], ['meditations'], ['leviathan'], [], [], [], [], ['discourse-on-inequality'], ['kant-groundwork'], ['on-liberty'], ['candide'], ['beyond-good-and-evil'], []],
 3: [[], ['the-histories'], ['peloponnesian-war'], [], [], ['aristotle-politics'], [], [], [], [], ['macbeth'], ['paradise-lost'], [], [], [], [], ['brothers-karamazov'], [], [], [], []],
 4: [['medea', 'bacchae'], ['the-republic'], [], [], [], ['confessions'], [], ['essays-montaigne'], [], [], [], [], [], ['hume-enquiry'], [], ['moby-dick'], ['brothers-karamazov'], [], [], [], []],
 5: [['phaedo'], [], [], [], [], ['the-aeneid'], [], [], [], [], [], ['divine-comedy'], [], ['don-quixote'], [], [], [], [], ['war-and-peace'], [], [], [], []],
 6: [['bible'], ['odyssey'], [], [], [], [], [], [], ['divine-comedy'], ['comedy-of-errors', 'taming-of-the-shrew', 'as-you-like-it', 'twelfth-night'], [], [], [], [], [], [], [], ['war-and-peace'], ['fear-and-trembling'], [], []],
 7: [['bible'], ['symposium'], [], ['nicomachean-ethics'], [], [], [], [], ['divine-comedy'], [], ['julius-caesar', 'antony-and-cleopatra', 'coriolanus'], [], [], [], [], [], [], ['utilitarianism'], [], [], []],
 8: [[], [], ['nicomachean-ethics'], [], [], ['leviathan'], ['othello', 'king-lear'], [], ['descartes-meditations'], [], [], [], ['wealth-of-nations'], [], [], ['faust-part-1'], [], [], [], [], [], []],
 9: [[], ['peloponnesian-war'], ['aristotle-politics'], ['bible'], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], []],
 10: [[], [], [], [], [], [], [], [], ['richard-ii', 'henry-iv-part-1', 'henry-iv-part-2', 'henry-v'], [], ['don-quixote'], [], [], [], [], [], [], [], [], [], [], []],
}
FRAC = {(1, 3): .2, (1, 4): .1, (1, 5): 1 / 8, (1, 8): 8 / 13, (1, 17): .12, (2, 4): 2 / 9, (2, 7): .2, (2, 11): 1 / 3}
FIXED_H = {(1, 7): 3.5, (1, 16): 3.5, (1, 13): 5.5, (1, 11): 4.5, (1, 14): 1, (1, 18): 1.5}  # 11, 14, 18: word counts of the Tinct editions at 250 wpm
# shorter labels where the plan's own wording is long; Tinct's title where the reading is one whole Tinct book
SHORT = {(1, 6): ('Plutarch', 'Lives', 'Lycurgus, Numa, Alexander, Caesar'), (1, 7): ('', 'The New Testament', 'Matthew, Acts'),
 (1, 11): ('Montaigne', 'Essays', 'seven essays, incl. Of cannibals'), (1, 8): ('St. Augustine', 'Confessions', 'Books I–VIII'), (1, 13): ('Locke', 'Second Treatise of Government', ''),
 (1, 16): ('', 'The Declaration, the Constitution, The Federalist', 'Federalist nos. 1–10, 15, 31, 47, 51, 68–71'),
 (1, 18): ('Tocqueville', 'Democracy in America', 'vol. I, part II, ch. 6–8'), (1, 17): ('Adam Smith', 'The Wealth of Nations', 'Introduction through Book I, ch. 9')}   # Matthew + Acts; Declaration, Constitution + 14 Federalist papers
# US copyright status, Dec 2026 (see MISSING.md); replaces the source's own notes, which mark Whitehead and part of Huizinga
# as in copyright (both public domain in the US now) and miss Levi-Strauss
COPYRIGHT = {(1, 21), (3, 20), (4, 21), (5, 21), (5, 22), (5, 23), (7, 19), (7, 21), (8, 21), (9, 21), (9, 24), (10, 21)}
ROMAN = r'[IVXLC]+'
def hrs(s):
    m = re.match(r'~?([\d.]+)\s*(h|min)', s or '')
    return 0 if not m else (float(m[1]) if m[2] == 'h' else float(m[1]) / 60)
def fmt(h):
    if not h: return ''
    if h < 0.95: return f'~{max(5, round(h * 60 / 5) * 5)}min'
    return f'~{round(h * 2) / 2:g}h'
def author_case(a):
    a = a.strip().title().replace('St. ', 'St. ').replace('Marx-Engels', 'Marx & Engels')
    return {'Old Testament': '', 'New Testament': '', 'The New Testament': ''}.get(a, a)
plan = []
for yi, y in enumerate(YEARS, 1):
    lines = [l for l in open(f'{src}/y{y}.txt', encoding='utf-8') if l.startswith("'''")]
    assert len(lines) == len(TINCT[yi]), (y, len(lines), len(TINCT[yi]))
    for ri, l in enumerate(lines, 1):
        cr = (yi, ri) in COPYRIGHT
        l = re.sub(r"\(.*?(copyright|published|translat|PD).*?\)?$", '', l.strip(), flags=re.I).strip()
        part = ''
        m = re.search(r'\[(.*)\]?\s*$', l)
        if m: part = m[1].rstrip(']').strip(); l = l[:m.start()]
        l = l.replace("'''", '').strip()
        if ':' in l or ' – ' in l:
            a, t = re.split(r'\s*:\s*|\s+–\s+', l, maxsplit=1)
        else:
            a, t = '', l
        a = author_case(a)
        if not a and 'TESTAMENT' in l.upper(): t = 'The ' + l.title().replace('The ', '') if not l.upper().startswith('THE') else l.title()
        t = re.sub(r'\s+', ' ', t).strip()
        part = re.sub(r'\bBook (%s)-(%s)\b' % (ROMAN, ROMAN), r'Books \1–\2', part)
        part = re.sub(r'\bPart (%s)-(%s)\b' % (ROMAN, ROMAN), r'Parts \1–\2', part)
        part = part.replace('Ch. ', 'ch. ').replace(' - ', '–').replace('—', '–')
        part = re.sub(r'(\d)-(\d)', r'\1–\2', part)
        if (yi, ri) in SHORT: a, t, part = SHORT[(yi, ri)]
        ids = TINCT[yi][ri - 1]
        h = 0
        if ids:
            whole = sum(hrs(titles.get(i, [None, None, [None, None]])[2][1] if len(titles.get(i, [0, 0, []])[2]) > 1 else '') for i in ids)
            h = FIXED_H.get((yi, ri)) or (whole * FRAC[(yi, ri)] if (yi, ri) in FRAC else (whole if not part else 0))
        plan.append({'year': yi, 'n': ri, 'author': a, 'title': t, 'part': part, 'ids': ids, 'time': fmt(h), 'copyright': cr})
json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
for yi in range(1, 11):
    r = [p for p in plan if p['year'] == yi]
    print(f'year {yi}: {len(r)} readings, {sum(1 for p in r if p["ids"])} in Tinct')
print('total', len(plan), 'in Tinct', sum(1 for p in plan if p['ids']))
for p in plan[:21]: print(p['n'], p['author'], '|', p['title'], '|', p['part'][:60], '|', p['ids'], p['time'])
