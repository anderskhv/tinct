# Splits the long Queen Mab speech (row 17) into sentence-aligned chunks so a page can end inside it.
import json, re
rows = json.load(open('rows.json'))
(sa, a), (sb, b) = rows[17]
def sents(t): return [s for s in re.split(r'(?<=[.;:!?])\s+', t) if s]
A, B = sents(a), sents(b)
n = 6
def chunk(S, n):
    tot = sum(len(s) for s in S); out = [[] for _ in range(n)]; acc = 0
    for s in S:
        out[min(n - 1, int(acc / tot * n))].append(s); acc += len(s)
    return [' '.join(c) for c in out]
ca, cb = chunk(A, n), chunk(B, n)
new = [[[sa, ca[0]], [sb, cb[0]]]] + [[['', x], ['', y], 1] for x, y in zip(ca[1:], cb[1:])]
json.dump(rows[:17] + new + rows[18:], open('rows2.json', 'w'))
print([len(x) for x in ca], [len(x) for x in cb])
