require('./lib/oldReader.cjs')
const { markInternal } = require('./lib/internalTraffic.cjs')
const { chromium, webkit } = require('playwright')
const fs = require('node:fs')
const path = require('node:path')
const http = require('node:http')
const assert = require('node:assert/strict')
const manifest = require('../src/data/editionAvailability.json')
// editionAvailability.ts HOLD_READER_LINE, the hold panel's one neutral line.
const HOLD_READER_LINE = 'This edition isn’t available to read right now.'
const { offeredDanish } = require('./lib/offeredDanish.cjs')
const dir = process.env.ARTIFACT_DIR || 'artifacts/edition-holds'
fs.mkdirSync(dir, { recursive: true })
const origin = process.env.TEST_ORIGIN || 'http://127.0.0.1:5197'
let server
if (!process.env.TEST_ORIGIN) {
  const hub=fs.readFileSync('dist/read/index.html','utf8')
  const sitemap=require('./lib/sitemapFiles.cjs').readSitemapXml('dist/sitemap.xml')
  for(const id of [...manifest.wholeBooks,...(manifest.removedBooks||[])]){
    assert.ok(!hub.includes('/read/'+id),id+' absent from static discovery')
    assert.ok(!sitemap.includes('/read/'+id),id+' absent from sitemap')
  }
  // The offered Danish editions (OFFERED_DANISH_EDITIONS) stay out of the English book pages, the hub and the sitemap as
  // editions. Since 1 Dec 2026 a book's own Danish page (/nudansk/{slug}, src/seo/danishPages.ts) is named by an
  // hreflang="da" alternate and listed in the sitemap; that is not the edition, so hreflang is not counted here.
  for(const text of [hub,sitemap,fs.readFileSync('dist/read/to-the-lighthouse/book.html','utf8')])assert.ok(!/modern-da|Moderne Dansk|(?<!href)lang="da"/.test(text),'Danish edition absent from static discovery')
  server = http.createServer((req,res) => {
    const url = new URL(req.url, origin)
    const file = path.resolve('dist', '.' + (['/reader'].includes(url.pathname) ? '/app.html' : url.pathname))
    if (!file.startsWith(path.resolve('dist') + '/') || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404);res.end();return }
    const type = {'.js':'application/javascript','.css':'text/css','.json':'application/json','.html':'text/html','.woff2':'font/woff2'}[path.extname(file)] || 'application/octet-stream'
    res.writeHead(200, {'Content-Type':type});fs.createReadStream(file).pipe(res)
  }).listen(5197)
}
;(async () => {
 // Playwright's WebKit stops loading pages after about 65 contexts in one browser (25 Dec 2026: this check stood still at
 // the same count, whichever book came next). A fresh one takes over every 20.
 const start = { desktop: async () => markInternal(await chromium.launch({args:['--mute-audio']})), phone: async () => markInternal(await webkit.launch()) }
 const browsers = { desktop: await start.desktop(), phone: await start.phone() }, opened = { desktop: 0, phone: 0 }
 const newContext = async (width, options) => {
  const kind = width < 900 ? 'phone' : 'desktop'
  if (opened[kind] === 20) { await browsers[kind].close(); browsers[kind] = await start[kind](); opened[kind] = 0 }
  opened[kind]++
  return browsers[kind].newContext(options)
 }
 const results=[]
 try {
  const held = { ...manifest.editions, 'jane-eyre/modern-da': { reason: 'Danish editions are no longer offered' }, 'odyssey/modern-da': { reason: 'Danish editions are no longer offered' } }
  for (const [key,evidence] of Object.entries(held)) {
   const [bookId,editionKey] = key.split('/')
   for (const width of [390,1440]) {
    const context=await newContext(width,{serviceWorkers:'block',viewport:{width,height:900},isMobile:width<900,hasTouch:width<900})
    const page=await context.newPage()
    const writes=[]
    await page.route('**/api/**',r=>{ if (!['GET','HEAD'].includes(r.request().method())) writes.push(r.request().url());return r.fulfill({status:404,body:'{}'}) })
    await page.route('**/*.supabase.co/**',r=>r.fulfill({status:200,contentType:'application/json',body:'[]'}))
    const place={bookId,headerBook:bookId,chapterNumber:1,sequentialChapter:1,paragraphIndex:2,wordIndex:1,pageIndex:0,primaryEditionKey:editionKey,updatedAt:1700000000000,deviceId:'hold-test-device',rev:1}
    const position={books:{[bookId]:place},recentChapters:{},finished:{},hidden:{},lastSettledBookId:bookId,lastSettledAt:place.updatedAt,updatedAt:place.updatedAt,deviceId:place.deviceId,owner:null}
    const highlights=[{id:'hold-note',bookId,editionKey,chapterNumber:1,paragraphIndex:2,fromWord:0,endParagraphIndex:2,toWord:2,color:'yellow',text:'Preserved quotation',note:'Preserved personal note',kept:true}]
    const history={v:1,updatedAt:place.updatedAt,sessions:{preserved:{id:'preserved',seq:1,deviceId:place.deviceId,owner:null,state:'progressed',startedAt:place.updatedAt-1000,lastActiveAt:place.updatedAt,endedAt:place.updatedAt,completedAt:null,anchor:{bookId,editionKey,chapterNumber:1,chapterLabel:'Chapter 1',page:1,totalPages:null,paragraphIndex:2,wordIndex:1,range:{startParagraphIndex:2,startWordIndex:0,startCharOffset:0,endParagraphIndex:2,endWordIndex:2,endCharOffset:19,firstWords:'Preserved quotation',lastWords:'Preserved quotation'}}}}}
    const seed={'tinct:reading-memory':JSON.stringify(history),'tinct-lab-position':JSON.stringify(position),'tinct-lab-highlights':JSON.stringify(highlights),'tinct-lab-highlights-tap-cleanup-v1':'1',['tinct:notes:'+bookId]:'legacy-note',['tinct:reading-log:'+bookId]:'legacy-history'}
    await page.addInitScript(({seed,bookId,editionKey,width})=>{
      if(sessionStorage.getItem('hold-test-seeded'))return
      sessionStorage.setItem('hold-test-seeded','1')
      for(const [key,value] of Object.entries(seed))localStorage.setItem(key,value)
      if(width<900)sessionStorage.setItem('tinct:lab-reader-handoff',JSON.stringify({kind:'open-reader',bookId,primaryEditionKey:editionKey,savedPlace:{bookId,chapterNumber:1,paragraphIndex:2,wordIndex:1,page:0}}))
    },{seed,bookId,editionKey,width})
    await page.goto(origin+'/reader')
    await page.getByTestId('edition-hold').waitFor({timeout:30000})
    // The panel never prints the hold's internal reason (9 Dec 2026): one neutral line instead.
    const panel=await page.getByTestId('edition-hold').innerText()
    assert.ok(panel.includes(HOLD_READER_LINE),key+' neutral line')
    assert.ok(!panel.includes(evidence.reason)&&!/Anders|Rights:|Cole/.test(panel),key+' no internal reason')
    await page.getByText('Saved highlights and notes (1)',{exact:true}).click()
    await page.getByText('Preserved personal note',{exact:true}).waitFor()
    const unchanged=async()=> {
      const actual=await page.evaluate(keys=>Object.fromEntries(keys.map(key=>[key,localStorage.getItem(key)])),Object.keys(seed))
      assert.deepEqual(actual,seed,key+' '+width+' preserves all fixture bytes')
    }
    await unchanged()
    await page.screenshot({path:dir+'/'+bookId+'-'+editionKey+'-'+width+'.png'})
    await page.getByRole('button',{name:'Open preserved edition and annotations'}).click()
    await page.getByTestId('edition-hold-recovery').waitFor()
    await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true',null,{timeout:30000})
    assert.equal(await page.getByTestId('lab-root').getAttribute('data-reader-edition'),editionKey)
    await page.locator('.lab-page-wrap [data-testid="lab-word"]').first().waitFor()
    await page.waitForTimeout(1500)
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(500)
    await unchanged()
    assert.equal(writes.length,0,'No account writes during hold/recovery: '+writes.join(','))
    results.push({bookId,editionKey,width,preserved:true,recovery:true})
    await context.close()
   }
  }
  // Books removed from the library (removedBooks): a saved place or the library's hand-off never shows the hold
  // panel or a reason. One quiet line, then the library; every stored byte stays as it was and nothing is written.
  for (const bookId of manifest.removedBooks||[]) {
   for (const width of [390,1440]) {
    const context=await newContext(width,{serviceWorkers:'block',viewport:{width,height:900},isMobile:width<900,hasTouch:width<900})
    const page=await context.newPage()
    const writes=[]
    await page.route('**/api/**',r=>{ if (!['GET','HEAD'].includes(r.request().method())) writes.push(r.request().url());return r.fulfill({status:404,body:'{}'}) })
    await page.route('**/*.supabase.co/**',r=>r.fulfill({status:200,contentType:'application/json',body:'[]'}))
    await page.route(url=>url.pathname==='/library',r=>r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>Library</title><p data-testid="library-stub">Library</p>'}))
    const place={bookId,headerBook:bookId,chapterNumber:2,sequentialChapter:2,paragraphIndex:3,wordIndex:1,pageIndex:0,primaryEditionKey:'modern-en',updatedAt:1700000000000,deviceId:'removed-test-device',rev:1}
    const position={books:{[bookId]:place},recentChapters:{},finished:{},hidden:{},lastSettledBookId:bookId,lastSettledAt:place.updatedAt,updatedAt:place.updatedAt,deviceId:place.deviceId,owner:null}
    const highlights=[{id:'removed-note',bookId,editionKey:'modern-en',chapterNumber:2,paragraphIndex:3,fromWord:0,endParagraphIndex:3,toWord:2,color:'yellow',text:'Kept quotation',note:'Kept personal note',kept:true}]
    const seed={'tinct-lab-position':JSON.stringify(position),'tinct-lab-highlights':JSON.stringify(highlights),'tinct-lab-highlights-tap-cleanup-v1':'1',['tinct:notes:'+bookId]:'legacy-note'}
    await page.addInitScript(({seed,bookId,width})=>{
      if(sessionStorage.getItem('removed-test-seeded'))return
      sessionStorage.setItem('removed-test-seeded','1')
      for(const [key,value] of Object.entries(seed))localStorage.setItem(key,value)
      if(width<900)sessionStorage.setItem('tinct:lab-reader-handoff',JSON.stringify({kind:'open-reader',bookId,primaryEditionKey:'modern-en',savedPlace:{bookId,chapterNumber:2,paragraphIndex:3,wordIndex:1,page:0}}))
    },{seed,bookId,width})
    await page.goto(origin+'/reader')
    await page.getByTestId('book-left').waitFor({timeout:30000})
    const line=await page.getByTestId('book-left').innerText()
    assert.ok(line.includes('That book has left the library.'),bookId+' notice')
    assert.ok(!/Social Contract|Inequality|Rousseau|Anders|Rights|Cole/i.test(line),bookId+' names nothing')
    assert.equal(await page.getByTestId('edition-hold').count(),0,bookId+' no hold panel')
    await page.screenshot({path:dir+'/'+bookId+'-removed-'+width+'.png'})
    const actual=await page.evaluate(keys=>Object.fromEntries(keys.map(key=>[key,localStorage.getItem(key)])),Object.keys(seed))
    assert.deepEqual(actual,seed,bookId+' '+width+' preserves all fixture bytes')
    await page.waitForURL(url=>new URL(url).pathname==='/library',{timeout:10000})
    assert.equal(writes.length,0,'No account writes for a removed book: '+writes.join(','))
    results.push({bookId,width,removed:true,notice:true,library:true})
    await context.close()
   }
  }
  // Positive case: every offered Danish edition (OFFERED_DANISH_EDITIONS) is not held and opens.
  for (const [bookId,editionKey,width] of offeredDanish.map(key=>key.split('/')).flatMap(([b,k])=>[390,1440].map(w=>[b,k,w]))) {
   const context=await newContext(width,{serviceWorkers:'block',viewport:{width,height:900},isMobile:width<900,hasTouch:width<900})
   const page=await context.newPage(),errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   await page.route('**/api/**',r=>r.fulfill({status:404,body:'{}'}))
   await page.route('**/*.supabase.co/**',r=>r.fulfill({status:200,contentType:'application/json',body:'[]'}))
   await page.addInitScript(({bookId,editionKey})=>{
     if(sessionStorage.getItem('offered-test-seeded'))return
     sessionStorage.setItem('offered-test-seeded','1')
     sessionStorage.setItem('tinct:lab-reader-handoff',JSON.stringify({kind:'open-reader',bookId,primaryEditionKey:editionKey,savedPlace:{bookId,chapterNumber:1,paragraphIndex:0,wordIndex:0,page:0}}))
   },{bookId,editionKey})
   await page.goto(origin+'/reader'+(width<900?'?layout=phone':''))
   await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true',null,{timeout:30000})
   assert.equal(await page.getByTestId('edition-hold').count(),0,'offered Danish edition is not held')
   assert.equal(await page.getByTestId('lab-root').getAttribute('data-reader-edition'),editionKey)
   await page.locator('.lab-page-wrap [data-testid="lab-word"]').first().waitFor()
   assert.deepEqual(errors,[])
   await page.screenshot({path:dir+'/'+bookId+'-'+editionKey+'-offered-'+width+'.png'})
   results.push({bookId,editionKey,width,offered:true,opens:true})
   await context.close()
  }
  fs.writeFileSync(dir+'/results.json',JSON.stringify(results,null,2))
 } finally { await Promise.all(Object.values(browsers).map(browser=>browser.close())); if(server)server.close() }
})().catch(e=>{console.error(e);if(server)server.close();process.exitCode=1})
