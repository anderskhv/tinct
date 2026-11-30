const { chromium } = require('playwright'); const fs=require('fs');
(async()=>{
  const D=process.argv[2]; const T=JSON.parse(fs.readFileSync(D+'/titles.json','utf8'));
  const img=id=>'data:image/jpeg;base64,'+fs.readFileSync(`${D}/${id}-2-painting.jpg`).toString('base64');
  const A=`font-family:'EB Garamond',Georgia,serif;font-size:16px;letter-spacing:.14em;text-transform:uppercase`;
  const L={
   'wind-in-the-willows':(i)=>`<div class="c" style="background:#e6c14e">
      <div style="position:absolute;top:0;left:0;right:0;height:262px;display:grid;place-content:center;text-align:center;color:#1d3a22">
        <div style="font:400 58px/1.0 'IM Fell English',Georgia,serif">The Wind<br>in the Willows</div>
        <div style="width:58px;height:2px;background:#1d3a22;margin:16px auto 12px"></div><div style="${A}">Kenneth Grahame</div></div>
      <img src="${i}" style="position:absolute;left:0;top:262px;width:540px;height:548px;object-fit:cover;object-position:50% 78%">
      <div style="position:absolute;left:0;right:0;top:262px;height:5px;background:#1d3a22"></div></div>`,
   'the-secret-garden':(i)=>`<div class="c" style="background:#f1e9d4">
      <div style="position:absolute;inset:14px;border:1.5px solid #2f5a2c;opacity:.55"></div>
      <div style="position:absolute;top:54px;left:0;right:0;text-align:center;color:#2a5229;font:italic 600 64px/.98 'Cormorant Garamond',Georgia,serif">The Secret<br>Garden</div>
      <div style="position:absolute;left:92px;top:214px;width:356px;height:482px;border-radius:178px 178px 4px 4px;overflow:hidden;box-shadow:0 0 0 3px #f1e9d4,0 0 0 5px #2f5a2c">
        <img src="${i}" style="width:100%;height:100%;object-fit:cover;object-position:46% 72%"></div>
      <div style="position:absolute;bottom:46px;left:0;right:0;text-align:center;color:#2a5229;${A}">Frances Hodgson Burnett</div></div>`,
   'a-little-princess':(i)=>`<div class="c" style="background:radial-gradient(120% 90% at 50% 40%,#1d2d4d,#111a2e)">
      <div style="position:absolute;top:64px;left:0;right:0;text-align:center;color:#dcb968;font:500 38px/1.2 'EB Garamond',Georgia,serif;letter-spacing:.16em;text-transform:uppercase">A Little<br>Princess</div>
      <div style="position:absolute;left:70px;top:222px;width:400px;height:400px;border-radius:50%;overflow:hidden;box-shadow:0 0 0 4px #111a2e,0 0 0 6px #dcb968,0 0 0 14px #111a2e,0 0 0 15px rgba(220,185,104,.5)">
        <img src="${i}" style="width:100%;height:100%;object-fit:cover;object-position:50% 86%;transform:scale(1.25);transform-origin:50% 80%"></div>
      <div style="position:absolute;bottom:70px;left:0;right:0;text-align:center;color:#dcb968"><div style="width:22px;height:1.5px;background:#dcb968;margin:0 auto 14px"></div><span style="${A}">Frances Hodgson Burnett</span></div></div>`,
   'arabian-nights':(i)=>{const c=T['arabian-nights'].tint.join(',');return `<div class="c"><img src="${i}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">
      <div style="position:absolute;inset:0;background:linear-gradient(to bottom,rgba(${c},.94) 0%,rgba(${c},.86) 16%,rgba(${c},.5) 30%,rgba(${c},0) 44%,rgba(${c},0) 76%,rgba(${c},.8) 92%,rgba(${c},.9) 100%)"></div>
      <div id="t" style="position:absolute;top:54px;left:34px;right:34px;text-align:center;color:#ffd27a;font:800 52px/1.05 'Playfair Display',Georgia,serif;text-shadow:0 2px 10px rgba(${c},.9)">The Arabian<br>Nights</div>
      <div style="position:absolute;bottom:44px;left:0;right:0;text-align:center;color:#ffd27a;${A}">Andrew Lang</div></div>`},
   'wonder-book-and-tanglewood-tales':(i)=>`<div class="c" style="background:#ebe5d8">
      <img src="${i}" style="position:absolute;left:0;top:0;width:540px;height:556px;object-fit:cover;object-position:50% 30%">
      <div style="position:absolute;left:0;right:0;top:556px;height:4px;background:#1b3a63"></div><div style="position:absolute;left:0;right:0;top:564px;height:1.5px;background:#1b3a63"></div>
      <div style="position:absolute;top:590px;left:0;right:0;text-align:center;color:#1b3a63;font:600 34px/1.22 'Cinzel',Georgia,serif;letter-spacing:.06em;text-transform:uppercase">A Wonder Book<br>and Tanglewood Tales</div>
      <div style="position:absolute;bottom:40px;left:0;right:0;text-align:center;color:#1b3a63;${A}">Nathaniel Hawthorne</div></div>`
  };
  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined;
  const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium',proxy});
  for(const id of Object.keys(L)){ const p=await b.newPage({viewport:{width:540,height:810}});
    await p.setContent(`<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600&family=Cormorant+Garamond:ital,wght@1,600&family=EB+Garamond:wght@400;500&family=IM+Fell+English&family=Playfair+Display:wght@800&display=block"><style>html,body{margin:0}.c{width:540px;height:810px;position:relative;overflow:hidden}</style>${L[id](img(id))}`,{waitUntil:'networkidle'});
    await p.evaluate(()=>document.fonts.ready); await p.waitForTimeout(300);
    await p.locator('.c').screenshot({path:`${D}/${id}-layout.png`}); await p.close(); console.log('wrote',id); }
  await b.close();
})();
