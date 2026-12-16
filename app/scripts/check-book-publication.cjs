const { markInternal } = require('./lib/internalTraffic.cjs')
const { newReaderChecks } = require('./lib/readerMode.cjs')
const nrUi = require('./lib/newReaderUi.cjs')
// Old or new reader (lib/readerMode.cjs): the same cases, each reader through its own controls.
const NEW_READER = newReaderChecks()
// Silent, isolated built/live acceptance. No synthesis, microphone or account writes.
const {chromium,webkit}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto')
const book=process.env.TEST_BOOK,live=process.env.READER_LIVE==='1',origin=(process.env.TINCT_ORIGIN||'https://tinct.app').replace(/\/+$/,''),out=process.env.ARTIFACT_DIR||'artifacts/book-publication'
// Books published through a reviewed release package (books/wip/<id>/release).
const PUBLICATION_BOOKS=['to-the-lighthouse','symposium','alice-in-wonderland','wuthering-heights','middlemarch','sense-and-sensibility','grimms-fairy-tales','arabian-nights','master-and-margarita','pinocchio','gilgamesh','odyssey-for-boys-and-girls','iliad-for-boys-and-girls','merry-adventures-of-robin-hood','wonder-book-and-tanglewood-tales','beautiful-stories-from-shakespeare','wind-in-the-willows','story-of-king-arthur-and-his-knights','the-secret-garden','henry-iv-part-1','richard-ii','two-gentlemen-of-verona','sonnets','adventures-of-sherlock-holmes']
// Text-only editions published beside the narrated ones: the Russian source of The
// Master and Margarita and the Italian of Pinocchio. No narration, no character cards.
const TEXT_ONLY_EDITIONS={'master-and-margarita':['original-ru'],'pinocchio':['original-it']}[book]||[]
// Narrated editions. The Master and Margarita is translated by Tinct from the
// Russian: no English original, and Compare defaults to the Russian (Anders, 2026-11-05).
// Pinocchio likewise, from the Italian (2026-11-10).
// Gilgamesh: replaced by R. Campbell Thompson's 1928 text and republished 2026-11-18.
// The offered Danish editions (OFFERED_DANISH_EDITIONS) are narrated by streaming in
// Danish since 2026-11-06 (Anders, after a Grok sample); until then they were text-only.
// The young-reader books (2026-11-20) have no recorded audio (no hasAudio); Play streams like every
// English and offered Danish edition. The Secret Garden and King Arthur got their Danish editions on 2026-11-26.
// Sense and Sensibility got its Danish edition on 2026-11-30 (text only, Play streams).
// Four Shakespeare titles (2026-11-30) likewise: no recorded audio, Play streams.
const NARRATED_EDITIONS={'odyssey-for-boys-and-girls':['modern-en','original-en','modern-da'],'iliad-for-boys-and-girls':['modern-en','original-en','modern-da'],'merry-adventures-of-robin-hood':['modern-en','original-en','modern-da'],'wonder-book-and-tanglewood-tales':['modern-en','original-en','modern-da'],'beautiful-stories-from-shakespeare':['modern-en','original-en','modern-da'],'wind-in-the-willows':['modern-en','original-en','modern-da'],'the-secret-garden':['modern-en','original-en','modern-da'],'story-of-king-arthur-and-his-knights':['modern-en','original-en','modern-da'],'master-and-margarita':['modern-en','modern-da'],'pinocchio':['modern-en','modern-da'],'to-the-lighthouse':['modern-en','original-en','modern-da'],'grimms-fairy-tales':['modern-en','original-en','modern-da'],'arabian-nights':['modern-en','original-en','modern-da'],'gilgamesh':['modern-en','original-en','modern-da'],'henry-iv-part-1':['modern-en','original-en','modern-da'],'richard-ii':['modern-en','original-en','modern-da'],'two-gentlemen-of-verona':['modern-en','original-en','modern-da'],'sonnets':['modern-en','original-en','modern-da'],'sense-and-sensibility':['modern-en','original-en','modern-da'],'adventures-of-sherlock-holmes':['modern-en','original-en','modern-da']}[book]||['modern-en','original-en']
const compareFor=ed=>ed==='modern-en'?({'master-and-margarita':'original-ru','pinocchio':'original-it'}[book]||'original-en'):'modern-en'
assert(PUBLICATION_BOOKS.includes(book),'TEST_BOOK must be one of '+PUBLICATION_BOOKS.join(', '));fs.mkdirSync(out,{recursive:true})
const hash=b=>crypto.createHash('sha256').update(b).digest('hex')
const source=ed=>JSON.parse(fs.readFileSync('public/data/editions/'+book+'-'+ed+'.json','utf8'))
const results={book,live,assets:[],cases:[]}
const clean=s=>s.replace(/_/g,'').replace(/\s+/g,' ').trim()
async function boot(browser,phone,ed,fixture={}){
 const context=await browser.newContext({viewport:phone?{width:390,height:844}:{width:1440,height:950},hasTouch:phone,serviceWorkers:'block'})
 const page=await context.newPage(),calls=[],errors=[],legacy=[],network=[],started=Date.now()
 const track=(phase,req,extra={})=>{const url=new URL(req.url());if(url.pathname.startsWith('/api/narration/'))network.push({phase,path:url.pathname,at:Date.now()-started,...extra})}
 page.on('request',req=>track('request',req));page.on('response',response=>track('response',response.request(),{status:response.status()}));page.on('requestfailed',req=>track('failed',req,{error:req.failure()?.errorText}))
 page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url())
  if(url.pathname==='/api/narration/voices'){
   if(live)return route.continue()
   return route.fulfill({json:{enabled:true,provider:'grok',model:'grok-tts',voices:[{key:'f',label:'Ara',persona:'female'},{key:'m',label:'Helios',persona:'male'}]}})
  }
  if(url.pathname==='/api/narration/ensure'){calls.push(req.postDataJSON());return route.fulfill({status:401,json:{error:'unauthenticated'}})}
  if(/\/api\/audio-(manifest|file)/.test(url.pathname)){legacy.push(url.pathname+url.search);return route.fulfill({status:404,body:'{}'})}
  if(url.pathname.startsWith('/api/'))return route.fulfill({status:404,body:'{}'})
  if(req.method()!=='GET')return route.abort()
  if(!live&&url.origin===origin){
   const name=['/reader'].includes(url.pathname)?'/app.html':url.pathname,file=path.resolve('dist','.'+name)
   if(file.startsWith(path.resolve('dist')+'/')&&fs.existsSync(file)&&fs.statSync(file).isFile())return route.fulfill({path:file})
   return route.abort()
  }
  return route.continue()
 })
 await page.addInitScript(({book,ed,fixture,compare})=>{
  localStorage.setItem('tinct:wipe-v1-done','1')
  localStorage.setItem('tinct-lab-prefs',JSON.stringify({primaryEdition:ed,compareEdition:compare,compareOpen:true,voicePersona:'female',voicePersonaChosen:true}))
  // Reads the main version first: a new book on a phone opens with Compare's view on (2026-10-14).
  localStorage.setItem('tinct:reader-compare-view',JSON.stringify({['phone:'+book]:false,['desktop:'+book]:false}))
  if(fixture.position){
   if(!localStorage.getItem('tinct-lab-position'))localStorage.setItem('tinct-lab-position',JSON.stringify(fixture.position))
   if(!localStorage.getItem('tinct-lab-highlights'))localStorage.setItem('tinct-lab-highlights',JSON.stringify(fixture.highlights))
  }else sessionStorage.setItem('tinct:lab-reader-handoff',JSON.stringify({kind:'open-reader',bookId:book,primaryEditionKey:ed,compareEditionKey:compare,savedPlace:{bookId:book,chapterNumber:fixture.chapter||1,paragraphIndex:0,wordIndex:0,page:0}}))
  HTMLMediaElement.prototype.play=async function(){this.muted=true}
  if(navigator.mediaDevices)Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,value:async()=>{throw Error('Microphone disabled')}})
 },{book,ed,fixture,compare:compareFor(ed)})
 await page.goto(origin+(phone?'/reader?layout=phone':'/reader'),{waitUntil:'domcontentloaded'})
 await page.waitForFunction(()=>document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady==='true',null,{timeout:60000})
 await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(700)
 const bundle=await page.locator('script[src]').evaluateAll(ns=>ns.map(n=>new URL(n.src).pathname).find(x=>/\/assets\/index-.*\.js$/.test(x)))
 if(process.env.TINCT_EXPECTED_BUNDLE)assert.equal(bundle,process.env.TINCT_EXPECTED_BUNDLE)
 return {context,page,calls,errors,legacy,bundle,network,started}
}
async function toggleCompare(page){
 // New reader: Compare opens from Aa and closes through the edition panel's "Read one edition" ("Show compare" in
 // Book settings is removed, DESIGN-RULES.md § 14).
 if(NEW_READER){
  const open=await page.getByTestId('lab-root').getAttribute('data-compare-active')==='true'
  return open?nrUi.closeCompare(page):nrUi.openCompare(page)
 }
 // Compare opens from Book settings on the desktop; the phone swipe was removed (6 Nov 2026).
 await page.getByTestId('lab-super').click()
 await page.getByTestId('lab-super-row-editions').click()
 return page.getByTestId('lab-v2-show-compare').click()
}
// The phone has no Compare (10 Nov 2026): Book settings offer the Main version only, and the place is kept.
async function compareRoundTrip(page,phone,shot){
 const root=page.getByTestId('lab-root'),place=await root.getAttribute('data-place')
 if(phone&&NEW_READER){
  const offer=await nrUi.phoneEditionOffer(page)
  assert.equal(offer.compare,0,'The phone offers no Compare')
 }else if(phone){
  await page.getByTestId('lab-super').click()
  await page.getByTestId('lab-super-row-editions').click()
  await page.getByTestId('lab-v2-main-edition').waitFor()
  assert.equal(await page.getByTestId('lab-v2-show-compare').count(),0,'The phone offers no Compare')
  assert.equal(await page.getByTestId('lab-v2-compare-edition').count(),0,'The phone offers no Compare version')
  await page.getByTestId('lab-v2-sheet-close').click()
 }else{
  await toggleCompare(page)
  await page.waitForFunction(()=>document.querySelector('[data-testid="lab-root"]')?.dataset.compareActive==='true')
  await page.waitForTimeout(300)
  await page.screenshot({path:shot})
  await toggleCompare(page)
  await page.waitForFunction(()=>document.querySelector('[data-testid="lab-root"]')?.dataset.compareActive==='false')
 }
 assert.equal(await root.getAttribute('data-place'),place,'Compare must retain primary place')
}
// The canonical book page as the Worker serves it from this build: the Worker's own route over the built files.
// Run before merge too (PR CI, without READER_LIVE), so a route change that breaks it fails there, not after deploy.
async function expectedBookPage(){
  // Public book pages are branded by the Worker. Verify the exact served
  // bytes against that real route, not the untransformed source HTML.
  const compiled=require('esbuild').buildSync({entryPoints:['src/worker/routes/seo.ts'],bundle:true,platform:'node',format:'cjs',write:false}).outputFiles[0].text
  const workerModule={exports:{}}
  new Function('module','exports','require',compiled)(workerModule,workerModule.exports,require)
  const rawPage=fs.readFileSync('public/read/'+book+'/book.html')
  const canonical=origin+'/read/'+book
  // The Worker's asset binding, as Cloudflare serves it: the deployed build (dist/, unpacked by the job), the
  // file itself, its .html or its folder's index.html. Not a hand-kept list of files: on 19 Nov 2026 a list
  // refused the new book route's chapter pack and rolled a release back (release review, 20 Nov 2026).
  const roots=['dist','public'].filter(root=>fs.existsSync(root))
  const assetFile=pathname=>{
   for(const root of roots)for(const candidate of [pathname,pathname+'.html',path.posix.join(pathname,'index.html')]){
    const file=path.join(root,candidate)
    if(file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile())return file
   }
   return null
  }
  const expectedPage=await workerModule.exports.handleSeoAndStaticRequest(new Request(canonical),{ASSETS:{fetch:async req=>{
   const file=assetFile(decodeURIComponent(new URL(req.url).pathname))
   if(!file)return new Response('Not found',{status:404})
   return new Response(fs.readFileSync(file),{headers:{'Content-Type':file.endsWith('.html')?'text/html; charset=utf-8':'text/plain; charset=utf-8'}})
  }}},{waitUntil:()=>{}})
  const expectedBytes=Buffer.from(await expectedPage.arrayBuffer())
  assert.equal(expectedPage.status,200,'/read/'+book+' answers 200')
  assert.ok(expectedBytes.toString('utf8').includes('<link rel="canonical" href="https://tinct.app/read/'+book+'">'),'/read/'+book+' carries its canonical')
  return {rawPage,canonical,expectedBytes}
}
async function main(){
 if(!live){const {expectedBytes}=await expectedBookPage();results.assets.push({path:'/read/'+book,bytes:expectedBytes.length,transformation:'handleSeoAndStaticRequest (local build)'})}
 if(live){
  const files=[...[...NARRATED_EDITIONS,...TEXT_ONLY_EDITIONS].map(ed=>'data/editions/'+book+'-'+ed+'.json'),'data/onboarding/'+book+'.json']
  // Character cards and Cast are optional: anthologies such as Grimm and the Arabian Nights have neither.
  for(const optional of ['data/characters/'+book+'.v1.json','data/editions/'+book+'-threads.json'])if(fs.existsSync('public/'+optional))files.push(optional)
  for(const asset of ['covers/v2/'+book+'.webp','brand/20261201/books/'+book+'.jpg'])if(fs.existsSync('public/'+asset))files.push(asset)
  if(book==='symposium')files.push('brand/20261201/books/to-the-lighthouse.jpg')
  for(const ed of [...NARRATED_EDITIONS,...TEXT_ONLY_EDITIONS]){
   const dir='data/editions-chapters/'+book+'-'+ed
   // Small editions (Alice's original) are served whole and have no shards.
   // The build serves chapter packs (scripts/chapter-packs.ts): compare the files dist/ deployed when it is here.
   const shardRoot=fs.existsSync('dist/'+dir)?'dist/':'public/'
   if(fs.existsSync(shardRoot+dir))files.push(...fs.readdirSync(shardRoot+dir).map(f=>dir+'/'+f))
  }
  if(book==='symposium')files.push('data/edition-migrations/symposium.positions.json','data/edition-migrations/symposium.highlights.json','data/editions/symposium-modern-da.json')
  for(const file of files){
   const expected=fs.readFileSync(file.startsWith('data/editions-chapters/')&&fs.existsSync('dist/'+file)?'dist/'+file:'public/'+file),response=await fetch(origin+'/'+file+'?release='+hash(expected))
   assert.equal(response.status,200,file);const bytes=Buffer.from(await response.arrayBuffer())
   assert.equal(hash(bytes),hash(expected),file)
   results.assets.push({path:'/'+file,sha256:hash(bytes),bytes:bytes.length})
  }

  const {rawPage,canonical,expectedBytes}=await expectedBookPage()
  // Right after a deploy some edges still serve the previous version's library
  // page (its script tags differ), so poll for the exact bytes for up to two
  // minutes before failing. The match itself stays exact.
  let livePage,pageStatus
  for(let attempt=0;attempt<13;attempt++){
   if(attempt)await new Promise(resolve=>setTimeout(resolve,10000))
   const pageResponse=await fetch(canonical,{headers:{'Cache-Control':'no-cache'}})
   pageStatus=pageResponse.status;livePage=Buffer.from(await pageResponse.arrayBuffer())
   if(pageStatus===200&&hash(livePage)===hash(expectedBytes))break
  }
  assert.equal(pageStatus,200)
  assert.equal(hash(livePage),hash(expectedBytes),'Canonical book page must match the Worker-branded accepted source')
  results.assets.push({path:'/read/'+book,sourceSha256:hash(rawPage),sha256:hash(livePage),bytes:livePage.length,transformation:'handleSeoAndStaticRequest'})

  const info=await(await fetch(origin+'/api/narration/voices')).json()
  assert.equal(info.provider,'grok');assert.equal(info.enabled,true);results.provider=info.provider
 }
 // Local fallback for sandboxes without WebKit: PUBLICATION_PHONE_ENGINE=chromium
 // runs the phone layout in Chromium; PLAYWRIGHT_CHROMIUM_PATH pins a Chromium binary.
 const phoneEngine=process.env.PUBLICATION_PHONE_ENGINE==='chromium'?chromium:webkit
 const executablePath=process.env.PLAYWRIGHT_CHROMIUM_PATH
 for(const [device,engine,phone] of [['phone',phoneEngine,true],['desktop',chromium,false]]){
  const browser=await markInternal(await engine.launch({headless:true,...(engine===chromium?{args:['--mute-audio'],...(executablePath?{executablePath}:{})}:{})}))
  try{
   for(const ed of NARRATED_EDITIONS){
    const state=await boot(browser,phone,ed),{page,calls,errors,legacy}=state,root=page.getByTestId('lab-root')
    assert.equal(await root.getAttribute('data-chapter'),'1')
    const first=page.locator('.lab-page-wrap [data-paragraph-index="0"][data-word-index="0"]').first()
    await first.waitFor({state:'visible'});assert.equal(clean(await first.innerText()),clean(source(ed).chapters[0].paragraphs[0].split(/\s+/)[0]))
    assert.equal(calls.length,0,'reading alone must not synthesize')
    await page.screenshot({path:out+'/'+device+'-'+ed+'-opening.png'})
    const place=await root.getAttribute('data-place')
    console.log(JSON.stringify({device,ed,stage:'opening',place,buttons:await page.locator('button:visible').allTextContents()}))
    await compareRoundTrip(page,phone,out+'/'+device+'-'+ed+'-compare.png')
    const play=page.locator('[data-testid="lab-v2-play"]:visible,[data-testid="lab-listen"]:visible,[data-testid="lab-desktop-play"]:visible,[data-testid="nr-header-play"]:visible').first()
    const diagnostics=async()=>({calls:calls.length,network:state.network.map(event=>({...event})),errors:[...errors],screen:await page.evaluate(()=>({
      root:{...document.querySelector('[data-testid="lab-root"]')?.dataset},
      play:[...document.querySelectorAll('button[data-testid]')].filter(n=>['lab-v2-play','lab-listen','lab-desktop-play','nr-header-play'].includes(n.dataset.testid)).map(n=>({testid:n.dataset.testid,label:n.getAttribute('aria-label'),disabled:n.disabled,visible:!!n.getClientRects().length})),
      notices:[...document.querySelectorAll('[data-testid="lab-narration-error"],[data-testid="lab-account-sheet"],[role="alert"]')].map(n=>n.textContent)
    }))})
    const beforePlay=await diagnostics(),playAt=Date.now()
    const ensureRequest=page.waitForRequest(req=>new URL(req.url()).pathname==='/api/narration/ensure',{timeout:10000})
    ensureRequest.catch(()=>{})
    await play.click()
    await page.waitForTimeout(1500)
    const callsAtOriginalDeadline=calls.length
    let requestObserved=true
    try{await ensureRequest}catch{requestObserved=false}
    const elapsedToRequest=Date.now()-playAt
    const playback={device,ed,beforePlay,playAt:playAt-state.started,callsAtOriginalDeadline,requestObserved,elapsedToRequest,settled:await diagnostics()}
    console.log('PLAYBACK_DIAGNOSTIC '+JSON.stringify(playback))
    results.cases.push({device,edition:ed,playbackDiagnostic:playback})
    if(!calls.length)await page.screenshot({path:out+'/'+device+'-'+ed+'-play-failure.png'})
    assert(requestObserved&&calls.length>0,'Play must use streaming narration within the bounded request wait')
    const request=calls[0];assert.equal(request.bookId,book);assert.equal(request.editionKey,ed);assert.equal(request.chapter,1)
    // The narrated text is the edition's own (Danish text for a Danish edition); the language is the Worker's to derive.
    assert.equal(await root.getAttribute('lang'),ed.slice(-2))
    assert(request.paragraphs.some(p=>p.index===0&&/^[a-f0-9]{64}$/.test(p.textHash)),'Streaming must carry opening text identity')
    assert.equal(legacy.filter(url=>url.startsWith('/api/audio-file')).length,0,'Must not load obsolete recordings')
    assert.deepEqual(errors,[])
    results.cases.push({device,edition:ed,opening:true,compare:true,streamingRequest:request,legacyManifestProbes:legacy,bundle:state.bundle})
    await state.context.close()
   }
   for(const ed of TEXT_ONLY_EDITIONS){
    // Opens 1:1 beside the narrated edition; Play says audio is unavailable and
    // never narrates (no narration in this language, no English audio for it).
    const state=await boot(browser,phone,ed),{page,calls,errors,legacy}=state,root=page.getByTestId('lab-root')
    assert.equal(await root.getAttribute('data-chapter'),'1')
    assert.equal(await root.getAttribute('lang'),ed.slice(-2))
    const first=page.locator('.lab-page-wrap [data-paragraph-index="0"][data-word-index="0"]').first()
    await first.waitFor({state:'visible'});assert.equal(clean(await first.innerText()),clean(source(ed).chapters[0].paragraphs[0].split(/\s+/)[0]))
    assert.equal(await page.getByTestId('edition-hold').count(),0,'An offered edition is not held')
    await page.screenshot({path:out+'/'+device+'-'+ed+'-opening.png'})
    const place=await root.getAttribute('data-place')
    await compareRoundTrip(page,phone,out+'/'+device+'-'+ed+'-compare.png')
    const play=page.locator('[data-testid="lab-v2-play"]:visible,[data-testid="lab-listen"]:visible,[data-testid="lab-desktop-play"]:visible,[data-testid="nr-header-play"]:visible').first()
    if(await play.count()){
     await play.click()
     await page.locator('.lab-audio-unavailable').waitFor({state:'visible',timeout:5000})
    }
    await page.waitForTimeout(1500)
    assert.equal(calls.length,0,'A text-only edition never asks for narration')
    assert.deepEqual(legacy,[],'A text-only edition never asks for recordings')
    assert.deepEqual(errors,[])
    results.cases.push({device,edition:ed,opening:true,compare:true,textOnly:true,playButton:await play.count()>0,bundle:state.bundle})
    await state.context.close()
   }
   if(book==='symposium'){
    for(const ed of ['original-en','modern-en']){
     const map=JSON.parse(fs.readFileSync('public/data/edition-migrations/symposium.positions.json','utf8'))
     const old=map.editions[ed].entries['7.69'],text=clean(old.oldText).split(' ').slice(0,4).join(' ')
     const place={bookId:book,headerBook:'Symposium',chapterNumber:7,sequentialChapter:7,paragraphIndex:69,wordIndex:0,pageIndex:8,primaryEditionKey:ed,updatedAt:1700000000000,deviceId:'acceptance',rev:1}
     const position={books:{[book]:place},recentChapters:{'symposium:7':place},owner:null,finished:{},hidden:{},lastSettledBookId:book,lastSettledAt:1700000000000,updatedAt:1700000000000,deviceId:'acceptance'}
     const highlights=[{id:'hl-1700000000000-migration',bookId:book,editionKey:ed,chapterNumber:7,paragraphIndex:69,endParagraphIndex:69,fromWord:0,toWord:4,text,note:'Keep this personal note',color:'sage',kept:true}]
     const state=await boot(browser,phone,ed,{position,highlights}),{page}=state
     await page.waitForFunction(()=>document.querySelector('[data-testid="lab-root"]')?.dataset.chapter==='8')
     await page.waitForFunction(()=>JSON.parse(localStorage.getItem('tinct-lab-highlights')||'[]')[0]?.contentMigrationStatus==='exact')
     const saved=await page.evaluate(()=>({position:JSON.parse(localStorage.getItem('tinct-lab-position')),marks:JSON.parse(localStorage.getItem('tinct-lab-highlights'))}))
     assert.equal(saved.marks[0].chapterNumber,8);assert.equal(saved.marks[0].paragraphIndex,0);assert.equal(saved.marks[0].note,highlights[0].note);assert.equal(saved.marks[0].text,text)
     assert.equal(saved.position.books.symposium.sequentialChapter,8);assert.equal(saved.position.books.symposium.contentRecovery.chapterNumber,7)
     await page.reload();await page.waitForFunction(()=>document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady==='true')
     assert.equal(await page.getByTestId('lab-root').getAttribute('data-chapter'),'8')
     await page.screenshot({path:out+'/'+device+'-'+ed+'-migrated.png'})
     results.cases.push({device,edition:ed,migration:saved,roundTrip:true});await state.context.close()
    }
   }
  }finally{await browser.close()}
 }
 fs.writeFileSync(out+'/publication-results.json',JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2))
}
main().catch(e=>{fs.writeFileSync(out+'/publication-failure.json',JSON.stringify({error:String(e),results},null,2));console.error(e);process.exitCode=1})
