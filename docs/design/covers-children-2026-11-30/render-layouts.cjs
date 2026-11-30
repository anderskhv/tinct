const { chromium } = require('playwright'); const fs=require('fs');
/* Six cover layouts, one function each. A book row in plan.json picks a layout and its ground, ink and title type. */
const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
const AUTH=`font-family:'EB Garamond',Georgia,serif;font-size:16px;letter-spacing:.14em;text-transform:uppercase`;
const T=(b,extra='')=>`font-family:${b.font},Georgia,serif;font-weight:${b.weight};font-style:${b.style||'normal'};font-size:${b.size}px;line-height:${b.lh};letter-spacing:${b.track};text-transform:${b.case};color:${b.ink};${extra}`;
const title=b=>b.title.split('|').map(esc).join('<br>');
const L={
 band:(b,i)=>`<div class="c" style="background:${b.ground}"><div style="position:absolute;top:0;left:0;right:0;height:262px;display:grid;place-content:center;text-align:center">
   <div id="t" style="${T(b)}">${title(b)}</div><div style="width:58px;height:2px;background:${b.ink};margin:16px auto 12px"></div><div style="${AUTH};color:${b.ink}">${esc(b.author)}</div></div>
   <img src="${i}" style="position:absolute;left:0;top:262px;width:540px;height:548px;object-fit:cover;object-position:${b.pos}"><div style="position:absolute;left:0;right:0;top:262px;height:5px;background:${b.ink}"></div></div>`,
 arch:(b,i)=>`<div class="c" style="background:${b.ground}"><div style="position:absolute;inset:14px;border:1.5px solid ${b.ink};opacity:.55"></div>
   <div id="t" style="position:absolute;top:54px;left:20px;right:20px;text-align:center;${T(b)}">${title(b)}</div>
   <div style="position:absolute;left:92px;top:214px;width:356px;height:482px;border-radius:178px 178px 4px 4px;overflow:hidden;box-shadow:0 0 0 3px ${b.ground},0 0 0 5px ${b.ink}"><img src="${i}" style="width:100%;height:100%;object-fit:cover;object-position:${b.pos}"></div>
   <div style="position:absolute;bottom:46px;left:0;right:0;text-align:center;color:${b.ink};${AUTH}">${esc(b.author)}</div></div>`,
 round:(b,i)=>`<div class="c" style="background:radial-gradient(120% 90% at 50% 40%,${b.ground},${b.ground2})">
   <div id="t" style="position:absolute;top:60px;left:20px;right:20px;text-align:center;${T(b)}">${title(b)}</div>
   <div style="position:absolute;left:70px;top:226px;width:400px;height:400px;border-radius:50%;overflow:hidden;box-shadow:0 0 0 4px ${b.ground2},0 0 0 6px ${b.ink},0 0 0 14px ${b.ground2},0 0 0 15px ${b.ink}80">
     <img src="${i}" style="width:100%;height:100%;object-fit:cover;object-position:${b.pos};transform:scale(${b.zoom||1});transform-origin:${b.pos}"></div>
   <div style="position:absolute;bottom:68px;left:0;right:0;text-align:center;color:${b.ink}"><div style="width:22px;height:1.5px;background:${b.ink};margin:0 auto 14px"></div><span style="${AUTH}">${esc(b.author)}</span></div></div>`,
 full:(b,i)=>{const c=b.tint.join(',');return `<div class="c"><img src="${i}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">
   <div style="position:absolute;inset:0;background:linear-gradient(to bottom,rgba(${c},.94) 0%,rgba(${c},.86) 16%,rgba(${c},.5) 30%,rgba(${c},0) 44%,rgba(${c},0) 76%,rgba(${c},.8) 92%,rgba(${c},.9) 100%)"></div>
   <div id="t" style="position:absolute;top:54px;left:34px;right:34px;text-align:center;${T(b,`text-shadow:0 2px 10px rgba(${c},.9)`)}">${title(b)}</div>
   <div style="position:absolute;bottom:44px;left:0;right:0;text-align:center;color:${b.ink};${AUTH}">${esc(b.author)}</div></div>`},
 panel:(b,i)=>`<div class="c" style="background:${b.ground}"><img src="${i}" style="position:absolute;left:0;top:0;width:540px;height:556px;object-fit:cover;object-position:${b.pos}">
   <div style="position:absolute;left:0;right:0;top:556px;height:4px;background:${b.ink}"></div><div style="position:absolute;left:0;right:0;top:564px;height:1.5px;background:${b.ink}"></div>
   <div id="t" style="position:absolute;top:590px;left:0;right:0;text-align:center;${T(b)}">${title(b)}</div>
   <div style="position:absolute;bottom:40px;left:0;right:0;text-align:center;color:${b.ink};${AUTH}">${esc(b.author)}</div></div>`,
 plate:(b,i)=>`<div class="c" style="background:${b.ground}">
   <div id="t" style="position:absolute;top:58px;left:24px;right:24px;text-align:center;${T(b)}">${title(b)}</div>
   <div style="width:58px;height:2px;background:${b.ink};position:absolute;left:241px;top:200px"></div>
   <div style="position:absolute;left:50px;top:236px;width:440px;height:390px;padding:9px;border:1.5px solid ${b.ink};background:${b.ground}"><img src="${i}" style="width:100%;height:100%;object-fit:cover;object-position:${b.pos};display:block"></div>
   <div style="position:absolute;bottom:56px;left:0;right:0;text-align:center;color:${b.ink};${AUTH}">${esc(b.author)}</div></div>`,
};
(async()=>{
  const D=process.argv[2]; const plan=JSON.parse(fs.readFileSync(D+'/plan.json','utf8'));
  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined;
  const br=await chromium.launch({executablePath:'/opt/pw-browsers/chromium',proxy});
  for(const sh of plan.shelves) for(const b of sh.books){
    const i='data:image/jpeg;base64,'+fs.readFileSync(`${D}/${b.id}-${b.pick}-painting.jpg`).toString('base64');
    const p=await br.newPage({viewport:{width:540,height:810}});
    const doc=html=>`<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?${plan.fonts}&display=block"><style>html,body{margin:0}.c{width:540px;height:810px;position:relative;overflow:hidden}</style>${html}`;
    if(b.layout==='full'){ // painting alone under the title box, for the contrast check
      await p.setContent(doc(L.full(b,i).replace('id="t" style="','id="t" style="visibility:hidden;')),{waitUntil:'networkidle'}); await p.evaluate(()=>document.fonts.ready);
      const r=await p.evaluate(()=>{const e=document.getElementById('t').getBoundingClientRect();return {x:Math.round(e.x),y:Math.round(e.y),width:Math.round(e.width),height:Math.round(e.height)}});
      await p.screenshot({path:`${D}/${b.id}-bg.png`,clip:r}); }
    await p.setContent(doc(L[b.layout](b,i)),{waitUntil:'networkidle'}); await p.evaluate(()=>document.fonts.ready); await p.waitForTimeout(300);
    const ok=await p.evaluate(f=>document.fonts.check('20px '+f),b.font);
    await p.locator('.c').screenshot({path:`${D}/${b.id}-final.png`}); await p.close(); console.log(b.id,b.layout,'font',ok);
  }
  await br.close();
})();
