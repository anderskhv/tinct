// Near the end of a file, a page above that turns out shorter leaves the reader where they are (28 Dec 2026:
// the browser had already moved the view, and it was moved again, to the page before). node src/lab/sharedReader/pdf/pdfPageHeight.browser.mjs
import assert from 'node:assert/strict'
import { chromium, webkit } from '@playwright/test'
import {build} from 'esbuild'
const result=await build({stdin:{loader:'tsx',resolveDir:new URL('.', import.meta.url).pathname,contents:`
import React from 'react'
import { createRoot } from 'react-dom/client'
import { PdfContinuousSurface } from './PdfContinuousSurface'
let finish
const wait = new Promise(r=>finish=r)
window.finish=finish
window.reports=[]
const doc={numPages:3,destroy:async()=>{},getPage:async n=>{
 if (n===2) await wait
 return {getViewport:({scale})=>({width:600*scale,height:(n===2?320:900)*scale,scale,transform:[scale,0,0,-scale,0,900*scale]}),
 render:()=>({promise:Promise.resolve()}),getTextContent:async()=>({items:[]})}
}}
createRoot(document.querySelector('#app')).render(<PdfContinuousSurface phone initialPlace={{page:3,frac:.51}} bytes={async()=>new Uint8Array([1]).buffer} openDocument={async()=>doc} onVisiblePlace={(x)=>window.reports.push(x)}/>)
`},jsx:'automatic',bundle:true,write:false,outdir:'test-scope',define:{'process.env.NODE_ENV':'"production"','import.meta.env':'{}'},logLevel:'silent'})
for(const e of [chromium,webkit]){
 const b=await e.launch({headless:true,args:e===chromium?['--mute-audio']:[]})
 try{
  const p=await b.newPage({viewport:{width:632,height:650}})
  p.setDefaultTimeout(15000)
  await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<style>html,body,#app{height:100%;margin:0;}</style><div id="app"></div>'}))
  p.on('pageerror',err=>console.error(err.message.slice(0,90)))
  await p.goto('http://127.0.0.1/')
  // Styles first, as the app loads them: without them the pages cannot scroll yet, and the start place is lost.
  const css=f=>f.path.endsWith('.css')
  for(const f of result.outputFiles.filter(css))await p.addStyleTag({content:f.text})
  for(const f of result.outputFiles.filter(f=>!css(f)))await p.addScriptTag({content:f.text})
  await p.locator('[data-page="3"][data-ready="true"]').waitFor()
  await p.waitForTimeout(330)
  const state=()=>p.evaluate(()=>{const el=document.querySelector('.pdf-original__scroll'),sheet=document.querySelector('.pdf-original__slot[data-page="3"]');return [el.scrollTop,el.scrollHeight-el.clientHeight,sheet.offsetTop,sheet.offsetHeight,window.reports.at(-1)]})
  const before=await state()
  await p.evaluate(()=>window.finish())
  await p.waitForTimeout(500)
  const after=await state()
  assert.equal(before[4].page,3)
  assert.equal(after[4].page,3,`${e.name()}: ${JSON.stringify({before,after})}`)
  assert(Math.abs(after[4].frac-before[4].frac)<.01&&Math.abs((after[0]-after[2])-(before[0]-before[2]))<2,`${e.name()}: ${JSON.stringify({before,after})}`)
  console.log(`ok   ${e.name()}: the place stays when a page above grows shorter`)
 }finally{await b.close()}
}
