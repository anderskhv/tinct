import sys,json,colorsys,os
from PIL import Image
import numpy as np
S=sys.argv[1]; L=S+'/lib'; sys.path.insert(0,L); from scenes import SC,FONTS
books=[b for b in json.load(open(L+'/books.json')) if b['id'] in SC]
LAY=['full','band','arch','round','panel','plate']
def lin(c): c=np.array(c,dtype=float)/255; return np.where(c<=.03928,c/12.92,((c+.055)/1.055)**2.4)
def lum(rgb): return float(lin(rgb)@[.2126,.7152,.0722])
def cr(a,b): x,y=sorted([lum(a),lum(b)],reverse=True); return (x+.05)/(y+.05)
def hsv(h,s,v): return [int(round(c*255)) for c in colorsys.hsv_to_rgb(h%1,max(0,min(1,s)),max(0,min(1,v)))]
def hexs(c): return '#%02x%02x%02x'%tuple(c)
def accent(path):
    a=np.asarray(Image.open(path).convert('RGB').resize((64,96))).reshape(-1,3)/255.
    hs=np.array([colorsys.rgb_to_hsv(*p) for p in a]); m=(hs[:,1]>.28)&(hs[:,2]>.25)&(hs[:,2]<.95)
    if m.sum()<30: return .1,.3
    h=hs[m,0]; w=hs[m,1]*hs[m,2]; hist,edges=np.histogram(h,bins=24,range=(0,1),weights=w); k=int(hist.argmax())
    return (edges[k]+edges[k+1])/2, float(np.median(hs[m,1]))
def tint_dark(path):
    a=np.asarray(Image.open(path).convert('RGB')).astype(float); top=a[:int(a.shape[0]*.3)].reshape(-1,3); l=top@[.299,.587,.114]
    d=top[l<=np.percentile(l,25)].mean(0); d=d/max(1,d@[.299,.587,.114])*26; return [int(min(90,max(4,c))) for c in d]
def fix(ink,ground,step,target=7.0):
    h,s,v=colorsys.rgb_to_hsv(*[c/255 for c in ink])
    for _ in range(40):
        c=hsv(h,s,v)
        if cr(c,ground)>=target: return c
        v=max(0,min(1,v+step))
    return c
PAL={'band':['#e6c14e','#4fb7c0','#d9714f','#8fb36a','#c98bb0','#6f8fc9','#e09a3c','#b5a1d9','#5fae8f'],
 'paper':['#f1e9d4','#e9def2','#dfeae0','#f3e1d6','#dde6ef','#efe7c4','#f0dfe4','#e2ecea'],
 'cloth':['#4d1b33','#1d2d4d','#1f3d2e','#3a1f4d','#123b40','#5a1e1e','#2b2f5c']}
def hx(h): h=h.lstrip('#'); return [int(h[i:i+2],16) for i in (0,2,4)]
def hue(c): return colorsys.rgb_to_hsv(*[x/255 for x in c])[0]
def hd(a,b): d=abs(a-b)%1; return min(d,1-d)
recent={'band':[],'paper':[],'cloth':[]}
def pick(kind,h):
    opts=[c for c in PAL[kind] if c not in recent[kind][-4:]]
    c=min(opts,key=lambda c:hd(hue(hx(c)),h)); recent[kind].append(c); return hx(c)
plan=[]
for i,b in enumerate(books):
    p=f"{L}/out/{b['id']}.jpg"
    if not os.path.exists(p): continue
    lay=LAY[i%6]; h,s=accent(p); f=FONTS[SC[b['id']][0]]
    e={'id':b['id'],'title':b['title'].replace("\\'","'"),'author':b['author'].replace("\\'","'"),'layout':lay,'code':SC[b['id']][0],
       'font':f[0],'weight':f[1],'style':f[2],'case':f[3],'track':f[4],'pos':'50% 55%','zoom':1.1}
    if lay=='band':
        g=pick('band',h); gh=hue(g); ink=fix(hsv(gh,.8,.3),g,-.04)
    elif lay in ('arch','plate','panel'):
        g=pick('paper',h); gh=hue(g); ink=fix(hsv(gh,.75,.4),g,-.04)
    elif lay=='round':
        g=pick('cloth',h); gh=hue(g); e['ground2']=hexs([int(x*.6) for x in g]); ink=fix(hsv(gh,.3,.95) if i%2 else [220,185,104],g,+.03)
    else:
        e['tint']=tint_dark(p); g=e['tint']; ink=fix(hsv(h,.38,.97),g,+.03)
    if lay!='full': e['ground']=hexs(g)
    e['ink']=hexs(ink); e['contrast_ground']=round(cr(ink,g),1); plan.append(e)
json.dump(plan,open(L+'/plan.json','w'),indent=1); print(len(plan),'planned')
