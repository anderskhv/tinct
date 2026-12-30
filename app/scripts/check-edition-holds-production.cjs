const assert = require('node:assert/strict')
const fs = require('node:fs')
const { createHash } = require('node:crypto')
const manifest = require('../src/data/editionAvailability.json')
const { checkHeaders } = require('./lib/internalTraffic.cjs')
const { offeredDanish } = require('./lib/offeredDanish.cjs')
// The deployed Worker: production by default, or the staging rehearsal before it (TINCT_ORIGIN).
const origin = (process.env.TINCT_ORIGIN || 'https://tinct.app').replace(/\/+$/, '')
// The ruling's named exceptions: no human English original (Master and Margarita, Pinocchio, Fear and Trembling).
const KEEPS_MODERN_ENGLISH = new Set(['master-and-margarita', 'pinocchio', 'fear-and-trembling'])
const version = process.env.EXPECTED_BUILD_SHA
assert.ok(version, 'Pin production evidence to the deployed commit')
const get = async (path, expectedStatus = 200) => {
  const started = Date.now()
  let response
  console.log('HOLD_FETCH_START', JSON.stringify({ path }))
  try {
    response = await fetch(origin + path, {
      headers: checkHeaders({'User-Agent':'Tinct-availability-verification'}),
      // Bound both response headers and body, so a stalled asset cannot hold
      // production rollback until the entire acceptance job times out.
      signal: AbortSignal.timeout(60_000),
    })
    console.log('HOLD_FETCH_HEADERS', JSON.stringify({ path, status: response.status,
      elapsedMs: Date.now() - started, ray: response.headers.get('cf-ray') }))
    assert.equal(response.status, expectedStatus, path)
    const bytes = await response.arrayBuffer()
    console.log('HOLD_FETCH_DONE', JSON.stringify({ path, bytes: bytes.byteLength, elapsedMs: Date.now() - started }))
    return new Response(bytes, { status: response.status, headers: response.headers })
  } catch (error) {
    console.error('HOLD_FETCH_FAILURE', JSON.stringify({ path, elapsedMs: Date.now() - started,
      status: response?.status, ray: response?.headers.get('cf-ray'), error: String(error) }))
    throw error
  }
}

;(async()=>{
 const catalogue = await (await get('/lab/catalogue.json?v='+version)).json()
 const results=[]
 for(const [identity,evidence] of Object.entries(manifest.editions)){
   const [bookId,editionKey]=identity.split('/')
   const book=catalogue.books.find(b=>b.id===bookId)
   assert.ok(book,identity+' retained for saved readers')
   assert.equal(book.editions.find(e=>e.key===editionKey)?.discoveryAvailable,false,identity)
   assert.notEqual(book.defaultEditionKey,editionKey,identity+' not a new-reader default')
   const response=await get('/read/'+bookId+'?edition='+editionKey+'&chapter=1&paragraph=2&word=1')
   const html=await response.text()
   assert.ok(html.includes('Temporarily unavailable'),identity+' direct link')
   assert.ok(!html.includes(evidence.reason),identity+' never prints the internal reason')
   assert.ok(html.includes('heldEdition='+editionKey),identity+' exact recovery edition')
   assert.ok(html.includes('paragraph=2'),identity+' exact recovery paragraph')
   assert.equal(response.headers.get('cache-control'),'no-store')
   const bytes=Buffer.from(await (await get('/data/editions/'+bookId+'-'+editionKey+'.json?v='+version)).arrayBuffer())
   const sha256=createHash('sha256').update(bytes).digest('hex')
   assert.equal(sha256,evidence.sha256,identity+' asset unchanged')
   results.push({identity,sha256,discovery:false,directLink:true})
 }
 const hub=await (await get('/read/')).text()
 const sitemap=await require('./lib/sitemapFiles.cjs').fetchSitemapXml('',async address=>(await get(address)).text())
 for(const id of manifest.wholeBooks){
   assert.ok(!hub.includes('/read/'+id),id+' absent from static discovery hub')
   assert.ok(!sitemap.includes('/read/'+id),id+' absent from sitemap')
   assert.equal(catalogue.books.find(b=>b.id===id)?.discoveryAvailable,false)
   assert.ok(!catalogue.houses.some(h=>h.shelves.some(s=>s.bookIds.includes(id))))
 }
 // Their Modern English editions are offered again (not held). New readers open in the Original since 16 Dec 2026
 // (DECISIONS, "Original is the default edition", Anders; #1112), so the default is original-en and modern-en stays offered.
 // Books removed from the library (removedBooks): every old link is one 302 to the library, their text is gone.
 for(const id of manifest.removedBooks||[]){
   for(const path of ['/read/'+id,'/read/'+id+'/chapter-2','/'+id,'/reader?book='+id,'/library?book='+id,'/reader?heldBook='+id+'&heldEdition=modern-en']){
     const response=await fetch(origin+path,{redirect:'manual',headers:checkHeaders({'User-Agent':'Tinct-availability-verification'}),signal:AbortSignal.timeout(60_000)})
     assert.equal(response.status,302,path)
     assert.equal(response.headers.get('location'),'/library?notice=book-left',path)
     assert.match(response.headers.get('x-robots-tag')||'',/noindex/,path)
   }
   const data=await fetch(origin+'/data/editions/'+id+'-modern-en.json?v='+version,{headers:checkHeaders({'User-Agent':'Tinct-availability-verification'}),signal:AbortSignal.timeout(60_000)})
   assert.equal(data.status,410,id+' text gone')
   assert.ok(!hub.includes('/read/'+id)&&!sitemap.includes('/read/'+id),id+' absent from discovery')
   results.push({identity:id,removed:true,redirect:true,textGone:true})
 }
 for(const [id,key] of [['faust-part-1','modern-en'],['jerusalem','modern-en'],['macbeth','modern-en'],['as-you-like-it','modern-en']]){
   const book=catalogue.books.find(b=>b.id===id)
   assert.equal(book.discoveryAvailable,true)
   assert.equal(book.defaultEditionKey,'original-en',id+' opens new readers in the Original (#1112)')
   assert.equal(book.editions.find(e=>e.key===key)?.discoveryAvailable,true)
   assert.ok(!(await (await get('/read/'+id+'?edition='+key)).text()).includes('<h2>Temporarily unavailable</h2>'))
 }
 // Danish stays withdrawn everywhere except the one offered edition (OFFERED_DANISH_EDITIONS).
 for(const identity of ['jane-eyre/modern-da','odyssey/modern-da']){
   const [bookId,editionKey]=identity.split('/')
   assert.equal(catalogue.books.find(b=>b.id===bookId)?.editions.find(e=>e.key===editionKey)?.discoveryAvailable,false,identity)
   const html=await (await get('/read/'+bookId+'?edition='+editionKey+'&chapter=1&paragraph=2&word=1')).text()
   assert.ok(html.includes('Temporarily unavailable')&&html.includes('heldEdition='+editionKey),identity+' still held')
   results.push({identity,discovery:false,held:true})
 }
 // Books restricted in the runner's country (regionGate) are refused with 451 there:
 // check the refusal instead of the served bytes, so the gate itself is verified.
 const {restrictedBookIds}=await (await get('/api/restricted-books')).json()
 assert.ok(Array.isArray(restrictedBookIds),'restricted-books answers a list')
 for(const identity of offeredDanish){
   const [bookId,editionKey]=identity.split('/'),book=catalogue.books.find(b=>b.id===bookId)
   assert.equal(book.editions.find(e=>e.key===editionKey)?.discoveryAvailable,true,identity+' offered')
   if(restrictedBookIds.includes(bookId)){
     await get('/read/'+bookId+'?edition='+editionKey,451)
     await get('/data/editions/'+bookId+'-'+editionKey+'.json?v='+version,451)
     results.push({identity,restrictedHere:true})
     continue
   }
   // New readers open in the Original (#1112; DECISIONS 16 Dec 2026, "Original is the default edition"): original-en,
   // except the books with no human English original, which keep Modern English; never the offered Danish edition.
   const englishDefault=KEEPS_MODERN_ENGLISH.has(bookId)?'modern-en':'original-en'
   assert.equal(book.defaultEditionKey,englishDefault,identity+' not a new-reader default (the Original is, #1112)')
   assert.notEqual(book.defaultCompareEditionKey,editionKey,identity+' not a default compare')
   assert.ok(!(await (await get('/read/'+bookId+'?edition='+editionKey)).text()).includes('<h2>Temporarily unavailable</h2>'),identity+' not held')
   const local=fs.readFileSync('public/data/editions/'+bookId+'-'+editionKey+'.json')
   const sha256=createHash('sha256').update(Buffer.from(await (await get('/data/editions/'+bookId+'-'+editionKey+'.json?v='+version)).arrayBuffer())).digest('hex')
   assert.equal(sha256,createHash('sha256').update(local).digest('hex'),identity+' served bytes')
   results.push({identity,sha256,discovery:true,held:false})
 }
 for(const text of [hub,sitemap])assert.ok(!text.includes('modern-da'),'Danish edition absent from static discovery and sitemap')
 fs.mkdirSync('artifacts/edition-holds-production',{recursive:true})
 fs.writeFileSync('artifacts/edition-holds-production/served-evidence.json',JSON.stringify({version,at:new Date().toISOString(),results},null,2))
})().catch(error=>{console.error(error);process.exitCode=1})
