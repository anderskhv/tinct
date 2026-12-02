import {chromium} from '@playwright/test'
import fs from 'node:fs/promises'
import path from 'node:path'
import assert from 'node:assert/strict'
import { markInternal } from './lib/internalTraffic.cjs'
const output=process.env.EINK_OUTPUT||'artifacts/eink-browser',origin='https://tinct.app',live=process.env.EINK_LIVE==='1'
const readerShell=await fs.access('dist/app.html').then(()=>'/app.html',()=>'/index.html')
await fs.mkdir(output,{recursive:true})
const browser=await markInternal(await chromium.launch({headless:true,args:['--mute-audio']}))
try{
 for(const width of [600,1200]){
  const context=await browser.newContext({viewport:{width,height:1000},serviceWorkers:'block'})
  const page=await context.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  if(!live)await page.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url())
   if(url.origin!==origin)return route.abort()
   if(url.pathname.startsWith('/api/'))return route.fulfill({status:404,json:{}})
   if(req.method()!=='GET')return route.abort()
   const pathname=url.pathname==='/reader'?readerShell:url.pathname==='/library'?'/lab/library_2/index.html':url.pathname==='/sign-in'?'/lab/sign-in/index.html':url.pathname
   const file=path.resolve('dist','.'+pathname)
   if(file.startsWith(path.resolve('dist')+'/'))try{if((await fs.stat(file)).isFile())return route.fulfill({path:file})}catch{}
   return route.abort()
  })
  await page.addInitScript(()=>{
   const raf=requestAnimationFrame.bind(window);window.__frames=0
   window.requestAnimationFrame=cb=>raf(t=>{window.__frames++;cb(t)})
   HTMLMediaElement.prototype.play=async function(){this.muted=true}
  })
  const failed=[],logs=[]
  page.on('requestfailed',r=>failed.push(r.url()))
  page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')logs.push(m.text())})
  await page.goto(origin+'/library?eink=1',{waitUntil:'domcontentloaded'})
  try{await page.locator('#hero-book').waitFor()}catch(error){
   console.error('EINK_LIBRARY_DIAGNOSTIC',JSON.stringify({width,live,errors,logs,failed:[...new Set(failed)].slice(0,40),...await page.evaluate(()=>({hour:new Date().getHours(),classes:document.documentElement.className,bodyClasses:document.body?.className,hero:(()=>{const n=document.getElementById('hero-book');if(!n)return null;const r=n.getBoundingClientRect(),c=getComputedStyle(n);return{w:r.width,h:r.height,display:c.display,visibility:c.visibility,opacity:c.opacity,hidden:n.hidden}})()}))}))
   await page.screenshot({path:output+'/eink-library-failure-'+width+'.png'})
   throw error
  }
  await page.waitForTimeout(2000)
  const frames=await page.evaluate(()=>window.__frames)
  await page.waitForTimeout(600)
  assert((await page.evaluate(()=>window.__frames))-frames<5,'e-ink does not run a continuous animation loop')
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.eink),'true')
  const readContrast=await page.locator('#read-featured').evaluate(n=>({ink:getComputedStyle(n).color,paper:getComputedStyle(n).backgroundColor}))
  assert.deepEqual(readContrast,{ink:'rgb(255, 255, 255)',paper:'rgb(17, 17, 17)'},'primary action stays legible in e-ink mode')
  await page.locator('#menu-toggle').click()
  const menuContrast=await page.locator('#library-menu').evaluate(n=>({ink:getComputedStyle(n).color,paper:getComputedStyle(n).backgroundColor,blur:getComputedStyle(n).backdropFilter}))
  assert.deepEqual(menuContrast,{ink:'rgb(17, 17, 17)',paper:'rgb(255, 255, 255)',blur:'none'},'library menu stays opaque and legible')
  await page.screenshot({path:output+'/eink-menu-'+width+'.png'})
  await page.locator('#menu-close').click()
  await page.screenshot({path:output+'/eink-library-'+width+'.png'})
  await page.evaluate(()=>sessionStorage.setItem('tinct:lab-reader-handoff',JSON.stringify({kind:'open-reader',bookId:'frankenstein',primaryEditionKey:'original-en',savedPlace:{bookId:'frankenstein',chapterNumber:3,paragraphIndex:2,wordIndex:0,page:0}})))
  await page.goto(origin+'/reader',{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady==='true',null,{timeout:45000})
  await page.evaluate(()=>document.fonts.ready)
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.eink),'true','profile follows into reader')
  await page.screenshot({path:output+'/eink-reader-'+width+'.png'})
  const fold=await page.locator('.lab-page-wrap').evaluate(n=>getComputedStyle(n,'::after').backgroundImage)
  assert.equal(fold,'none','e-ink removes the decorative page-fold gradient')
  await page.getByTestId('lab-super').click()
  const readerMenu=await page.locator('.lab-super-panel').evaluate(n=>({paper:getComputedStyle(n).backgroundColor,blur:getComputedStyle(n).backdropFilter}))
  assert.deepEqual(readerMenu,{paper:'rgb(255, 255, 255)',blur:'none'},'reader main menu stays opaque')
  await page.screenshot({path:output+'/eink-reader-menu-'+width+'.png'})
  // Settings opens from the reader menu, the way a reader reaches it. Letter
  // shortcuts are for opted-in desktops only (#321), so `s` does nothing here.
  await page.getByTestId('lab-super-menu').waitFor()
  // Aa holds the themes, size and Advanced settings, on the phone and the desktop (22 Oct 2026). The PR
  // run also checks today's production, whose desktop t menu still says Settings, until this is live.
  await page.getByTestId((await page.getByTestId('lab-super-row-text').count() ? 'lab-super-row-text' : 'lab-super-row-settings')).click()
  await page.getByTestId('lab-v2-theme-eink').waitFor()
  assert.equal(await page.getByTestId('lab-v2-theme-eink').getAttribute('aria-pressed'),'true')
  await page.getByTestId('lab-v2-theme-book').click()
  assert.equal(await page.evaluate(()=>document.documentElement.hasAttribute('data-eink')),false)
  await page.getByTestId('lab-v2-theme-eink').click()
  await page.getByTestId('lab-v2-advanced').click()
  await page.getByTestId('lab-v2-font-row').click()
  assert(await page.locator('[data-testid^="lab-v2-font-"]').count()>=5,'reading and accessibility font choices remain available')
  await page.screenshot({path:output+'/eink-fonts-'+width+'.png'})
  // Use the public route used by the reader. A nested /lab/*/index.html
  // request is a reader route on production, not the standalone account page.
  const accountResponse=await page.goto(origin+'/sign-in',{waitUntil:'domcontentloaded'})
  try{
   assert.equal(accountResponse?.status(),200,'account route responds successfully')
   await page.waitForFunction(()=>document.querySelector('#tinct-lab-sign-in')?.dataset.ready==='true')
  }catch(error){
   console.error('EINK_ACCOUNT_DIAGNOSTIC',JSON.stringify({width,live,status:accountResponse?.status(),pathname:new URL(page.url()).pathname,...await page.evaluate(()=>({title:document.title,accountPresent:!!document.querySelector('#tinct-lab-sign-in'),accountReady:document.querySelector('#tinct-lab-sign-in')?.getAttribute('data-ready'),readerPresent:!!document.querySelector('[data-testid="lab-root"]'),scripts:[...document.scripts].map(s=>s.src?new URL(s.src).pathname:null).filter(Boolean)})),errors}))
   await page.screenshot({path:output+'/eink-account-failure-'+width+'.png'})
   throw error
  }
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.eink),'true','profile follows into account access')
  const account=await page.locator('.auth-card').evaluate(n=>({paper:getComputedStyle(n).backgroundColor,ink:getComputedStyle(n).color}))
  assert.deepEqual(account,{paper:'rgb(255, 255, 255)',ink:'rgb(17, 17, 17)'})
  await page.screenshot({path:output+'/eink-account-'+width+'.png'})
  assert.deepEqual(errors,[])
  await context.close()
 }
 // An e-reader (the app's TinctEink/ user agent) whose reader chose Night instead of E-ink: the panel stays on, Night
 // is black paper with near-white ink, and the returning reader's table is flat white paper (Android 1.4). The live run checks
 // today's production, which has this only once the PR is released, so it runs on the built dist only.
 if(!live){
  const context=await browser.newContext({viewport:{width:600,height:800},serviceWorkers:'block',hasTouch:true,
   userAgent:'Mozilla/5.0 (Linux; Android 12; Go 7; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Safari/537.36 TinctEink/1'})
  const page=await context.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  if(!live)await page.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url())
   if(url.origin!==origin)return route.abort()
   if(url.pathname.startsWith('/api/'))return route.fulfill({status:404,json:{}})
   if(req.method()!=='GET')return route.abort()
   const pathname=url.pathname==='/reader'?readerShell:url.pathname==='/library'?'/lab/library_2/index.html':url.pathname
   const file=path.resolve('dist','.'+pathname)
   if(file.startsWith(path.resolve('dist')+'/'))try{if((await fs.stat(file)).isFile())return route.fulfill({path:file})}catch{}
   return route.abort()
  })
  await page.addInitScript(()=>{localStorage.setItem('tinct:display-profile','normal');localStorage.setItem('tinct-lab-prefs',JSON.stringify({theme:'dark',darkMode:true}))})
  await page.goto(origin+'/library?demo=reading',{waitUntil:'domcontentloaded'})
  await page.locator('#hero').waitFor()
  await page.waitForTimeout(1500)
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.einkPanel),'true','an e-reader is an e-ink panel with the profile off')
  assert.equal(await page.evaluate(()=>document.documentElement.hasAttribute('data-eink')),false)
  const hero=await page.locator('#hero').evaluate(n=>({paper:getComputedStyle(n).backgroundColor,image:getComputedStyle(n).backgroundImage}))
  assert.equal(hero.paper,'rgb(255, 255, 255)',"the returning reader's room photo gives way to light paper")
  assert.match(hero.image,/^url\("data:image\/svg\+xml,/,'with the flat line drawing of the room, not the photo')
  await page.screenshot({path:output+'/eink-panel-table.png'})
  await page.goto(origin+'/reader?book=frankenstein',{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady==='true',null,{timeout:45000})
  await page.waitForFunction(()=>document.documentElement.dataset.einkPaper==='night')
  const night=await page.locator('.lab').evaluate(n=>({paper:getComputedStyle(n).backgroundColor,ink:getComputedStyle(n).color}))
  assert.deepEqual(night,{paper:'rgb(0, 0, 0)',ink:'rgb(238, 238, 238)'},'Night on e-ink is black paper with near-white ink')
  assert.equal(await page.locator('.lab-page-wrap').evaluate(n=>getComputedStyle(n,'::after').backgroundImage),'none','no fold shading on Night either')
  await page.screenshot({path:output+'/eink-panel-night.png'})
  // Round 4 (2 Dec 2026, Anders): back in the library after a Night book the panel is light again, and so is
  // "Keep your place": the library is light on the panel whatever paper the reader uses.
  await page.goto(origin+'/library?demo=reading',{waitUntil:'domcontentloaded'})
  await page.locator('#hero').waitFor()
  await page.waitForTimeout(1500)
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.einkPaper),'light','the library stays light on the panel after a Night book')
  const lightHero=await page.locator('#hero').evaluate(n=>({paper:getComputedStyle(n).backgroundColor,image:getComputedStyle(n).backgroundImage}))
  assert.equal(lightHero.paper,'rgb(255, 255, 255)','the library after a Night book is light paper')
  assert.match(lightHero.image,/^url\("data:image\/svg\+xml,/,'with the flat line drawing of the room')
  await page.screenshot({path:output+'/eink-panel-library-after-night.png'})
  await page.goto(origin+'/lab/sign-in/index.html',{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>document.querySelector('#tinct-lab-sign-in')?.dataset.ready==='true',null,{timeout:20000})
  const accountAfterNight=await page.locator('.auth-card').evaluate(n=>({paper:getComputedStyle(n).backgroundColor,ink:getComputedStyle(n).color}))
  assert.deepEqual(accountAfterNight,{paper:'rgb(255, 255, 255)',ink:'rgb(17, 17, 17)'},'Keep your place after a Night book: white card, near-black ink')
  await page.screenshot({path:output+'/eink-panel-account-after-night.png'})
  assert.deepEqual(errors,[])
  await context.close()
 }
}finally{await browser.close()}
