#!/usr/bin/env python3
# What this file is: a checker for the handover package. It proves that every reference in it leads somewhere.
# When to run it: after any edit to a file under docs/design/reader-redesign/. It must print "0 problems".
# Run: python3 -I docs/design/reader-redesign/build/check/check-refs.py
#
# It checks, in every .md file of the package:
#   1. links        [text](path) and [text](path#anchor): the file exists and the anchor exists
#   2. paths        a file path in backticks or written as ../x/y.md: the file exists. Application files are looked up
#                   in the working tree and, when git has it, in the commit that states/STATES.md names
#   3. sections     "§ n", alone or after a file name: that file has a heading "## n."
#   4. frames       every Fnnn is a frame of states/states.json
#   5. rules        every DESIGN-RULES rule number (DR 7.4, rule 7.4, DESIGN-RULES.md 7.4) is a rule of DESIGN-RULES.md
#   6. ids          every R-nnn, M-nn, N-nn and D-nnn is defined in its file; every --nr-… token is in tokens/tokens.css
#   7. mirrors      states/STATES.md names every frame of states.json once; frames.json has the same frames
#   8. leftovers    no path of the designer's own machine is written anywhere
#   9. generated    states/STATES.md is exactly what make-states-md.py writes from states/states.json; every row of
#                   ERRATA.md stands in the `errata` list of each frame it names, and no frame carries another; the two
#                   tables between the markers in SLICES.md are what make-states-md.py --slices prints; twelve frames
#                   judged in each slice carry `owner_sample`
#  10. lock         every fixture and every named mark or text set has the checksum states/states.lock.json holds,
#                   or is listed in states/fixture-changes.json with a reason
# It does not check the line numbers of code references ("LabApp.tsx:6617"): lines move, names stay.
# It reads files only. It needs Python 3; git is used when present.

import fnmatch
import importlib.util
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
PKG = os.path.normpath(os.path.join(HERE, '..', '..'))
REPO = os.path.normpath(os.path.join(PKG, '..', '..', '..'))

# Files that do not exist yet: the builder writes them. A path is accepted without the file being there when its
# last part matches a pattern on the left, or when the whole path matches a pattern in WRITTEN_LATER_PATHS.
WRITTEN_LATER = {
    'results.json': 'written by compare.cjs on each run (build/COMPARE.md § 7)',
    'index.html': 'the report, written by compare.cjs on each run (build/COMPARE.md § 7)',
    'compare-final.json': 'the committed result of the last full run (build/COMPARE.md § 7)',
    '_accept.json': 'accepted differences shared by many frames (build/COMPARE.md § 1)',
    'PROGRESS.md': 'the builder keeps it from slice S0 on (README.md § 2)',
    'serve.mjs': 'the state page server (build/STATE-PAGE.md § 2)',
    'fixtures.mjs': 'the state page fixture loader (build/STATE-PAGE.md § 2)',
    'fixtures.test.mjs': 'the fixture unit test (build/STATE-PAGE.md § 8)',
    'check-new-reader-*.mjs': 'the acceptance checks of the new reader (build/TESTS.md § 6)',
    '*[nN]ewReader*': 'a new file of the new reader (build/FLAG.md § 3, build/TESTS.md § 6)',
    'cloth.py': 'copied into the application from build/data/ (build/DATA.md § 2)',
    'build-new-reader-activation.mjs': 'a new file of the switch (build/FLAG.md § 3)',
    'new-reader-rollout.json': 'a new file of the switch (build/FLAG.md § 3)',
    'app.html': 'made by the application build (app/dist/app.html)',
    '-lines.json': 'not a file: the ending of a play\'s line file',
    'Fnnn.json': 'stands for one file per frame id (build/compare/assertions/, build/compare/skeletons/)',
    'nrDisplayPin*.ts': 'new files of the new reader: the display pin of the state page and its test (build/STATE-PAGE.md § 2)',
}
WRITTEN_LATER_PATHS = (
    # canned files of the state page (states/STATES.md "Canned files the fixtures name", build/STATE-PAGE.md § 2)
    'marks/*.json', 'chat/*.json', 'ai/*.json', 'own/*.json', 'canned/*', 'F[0-9][0-9][0-9].json',
)
# Path prefixes that point into the application or the repository, not into this package. They are checked
# against the repository only when the file is not one the builder adds.
CODE_PREFIXES = ('app/', 'src/', 'scripts/', '.github/', 'e2e/', 'books/', 'dist/', 'node_modules/', 'android/', 'public/')
PATH_EXT = ('md', 'json', 'css', 'cjs', 'mjs', 'py', 'html', 'png', 'ts', 'tsx', 'yml', 'jsonc', 'sql', 'sh')

problems = []
counts = {}


def note(kind):
    counts[kind] = counts.get(kind, 0) + 1


def problem(rel, line_no, kind, text):
    problems.append('%s:%d: %s: %s' % (rel, line_no, kind, text))


def read(path):
    with open(path, encoding='utf-8') as fh:
        return fh.read()


def slug(heading):
    """The anchor GitHub gives a heading."""
    h = re.sub(r'`', '', heading.strip().lower())
    h = re.sub(r'\[([^\]]*)\]\([^)]*\)', r'\1', h)
    h = re.sub(r'[^\w\- ]', '', h, flags=re.UNICODE)
    return h.replace(' ', '-')


# ---------- collect the package ----------
md_files = []
all_files = {}  # basename -> [relative paths]
for root, dirs, files in os.walk(PKG):
    dirs[:] = [d for d in dirs if d not in ('node_modules', '.git', 'out')]
    for name in files:
        rel = os.path.relpath(os.path.join(root, name), PKG).replace(os.sep, '/')
        all_files.setdefault(name, []).append(rel)
        if name.endswith('.md'):
            md_files.append(rel)
md_files.sort()

app_names = set()   # last parts of every application and repository file
app_paths = set()   # their repository-relative paths
for top in ('app', 'scripts', '.github'):
    for root, dirs, files in os.walk(os.path.join(REPO, top)):
        dirs[:] = [d for d in dirs if d not in ('node_modules', '.git', 'dist', 'build', '.gradle')]
        app_names.update(files)
        for name in files:
            app_paths.add(os.path.relpath(os.path.join(root, name), REPO).replace(os.sep, '/'))
for name in os.listdir(REPO):
    app_names.add(name)
    app_paths.add(name)

text_of = {rel: read(os.path.join(PKG, rel)) for rel in md_files}

anchors = {}
sections = {}
for rel, text in text_of.items():
    a = set(re.findall(r'<a id="([^"]+)"', text))
    s = set()
    seen = {}
    for m in re.finditer(r'^(#{1,6})\s+(.*?)\s*$', text, re.M):
        base = slug(m.group(2))
        n = seen.get(base, 0)
        seen[base] = n + 1
        a.add(base if n == 0 else '%s-%d' % (base, n))
        sm = re.match(r'(\d+)[.\s]', m.group(2))
        if sm and len(m.group(1)) == 2:
            s.add(sm.group(1))
    anchors[rel] = a
    sections[rel] = s

states = json.loads(read(os.path.join(PKG, 'states', 'states.json')))
frame_ids = [f['id'] for f in states['frames']]
frame_set = set(frame_ids)

# Code references are made at one commit (states/STATES.md, "What wins"). If git has that commit, its files count too.
commit = re.search(r'`origin/main` at `([0-9a-f]{7,40})`', text_of['states/STATES.md'])
code_checked = 'working tree'
if commit:
    try:
        out = subprocess.run(['git', '-C', REPO, 'ls-tree', '-r', '--name-only', commit.group(1)],
                             capture_output=True, text=True, timeout=120)
        if out.returncode == 0:
            for line in out.stdout.split('\n'):
                if line:
                    app_paths.add(line)
                    app_names.add(line.rsplit('/', 1)[-1])
            code_checked = 'working tree and commit ' + commit.group(1)
    except (OSError, subprocess.SubprocessError):
        pass

token_names = set(re.findall(r'(--nr-[\w-]+)\s*:', read(os.path.join(PKG, 'tokens', 'tokens.css'))))

dr_text = text_of['DESIGN-RULES.md']
dr_rules = set(re.findall(r'^\**(\d+\.\d+[a-z]?)\**[\s.]', dr_text, re.M))

ids = {
    'R': set(re.findall(r'^\| (R-\d{3}) \|', text_of['spec/INTERACTION.md'], re.M)),
    'M': set(re.findall(r'^### (M-\d{2})\b', text_of['spec/MOTION.md'], re.M)),
    'N': set(re.findall(r'^### (N-\d{2})\b', text_of['states/NEW-BEHAVIOUR.md'], re.M)),
    'D': set(re.findall(r'^\| (D-\d{3}) \|', text_of['DESIGNER-DEFAULTS.md'], re.M)),
}


def resolve(rel, target):
    """Return the package-relative or repository-relative path the target names, or None."""
    here = os.path.dirname(os.path.join(PKG, rel))
    for base in (here, PKG, REPO):
        p = os.path.normpath(os.path.join(base, target))
        if os.path.exists(p):
            return p
    return None


def md_rel(path):
    r = os.path.relpath(path, PKG).replace(os.sep, '/')
    return r if r in text_of else None


NUM = r'\d+\.\d+[a-z]?'
NUM_LIST = NUM + r'(?:(?:\s*,\s*|\s+and\s+|\s+to\s+|\s*[–-]\s*)' + NUM + r')*'
FILE_BEFORE_SECTION = re.compile(
    r'(?:`([^`\s]+\.md)`|\]\(([^)\s#]+\.md)(?:#[^)]*)?\)|\b([A-Z][A-Z-]{3,}(?:\.md)?))[,]?\s*§\s*(\d+)')
BARE_SECTION = re.compile(r'§\s*(\d+)')

def written_later(c):
    base = os.path.basename(c)
    return (any(fnmatch.fnmatch(base, pat) for pat in WRITTEN_LATER)
            or any(fnmatch.fnmatch(c, pat) or fnmatch.fnmatch(c, '*/' + pat) for pat in WRITTEN_LATER_PATHS))


def code_file(c):
    """True when c names a file of the application: by full path, by its tail, or by its bare name."""
    c = c.lstrip('./')
    if '/' not in c:
        return c in app_names
    return c in app_paths or 'app/' + c in app_paths or any(p.endswith('/' + c) for p in app_paths)


for rel in md_files:
    text = text_of[rel]
    is_dr = rel == 'DESIGN-RULES.md'
    fenced = False
    for line_no, line in enumerate(text.split('\n'), 1):
        if line.lstrip().startswith('```'):
            fenced = not fenced
        # 1. links
        for m in re.finditer(r'\[[^\]]*\]\(([^)\s]+)\)', line):
            target = m.group(1)
            if re.match(r'(https?:|mailto:)', target):
                continue
            note('links')
            path, _, anchor = target.partition('#')
            if path == '':
                dest = os.path.join(PKG, rel)
            else:
                dest = resolve(rel, path) if not path.startswith('/') else None
                here = os.path.normpath(os.path.join(os.path.dirname(os.path.join(PKG, rel)), path))
                if not os.path.exists(here):
                    problem(rel, line_no, 'link', 'no file at %s' % target)
                    continue
                dest = here
            if anchor:
                d = md_rel(dest)
                if d is not None and anchor not in anchors[d]:
                    problem(rel, line_no, 'link', 'no anchor #%s in %s' % (anchor, d))

        # 2. paths in backticks, and ../ paths in plain text
        cands = []
        for m in re.finditer(r'`([^`\s]+)`', line):
            cands.append(m.group(1))
        if not fenced:  # inside a code block a ../ path belongs to a command, run from another folder
            for m in re.finditer(r'(?<![`(\w/])((?:\.\./)+[\w./-]+\.(?:%s))' % '|'.join(PATH_EXT), line):
                cands.append(m.group(1))
        for cand in cands:
            c = re.sub(r'[:#][\w,:-]*$', '', cand)  # drop ":12-40" and "#anchor"
            if not re.match(r'^[\w./-]+\.(?:%s)$' % '|'.join(PATH_EXT), c):
                continue
            if '…' in cand or '*' in cand or '<' in cand or '{' in cand:
                continue
            base = os.path.basename(c)
            note('paths')
            if written_later(c):
                continue
            if resolve(rel, c):
                continue
            if '/' not in c and base in all_files:
                continue  # a bare file name that exists in the package
            if code_file(c):
                continue
            if c.startswith(CODE_PREFIXES) and (c.endswith('.png') or 'newReader/' in c or 'reader-states/' in c):
                continue  # a file the builder adds to the application
            problem(rel, line_no, 'path', 'no file %s' % cand)

        # 3. sections
        taken = set()
        for m in FILE_BEFORE_SECTION.finditer(line):
            name = m.group(1) or m.group(2) or m.group(3)
            n = m.group(4)
            taken.add(m.end())
            note('sections')
            if not name.endswith('.md'):
                name += '.md'
            dest = resolve(rel, name)
            d = md_rel(dest) if dest else None
            if d is None:
                hits = all_files.get(os.path.basename(name), [])
                d = hits[0] if len(hits) == 1 and hits[0] in text_of else None
            if d is None:
                if os.path.basename(name) in app_names:
                    continue  # a repository file outside the package (AGENTS.md, STRATEGY.md)
                problem(rel, line_no, 'section', 'cannot find the file %s for § %s' % (name, n))
            elif n not in sections[d]:
                problem(rel, line_no, 'section', '%s has no section %s' % (d, n))
        for m in BARE_SECTION.finditer(line):
            if m.end() in taken:
                continue
            note('sections')
            if m.group(1) not in sections[rel]:
                problem(rel, line_no, 'section', 'this file has no section %s' % m.group(1))

        # 4. frames
        for m in re.finditer(r'(?<![\w#-])F(\d{3})(?!\d)', line):
            note('frames')
            if 'F' + m.group(1) not in frame_set:
                problem(rel, line_no, 'frame', 'F%s is not a frame' % m.group(1))

        # 5. rules of DESIGN-RULES.md
        found = []
        for m in re.finditer(r'DESIGN-RULES(?:\.md)?[`\])(./\w#-]*,?\s+(?:rules?\s+)?(' + NUM_LIST + r')', line):
            found.append(m.group(1))
        for m in re.finditer(r'\bDR\s+(' + NUM_LIST + r')', line):
            found.append(m.group(1))
        for m in re.finditer(r'\b[Rr]ules?\s+(' + NUM_LIST + r')', line):
            found.append(m.group(1))
        if is_dr:
            for m in re.finditer(r'\((?:see |rules? )?(' + NUM_LIST + r')\)', line):
                found.append(m.group(1))
        if rel == 'ERRATA.md' and line.startswith('| F'):
            found.append(line.rstrip().rstrip('|').split('|')[-1])
        for group in found:
            for n in re.findall(NUM, group):
                note('rules')
                if n not in dr_rules:
                    problem(rel, line_no, 'rule', 'DESIGN-RULES.md has no rule %s' % n)

        # 6. ids
        for kind, pat in (('R', r'(?<![\w-])R-\d{3}(?!\d)'), ('M', r'(?<![\w-])M-\d{2}(?!\d)'),
                          ('N', r'(?<![\w-])N-\d{2}(?!\d)'), ('D', r'(?<![\w-])D-\d{3}(?!\d)')):
            for m in re.finditer(pat, line):
                note('ids')
                if m.group(0) not in ids[kind]:
                    problem(rel, line_no, 'id', '%s is not defined' % m.group(0))

        for m in re.finditer(r'--nr-[\w-]*\w', line):
            note('ids')
            if m.group(0) not in token_names and not line[m.end():].startswith(('…', '*', '-…', '-*', '-{', '-<')):
                problem(rel, line_no, 'id', '%s is not a token of tokens/tokens.css' % m.group(0))

        # 8. leftovers
        if re.search(r'/tmp/claude|scratchpad|/root/|/home/user/', line):
            problem(rel, line_no, 'leftover', 'a path of the designer\'s machine: %s' % line.strip()[:80])

# 7. mirrors
st = text_of['states/STATES.md']
for fid in frame_ids:
    note('mirrors')
    n = st.count('<a id="%s"></a>' % fid.lower())
    if n != 1:
        problem('states/STATES.md', 0, 'mirror', '%s has %d blocks' % (fid, n))
fj = json.loads(read(os.path.join(PKG, 'frames.json')))
fj_frames = fj['frames'] if isinstance(fj, dict) else fj
fj_ids = [f['id'] for f in fj_frames]
if fj_ids != frame_ids:
    problem('frames.json', 0, 'mirror', 'frames differ from states/states.json')
for f in fj_frames:
    note('mirrors')
    for key in ('png', 'reference'):
        if f.get(key) and not os.path.exists(os.path.join(PKG, f[key])):
            problem('frames.json', 0, 'mirror', '%s: no file %s' % (f['id'], f[key]))
for f in states['frames']:
    if f.get('png') and not os.path.exists(os.path.normpath(os.path.join(PKG, 'states', f['png']))):
        problem('states/states.json', 0, 'mirror', '%s: no file %s' % (f['id'], f['png']))
for name in ('states/states.json', 'frames.json', 'tokens/tokens.json', 'tokens/measurements.json'):
    if re.search(r'/tmp/claude|scratchpad|/root/|/home/user/', read(os.path.join(PKG, name))):
        problem(name, 0, 'leftover', 'a path of the designer\'s machine')

# 9. generated files agree with their source
sys.path.insert(0, HERE)
import pkglib  # noqa: E402

spec = importlib.util.spec_from_file_location('make_states_md', os.path.join(HERE, 'make-states-md.py'))
gen = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gen)

note('generated')
if gen.render(states) != st:
    want, got = gen.render(states).split('\n'), st.split('\n')
    at = next((i for i, (a, b) in enumerate(zip(want, got)) if a != b), min(len(want), len(got)))
    problem('states/STATES.md', at + 1, 'generated', 'differs from what make-states-md.py writes from states/states.json; '
            'change states.json and run the generator, never edit STATES.md')

by_frame = pkglib.errata_by_frame()
for f in states['frames']:
    note('generated')
    if f.get('errata', []) != by_frame.get(f['id'], []):
        problem('states/states.json', 0, 'generated', '%s: `errata` is not the rows of ERRATA.md that name it '
                '(run make-states-md.py --sync-errata)' % f['id'])
for fid in by_frame:
    if fid not in frame_set:
        problem('ERRATA.md', 0, 'frame', '%s is not a frame' % fid)

slices_text = text_of.get('SLICES.md', '')
block = re.search(r'<!-- slice-table:start -->\n(.*?)\n<!-- slice-table:end -->', slices_text, re.S)
note('generated')
if not block:
    problem('SLICES.md', 0, 'generated', 'the marker lines <!-- slice-table:start --> and <!-- slice-table:end --> are missing')
elif block.group(1).strip() != (gen.slice_table(states) + '\n\n' + gen.sample_table(states)).strip():
    problem('SLICES.md', slices_text[:block.start()].count('\n') + 2, 'generated',
            'the tables between the markers are not what make-states-md.py --slices prints')
for s_id in sorted({f['judged_in'] for f in states['frames']}):
    note('generated')
    n = sum(1 for f in states['frames'] if f['judged_in'] == s_id and f.get('owner_sample'))
    if n != 12:
        problem('states/states.json', 0, 'generated', '%d frames judged in %s carry owner_sample; there must be 12' % (n, s_id))

# 10. the fixtures are the ones handed over
lock_path = os.path.join(PKG, 'states', 'states.lock.json')
changes_path = os.path.join(PKG, 'states', 'fixture-changes.json')
if not os.path.exists(lock_path):
    problem('states/states.lock.json', 0, 'lock', 'the file is missing')
else:
    lock = json.loads(read(lock_path))
    listed = json.loads(read(changes_path)) if os.path.exists(changes_path) else []
    reasons = {}
    for entry in listed if isinstance(listed, list) else []:
        if not isinstance(entry, dict) or not isinstance(entry.get('frame'), str) or len(str(entry.get('reason', '')).strip()) < 20:
            problem('states/fixture-changes.json', 0, 'lock', 'each entry needs "frame" and a "reason" of 20 or more characters')
        else:
            reasons[entry['frame']] = entry['reason']
    if not isinstance(listed, list):
        problem('states/fixture-changes.json', 0, 'lock', 'must be a list')
    now = pkglib.fixture_checksums(states)
    differs = []
    for key in ('frames', 'canned_marks', 'canned_text'):
        a, b = now.get(key, {}), lock.get(key, {})
        for name in sorted(set(a) | set(b)):
            note('lock')
            if a.get(name) != b.get(name):
                differs.append(name)
    for name in differs:
        if name not in reasons:
            problem('states/states.json', 0, 'lock', 'the fixture of %s is not the one handed over (states/states.lock.json) and '
                    'states/fixture-changes.json has no entry for it' % name)
    for name in reasons:
        if name not in differs:
            problem('states/fixture-changes.json', 0, 'lock', '%s is listed, but its fixture is unchanged: remove the entry' % name)

for p in problems:
    print(p)
order = ('links', 'paths', 'sections', 'frames', 'rules', 'ids', 'mirrors', 'generated', 'lock')
print('%d files read; code files looked up in the %s' % (len(md_files), code_checked))
print('checked %s; %d problems' % (', '.join('%d %s' % (counts.get(k, 0), k) for k in order), len(problems)))
sys.exit(1 if problems else 0)
