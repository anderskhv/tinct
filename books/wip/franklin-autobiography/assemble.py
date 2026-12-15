import json,glob,sys
en=json.load(open('autobiography-of-benjamin-franklin-modern-en.json'))
out={'chapters':[],'sections':[]}
titles=json.load(open('da/titles.json'))
for c in en['chapters']:
    n=c['number']
    try: ps=json.load(open('da/ch%02d.json'%n))
    except FileNotFoundError: break
    out['chapters'].append({'number':n,'title':titles[str(n)],'paragraphs':ps})
done={c['number'] for c in out['chapters']}
secs=[{'title':'Del %d'%(i+1),'chapters':[n for n in s['chapters'] if n in done]} for i,s in enumerate(en['sections'])]
out['sections']=[s for s in secs if s['chapters']]
json.dump(out,open('autobiography-of-benjamin-franklin-modern-da.json','w'),ensure_ascii=False,indent=1)
