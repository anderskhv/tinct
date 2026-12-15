#!/bin/bash
# usage: nxt.sh N  -> assemble, check chapter N, commit+push, print next chapter
cd /home/runner/work/tinct/tinct/books/wip/franklin-autobiography
python3 assemble.py && python3 -I ../../tools/check-modern-da.py autobiography-of-benjamin-franklin-modern-en.json autobiography-of-benjamin-franklin-modern-da.json $1 || exit 1
cd ../../.. && git add books/wip/franklin-autobiography && git -c user.name="claude[bot]" -c user.email="noreply@anthropic.com" commit -q -m "content: Franklin modern-da chapter $1

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>" && timeout 100 git push -q origin HEAD 2>&1|tail -1
cd books/wip/franklin-autobiography
python3 -I - $(( $1 + 1 )) <<'P'
import json,sys
n=int(sys.argv[1])
d=json.load(open('autobiography-of-benjamin-franklin-modern-en.json'))
for i,p in enumerate(d['chapters'][n-1]['paragraphs']): print(i,p,'\n')
P
