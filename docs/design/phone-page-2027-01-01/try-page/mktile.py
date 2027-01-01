from PIL import Image
import numpy as np, os
a=np.asarray(Image.open('sheet.png').convert('RGB')).astype(float);h=a[...,1];f=a[...,0]-128
r=lambda m,y,x:np.roll(np.roll(m,-y,0),-x,1)
slope=(r(h,0,2)-r(h,0,-2))*.8+(r(h,2,0)-r(h,-2,0))*.6
s=slope/slope.std();fl=f
# relief under a light from the upper left, and the odd fibre; multiplied over the paper's own colour
v=.984+.0085*np.clip(s,-3,2.2)[...,None]*np.array([1,1,1.05])+np.minimum(fl,0)[...,None]*np.array([.0011,.0013,.0016])
im=Image.fromarray(np.uint8(np.clip(v,0,1)*255+.5))
out='app3d/app/src/lab/newReader/realism/paper-sheet.webp';im.save(out,quality=80,method=6)
b=np.asarray(Image.open(out)).astype(float)/255;print(os.path.getsize(out),b.mean((0,1)),b.std())
