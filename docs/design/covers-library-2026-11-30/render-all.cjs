const { chromium } = require('playwright'); const fs=require('fs');
const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
const AUTH=`font-family:'EB Garamond',Georgia,serif;font-size:16px;letter-spacing:.14em;text-transform:uppercase`;
const TT=(b,box,extra='')=>`<div id="t" data-h="${box.h}" style="position:absolute;left:${box.x}px;width:${box.w}px;top:${box.y}px;height:${box.h}px;display:flex;align-items:center;justify-content:center;text-align:center;${extra}">
  <div id="tt" style="font-family:${b.font},Georgia,serif;font-weight:${b.weight};font-style:${b.style};text-transform:${b.case};letter-spacing:${b.track};color:${b.ink};line-height:1.04;text-wrap:balance;max-width:${box.w}px">${esc(b.title).replace(/ (I{1,3}|IV|V|VI{0,3}|\d+)\b/g,'\u00a0$1').replace(/Part /g,'Part\u00a0').replace(/^(Henry|Richard) /,'$1\u00a0')}</div></div>`;
const L={
 band:(b,i)=>`<div class="c" style="background:${b.ground}">${TT(b,{x:30,y:30,w:480,h:160})}
   <div style="position:absolute;top:200px;left:0;right:0;text-align:center"><div style="width:58px;height:2px;background:${b.ink};margin:0 auto 10px"></div><div style="${AUTH};color:${b.ink}">${esc(b.author)}</div></div>
   <img src="${i}" style="position:absolute;left:0;top:262px;width:540px;height:548px;object-fit:cover;object-position:${b.pos}"><div style="position:absolute;left:0;right:0;top:262px;height:5px;background:${b.ink}"></div></div>`,
 arch:(b,i)=>`<div class="c" style="background:${b.ground}"><div style="position:absolute;inset:14px;border:1.5px solid ${b.ink};opacity:.55"></div>${TT(b,{x:34,y:40,w:472,h:160})}
   <div style="position:absolute;left:92px;top:214px;width:356px;height:482px;border-radius:178px 178px 4px 4px;overflow:hidden;box-shadow:0 0 0 3px ${b.ground},0 0 0 5px ${b.ink}"><img src="${i}" style="width:100%;height:100%;object-fit:cover;object-position:${b.pos}"></div>
   <div style="position:absolute;bottom:46px;left:0;right:0;text-align:center;color:${b.ink};${AUTH}">${esc(b.author)}</div></div>`,
 round:(b,i)=>`<div class="c" style="background:radial-gradient(120% 90% at 50% 40%,${b.ground},${b.ground2})">${TT(b,{x:34,y:44,w:472,h:160})}
   <div style="position:absolute;left:70px;top:226px;width:400px;height:400px;border-radius:50%;overflow:hidden;box-shadow:0 0 0 4px ${b.ground2},0 0 0 6px ${b.ink},0 0 0 14px ${b.ground2},0 0 0 15px ${b.ink}80">
     <img src="${i}" style="width:100%;height:100%;object-fit:cover;object-position:${b.pos};transform:scale(${b.zoom});transform-origin:${b.pos}"></div>
   <div style="position:absolute;bottom:68px;left:0;right:0;text-align:center;color:${b.ink}"><div style="width:22px;height:1.5px;background:${b.ink};margin:0 auto 14px"></div><span style="${AUTH}">${esc(b.author)}</span></div></div>`,
 full:(b,i)=>{const c=b.tint.join(',');return `<div class="c"><img src="${i}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">
   <div style="position:absolute;inset:0;background:linear-gradient(to bottom,rgba(${c},.94) 0%,rgba(${c},.88) 20%,rgba(${c},.5) 33%,rgba(${c},0) 46%,rgba(${c},0) 76%,rgba(${c},.8) 92%,rgba(${c},.9) 100%)"></div>
   ${TT(b,{x:34,y:40,w:472,h:170},`text-shadow:0 2px 10px rgba(${c},.9)`)}
   <div style="position:absolute;bottom:44px;left:0;right:0;text-align:center;color:${b.ink};${AUTH}">${esc(b.author)}</div></div>`},
 panel:(b,i)=>`<div class="c" style="background:${b.ground}"><img src="${i}" style="position:absolute;left:0;top:0;width:540px;height:556px;object-fit:cover;object-position:${b.pos}">
   <div style="position:absolute;left:0;right:0;top:556px;height:4px;background:${b.ink}"></div><div style="position:absolute;left:0;right:0;top:564px;height:1.5px;background:${b.ink}"></div>
   ${TT(b,{x:30,y:578,w:480,h:136})}<div style="position:absolute;bottom:36px;left:0;right:0;text-align:center;color:${b.ink};${AUTH}">${esc(b.author)}</div></div>`,
 plate:(b,i)=>`<div class="c" style="background:${b.ground}">${TT(b,{x:34,y:40,w:472,h:150})}
   <div style="width:58px;height:2px;background:${b.ink};position:absolute;left:241px;top:204px"></div>
   <div style="position:absolute;left:50px;top:236px;width:440px;height:390px;padding:9px;border:1.5px solid ${b.ink};background:${b.ground}"><img src="${i}" style="width:100%;height:100%;object-fit:cover;object-position:${b.pos};display:block"></div>
   <div style="position:absolute;bottom:56px;left:0;right:0;text-align:center;color:${b.ink};${AUTH}">${esc(b.author)}</div></div>`,
};
(async()=>{
  const D=process.argv[2], GF=process.argv[3], only=process.argv[4]; const plan=JSON.parse(fs.readFileSync(D+'/plan.json','utf8'));
  fs.mkdirSync(D+'/final',{recursive:true});
  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined;
  const br=await chromium.launch({executablePath:'/opt/pw-browsers/chromium',proxy}); const p=await br.newPage({viewport:{width:540,height:810}});
  for(const b of plan){ if(only&&b.id!==only)continue;
    const i='data:image/jpeg;base64,'+fs.readFileSync(`${D}/out/${b.id}.jpg`).toString('base64');
    const doc=html=>`<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?${GF}&display=block"><style>html,body{margin:0}.c{width:540px;height:810px;position:relative;overflow:hidden}</style>${html}`;
    const fit=async()=>p.evaluate(()=>{ const box=document.getElementById('t'), t=document.getElementById('tt'); const H=+box.dataset.h;
      let s=t.style.textTransform==='uppercase'?50:66; for(;s>=18;s-=1){ t.style.fontSize=s+'px'; if(t.scrollHeight<=H && t.scrollWidth<=box.clientWidth+1){ const r=document.createRange(); r.selectNodeContents(t); if([...r.getClientRects()].every(x=>x.right<=box.getBoundingClientRect().right+1)) break; } } return s; });
    if(b.layout==='full'){ await p.setContent(doc(L.full(b,i).replace('id="tt" style="','id="tt" style="visibility:hidden;')),{waitUntil:'networkidle'}); await p.evaluate(()=>document.fonts.ready); await fit();
      const r=await p.evaluate(()=>{const e=document.getElementById('tt').getBoundingClientRect();return {x:Math.max(0,Math.round(e.x)),y:Math.round(e.y),width:Math.round(e.width),height:Math.round(e.height)}}); await p.screenshot({path:`${D}/final/${b.id}-bg.png`,clip:r}); }
    await p.setContent(doc(L[b.layout](b,i)),{waitUntil:'networkidle'}); await p.evaluate(()=>document.fonts.ready); b.size=await fit(); await p.waitForTimeout(120);
    b.fontOk=await p.evaluate(f=>document.fonts.check('20px '+f),b.font);
    await p.locator('.c').screenshot({path:`${D}/final/${b.id}.png`}); console.log(b.id,b.layout,b.size,b.fontOk?'':'FONT MISSING');
  }
  fs.writeFileSync(D+'/plan.json',JSON.stringify(plan,null,1)); await br.close();
})();
