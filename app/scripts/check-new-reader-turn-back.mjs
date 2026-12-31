#!/usr/bin/env node
/**
 * Turning back into the previous chapter, then reloading, opens the page turned back to (its last page), not the
 * chapter's first (found in the UX check of 25 Dec 2026: the turn landed on the page without saving it).
 * Reloaded at once too, before the chapter's pages are laid out (a slow phone): its end, never its first paragraph.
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
// While the chapter's end is still being laid out the reader says so itself (data-reader-ready="false"): not yet the page.
const ready=p=>p.evaluate(()=>document.querySelector('.lab')?.dataset.readerReady==='true')
// The reader says it is ready, read in the page's own world: a boolean, polled. waitForSelector found the ready reader and then
// had to hand its element over to the page's world, and in WebKit that hand-over can stall: on 31 Dec 2026 desk-w timed out
// after its call log read "locator resolved to visible <div … data-reader-ready="true">" (PR run 52925557257).
const readerUp=p=>p.waitForFunction(()=>document.querySelector('[data-reader-ready="true"]')?.getClientRects().length>0,null,{timeout:20000,polling:100})
// The page once it stands still: the same words and the same saved place for 2 s. A slow machine lays the chapter's end out
// in steps, and a page read in between is not the page the reader is left with.
const still=async(p,b)=>{let was='',since=Date.now();for(const end=Date.now()+25000;Date.now()<end;){const now=await vis(p)+'|'+await place(p,b);if(now!==was||!await ready(p)){was=now;since=Date.now()}else if(now[0]!=='|'&&Date.now()-since>=2000)break;await p.waitForTimeout(250)}return vis(p)}
await Promise.all(cases.map(async([n,e,o,b,c])=>{const br=await markInternal(await e.launch({headless:true})),x=await br.newContext({...o,serviceWorkers:'block'}),p=await x.newPage()
 try{await p.goto(`${O}/reader?book=${b}&chapter=${c}&sharedReader=1&newReader=1`);await readerUp(p);await p.waitForTimeout(3500)
 const s=await vis(p)
 if(o.hasTouch)await p.touchscreen.tap(o.viewport.width*.06,o.viewport.height*.55);else await p.keyboard.press('ArrowLeft')
 await p.waitForTimeout(2000);const a=await still(p,b),pa=await place(p,b)
 await p.reload();await readerUp(p);await p.waitForTimeout(2000);const z=await still(p,b)
 if(a===s||a!==z)failed=true;console.log(`${a!==s&&a===z?'ok  ':'FAIL'} ${n}\n   start ${s.slice(0,60)}\n   back  ${a.slice(0,60)}\n   again ${z.slice(0,60)}\n   ${pa}`)}catch(er){failed=true;console.log('FAIL',n,String(er).slice(0,1200))}
 // Again, leaving in the moment the chapter is entered: the place it leaves is not the chapter's first paragraph.
 try{await p.goto(`${O}/reader?book=${b}&chapter=${c}&sharedReader=1&newReader=1`);await readerUp(p);await p.waitForTimeout(2500)
 await p.evaluate(c=>{const set=Storage.prototype.setItem;window.__first=null;Storage.prototype.setItem=function(k,v){const m=k==='tinct-lab-position'&&/"sequentialChapter":(\d+)[^}]*?"paragraphIndex":(\d+)/.exec(String(v));if(m&&+m[1]===c-1&&window.__first===null)window.__first=+m[2];return set.call(this,k,v)}},c)
 if(o.hasTouch)await p.touchscreen.tap(o.viewport.width*.06,o.viewport.height*.55);else await p.keyboard.press('ArrowLeft')
 await p.waitForFunction(()=>window.__first!==null,null,{timeout:15000});const f=await p.evaluate(()=>window.__first)
 if(!(f>0))failed=true;console.log(`${f>0?'ok  ':'FAIL'} ${n}, left at once: paragraph ${f}`)}catch(er){failed=true;console.log('FAIL',n,'left at once',String(er).slice(0,1200))}
 await br.close()}))
process.exit(failed?1:0)
