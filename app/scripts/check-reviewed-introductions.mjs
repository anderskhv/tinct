import './lib/oldReader.cjs'
import {chromium,webkit} from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import { markInternal } from './lib/internalTraffic.cjs'
import { liveLibraryRelease, distReader } from './lib/liveLibraryRelease.mjs'
const live=process.env.LIBRARY_LIVE==='1',origin='https://tinct.app',out='artifacts/reviewed-introductions'
fs.mkdirSync(out,{recursive:true})
const firstSource=JSON.parse(fs.readFileSync('../books/wip/featured-content-20260929/featured-copy.json'))
const secondSource=JSON.parse(fs.readFileSync('../books/wip/remaining-content-20260929/book-copy.json'))
const source={books:[...firstSource.books,...secondSource.books]}
const catalogue=live?await fetch(origin+'/lab/catalogue.json').then(r=>{assert.equal(r.status,200);return r.json()}):JSON.parse(fs.readFileSync('dist/lab/catalogue.json'))
const available=new Set(catalogue.books.filter(book=>book.discoveryAvailable!==false).map(book=>book.id))
const manifest=JSON.parse(fs.readFileSync('public/lab/library_2/author-images.json'))
const openers=new Map(JSON.parse(fs.readFileSync('public/lab/library_2/book-openers.json')).books.map(book=>[book.workId,book.opening]))
// Suggested prerequisites (Anders, 5 Nov 2026), from the English primer files the page draws.
const prerequisites=id=>{const file='public/lab/library_2/primer-data/'+id+'.en.json';return fs.existsSync(file)?JSON.parse(fs.readFileSync(file)).prerequisites||[]:[]}
assert(prerequisites('divine-comedy').length>0,'the Divine Comedy has suggested prerequisites');assert.equal(prerequisites('frankenstein').length,0,'Frankenstein has none')
const cases=source.books.filter(book=>available.has(book.id)).map(book=>book.id),report=[]
const retainedHolds=source.books.filter(book=>!available.has(book.id)).map(book=>book.id)
// Any number of books: each id unique, each entry complete (a new book's reviewed copy goes in book-copy.json, so this picks it up).
assert(source.books.length>0,'copy sources list books')
assert.equal(new Set(source.books.map(book=>book.id)).size,source.books.length,'every book id in the copy sources is unique')
for(const book of source.books){
 const name='copy for '+book.id
 assert(typeof book.id==='string'&&/^[a-z0-9-]+$/.test(book.id),'book id well-formed: '+book.id)
 for(const key of ['name','years','occupation','biography'])assert(typeof book.author?.[key]==='string'&&book.author[key].trim(),name+' author.'+key)
 assert(typeof book.hook?.text==='string'&&book.hook.text.trim(),name+' hook.text')
 assert(Array.isArray(book.preface?.paragraphs)&&book.preface.paragraphs.length&&book.preface.paragraphs.every(p=>typeof p==='string'&&p.trim()),name+' preface.paragraphs')
 assert(manifest.books.some(entry=>entry.bookId===book.id),name+' has author-images.json entry')
}
console.log('RETAINED_PUBLICATION_HOLDS '+JSON.stringify(retainedHolds))
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const reviewedFiles=['app.js','styles.css','authors.js','intro-review.css','reviewed-introductions.js','author-images.json',...source.books.map(b=>'intro-data/'+b.id+'.json'),...manifest.images.map(i=>i.publicPath.replace('/lab/library_2/',''))]
if(!live){
 // The release the post-deploy run expects, derived from this pull request's build the same way: a change
 // the derivation does not follow (a bridged module, a new stamp) fails here, before it ships (#604, #742, #985).
 const release=await liveLibraryRelease({appRoot:process.cwd(),origin,read:distReader('dist')})
 for(const file of [...reviewedFiles,'index.html']){
  const stamped=release.files['lab/library_2/'+file],expected=stamped==null?fs.readFileSync('public/lab/library_2/'+file):Buffer.from(stamped)
  assert.equal(hash(fs.readFileSync('dist/lab/library_2/'+file)),hash(expected),file+' in dist matches the release the post-deploy check derives')
 }
}
if(live){
 // Production serves the build's stamped copies and the Worker's /library page, not public/ byte for byte (scripts/lib/liveLibraryRelease.mjs).
 const release=await liveLibraryRelease({appRoot:process.cwd(),origin})
 const files=reviewedFiles
 // A book that left the library has no text or copy on the site any more (src/worker/lib/removedBooks.ts): gone, not stale.
 const removed=new Set(JSON.parse(fs.readFileSync('src/data/editionAvailability.json')).removedBooks)
 for(const file of files){
  if(removed.has(file.match(/^intro-data\/(.+)\.json$/)?.[1])){
   assert.equal((await fetch(origin+'/lab/library_2/'+file)).status,410,file+' is gone with its book')
   continue
  }
  const stamped=release.files['lab/library_2/'+file],expected=stamped==null?fs.readFileSync('public/lab/library_2/'+file):Buffer.from(stamped)
  const response=await fetch(origin+'/lab/library_2/'+file+'?verified='+hash(expected))
  assert.equal(response.status,200,file)
  assert.equal(hash(Buffer.from(await response.arrayBuffer())),hash(expected),file+' matches reviewed release')
 }
 const page=await fetch(origin+'/library?verified='+Date.now(),{redirect:'manual'})
 assert.equal(page.status,200,'/library')
 const livePage=await page.text()
 assert.equal(hash(livePage),hash(await release.libraryPage(livePage)),'index.html (served at /library) matches reviewed release')
}
for(const [engine,width,height,reducedMotion] of [[chromium,1440,900,'reduce'],[webkit,393,844,'reduce'],[webkit,393,844,'no-preference']]){
 const browser=await markInternal(await engine.launch({headless:true,...(engine===chromium?{args:['--mute-audio']}:{})}))
 try{
 const context=await browser.newContext({viewport:{width,height},serviceWorkers:'block',reducedMotion,...(engine===webkit?{isMobile:true,hasTouch:true}:{})})
 await context.addInitScript(()=>{
  window.__introTrace=[]
  const note=value=>{window.__introTrace.push({at:performance.now(),...value});if(window.__introTrace.length>80)window.__introTrace.shift()}
  document.addEventListener('click',event=>note({event:'click',target:event.target?.id,tag:event.target?.tagName,path:event.composedPath().slice(0,5).map(n=>n.id||n.tagName)}),true)
  new MutationObserver(records=>{for(const r of records)if(['book-shape','turning-cover','intro','slip-next'].includes(r.target.id))note({event:'mutation',id:r.target.id,key:r.attributeName,old:r.oldValue,value:r.target.getAttribute(r.attributeName)})}).observe(document,{subtree:true,attributes:true,attributeOldValue:true,attributeFilter:['style','hidden','aria-hidden']})
  HTMLMediaElement.prototype.play=async function(){this.muted=true}
  if(navigator.mediaDevices)navigator.mediaDevices.getUserMedia=async()=>{throw Error('Microphone disabled')}
 })
 const page=await context.newPage(),errors=[],providerRequests=[]
 page.setDefaultTimeout(20000);page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url())
  if(url.pathname.startsWith('/api/')){
   if(/narration\/ensure|voice-session|chat|assistant/.test(url.pathname))providerRequests.push(url.pathname)
   return route.fulfill({status:404,contentType:'application/json',body:'{}'})
  }
  if(req.method()!=='GET'||url.origin!==origin)return route.abort()
  if(live)return route.continue()
  const name=['/','/library','/library/'].includes(url.pathname)?'/lab/library_2/index.html':url.pathname
  const file=path.resolve('dist','.'+name)
  if(file.startsWith(path.resolve('dist')+'/')&&fs.existsSync(file)&&fs.statSync(file).isFile())return route.fulfill({path:file})
  return route.abort()
 })
 async function introState(label,id){
  const state=await page.evaluate(()=>{
   const ids=['book-shape','turning-cover','book-slip','slip-next','intro','page-back'];
   return {trace:window.__introTrace,elements:ids.map(id=>{const e=document.getElementById(id),r=e.getBoundingClientRect(),c=getComputedStyle(e),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {id,hidden:e.hidden,inert:e.inert,aria:e.getAttribute('aria-hidden'),inline:e.style.cssText,rect:{x:r.x,y:r.y,width:r.width,height:r.height},computed:{transform:c.transform,display:c.display,visibility:c.visibility,opacity:c.opacity,pointerEvents:c.pointerEvents,transition:c.transition,animation:c.animation},hit:hit?.id||hit?.tagName}}),animations:document.getAnimations().map(a=>({target:a.effect?.target?.id,state:a.playState,time:a.currentTime,frames:a.effect?.getKeyframes?.()})),stylesheets:[...document.styleSheets].map(s=>s.href),active:document.activeElement?.id};
  });
  console.log('INTRO_STATE '+JSON.stringify({label,engine:engine.name(),id,...state}));
 }
 for(const id of reducedMotion==='reduce'?cases:['frankenstein','divine-comedy','bible','federalist-papers','to-the-lighthouse','confessions'].filter(id=>available.has(id))){
  await page.goto(origin+'/library?view=book-detail&book='+id,{waitUntil:'domcontentloaded'})
  await page.locator('#book-overlay').waitFor()
  await page.locator('#page-back').waitFor()
  assert.equal(await page.locator('.hero-dots button').count(),6,'reviewed copy must not add hero selections (six featured books since the Bible joined, 10 Nov 2026)')
  const images=manifest.books.find(book=>book.bookId===id).imageIds.map(imageId=>manifest.images.find(image=>image.id===imageId))
  assert.equal(await page.locator('#slip-images img').count(),images.length,id+' complete author attribution')
  await page.waitForFunction(()=>[...document.querySelectorAll('#slip-images img')].every(image=>image.complete&&image.naturalWidth>0))
  assert.equal(await page.locator('#slip-images figcaption').count(),0,'author portraits carry no caption')
  await page.evaluate(()=>document.fonts.ready)
  await page.waitForFunction(()=>document.querySelector('#book-slip')?.inert===false)
  await page.waitForTimeout(300)
  const flapGeometry=await page.evaluate(()=>{
   const box=id=>{const r=document.getElementById(id).getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height}}
   return {flap:box('book-slip'),back:box('page-back'),next:box('slip-next'),compact:document.getElementById('book-shape').classList.contains('compact-book'),shape:getComputedStyle(document.getElementById('book-shape')).transform,cover:getComputedStyle(document.getElementById('turning-cover')).transform,inlineShape:document.getElementById('book-shape').style.transform,inlineCover:document.getElementById('turning-cover').style.transform,active:document.activeElement?.id}
  })
  console.log('FLAP_GEOMETRY '+JSON.stringify({engine:engine.name(),id,...flapGeometry}))
  if(flapGeometry.compact){assert(flapGeometry.next.y>=0&&flapGeometry.next.bottom<=height+2,'Continue stays in the viewport: '+id);assert(flapGeometry.flap.x>=-2&&flapGeometry.flap.right<=width+2,'Author flap fits viewport: '+id)}
  // Flaps carry no question and no credits; attributions live on the Image credits page.
  assert.equal(await page.locator('#slip-image-credits, #slip-invitation').count(),0,'flap has no credits or question: '+id)
  const accepted=source.books.find(book=>book.id===id)
  if(accepted){
   assert.equal(await page.locator('#slip-copy').textContent(),accepted.author.biography.replace(/\*([^*]+)\*/g,'$1'))
  }
  if(['frankenstein','bible','federalist-papers','to-the-lighthouse','ulysses'].includes(id)){
   await page.screenshot({path:out+'/'+engine.name()+'-'+reducedMotion+'-'+id+'-flap.png'})
   const b64=(await page.screenshot({type:'jpeg',quality:65})).toString('base64')
   console.log('REVIEW_BEGIN '+engine.name()+'-'+reducedMotion+'-'+id+'-flap')
   for(let i=0;i<b64.length;i+=3000)console.log('REVIEW_CHUNK '+b64.slice(i,i+3000))
   console.log('REVIEW_END '+engine.name()+'-'+reducedMotion+'-'+id+'-flap')
  }
  if(flapGeometry.compact){
   await page.locator('#slip-next').waitFor({state:'visible'});
   assert(await page.locator('#slip-next').evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}),'Continue owns its visible tap target: '+id);
   await page.locator('#slip-next').click()
   try{await page.waitForFunction(()=>document.getElementById('intro').getAttribute('aria-hidden')==='false'&&document.getElementById('intro').style.pointerEvents==='auto',null,{timeout:5000})}
   catch(error){console.log('INTRO_TRANSITION_FAILURE '+JSON.stringify({engine:engine.name(),id,screen:await page.evaluate(()=>({trace:window.__introTrace,intro:document.getElementById('intro').outerHTML.slice(0,180),shape:document.getElementById('book-shape').style.cssText,cover:document.getElementById('turning-cover').style.cssText,active:document.activeElement?.id}))}));await page.screenshot({path:out+'/'+engine.name()+'-'+reducedMotion+'-'+id+'-transition-failure.png'});throw error}
  }
  await page.locator('#begin-reading').waitFor()
  // Primers (Anders, 3 Nov 2026): a book with an authored opening (book-openers.json) opens with it, verbatim, in place
  // of its earlier reviewed preface; a book without one keeps that preface.
  const opening=openers.get(id)
  if(opening||accepted){
   const paragraphs=await page.locator('#intro-body > p').allTextContents()
   const expected=opening?opening.split(/\n{2,}/).map(p=>p.trim()).filter(Boolean):accepted.preface.paragraphs
   assert.deepEqual(paragraphs.slice(0,expected.length),expected,id+(opening?' exact authored opening':' exact reviewed preface'))
   assert.equal(await page.locator('.reading-orientation, .preface-credit').count(),0,id+' preface has no signature or orientation')
  }
  // The Characters galleries are retired with the primers (Anders, 3 Nov 2026: "skip character gallery"):
  // People & ideas on the opening page names the main people instead.
  assert.equal(await page.locator('[data-tab=characters]:visible').count(),0,id+' offers no Characters gallery')
  // Book-level primers (Anders, 5 Nov 2026): no Background and no What to notice; Suggested prerequisites only for
  // a book with a strong one (the Divine Comedy, not Frankenstein), its library titles opening that book.
  const rowTitles=(await page.locator('#intro-body .primer-row > summary').allTextContents()).map(t=>t.replace('⌄','').trim())
  for(const retired of ['Background','What to notice','Helpful context'])assert(!rowTitles.includes(retired),id+' has no '+retired+' row: '+rowTitles.join(' | '))
  assert.equal(await page.locator('[data-testid=primer-context], [data-testid=primer-notice]').count(),0,id+' draws no context or notice rows')
  // People & ideas read like Structure (Anders, 6 Nov 2026): a bold "Name · role:" lead-in, then the text.
  const peopleRow=page.locator('[data-testid=primer-people]')
  if(await peopleRow.count()){
   const leads=await peopleRow.locator('.primer-item > strong').allTextContents()
   assert(leads.length&&leads.every(t=>/\S: $|[?!:] $/.test(t)),id+' people lead-ins are bold "Name · role:": '+leads.join(' | '))
   assert.equal(await peopleRow.locator('.primer-item').filter({hasText:' – '}).count(),0,id+' people lines have no dash')
  }
  const wanted=prerequisites(id)
  assert.equal(rowTitles.filter(t=>t==='Suggested prerequisites').length,wanted.length?1:0,id+' Suggested prerequisites row '+(wanted.length?'present':'absent'))
  if(wanted.length){
   const row=page.locator('[data-testid=primer-prerequisites]')
   await row.locator('summary').click()
   const items=await row.locator('.primer-item').allTextContents()
   assert.deepEqual(items,wanted.map(item=>item.title+': '+item.text),id+' prerequisites verbatim')
   assert.deepEqual(await row.locator('.primer-book-link').evaluateAll(links=>links.map(a=>a.dataset.book)),wanted.filter(item=>item.bookId&&available.has(item.bookId)).map(item=>item.bookId),id+' library titles link their book')
   if(id==='divine-comedy'){
    if(engine===chromium)await page.screenshot({path:out+'/'+engine.name()+'-'+reducedMotion+'-'+id+'-prerequisites.png'})
    await row.locator('.primer-book-link').first().click()
    await page.waitForFunction(()=>/Aeneid/.test(document.getElementById('intro-heading')?.textContent||''),null,{timeout:10000})
    await page.locator('#book-overlay').waitFor()
   }
  }
  assert(!(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)),'no viewport overflow: '+id)
  report.push({engine:engine.name(),reducedMotion,book:id,authorImages:images.length,reviewedCopy:!!accepted})
 }
 assert.deepEqual(errors,[]);assert.deepEqual(providerRequests,[])
 await context.close()
 }finally{await browser.close()}
}
fs.writeFileSync(out+'/report.json',JSON.stringify({live,cases:report,retainedHolds,limits:'Isolated Chromium and WebKit; provider endpoints blocked; no private account changes.'},null,2))
console.log('REVIEWED_INTRODUCTIONS_PASS '+JSON.stringify(report))
