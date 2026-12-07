"""Shared helpers for the package checks. Imported by check-refs.py and make-states-md.py.

Nothing here reads the network or writes a file.
"""
import hashlib
import json
import re
from pathlib import Path

PKG = Path(__file__).resolve().parents[2]

ID = re.compile(r'F(\d{3})')
RANGE = re.compile(r'F(\d{3})\s*[–-]\s*F(\d{3})')
# A path inside the package, as ERRATA.md writes it (relative to the package folder).
PKG_PATH = re.compile(r'`((?:build|states|tokens|spec|reference|frames)/[^`]*|[A-Z][A-Z-]+\.md)')


def frame_ids(cell):
    """Frame ids named in an ERRATA.md "Frames" cell, ranges expanded, in order."""
    out = []
    rest = cell
    for a, b in RANGE.findall(cell):
        out += [f'F{n:03d}' for n in range(int(a), int(b) + 1)]
    rest = RANGE.sub(' ', cell)
    out += [f'F{n}' for n in ID.findall(rest)]
    return sorted(set(out))


def errata_rows(text=None):
    """Rows of the table in ERRATA.md: frames, shows, ruling, rule."""
    if text is None:
        text = (PKG / 'ERRATA.md').read_text(encoding='utf-8')
    rows = []
    for line in text.split('\n'):
        if not line.startswith('| ') or line.startswith('| Frames') or line.startswith('|---'):
            continue
        cells = [c.strip() for c in line.strip().strip('|').split(' | ')]
        if len(cells) != 4:
            raise ValueError(f'ERRATA.md row does not have four cells: {line[:80]}')
        rows.append({'frames': frame_ids(cells[0]), 'cell': cells[0], 'shows': cells[1], 'ruling': cells[2], 'rule': cells[3]})
    return rows


def from_states(text):
    """ERRATA.md writes package paths from the package folder; states.json writes them from states/."""
    return PKG_PATH.sub(lambda m: '`../' + m.group(1), text)


def errata_by_frame(rows=None):
    """frame id -> the list states.json must carry in `errata`, in ERRATA.md's row order."""
    out = {}
    for row in rows if rows is not None else errata_rows():
        rule = row['rule']
        entry = {
            'shows': from_states(row['shows']),
            'build': from_states(row['ruling']),
            'rule': ('rule ' + rule) if rule[:1].isdigit() else from_states(rule),
        }
        for fid in row['frames']:
            out.setdefault(fid, []).append(entry)
    return out


def canonical(value):
    """The text a checksum is taken over: JSON, keys sorted, no spaces."""
    def whole(v):
        if isinstance(v, float) and v == int(v):
            return int(v)
        if isinstance(v, dict):
            return {k: whole(x) for k, x in v.items()}
        if isinstance(v, list):
            return [whole(x) for x in v]
        return v
    return json.dumps(whole(value), sort_keys=True, ensure_ascii=False, separators=(',', ':'))


def fixture_checksums(states):
    """What states.lock.json must hold: one sha256 per frame fixture and one per canned set."""
    def digest(value):
        return hashlib.sha256(canonical(value).encode('utf-8')).hexdigest()
    out = {'frames': {f['id']: digest(f['fixture']) for f in states['frames']}}
    for key in ('canned_marks', 'canned_text'):
        out[key] = {name: digest(value) for name, value in sorted(states.get(key, {}).items())}
    return out


def load_states():
    return json.loads((PKG / 'states' / 'states.json').read_text(encoding='utf-8'))
