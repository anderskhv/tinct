#!/usr/bin/env python3
# What this file is: the generator of states/STATES.md. STATES.md is the rendering of states/states.json for people.
# When to run it: after any change to states/states.json or to ERRATA.md.
#
#   python3 -I docs/design/reader-redesign/build/check/make-states-md.py                 writes states/STATES.md
#   python3 -I docs/design/reader-redesign/build/check/make-states-md.py --check         exit 1 when STATES.md differs
#   python3 -I docs/design/reader-redesign/build/check/make-states-md.py --slices        prints the slice table of SLICES.md
#   python3 -I docs/design/reader-redesign/build/check/make-states-md.py --sync-errata   copies ERRATA.md's rows into
#                                                                                        states.json, then writes STATES.md
#   python3 -I docs/design/reader-redesign/build/check/make-states-md.py --lock          rewrites states/states.lock.json
#                                                                                        (the designer runs this, never the coder)
# It reads and writes files inside the package only. It needs Python 3.

import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pkglib  # noqa: E402

PKG = pkglib.PKG
STATES_JSON = PKG / 'states' / 'states.json'
STATES_MD = PKG / 'states' / 'STATES.md'
LOCK = PKG / 'states' / 'states.lock.json'
SLICE_NAMES = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7']


def ranges(ids):
    """['F001','F002','F003','F007'] -> 'F001–F003, F007'"""
    nums = sorted(int(i[1:]) for i in ids)
    out, start, prev = [], None, None
    for n in nums + [None]:
        if start is None:
            start = prev = n
        elif n is not None and n == prev + 1:
            prev = n
        else:
            out.append(f'F{start:03d}' if start == prev else (f'F{start:03d}, F{prev:03d}' if prev == start + 1 else f'F{start:03d}–F{prev:03d}'))
            start = prev = n
    return ', '.join(out)


def cell(text):
    return str(text).replace('|', '\\|').replace('\n', ' ')


def slice_table(states):
    frames = states['frames']
    names = {f['slice']: f['slice_name'] for f in frames}
    lines = ['| Slice | Frames built in it | Frames judged in it | Built in it, judged later |', '|---|---|---|---|',
             '| S0 foundations | 0 | 0 | S0 builds the switch, the tokens and the state page; it has no frame |']
    for s in SLICE_NAMES:
        built = [f for f in frames if f['slice'] == s]
        judged = [f for f in frames if f['judged_in'] == s]
        later = {}
        for f in built:
            if f['judged_in'] != s:
                later.setdefault(f['judged_in'], []).append(f['id'])
        later_text = '; '.join(f'{k}: {ranges(v)}' for k, v in sorted(later.items())) or 'none'
        lines.append(f'| {names[s]} | {len(built)} | {len(judged)} | {later_text} |')
    return '\n'.join(lines)


def sample_table(states):
    lines = ['| Slice | The 12 frames the owner looks at |', '|---|---|']
    for s in SLICE_NAMES:
        ids = [f['id'] for f in states['frames'] if f['judged_in'] == s and f.get('owner_sample')]
        lines.append(f'| {s} | {", ".join(ids)} |')
    return '\n'.join(lines)


def head(states):
    frames = states['frames']
    status = {}
    for f in frames:
        status[f['production']['status']] = status.get(f['production']['status'], 0) + 1
    kinds = {}
    for f in frames:
        kinds.setdefault(f['compare'], []).append(f['id'])
    key_frames = {}
    for f in frames:
        for k in f['fixture'].get('state', {}):
            key_frames.setdefault(k, []).append(f['id'])
    out = []
    w = out.append
    w('# State map — every designed frame tied to the live code')
    w('')
    w('What this file is: one block per frame, F001 to F351, saying what the frame shows, where that state lives in the production reader, the exact copy, what to change, and the fixture that makes the state page show it.')
    w('When to read it: before building a frame, and whenever you need the production file and line behind something a frame shows.')
    w('This file is generated from [`states.json`](states.json) by `../build/check/make-states-md.py`. Never edit it by hand: edit `states.json` and run the generator. `../build/check/check-refs.py` fails when the two differ.')
    w('The tour of the live reader is [`PRODUCTION-MAP.md`](PRODUCTION-MAP.md). Behaviour production does not have is in [`NEW-BEHAVIOUR.md`](NEW-BEHAVIOUR.md).')
    w('')
    w('## What wins')
    w('')
    w('1. [`../DESIGN-RULES.md`](../DESIGN-RULES.md), then [`../spec/INTERACTION.md`](../spec/INTERACTION.md) and [`../spec/MOTION.md`](../spec/MOTION.md), then the files in [`../tokens/`](../tokens/) for colours, sizes and positions, then this file, then the frame\'s picture ([`../README.md`](../README.md) § 4).')
    w('2. A frame listed in [`../ERRATA.md`](../ERRATA.md) carries the table **Errata** in its block. Build the ruling, not the picture.')
    w('3. All code references are repo-relative paths on `origin/main` at `19b8f1e`. Lines move: if a line no longer matches, search for the quoted name.')
    w('')
    w('## How to read an entry')
    w('')
    w('| Part | In `states.json` | Meaning |')
    w('|---|---|---|')
    w('| First line | `png`, `device`, `layout`, `theme`, `edition`, `production.status`, `slice`, `judged_in`, `compare`, `owner_sample` | The picture, the device and layout, the theme, the edition shown, the status word (below), the slice that builds it, the slice that judges it, how the compare script judges it, and whether it is one of the owner\'s sample frames. |')
    w('| Shows | `what_it_shows` | What is on the picture, read from the full-size picture. |')
    w('| Errata | `errata` | The rows of [`../ERRATA.md`](../ERRATA.md) that name this frame: what the frame shows, what to build, the rule. |')
    w('| Code | `production.components` | The production files and lines that draw this state today. |')
    w('| Condition in code | `production.condition` | The state or expression in production that makes it appear. |')
    w('| Reach it | `production.reach` | How to get there in the running app. "Needs a fixture" means it cannot be reached by hand reliably. |')
    w('| Change | `changes` | Exactly what to change from production. |')
    w('| Copy | `copy` | Every UI string the frame shows, as the screen shows it, with the errata applied: where a ruling replaces the frame\'s words, the list holds the ruling\'s words. `production` = the string exists in production (source given). `new` = add it as a new row of `READER_COPY` in `app/src/i18n/readerCopy.ts` ([`../build/TESTS.md`](../build/TESTS.md) § 5). A string that is covered or outside the frame is not listed. |')
    w('| Wording rulings | `copy_rulings` | Where the picture and production disagree on words, which one wins. |')
    w('| Sample text | `content` | Text in the frame that is not UI copy: book titles, questions, answers, notes, times. It belongs in the canned files. |')
    w('| Data | `data_needs` | Data the frame needs that the app does not have. Details in [`../build/DATA.md`](../build/DATA.md). |')
    w('| Judged in | `judged_in`, `judged_in_why` | The first slice in which everything the frame shows exists. The frame counts towards that slice\'s acceptance, not its home slice\'s ([`../SLICES.md`](../SLICES.md)). |')
    w('| Fixture | `fixture` | The state page fixture, in the schema of [`../build/STATE-PAGE.md`](../build/STATE-PAGE.md) § 3. The bullets under it (`fixture_notes`) explain it. |')
    w('| — | `component_state` | (JSON only.) The same state in production\'s own names (hook and state variable names). A reading aid; the harness does not read it. |')
    w('')
    w('## Status words')
    w('')
    w('| Word | Meaning | Frames |')
    w('|---|---|---|')
    w(f'| `restyle` | Production has this state with this behaviour. Change the look; change wording only where the Copy table says so. | {status.get("restyle", 0)} |')
    w(f'| `changed` | Production has the state, but its structure, placement or behaviour changes. The Change list says how. | {status.get("changed", 0)} |')
    w(f'| `new` | Production has no such state. Build it. Each is explained in [`NEW-BEHAVIOUR.md`](NEW-BEHAVIOUR.md). | {status.get("new", 0)} |')
    w('')
    w('## Slices')
    w('')
    w('`slice` is the slice that builds the frame\'s own subject. `judged_in` is the first slice in which everything the frame shows exists; it is never earlier than `slice`. The frame must pass compare in `judged_in`. `states.json` wins over the table in [`../SLICES.md`](../SLICES.md).')
    w('')
    w(slice_table(states))
    w('')
    w('How `judged_in` is set: the home slice; S3 when the frame shows highlights, notes or the selection bar; S4 when it shows saved AI cards, an AI card, chat or Talk; S5 when it shows the audio ribbon. The latest of these wins. A control that is only drawn (the header ▶, the "⁂ primer · summary" line, a "summary" link) does not move a frame: build the control in the frame\'s home slice and let it do nothing until its own slice.')
    w('')
    w('How each frame is compared:')
    w('')
    w('| `compare` | Frames |')
    w('|---|---|')
    for k in ('pixel', 'structural', 'manual'):
        ids = kinds.get(k, [])
        w(f'| `{k}` | {len(ids)}' + ('' if k == 'pixel' else f': {ranges(ids)}') + ' |')
    w('')
    w('The owner\'s sample (`owner_sample`): twelve frames per slice that the owner looks at on the committed contact sheet ([`../build/COMPARE.md`](../build/COMPARE.md) § 7).')
    w('')
    w(sample_table(states))
    w('')
    w('## Copy rules that hold in every frame')
    w('')
    w('| Subject | Rule |')
    w('|---|---|')
    w('| Case | A Copy table gives the string as the screen shows it. Where a production string is shown in another case (small caps, capitals), the row says "production spells it …": keep production\'s string and let CSS set the case. Text checks are exact: a `text` check compares the string as the reader sees it, which is the string of the Copy table; a `domText` check compares the string as stored, which is the spelling the row gives after "production spells it" ([`../build/COMPARE.md`](../build/COMPARE.md) § 6, "Capitals and small caps"). |')
    w('| Production wording | Where production has a string for the state, production\'s words are used (rule 12.1). A new string is used only where the row says `new`. |')
    w('| Edition names | One format: style, " · ", year: "original · 1851", "butler · 1900". When the registry label has no year the style stands alone: "original" (rule 15.6a). Modern English is "modern english · ai". Bible translations use a short name in the header ("Berean Standard", "WEB Catholic") and the registry label in lists ("Berean Standard Bible"). An uploaded book has no edition part. |')
    w('| Header | "Moby-Dick · Chapter 1 — Loomings · original · 1851 ∨" on desktop: one ∨, at the end of the string (rule 9.1). The dimmed header shows "Moby-Dick · Chapter 1 — Loomings" and no ∨ (rule 5.4). The phone pill is "1 · Loomings ∨": the name is cut with "…", the number never. |')
    w('| Chapter head line | "⁂ primer · summary" under every chapter head. Never "primer for chapter 2". |')
    w('| Chapter end line | "summary · next chapter →". On the spread "next chapter →" is left out when the next chapter starts on the facing page (rule 8.4). |')
    w('| Foot | Desktop: "14% of chapter" (production `foot.chapterPercent`); it stays while a panel is open (rule 5.8). Phone: "page 3 of 20 · 14% of chapter" in every mode (rule 7.3). Plays and letters use their unit word: "of scene", "of letter". |')
    w('| Notes list | "Notes & highlights". The words "Notebook" and "Highlights & notes" leave the UI. |')
    w('| Note card | "your note". After removal: "note removed · undo". |')
    w('| Narration label | "ai narration · {chapter title}", from production\'s "AI narration". |')
    w('| End of the book | "back to the library" on the ribbon and on The End page (rule 13.4a). |')
    w('| Guest lines | A quiet italic line with a small-caps link: "keep your place on every device · create a free account". No filled button, no "not now" (rule 12.2). |')
    w('| Premium | No frame shows a lock or the word "Premium" on a feature (rule 12.4). |')
    w('')
    w('## Fixtures')
    w('')
    w('1. Every `fixture` follows [`../build/STATE-PAGE.md`](../build/STATE-PAGE.md) § 3. `slice`, `judged_in` and `compare` sit beside it.')
    w('2. `place.page` is production\'s page index within the chapter: single pages counted from 0, where 0 is the page with the chapter head. On the spread it is the index of the left-hand page; chapter 1\'s blank left page is not counted, so in chapter 1 the spread of folios 2 and 3 is page 1. For the `pages` edition of a reader\'s own PDF it is the PDF\'s own page number, counted from 1.')
    w('3. `from` and `to` in `marks` and in `select` steps are character offsets in the paragraph\'s text; `anchor` is the text between them. `../build/check/validate-fixtures.mjs` checks every anchor against the edition\'s text or the text set.')
    w('4. Steps use only the test ids of STATE-PAGE.md § 6. Every fixture passes `node docs/design/reader-redesign/build/check/validate-fixtures.mjs`.')
    w('5. The fixtures are fixed. Their checksums are in [`states.lock.json`](states.lock.json). A fixture is changed only as [`../build/COMPARE.md`](../build/COMPARE.md) § 7 says.')
    w('6. `component_state` in `states.json` gives the same state in production\'s names where production has the state, and in plain new names (`frontMatter`, `firstOpening`, `opening`) where it does not. It is for whoever writes the harness.')
    w('7. A fixture with no `place` whose first step waits for `nr-title-page` is a first opening of the book: the state page opens the book with the first-opening mark in the hand-off, so the reader starts on the title page ([`NEW-BEHAVIOUR.md`](NEW-BEHAVIOUR.md) N-48, N-49). A fixture with `place.front: "last"` is also a first opening, taken on the last spread of the title-and-introduction pages (F008). Every other fixture opens at its `place`, as a book already begun.')
    w('')
    w('### Named mark sets (`canned_marks` in `states.json`)')
    w('')
    w('The harness reads these sets from `states.json`; nobody writes them by hand. Every mark has `id`, `paragraph`, `from`, `to`, `kind` and `anchor` (STATE-PAGE.md § 3).')
    w('')
    w('| Set | Marks | What it is | Frames |')
    w('|---|---|---|---|')
    for name, s in states.get('canned_marks', {}).items():
        users = [f['id'] for f in frames if f['fixture'].get('state', {}).get('marks') == name]
        w(f'| `{name}` | {len(s["marks"])} | {cell(s["what"])} | {ranges(users) if users else "none"} |')
    w('')
    w('### Named text sets (`canned_text` in `states.json`)')
    w('')
    w('| Set | Paragraphs | What it is | Frames |')
    w('|---|---|---|---|')
    for name, s in states.get('canned_text', {}).items():
        users = [f['id'] for f in frames if f['fixture'].get('state', {}).get('text') == name]
        w(f'| `{name}` | {len(s["paragraphs"])} | {cell(s["what"])} | {ranges(users) if users else "none"} |')
    w('')
    w('### Canned files the coder writes (`canned_files` in `states.json`)')
    w('')
    w('These files hold chat turns, AI answers and uploaded books. Their text is the sample text of the frames that use them (the block **Sample text** and the frame\'s skeleton in `../build/compare/skeletons/`). A file is due in the slice that first judges a frame using it.')
    w('')
    w('| File (under `app/scripts/reader-states/canned/`) | Content | Frames | Due in |')
    w('|---|---|---|---|')
    for name, s in states.get('canned_files', {}).items():
        due = min((f['judged_in'] for f in frames if f['id'] in s['frames']), default='—')
        w(f'| `{name}` | {cell(s["what"])} | {ranges(s["frames"])} | {due} |')
    w('')
    w('### Fixture keys in use')
    w('')
    w('Every key is defined in STATE-PAGE.md § 3. This table says which frames use it.')
    w('')
    w('| Key | Frames |')
    w('|---|---|')
    for k in sorted(key_frames):
        ids = key_frames[k]
        w(f'| `{k}` | {len(ids)}: {ranges(ids)} |')
    w('')
    w('## Sections')
    w('')
    w('| Section | Frames | restyle | changed | new |')
    w('|---|---|---|---|---|')
    order = []
    for f in frames:
        if f['section'] not in order:
            order.append(f['section'])
    for s in order:
        fs = [f for f in frames if f['section'] == s]
        c = {k: sum(1 for f in fs if f['production']['status'] == k) for k in ('restyle', 'changed', 'new')}
        w(f'| [{fs[0]["section_title"]}](#{s}) | {ranges([f["id"] for f in fs])} ({len(fs)}) | {c["restyle"]} | {c["changed"]} | {c["new"]} |')
    w('')
    return out


def block(f):
    out = []
    w = out.append
    w(f'<a id="{f["id"].lower()}"></a>')
    w(f'### {f["id"]} — {f["name"]}')
    w('')
    first = [f'[picture]({f["png"]})', f['device'], f['layout'], f'theme {f["theme"]}', f'edition {f["edition"]}',
             f'**{f["production"]["status"]}**', f'built in {f["slice_name"]}', f'judged in {f["judged_in"]}', f'compare: {f["compare"]}']
    if f.get('owner_sample'):
        first.append('owner\'s sample')
    w(' · '.join(first))
    w('')
    if f.get('caption'):
        w(f'Caption on the board: {f["caption"]}')
        w('')
    w(f'**Shows.** {f["what_it_shows"]}')
    w('')
    if f.get('errata'):
        w('**Errata.** Build the ruling, not the picture.')
        w('')
        w('| The frame shows | Build | Rule |')
        w('|---|---|---|')
        for e in f['errata']:
            w(f'| {cell(e["shows"])} | {cell(e["build"])} | {cell(e["rule"])} |')
        w('')
    w('**Code.**')
    for c in f['production']['components']:
        w(f'- {c}')
    w('')
    w(f'**Condition in code.** {f["production"]["condition"]}')
    w('')
    w(f'**Reach it.** {f["production"]["reach"]}')
    w('')
    w('**Change.**')
    for n, c in enumerate(f['changes'], 1):
        w(f'{n}. {c}')
    w('')
    if f.get('copy'):
        w('**Copy.**')
        w('')
        w('| String | Status | Source or note |')
        w('|---|---|---|')
        for c in f['copy']:
            w(f'| {cell(c["text"])} | {c["status"]} | {cell(c.get("source") or c.get("note") or "")} |')
        w('')
    if f.get('copy_note'):
        w(f'**Copy note.** {f["copy_note"]}')
        w('')
    if f.get('copy_rulings'):
        w('**Wording rulings.**')
        for c in f['copy_rulings']:
            w(f'- {c}')
        w('')
    if f.get('content'):
        w('**Sample text.**')
        for c in f['content']:
            w(f'- {c}')
        w('')
    w('**Data.**')
    for c in f['data_needs']:
        w(f'- {c}')
    w('')
    if f.get('judged_in_why'):
        w(f'**Judged in.** {f["judged_in_why"]}')
        w('')
    w('**Fixture.**')
    w('')
    w('```json')
    w(json.dumps(f['fixture'], ensure_ascii=False))
    w('```')
    for c in f.get('fixture_notes', []):
        w(f'- {c}')
    w('')
    return out


def render(states):
    out = head(states)
    section = None
    for f in states['frames']:
        if f['section'] != section:
            section = f['section']
            out.append(f'<a id="{section}"></a>')
            out.append(f'## {f["section_title"]} (`{section}`)')
            out.append('')
        out += block(f)
    return '\n'.join(out).rstrip('\n') + '\n'


def write_states(states):
    STATES_JSON.write_text(json.dumps(states, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')


def main():
    args = sys.argv[1:]
    states = pkglib.load_states()
    if '--slices' in args:
        print(slice_table(states))
        print()
        print(sample_table(states))
        return 0
    if '--lock' in args:
        lock = json.loads(LOCK.read_text(encoding='utf-8'))
        lock.update(pkglib.fixture_checksums(states))
        LOCK.write_text(json.dumps(lock, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
        print('wrote states/states.lock.json')
        return 0
    if '--sync-errata' in args:
        by_frame = pkglib.errata_by_frame()
        for f in states['frames']:
            f.pop('errata', None)
            if f['id'] in by_frame:
                f['errata'] = by_frame[f['id']]
        write_states(states)
        print('wrote errata into states/states.json')
    text = render(states)
    if '--check' in args:
        current = STATES_MD.read_text(encoding='utf-8') if STATES_MD.exists() else ''
        if current != text:
            print('states/STATES.md differs from what states/states.json generates. Run make-states-md.py.')
            return 1
        print('states/STATES.md matches states/states.json')
        return 0
    STATES_MD.write_text(text, encoding='utf-8')
    print(f'wrote states/STATES.md ({text.count(chr(10))} lines)')
    return 0


if __name__ == '__main__':
    sys.exit(main())
