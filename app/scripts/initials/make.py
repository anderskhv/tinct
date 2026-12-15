#!/usr/bin/env python3
"""Writes every engraved initial the reader can need. See ../../DATA.md § 1.

  python3 make.py initials.json            one JSON file: {"motifs": [...], "svg": {"A|waves": "<svg ...>", ...}}
  python3 make.py --check initials.json    exit 1 when the file differs from what the generator makes

26 letters x 7 motifs = 182 drawings. Each motif has one fixed seed, so the output never changes between runs.
No dependencies beyond the Python standard library.
"""
import json, os, sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import initials
from initials import engraved, MOTIFS

SEEDS = {'waves': 8, 'rope': 15, 'harpoons': 22, 'patchwork': 29, 'rigging': 64, 'shells': 85, 'vines': 7}


def build():
    initials._uid[0] = 0
    out = {}
    for letter in 'ABCDEFGHIJKLMNOPQRSTUVWXYZ':
        for motif in MOTIFS:
            s = engraved(letter, motif, seed=SEEDS[motif])
            out[letter + '|' + motif] = s[s.index('<svg'):s.rindex('</svg>') + 6]
    return json.dumps({'motifs': list(MOTIFS), 'svg': out})


if __name__ == '__main__':
    args = sys.argv[1:]
    check = args[:1] == ['--check']
    if check:
        args = args[1:]
    if len(args) != 1:
        sys.exit(__doc__)
    text = build()
    if check:
        if open(args[0]).read() != text:
            sys.exit('initials.json is out of date: run make.py again and commit the result')
        print('initials.json is current: 182 drawings')
    else:
        open(args[0], 'w').write(text)
        print('wrote 182 drawings to', args[0])
