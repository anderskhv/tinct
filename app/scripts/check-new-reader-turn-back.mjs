#!/usr/bin/env node
/**
 * Turning back into the previous chapter, then reloading, opens the page turned back to (its last page), not the
 * chapter's first (found in the UX check of 25 Dec 2026: the turn landed on the page without saving it).
 * Desktop in Chromium and WebKit, a phone and an upright iPad, against a served build:
 *   node scripts/check-new-reader-turn-back.mjs --base http://127.0.0.1:3210
 */
import { chromium, webkit } from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'

const at=process.argv.indexOf('--base'),O=at>0?process.argv[at+1]:'http://127.0.0.1:3210'
let failed=false
const cases=[['desk-c',chromium,{viewport:{width:1440,height:900}},'jane-eyre',2],['desk-w',webkit,{viewport:{width:1440,height:900}},'hamlet',3],['phone-w',webkit,{viewport:{width:390,height:844},hasTouch:true,isMobile:true},'jane-eyre',2],['ipad-w',webkit,{viewport:{width:820,height:1180},hasTouch:true},'jane-eyre',2]]
const vis=p=>p.evaluate(()=>{const o=[];for(const e of document.querySelectorAll('.lab-hearing-word')){const r=e.getBoundingClientRect();if(r.width&&r.x>=0&&r.right<=innerWidth&&r.y>30&&r.bottom<innerHeight){const m=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);if(m&&(m===e||e.contains(m)||m.contains(e)))o.push(e.textContent)}if(o.length>14)break}return o.join(' ')})
const place=(p,b)=>p.evaluate(b=>Object.entries(localStorage).filter(([k,v])=>/place|position/i.test(k)&&v.includes(b)).map(([k,v])=>k+'='+(v.match(/"(?:sequentialChapter|paragraphIndex|wordIndex)":\d+/g)||[]).slice(0,3).join(',')).join(' ; ').slice(0,300),b)
await Promise.all(cases.map(async([n,e,o,b,c])=>{const br=await markInternal(await e.launch({headless:true})),x=await br.newContext({...o,serviceWorkers:'block'}),p=await x.newPage()
 try{await p.goto(`${O}/reader?book=${b}&chapter=${c}&sharedReader=1&newReader=1`);await p.waitForSelector('[data-reader-ready="true"]',{timeout:20000});await p.waitForTimeout(3500)
 const s=await vis(p)
 if(o.hasTouch)await p.touchscreen.tap(o.viewport.width*.06,o.viewport.height*.55);else await p.keyboard.press('ArrowLeft')
 await p.waitForTimeout(4000);const a=await vis(p),pa=await place(p,b)
 await p.reload();await p.waitForSelector('[data-reader-ready="true"]',{timeout:20000});await p.waitForTimeout(3500);const z=await vis(p)
 if(a===s||a!==z)failed=true;console.log(`${a!==s&&a===z?'ok  ':'FAIL'} ${n}\n   start ${s.slice(0,60)}\n   back  ${a.slice(0,60)}\n   again ${z.slice(0,60)}\n   ${pa}`)}catch(er){failed=true;console.log('FAIL',n,String(er).slice(0,200))}
 await br.close()}))
process.exit(failed?1:0)
