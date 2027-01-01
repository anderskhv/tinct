const {chromium}=require('playwright');const {buildSync}=require('./app3d/app/node_modules/esbuild');const fs=require('fs');(async()=>{
const js=buildSync({entryPoints:['app3d/app/src/lab/newReader/book3d/paper.ts'],bundle:true,format:'iife',globalName:'P',write:false}).outputFiles[0].text;
const b=await chromium.launch(),p=await b.newPage();await p.goto('about:blank');await p.addScriptTag({content:js});
const u=await p.evaluate(async()=>{await P.makePaper();return P.paperSheet().toDataURL('image/png')});fs.writeFileSync('sheet.png',Buffer.from(u.split(',')[1],'base64'));await b.close()})()
