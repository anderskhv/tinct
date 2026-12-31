import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { checkFetch } from './lib/internalTraffic.cjs'
// Report only (Anders, 29 Dec 2026; DECISIONS.md): the share picture, the app icon and the manifest are the exact files
// expected. A page that does not answer still fails.
import { softCheck } from './lib/reportOnly.cjs'
// Pages are fetched from the deployed Worker (TINCT_ORIGIN: production, or the staging rehearsal before it); the
// social image they name is always on the public host.
const origin=(process.env.TINCT_ORIGIN||'https://tinct.app').replace(/\/+$/,''), PUBLIC='https://tinct.app'
const results=[]
for(const [path,image] of [
 ['/', '/brand/20261125/share-tinct-1200x630.jpg'],
 ['/library', '/brand/20261125/share-tinct-1200x630.jpg'],
 ['/reader', '/brand/20261125/share-tinct-1200x630.jpg'],
 ['/library?book=frankenstein','/brand/20261201/books/frankenstein.jpg'],
 ['/read/the-prince','/brand/20261201/books/the-prince.jpg'],
]){
 const response=await checkFetch(origin+path);assert.equal(response.status,200,path)
 const html=await response.text()
 const passed=[
  softCheck((html.match(/property="og:image"/g)||[]).length===1,'Brand: '+path+' has one social image'),
  softCheck(html.includes('content="'+PUBLIC+image+'"'),'Brand: '+path+' uses its public brand card',image),
  softCheck(html.includes('href="/brand/20260921/apple-touch-icon.png"'),'Brand: '+path+' install icon'),
  softCheck(html.includes('href="/brand/manifest.webmanifest"'),'Brand: '+path+' manifest'),
 ].every(Boolean)
 results.push({path,image,passed})
}
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
for(const path of ['/brand/manifest.webmanifest','/brand/20260921/favicon.svg','/brand/20260921/apple-touch-icon.png','/brand/20260921/icon-maskable-512.png','/brand/20261125/share-tinct-1200x630.jpg','/brand/20261201/books/frankenstein.jpg','/brand/20261201/books/the-prince.jpg','/brand/20261201/books/vindication-rights-of-woman.jpg']){
 const response=await checkFetch(origin+path)
 if(!softCheck(response.status===200,'Brand: '+path+' answers',{status:response.status})){results.push({path,status:response.status,passed:false});continue}
 const remote=Buffer.from(await response.arrayBuffer()),expected=await fs.readFile('dist'+path)
 results.push({path,sha256:hash(remote),passed:softCheck(hash(remote)===hash(expected),'Brand: '+path+' serves the deployed asset',{served:hash(remote),built:hash(expected)})})
}
await fs.mkdir('artifacts/brand',{recursive:true})
await fs.writeFile('artifacts/brand/production.json',JSON.stringify(results,null,2))
console.log(JSON.stringify(results))
