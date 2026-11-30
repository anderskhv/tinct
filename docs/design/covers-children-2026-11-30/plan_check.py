import sys,json
from PIL import Image
import numpy as np
D=sys.argv[1]; P=D+'/plan.json'; plan=json.load(open(P))
def lin(c): c=np.array(c,dtype=float)/255; return np.where(c<=.03928,c/12.92,((c+.055)/1.055)**2.4)
def L(rgb): return lin(rgb)@[.2126,.7152,.0722]
def hx(h): h=h.lstrip('#'); return [int(h[i:i+2],16) for i in (0,2,4)]
mode=sys.argv[2]
for sh in plan['shelves']:
    for b in sh['books']:
        if mode=='tint' and b['layout']=='full':
            a=np.asarray(Image.open(f"{D}/{b['id']}-{b['pick']}-painting.jpg").convert('RGB')).astype(float)
            top=a[:int(a.shape[0]*.3)].reshape(-1,3); lum=top@[.299,.587,.114]
            dark=top[lum<=np.percentile(lum,25)].mean(0); dark=dark/max(1,dark@[.299,.587,.114])*26
            b['tint']=[int(min(90,max(4,c))) for c in dark]
        if mode=='check':
            ink=L(hx(b['ink']))
            if b['layout']=='full':
                bg=np.asarray(Image.open(f"{D}/{b['id']}-bg.png").convert('RGB')).astype(float).reshape(-1,3); g=np.percentile(lin(bg)@[.2126,.7152,.0722],98)
                cr=(max(ink,g)+.05)/(min(ink,g)+.05)
            else:
                g=L(hx(b['ground'])); cr=(max(ink,g)+.05)/(min(ink,g)+.05)
            b['contrast']=round(float(cr),1); print(f"{b['id']:34s} {b['layout']:6s} contrast {cr:4.1f}:1", 'OK' if cr>=4.5 else 'FAIL')
    if mode=='check':
        bs=sh['books']
        for x,y in zip(bs,bs[1:]):
            if x['layout']==y['layout'] or x['font']==y['font']: print('NEIGHBOUR CLASH',x['id'],y['id'])
if mode=='check':
    fonts=[b['font'] for s in plan['shelves'] for b in s['books']]; print('fonts used:',len(set(fonts)),'of',len(fonts),'books')
json.dump(plan,open(P,'w'),indent=1)
