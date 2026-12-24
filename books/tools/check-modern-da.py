#!/usr/bin/env python3 -I
"""Read-only checker for a modern-da edition. See books/DANISH.md.

Usage: python3 -I books/tools/check-modern-da.py <modern-en.json> <modern-da.json> [chapter ...]

Both files are Tinct edition files: {"chapters": [{"number", "title", "paragraphs": ["..."]}]}.
Prints "ch N: ok" per clean chapter and each problem otherwise. Exit 1 if any problem.
It writes nothing. Passing is necessary, not sufficient: the independent review is still required.
"""
import json, re, sys

MIN_RATIO = 0.7   # Danish shorter than 70% of the English length: likely dropped text
MAX_RATIO = 1.8
MIN_LEN_FOR_RATIO = 80  # skip the ratio on very short paragraphs
ENGLISH = {"the", "and", "of", "was", "with", "that", "which", "his", "her", "were", "would", "there", "their", "this", "from", "have", "had", "not"}
# Danish words that are also English; never count them
SHARED = {"had", "have", "not", "was", "her", "his", "that", "this"}
ENGLISH -= SHARED


def load(path):
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    chapters = data["chapters"] if isinstance(data, dict) else data
    return {c["number"]: c for c in chapters}


def english_words(text):
    t = re.sub(r"[_»«›‹]", " ", text)
    words = re.findall(r"[A-Za-zÆØÅæøå']+", t)
    return [w for w in words if w.lower() in ENGLISH]


def check_quotes(text):
    problems = []
    if re.search(r'[“”"]', text):
        problems.append("English or straight double quotes; use »…«")
    if re.search(r"[‘’]", re.sub(r"\w[’']\w", "", text)) and "›" not in text:
        problems.append("English single quotes; use ›…‹")
    return problems


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2
    try:
        en, da = load(argv[1]), load(argv[2])  # also proves valid JSON
    except (OSError, ValueError, KeyError, TypeError) as e:
        print("cannot read editions:", e)
        return 1
    only = {int(a) for a in argv[3:]}
    bad = False
    for n in sorted(en):
        if only and n not in only:
            continue
        probs = []
        if n not in da:
            print(f"ch {n}: missing in modern-da")
            bad = True
            continue
        e_ps, d_ps = en[n]["paragraphs"], da[n]["paragraphs"]
        if not str(da[n].get("title", "")).strip():
            probs.append("empty title")
        if len(e_ps) != len(d_ps):
            probs.append(f"paragraph count {len(d_ps)} vs modern-en {len(e_ps)}")
        for i, (e, d) in enumerate(zip(e_ps, d_ps)):
            if not isinstance(d, str) or not d.strip():
                probs.append(f"¶{i}: empty")
                continue
            if e.count("\n") != d.count("\n"):
                probs.append(f"¶{i}: {d.count(chr(10))} line breaks vs {e.count(chr(10))}")
            if len(e) >= MIN_LEN_FOR_RATIO:
                r = len(d) / len(e)
                if r < MIN_RATIO:
                    probs.append(f"¶{i}: short, {r:.2f} of modern-en length (dropped text?)")
                elif r > MAX_RATIO:
                    probs.append(f"¶{i}: long, {r:.2f} of modern-en length (added text?)")
            eng = english_words(d)
            if len(eng) >= 3:
                probs.append(f"¶{i}: English left in: {' '.join(sorted(set(eng))[:5])}")
            for q in check_quotes(d):
                probs.append(f"¶{i}: {q}")
            if e.count("_") % 2 == 0 and e.count("_") != d.count("_"):
                probs.append(f"¶{i}: italic marks _ differ from modern-en")
        # Speech may run over several paragraphs (» opens each, « closes the last), so balance is per chapter.
        joined = "\n".join(p for p in d_ps if isinstance(p, str))
        if joined.count("«") > joined.count("»") or joined.count("›") != joined.count("‹"):
            probs.append(f"unbalanced quote marks: » {joined.count('»')} « {joined.count('«')} › {joined.count('›')} ‹ {joined.count('‹')}")
        if probs:
            bad = True
            print(f"ch {n}: {len(probs)} problem(s)")
            for p in probs:
                print("  ", p)
        else:
            print(f"ch {n}: ok")
    if not only:
        for extra in sorted(set(da) - set(en)):
            print(f"ch {extra}: in modern-da but not in modern-en")
            bad = True
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
