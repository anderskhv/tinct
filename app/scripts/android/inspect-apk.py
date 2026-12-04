"""Inspect the cloud-built review APK; no inference or publication."""
import json, pathlib, zipfile, hashlib
apk=pathlib.Path('android/app/build/outputs/apk/debug/app-debug.apk')
out=pathlib.Path('artifacts/android');out.mkdir(parents=True,exist_ok=True)
# The trimmed APK (Dec 2026, scripts/android/native-assets.mjs) is about 47 MB; it was 178 MB. The budget
# leaves room for growth but fails if website-only or every-book art is bundled again.
BUDGET_BYTES=60*1000*1000
with zipfile.ZipFile(apk) as z:
    entries=sorted(z.infolist(),key=lambda i:i.file_size,reverse=True)
    names={i.filename for i in entries}
    groups={}
    for i in entries:
        parts=i.filename.split('/')
        key='/'.join(parts[:4]) if i.filename.startswith('assets/public/') else parts[0]
        group=groups.setdefault(key,{'uncompressedBytes':0,'compressedBytes':0,'files':0})
        group['uncompressedBytes']+=i.file_size;group['compressedBytes']+=i.compress_size;group['files']+=1
    report={'kind':'debug review baseline, not hardware-accepted release','apkBytes':apk.stat().st_size,'budgetBytes':BUDGET_BYTES,'sha256':hashlib.sha256(apk.read_bytes()).hexdigest(),'groups':groups,'largestFiles':[{'path':i.filename,'bytes':i.file_size} for i in entries[:40]]}
(out/'size-report.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2))
# What the trim must leave: the two bundled books read and look whole offline from first launch.
public='assets/public/'
for path in ['index.html','lab/library_2/index.html','native-books/index.json','native-books/bundled.json',
             'covers/v2/frankenstein.webp','covers/v2/bible.webp','lab/library_2/assets/frankenstein.jpg',
             'lab/library_2/assets/covers/frankenstein-480.webp','lab/library_2/assets/author-flaps/mary-shelley.jpg',
             'data/editions/frankenstein-original-en.json','data/editions-chapters/bible-kjv-en/manifest.json']:
    assert public+path in names,'bundled for offline first launch: '+path
# What it must remove: website-only pages and art, and the library films.
for prefix in ['assets/about-v20/','lab/try/','email-art/','lab/library_2/assets/scenes/','brand/20260921/books/',
               'brand/20261201/books/','covers/archive-2026-11/']:
    assert not any(name.startswith(public+prefix) for name in names),'website-only files are bundled again: '+prefix
assert report['apkBytes']<=BUDGET_BYTES,'APK is %d bytes, over the %d byte budget; see size-report.json'%(report['apkBytes'],BUDGET_BYTES)
