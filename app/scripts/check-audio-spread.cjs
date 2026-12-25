require('./lib/oldReader.cjs')
const { markInternal } = require('./lib/internalTraffic.cjs')
const {chromium,webkit}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const origin='https://tinct.app',built=process.env.READER_BUILT!=='0',out='artifacts/audio-spread';
fs.mkdirSync(out,{recursive:true});
require('esbuild').buildSync({entryPoints:['src/narration/narrationCore.ts'],bundle:true,platform:'node',format:'cjs',outfile:path.join(out,'fixture-core.cjs')});
const {chunkNarrationText,narrationTextForParagraph}=require(path.resolve(out,'fixture-core.cjs'));
const bible=JSON.parse(fs.readFileSync('public/data/editions/bible-web-en.json','utf8'));
const chapter=n=>bible.chapters.find(c=>c.number===n);
async function ready(p){await p.waitForFunction(()=>document.querySelector('.lab')?.dataset.readerReady==='true');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(400);}
// The voice's clip plays to its end the way a real element ends it: once per play, and only a narration clip that is
// playing. Ending the same clip again before the reader has started the next one (a busy machine is slow to) would be an
// end no element sends, and the reader skips past what it queued next (Ezra 8 skipped outright, 10 Dec 2026).
async function endClip(p){
 const playing=await p.waitForFunction(()=>{const a=window.__audio;return !!a&&!a.paused&&/fixture=/.test(a.src)&&!(a.ended&&a.src===window.__endedSrc);},null,{timeout:5000}).then(()=>true,()=>false);
 if(playing)await p.evaluate(()=>{const a=window.__audio;window.__endedSrc=a.src;a.currentTime=a.duration;a.ended=true;a.dispatchEvent(new Event('ended'));});
}
// Play/Pause as a reader presses it. The button itself takes the press, not its icon: the icon swaps (Pause, the loading
// ring) while this fixture's voice reads as stalled, and a press whose node is replaced before release is no click.
async function pressPlay(p){
 const button=p.getByTestId('lab-v2-play');
 assert.equal(await button.evaluate(b=>{const r=b.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===b;}),true,'A press on Play/Pause lands on the button, not on its icon');
 await button.click();
}
async function geometry(p){return p.evaluate(()=>[...document.querySelectorAll('.lab-page-wrap > .lab-passage .lab-hearing-word[data-word-index]')].map(w=>{const r=w.getBoundingClientRect();return {text:w.textContent,p:w.dataset.paragraphIndex,w:w.dataset.wordIndex,x:Math.round(r.x),y:Math.round(r.y),width:Math.round(r.width),height:Math.round(r.height)}}));}
(async()=>{
const results=[];
for(const engine of [chromium,webkit].filter(e=>(process.env.READER_ENGINES||'chromium,webkit').split(',').includes(e.name()))){
 const browser=await markInternal(await engine.launch({args:engine===chromium?['--mute-audio']:[]}));
 const context=await browser.newContext({viewport:{width:1450,height:813},serviceWorkers:'block'});
 const calls=[];
 await context.route('**/*',async r=>{
  const u=new URL(r.request().url());
  if(u.origin!==origin)return r.abort();
  if(u.pathname==='/api/narration/voices')return r.fulfill({json:{enabled:true,provider:'grok',voices:[{key:'ara',label:'Ara',persona:'female'}]}});
  if(u.pathname==='/api/narration/ensure'){
   const b=r.request().postDataJSON();calls.push(b);
   return r.fulfill({json:{paragraphs:b.paragraphs.map(item=>{
    const source=chapter(b.chapter).paragraphs[item.index],text=narrationTextForParagraph(source),tokens=text.split(' '),duration=tokens.length/2;
    const words=tokens.map((text,i)=>({text,start:i/2,end:(i+1)/2}));
    const chunks=chunkNarrationText(source).map(chunk=>({...chunk,ready:true,hash:b.chapter+'-'+item.index+'-'+chunk.index,
      url:origin+'/api/audio-file?fixture='+b.chapter+'-'+item.index+'-'+chunk.index,duration:(chunk.wordTo-chunk.wordFrom)/2,
      words:tokens.slice(chunk.wordFrom,chunk.wordTo).map((text,i)=>({text,start:i/2,end:(i+1)/2})),timingsUsable:true}));
    return {paragraph:item.index,status:'ready',textHash:crypto.createHash('sha256').update(text).digest('hex'),chunkCount:chunks.length,readyChunks:chunks.length,duration,words,timingsUsable:true,chunks};
   })}});
  }
  if(u.pathname==='/api/lab-chat'){
   const b=r.request().postDataJSON();
   assert(b.companion?.intent==='define'&&b.companion.selection==='Jehohanan','Lookup uses selected name');
   return r.fulfill({json:{content:[{type:'text',text:JSON.stringify({kind:'person',name:'Jehohanan',importance:'minor',subtitle:'Test role at this passage',body:'Mocked contextual card for browser acceptance.'})}]}});
  }
  if(u.pathname.startsWith('/api/'))return r.fulfill({status:404,body:'{}'});
  if(!built)return r.continue();
  const f=path.resolve('dist','.'+(u.pathname==='/reader'?'/app.html':u.pathname));
  return f.startsWith(path.resolve('dist')+'/')&&fs.existsSync(f)&&fs.statSync(f).isFile()?r.fulfill({path:f}):r.fulfill({status:404,body:'{}'});
 });
 await context.addInitScript(()=>{
  class SilentAudio extends EventTarget {
   constructor(){super();this.src='';this.currentTime=0;this.duration=100;this.paused=true;this.ended=false;this.playbackRate=1;this.preload='auto';window.__audio=this;}
   play(){this.paused=false;this.ended=false;this.dispatchEvent(new Event('playing'));return Promise.resolve();}
   pause(){this.paused=true;}
   load(){}
   removeAttribute(){this.src='';}
  }
  window.Audio=SilentAudio;
  HTMLMediaElement.prototype.play=async()=>{};
  localStorage.setItem('tinct-lab-prefs',JSON.stringify({primaryEdition:'web-en',fontFamily:'literata',fontSize:1.8,fontSizeExplicit:true,theme:'dark'}));
  sessionStorage.setItem('tinct:lab-reader-handoff',JSON.stringify({kind:'open-reader',bookId:'bible',primaryEditionKey:'web-en',savedPlace:{bookId:'bible',chapterNumber:location.search.includes('character-test')?413:410,paragraphIndex:0,wordIndex:0,page:0}}));
 });
 const p=await context.newPage();p.setDefaultTimeout(30000);const errors=[],refusedOnLeave=[];let leaving=false;
 // WebKit refuses a fetch that a page starts while it unloads and logs "Fetch API cannot load <url> due to access
 // control checks.", which Playwright reports as a page error. Only that refusal, for a same-origin narration fixture
 // (a same-origin load has no access check to fail) during this check's own navigation, is set aside; every other
 // page error still fails the check.
 const refusedFixture=/^(?:Fetch API cannot load https:)?\/\/?tinct\.app\/api\/audio-file\?fixture=\d+-\d+-\d+ due to access control checks\.$/;
 p.on('pageerror',e=>(leaving&&refusedFixture.test(e.message)?refusedOnLeave:errors).push(e.message));
 const go=async url=>{leaving=true;try{await p.goto(url);}finally{leaving=false;}};
 try{
  // Chapter length may end on either leaf at a given viewport. Select an
  // actual mixed spread, without assuming a fixed page count.
  for(const height of [813,879,940,740]){
   await p.setViewportSize({width:1450,height});
   // Spread assertions exercise Classic explicitly; the shared reader defaults to continuous Margin.
   await go(origin+'/reader?view=two-page');await ready(p);
   for(let i=0;i<30 && !await p.getByTestId('lab-next-chapter-opening').count();i++){
    if(await p.locator('.lab-page-wrap > .lab-passage .lab-chapter-end').count())break;
    await p.keyboard.press('ArrowRight');await ready(p);
   }
   if(await p.getByTestId('lab-next-chapter-opening').count())break;
  }
  assert.equal(await p.locator('.lab').getAttribute('data-chapter'),'410');
  await p.getByTestId('lab-next-chapter-opening').waitFor();
  const before=await geometry(p);
  await pressPlay(p);
  await p.waitForFunction(()=>window.__audio&&!window.__audio.paused);
  await p.waitForTimeout(400);
  assert.deepEqual(await geometry(p),before,'Play keeps the existing two leaves');
  await p.screenshot({path:path.join(out,engine.name()+'-before.png')});
  for(let i=0;i<30 && await p.locator('.lab').getAttribute('data-chapter')==='410';i++){
   await endClip(p);
   await p.waitForTimeout(400);
  }
  await p.waitForFunction(()=>document.querySelector('.lab').dataset.chapter==='411');await ready(p);
  assert.deepEqual(await geometry(p),before,'Ezra 8 stays on the same right leaf after audio handoff');
  await p.screenshot({path:path.join(out,engine.name()+'-after.png')});
  // Pause, and see it paused: a voice still playing would move the page under the spread checks below.
  await pressPlay(p);
  await p.waitForFunction(()=>window.__audio.paused);
  const openingKeys=before.filter(w=>w.x>725).map(w=>w.p+':'+w.w);
  await p.keyboard.press('ArrowRight');await ready(p);
  const after=await geometry(p);
  assert(!openingKeys.includes(after[0].p+':'+after[0].w),'Next spread starts beyond the heard opening');
  await p.keyboard.press('ArrowLeft');await ready(p);
  assert.deepEqual(await geometry(p),before,'Back returns to the same mixed spread');
  await go(origin+'/reader?character-test=1&view=two-page');await ready(p);
  const name=p.locator('.lab-page-wrap > .lab-passage [data-testid="lab-word"]').filter({hasText:/^Jehohanan[,.;]?$/}).first();
  for(let i=0;i<20 && !await name.count();i++){await p.keyboard.press('ArrowRight');await ready(p);}
  assert.equal(await p.locator('.lab').getAttribute('data-chapter'),'413');
  await name.click();
  await p.getByTestId('popup-contextual-character').waitFor();
  // The card's text follows the lookup answer; wait for it before counting.
  await p.getByText('Minor character',{exact:true}).first().waitFor();
  assert.equal(await p.getByText('Minor character',{exact:true}).count(),1);
  await p.screenshot({path:path.join(out,engine.name()+'-character.png')});
  // Owner round 1, item 14 (9 Dec 2026): "I don't want a right page to ever turn into a left page because you're
  // selecting audio". A tap on a word on the right leaf, playing and paused, moves the voice to that word and keeps
  // both leaves; the voice running off the right leaf turns one whole spread.
  await go(origin+'/reader?view=two-page');await ready(p);
  assert.equal(await p.locator('.lab').getAttribute('data-chapter'),'410');
  const leaves=async()=>{const g=await geometry(p),l=g.filter(w=>w.x<725),r=g.filter(w=>w.x>725);return {left:l[0]?l[0].p+':'+l[0].w:null,right:r[0]?r[0].p+':'+r[0].w:null,rightLast:r.length?{p:Number(r.at(-1).p),w:Number(r.at(-1).w)}:null};};
  const pair=s=>s.left+' | '+s.right;
  // The Bible's voice is followed by paragraph here (this fixture paints no spoken word): the voice's word is read from the
  // place saved, which a tap writes, and from the paragraph whose audio is loaded.
  const savedAt=()=>p.evaluate(()=>{const b=JSON.parse(localStorage.getItem('tinct-lab-position')||'null')?.books?.ezra;return b?b.sequentialChapter+':'+b.paragraphIndex+':'+b.wordIndex:null;});
  const paragraphLoaded=()=>p.evaluate(()=>(/fixture=410-(\d+)-/.exec(window.__audio.src)||[])[1]);
  const rightWord=frac=>p.evaluate(frac=>{const ws=[...document.querySelectorAll('.lab-page-wrap > .lab-passage [data-testid="lab-word"]')].filter(w=>{const r=w.getBoundingClientRect();return r.height>0&&r.left>760&&r.top>0&&r.bottom<innerHeight&&w.getClientRects().length===1&&/\p{L}{4,}/u.test(w.textContent);});const w=ws[Math.min(ws.length-1,Math.floor(ws.length*frac))];const r=w.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,key:w.dataset.paragraphIndex+':'+w.dataset.wordIndex};},frac);
  const spread0=await leaves();
  assert(spread0.left&&spread0.right,'Two leaves in view');
  await pressPlay(p);
  await p.waitForFunction(()=>window.__audio&&!window.__audio.paused);await p.waitForTimeout(400);
  assert.equal(pair(await leaves()),pair(spread0),'Play keeps the spread');
  const tap1=await rightWord(.5);
  await p.mouse.click(tap1.x,tap1.y);await p.waitForTimeout(700);
  assert.equal(pair(await leaves()),pair(spread0),'A tap on the right leaf while playing keeps both leaves');
  assert.equal(await savedAt(),'410:'+tap1.key,'The tapped word is the place saved');
  assert.equal(await paragraphLoaded(),tap1.key.split(':')[0],'The voice goes on in the tapped word\'s paragraph');
  assert.equal(await p.evaluate(()=>window.__audio.paused),false,'Still playing after the tap');
  await p.screenshot({path:path.join(out,engine.name()+'-tap-right-playing.png')});
  await pressPlay(p);
  await p.waitForFunction(()=>window.__audio.paused);await p.waitForTimeout(300);
  const tap2=await rightWord(.8);
  await p.mouse.click(tap2.x,tap2.y);await p.waitForTimeout(700);
  assert.equal(pair(await leaves()),pair(spread0),'A tap on the right leaf while paused keeps both leaves');
  assert.equal(await savedAt(),'410:'+tap2.key,'Paused, the tapped word is the place saved');
  await pressPlay(p);
  await p.waitForFunction(()=>!window.__audio.paused);await p.waitForTimeout(500);
  assert.equal(pair(await leaves()),pair(spread0),'Play after a paused tap keeps both leaves');
  await p.screenshot({path:path.join(out,engine.name()+'-play-after-paused-tap.png')});
  for(let i=0;i<60&&(await leaves()).left===spread0.left;i++){
   await endClip(p);
   await p.waitForTimeout(300);
  }
  await p.waitForTimeout(400);
  const turned=await leaves(),[tp,tw]=turned.left.split(':').map(Number),last=spread0.rightLast;
  assert.equal(await p.locator('.lab').getAttribute('data-chapter'),'410','The voice turns the spread within the chapter');
  assert((tp===last.p&&(tw===last.w||tw===last.w+1))||(tp===last.p+1&&tw===0),'The voice running off the right leaf turns one whole spread: '+pair(spread0)+' → '+pair(turned));
  await p.screenshot({path:path.join(out,engine.name()+'-voice-turns-spread.png')});
  assert.deepEqual(errors,[]);
  results.push({engine:engine.name(),passed:true,calls:calls.length,refusedOnLeave});
 }catch(e){fs.writeFileSync(path.join(out,engine.name()+'-failure.json'),JSON.stringify({calls,errors,refusedOnLeave,words:await geometry(p),state:await p.locator('.lab').evaluate(el=>({...el.dataset})),html:await p.locator('.lab-page-wrap').innerHTML()},null,2));await p.screenshot({path:path.join(out,engine.name()+'-failure.png')});throw e;}
 finally{await context.close();await browser.close();}
}
fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));console.log(results);
})().catch(e=>{console.error(e);process.exit(1)});
