import {shelfBookCount} from './shelf-count.js';
import {shelfPicture,keepAhead} from './shelf-picture.js?v=20261225rest';
import { reviewedHooks, reviewedCast } from './reviewed-introductions.js?v=20261120shelf';
import {periodGroups,inPeriod,populatedShelves,collectionReels,compositionYears,homeRows,menuShelves} from './browse-groups.js?v=20261120shelf';
import '/lab/display-profile.js';
import {registerCommands,openCommands,commandsEnabled} from '/omarchy/experience.js?v=20261005h1';
import {readVisit,rememberVisit} from './visit.js?v=20261001visit';
import {mountHeroNavigation} from './hero-navigation.js?v=20260928covers';
import {mountBookshelf} from './bookshelf.js?v=20261229land';
import {authorPortrait,loadAuthorFlap,renderAuthorFlap,renderImageCredits,authorImageFor} from './authors.js?v=20261009rel10';
import {readingRoom,sceneAsset,tableCrop} from './reading-room.js?v=20260928covers';
import {books} from './books.js?v=20260928covers';
import {opensReader} from './reader-href.js?v=20261020open';
import {loadCatalogueData,loadCatalogue,libraryBook,attachCatalogue,loadIntroduction,loadPrimer,readerDestination,readingApi} from './catalogue.js?v=20261120shelf';
import {drawSceneLife,drawSceneFilm,scenePainting,sceneLifeBoxes} from './scene-life.js?v=20261021still';
import {mountSceneVideo} from './scene-video.js?v=20261001v4';
import {categories,eras,metadata} from './taxonomy.js?v=20261120shelf';
import {clamp,ease,mix,destination,bookPages,orbFrame,sceneCrop,panelBounds,TUCK,tuckAt,tuckStep,tuckRelease,tuckSettled,tuckShape,tuckRestY,tuckCovers,NEW_OPENING_ROOM,coverGround} from './motion.js?v=20261209open';
import {renderBookMetadata,readingTime,bookCategory} from './book-metadata.js?v=20261120shelf';
import {enabled as addEnabled,warmFreeSearch,borrowFromCatalogue,renderSearchGroups,tinctRow,addEngine,paperCover,appendOwnShelf,setAddBusy,syncSearchAddFile,syncLibraryAdd,syncShelfAdd,confirmDeleteUpload,deleteUpload,editOwnBookDetails,ownTableId,ownBookCard,shelfMenu,shelfMenuOpenIn,afterShelfMenu,closeShelfMenus,shelfAction,READ_LATER,OFF_READING,ADD_PARAM,PREMIUM_PAGE,resetAddAccess,canAdd,finishAdd,openFileEntry} from './add-to-tinct.js?v=20261227front';
import {openHandoffFiles,peekPasteHandoff} from '../addbook/js/file-handoff.js?v=20261109bulk';
// The new reader's switch (docs/design/reader-redesign/build/FLAG.md § 3): read and stripped from the address here, so
// a book opened from the library carries it into the reader. It decides the opening motion only (DESIGN-RULES 1.2a).
import {applyNewReaderFromUrl,newReaderEnabled} from '/lab/new-reader-activation.js?v=20261208s6';
import {sharedReaderEnabled as sharedReaderOn,SHARED_READER_DEFAULT} from '/lab/shared-reader-activation.js?v=20261023activate';
try{applyNewReaderFromUrl();}catch{}
let newReaderOnce=null;
/** Whether the new reader is on for this device, read once per page load (FLAG.md § 3, rule 4). */
const newReaderOn=()=>{if(newReaderOnce===null){try{newReaderOnce=sharedReaderOn(location.search)&&newReaderEnabled((()=>{try{return localStorage;}catch{return null;}})());}catch{newReaderOnce=false;}}return newReaderOnce;};
// The new reader needs the shared reader (FLAG.md § 3). Where the build leaves the shared reader off, the library has it
// from its address (sharedReader=1), so a book opened in the new reader carries it to the reader (as
// sharedReaderDestination does for the reader's own redirects); otherwise the reader would open without it.
const newReaderHref=href=>{if(SHARED_READER_DEFAULT)return href;try{const url=new URL(href,location.origin);if(url.origin!==location.origin||url.pathname!=='/reader')return href;url.searchParams.set('sharedReader','1');return url.pathname+url.search+url.hash;}catch{return href;}};
// Every way into the reader: with the switch on it carries sharedReader=1 as the book opening does (newReaderHref);
// with it off the address is the one it always was.
// Keep the preview on same-site returns, including sign-in and Add. Never change a shared book URL.
function libraryReturn(href='/library'){
 if(!newReaderOn()||SHARED_READER_DEFAULT)return href;
 const url=new URL(href,location.origin);
 url.searchParams.set('sharedReader','1');
 return url.pathname+url.search+url.hash;
}
const premiumReturn=()=>newReaderOn()?`/sign-in?mode=account&returnTo=${encodeURIComponent(libraryReturn())}`:PREMIUM_PAGE;
const readerHref=href=>newReaderOn()?newReaderHref(href):href;
// The new design has no librarian (owner ruling, Anders, 11 Dec 2026: "remove the librarian from the new design
// entirely"): with the new reader's switch on, the orb, its panel, Chat and Talk with the librarian and their commands are
// not offered and its code is never fetched. The old design keeps it unchanged. The server route is untouched.
const LIBRARIAN=!newReaderOn();
if(newReaderOn())document.documentElement.dataset.nrLibrary='1';
if(!newReaderOn() || document.documentElement.dataset.eink==='true')delete document.documentElement.dataset.awaitBinding;
// The new reader's book opening (D12, Anders 17 Dec 2026; the standard one since 23 Dec 2026): ?opening=1 puts the first
// opening back for this device, ?opening=2 returns to this one (src/lab/newReader/opening/openingTwo.ts reads the same
// key). The old reader's opening is unchanged.
let openingTwoOnce=null;
const openingTwo=()=>{if(openingTwoOnce===null){try{const key='tinct:opening-version',asked=new URLSearchParams(location.search).get('opening');if(asked==='1'||asked==='0')localStorage.setItem(key,'1');else if(asked==='2')localStorage.removeItem(key);openingTwoOnce=newReaderOn()&&localStorage.getItem(key)!=='1';}catch{openingTwoOnce=newReaderOn();}}return openingTwoOnce;};
openingTwo(); // asked now, while the address still carries it
// A fresh library document (including Back without BFCache) cannot resume the previous outbound flight.
// The reader's place and the phone's return picture have separate lifetimes.
function clearDeskOpening(){
 try{sessionStorage.removeItem('tinct:desk-shelf');sessionStorage.removeItem('tinct:opening');}catch{}
}
clearDeskOpening();
// On Continue, the reader keeps this page in view while it lays out the saved place (boot-wait.js).
if (newReaderOn() && 'onpagereveal' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
 const style=document.createElement('style');
 style.textContent='@view-transition{navigation:auto}body.leaving::after{background:#0003}';
 document.head.append(style);
}

import {openOwnStart} from './own-start.js?v=20261227front';
import {librarySearch} from './library-search.js?v=20261113dasearch';
import {recordRects,playFlip,fadeOut,markGone} from './shelf-motion.js?v=20261009cover';
import {readJustFinished,forgetJustFinished,stagedTable,playLanding,markLanding,addFinishedOn,MOVE_MS as LANDING_MOVE_MS,MARK_MS as LANDING_MARK_MS} from './shelf-landing.js?v=20261230lift';
import {catalogueArt,coverSources} from './cover-assets.js?v=20261009owncover';
import {shortTitle} from '../book-title.js?v=20261009owncover';
import {bookCoverSrc} from '../book-cover.js?v=20261009owncover';
import {createQuietLoads,stopOnAbort} from './quiet-loads.js?v=20261015quietopen';
import {mountConjectureHero,CONJECTURE_IDS} from './conjecture-hero.js?v=20261126conj';
const $=id=>document.getElementById(id), all=s=>[...document.querySelectorAll(s)];
// The Conjecture Institute link (/conjecture; boot.js, conjecture-hero.js): its hero replaces the featured scene.
const conjecture=window.__library2Boot?.collection==='conjecture';
const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
const reduced={get matches(){return motionPreference.matches||document.documentElement.dataset.eink==='true';}};
let savedBooks=new Set(),savedReady=false;const pendingSaves=new Map();
const iconPaths={readArrow:'<path d="M2 12h20m-6-6 6 6-6 6"/>',search:'<circle cx="10.8" cy="10.8" r="7.3"/><path d="m16 16 5 5"/>',play:'<path d="m6 3 15 9-15 9z"/>',minus:'<path d="M5 12h14"/>',plus:'<path d="M12 5v14M5 12h14"/>',mic:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-3 0h6"/>',mute:'<path d="m3 3 18 18M9 9v3a3 3 0 0 0 5 2M9 5a3 3 0 0 1 6 0v4M5 10v2a7 7 0 0 0 12 5M19 10v2M12 19v3"/>',chat:'<path d="M21 11.5a8.5 8.5 0 0 1-12.5 7.4L3 21l2.1-5.5A8.5 8.5 0 1 1 21 11.5Z"/>',end:'<path d="m6 6 12 12M18 6 6 18"/>',send:'<path d="m22 2-7 20-4-9L2 9 22 2ZM11 13 22 2"/>'};
function icon(name){return `<svg viewBox="0 0 24 24" aria-hidden="true">${iconPaths[name]||''}</svg>`;}
all('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon));
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;}
// A book being read opens straight in the reader, or says it could not (reader-href.js).
let openingReader=false;
async function openInReader(book){if(openingReader)return;openingReader=true;document.body.classList.add('leaving');try{const [href]=await Promise.all([readerDestination(book,null),new Promise(r=>setTimeout(r,240))]);if(!opensReader(href))throw new Error('Reader unavailable');stopReaderWarm();location.assign(readerHref(href));}catch{openingReader=false;document.body.classList.remove('leaving');notice('This book could not open. Please try again.');}}
let noticeTimer;function notice(text){$('notice').textContent=text;$('notice').hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').hidden=true,5000);}
// A link to a book removed from the library (the Worker's src/worker/lib/removedBooks.ts sends it here with
// ?notice=book-left): one quiet line, the reader's copy (src/i18n/readerCopy.ts notice.bookLeft), and a clean address.
export const BOOK_LEFT_NOTICE='That book has left the library.';
try{const query=new URLSearchParams(location.search);if(query.get('notice')==='book-left'){query.delete('notice');const rest=query.toString();history.replaceState(history.state,'',location.pathname+(rest?'?'+rest:'')+location.hash);notice(BOOK_LEFT_NOTICE);}}catch{}
const images={};const textures=new Map();
// Optional warming (other books' scenes, sketches, hero covers) yields to a book being opened.
const quiet=createQuietLoads();
// The starter books wear their approved cover (covers/v2 and its @2x, 1 Dec 2026), as the catalogue gives it.
for(const book of books){const art=catalogueArt(book.id);book.cover=art.src;book.coverSources=coverSources(book.id,art);}
// Books held from the shelves that a typed search still finds (War and Peace, 2026-10-08): not in `books`, but they have covers.
const searchOnlyBooks=[];
/** A book by id among every book the page paints: the shelves' books and the search-only ones. */
function bookById(id){return books.find(b=>b.id===id)||searchOnlyBooks.find(b=>b.id===id);}
const imageSrc=key=>`assets/${key==='room-wide'?'room-wide-v2':key==='room'?'room-sharp':key}.jpg`;
async function loadImage(key,low,signal,kept){if(images[key])return images[key];const im=new Image();im.fetchPriority=low?'low':'high';im.src=imageSrc(key);await (signal?Promise.race([im.decode(),stopOnAbort(im,signal,kept)]):im.decode());images[key]=im;if(reduced.matches)drawScene(performance.now());return im;}
function triangle(ctx,img,s,d){const [p,q,r]=s,[a,b,c]=d;const det=(q[0]-p[0])*(r[1]-p[1])-(r[0]-p[0])*(q[1]-p[1]);const aa=((b[0]-a[0])*(r[1]-p[1])-(c[0]-a[0])*(q[1]-p[1]))/det,cc=((c[0]-a[0])*(q[0]-p[0])-(b[0]-a[0])*(r[0]-p[0]))/det,bb=((b[1]-a[1])*(r[1]-p[1])-(c[1]-a[1])*(q[1]-p[1]))/det,dd=((c[1]-a[1])*(q[0]-p[0])-(b[1]-a[1])*(r[0]-p[0]))/det;ctx.save();ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.lineTo(...c);ctx.closePath();ctx.clip();ctx.transform(aa,bb,cc,dd,a[0]-aa*p[0]-cc*p[1],a[1]-bb*p[0]-dd*p[1]);ctx.drawImage(img,0,0);ctx.restore();}
function makeTextures(){for(const book of books){const c=document.createElement('canvas');c.width=480;c.height=720;const ctx=c.getContext('2d');if(book.crop){const [x,y,w,h]=book.crop;ctx.drawImage(images.plate,x,y,w,h,0,0,480,720);}else{const corners=[[740,133],[1006,154],[1012,585],[739,588]];const point=(u,v)=>[mix(mix(corners[0][0],corners[1][0],u),mix(corners[3][0],corners[2][0],u),v),mix(mix(corners[0][1],corners[1][1],u),mix(corners[3][1],corners[2][1],u),v)];for(let j=0;j<12;j++)for(let i=0;i<8;i++){const u=i/8,v=j/12,u2=(i+1)/8,v2=(j+1)/12;const s=[point(u,v),point(u2,v),point(u2,v2),point(u,v2)],d=[[u*480,v*720],[u2*480,v*720],[u2*480,v2*720],[u*480,v2*720]];triangle(ctx,images.original,[s[0],s[1],s[2]],[d[0],d[1],d[2]]);triangle(ctx,images.original,[s[0],s[2],s[3]],[d[0],d[2],d[3]]);}}textures.set(book.id,c);}paintCovers();}
// A cover is painted at the size it is shown (its CSS width × the screen's pixel ratio, at
// most the painting's own), never at the painting's full 1024×1536: 120 full-size cover
// canvases held ~1 GB of canvas and GPU memory on loading /library (2026-10-08). A canvas not
// laid out yet (detached, hidden) gets at most COVER_FALLBACK_WIDTH (a shelf cover not painted while off screen,
// styles.css content-visibility, reads its card's width: its own reads 0); the observer below repaints
// a cover when it is shown at a size its pixels no longer suit (a resize, the hero's cover).
const COVER_FALLBACK_WIDTH=600;
function coverSize(c,texture){const nw=texture.naturalWidth||texture.width,nh=texture.naturalHeight||texture.height;if(!nw||!nh)return [nw,nh];const css=c.isConnected?c.clientWidth||c.closest('.book-card')?.clientWidth||0:0,dpr=Math.min(devicePixelRatio||1,2);const w=Math.max(1,Math.min(nw,css?Math.ceil(css*dpr):COVER_FALLBACK_WIDTH));return [w,Math.max(1,Math.round(w*nh/nw))];}
// The observer only notes covers; observing new ones and repainting wait for the next frame.
// A cover painted while the browser delivers resize notifications (an image decode settling
// mid-frame in WebKit) was observed inside that loop, and every such new observation went
// undelivered: "ResizeObserver loop completed with undelivered notifications" (2026-10-08).
const coverResize=typeof ResizeObserver==='undefined'?null:new ResizeObserver(entries=>{for(const {target} of entries)coverRecheck.add(target);scheduleCoverWork();});
const coverWatch=new Set(),coverRecheck=new Set();let coverWork=0;
function scheduleCoverWork(){if(!coverWork)coverWork=requestAnimationFrame(()=>{coverWork=0;for(const c of coverWatch)coverResize.observe(c);coverWatch.clear();for(const c of coverRecheck){const texture=c.isConnected&&c.dataset.painted&&textures.get(c.dataset.book);if(!texture)continue;const [w]=coverSize(c,texture);if(Math.abs(w-c.width)>w*.25)paintCover(c,c.dataset.book);const book=(texture.naturalWidth||texture.width)<c.clientWidth*Math.min(devicePixelRatio||1,2)*.8&&(coverBooks.get(c)||bookById(c.dataset.book));if(book)shelfCover(book);}coverRecheck.clear();});}
function watchCover(c){if(!coverResize)return;coverWatch.add(c);scheduleCoverWork();}
// Load the binding alongside the first artwork. Once ready, all repaints are synchronous:
// no unbound frame between a resize, a new hero or a desk thumbnail and the moving book.
let binding=null,bindingReady=null;
if(newReaderOn()&&document.documentElement.dataset.eink!=='true'){
 const load=leatherBook().then(async L=>{binding={L,grain:await L.leatherGrain()};if(framedOpening()&&leatherShelf()){void bookFlight().catch(()=>{});void readerFrame().catch(()=>{});}if(!bindingReady)paintCovers();}).catch(()=>{delete document.documentElement.dataset.awaitBinding;});
 // A stalled grain file must never leave the library without covers.
 bindingReady=Promise.race([load,new Promise(done=>setTimeout(done,500))]).then(()=>{bindingReady=null;});
}
function paintCover(c,id){
 if(bindingReady)return bindingReady.then(()=>{if(!c.dataset.book||c.dataset.book===id)paintCover(c,id);});
 const texture=textures.get(id);if(!texture||c.dataset.released)return;const [w0,h0]=coverSize(c,texture);c.width=w0;c.height=h0;delete c.dataset.leather;const ctx=c.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(texture,0,0,w0,h0);if(!c.dataset.painted&&c.dataset.book)watchCover(c);c.dataset.painted='true';if(c.parentElement?.id==='hero-book')$('hero-cover-preview').hidden=true;const book=bookById(id);if(book?.typeset){const w=c.width,h=c.height;
const designs={
 'julius-caesar':{lines:['JULIUS','CAESAR'],y:.16,size:.16,align:'left',x:.10},
 'the-prince':{lines:['THE','PRINCE'],y:.68,size:.15,align:'center',x:.5},
 'jane-eyre':{lines:['Jane','Eyre'],y:.24,size:.21,align:'center',x:.5,italic:true},
 'odyssey':{lines:['THE ODYSSEY'],y:.12,size:.086,align:'center',x:.5},
 'crime-and-punishment':{lines:['CRIME','AND','PUNISHMENT'],y:.17,size:.115,align:'left',x:.09},
 'pride-and-prejudice':{lines:['Pride &','Prejudice'],y:.67,size:.12,align:'center',x:.5,italic:true}};
const d=designs[book.id];ctx.fillStyle='#efe6cc';ctx.textAlign=d.align;ctx.textBaseline='middle';ctx.shadowColor='#090b08';ctx.shadowBlur=w*.013;
ctx.font=`${d.italic?'italic ':''}${w*d.size}px Georgia`;d.lines.forEach((line,i)=>ctx.fillText(line,w*d.x,h*d.y+i*w*d.size*1.15,w*.83));ctx.font=`${w*.033}px Georgia`;ctx.textAlign='center';ctx.fillText(book.author.toUpperCase(),w/2,h*.945,w*.86);ctx.shadowBlur=0;
if(book.id==='odyssey'){ctx.strokeStyle='#d1bd7780';ctx.lineWidth=w*.003;ctx.beginPath();ctx.moveTo(w*.15,h*.17);ctx.lineTo(w*.85,h*.17);ctx.stroke();}
}if(binding)paintLeather(c,id);}


function paintCovers(){all('canvas[data-book]').forEach(c=>paintCover(c,c.dataset.book));}
// Covers load as they near the screen: the full catalogue must not download at once.
const coverReady=new Map();
// A cover's painting is kept as a bitmap at most COVER_TEXTURE_WIDTH wide (the hero's cover at a
// 2× screen), not as the decoded 1024×1536 image: each full-size source stayed in the decode
// cache for every canvas drawn from it (≈6 MB apiece, 300+ MB on loading /library).
const COVER_TEXTURE_WIDTH=640;
async function coverTexture(im,cap=COVER_TEXTURE_WIDTH){const nw=im.naturalWidth,nh=im.naturalHeight;if(!nw||!nh||nw<=cap||typeof createImageBitmap!=='function')return im;try{return await createImageBitmap(im,{resizeWidth:cap,resizeHeight:Math.round(cap*nh/nw),resizeQuality:'high'});}catch{return im;}}
// Each surface takes the cover at about the pixels it draws (2026-10-10): the shelves' cards (106-212
// CSS px, at most 2× in the canvas) and the desk (at most 235 CSS px) the 480 px copy, the hero its
// 960, the introduction's large cover the painting whole, from the book's own list of files
// (cover-assets.js coverSources: a painting's copies, or catalogue art and its @2x, or the one file).
// A texture already loaded smaller than a later surface needs is replaced by the larger one.
// A warming load (a signal: another featured book's hero cover) only downloads the file (2026-10-21): six
// decoded 960 px covers held 32 MB on a phone for books not on screen; choosing one decodes it from the cache.
function ensureCover(book,need=COVER_SHELF_PX,signal){if(signal&&!book.paper){const source=coverSource(book,need);if(coverReady.has(book.id)&&(textureWidths.get(book.id)||0)>=Math.min(need,source.width))return coverReady.get(book.id);const im=new Image();im.fetchPriority='low';const loaded=new Promise((resolve,reject)=>{im.onload=()=>resolve();im.onerror=reject;});im.src=source.src;return Promise.race([loaded,stopOnAbort(im,signal)]);}if(book.paper&&!coverReady.has(book.id)){textures.set(book.id,paperCover(book.title,book.author));coverReady.set(book.id,Promise.resolve());textureWidths.set(book.id,Infinity);all('canvas[data-book]').filter(c=>c.dataset.book===book.id).forEach(c=>paintCover(c,book.id));}const source=coverSource(book,need);if(!coverReady.has(book.id)||(textureWidths.get(book.id)||0)<Math.min(need,source.width)){textureWidths.set(book.id,need<COVER_SHELF_PX?Math.min(need,source.width):source.width);const load={kept:!signal};coverLoads.set(book.id,load);const ready=(async()=>{const im=new Image();if(need>=COVER_HERO_PX)im.fetchPriority='high';else if(soonCovers.delete(book.id))im.fetchPriority='high';im.src=source.src;await (signal?Promise.race([im.decode(),stopOnAbort(im,signal,()=>load.kept)]):im.decode());textures.set(book.id,await coverTexture(im,need<COVER_SHELF_PX?need:Math.max(COVER_TEXTURE_WIDTH,Math.min(need,im.naturalWidth||need))));all('canvas[data-book]').filter(c=>c.dataset.book===book.id).forEach(c=>paintCover(c,book.id));})();ready.catch(()=>{if(coverReady.get(book.id)===ready){coverReady.delete(book.id);textureWidths.delete(book.id);}if(!signal?.aborted||load.kept)paperFallback(book);});coverReady.set(book.id,ready);}else if(!signal){const load=coverLoads.get(book.id);if(load)load.kept=true;}return coverReady.get(book.id);}
// A warming load (with a signal, quiet-loads.js) stops when a book opens, unless a surface came to need it meanwhile.
const coverLoads=new Map();
const COVER_SHELF_PX=480,COVER_HERO_PX=960;
// The opening cover is drawn from the painting's 960 px copy (≈240 KB), the hero's own, not its 1024 px original
// (≈740 KB): the book waited for the original before it moved (0.85 s on a phone network, 2026-10-21,
// scripts/check-library-speed.mjs), for 6% more pixels than the copy. A featured book's copy is often already here.
// A cover without painted copies (catalogue art: 540 px and its 1080 px @2x) still opens from its largest file.
const COVER_OPEN_PX=COVER_HERO_PX;
const textureWidths=new Map();
/** The book's file for `need` device pixels: the smallest of its sources at least that wide, else its largest (or its one cover). */
function coverSource(book,need){const sources=Array.isArray(book.coverSources)&&book.coverSources.length?book.coverSources:[{src:book.cover,width:Infinity}];return sources.find(s=>s.width>=need)||sources[sources.length-1];}
// A painting that cannot load still leaves a cover: its paper boards, never a blank canvas (a later approach retries the painting).
function paperFallback(book){if(textures.has(book.id))return;try{textures.set(book.id,paperCover(book.title,book.author));}catch{return;}all('canvas[data-book]').filter(c=>c.dataset.book===book.id).forEach(c=>paintCover(c,book.id));}
// Each canvas keeps the book it was made for, so a book not (yet) in searchPool() still paints.
// rootMargin reaches only the viewport; scrollMargin also loads the covers just past a reel's edge.
// A returning reader's desk is being prepared: the shelves' covers (the paintings are 450-760 KB
// each, and the Featured row asks for eight at once) wait until the desk has been revealed, so its
// own cover and spines have the connection (2026-10-10). The wait ends with the desk, with a first
// visit's scene, or after a few seconds, so an error state never leaves the shelves blank.
const deskPending=()=>typeof window!=='undefined'&&!!window.__library2Boot?.hint&&/\breturning-(scene-)?pending\b/.test(document.documentElement.className);
const deskRevealed=new Promise(resolve=>{if(!deskPending())return resolve();const done=()=>{observer.disconnect();clearTimeout(timer);resolve();};const observer=new MutationObserver(()=>{if(!deskPending())done();});observer.observe(document.documentElement,{attributes:true,attributeFilter:['class']});const timer=setTimeout(done,6000);});
const coverBooks=new WeakMap();
// While a book opens, covers coming near the screen wait for it (quiet-loads.js); covers already loading go on.
// A cover already on screen when it is seen (a shelf scrolled or jumped to) asks for its painting first: an image
// made in script is fetched at low priority, behind the covers loading ahead in the margin (2026-12-30).
const soonCovers=new Set(),onScreen=r=>!!r&&r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth;
const coverSeen=observer=>entries=>entries.forEach(entry=>{if(!entry.isIntersecting)return;const book=coverBooks.get(entry.target)||bookById(entry.target.dataset.book);if(!book)return;if(onScreen(entry.boundingClientRect))soonCovers.add(book.id);observer().unobserve(entry.target);quiet.run('shelf:'+book.id,()=>shelfCover(book));});
const coverObserver=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(coverSeen(()=>coverObserver),{rootMargin:'400px',scrollMargin:'400px'});
// An added book's painting is its route's one full-size file (1024×1536, ~400 KB; the route keeps
// no smaller copy), not a 30-60 KB card copy. The 400 px margins reach three rows down and two cards
// past a phone's reel edge, so two of them (Gorgias, A Modest Proposal) downloaded unseen on a phone's
// first paint (QA 2026-10-15). These covers load a card ahead instead: still past the reel's edge.
const fullSizeCover=book=>/^\/api\/public-books\/[^/]+\/cover$/.test(coverSource(book,COVER_SHELF_PX)?.src||'');
const fullCoverObserver=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(coverSeen(()=>fullCoverObserver),{rootMargin:'150px',scrollMargin:'150px'});
// A shelf cover nearing the screen; the desk's own covers (prepareCover) never wait.
// A shelf's painting is kept at the pixels its covers draw (2026-10-21): a phone's card is 212 px wide,
// and each 540×810 painting kept whole held 1.7 MB where 0.27 MB is drawn. Any surface showing the book
// counts (a search row, the hero); a later, larger surface loads it again larger (ensureCover).
function shelfNeed(id){const dpr=Math.min(typeof devicePixelRatio==='number'&&devicePixelRatio||1,2);let px=0;for(const c of all('canvas[data-book]'))if(c.dataset.book===id&&c.isConnected!==false)px=Math.max(px,(c.clientWidth||c.closest?.('.book-card')?.clientWidth||0)*dpr);return px?Math.max(1,Math.min(COVER_SHELF_PX,Math.ceil(px))):COVER_SHELF_PX;}
function shelfCover(book){(deskPending()?deskRevealed.then(()=>ensureCover(book,shelfNeed(book.id))):ensureCover(book,shelfNeed(book.id))).catch(()=>{});}
function observeCover(c,book){paintCover(c,book.id);coverBooks.set(c,book);const observer=fullSizeCover(book)?fullCoverObserver:coverObserver;if(observer)observer.observe(c);else shelfCover(book);}
// The first cover has priority; shelves and other scenes load as they approach view.
if(!window.__library2Boot?.hint&&!conjecture)ensureCover(books[0],COVER_HERO_PX).catch(()=>{});
function coverMetadata(book){const meta=el('span','cover-metadata');meta.dataset.metadataBook=book.id;renderBookMetadata(meta,book,{compact:true});return meta;}
function refreshMetadata(){all('[data-metadata-book]').forEach(meta=>{const book=bookById(meta.dataset.metadataBook);renderBookMetadata(meta,book,{compact:true,title:meta.dataset.titled==='1'});});const time=readingTime(featured);if(time&&linkedState!=='pending')$('hero-time').textContent=time;}
// A shelf more than a screen above or below the screen gives its covers' pixels back
// (2026-10-21): with every shelf painted, an iPhone ran out of memory opening a book (The Jungle
// Book). Its canvases go empty, and a painting no surface on screen still shows lets go of its
// decoded copy; both return before the shelf comes back into view: the canvas is repainted at
// once, or the painting is decoded again from the browser's cache, a screen ahead of being seen.
const SHELF_KEEP_MARGIN='100% 0px';
const shelfMemory=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(entries=>{for(const {target,isIntersecting} of entries)target.querySelectorAll('canvas[data-book]').forEach(c=>isIntersecting?restoreCover(c):releaseCover(c));},{rootMargin:SHELF_KEEP_MARGIN});
function releaseCover(c){if(!c.dataset.painted||c.dataset.released)return;c.dataset.released='true';delete c.dataset.painted;c.width=0;c.height=0;releaseTexture(c.dataset.book);}
function restoreCover(c){if(!c.dataset.released)return;delete c.dataset.released;const id=c.dataset.book;if(textures.has(id)){paintCover(c,id);return;}const book=coverBooks.get(c)||bookById(id);if(book)shelfCover(book);}
// While a book is open the library behind it keeps only the shelves on screen painted (2026-10-21): the
// open book's own layers are what tipped an iPhone over, so the shelves a screen away give theirs back
// first. Closing the book repaints them as the shelves' usual margin asks (shelfMemory, observed again).
const openShelfMemory=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(entries=>{for(const {target,isIntersecting} of entries)if(!isIntersecting)target.querySelectorAll('canvas[data-book]').forEach(releaseCover);});
function bookOpenMemory(open){if(!openShelfMemory||!shelfMemory)return;const shelves=all('#shelves .shelf');if(open){shelves.forEach(s=>openShelfMemory.observe(s));return;}openShelfMemory.disconnect();shelves.forEach(s=>{shelfMemory.unobserve(s);shelfMemory.observe(s);});}
/** Drops a painting's decoded copy once every canvas that shows it has given its pixels back. */
function releaseTexture(id){if(!id||id===featured?.id||id===activeBook?.id||!textures.has(id)||!coverReady.has(id))return;if(all('canvas[data-book]').some(c=>c.dataset.book===id&&!c.dataset.released))return;const texture=textures.get(id);textures.delete(id);coverReady.delete(id);textureWidths.delete(id);if(typeof texture?.close==='function')texture.close();}
/** A search row's small cover: painted like the shelf covers; the opening book flies from it. */
function rowCover(book){const c=el('canvas','cover');c.dataset.book=book.id;observeCover(c,book);return c;}
// A library book's shelf cover is a link to its page (/read/{id}; SEO Week 1, 10 Dec 2026): a plain click opens the
// book here as before, a new-tab click or a crawler follows the link.
const plainClick=e=>!(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button);
function coverButton(book,cls='book-card cover-button'){const link=cls==='book-card cover-button'&&!book.paper&&/^[a-z0-9-]+$/.test(book.id||'');const b=el(link?'a':'button',cls);if(link)b.href='/read/'+book.id;b.setAttribute('aria-label',`Open ${book.title}, by ${book.author}`);const c=el('canvas','cover');c.dataset.book=book.id;b.append(c);b.addEventListener('click',e=>{if(link){if(!plainClick(e))return;e.preventDefault();}openBook(book,c);});observeCover(c,book);if(cls!=='book-card cover-button'){b.append(coverMetadata(book));return b;}
 // Shelf covers carry a + for Want to read, beside (not inside) the cover button.
 const wrap=el('div','card-wrap');const save=el('button','save-toggle');save.dataset.book=book.id;save.dataset.title=book.title;paintSaveToggle(save);save.onclick=e=>{e.stopPropagation();toggleSaved(book.id);};wrap.append(b,save,coverMetadata(book));return wrap;}
// A home row's cover with the book's title and author written under it (Anders, 27 Nov 2026: several covers cannot be
// read at this size). The pages that already write them beside the cover (My shelf, a collection, search) keep coverButton.
function titledCover(book){const wrap=coverButton(book);wrap.classList.add('is-titled');const meta=wrap.querySelector('.cover-metadata');meta.dataset.titled='1';renderBookMetadata(meta,book,{compact:true,title:true});return wrap;}
/**
 * /library?own=file|paste (from /byob, or the Preparing page's way back): the "Your own book" pop-up,
 * at Paste text for paste, holding the text /byob kept (file-handoff.js) if there is one. A file
 * /byob kept for the library is added at once, as if chosen in the pop-up; several go to its queue.
 */
// The hero's "Bring your own text" (signed out): the add sheet here, not /byob (Anders, 5 Nov 2026). href="/byob" is the no-script fallback.
// Modified clicks and Open in New Tab use the anchor instead of the sheet.
if(newReaderOn()&&$('hero-own'))$('hero-own').href='/byob?sharedReader=1';
$('hero-own')?.addEventListener('click',event=>{
 if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
 if(document.documentElement.classList.contains('signed-in'))return;
 event.preventDefault();openOwnStart({from:event.currentTarget});
});
function openOwnEntryFromParam(){
 const params=new URLSearchParams(location.search),own=params.get('own');if(own!=='file'&&own!=='paste')return;
 params.delete('own');const rest=params.toString();try{history.replaceState(history.state,'',location.pathname+(rest?'?'+rest:'')+location.hash);}catch{}
 void (async()=>{const {files,done}=own==='file'?await openHandoffFiles():{files:[]};const layer=await openFileEntry($('library-add'),{onSearch:()=>setSearch(true)});if(!layer)return;if(files.length)layer.addFiles?.(files,{done});else if(own==='paste')layer.showPaste?.(await peekPasteHandoff());})();
}
[['Featured',books.map((_,i)=>i)]].forEach(([title,indices])=>{const section=el('section','shelf');section.append(el('h2','',title));const row=el('div','book-row');row.setAttribute('aria-label',title);indices.forEach(i=>row.append(titledCover(books[i])));section.append(row);$('shelves').append(section);shelfMemory?.observe(section);});
// No "Read your own books" band (Anders, 10 Nov 2026: removed): "Add your own" is the + on the shelves and the hero.
// The rest of the library: every discoverable book, shelved by house.
function searchPool(){const extra=searchOnlyBooks.filter(s=>!books.some(b=>b.id===s.id));return extra.length?[...books,...extra]:books;}
// The names a typed search finds a book by besides its title: the registry's other titles (altTitles),
// its Danish titles and the Danish spellings of its author (localTitles, localAuthors; 2026-11-13).
function searchNames(book,entry){if(entry.altTitles?.length)book.altTitles=entry.altTitles;if(entry.localTitles)book.localTitles=entry.localTitles;if(entry.localAuthors)book.localAuthors=entry.localAuthors;}
loadCatalogue().then(({books:entries,searchOnly=[],houses})=>{for(const entry of searchOnly){const book=libraryBook(entry);attachCatalogue(book,entry);searchNames(book,entry);searchOnlyBooks.push(book);}const byId=new Map(entries.map(e=>[e.id,e]));entries.forEach(placePublicBook);books.forEach(book=>{const entry=byId.get(book.id);if(entry)attachCatalogue(book,entry);});entries.forEach(entry=>{if(books.some(b=>b.id===entry.id))return;const book=libraryBook(entry);attachCatalogue(book,entry);books.push(book);});
 // Other titles the registry gives a book (altTitles), and its Danish ones, are searched as titles.
 for(const book of books){const entry=byId.get(book.id);if(entry)searchNames(book,entry);}
 // A row per house, and one of its own for a shelf that has it (browse-groups.js homeRows: "For young readers" after Fiction).
 homeRows(houses,id=>byId.has(id)).forEach(({title,bookIds})=>{const section=el('section','shelf');section.append(el('h2','',title));const row=el('div','book-row');row.setAttribute('aria-label',title);bookIds.forEach(id=>row.append(titledCover(books.find(b=>b.id===id))));section.append(row);$('shelves').append(section);shelfMemory?.observe(section);});
 libraryHouses=houses;renderBrowseMenus();
 refreshMetadata();
 if(searchOpen&&!openedFromSearch)renderResults();if(collectionChoice!=='home')renderCollection();}).catch(()=>{});
// Signature books: each has its own painted scene (assets/scene-<id>-{phone,wide}.jpg)
// and pencil character studies. Frankenstein keeps the original rain room.
const signature={'frankenstein':{hours:6,genre:'Fiction',question:'What do we owe to the intelligence we create?',sketches:['Victor Frankenstein','the creature','Robert Walton'],sheet:'assets/frankenstein-character-ink.png'},'bible':{hours:75,genre:'Scripture',kicker:'',question:'The book of books.',sketches:[]},'pride-and-prejudice':{hours:11,genre:'Fiction',question:'How far can we trust a first impression?',sketches:['Elizabeth Bennet','Mr. Darcy','Jane Bennet']},'odyssey':{hours:12,genre:'Poetry',question:'How far must we travel to find home?',sketches:['Odysseus','Penelope','Telemachus']},'crime-and-punishment':{hours:21,genre:'Fiction',question:'Can an idea make a crime right?',sketches:['Raskolnikov','Sonya Marmeladov','Porfiry Petrovich']},'the-prince':{hours:3,genre:'Politics',question:'Can a ruler afford to be good?',sketches:['Niccolò Machiavelli','Cesare Borgia']},'meditations':{hours:5,genre:'Philosophy',question:'How do we stay steady in a world we cannot control?',sketches:['Marcus Aurelius','Epictetus']}};
Object.keys(signature).forEach(id=>{if(reviewedHooks[id])signature[id].question=reviewedHooks[id];});
const sceneIds=new Set(Object.keys(signature).filter(id=>id!=='frankenstein'));
// A book link (/library?book=<id>, /read/<id>) puts that book in the hero (boot.js).
const linkedBook=window.__library2Boot?.book||null;let linkedState=linkedBook?'pending':null;
let featured=books[0],featureRequest=0,featuredTarget=0;// The hero's scene pills. Pride and Prejudice keeps its scene and stays on the Featured list, but not as a pill.
const HERO_PILL_SKIP=new Set(['pride-and-prejudice']);
const featuredBooks=Object.keys(signature).filter(id=>!HERO_PILL_SKIP.has(id)).map(id=>books.find(b=>b.id===id)).filter(Boolean);
if(linkedBook)featuredTarget=featuredBooks.findIndex(b=>b.id===linkedBook);else document.querySelector('.question').textContent=signature[featured.id].question;
featuredBooks.forEach((book,i)=>{const b=el('button');b.setAttribute('aria-label',`Feature ${book.title}`);b.classList.toggle('active',i===featuredTarget);b.addEventListener('click',async()=>{if(linkedState==='pending')linkedState=null;const request=++featureRequest;featuredTarget=i;b.setAttribute('aria-busy','true');try{await Promise.all([ensureCover(book,COVER_HERO_PX),loadScene(book.id)]);if(request!==featureRequest)return;featured=book;rememberVisit({featured:book.id});updateHeroAction();const info=signature[book.id];$('hero-time').textContent=readingTime(book)||`~${info.hours} hours to read`;$('hero-genre').textContent=info.genre;$('hero-title').textContent=book.title;heroKicker(info.kicker??book.author+'’s');document.querySelector('.question').textContent=info.question;$('hero-book').setAttribute('aria-label',`Open ${book.title}`);const c=$('hero-book').querySelector('canvas');c.dataset.book=book.id;paintCover(c,book.id);showScene(book.id);all('.hero-dots button').forEach((e,j)=>{e.classList.toggle('active',i===j);e.setAttribute('aria-pressed',String(i===j));});}catch{if(request===featureRequest){featuredTarget=featuredBooks.indexOf(featured);notice('This scene could not load. Please try again.');}}finally{b.removeAttribute('aria-busy');}});b.setAttribute('aria-pressed',String(i===featuredTarget));document.querySelector('.hero-dots').append(b);});
// The Bible has no single author: its hero carries no possessive kicker line (Anders, 10 Nov 2026).
function heroKicker(text){const k=$('hero-author');k.textContent=text;k.hidden=!text;}
function heroContinues(){return window.__library2Reading?.reading.some(b=>b.bookId===featured.id)||(newReaderOn()&&window.__tinctLibraryTwoReading?.hasReadingPlace?.(featured.id));}
function updateHeroAction(){const continuing=heroContinues();$('read-featured').firstChild.textContent=continuing?'Continue':'Read';}
async function openFeatured(){
 const button=newReaderOn()?$('read-featured'):null;
 // A first opening leaves this page a second or more after the tap: the button shows it was taken until the page goes, or the book could not open.
 // Continue from the featured cover uses the same framed route as a shelf return.
 const framed=button&&leatherShelf()&&!reduced.matches&&framedOpening()&&opensBookMode(featured.id,innerWidth,innerHeight);
 if(!heroContinues()||(framed&&await book3dShows())){button?.setAttribute('aria-busy','true');await openBook(featured,$('hero-book').querySelector('canvas'));if(!newOpening&&!leaving)button?.removeAttribute('aria-busy');return;}
 if(button?.getAttribute('aria-busy')==='true')return;
 button?.setAttribute('aria-busy','true');
 try{
  const href=await readerDestination(featured,null);
  if(href!=='/reader')throw new Error();
  rememberVisit({featured:featured.id});stopReaderWarm();location.assign(readerHref(href));
 }catch{button?.removeAttribute('aria-busy');notice('Your book could not open. Please try again.');}
}
$('hero-book').onclick=$('read-featured').onclick=openFeatured;
window.__library2HeroWired=true;if(window.__library2EarlyOpen){window.__library2EarlyOpen=false;$('hero-book').removeAttribute('aria-busy');$('read-featured').removeAttribute('aria-busy');setTimeout(()=>{if(!/\breturning(-pending)?\b/.test(document.documentElement.className))openFeatured();},0);}
addEventListener('library2:reading',updateHeroAction);
// Signed in: Account; signed out: Sign in or join. Both go to the production account page and come back here.
function syncAccountButton(){const signedIn=document.documentElement.classList.contains('signed-in');if(!$('sign-in').classList.contains('cards-you'))$('sign-in').textContent=signedIn?'Account':'Sign in or join';$('sign-in').onclick=()=>location.assign(`/sign-in?${signedIn?'mode=account&':''}returnTo=${encodeURIComponent(libraryReturn(conjecture?'/library?collection=conjecture':'/library'))}`);}
syncAccountButton();
$('header').querySelector('.logo').onclick=e=>{e.preventDefault();if(activeBook)closeBook();else selectCollection('home');};
addEventListener('scroll',()=>$('header').classList.toggle('scrolled',scrollY>20+(window.__library2Bleed?.rest||0)),{passive:true});

// One image, one coordinate system. Rain is clipped to window panes and never
// painted over the table or the bottle silhouette in the foreground.
const panes=[[[521,0],[626,0],[629,155],[526,170]],[[646,0],[839,0],[841,139],[648,154]],[[878,0],[1063,0],[1065,117],[880,136]],[[1077,0],[1137,0],[1149,110],[1080,117]],[[530,191],[629,178],[636,496],[536,504]],[[649,173],[840,157],[845,498],[650,500]],[[883,153],[1066,133],[1075,500],[886,502]],[[1083,130],[1150,122],[1164,500],[1090,503]]];
const widePanes=[[[1050,120],[1114,108],[1114,259],[1049,267]],[[1131,0],[1255,0],[1258,249],[1131,262]],[[1290,0],[1403,0],[1405,231],[1290,245]],[[1423,0],[1487,0],[1490,223],[1423,232]],[[1508,0],[1546,0],[1550,217],[1508,222]],[[1050,287],[1115,280],[1116,417],[1051,417]],[[1133,282],[1259,268],[1262,516],[1134,513]],[[1292,263],[1406,251],[1413,516],[1294,516]],[[1427,249],[1490,240],[1499,514],[1427,517]],[[1510,238],[1552,234],[1557,514],[1517,515]]];
let sceneFrom=null,sceneTo=window.__library2Boot?.scene||'frankenstein',sceneStart=0,scenePending=sceneTo;const sceneLoads=new Map();
function sceneImage(id,wide){const key=sceneAsset(id,wide);if(!images[key]&&!sceneLoads.has(key)){sceneLoads.set(key,loadImage(key).catch(()=>sceneLoads.delete(key)));}return images[key]||images[sceneAsset(id,!wide)];}
// Only the variant the hero's shape needs (wide on landscape screens, phone otherwise).
const sceneVariant=()=>{const h=$('hero');return h.clientWidth/Math.max(1,h.clientHeight)>1.2?'wide':'phone';};
// A warming load (with a signal) stops when a book opens, unless the hero came to need that scene meanwhile.
const scenesNeeded=new Set();
// Warming another featured book's scene (a signal) downloads it and nothing more (2026-10-21): each
// scene decoded and kept was 5-6 MB of memory on a phone for a painting not on screen. Showing it
// decodes it from the browser's cache, and a scene no longer shown is let go (dropScenes).
function loadScene(id,low,signal){const key=sceneAsset(id,sceneVariant()==='wide');if(signal&&!images[key]&&!sceneLoads.has(key)){const im=new Image();im.fetchPriority='low';const loaded=new Promise((resolve,reject)=>{im.onload=()=>resolve();im.onerror=reject;});im.src=imageSrc(key);return Promise.race([loaded,stopOnAbort(im,signal,()=>scenesNeeded.has(key))]);}if(!signal)scenesNeeded.add(key);if(!sceneLoads.has(key)){const ready=loadImage(key,low,signal,()=>scenesNeeded.has(key));ready.catch(()=>sceneLoads.delete(key));sceneLoads.set(key,ready);}return sceneLoads.get(key);}
function showScene(id){const target=sceneIds.has(id)||/^table-(morning|afternoon|evening|night)$/.test(id)?id:'frankenstein';scenePending=target;loadScene(target).then(()=>{if(scenePending!==target||sceneTo===target)return;const now=performance.now();sceneFrom=now-sceneStart<SCENE_FADE/2?sceneFrom:sceneTo;sceneTo=target;sceneStart=now;document.documentElement.dataset.scene=target;if(reduced.matches)drawScene(now);}).catch(()=>{});}
const SCENE_FADE=700;
// Match each portrait painting's table horizon to the book's base, leaving
// a little depth behind it on the table, including on shorter phone screens.
const phoneTableY={'pride-and-prejudice':675,odyssey:775,'crime-and-punishment':745,'the-prince':675,meditations:730};
// A table scene's crop is settled once per scene and canvas size: the placeholder's own crop when boot.js
// painted one (same scene, same box), else the first one computed. The hero's text grows as the title,
// the kicker and the place arrive, which moves the table stage; re-cropping on each of those re-framed
// the room three times on the way back from the reader (Anders, iPhone, 11 Oct 2026).
const tableCrops=new Map();
function cropForScene(id,w,h,img,wide){if(id.startsWith('table-')){const key=`${id}|${w}x${h}|${img.naturalWidth}x${img.naturalHeight}`;let c=tableCrops.get(key);if(!c){const b=window.__library2Boot?.crop;const booted=b&&b.id===id&&b.w===w&&b.h===h;c=booted?{x:b.x,y:b.y,w:b.cw,h:b.ch,scale:b.scale}:tableCropNow(id,w,h,img,wide);if(booted||tableStageFitted())tableCrops.set(key,c);}return c;}
// Before the table has measured its books (a first visit, the sample desk) the crop is a guess; keep it only once the books' base is known, or the room stays framed for no books (QA 18 Nov 2026).
function tableStageFitted(){const view=document.querySelector('.reading-table');return !!view?.style.getPropertyValue('--bh')&&!!view.querySelector('.rt-stage')?.getBoundingClientRect().height;}return cropForSceneNow(id,w,h,img,wide);}
function tableCropNow(id,w,h,img,wide){return cropForSceneNow(id,w,h,img,wide);}
function cropForSceneNow(id,w,h,img,wide){if(!id.startsWith('table-')){if(!wide&&phoneTableY[id]){const book=$('hero-book').getBoundingClientRect(),hero=$('hero').getBoundingClientRect();return tableCrop(w,h,img.naturalWidth,img.naturalHeight,phoneTableY[id],book.bottom-hero.top-book.height*.13);}return sceneCrop(w,h,img.naturalWidth,img.naturalHeight,wide?.5:.7);}const stage=document.querySelector('.rt-stage'),hero=$('hero');const r=stage?.getBoundingClientRect();const height=parseFloat(document.querySelector('.reading-table')?.style.getPropertyValue('--bh'))||260;const edge=r?r.bottom-hero.getBoundingClientRect().top-height*.22:h*.6;return tableCrop(w,h,img.naturalWidth,img.naturalHeight,img.naturalHeight*(wide?.64:.51),Math.max(h*.2,Math.min(h*.9,edge)));}
let returningScene=window.__library2Boot?.scene?.startsWith('table-')?window.__library2Boot.scene:'table-'+readingRoom();
if(!window.__library2Boot?.hint&&!conjecture)loadScene(sceneTo).catch(()=>notice('The scene could not load. Please refresh to try again.'));
addEventListener('library2:reading',e=>{if(conjecture)return;if(e.detail.mode!=='returning')showScene(linkedState==='pending'?linkedBook:featured.id);else if(document.documentElement.dataset.returningView==='table')showScene(returningScene);});
// Desktop film loops of the wide paintings; the canvas composites their frames.
const sceneVideo=mountSceneVideo($('hero'),$('scene'));
/** Lets go of every decoded scene but the one shown (both shapes of it); showing another decodes it again from the cache. */
function dropScenes(){const keep=new Set([sceneAsset(sceneTo,true),sceneAsset(sceneTo,false)]);for(const key of [...sceneLoads.keys()])if(!keep.has(key)&&images[key]){delete images[key];sceneLoads.delete(key);scenesNeeded.delete(key);}}
// The room is drawn in two parts (2026-10-21). The still room (the painting through its crop, the
// featured book's shadows) is drawn once, and each frame after that repaints only the boxes the
// room's life can touch (flames, glows, rain, snow, water): a patch of the still room copied back,
// then the life over it, clipped to those boxes. Every pixel matches drawing the whole room: the
// patches are exact copies of it. Repainting all 780×1688 pixels of the canvas on each frame was most
// of a phone's frame, and a tap waited behind it (scripts/check-library-speed.mjs). A cross-fade, a
// film and reduced motion still draw the whole room; anything that changes the still room (its
// scene, size, crop, the book, its place or cover, the page's classes) draws it again.
let roomStill=null,scenePaints=0,orbDrawnAt=0;const objectIds=new WeakMap();let objectCount=0;
const objectId=o=>o&&(typeof o==='object'||typeof o==='function')?(objectIds.get(o)||(objectIds.set(o,++objectCount),objectCount)):0;
function stillKey(id,img,c,canvas,dpr){const book=$('hero-book').getBoundingClientRect(),hero=$('hero').getBoundingClientRect();return [id,canvas.width,canvas.height,dpr,objectId(img),c.x,c.y,c.w,c.h,c.scale,document.documentElement.classList.contains('returning'),document.documentElement.classList.contains('returning-pending'),!!window.__library2Boot?.hint,book.left-hero.left,book.bottom-hero.top,book.width,book.height,featured.id,objectId(textures.get(featured.id)),sourceCanvas?.parentElement?.id||''].join('|');}
// The boxes in canvas pixels, rounded out with 2 px to spare for antialiased edges, then merged where they overlap.
function stillPatches(boxes,canvas,dpr){let rects=boxes.map(([x0,y0,x1,y1])=>[Math.max(0,Math.floor(x0*dpr)-2),Math.max(0,Math.floor(y0*dpr)-2),Math.min(canvas.width,Math.ceil(x1*dpr)+2),Math.min(canvas.height,Math.ceil(y1*dpr)+2)]).filter(r=>r[2]>r[0]&&r[3]>r[1]);for(let merged=true;merged;){merged=false;for(let i=0;i<rects.length&&!merged;i++)for(let j=i+1;j<rects.length;j++){const a=rects[i],b=rects[j];if(a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3]){rects[i]=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])];rects.splice(j,1);merged=true;break;}}}return rects.map(([x0,y0,x1,y1])=>{const p=document.createElement('canvas');p.width=x1-x0;p.height=y1-y0;p.getContext('2d').drawImage(canvas,x0,y0,p.width,p.height,0,0,p.width,p.height);return {x:x0,y:y0,w:p.width,h:p.height,canvas:p};});}
function frankensteinRainBox(wide,w,h){const img=sceneImage('frankenstein',wide);if(!img||(img.naturalWidth>img.naturalHeight)!==wide)return null;const crop=sceneCrop(w,h,img.naturalWidth,img.naturalHeight,wide?.5:.7),xs=(wide?widePanes:panes).flat();const x0=Math.min(...xs.map(p=>p[0])),y0=Math.min(...xs.map(p=>p[1])),x1=Math.max(...xs.map(p=>p[0])),y1=Math.max(...xs.map(p=>p[1]));return [(x0-crop.x)*crop.scale,(y0-crop.y)*crop.scale,(x1-crop.x)*crop.scale,(y1-crop.y)*crop.scale];}
function drawScene(time){scenePaints++;const canvas=$('scene'),w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,2);if(!w||!h)return;if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);roomStill=null;}const ctx=canvas.getContext('2d');const wide=w/h>1.2;const fade=reduced.matches||!sceneFrom?1:ease(clamp((time-sceneStart)/SCENE_FADE,0,1));if(fade===1&&sceneFrom){sceneFrom=null;dropScenes();}const current=sceneImage(sceneTo,wide);sceneVideo.sync(sceneTo,wide&&!!current&&current.naturalWidth>current.naturalHeight);const currentWide=!!current&&current.naturalWidth>current.naturalHeight,still=!reduced.matches&&!sceneFrom&&!!current&&!(currentWide&&wide&&sceneVideo.frame(sceneTo))&&!(wide&&sceneVideo.frame('frankenstein'));let key=null;if(still){key=stillKey(sceneTo,current,cropForScene(sceneTo,w,h,current,currentWide),canvas,dpr);if(roomStill?.key===key){if(!roomStill.patches.length)return;ctx.setTransform(1,0,0,1,0,0);ctx.save();ctx.beginPath();for(const p of roomStill.patches){ctx.clearRect(p.x,p.y,p.w,p.h);ctx.drawImage(p.canvas,p.x,p.y);ctx.rect(p.x,p.y,p.w,p.h);}ctx.clip();ctx.setTransform(dpr,0,0,dpr,0,0);sceneMotion(ctx,time,w,h,wide,fade);ctx.restore();return;}}roomStill=null;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);const layer=(id,alpha)=>{const img=sceneImage(id,wide);if(!img||alpha<=0)return;const imageWide=img.naturalWidth>img.naturalHeight,c=cropForScene(id,w,h,img,imageWide);ctx.globalAlpha=alpha;ctx.drawImage(scenePainting(img,id),c.x,c.y,c.w,c.h,0,0,w,h);ctx.globalAlpha=1;const film=imageWide&&wide&&sceneVideo.frame(id);if(film)drawSceneFilm(ctx,id,film,img,c,w,h,alpha);};if(sceneFrom)layer(sceneFrom,1);layer(sceneTo,fade);drawBookGround(ctx);if(still){const boxes=sceneLifeBoxes(sceneTo,currentWide,current,cropForScene(sceneTo,w,h,current,currentWide),w,h);if(sceneTo==='frankenstein'){const box=frankensteinRainBox(wide,w,h);if(box)boxes.push(box);}roomStill={key,patches:stillPatches(boxes,canvas,dpr)};ctx.setTransform(dpr,0,0,dpr,0,0);}sceneMotion(ctx,time,w,h,wide,fade);window.__library2Bleed?.paint();}
// The room's life over the room, at `time`: the scenes' own life, and Frankenstein's rain.
function sceneMotion(ctx,time,w,h,wide,fade){if(!reduced.matches){const life=(id,alpha)=>{const img=sceneImage(id,wide);if(!img||id==='frankenstein')return;const imageWide=img.naturalWidth>img.naturalHeight;drawSceneLife(ctx,id,imageWide,img,cropForScene(id,w,h,img,imageWide),alpha,time,w,h);};if(sceneFrom)life(sceneFrom,1-fade);life(sceneTo,fade);}const rain=((sceneTo==='frankenstein'?fade:0)+(sceneFrom==='frankenstein'?1-fade:0))*(1-(wide&&sceneVideo.frame('frankenstein')?.alpha||0));if(reduced.matches||rain<=0)return;const img=sceneImage('frankenstein',wide);if(!img||(img.naturalWidth>img.naturalHeight)!==wide)return;const crop=sceneCrop(w,h,img.naturalWidth,img.naturalHeight,wide?.5:.7);ctx.save();ctx.globalAlpha=rain;ctx.scale(crop.scale,crop.scale);ctx.translate(-crop.x,-crop.y);ctx.beginPath();(wide?widePanes:panes).forEach(p=>{ctx.moveTo(...p[0]);p.slice(1).forEach(q=>ctx.lineTo(...q));ctx.closePath();});ctx.clip();if(!wide){ctx.beginPath();ctx.rect(0,0,1183,1330);ctx.rect(492,178,202,378);ctx.clip('evenodd');}ctx.lineWidth=1.05;for(let i=0;i<140;i++){const x=(wide?1040:520)+(i*73.39)%(wide?520:660),y=((time*.10+i*51.79)%(wide?525:510))-20;ctx.strokeStyle=`rgba(212,235,218,${.15+(i%4)*.04})`;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-1.3,y+13+(i%7));ctx.stroke();}ctx.restore();}

// Paint contact and cast shadows on the actual table, away from the room light.
const coverReflections=new WeakMap();
function drawBookGround(ctx){
 if(document.documentElement.classList.contains('returning')||window.__library2Boot?.hint&&document.documentElement.classList.contains('returning-pending'))return;
 const book=$('hero-book').getBoundingClientRect(),hero=$('hero').getBoundingClientRect();if(!book.width||!book.height||sourceCanvas?.parentElement?.id==='hero-book')return;
 const x=book.left-hero.left,y=book.bottom-hero.top,w=book.width,h=book.height;
 const lean=['odyssey','meditations','the-prince'].includes(sceneTo)?.32:-.32;
 ctx.save();ctx.translate(x+w/2,y+2);ctx.transform(1,0,lean,.2,0,0);
 const shade=ctx.createRadialGradient(0,0,0,0,0,w*.8);shade.addColorStop(0,'#030604a6');shade.addColorStop(.36,'#03060470');shade.addColorStop(1,'#03060400');ctx.fillStyle=shade;ctx.fillRect(-w,-w,w*2,w*2);ctx.restore();
 const texture=textures.get(featured.id);if(texture){let reflection=coverReflections.get(texture);if(!reflection){const tw=texture.naturalWidth||texture.width,th=texture.naturalHeight||texture.height;reflection=document.createElement('canvas');reflection.width=tw;reflection.height=Math.round(th*.2);const r=reflection.getContext('2d');r.save();r.scale(1,-1);r.drawImage(texture,0,-th);r.restore();r.globalCompositeOperation='destination-in';const fade=r.createLinearGradient(0,0,0,reflection.height);fade.addColorStop(0,'#0005');fade.addColorStop(1,'#0000');r.fillStyle=fade;r.fillRect(0,0,tw,reflection.height);coverReflections.set(texture,reflection);}ctx.save();ctx.globalAlpha=.45;ctx.drawImage(reflection,x,y+1,w,h*.2);ctx.restore();}
 ctx.save();ctx.translate(x+w/2,y+1);ctx.scale(1,.045);const contact=ctx.createRadialGradient(0,0,w*.3,0,0,w*.58);contact.addColorStop(0,'#020403d9');contact.addColorStop(1,'#02040300');ctx.fillStyle=contact;ctx.fillRect(-w,-w,w*2,w*2);ctx.restore();
}

let searchOpen=false,openedFromSearch=false,menuOpen=false;
// A single hand-off to the new reader and back. Never put search text in a URL,
// account, or lasting preference. Sign-out also removes this key in clearLocalUserData.
const searchReturnKey='tinct:library-search-return';
function clearSearchReturn(){
 try{sessionStorage.removeItem(searchReturnKey);}catch{}
}
function forgetSearch(){
 clearSearchReturn();
 $('search-input').value='';
 $('search-results').replaceChildren();
 $('search-label').textContent='';
}
function rememberSearchReturn(canvas){
 clearSearchReturn();
 if(!searchOpen||!canvas?.closest('#search-results'))return;
 const query=$('search-input').value;
 if(!query.trim())return;
 try{sessionStorage.setItem(searchReturnKey,JSON.stringify({query,top:$('search-panel').scrollTop}));}catch{}
}
function restoreSearchReturn(fromCache=false){
 if(!newReaderOn())return;
 let saved;
 try{saved=JSON.parse(sessionStorage.getItem(searchReturnKey)||'null');}catch{}finally{clearSearchReturn();}
 // The browser can revive an old search DOM even after sign-out or dismissal.
 if(fromCache&&searchOpen&&!saved){setSearch(false);return;}
 if(!saved||typeof saved.query!=='string'||!saved.query.trim()||linkedBook||location.hash||new URLSearchParams(location.search).has('view'))return;
 const from=document.referrer&&new URL(document.referrer);
 if(!fromCache&&!(from&&from.origin===location.origin&&from.pathname==='/reader')&&performance.getEntriesByType('navigation')[0]?.type!=='back_forward')return;
 $('search-input').value=saved.query;
 setSearch(true,false,false);
 $('search-panel').scrollTop=saved.top||0;
}
function setSearch(open,preserve=false,focusInput=true){if(!open){cancelPendingAdd();if(newReaderOn())forgetSearch();}searchOpen=open;$('search-panel').hidden=!open;syncLock();syncLibrarianAway();if(open){void warmFreeSearch();if(menuOpen)setMenu(false);if(!preserve)renderResults();if(focusInput)setTimeout(()=>$('search-input').focus(),40);}else{$('search-toggle').focus();}}
// The library's own books, ranked by the catalogue's search engine (library-search.js): typos, other spellings and titles find them.
// A typed query also searches the books held from the shelves; the empty list stays the shelves' books.
const tinctSearch=librarySearch(searchPool);
export function filterBooks(query){return String(query||'').trim()?tinctSearch.filter(query):books.slice();}
const foundLabel=n=>`${n} ${n===1?'book':'books'} found`;
function renderResults(){const q=$('search-input').value;const matches=filterBooks(q);$('search-label').textContent=q?foundLabel(matches.length):'Explore the library';const box=$('search-results');box.replaceChildren();box.classList.remove('has-groups');const renderTinct=list=>{if(q.trim()&&addEnabled()){const rows=el('ol','tinct-list');list.forEach(book=>rows.append(tinctRow(book,{el,cover:rowCover(book),onOpen:openBook,length:readingTime(book),query:q,otherTitles:tinctSearch.titlesFor(book.id)})));box.append(rows);return;}list.forEach(book=>{const b=coverButton(book,'search-result');b.append(el('span','',book.title),el('small','',book.author));box.append(b);});};
 // Add to Tinct (add-to-tinct.js): grouped results, on devices the switch allows.
 // Its filter chips (Modern English, Audio, language) narrow the results; the count follows them,
 // and counts the "Not yet in Tinct" rows too once they are drawn (every book the panel lists).
 // What the catalogue knows of each book (popularity, the author's other names) ranks them as the catalogue would; asked once per book.
 if(addEnabled()){void borrowFromCatalogue(searchPool()).then(map=>{if(tinctSearch.lend(map)&&searchOpen&&!openedFromSearch)renderResults();});const shown=renderSearchGroups(box,{query:q,tinct:matches,tinctBooks:searchPool(),renderTinct,el,onAdd:addWork,addingWork,addingStage,filterHost:$('search-panel').querySelector('.search-content'),onFilters:renderResults,portraitFor:authorImageFor,onFreeShown:n=>{if(q&&$('search-input').value===q)$('search-label').textContent=foundLabel(shown.length+n);}});if(q)$('search-label').textContent=foundLabel(shown.length);return;}
 renderTinct(matches);if(!matches.length)box.append(el('p','','Try another title or author.'));}
// A catalogue book readers added: its form, era and year join the library's menus.
function placePublicBook(entry){if(!entry?.public)return;if(entry.form&&!metadata[entry.id])metadata[entry.id]={form:entry.form==='short-stories'?'novel':entry.form,era:entry.era};if(Number.isFinite(entry.year)&&compositionYears[entry.id]===undefined)compositionYears[entry.id]=entry.year;}
const ADD_FAILURES={daily_limit:'You have added the most books you can today. Please try again tomorrow.',in_progress:'This book is being added. Please try again in a few minutes.',not_importable:'This book cannot be added to Tinct.',unreadable:'This book could not be read from its library.',source_down:'The library this book comes from is down right now. Please try again later.',failed:'This book could not be added. Please try again.'};
// A library down (src/libraryAdd.ts source_down) is named when the Worker says which: "Project Gutenberg is down right now."
function addFailureCopy(result){if(result.reason==='source_down'&&result.source)return `${result.source} is down right now. Please try again later.`;return ADD_FAILURES[result.reason]||ADD_FAILURES.failed;}
let addingWork=null,addingStage=null,addCancelled=false;
/** Closing search while a book is being added: the add no longer opens it (the import itself may still finish on the server). */
function cancelPendingAdd(){if(addingWork)addCancelled=true;}
/** The Add button of the work being added, as rendered now (a new search re-renders the rows). */
const addButton=id=>[...document.querySelectorAll('#search-results .free-add')].find(b=>b.dataset.work===id)||null;
/** Add: import the work for everyone, then open it (Currently reading). Signed out: sign in first, then it continues here. A free account past its trial: the Premium offer, never an import (the Worker answers 402 first). */
async function addWork(work,button){
 const signIn=()=>location.assign(`/sign-in?returnTo=${encodeURIComponent(libraryReturn(`/library?${ADD_PARAM}=${encodeURIComponent(work.id)}`))}`);
 if(!document.documentElement.classList.contains('signed-in')){signIn();return;}
 // One import at a time: while it runs its button is a spinner (setAddBusy) and every Add waits.
 if(addingWork)return;addingWork=work.id;addingStage='start';addCancelled=false;setAddBusy(button,'start');
 const step=stage=>{addingStage=stage;setAddBusy(addButton(work.id),stage);};
 try{
  // The reading engine (the shelf, the reader's hand-off) loads while the book is added.
  readingApi().catch(()=>{});
  if((await canAdd())===false){if(!addCancelled)location.assign(premiumReturn());return;}
  const result=await (await addEngine()).importWork(work.id,{onStage:step});
  // Search was closed while it ran: no notice, no question, no reader. A book that was added stays in the library.
  if(addCancelled){if(result.ok){placePublicBook(result.entry);let book=books.find(b=>b.id===result.entry.id);if(!book){book=libraryBook(result.entry);books.push(book);}attachCatalogue(book,result.entry);}return;}
  if(!result.ok){if(result.reason==='signed_out'){signIn();return;}if(result.reason==='premium_required'){location.assign(premiumReturn());return;}notice(addFailureCopy(result));return;}
  const entry=result.entry;placePublicBook(entry);let book=books.find(b=>b.id===entry.id);if(!book){book=libraryBook(entry);books.push(book);}attachCatalogue(book,entry);
  // Modern English (add-to-tinct.js finishAdd): its price is known now the book is published, so it is
  // asked at once, while the add finishes alongside (the shelf, the reader's hand-off); the reader opens once it is answered.
  const {href,answer}=await finishAdd(entry.id,{live:()=>!addCancelled,finish:async()=>{try{(await readingApi()).addCatalogueBook?.(entry);}catch{}return readerDestination(book,null);}});
  if(addCancelled)return;
  if(answer==='buy'){
   // The reader's checkout. Stripe returns to /reader, which opens this book (readerDestination's hand-off) and switches to the edition once paid.
   try{const url=await (await addEngine()).buyModern(entry.id,entry.readingStructure?.chapters?.[0]?.number??1);document.body.classList.add('leaving');location.assign(url);return;}catch{}
  }
  if(addCancelled)return;
  document.body.classList.add('leaving');location.assign(href.startsWith('/library?')?libraryReturn(href):readerHref(href));
 }catch{document.body.classList.remove('leaving');if(!addCancelled)notice(ADD_FAILURES.failed);}
 finally{if(!document.body.classList.contains('leaving'))setAddBusy(addButton(work.id),null);addingWork=null;addingStage=null;}
}
// Add your own book from the search field (Add to Tinct devices only): Add a book's file step.
syncSearchAddFile($('search-add-file'));
// The top bar's + (beside search): the add-a-book flow, as My shelf's "+ Add a book".
syncLibraryAdd($('library-add'),()=>setSearch(true));
$('search-toggle').onclick=()=>setSearch(true);$('search-cancel').onclick=()=>setSearch(false);$('search-close').onclick=()=>setSearch(false);$('search-input').oninput=renderResults;

let activeBook=null,sourceCanvas=null,sourceRect=null,bookProgress=0,bookAnim=null,currentTab='preface',edition='original-en',reading=false,tourProgress=0,tourAnimation=null,readerProgress=0,readerAnimation=null;
const editionChoices=new Map();
// Danish only where the catalogue offers it (OFFERED_DANISH_EDITIONS).
function availableEditions(){return (activeBook.editions||[]).filter(e=>(e.language!=='da'||e.discoveryAvailable===true)&&e.discoveryAvailable!==false&&e.availability?.chapterText!==false);}
// Compare is on by default (Anders, 2026-10-06): the AI/modern edition reads and
// the human edition sits beside it. A reader who chose None in the reader keeps None.
function compareChosenOff(){try{const shared=JSON.parse(localStorage.getItem('tinct-lab-prefs')||'null')?.shared;return shared?.compareChosen===true&&shared.compareOpen===false;}catch{return false;}}
function pairedCompare(main){const comparable=availableEditions().filter(e=>e.key!==main&&e.availability?.compare!==false);return [activeBook.defaultCompareEditionKey,activeBook.defaultEditionKey].find(key=>key&&comparable.some(e=>e.key===key))||null;}
// "Your edition" shows what Begin reading opens (user test, 12 Nov 2026): the saved place's edition, else the
// reader's "New books open in" choice (and Danish reading languages) for a book never opened, else the default.
// The reading engine decides (initialEdition, the rule readerDestination follows); an explicit pick still wins.
// "Compare with" follows the same rule: the edition this reader left beside it (initialCompareEdition; Anders, 26 Nov
// 2026: Danish beside English came back as English beside English), else the book's default pair.
function settleEdition(book,ready){ready.then(({main:key,compare:saved})=>{if(activeBook!==book||!key||!availableEditions().some(e=>e.key===key))return;const picked=choices();if(picked.explicit)return;let changed=false;if(picked.main!==key){picked.main=key;if(!picked.compareExplicit)picked.compare=compareChosenOff()?null:pairedCompare(key);changed=true;}if(saved&&!picked.compareExplicit&&!compareChosenOff()&&saved!==key&&picked.compare!==saved&&availableEditions().some(e=>e.key===saved&&e.availability?.compare!==false)){picked.compare=saved;changed=true;}if(!changed)return;if(currentTab==='edition')renderIntro();else renderSlipEdition();}).catch(()=>{});}
function choices(){const available=availableEditions();if(!editionChoices.has(activeBook.id)){const main=available.find(e=>e.key===activeBook.defaultEditionKey)?.key||available[0]?.key||null;editionChoices.set(activeBook.id,{main,explicit:false});}const picked=editionChoices.get(activeBook.id);if(!('compare' in picked)){picked.compare=compareChosenOff()?null:pairedCompare(picked.main);picked.compareExplicit=false;}return picked;}
let pageLocked=false,lockedScroll=0;function syncLock(){scheduleLibrarianAway();const lock=!!(activeBook||searchOpen||menuOpen||mode!=='minimized');if(lock===pageLocked)return;pageLocked=lock;if(!lock)queueMicrotask(()=>dispatchEvent(new Event('library2:interactive')));if(lock){lockedScroll=scrollY;Object.assign(document.body.style,{position:'fixed',top:-lockedScroll+'px',left:'0',right:'0',overflow:'hidden'});}else{for(const key of ['position','top','left','right','overflow'])document.body.style[key]='';scrollTo({top:lockedScroll,behavior:'instant'});}}
function rectOf(c){const r=c.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};}
// The compact book's page. A phone's page runs past the screen's right edge, so
// only the author flap and a sliver of page show. On a tall tablet the capped
// page stopped short of the edge, leaving a blank page beside a narrow flap
// (iPad QA, 2026-10-09): there it runs past the edge too, its height the screen's.
function tourPage(){const height=window.visualViewport?.height||innerHeight,short=height<500;let w=Math.min((innerWidth-40)/.66,short?620:(height-128)/1.5,620),h=short?height-128:w*1.5;const tall=!short&&height>innerWidth&&20+w<innerWidth;if(tall){w=(innerWidth-40)/.66;h=Math.min(w*1.5,height-128);}return {w,h,height,tall};}
export function bookDestination(){const dest=destination(innerWidth,innerHeight);if(dest.tour){const u=ease(tourProgress),{w:pageWidth,h:pageHeight,height}=tourPage();dest.x=mix(20+pageWidth,0,u);dest.y=mix(60+(height-128-pageHeight)/2,0,u);dest.w=mix(pageWidth,innerWidth,u);dest.h=mix(pageHeight,height,u);}return dest;}
const screenBack=el('button','page-back','← Back');screenBack.id='page-back';screenBack.hidden=true;$('book-overlay').append(screenBack);
function syncBookBack(){const compact=bookDestination().tour;const target=compact&&tourProgress<.5?$('tour-back'):$('back-library');const visible=bookProgress===1&&(!compact||tourProgress===0||tourProgress===1)&&!readerProgress;screenBack.hidden=!visible;if(!visible)return;const rect=target.getBoundingClientRect();Object.assign(screenBack.style,{left:rect.left+'px',top:rect.top+'px',width:Math.max(70,rect.width)+'px',height:'44px'});}
// Once the cover has turned all the way (angle -180: the zoom half of the opening, the book at rest, the
// tour and the reading preview) the book is drawn flat (2026-10-21): the turned cover is its back face
// moved one flap width left, which is what the two half-turns amount to, so the picture is the same,
// but WebKit no longer keeps the 3D context's layers (paper, both cover faces, the shape) at full
// size for as long as the book is open. On an iPhone those layers were what opening a book added.
function drawBook(p){if((p===0||p===1)&&(tourProgress===0||tourProgress===1))scheduleLibrarianAway();const dest=bookDestination();const viewportHeight=window.visualViewport?.height||innerHeight;const page=dest.tour?tourPage():null;const flapWidth=page?page.w:dest.w;const flapHeight=page?page.h:dest.h;const rp=ease(readerProgress);if(readerProgress){dest.x=mix(dest.x,0,rp);dest.y=mix(dest.y,0,rp);dest.w=mix(dest.w,innerWidth,rp);dest.h=mix(dest.h,window.visualViewport?.height||innerHeight,rp);}const pages=bookPages(sourceRect,dest,p,{w:flapWidth,h:flapHeight},innerWidth),f=pages.frame;const shape=$('book-shape');shape.classList.toggle('compact-book',dest.tour);shape.style.width=dest.w+'px';shape.style.setProperty('--slip-font',(page?.tall?clamp(innerWidth/38,19,23):Math.min(dest.tour?17:15,flapWidth/320*(dest.tour?11:12)))+'px');shape.style.setProperty('--portrait-height',(page?.tall?Math.min(260,viewportHeight*.2):Math.min(150,flapWidth/320*96))+'px');$('intro').style.width=dest.tour?innerWidth+'px':'';$('intro').style.height=dest.tour?viewportHeight+'px':'';const back=document.querySelector('.cover-back');back.style.width=flapWidth+'px';back.style.left='0px';shape.style.setProperty('--flap-angle','0deg');shape.style.height=pages.height+'px';back.style.height=pages.backHeight+'px';const flat=f.angle===-180;$('book-overlay').classList.toggle('book-flat',flat);shape.style.transform=flat?`translate(${f.x}px,${f.y}px) scale(${f.scale})`:`translate3d(${f.x}px,${f.y}px,0) scale(${f.scale})`;$('turning-cover').style.transform=flat?'none':`translateZ(1px) rotateY(${f.angle}deg)`;$('turning-cover').style.opacity=1;$('turning-cover').hidden=f.opacity===0;document.querySelector('.cover-front').hidden=false;document.querySelector('.cover-back').hidden=false;document.querySelector('.cover-front').style.visibility=f.angle<=-90?'hidden':'visible';document.querySelector('.cover-back').style.visibility=f.angle<=-90?'visible':'hidden';$('book-backdrop').style.opacity=ease(p);$('intro').style.opacity=(dest.tour?clamp(tourProgress*3,0,1):1)*(1-clamp(readerProgress/.32,0,1));$('reader').style.opacity=clamp((readerProgress-.55)/.45,0,1);$('reader').style.pointerEvents=readerProgress===1?'auto':'none';$('reader').hidden=readerProgress===0; $('intro').inert=readerProgress>0; $('reader').inert=readerProgress!==1;$('intro').style.pointerEvents=p===1&&(!dest.tour||tourProgress===1)?'auto':'none';const onFlap=p===1&&(!dest.tour||tourProgress===0);$('book-slip').style.pointerEvents=onFlap?'auto':'none';back.style.pointerEvents=onFlap?'auto':'none';$('book-slip').inert=!onFlap;$('slip-next').hidden=!dest.tour||tourProgress!==0||p!==1;$('tour-back').hidden=!dest.tour;$('tour-back').style.pointerEvents=tourProgress===0&&p===1?'':'none';$('back-slip').hidden=true;$('intro').setAttribute('aria-hidden',String(dest.tour&&tourProgress!==1));$('book-slip').setAttribute('aria-hidden',String(dest.tour&&tourProgress===1));bookProgress=p;syncBookBack();if(p===1)scrollHint();}
let resolveBookAnimation,resolveTourAnimation,closing=false;
// A device with little memory opens and closes a book as reduced motion does, straight to the open book
// (2026-10-21): the turn is the moment the cover's 3D layers exist, and the book is then drawn flat
// (drawBook). Chrome says how much memory it has (navigator.deviceMemory, 2 GB or less); Safari does
// not, so the iPhones and iPads with the least memory that run current iOS are known by their screens
// (iPhone SE 2nd and 3rd generation, 375×667; iPad 9th generation and iPad mini 5, at most 810×1080).
const lowMemoryOpen=(()=>{try{const memory=navigator.deviceMemory;if(typeof memory==='number')return memory<=2;const ua=navigator.userAgent||'',w=Math.min(screen.width,screen.height),h=Math.max(screen.width,screen.height);if(/iPhone|iPod/.test(ua))return w<=375&&h<=667;if(/iPad/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1))return w<=810&&h<=1080;}catch{}return false;})();
function animateBook(to){if(bookAnim)cancelAnimationFrame(bookAnim);resolveBookAnimation?.();const from=bookProgress,start=performance.now(),duration=reduced.matches||lowMemoryOpen?0:(to?1500:650)*Math.abs(to-from);return new Promise(resolve=>{resolveBookAnimation=resolve;function frame(now){const t=duration?clamp((now-start)/duration,0,1):1;drawBook(t===1?to:mix(from,to,t));if(t<1)bookAnim=requestAnimationFrame(frame);else{bookAnim=null;resolveBookAnimation=null;resolve();}}bookAnim=requestAnimationFrame(frame);});}

const shelleyBiography='Daughter of Mary Wollstonecraft, she began <i>Frankenstein</i> at eighteen after Byron’s ghost-story challenge.';
function appendEditorialText(target,copy){target.replaceChildren();String(copy||'').split(/(\*[^*]+\*)/g).forEach(part=>{target.append(part.startsWith('*')&&part.endsWith('*')?el('em','',part.slice(1,-1)):document.createTextNode(part));});}
function setSlip(book){
 const mary=book.id==='frankenstein',flap=book.authorFlap;
 const portraits=book.authorImages||[];
 renderAuthorFlap(portraits,$('slip-images'));
 if(!portraits.length){const fallback=mary?{src:'assets/mary-shelley-portrait.jpg',alt:'Mary Shelley, painted by Richard Rothwell'}:authorPortrait(book.author);if(fallback){const image=el('img','author-flap-image');image.id='slip-portrait';image.src=fallback.src;image.alt=fallback.alt;$('slip-images').append(image);}}
 $('slip-caption').replaceChildren(el('span','',flap?[flap.name,flap.years].filter(Boolean).join(' · '):mary?book.author+' · 1797–1851':book.author));
 if(flap?.occupation)$('slip-caption').append(el('span','',flap.occupation));else if(mary)$('slip-caption').append(el('span','','English novelist'));
 if(flap)appendEditorialText($('slip-copy'),flap.biography);else if(mary)$('slip-copy').innerHTML=shelleyBiography;else $('slip-copy').textContent=book.preface[0]||'';
}
let introExpanded=false,introProgress=null;

// Another book's introduction from inside one (a suggested prerequisite): close this one, then open that one.
async function openLibraryBook(id){let book=books.find(b=>b.id===id);if(!book){const entry=(await loadCatalogueData()).books.find(b=>b.id===id&&b.discoveryAvailable!==false);if(!entry)return;book=libraryBook(entry);attachCatalogue(book,entry);books.push(book);}if(activeBook?.id===id||closing)return;if(activeBook)await closeBook();const canvas=all('canvas[data-book]').find(c=>c.dataset.book===id&&c.getClientRects().length)||$('hero-book').querySelector('canvas');await openBook(book,canvas);}
// While a book opens it has the connection: the optional warming waits until its introduction is open (quiet-loads.js).
async function openBook(book,canvas){if(activeBook)return;const release=quiet.hold();try{await openingBook(book,canvas);}finally{release();}}
// The new reader only (its switch on, docs/design/reader-redesign DESIGN-RULES 1.2a, 15.1, 15.7): a book already begun
// opens straight at the reader's place; a first opening hands the reader the cover's place and the reader draws the
// opening itself (src/lab/newReader/opening/openingRun.ts; MOTION.md M-01, M-02; owner ruling 9 Dec 2026, item 11,
// option A): the cover lifts into the closed book and opens in place onto the title page facing chapter 1. The library
// draws none of it. At the tap it stops its scene, writes the hand-off and goes at once, with a cross-document view
// transition where the browser has one, so its own picture fades into the reader's room there; elsewhere it first dims
// to the room itself, keeping the cover on top. Nothing here runs with the switch off.
let newOpening=null;
// The device's own appearance profile, as the new reader picks it whatever the window's width (src/lab/labChrome.ts
// labAppearanceDevice; Anders, 17 Dec 2026): null for a tablet, which follows the layout.
function newReaderDevice(){
 const ua=navigator.userAgent||'',touch=navigator.maxTouchPoints||0,side=typeof screen!=='undefined'&&screen.width>0&&screen.height>0?Math.min(screen.width,screen.height):0;
 const media=q=>{try{return matchMedia(q).matches;}catch{return undefined;}};
 if(navigator.userAgentData?.mobile===true||/iPhone|iPod/i.test(ua)||(/\bAndroid\b/.test(ua)&&/\bMobile\b/.test(ua))||(touch>0&&side>0&&side<=500))return 'phone';
 if(/\biPad\b/.test(ua)||((navigator.platform==='MacIntel'||/\bMacintosh\b/.test(ua))&&touch>1))return null;
 const noHover=media('(hover: none)');
 if(noHover||(noHover===undefined&&touch>0))return null;
 return 'desktop';
}
// The reader's theme as the reader will paint it (the same resolution as readerBoot.ts with the new reader on).
function newOpeningTheme(){
 const pick=v=>['light','book','white','dark','system'].includes(v)?v:null;
 try{const prefs=JSON.parse(localStorage.getItem('tinct-lab-prefs')||'null')||{},device=newReaderDevice(),phone=device?device==='phone':innerWidth<=430||matchMedia('(max-width: 899px), ((max-width: 1024px) and (orientation: portrait))').matches;
  let theme=prefs.version===2&&prefs.shared&&typeof prefs.shared==='object'?(pick(phone?prefs.phone:prefs.desktop)||'light'):(pick(prefs.theme)||(prefs.darkMode===true?'dark':'light'));
  if(theme==='system')theme=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';return theme;}catch{return 'light';}
}
// The reader's page for one book, warmed on hover, focus or press of its cover (and the hero's at idle): the page itself
// (a speculative prefetch, never a prerender: a hidden reader could write a place), the title page's files and the cover.
const newOpeningWarm=new Set();let newOpeningPage=false;
// The reader's opening script (src/lab/readerOpeningEntry.ts; content-hashed, kept a year), named here by the build
// (scripts/stamp-library-bridge-preloads.cjs). The reader's head writes it in only when an opening is handed over, a round
// trip after its own head script; fetched with the page, it is already in the browser's cache at the tap (10 Dec 2026).
const NEW_OPENING_SCRIPT=/*__READER_OPENING_SCRIPT__*/'';
// The opening's cover at full size (COVER_OPEN_PX), decoded, by book: warmed at the first hover or press of a card.
const openArt=new Map();
/** The cover the flight draws: the full-size copy, waited for at most 300 ms when the card was never hovered (owner
 *  feedback 18 Dec 2026: "the cover image is first low res, then transforms into higher res": the flight drew the
 *  shelf's 480 px texture at the landed book's size and the reader's page then drew the 960 px copy over it). */
async function openingArt(book){
 if(book.paper)return null;
 if(!openArt.has(book.id)){try{const im=new Image();im.decoding='async';im.src=coverSource(book,COVER_OPEN_PX).src;await Promise.race([im.decode().then(()=>{openArt.set(book.id,im);}),new Promise(done=>setTimeout(done,300))]);}catch{}}
 return openArt.get(book.id)||null;
}
function warmNewOpening(id){
 if(!id||newOpeningWarm.has(id)||!newReaderOn())return;newOpeningWarm.add(id);
 // No author-images.json: the new reader's front matter shows no portrait for now (SHOW_AUTHOR_BLOCK, owner ruling 10 Dec 2026).
 for(const url of [`/lab/library_2/intro-data/${encodeURIComponent(id)}.json?v=20261112onesentence`,`/lab/library_2/primer-data/${encodeURIComponent(id)}.en.json`])fetch(url).catch(()=>{});
 // The cover the opening draws (the same 2× file), decoded now so the reader's first frame has it.
 // Kept once decoded: the flight drawn here is drawn from it (leatherFlight), never from the shelf's smaller texture.
 try{const book=bookById(id);if(book&&!book.paper&&!openArt.has(id)){const im=new Image();im.decoding='async';im.src=coverSource(book,COVER_OPEN_PX).src;im.decode().then(()=>{openArt.set(id,im);}).catch(()=>{});}}catch{}
 // The second opening: the reader's files are fetched at the first hover, not only when the library is idle.
 if(openingTwo())warmReader();
 book3dAhead();
 if(newOpeningPage)return;newOpeningPage=true;
 if(NEW_OPENING_SCRIPT)fetch(NEW_OPENING_SCRIPT).catch(()=>{});
 try{if(HTMLScriptElement.supports?.('speculationrules')){const rules=document.createElement('script');rules.type='speculationrules';rules.textContent=JSON.stringify({prefetch:[{source:'list',urls:[newReaderHref('/reader')]}]});document.head.append(rules);}else{const link=document.createElement('link');link.rel='prefetch';link.href=newReaderHref('/reader');document.head.append(link);}}catch{}
}
for(const type of ['pointerover','focusin','pointerdown'])document.addEventListener(type,event=>{const target=event.target instanceof Element?event.target.closest('button,a'):null;const canvas=target?.querySelector?.('canvas[data-book]');if(canvas){warmNewOpening(canvas.dataset.book);deskAhead(canvas,type,event);}},{capture:true,passive:true});
// Phones have no hover: once the library is idle, on a connection that can afford it (no Save-Data, not 2G), the reader's
// own files (its bundles, styles and fonts, listed by the build: scripts/readerWarmList.ts) and the 2× covers in view are
// fetched into the browser's cache, a few at a time and at low priority, so a tap on a cover pays only evaluation and
// layout (10 Dec 2026: on a throttled phone the reader fetched them after the tap and was ready about 5 s later).
let readerWarmed=false,readerWarmStop=null;
function warmReader(){
 // New reader only: with the switch off the old library behaves as before (owner ruling 10 Dec 2026: the old design is not changed).
 if(readerWarmed||!newReaderOn())return;readerWarmed=true;
 const net=navigator.connection;if(net&&(net.saveData||/(^|-)2g$/.test(net.effectiveType||'')))return;
 const covers=[];
 for(const c of all('canvas[data-book]')){const r=c.getBoundingClientRect();if(r.width<20||r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth)continue;const book=bookById(c.dataset.book);if(book&&!book.paper)covers.push(coverSource(book,COVER_OPEN_PX).src);}
 // Stopped at the tap (stopReaderWarm): no batch starts after it and the covers still on their way are dropped; the
 // reader's own files already on their way finish, since the reader is about to ask for them.
 const stop=new AbortController();readerWarmStop=stop;const coverSet=new Set(covers);
 const take=url=>stop.signal.aborted?null:fetch(url,{priority:'low',...(coverSet.has(url)?{signal:stop.signal}:{})}).then(res=>res.ok?res.arrayBuffer():null).catch(()=>null);
 fetch('/lab/reader-warm.json',{signal:stop.signal}).then(res=>res.ok?res.json():null).then(async list=>{
  // The reader's code and styles first, the covers in view after them: a tap waits for the code, not for the covers.
  // With the standard opening, `opening` too (vite.config.ts reader-warm): the default reading face and the phone opening's
  // leather, which a first opening otherwise fetches under the motion (Anders, 18 Dec 2026); and on a desktop
  // `openingDesk`, the pictures of the reader's leather book.
  const urls=[...new Set([...(list?.files||[]),...(newReaderOn()?list?.newReader||[]:[]),...(openingTwo()?[...(list?.opening||[]),...(leatherShelf()?list?.openingDesk||[]:[])]:[]),...covers.slice(0,12)])];
  for(let i=0;i<urls.length&&!stop.signal.aborted;i+=4)await Promise.all(urls.slice(i,i+4).map(take));
 }).catch(()=>{});
}
function stopReaderWarm(){readerWarmStop?.abort();}
(window.requestIdleCallback||(fn=>setTimeout(fn,1500)))(()=>{warmNewOpening(featured?.id);warmReader();book3dAhead();});
// The library's scene stands still while the reader takes over: its frames would only take the main thread from the tap.
let sceneHeld=false;
function holdScene(held){sceneHeld=held;if(held){cancelAnimationFrame(ambientFrame);ambientFrame=0;for(const video of document.querySelectorAll('#hero video'))try{video.pause();}catch{}}else refreshAmbient();}
// ── The leather book (Anders, 16 Dec 2026; the design's S.row and S.fromlib, leather-book.js) ─────────────────────
// With the new reader on a desktop, the shelf's covers are hardcovers in the book's leather with the painting set in,
// and a first opening in Book mode lifts the cover off the shelf and flies it, as a book, to where the reader's closed
// book lies; the shelf dims and gives way to the room; the reader then opens the book (newReader/delight/readerOpening).
// Function declarations and var (hoisted): paintCover may run before this part of the module has been evaluated.
var leatherModule;
function leatherBook(){return leatherModule??=import('./leather-book.js?v=20261223size');}
function bookFlight(){return import('./book-flight.js?v=20261226clock');}
function readerFrame(){return import('./reader-frame.js?v=20270102book3d');}
// The 3D book (src/lab/book3dSeam.ts, newReader/book3d/): where the reader will show it, a book opened in Book mode is not
// flown as a flat book. Its cover stays up on the shelf, the reader lays the 3D book under it in the frame, and leans in to
// it and opens it there (reader-frame.js `book3d`). The reader's own switch decides (built as lab/book3d-activation.js);
// it is fetched at the first hover or when the library is idle, never for the first paint, and only with the new reader on.
var book3dModule;
function book3dActivation(){return book3dModule??=import('/lab/book3d-activation.js?v=20270102book3d').catch(()=>null);}
let book3dKnown=false;
async function book3dShows(){if(!newReaderOn())return false;try{return book3dKnown=!!(await book3dActivation())?.book3dOpens();}catch{return book3dKnown=false;}}
// Its code and pictures are fetched ahead only here, where it will be shown (lab/book3d-warm.json: verify-bundle keeps
// them out of what every reader fetches ahead).
let stageDownload, preparedStage, warmingStage=false;
const stageFiles=[];
function preloadStageFile(doc,url){
 const link=doc.createElement('link');
 if(url.endsWith('.js'))link.rel='modulepreload';else{link.rel='preload';link.as='style';}
 link.crossOrigin='';if(doc===document)link.fetchPriority='low';link.href=url;doc.head.append(link);
}
function preloadStage(doc){for(const url of stageFiles)preloadStageFile(doc,url);}
function warmBook3d(){
 if(warmingStage||preparedStage||leaving||reduced.matches)return;
 const net=navigator.connection;if(net&&(net.saveData||/(^|-)2g$/.test(net.effectiveType||'')))return;
 warmingStage=true;
 // Only the standalone renderer runs. The reader and its boot script are never
 // evaluated here. Module preloads fetch and parse, including the cold chunk dependencies.
 stageDownload??=fetch('/lab/book3d-warm.json').then(res=>res.json()).then(list=>{
  for(const url of list.files){
   if(!/^\/assets\/[\w.-]+\.(js|css)$/.test(url))continue;
   if(!stageFiles.includes(url))stageFiles.push(url);
   preloadStageFile(document,url);
  }
  if(!/^\/assets\/prepareBook3d-[\w-]+\.js$/.test(list.prepare))throw Error('Missing 3D stage');
  return import(list.prepare);
 });
 Promise.all([stageDownload,book3dActivation()]).then(([module,activation])=>{
  if(!leaving&&activation?.book3dOpens())preparedStage=module.prepare(activation.book3dForced());
 }).catch(()=>{stageDownload=null;}).finally(()=>{warmingStage=false;});
}
function takeStage(listener){
 const ready=preparedStage;preparedStage=null;
 const stage=ready?.take(listener);
 if(!stage)ready?.dispose();
 return stage;
}
addEventListener('pagehide',()=>{preparedStage?.dispose();preparedStage=null;});
function book3dAhead(){try{if(leatherShelf()&&framedOpening())book3dShows().then(on=>{if(on)warmBook3d();});}catch{}}
/** The reader's address with `book3d=1`, when this page's own address asked for the 3D book: the frame has no other way to know. */
function book3dHref(href,forced){if(!forced)return href;try{const url=new URL(href,location.href);url.searchParams.set('book3d','1');return url.pathname+url.search+url.hash;}catch{return href;}}
/** The reader in its frame for the 3D book: the cover stays on its shelf, and is the place the 3D book is laid on. */
async function openBook3dFrame(book,canvas,href){
 const [{hostReader},activation]=await Promise.all([readerFrame(),book3dActivation()]);
 // Nothing of the flat opening is handed over: the reader's page draws no flown book, no shelf and no plate.
 for(const key of ['tinct:opening','tinct:desk-shelf'])try{sessionStorage.removeItem(key);}catch{}
 // The book is laid where its cover stands on the shelf, not where the press lifted it to: the row cuts a lifted cover
 // off at its head, and the 3D book cannot be cut. The cover is let down again meanwhile, as gently as it rose.
 if(openingRise&&openingFrom?.canvas===canvas){const rise=openingRise;rise.finished.then(()=>{if(openingRise===rise)rise.reverse();},()=>{});}else openingTap(canvas);
 // (measured when asked for: the shelves may have been scrolled since the press; only while the cover is still coming
 // down is it where the press found it)
 const rect=()=>{if(!canvas.isConnected)return null;const r=openingRise&&openingRise.playState!=='finished'?shelfRect(canvas):rectOf(canvas);if(r.w<8||r.h<8||r.y+r.h<=0||r.y>=innerHeight||r.x+r.w<=0||r.x>=innerWidth)return null;
  // The cover's painting: the whole of a plain cover, and on a leather one where the binding sets it (the same rule as
  // the reader's, src/lab/newReader/delight/cover.ts coverFace). The 3D book is laid with its own painting just there.
  if(canvas.dataset.leather!=='1')return {left:r.x,top:r.y,width:r.w,height:r.h};
  const gx=Math.max(4,r.w*.045),m=Math.max(6,Math.min(r.w,r.h)*.085),aw=r.w/r.h;let ph=r.h-m*2.25,pw=ph*aw;if(pw>r.w-gx-2*m){pw=r.w-gx-2*m;ph=pw/aw;}
  return {left:r.x+gx+(r.w-gx-pw)/2,top:r.y+(r.h-ph)/2-m*.14,width:pw,height:ph};};
 readerHost=hostReader(book3dHref(href,!!activation?.book3dForced()),{
  book3d:{bookId:book.id,rect,takeStage,preloadStage,art:openArt.get(book.id)||textures.get(book.id),leather:binding?.grain},
  shown(){dropTap();},
  closed(){readerHost=null;$('read-featured').removeAttribute('aria-busy');dropTap();canvas.style.visibility='';newOpening=null;openingReader=false;leaving=false;document.body.classList.remove('leaving');holdScene(false);
   // As after a return from the back/forward cache: the shelves read the place just saved.
   dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));book3dAhead();},
 });
}
// ?openingFrame=0 keeps the opening that changes page (and =1 brings this one back), on this device.
function framedOpening(){try{const asked=new URLSearchParams(location.search).get('openingFrame');if(asked==='0'||asked==='1')localStorage.setItem('tinct:opening-frame',asked);return localStorage.getItem('tinct:opening-frame')!=='0'&&openingTwo();}catch{return true;}}
var readerHost=null;
/** The reader in its frame, from the flight in the air to Back. The library underneath stays as it was left. */
async function openReaderFrame(href,lifted,canvas){
 const {hostReader}=await readerFrame();
 readerHost=hostReader(href,{
  shown(){lifted.remove();dropTap();},
  closed(){readerHost=null;lifted.remove();dropTap();canvas.style.visibility='';newOpening=null;openingReader=false;leaving=false;document.body.classList.remove('leaving');holdScene(false);
   // As after a return from the back/forward cache: the shelves read the place just saved.
   dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));},
 });
}
// An iPad lying flat has the book W − 40 by H − 94 (editions/edges.css).
function flatTablet(){return newReaderDevice()===null&&navigator.maxTouchPoints>0&&innerWidth>=innerHeight&&(/\biPad\b|\bMacintosh\b/.test(navigator.userAgent)||matchMedia('(hover: none) and (pointer: coarse)').matches);}
function leatherShelf(){try{return newReaderOn()&&matchMedia('(hover: hover) and (pointer: fine), (hover: none) and (pointer: coarse) and (orientation: landscape) and (min-width: 1000px) and (min-height: 500px), (hover: none) and (pointer: coarse) and (orientation: portrait) and (min-width: 740px) and (min-height: 900px)').matches&&document.documentElement.dataset.eink!=='true';}catch{return false;}}
// Book mode is the two-page layout (stored per book; the default) on a window that is not a phone's or an upright tablet's.
// An iPad held upright reads Scroll unless another layout is chosen for the book (realism/leatherQuery.ts uprightTablet).
function uprightTablet(){const ua=navigator.userAgent||'';return innerHeight>=innerWidth&&innerWidth>=740&&(/\biPad\b/.test(ua)||((navigator.platform==='MacIntel'||/\bMacintosh\b/.test(ua))&&navigator.maxTouchPoints>1));}
function storedBookLayout(id){try{return JSON.parse(localStorage.getItem('tinct:reader-desktop-layout')||'{}')?.[id]??null;}catch{return null;}}
function opensBookMode(id,W,H,layout='two-page'){if(newOpeningPhone(W,id))return false;
 const stored=storedBookLayout(id)??(uprightTablet()?'margin':null);
 const linked=new URLSearchParams(location.search).get('view');const known=v=>v==='two-page'||v==='margin'||v==='compare';
 return (known(linked)?linked:known(stored)?stored:'two-page')===layout;}
// Keep the raw texture separate. Reusing an already-bound canvas would put a second frame inside the first.
function paintLeather(c,id){
 const {L,grain}=binding;
 const art=document.createElement('canvas');art.width=c.width;art.height=c.height;art.getContext('2d').drawImage(c,0,0);
 const w=c.clientWidth||c.width,h=c.clientHeight||c.height,x=c.getContext('2d');
 x.save();
 try{
  x.setTransform(c.width/w,0,0,c.height/h,0,0);x.clearRect(0,0,w,h);
  L.drawCover(x,w,h,{art,colours:L.leatherOf(id),leather:grain});
  c.dataset.leather='1';
  if(c.parentElement?.id==='hero-book')delete document.documentElement.dataset.awaitBinding;
 }catch{x.drawImage(art,0,0,w,h);}finally{x.restore();}
}
// Reading-table faces are images, not canvases. Carry the visible face through the handoff in either case.
function openingCard(face){
 if(face instanceof HTMLCanvasElement)return face.toDataURL('image/png');
 const c=document.createElement('canvas');c.width=face.naturalWidth;c.height=face.naturalHeight;
 if(!c.width||!c.height)return null;
 c.getContext('2d').drawImage(face,0,0);return c.toDataURL('image/png');
}
// A cancelled navigation leaves this document live. A successful one needs the pictures until the
// reader takes them, so clean up on a persisted return, never on pagehide or the initial pageshow.
function leaveLeatherFlight(href,record,undo){
 const controller=new AbortController(),{signal}=controller;
 const style=record.vt?el('style'):null;
 if(style){style.textContent='@view-transition{navigation:auto;}';document.head.append(style);}
 const raw=JSON.stringify(record);
 try{sessionStorage.setItem('tinct:opening',raw);}catch{
  // The picture can fit and leave no space for its opening. Never strand an unpaired photograph.
  clearDeskOpening();
 }
 let timer;
 const restore=()=>{
  if(signal.aborted)return;
  controller.abort();clearTimeout(timer);style?.remove();undo?.();dropTap();
  try{
   const current=sessionStorage.getItem('tinct:opening');
   if(!current||current===raw){sessionStorage.removeItem('tinct:opening');sessionStorage.removeItem('tinct:desk-shelf');}
  }catch{}
  newOpening=null;leaving=false;holdScene(false);
 };
 addEventListener('pageshow',event=>{if(event.persisted)restore();},{signal});
 addEventListener('pagehide',()=>clearTimeout(timer),{signal});
 const go=()=>{
  if(signal.aborted)return;
  // A stopped request can be silent (e.g. HTTP 204). After OPENING_RECORD_FRESH_MS the reader
  // would ignore this opening anyway. Leave its separate reading position handoff intact.
  timer=setTimeout(restore,10000);
  // A prior navigation can report its cancellation during this assign. Listen to this attempt only.
  window.navigation?.addEventListener('navigate',event=>{
   event.signal.addEventListener('abort',restore,{signal,once:true});
  },{signal,once:true});
  try{location.assign(href);}catch{restore();}
 };
 const depart=()=>{if(record.vt||!undo)requestAnimationFrame(go);else go();};
 // Never in the middle of the lift.
 if(openingRise)openingRise.finished.then(depart,depart);else depart();
}
/**
 * The flight (S.fromlib 'after', t 500 → 1520: the tap is the reader's own): the card is lifted, turns to show its
 * fore-edge and flies to the reader's closed book; the shelf dims and softens, then gives way to the room. The last
 * frame is the closed book where the reader draws it, and the reader opens it from S.open's t = 450 (record.delight).
 * `?animClock=manual` holds the flight for a frame-by-frame capture: window.__tinctAnim.frame('flight', t).
 */
async function leatherFlight(book,canvas,{source,theme,vt,href,ret=false,scroll=false}){
 // D12 (Anders, 17 Dec 2026): the library navigates at the tap and the reader's page flies the book while it loads
 // (newReader/opening/openingRun.ts startFlight), so the flight, the load and the board's swing run as one motion. Only a
 // frame-by-frame capture (?animClock=manual) still draws the flight here.
 // The 3D book: nothing is flown here (openBook3dFrame).
 if(!scroll&&framedOpening()&&new URLSearchParams(location.search).get('animClock')!=='manual'&&await book3dShows()){try{await openBook3dFrame(book,canvas,href);return;}catch{}}
 if(openingTwo()&&new URLSearchParams(location.search).get('animClock')!=='manual'){
  // The shelf as it stands, without the tapped cover: the reader keeps it behind the book until the cover opens.
  const ahead=deskShotFor(canvas),shot=ahead&&await ahead.ready.catch(()=>null),deskInfo=ahead?.info||{};
  // Book mode: the book leaves the shelf now, and the reader opens in a frame over this page (book-flight.js, reader-frame.js).
  let lifted=null;
  if(!scroll&&binding&&framedOpening())try{
   const [{flyFromShelf}]=await Promise.all([bookFlight(),readerFrame()]),{L,grain}=binding;
   openingRise?.pause();const r=canvas.getBoundingClientRect(),now={x:r.x,y:r.y,w:r.width,h:r.height};
   lifted=await flyFromShelf({L,grain,art:openArt.get(book.id)||textures.get(book.id)||canvas,colours:L.leatherOf(book.id),card:canvas,bound:canvas.dataset.leather==='1',A:now,W:innerWidth,H:innerHeight,flatDesk:flatTablet(),apple:navigator.vendor==='Apple Computer, Inc.'});
  }catch{lifted=null;openingRise?.play();}
  let card=lifted?null:ahead?.card||null;if(!card&&!lifted)try{card=openingCard(canvas);}catch{}
  // The picture and the no-photo fallback both belong to exactly this opening.
  const stamp={bookId:book.id,at:Date.now(),vw:innerWidth,vh:innerHeight};
  const store=desk=>{try{sessionStorage.setItem('tinct:desk-shelf',JSON.stringify(desk));return true;}catch{return false;}};
  let picture=null;
  const keep=url=>store({...stamp,picture:url,...(lifted?{fly:lifted.fly}:{card}),tone:deskInfo.tone||null,bound:canvas.dataset.leather==='1',...(openingRise&&!scroll&&!lifted?{lifted:true}:{}),...(scroll?{scroll:true}:{})});
  if(card||lifted)try{picture=shot?keepAhead(shot,keep):await shelfPicture({skip:canvas,leave:cardBadges(canvas),scale:Math.min(2,devicePixelRatio||1),info:deskInfo,keep});}catch{}
  // Its presence tells the reader's page to fly the book (openingRun.ts); without it this function flies it, as before.
  // Scroll mode's flight (openingRun.ts `scrollFly`) needs the picture: without it the opening is the one every reader has.
  if(scroll&&!picture)throw new Error('no picture of the shelf');
  // Without the library behind it the reader flies the book from the start, as it does without a card.
  // The card's own lift goes on: leaveLeatherFlight waits for its end, and a paused one never ends (the click died).
  if(!picture&&lifted){lifted.remove();lifted=null;openingRise?.play();}
  const told=picture?true:store(stamp);
  if(told){
  // Chrome keeps this page on screen until the reader's has painted, so with the shelf's picture stored nothing need hold one. Safari paints an
  // empty page first: there the view transition holds one, of a book at rest.
  if(!scroll&&picture&&navigator.vendor!=='Apple Computer, Inc.')vt=false;
  if(lifted)vt=false;
  const record={v:1,...stamp,cover:coverSource(book,COVER_OPEN_PX).src,ground:null,theme,rect:source,motion:'settle',vt,...(scroll?{}:{delight:ret?'return':1})};
  if(lifted){
   try{sessionStorage.setItem('tinct:opening',JSON.stringify(record));}catch{clearDeskOpening();}
   openReaderFrame(href,lifted,canvas);return;
  }
  // Keep the bound book in the outgoing shelf until its replacement is decoded in Book and Scroll.
  // WebKit can drop an old-only named canvas from the transition for the whole wait.
  leaveLeatherFlight(href,record);return;
  }
 }
 if(scroll)throw new Error('no scroll flight');
 const [L,full]=await Promise.all([leatherBook(),openingArt(book)]),grain=await L.leatherGrain();L.flightStyles();
 const art=full||textures.get(book.id)||canvas,colours=L.leatherOf(book.id),A=source,B=L.closedBookRect(L.readerBookGeom(innerWidth,innerHeight));
 const room=NEW_OPENING_ROOM[theme]||NEW_OPENING_ROOM.light;
 const shelf=[$('header'),$('library')].filter(Boolean);
 const layer=el('div','nr-opening');layer.setAttribute('aria-hidden','true');layer.style.cssText='position:fixed;inset:0;z-index:2147483000;pointer-events:none;';
 const ground=el('div');ground.style.cssText=`position:absolute;inset:0;background:${[room.lamp,room.room].filter(Boolean).join(',')};opacity:0;`;layer.append(ground);document.body.append(layer);
 const fly=L.flyingBook(document.body,(x,w,h)=>L.drawCover(x,w,h,{art,colours,leather:grain,unit:h}),colours.bottom);
 const frame=t=>{const f=L.flightFrame(t,A,B);
  for(const s of shelf)s.style.filter=`brightness(${f.shelf.brightness}) blur(${f.shelf.blur}px)`;
  ground.style.opacity=String(1-f.shelf.opacity);canvas.style.visibility=f.cardHidden?'hidden':'';
  fly.wrap.style.display=t>=500?'':'none';if(t>=500)fly.place(f.R,f.rot,f.sc,f.shadow,f.brightness);};
 const record={v:1,bookId:book.id,cover:coverSource(book,COVER_OPEN_PX).src,ground:null,theme,rect:source,at:Date.now(),vw:innerWidth,vh:innerHeight,motion:'settle',vt,delight:ret?'return':1};
 if(new URLSearchParams(location.search).get('animClock')==='manual'){frame(0);window.__tinctAnim={names:()=>['flight'],dur:()=>1520,frame:(n,t)=>{if(n!=='flight')return false;frame(t);return true;}};return;}
 await new Promise(done=>{const t0=performance.now();const tick=now=>{const t=Math.min(1520,500+now-t0);frame(t);if(t>=1520)done();else requestAnimationFrame(tick);};requestAnimationFrame(tick);});
 leaveLeatherFlight(href,record,()=>{layer.remove();fly.remove();for(const s of shelf)s.style.filter='';canvas.style.visibility='';});
}
// The phone and an upright iPad (leather book step 6, PROPOSAL.md § 4; the reader's opening draws it:
// newReader/opening/phoneOpening.ts): the book always lifts from its card, whatever its cover's ground, so the card is
// handed over on its own; the card gives under the finger (scale .97, 380-560 ms of the reference, ease out).
// Mirror labPhoneSurfaceInput and NR_SPREAD_MIN_WIDTH, including portrait desktop windows.
function newOpeningPhone(W,id){
 if(uprightTablet()&&(storedBookLayout(id)??'margin')==='margin')return false;
 if(!navigator.maxTouchPoints&&newReaderDevice()==='desktop')return W<940;
 return W<900||matchMedia('(max-width: 899px), ((max-width: 1024px) and (orientation: portrait))').matches;
}
// The desktop's book rises at the tap and stays up: the reader's page takes it from there (openingRun.ts), so it only grows
// (Anders, 25 Dec 2026: "first becomes smaller"). A phone's card gives under the finger.
let openingRise=null,openingFrom=null,openingBadges=[];
// The book lifts at the tap and is at rest before the page changes; the reader's page takes it from exactly there (opening/
// openingScene.ts OPENING_LIFT). Nothing moves across the page change: a moving book stood still or stepped back there,
// whatever was tried (Anders, 25 Dec 2026, on recordings of Chrome and Safari).
const OPENING_LIFT={ms:110,transform:'translateY(-4px) scale(1.04)'};
function openingTap(canvas,rise=false){if(reduced.matches||rise&&openingRise&&openingFrom?.canvas===canvas)return;try{dropTap();if(rise){openingFrom={canvas,rect:rectOf(canvas)};openingRise=canvas.animate([{transform:'none'},{transform:OPENING_LIFT.transform}],{duration:OPENING_LIFT.ms,easing:'ease-out',fill:'forwards',composite:'add'});openingBadges=cardBadges(canvas);for(const badge of openingBadges)badge.style.visibility='hidden';return;}canvas.animate([{transform:'scale(1)',easing:'cubic-bezier(.22,.8,.24,1)'},{transform:'scale(.97)',offset:.5,easing:'cubic-bezier(.22,.8,.24,1)'},{transform:'scale(1)'}],{duration:180,easing:'linear',composite:'add'});}catch{}}
function dropTap(){try{openingRise?.cancel();}catch{}openingRise=null;openingFrom=null;for(const badge of openingBadges)badge.style.visibility='';openingBadges=[];}
/** Where the card stands on its shelf, lifted or not. */
function shelfRect(canvas){return openingFrom?.canvas===canvas?openingFrom.rect:rectOf(canvas);}
// With a mouse the book lifts as the button goes down, so it is at rest when the click leaves the page. A finger may be
// about to scroll: there it lifts at the tap. A press that opens nothing lays it down again.
function pressTap(canvas){
 openingTap(canvas,true);
 const up=()=>{removeEventListener('pointerup',up,true);removeEventListener('pointercancel',up,true);setTimeout(()=>{if(!newOpening&&!leaving&&openingFrom?.canvas===canvas)dropTap();},60);};
 addEventListener('pointerup',up,true);addEventListener('pointercancel',up,true);
}
// What lies on the card only while the pointer is there: the book leaves without it.
function cardBadges(canvas){return [...(canvas.closest('.card-wrap')?.querySelectorAll('.save-toggle,.shelf-more')||[])];}
// The picture of the shelf and the card's own, made while the pointer rests on the cover or presses it.
let deskShot=null,deskTimer=0;
const deskKey=canvas=>{const r=shelfRect(canvas);return [canvas.dataset.book,canvas.dataset.leather,canvas.width,r.x,r.y,r.w,innerWidth,innerHeight,scrollY].join();};
function deskShotFor(canvas){
 const shot=deskShot;if(!shot||shot.canvas!==canvas||shot.key!==deskKey(canvas))return null;
 // The opening scene at the top of the library moves: a picture of it is soon old.
 const hero=$('hero')?.getBoundingClientRect(),moving=!!hero&&hero.bottom>0&&!!document.querySelector('#hero video');
 return performance.now()-shot.at<(moving?1200:20000)?shot:null;
}
function makeDeskShot(canvas){
 if(newOpening||leaving||deskShotFor(canvas))return;
 const info={},shot={canvas,key:deskKey(canvas),at:performance.now(),info,card:null,ready:null};deskShot=shot;
 try{shot.card=openingCard(canvas);}catch{}
 shot.ready=shelfPicture({skip:canvas,leave:cardBadges(canvas),scale:Math.min(2,devicePixelRatio||1),info,ahead:true});
}
function deskAhead(canvas,type,event){
 clearTimeout(deskTimer);
 try{if(reduced.matches||newOpening||leaving||!openingTwo()||!leatherShelf()||!(opensBookMode(canvas.dataset.book,innerWidth,innerHeight)||opensBookMode(canvas.dataset.book,innerWidth,innerHeight,'margin')))return;}catch{return;}
 // For the 3D book no picture of the shelf is made: the library itself stays under the cover until the book lies there.
 const flat=!(book3dKnown&&framedOpening()&&opensBookMode(canvas.dataset.book,innerWidth,innerHeight));
 if(type==='pointerdown'){if(event.button!==0)return;if(event.pointerType==='mouse'&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&opensBookMode(canvas.dataset.book,innerWidth,innerHeight))pressTap(canvas);if(flat)makeDeskShot(canvas);return;}
 if(!flat)return;
 deskTimer=setTimeout(()=>{if(canvas.isConnected&&canvas.closest('button,a')?.matches(':hover,:focus-visible'))makeDeskShot(canvas);},120);
}
async function openNewReaderBook(book,canvas){
 if(newOpening||leaving)return;newOpening={};leaving=true;
 // The tap has the connection: the reader's warm-up stops sending (its covers are dropped).
 stopReaderWarm();
 // Give the card under the pointer its small press now, even while the destination is resolving.
 // The flight and the trip back use its unpressed bounds. Never wait for this animation to finish.
 const press=canvas&&!reduced.matches&&document.documentElement.dataset.eink!=='true'&&openingTwo()&&new URLSearchParams(location.search).get('animClock')!=='manual';
 const tapRect=press?shelfRect(canvas):null;
 if(press)openingTap(canvas,leatherShelf()&&opensBookMode(book.id,innerWidth,innerHeight));
 const done=()=>{newOpening=null;leaving=false;dropTap();};
 let href;try{href=await readerDestination(book,null,{catalogue:window.__library2CatalogueShared});if(!opensReader(href))throw new Error('Reader unavailable');}catch{done();notice('This book could not open. Please try again.');return;}
 href=newReaderHref(href);
 // A book with no place on this device: readerDestination hands over the first chapter's first word.
 let first=false;
 try{const key='tinct:lab-reader-handoff',handoff=JSON.parse(sessionStorage.getItem(key)||'null');const at=handoff&&handoff.savedPlace;if(handoff&&handoff.kind==='open-reader'&&(!at||(at.paragraphIndex===0&&at.wordIndex===0&&!(at.page>0)&&!(at.chapterNumber>1)))){handoff.firstOpening=true;sessionStorage.setItem(key,JSON.stringify(handoff));first=true;}}catch{}
 // A book the account is reading (Continue's list) is a return, never a first opening, though this device has no place.
 if(first&&window.__library2Reading?.reading?.some(b=>b.bookId===book.id)){first=false;try{const key='tinct:lab-reader-handoff',handoff=JSON.parse(sessionStorage.getItem(key)||'null');if(handoff){delete handoff.firstOpening;sessionStorage.setItem(key,JSON.stringify(handoff));}}catch{}}
 rememberSearchReturn(canvas);
 const row=canvas?.closest('#shelves .book-row');
 rememberVisit({featured:featured.id,returnRow:row?{label:row.getAttribute('aria-label'),top:row.getBoundingClientRect().top,left:row.scrollLeft}:null});
 const eink=document.documentElement.dataset.eink==='true';
 // The leather book flies for a return too (the design's S.fromlib 'return'): the reader opens it onto the reader's page.
 if(!first&&canvas&&!eink&&leatherShelf()&&!reduced.matches&&opensBookMode(book.id,innerWidth,innerHeight)){holdScene(true);try{await leatherFlight(book,canvas,{source:tapRect||rectOf(canvas),theme:newOpeningTheme(),vt:typeof window.PageSwapEvent==='function'&&!!window.CSS?.supports?.('view-transition-name: a'),href,ret:true});return;}catch{}}
 if(!first||!canvas||eink){document.body.classList.add('leaving');location.assign(href);return;}
 holdScene(true);
 // The phone (step 6): a picture of the shelf as it stands, without the tapped cover, for the reader's page to dim behind
 // the book where no view transition holds the library's own (WebKit). (Leaving the book no longer plays a way back over it: 30 Dec 2026.)
 const shelfInfo={},W=innerWidth,H=innerHeight,source=tapRect||rectOf(canvas),theme=newOpeningTheme();
 // Give the tap its response before capturing the shelf. Keep the unpressed rect for the lift and return.
 if(!press&&newOpeningPhone(W,book.id))openingTap(canvas);
 const phone=newOpeningPhone(W,book.id)&&!reduced.matches;let phoneCard=null;if(phone)try{phoneCard=openingCard(canvas);}catch{}
 const phoneShelf=phone?await shelfPicture({skip:canvas,scale:Math.min(2,devicePixelRatio||1),info:shelfInfo,
  keep:picture=>{try{sessionStorage.setItem('tinct:phone-shelf',JSON.stringify({v:1,bookId:book.id,rect:source,cover:coverSource(book,COVER_OPEN_PX).src,picture,tone:shelfInfo.tone||null,card:phoneCard,vw:innerWidth,vh:innerHeight,at:Date.now()}));return true;}catch{return false;}}}):null;
 // The phone's opening (step 6) draws its book in a layer of its own over the library's held picture. WebKit (every iPhone
 // browser) did not draw that layer while the transition held the picture (Playwright WebKit, 16 Dec 2026): there the
 // library dims to the paper itself and the book lifts over the paper.
 const vt=typeof window.PageSwapEvent==='function'&&!!window.CSS?.supports?.('view-transition-name: a')&&!(newOpeningPhone(W,book.id)&&!navigator.userAgentData);
 if(leatherShelf()&&!reduced.matches&&opensBookMode(book.id,W,H)){try{await leatherFlight(book,canvas,{source,theme,vt,href});return;}catch{}}
 // Scroll mode (the margin reader) with the standard opening: the reader's page flies the book to the top of the sheet, where it
 // becomes the top roller and the scroll unrolls (the design's S.fromlib 'scroll'; newReader/opening/scrollFlight.ts).
 if(openingTwo()&&leatherShelf()&&!reduced.matches&&opensBookMode(book.id,W,H,'margin')){try{await leatherFlight(book,canvas,{source,theme,vt,href,scroll:true});return;}catch{try{sessionStorage.removeItem('tinct:desk-shelf');}catch{}}}
 // The cover's own ground (the colour its design sits on), or none when the art runs to the edges: then the reader
 // settles the open book in (c) rather than crop the art.
 const ground=coverGround(textures.get(book.id));
 const record={v:1,bookId:book.id,cover:coverSource(book,COVER_OPEN_PX).src,ground,theme,rect:source,at:Date.now(),vw:W,vh:H,motion:ground||newOpeningPhone(W,book.id)?'cover':'settle',vt};
 try{sessionStorage.setItem('tinct:opening',JSON.stringify(record));}catch{}
 const undo=[];
 addEventListener('pageshow',event=>{if(!event.persisted)return;for(const fn of undo)fn();canvas.style.visibility='';canvas.style.viewTransitionName='';try{sessionStorage.removeItem('tinct:opening');}catch{}holdScene(false);document.body.classList.remove('leaving');done();},{once:true});
 if(vt){
  // The reader's page fades this page's picture into its room; the cover is drawn there from the first frame.
  // The opt-in is in the page's style for a frame before the navigation starts, so the browser sees it.
  const style=el('style');style.textContent='@view-transition{navigation:auto;}';document.head.append(style);undo.push(()=>style.remove());
  // When the reader moves the cover, the cover is taken as a picture of its own, so the picture the reader keeps has
  // none on the shelf. This page shows its cover until the reader's first frame draws it in the same place (hiding it
  // here would leave an empty shelf while the reader loads). With reduced motion or a cover that settles, the picture keeps it.
  if(record.motion==='cover'&&!reduced.matches)addEventListener('pageswap',event=>{if(event.viewTransition)canvas.style.viewTransitionName='nr-opening-cover';},{once:true});
  requestAnimationFrame(()=>requestAnimationFrame(()=>location.assign(href)));return;
 }
 // This page opts in for Continue (above); an opening without a transition must not get one (WebKit draws no book over it).
 addEventListener('pageswap',event=>{const vt=event.viewTransition;if(vt){vt.ready?.catch(()=>{});vt.skipTransition();}},{once:true});
 // No cross-document view transition: the library dims to the reader's room (the paper on the phone) under the cover,
 // which stays where it is, then goes; the reader's first frame is that same picture.
 const spread=!newOpeningPhone(W,book.id),colours=NEW_OPENING_ROOM[theme]||NEW_OPENING_ROOM.light;
 // The margin reader and Compare open onto the margin reader's room (owner ruling 10 Dec 2026); the reader's opening reads
 // the same stored layout (newReader/opening/openingScene.ts openingDesktopLayout).
 let twoPage=false;try{twoPage=JSON.parse(localStorage.getItem('tinct:reader-desktop-layout')||'{}')?.[book.id]==='two-page';}catch{}
 const layer=el('div','nr-opening');layer.setAttribute('aria-hidden','true');layer.style.cssText='position:fixed;inset:0;z-index:2147483000;pointer-events:none;';
 const room=el('div');room.style.cssText=`position:absolute;inset:0;background:${spread?(twoPage?[colours.lamp,colours.room].filter(Boolean).join(','):colours.margin):colours.paper};opacity:0;`;layer.append(room);
 const copy=document.createElement('canvas');copy.width=canvas.naturalWidth||canvas.width;copy.height=canvas.naturalHeight||canvas.height;try{copy.getContext('2d').drawImage(canvas,0,0);}catch{}
 copy.style.cssText=`position:absolute;left:${source.x}px;top:${source.y}px;width:${source.w}px;height:${source.h}px;`;layer.append(copy);
 document.body.append(layer);undo.push(()=>layer.remove());
 // With the shelf's picture the reader's first frame is the shelf itself: no dimming to the paper first.
 const dim=reduced.matches||phoneShelf?0:240;
 if(!dim){location.assign(href);return;}
 room.animate([{opacity:0},{opacity:1}],{duration:dim,easing:'ease-out',fill:'forwards'}).finished.then(()=>location.assign(href),()=>location.assign(href));
}
async function openingBook(book,canvas){if(newReaderOn())return openNewReaderBook(book,canvas);if(menuOpen)setMenu(false);const editionReady=readingApi().then(async api=>({main:(await api.initialEdition?.(book.id))??null,compare:(await api.initialCompareEdition?.(book.id))??null}));editionReady.catch(()=>{});try{const catalogue=(await loadCatalogueData()).books,entry=catalogue.find(b=>b.id===book.id);if(entry)attachCatalogue(book,entry);await Promise.all([ensureCover(book,COVER_OPEN_PX),loadIntroduction(book),loadPrimer(book).then(()=>{for(const item of book.primer?.prerequisites||[])if(item.bookId&&!catalogue.some(b=>b.id===item.bookId&&b.discoveryAvailable!==false))item.bookId=null;}).catch(()=>{book.opening=null;book.primer=null;}),loadAuthorFlap(book.id).then(images=>{book.authorImages=images;}).catch(()=>{book.authorImages=[];})]);}catch{notice('This book could not load. Please try again.');return;}if(activeBook)return;warmSheet(book.id);activeBook=book;pushLayer('book');introExpanded=false;introProgress=null;$('turning-cover').style.setProperty('--cover-tone',book.coverTone);sourceCanvas=canvas;sourceRect=rectOf(canvas);openedFromSearch=searchOpen;if(openedFromSearch){$('search-input').blur();$('search-panel').inert=true;}reading=false;readerProgress=0;tourProgress=0;setSlip(book);$('book-slip').scrollTop=0;$('slip-content').scrollTop=0;updateSaveButton();currentTab='preface';bookProgress=0;renderIntro();settleEdition(book,editionReady);paintCover($('moving-cover'),book.id);$('book-overlay').hidden=false;bookOpenMemory(true);sourceCanvas.style.visibility='hidden';drawBook(0);syncLock();updateLibrarianContext();await animateBook(1);if(activeBook!==book||closing)return;dispatchEvent(new CustomEvent('tinct:funnel',{detail:{name:'book_intro_viewed',props:{book_id:book.id}}}));resetIntroScroll();(destination(innerWidth,innerHeight).tour?$('slip-next'):screenBack).focus({preventScroll:true});}
async function closeBook(){if(!activeBook||closing)return;dropLayer('book');closing=true;screenBack.hidden=true;if(mode!=='minimized')minimize();if(readerProgress)await animateReader(0);if(tourProgress)await animateTour(0);const returnToSearch=openedFromSearch;sourceRect=rectOf(sourceCanvas);await animateBook(0);$('book-overlay').hidden=true;bookOpenMemory(false);sourceCanvas.style.visibility='';const focus=sourceCanvas.closest('button')||sourceCanvas.parentElement;activeBook=null;sourceCanvas=null;closing=false;if(returnToSearch){$('search-panel').inert=false;openedFromSearch=false;}syncLock();updateLibrarianContext();focus.focus({preventScroll:true});dispatchEvent(new Event('library2:overlayclosed'));if(collectionChoice!=='home'&&!returnToSearch){renderCollection();$('collection-back').focus({preventScroll:true});}}
function animateTour(to){if(tourAnimation)cancelAnimationFrame(tourAnimation);resolveTourAnimation?.();const from=tourProgress,start=performance.now();return new Promise(resolve=>{resolveTourAnimation=resolve;function step(now){const t=reduced.matches?1:clamp((now-start)/550,0,1);tourProgress=t===1?to:mix(from,to,t);drawBook(1);if(t<1)tourAnimation=requestAnimationFrame(step);else{tourAnimation=null;resolveTourAnimation=null;resolve();}}tourAnimation=requestAnimationFrame(step);});}
$('slip-next').onclick=async()=>{if(tourAnimation)return;await animateTour(1);if(!activeBook||closing||tourProgress!==1)return;resetIntroScroll();fitIntroFooter();screenBack.focus({preventScroll:true});};
$('back-slip').onclick=async()=>{if(tourAnimation)return;await animateTour(0);$('slip-next').focus({preventScroll:true});};
function bookBack(){if(!activeBook||closing)return;if(bookDestination().tour&&tourProgress>0){animateTour(0).then(()=>{if(activeBook&&!closing)screenBack.focus({preventScroll:true});});}else closeBook();}
$('book-backdrop').onclick=closeBook;$('tour-back').onclick=$('back-library').onclick=screenBack.onclick=bookBack;
function appendParagraphs(target,paragraphs){paragraphs.forEach(p=>target.append(el('p','',p)));}
// The book's opening page (primers, 2 Nov 2026): its title, the authored opening (book-openers.json, verbatim),
// the supporting rows that exist (Structure, People & ideas, Suggested prerequisites; each opens in place),
// Begin reading, and the edition as a small secondary choice. The old Introduction tabs and Tinct preface are gone
// from the page (archived in docs/archive/prefaces). A book with no opening keeps its title and Begin reading.
function primerRow(title,testid,fill){const d=el('details','primer-row');d.dataset.testid=testid;const s=el('summary');s.append(el('span','',title),el('span','primer-chevron','⌄'));d.append(s);const inner=el('div','primer-inner');fill(inner);d.append(inner);return d;}
function editionLine(){const versions=availableEditions(),picked=choices();if(versions.length<2)return null;const chosen=versions.find(v=>v.key===picked.main)||versions[0];const b=el('button','edition-link');b.type='button';b.dataset.testid='intro-edition-link';b.append(el('span','',`${chosen.label||chosen.key}`),el('span','edition-change','Change edition'));b.onclick=()=>{currentTab='edition';renderIntro();if(bookDestination().tour&&tourProgress===0)$('slip-next').click();};return b;}
function renderOpening(body){
 const book=activeBook,rows=book.primer;
 if(book.opening)body.append(el('p','intro-opening',book.opening));
 const list=el('div','primer-rows');
 // Each item is one paragraph with a bold lead-in ("Title: text"), never a heading over a heading (Anders, 2 Nov 2026).
 const lead=(title,text)=>{const p=el('p','primer-item');p.append(el('strong','',/[?!:]$/.test(String(title).trim())?`${String(title).trim()} `:`${title}: `),document.createTextNode(text));return p;};
 if(rows?.structure.length)list.append(primerRow('Structure','primer-structure',inner=>rows.structure.forEach(item=>inner.append(lead(item.title,item.text)))));
 // People read like Structure: a bold lead-in, "Name · role:", then the text (Anders, 6 Nov 2026; it was a plain
 // "Name – text" cast list from 2 Nov).
 if(rows?.people.length)list.append(primerRow('People & ideas','primer-people',inner=>rows.people.forEach(item=>{const p=lead(item.role?`${item.name} · ${item.role}`:item.name,item.text);p.classList.add('primer-person-line');inner.append(p);})));
 // Suggested prerequisites (Anders, 5 Nov 2026) replace Background and What to notice: drawn only for a book with a
 // strong one. A title naming a book in the library opens that book's introduction, as the librarian's links do.
 if(rows?.prerequisites?.length)list.append(primerRow('Suggested prerequisites','primer-prerequisites',inner=>rows.prerequisites.forEach(item=>{
  if(!item.bookId)return inner.append(lead(item.title,item.text));
  const p=el('p','primer-item'),strong=el('strong'),link=el('button','primer-book-link',item.title);link.type='button';link.dataset.book=item.bookId;link.onclick=()=>openLibraryBook(item.bookId);
  strong.append(link,': ');p.append(strong,document.createTextNode(item.text));inner.append(p);
 })));
 if(list.childElementCount)body.append(list);
}
// The edition is a quiet choice on the author flap (Anders, 2 Nov 2026), under the biography.
function renderSlipEdition(){
 let slot=$('slip-edition');if(!slot){slot=el('div','slip-edition');slot.id='slip-edition';$('slip-content').append(slot);}
 const versions=availableEditions(),picked=choices();if(versions.length<2){slot.replaceChildren();return;}
 const chosen=versions.find(v=>v.key===picked.main)||versions[0],name=v=>[v.label||v.key,v.provenanceLabel].filter(Boolean).join(' · ');
 const details=el('details','slip-edition-select');details.dataset.testid='intro-edition-link';const summary=el('summary');summary.append(el('span','',chosen.label||chosen.key),el('span','primer-chevron','⌄'));details.append(summary);
 const list=el('div','slip-edition-options');
 versions.forEach(v=>{const b=el('button','slip-edition-option');b.append(el('span','',v.label||v.key));if(v.provenanceLabel)b.append(el('small','',v.provenanceLabel));b.type='button';b.setAttribute('aria-pressed',String(v.key===chosen.key));b.onclick=()=>{picked.main=v.key;picked.explicit=true;if(picked.compare===v.key)picked.compare=picked.compareExplicit?null:pairedCompare(v.key);details.open=false;renderIntro();};list.append(b);});
 details.append(list);details.ontoggle=()=>{if(details.open)requestAnimationFrame(()=>list.scrollIntoView({block:'nearest',behavior:reduced.matches?'auto':'smooth'}));};slot.replaceChildren(el('span','slip-edition-label','Your edition'),details);
}
function renderIntro(){
 const body=$('intro-body');const footer=document.querySelector('.intro-footer');if(footer.parentElement===body)$('intro').append(footer);body.replaceChildren();resetIntroScroll();requestAnimationFrame(()=>{resetIntroScroll();scrollHint();});
 $('intro-heading').textContent=currentTab==='edition'?'Edition':activeBook.title;
 document.querySelector('.intro-tabs').hidden=true;
 $('intro').classList.toggle('is-opening',currentTab!=='edition');
 $('begin-reading').textContent='Begin reading →';$('begin-reading').disabled=!availableEditions().length;
 renderSlipEdition();
 if(currentTab!=='edition'){renderOpening(body);}
 else if(currentTab==='characters'){
  const list=el('div','intro-character-list');list.id='intro-character-list';
  (reviewedCast(activeBook,introExpanded,introProgress)||introCast(activeBook)).forEach((c,i)=>{
   const section=el('section','character');section.dataset.characterId=c.id||c.introKey||c.aliases[0];
   // Sketches belong to the featured cast only; gallery characters have none.
   const art=(!c.introVisibility||c.introVisibility==='featured')?signature[activeBook.id]:null;if(art){const slot=art.sketches.indexOf(c.aliases[0]);if(slot>=0){const sketch=el('div','character-sketch');sketch.style.backgroundImage=`url('${art.sheet||`assets/${activeBook.id}-character-ink.png`}')`;sketch.style.backgroundPosition=['0 0','50% 0','100% 0'][slot];sketch.setAttribute('role','img');sketch.setAttribute('aria-label',`Pencil interpretation of ${c.name||c.aliases[0]}`);section.append(sketch);}}
   const text=el('div','character-copy');text.append(el('h3','',c.name||c.aliases[0]),el('p','character-role',c.introKey?c.subtitle:c.introRole),el('p','',c.introKey?c.body:c.subtitle));section.append(text);list.append(section);
  });body.append(list);
  if(activeBook.galleryTitle){const toggle=el('button','gallery-toggle',introExpanded?'Show fewer characters':'Explore the full character gallery');toggle.dataset.testid='intro-gallery-toggle';toggle.setAttribute('aria-expanded',String(introExpanded));toggle.setAttribute('aria-controls',list.id);toggle.onclick=async()=>{
    const book=activeBook;
    if(!introExpanded&&book.characters.some(c=>c.introVisibility==='hold_until_revealed')&&!introProgress){toggle.disabled=true;toggle.setAttribute('aria-busy','true');try{const api=await readingApi();const progress=await api.introductionProgress(book.id);if(activeBook!==book)return;introProgress=progress;}catch{if(activeBook!==book)return;introProgress=null;}finally{toggle.disabled=false;toggle.removeAttribute('aria-busy');}}
    if(activeBook!==book)return;introExpanded=!introExpanded;renderIntro();
  };body.append(toggle);}
 }

 else {
  // Two dropdowns: the edition to read, and the edition to compare with (the
  // paired human edition by default; None is the reader's explicit choice).
  const versions=availableEditions(),picked=choices();
  const dropdown=(label,options,current,onPick)=>{
   const field=el('section','edition-field');field.append(el('h3','',label));
   const details=el('details','edition-select'),summary=el('summary'),chosen=options.find(o=>o.key===current)||options[0];
   summary.setAttribute('aria-label',label);summary.append(el('span','',chosen?.label||''),el('span','chevron','⌄'));details.append(summary);
   const list=el('div','edition-options');
   options.forEach(option=>{const b=el('button','edition-option');b.type='button';b.append(el('strong','',option.label));if(option.note)b.append(el('small','',option.note));b.setAttribute('aria-pressed',String(option.key===(chosen?.key??null)));b.onclick=()=>{details.open=false;onPick(option.key);};list.append(b);});
   details.append(list);details.ontoggle=()=>{if(details.open)all('.edition-select').forEach(d=>{if(d!==details)d.open=false;});};
   field.append(details);if(chosen?.note)field.append(el('p','edition-note',chosen.note));body.append(field);
  };
  const asOption=v=>({key:v.key,label:v.label||v.key,note:v.provenanceLabel||''});
  if(versions.length){
   dropdown('Reading edition',versions.map(asOption),picked.main,key=>{picked.main=key;picked.explicit=true;if(picked.compare===key)picked.compare=picked.compareExplicit?null:pairedCompare(key);renderIntro();});
   if(versions.length>1)dropdown('Compare with',[{key:null,label:'None',note:''},...versions.filter(v=>v.key!==picked.main).map(asOption)],picked.compare??null,key=>{picked.compare=key;picked.compareExplicit=true;renderIntro();});
  }else{const field=el('section','edition-field');field.append(el('p','','No edition is currently available to start.'));body.append(field);}
  const back=el('button','back-link primer-back','← About this book');back.type='button';back.onclick=()=>{currentTab='preface';renderIntro();};body.prepend(back);
 }
 fitIntroFooter();
}
function fitIntroFooter(){const body=$('intro-body'),footer=document.querySelector('.intro-footer');if(!bookDestination().tour){$('intro-more').hidden=true;return;}if(footer.parentElement===body)$('intro').append(footer);requestAnimationFrame(()=>{const overflow=body.scrollHeight>body.clientHeight+4;if(!overflow)body.append(footer);scrollHint();});}
function resetIntroScroll(){for(const id of ['intro','intro-body','paper'])$(id).scrollTop=0;}
all('[data-tab]').forEach(b=>{b.onclick=()=>{currentTab=b.dataset.tab;renderIntro();};b.onkeydown=e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();const tabs=all('[data-tab]').filter(t=>!t.hidden);const i=tabs.indexOf(b);tabs[(i+(e.key==='ArrowRight'?1:tabs.length-1))%tabs.length].click();all('[data-tab]').find(t=>t.getAttribute('aria-selected')==='true').focus();};});
// Straight into the production reader at the reader's place: one short fade, no intermediate pages.
let leaving=false;
async function startReading(){if(leaving||!activeBook)return;leaving=true;try{const picked=choices(),href=await readerDestination(activeBook,picked.main,{compare:picked.compare,explicit:picked.explicit,compareExplicit:picked.compareExplicit});if(href!=='/reader')throw new Error();rememberVisit({featured:featured.id});document.body.classList.add('leaving');stopReaderWarm();location.assign(readerHref(href));}catch{leaving=false;document.body.classList.remove('leaving');notice('This edition could not open. Please try again.');}}
$('begin-reading').onclick=startReading;
addEventListener('pageshow',event=>{if(event.persisted){
 if(newReaderOn())$('read-featured').removeAttribute('aria-busy');
 restoreSearchReturn(true);
 // Browser Back restores the library scene, not the preface we left behind.
 if(leaving&&activeBook){$('book-overlay').hidden=true;screenBack.hidden=true;if(sourceCanvas)sourceCanvas.style.visibility='';activeBook=null;sourceCanvas=null;bookProgress=0;if(openedFromSearch){$('search-panel').inert=false;openedFromSearch=false;}syncLock();updateLibrarianContext();dispatchEvent(new Event('library2:overlayclosed'));}
 leaving=false;openingReader=false;document.body.classList.remove('leaving');
}});
function introCast(book){const selection={'frankenstein':[0,1],'jane-eyre':[0,1,4],'julius-caesar':[0,1,2],'odyssey':[0,1,2,3,4]};const list=(selection[book.id]||[0,1,2]).map(i=>({...book.characters[i]})).filter(c=>c.aliases);return list.map((c,i)=>({...c,introRole:['the-prince','meditations'].includes(book.id)?(i===0?'Author':'Key figure'):(i===0||(book.id==='frankenstein'&&i===1)||(book.id==='pride-and-prejudice'&&i===1)?'Protagonist':'Supporting character')}));}
function scrollHint(){slipHint();const b=$('intro-body');const more=b.scrollHeight-b.clientHeight-b.scrollTop>10;b.classList.toggle('more-below',more);$('intro-more').hidden=!more||!bookDestination().tour||document.querySelector('.intro-footer').parentElement===b;}
$('intro-more').onclick=()=>{const b=$('intro-body');b.scrollBy({top:b.clientHeight*.8,behavior:reduced.matches?'auto':'smooth'});};
$('intro-body').addEventListener('scroll',scrollHint,{passive:true});
// The author flap scrolls inside a short page, Continue pinned at its foot: its last line fades while there is more below (the edition picker), as the introduction's does (QA 18 Nov 2026).
function slipHint(){const s=$('slip-content');s.classList.toggle('more-below',s.scrollHeight-s.clientHeight-s.scrollTop>10);}
$('slip-content').addEventListener('scroll',slipHint,{passive:true});new MutationObserver(()=>requestAnimationFrame(slipHint)).observe($('slip-content'),{childList:true,subtree:true});addEventListener('resize',slipHint);
let readerTheme='book';try{readerTheme=localStorage.getItem('tinct-library-2-reader-theme')||'book';}catch{} 
function applyReaderTheme(){ $('book-overlay').classList.toggle('reader-dark',readerTheme==='dark');[...$('reader-theme').options].forEach(o=>o.selected=o.value===readerTheme); }
function renderReader(){const excerpt=activeBook.excerpts[choices().main]||activeBook.excerpts['original-en'];$('reader-title').textContent=activeBook.title;$('reader-author').textContent=activeBook.author;$('reader-chapter').textContent=excerpt.title;$('reader-text').replaceChildren();appendParagraphs($('reader-text'),excerpt.paragraphs);$('reader-content').scrollTop=0;}
function animateReader(to){if(readerAnimation)cancelAnimationFrame(readerAnimation);const from=readerProgress,start=performance.now();return new Promise(resolve=>{function frame(now){const t=reduced.matches?1:clamp((now-start)/1100,0,1);readerProgress=mix(from,to,t);reading=readerProgress>0;drawBook(1);if(t<1)readerAnimation=requestAnimationFrame(frame);else{readerAnimation=null;reading=to===1;(to?$('reader-back'):$('begin-reading')).focus({preventScroll:true});resolve();}}readerAnimation=requestAnimationFrame(frame);});}
$('reader-back').onclick=()=>{currentTab='preface';renderIntro();animateReader(0);};
$('reader-theme').onchange=()=>{readerTheme=$('reader-theme').value;applyReaderTheme();try{localStorage.setItem('tinct-library-2-reader-theme',readerTheme);}catch{}};applyReaderTheme();


let introGesture=null;
const interactive='button,a,input,select,summary,textarea';
function navigateIntro(direction){if(!activeBook||bookProgress!==1||bookAnim||tourAnimation||readerAnimation||mode!=='minimized')return;const compact=bookDestination().tour;if(compact&&tourProgress===0){if(direction>0)$('slip-next').click();return;}if(reading){const body=$('reader-content');if(direction<0&&body.scrollTop<4){$('reader-back').click();}else body.scrollBy({top:direction*body.clientHeight*.8,behavior:reduced.matches?'instant':'smooth'});return;}const tabs=['preface','characters','edition'],index=tabs.indexOf(currentTab),body=$('intro-body');if(direction>0&&body.scrollTop+body.clientHeight<body.scrollHeight-4){body.scrollBy({top:body.clientHeight*.8,behavior:reduced.matches?'auto':'smooth'});return;}if(direction<0&&body.scrollTop>4){body.scrollBy({top:-body.clientHeight*.8,behavior:reduced.matches?'auto':'smooth'});return;}if(index===0&&direction<0){if(compact)animateTour(0);return;}if(index===2&&direction>0){$('begin-reading').click();return;}currentTab=tabs[index+direction];renderIntro();}
$('book-overlay').addEventListener('pointerdown',e=>{if(!bookDestination().tour||e.target.closest(interactive))return;introGesture={x:e.clientX,y:e.clientY};});
$('book-overlay').addEventListener('pointerup',e=>{const g=introGesture;introGesture=null;if(!g||e.target.closest(interactive)||window.getSelection()?.toString())return;const dx=e.clientX-g.x,dy=e.clientY-g.y;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.5)navigateIntro(dx<0?1:-1);else if(Math.hypot(dx,dy)<8){if(e.clientX<innerWidth*.18)navigateIntro(-1);else if(e.clientX>innerWidth*.82)navigateIntro(1);}});
$('book-overlay').addEventListener('pointercancel',()=>introGesture=null);
// One persistent particle sphere follows a single interpolated position. There
// is no second orb to cross-fade, and chat never lays it over its controls.
let mode='minimized',orbMotion=null,drag=null;
// Minimized, the librarian is "tucked" (A · Tuck): the dotted orb alone, floating
// just inside the left or right wall (no capsule or chat icon since 2026-10-08).
// The button is the orb's pointer target. It docks on the sides only and
// slides along them; `dock` is where it rests, kept for the whole visit.
// The right wall is the layout viewport's edge (inside the scrollbar gutter); measured once per size.
let wallWidth=0;const wallW=()=>wallWidth||(wallWidth=document.documentElement.clientWidth||innerWidth);
// While the page scrolls the docked orb shrinks to TUCK.scrollDock, and grows
// back TUCK.scrollIdle ms after the last scroll event.
let scrolling=false,scrollTimer=0;const dockSize=()=>scrolling?TUCK.scrollDock:TUCK.dock;
addEventListener('scroll',()=>{clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>{scrolling=false;if(isTucked())runTuck();},TUCK.scrollIdle);if(!scrolling){scrolling=true;if(isTucked())runTuck();}},{passive:true});
let dock={side:'right',y:tuckRestY(innerHeight*.43+26,innerHeight)},orbPosition={x:0,y:0,size:52};
let tuck=tuckAt(dock.side,dock.y,wallW(),dockSize()),tuckFrame=0,tuckLast=0;
function placeOrb(p){orbPosition={...p};const b=$('librarian');b.style.width=p.size+'px';b.style.height=p.size+'px';b.style.transform=`translate3d(${p.x}px,${p.y}px,0)`;if(reduced.matches)drawOrb(0);}
const isTucked=()=>mode==='minimized'&&$('librarian').classList.contains('tuck');
// The orb steps aside wherever an open panel would put it over the panel's text and
// controls: the search results and their Add buttons, and the book's tour slip,
// introduction and reader (phone widths; on desktop they stop short of the wall). It fades
// out, takes no pointer or focus, and is back when the panel closes. Reduced motion /
// e-ink: no fade (styles.css). The scroll shrink elsewhere is unchanged.
const visible=e=>!!e&&!e.hidden&&e.getClientRects().length>0&&(e.checkVisibility?e.checkVisibility({opacityProperty:true,visibilityProperty:true}):true);
function coveringPanels(){const list=[];if(searchOpen)list.push($('search-panel').querySelector('.search-content'));if(activeBook&&$('book-overlay')&&!$('book-overlay').hidden)list.push($('book-slip'),$('intro'),$('reader'));return list.filter(visible).map(e=>e.getBoundingClientRect());}
function syncLibrarianAway(){const away=coveringPanels().some(r=>tuckCovers(dock.side,wallW(),r));const root=document.documentElement;if(root.classList.contains('librarian-away')===away)return;root.classList.toggle('librarian-away',away);const b=$('librarian');if(away){b.setAttribute('aria-hidden','true');b.tabIndex=-1;}else{b.removeAttribute('aria-hidden');b.tabIndex=mode==='minimized'?0:-1;}}
// Checked when the book's animations come to rest (drawBook at 0 or 1), once per frame at most.
let awayFrame=0;function scheduleLibrarianAway(){if(!awayFrame)awayFrame=requestAnimationFrame(()=>{awayFrame=0;syncLibrarianAway();});}
// The dots fill ORB_DOTS of the disc behind them (styles.css: the scrolled top bar's glass).
const ORB_DOTS=.84;
function renderTuck(){const s=tuckShape(tuck,wallW()),b=$('librarian'),k=s.orb.size/TUCK.free.w*ORB_DOTS;b.style.width=s.hit.w+'px';b.style.height=s.hit.h+'px';b.style.transform=`translate3d(${s.hit.x}px,${s.hit.y}px,0)`;b.style.setProperty('--orb-sx',(k*s.orb.sx).toFixed(3));b.style.setProperty('--orb-sy',(k*s.orb.sy).toFixed(3));b.style.setProperty('--disc-w',(s.orb.size*s.orb.sx).toFixed(2)+'px');b.style.setProperty('--disc-h',(s.orb.size*s.orb.sy).toFixed(2)+'px');b.dataset.edge=tuck.attached?tuck.side:'none';if(reduced.matches)drawOrb(0);}
// Fixed 60 Hz steps, so the springs feel the same on 120 Hz screens.
function tuckTick(now){tuckFrame=0;if(!isTucked())return;const held=drag?.active&&drag.moved?{x:drag.p.x-drag.off.x,y:drag.p.y-drag.off.y}:null;const steps=reduced.matches?1:clamp(Math.round((now-tuckLast)/16.7),1,4);tuckLast=now;for(let i=0;i<steps;i++)tuck=tuckStep(tuck,{W:wallW(),H:innerHeight,drag:held,restY:dock.y,reduced:reduced.matches,dock:dockSize()});if(!held&&tuckSettled(tuck,wallW(),dock.y,dockSize()))tuck=tuckAt(tuck.side,dock.y,wallW(),dockSize());else if(held||!reduced.matches)tuckFrame=requestAnimationFrame(tuckTick);if(!held&&tuck.attached)dock.side=tuck.side;renderTuck();}
function runTuck(){if(!tuckFrame){tuckLast=performance.now()-16.7;tuckFrame=requestAnimationFrame(tuckTick);}}
function stopTuck(){cancelAnimationFrame(tuckFrame);tuckFrame=0;}
// Put it back at rest without motion (first paint, layout and resize).
function snapTuck(){if(!isTucked()||drag?.active)return;stopTuck();tuck=tuckAt(dock.side,dock.y,wallW(),dockSize());renderTuck();}
// The orb leaves the panel as a free dot beside its wall, then the springs draw
// it in, so it re-attaches with the same squash as a hand release.
function tuckReturnTarget(){const r=TUCK.free.w/2,cx=dock.side==="right"?wallW()-r-36:r+36;return {x:cx-r,y:dock.y-r,size:TUCK.free.w};}
function enterTuck(){const b=$('librarian'),r=orbPosition.size/2,cx=orbPosition.x+r,inward=dock.side==='right'?3:-3;b.classList.add('tuck');tuck={...tuckAt(dock.side,dock.y,wallW(),dockSize()),attached:false,x:cx,y:orbPosition.y+r,w:TUCK.free.w,h:TUCK.free.h,ar:0,vx:inward};tuck.ay=tuck.y;renderTuck();runTuck();}
function moveOrbTo(t){if(t)moveOrb(t);}
function placeOrbAt(t){if(t)placeOrb(t);}
function orbTarget(){const host=$(`librarian-${mode}`)?.querySelector('.orb-space');if(!host)return null;const space=host.getBoundingClientRect();const size=Math.min(space.height,space.width,240);return {x:space.x+(space.width-size)/2,y:space.y+(space.height-size)/2,size};}
function moveOrb(target,done){if(orbMotion)cancelAnimationFrame(orbMotion);const from={...orbPosition},start=performance.now();function frame(now){const t=reduced.matches?1:clamp((now-start)/450,0,1);placeOrb(orbFrame(from,target,t));if(t<1)orbMotion=requestAnimationFrame(frame);else{orbMotion=null;done?.();}}orbMotion=requestAnimationFrame(frame);}
function updateLibrarianContext(){$('librarian-question').textContent=activeBook?'Can I help you prepare your reading of the book?':'Want help finding a book?';}
let panelLastRect={x:20,y:80};
function setMode(next){const previous=mode;if(previous!=='minimized'){const r=$('librarian-panel').getBoundingClientRect();panelLastRect={x:r.x,y:r.y};}mode=next;$('librarian-welcome').hidden=next!=='welcome';$('librarian-live').hidden=next!=='chat'&&next!=='talk';$('librarian-panel').hidden=next==='minimized';$('librarian').hidden=!LIBRARIAN||next==='chat'||next==='talk';$('librarian').tabIndex=next==='minimized'?0:-1;const b=$('librarian');if(next!=='minimized'){if(b.classList.contains('tuck')){stopTuck();drag=null;const s=Math.min(tuck.w,tuck.h);b.classList.remove('tuck');placeOrb({x:tuck.x-s/2,y:tuck.y-s/2,size:s});}b.classList.remove('returning');b.classList.add('expanded');b.dataset.edge='none';}syncLock();if(next==='minimized'&&!b.classList.contains('tuck')){b.classList.add('returning');b.dataset.edge='none';const finish=()=>{b.classList.remove('expanded','returning');enterTuck();};if(previous==='chat'||previous==='talk'){placeOrb({x:clamp(panelLastRect.x+24,0,innerWidth-52),y:clamp(panelLastRect.y+65,0,innerHeight-52),size:52});}moveOrb(tuckReturnTarget(),finish);}else if(next==='welcome'){requestAnimationFrame(()=>moveOrbTo(orbTarget()));}updateLibrarianContext();}
let assistant=null,assistantLoading=null;
const ASSISTANT_MODULE='/lab/library-2-assistant.js?v=20261014talkwake';
// Fetch the librarian's code while the page is idle, so Chat and Talk open without that wait.
if(LIBRARIAN)setTimeout(()=>(window.requestIdleCallback||setTimeout)(()=>import(ASSISTANT_MODULE).catch(()=>{}),{timeout:3000}),3000);
async function loadAssistant(){
 if(assistant)return assistant;
 if(assistantLoading)return assistantLoading;
 $('talk').disabled=$('chat').disabled=true;$('librarian-loading').textContent='Connecting to your librarian…';
 assistantLoading=import(ASSISTANT_MODULE).then(()=>window.__tinctLibraryTwoAssistant.mount($('librarian-live'),{
  onClose:()=>{setMode('minimized');$('librarian').focus({preventScroll:true});},
  getBookId:()=>activeBook?.id||null,
  getShelf:()=>{const t=window.__library2Reading;const reading=(t?.reading||[]).filter(b=>!b.own&&!String(b.bookId).startsWith('userbook-')).map(b=>b.bookId),finished=(t?.finished||[]).map(b=>b.bookId);return{reading,finished,saved:[...savedBooks].filter(id=>!reading.includes(id)&&!finished.includes(id))};},
  returnTo:location.pathname+location.search,
  openBook:async id=>{
   const book=books.find(b=>b.id===id);if(!book)return;
   if(activeBook?.id===id)return;
   if(activeBook)await closeBook();
   const canvas=all('canvas[data-book]').find(c=>c.dataset.book===id&&c.getClientRects().length)||$('hero-book').querySelector('canvas');
   await openBook(book,canvas);
  }
 })).then(api=>{assistant=api;$('librarian-loading').textContent='';return api;}).catch(()=>{
  $('librarian-loading').textContent='The librarian could not connect. Tap Talk or Chat to try again.';assistantLoading=null;return null;
 }).finally(()=>{$('talk').disabled=$('chat').disabled=false;});
 return assistantLoading;
}
function openLibrarian(){if(!LIBRARIAN)return;setMode('welcome');$('minimize').focus({preventScroll:true});void loadAssistant();}
function minimize(){if(assistant&&(mode==='talk'||mode==='chat'))assistant.close();else{setMode('minimized');$('librarian').focus({preventScroll:true});}}
$('minimize').onclick=minimize;
$('librarian').onclick=e=>{if(drag?.moved){drag=null;e.preventDefault();return;}if(mode==='minimized')openLibrarian();};
// A tap opens the librarian; a drag pulls it off its wall. Pointer capture keeps
// the move events coming while the shape trails the finger.
$('librarian').onpointerdown=e=>{if(!isTucked())return;drag={p0:{x:e.clientX,y:e.clientY},p:{x:e.clientX,y:e.clientY},off:{x:e.clientX-tuck.x,y:e.clientY-tuck.y},moved:false,active:true};$('librarian').setPointerCapture(e.pointerId);};
$('librarian').onpointermove=e=>{if(!drag?.active)return;drag.p={x:e.clientX,y:e.clientY};if(!drag.moved&&Math.hypot(drag.p.x-drag.p0.x,drag.p.y-drag.p0.y)>5){drag.moved=true;movedLibrarian=true;}if(drag.moved)runTuck();};
function releaseTuck(cancel){if(!drag)return;drag.active=false;if(!drag.moved&&!cancel){drag=null;return;}if(cancel)drag=null;tuck=tuckRelease(tuck,wallW());dock={side:tuck.side,y:tuckRestY(tuck.y,innerHeight)};runTuck();}
$('librarian').onpointerup=()=>releaseTuck(false);
$('librarian').onpointercancel=()=>releaseTuck(true);
// Up and down slide it along its wall; left and right send it across to the other wall.
$('librarian').onkeydown=e=>{if(!isTucked()||!e.key.startsWith('Arrow'))return;e.preventDefault();const step=e.shiftKey?40:10;movedLibrarian=true;if(e.key==='ArrowUp'||e.key==='ArrowDown')dock.y=tuckRestY(dock.y+(e.key==='ArrowDown'?step:-step),innerHeight);else{const side=e.key==='ArrowLeft'?'left':'right';if(side!==tuck.side){dock.side=side;tuck={...tuck,side,attached:false};}}runTuck();};
function startAssistant(next){
 if(!assistant){void loadAssistant();return;}
 setMode(next);assistant.open(next);
}
$('talk').onclick=()=>startAssistant('talk');
$('chat').onclick=()=>startAssistant('chat');
// Focus stays inside the panel even though the production UI is shadow-scoped.
$('librarian-live').addEventListener('keydown',e=>{
 if(e.key!=='Tab')return;
 const shadow=$('librarian-live').shadowRoot;
 const controls=[...shadow.querySelectorAll('button:not([disabled]),a[href],input:not([disabled])')].filter(e=>e.getClientRects().length);
 const i=controls.indexOf(shadow.activeElement);
 if((e.shiftKey&&i===0)||(!e.shiftKey&&i===controls.length-1)){e.preventDefault();$('minimize').focus();}
 e.stopPropagation();
});
$('minimize').addEventListener('keydown',e=>{
 if(e.key!=='Tab'||(mode!=='chat'&&mode!=='talk'))return;
 const controls=[...($('librarian-live').shadowRoot?.querySelectorAll('button:not([disabled]),a[href],input:not([disabled])')||[])].filter(e=>e.getClientRects().length);
 if(controls.length){e.preventDefault();e.stopPropagation();(e.shiftKey?controls.at(-1):controls[0]).focus();}
});
addEventListener('pagehide',()=>assistant?.close());
const dots=Array.from({length:520},(_,i)=>{const y=1-(i+.5)/520*2,r=Math.sqrt(1-y*y),a=i*2.3999632297;return [Math.cos(a)*r,y,Math.sin(a)*r];});
// The orb's 520 dots turn and are drawn back to front. Their places and order live in typed arrays
// kept from frame to frame (the order hardly changes between two frames, so an insertion sort
// settles it in one pass); the drawing calls are the same, so the pixels are too.
const dotCount=dots.length,dotY=Float64Array.from(dots,d=>d[1]),dotX0=Float64Array.from(dots,d=>d[0]),dotZ0=Float64Array.from(dots,d=>d[2]),dotXX=new Float64Array(dotCount),dotZZ=new Float64Array(dotCount),dotOrder=Uint16Array.from(dots,(_,i)=>i);
function drawOrb(time){orbDrawnAt=time;const c=$('orb'),size=c.clientWidth,dpr=Math.min(devicePixelRatio||1,2);const pixels=Math.round(size*dpr);if(c.width!==pixels){c.width=pixels;c.height=pixels;}const ctx=c.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,size,size);const a=reduced.matches?.4:time*.00012,ca=Math.cos(a),sa=Math.sin(a);for(let i=0;i<dotCount;i++){const x=dotX0[i],z=dotZ0[i];dotXX[i]=x*ca+z*sa;dotZZ[i]=z*ca-x*sa;}
 // Back to front; equal depths keep the dots' own order (Array.prototype.sort is stable).
 for(let k=1;k<dotCount;k++){const i=dotOrder[k],z=dotZZ[i];let j=k-1;while(j>=0){const o=dotOrder[j],d=dotZZ[o]-z;if(d>0||(d===0&&o>i)){dotOrder[j+1]=o;j--;}else break;}dotOrder[j+1]=i;}
 const half=size/2,dot=Math.max(.48,size*.0052);for(let k=0;k<dotCount;k++){const i=dotOrder[k],x=dotXX[i],y=dotY[i],z=dotZZ[i];const perspective=1/(1.8-z*.22);ctx.fillStyle=`rgba(236,237,222,${.2+(z+1)*.34})`;ctx.beginPath();ctx.arc(half+x*size*.76*perspective,half+y*size*.76*perspective,dot*(1+z*.27),0,Math.PI*2);ctx.fill();}}
let lastFrame=0,ambientFrame=0;
function ambient(now){
 ambientFrame=0;
 if(document.hidden||sceneHeld)return;
 const heroBottom=$('hero').getBoundingClientRect().bottom,scene=$('scene');
 // A screen below the hero the scene's canvas gives its pixels back (780×1742 on a phone, 2026-10-21);
 // it is painted again half a screen before the hero returns, so it is never seen empty.
 if(!reduced.matches){if(heroBottom<-innerHeight){if(scene.width){scene.width=0;scene.height=0;}}else if(!scene.width&&heroBottom>-innerHeight/2)drawScene(now);}
 if(reduced.matches||sceneFrom||!inputWaiting(now)){
  // The room and the orb each draw about 30 times a second, taking turns when both are due, so
  // a frame carries the larger of the two pieces of work rather than both.
  const held=lifeHeld(now),orbDue=!$('librarian').hidden&&(!held||mode!=='minimized')&&(now-orbDrawnAt>32||reduced.matches),painted=scenePaints;
  if((now-lastFrame>32||reduced.matches)&&(reduced.matches||!orbDue||lastFrame<=orbDrawnAt)){lastFrame=now;if(heroBottom>0){const key=held?sceneKey():null;if(!held||key!==heldSceneKey){heldSceneKey=key;drawScene(now);}}}
  if((scenePaints===painted||reduced.matches)&&(now-orbDrawnAt>32||reduced.matches)&&!$('librarian').hidden&&(!held||mode!=='minimized'))drawOrb(now);
 }
 if(!reduced.matches)ambientFrame=requestAnimationFrame(ambient);
}
// The room's life (flames, rain, the orb's turn) is the one thing the library draws on every frame,
// and on a phone it took the main thread from everything else: a tap waited for the frame being
// painted, and a returning reader's desk waited for the frames between its reads (2026-10-21,
// scripts/check-library-speed.mjs: at rest 95% busy on a throttled phone, the cold desk 6.3 s with it
// and 2.9 s without). It holds still, its last frame shown, while the page is still arriving (until
// the library is ready and idle, at most 4 s), and while the room cannot be seen: under search (96% opaque), My shelf (the room is hidden), the
// librarian on a phone (86% opaque, blurred) and the fade into the reader. Under the menu and an open
// book the room shows through, so it keeps moving there. Anything else that changes the picture (a
// scene arriving or crossfading, the canvas size, the featured book, its place and cover) still draws at once.
let lifeStarted=reduced.matches,heldSceneKey=null;
// A touch, click or key gives the next frames to its answer: the room skips its frames for 100 ms after
// one (positions follow the clock, so it simply moves on), and while the browser reports input waiting.
let inputAt=-Infinity;for(const type of ['pointerdown','keydown'])addEventListener(type,()=>{inputAt=performance.now();},{capture:true,passive:true});
function inputWaiting(now){try{if(navigator.scheduling?.isInputPending?.())return true;}catch{}return now-inputAt<100;}
function heroCovered(){return searchOpen||collectionChoice!=='home'||openingReader||leaving||document.body.classList.contains('leaving')||(innerWidth<700&&mode!=='minimized');}
function lifeHeld(now){return !reduced.matches&&!sceneFrom&&(!lifeStarted||heroCovered());}
function sceneKey(){const c=$('scene'),r=$('hero-book').getBoundingClientRect();return [sceneTo,c.clientWidth,c.clientHeight,c.width,Object.keys(images).length,document.documentElement.className,Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height),featured.id,textures.has(featured.id),textureWidths.get(featured.id),sourceCanvas?.parentElement?.id||''].join('|');}
{const since=performance.now();const startLife=()=>{lifeStarted=true;};const waitForLife=()=>{const c=document.documentElement.classList;if((c.contains('library-ready')&&!c.contains('returning-pending')&&!c.contains('returning-scene-pending'))||performance.now()-since>4000){(window.requestIdleCallback||setTimeout)(startLife,{timeout:800});return;}setTimeout(waitForLife,150);};if(!lifeStarted)waitForLife();}
function refreshAmbient(){cancelAnimationFrame(ambientFrame);ambientFrame=requestAnimationFrame(ambient);}
addEventListener('tinct:display-profile',refreshAmbient);
motionPreference.addEventListener('change',refreshAmbient);
document.addEventListener('visibilitychange',refreshAmbient);
snapTuck();refreshAmbient();
let movedLibrarian=false;
// Phone landing height is frozen per width so collapsing browser bars do not shift the hero.
// iPhone browsers float the bottom toolbar over the page; cover tops start at its top edge.
// On the reading table the librarian rests level with the middle of the books: the row
// stands --bh tall on the stage, lifted 5% of --bh off its floor (styles.css .rt-row).
function tableBooksMidY(){const table=document.querySelector('.reading-table:not([hidden])'),stage=table?.querySelector('.rt-stage'),bh=parseFloat(table?.style.getPropertyValue('--bh'));if(!stage||!bh)return null;const r=stage.getBoundingClientRect();return r.height?r.bottom+scrollY-bh*.55:null;}
function fitHero(){window.__library2Layout();const b=conjecture&&document.querySelector('.conj-big')||$('hero-book');if(!movedLibrarian&&mode==='minimized'&&!activeBook){const r=b.getBoundingClientRect();const y=document.documentElement.classList.contains('returning')?tableBooksMidY()??innerHeight*.68+26:r.top+scrollY+r.height/2;dock={side:'right',y:tuckRestY(y,innerHeight)};snapTuck();}}
if(typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(fitHero);observer.observe(document.querySelector('.hero-copy'));observer.observe($('hero'));}fitHero();
// The reading table's stage settled after fitHero last ran (its title refit, a recap arrived): the docked librarian follows the books.
{let tableFitFrame=0;addEventListener('library2:table-fit',()=>{cancelAnimationFrame(tableFitFrame);tableFitFrame=requestAnimationFrame(fitHero);});}
addEventListener('resize',()=>{wallWidth=0;fitHero();syncLibrarianAway();dock.y=tuckRestY(dock.y,innerHeight);if(mode==='minimized')snapTuck();else if(mode==='welcome')requestAnimationFrame(()=>moveOrbTo(orbTarget()));if(activeBook){if(bookProgress===1)drawBook(1);else{sourceRect=rectOf(sourceCanvas);drawBook(bookProgress);}}drawScene(performance.now());});
addEventListener('keydown',e=>{if(e.defaultPrevented||document.documentElement.dataset.tinctCommandsOpen==='true')return;if(e.key==='Tab')document.documentElement.classList.add('keyboard-nav');if(e.key==='Escape'){if(mode!=='minimized')minimize();else if(activeBook){if(reading)$('reader-back').click();else closeBook();}else if(searchOpen)setSearch(false);else if(menuOpen)setMenu(false);}if(e.key==='Tab'){const modal=mode!=='minimized'?$('librarian-panel'):activeBook&&bookProgress===1?(destination(innerWidth,innerHeight).tour&&tourProgress===0?$('book-overlay'):reading?$('reader'):$('intro')):searchOpen?$('search-panel'):menuOpen?$('library-menu'):null;if(!modal)return;const items=[...modal.querySelectorAll('button,input,select,[tabindex="0"]')].filter(x=>!x.hidden&&!x.disabled&&!x.closest('[aria-hidden="true"]')&&x.getClientRects().length);if(!items.length)return;const i=items.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();items.at(-1).focus();}else if(!e.shiftKey&&i===items.length-1){e.preventDefault();items[0].focus();}}});
addEventListener('pointerdown',()=>document.documentElement.classList.remove('keyboard-nav'),true);
function fitKeyboard(){const viewport=window.visualViewport;document.documentElement.classList.toggle('vv-keyboard',!!viewport&&innerHeight-viewport.height>120);document.documentElement.style.setProperty('--visual-height',(viewport?.height||innerHeight)+'px');document.documentElement.style.setProperty('--visual-top',(viewport?.offsetTop||0)+'px');}
// Safari pans the visual viewport after the keyboard resize. Follow that scroll
// as well, keeping the header, conversation and composer in the visible area.
let viewportFrame;function syncViewport(){cancelAnimationFrame(viewportFrame);viewportFrame=requestAnimationFrame(()=>{fitKeyboard();if(activeBook&&bookProgress===1)drawBook(1);});}
window.visualViewport?.addEventListener('resize',syncViewport);window.visualViewport?.addEventListener('scroll',syncViewport);$('librarian-panel').addEventListener('focusin',syncViewport);fitKeyboard();
// The desktop panel moves independently of the minimized docking point.
const panel=$('librarian-panel'),handle=$('panel-handle'),grip=$('panel-resize');
panel.append(grip);grip.hidden=false;let panelRect=null,panelGesture=null;
function applyPanel(rect){panelRect=panelBounds(rect,innerWidth,innerHeight);if(innerWidth<700||innerHeight<500){for(const k of ['left','top','width','height','right','bottom'])panel.style[k]='';return;}Object.assign(panel.style,{left:panelRect.x+'px',top:panelRect.y+'px',width:panelRect.w+'px',height:panelRect.h+'px',right:'auto',bottom:'auto'});if(mode==='welcome'){if(orbMotion)cancelAnimationFrame(orbMotion);placeOrbAt(orbTarget());}}
function beginPanel(e,resize){if(innerWidth<700||innerHeight<500||(!resize&&e.target.closest('button')))return;const r=panel.getBoundingClientRect();panelGesture={x:e.clientX,y:e.clientY,rect:{x:r.x,y:r.y,w:r.width,h:r.height},resize};e.currentTarget.setPointerCapture(e.pointerId);e.preventDefault();}
for(const [element,resize] of [[handle,false],[grip,true]]){element.onpointerdown=e=>beginPanel(e,resize);element.onpointermove=e=>{if(!panelGesture)return;const g=panelGesture,dx=e.clientX-g.x,dy=e.clientY-g.y;applyPanel(g.resize?{...g.rect,w:g.rect.w+dx,h:g.rect.h+dy}:{...g.rect,x:g.rect.x+dx,y:g.rect.y+dy});};element.onpointerup=element.onpointercancel=()=>panelGesture=null;element.onkeydown=e=>{if(!e.key.startsWith('Arrow')||innerWidth<700)return;e.preventDefault();const r=panel.getBoundingClientRect(),dx=e.key==='ArrowRight'?12:e.key==='ArrowLeft'?-12:0,dy=e.key==='ArrowDown'?12:e.key==='ArrowUp'?-12:0;applyPanel({x:r.x+(resize?0:dx),y:r.y+(resize?0:dy),w:r.width+(resize?dx:0),h:r.height+(resize?dy:0)});};}
addEventListener('resize',()=>{if(panelRect)applyPanel(panelRect);});


// Library navigation uses the same forms and eras as the main catalogue.
let collectionChoice='home';let libraryHouses=[];
function persistSaved(){const n=shelfBookCount({saved:savedBooks,...window.__library2Reading,uploads:addEnabled()?ownShelf||[]:[],catalogue:books});$('saved-count').textContent=n?String(n):'';}
function receiveSaved(ids){const merged=new Set(ids);for(const [id,p] of pendingSaves)p.saved?merged.add(id):merged.delete(id);ids=[...merged];savedBooks=new Set(ids);savedReady=true;persistSaved();updateSaveButton();all('.save-toggle').forEach(paintSaveToggle);dispatchEvent(new CustomEvent('library2:saved',{detail:ids}));}
function updateSaveButton(){if(!activeBook)return;$('save-book').textContent=savedBooks.has(activeBook.id)?'✓ On your shelf':'＋ Add to shelf';$('save-book').setAttribute('aria-pressed',String(savedBooks.has(activeBook.id)));}
async function toggleSaved(id){
 const change={saved:!savedBooks.has(id)};pendingSaves.set(id,change);receiveSaved([...savedBooks]);
 try{const api=await readingApi();const result=await api.setSavedBook(id,change.saved);if(pendingSaves.get(id)===change)pendingSaves.delete(id);receiveSaved(result.ids);if(!result.synced)notice('Saved on this device. Your shelf will sync when you reconnect.');if(collectionChoice==='saved'&&!activeBook)renderCollection();}
 catch{if(pendingSaves.get(id)===change){pendingSaves.delete(id);change.saved?savedBooks.delete(id):savedBooks.add(id);receiveSaved([...savedBooks]);}notice('Your shelf could not be saved. Please try again.');}
}
function paintSaveToggle(t){if(t.dataset.shelfRemove==='true'){t.textContent='×';t.classList.remove('on');t.removeAttribute('aria-pressed');t.setAttribute('aria-label','Remove from My shelf: '+t.dataset.title);return;}const on=savedBooks.has(t.dataset.book);t.textContent=on?'✓':'+';t.classList.toggle('on',on);t.setAttribute('aria-pressed',String(on));t.setAttribute('aria-label',`${on?'Remove from To read':'Add to shelf'}: ${t.dataset.title}`);}
addEventListener('library2:remove-saved',e=>{if(savedBooks.has(e.detail))toggleSaved(e.detail);});
$('save-book').onclick=()=>toggleSaved(activeBook.id);
function setMenu(open){if(open){persistSaved();if(addEnabled())void loadOwnShelf();}menuOpen=open;$('library-menu').hidden=!open;$('menu-toggle').setAttribute('aria-expanded',String(open));syncLock();(open?$('menu-close'):$('menu-toggle')).focus({preventScroll:true});}
$('menu-toggle').onclick=()=>setMenu(!menuOpen);$('menu-close').onclick=()=>setMenu(false);$('library-menu').onclick=e=>{if(e.target===$('library-menu'))setMenu(false);};
// Views that cover the library (a category, Image credits, a book's introduction) own a history entry, so the phone's Back closes them instead of leaving Tinct.
let layerFromPop=false;
function pushLayer(kind){if(layerFromPop)return;const top=history.state?.libraryLayer;if(top===kind&&kind==='collection')return;try{history.pushState({libraryLayer:kind},'');}catch{}}
function dropLayer(kind){if(layerFromPop||history.state?.libraryLayer!==kind)return;layerSkipPop=true;history.back();}
let layerSkipPop=false;
addEventListener('popstate',event=>{if(readerHost?.pop(event))return;if(event.state?.tinctReader){location.reload();return;}if(layerSkipPop){layerSkipPop=false;return;}layerFromPop=true;try{if(activeBook){if(reading)$('reader-back').click();closeBook();}else if(collectionChoice!=='home')selectCollection('home');}finally{layerFromPop=false;}});
function selectCollection(value){closeShelfMenus();const fromHome=collectionChoice==='home';const shelfView=value==='saved'&&new URLSearchParams(location.search).get('view')==='shelf';if(value!=='home'&&fromHome&&!shelfView)pushLayer('collection');else if(value==='home'&&!fromHome)dropLayer('collection');collectionChoice=value;setMenu(false);$('library').hidden=value!=='home';$('collection').hidden=value==='home';document.querySelector('#header .brand').hidden=value!=='home';$('collection-back').hidden=value==='home';if(value==='saved'&&new URLSearchParams(location.search).get('view')==='shelf'){collectionChoice='home';$('library').hidden=false;$('collection').hidden=true;document.querySelector('#header .brand').hidden=false;$('collection-back').hidden=true;bookshelf.show();return;}if(value!=='home')renderCollection();else dispatchEvent(new Event('library2:interactive'));(value==='home'?$('menu-toggle'):$('collection-back')).focus({preventScroll:true});scrollTo({top:window.__library2Bleed?.rest||0,behavior:'instant'});}
// My shelf: what you are reading, what you want to read, and what you have finished.
// Remove from shelf (Anders, 2026-10-20; was "Remove from my books"): confirmed in the page, then off My shelf, the
// reading table and Continue, from every group (Finished too). Its place, highlights and
// notes are kept: the shelf's own tombstone (libraryTwoSaved.ts), so adding it again brings them back.
async function removeFromMyShelf(id,{title='',from=null}={}){
 if(!await confirmDeleteUpload({title:title||bookById(id)?.title||''},{from,own:false}))return;
 const leave=leaveShelf(['reading:'+id,'want:'+id,'finished:'+id]);
 try{
  const api=await readingApi();
  // Off My shelf, with the desk's fast-paint snapshot (so a refresh cannot paint it back), for every kind of book.
  const [result]=await Promise.all([api.removeFromShelf?api.removeFromShelf(id):api.setSavedBook(id,false),leave.faded]);
  leave.done();
  receiveSaved(result.ids);
  dropFromReading(id);
  renderMyBooks();
  if(!result.synced)notice('Removed on this device. Your shelf will sync when you reconnect.');
 }catch{leave.cancel();notice('Your shelf could not be saved. Please try again.');}
}
/**
 * Currently reading's Read later and (an own book's) Remove from Currently reading (Anders,
 * 2026-10-21): off the reading row with the desk's own hide (hideFromReadingNow), the place,
 * highlights and notes kept. Read later lists the book under Saved for later; an own book removed
 * from Currently reading stays under My private uploads only.
 */
async function offCurrentlyReading(id,{own=null,later=true}={}){
 const leave=leaveShelf([own?'own-reading:'+own.key:'reading:'+id]);
 try{
  const api=await readingApi();
  await Promise.all([api.hideFromReadingNow(id,{saved:later}),leave.faded]);
  leave.done();
  if(!own)receiveSaved([...savedBooks,id]);
  dropFromReading(id);
  if(own){const at=Date.now();refreshOwnShelf(list=>list.map(b=>b.key===own.key?{...b,readingAt:null,savedAt:later?at:null}:b));}else renderMyBooks();
 }catch{leave.cancel();notice('Your shelf could not be saved. Please try again.');}
}
/** A Tinct book's ••• on My shelf: Read later under Currently reading, then Remove from shelf. */
function tinctShelfMenu(id,title,reading){
 const remove={label:shelfAction(false).item,onChoose:from=>void removeFromMyShelf(id,{title,from})};
 return shelfMenu(title,{items:reading?[{label:READ_LATER,onChoose:()=>void offCurrentlyReading(id)},remove]:[remove]});
}
let ownShelf=null,ownShelfLoading=null;
/** Forget the listed own books (their covers, places and membership changed) and list them again. */
function refreshOwnShelf(change){if(ownShelf&&change)ownShelf=change(ownShelf);ownShelfLoading=null;if(collectionChoice==='saved')renderMyBooks();void loadOwnShelf();}
/** Drop a book from the desk's lists here and tell the desk (bookshelf.js reloads the account's). */
function dropFromReading(id){
 const table=window.__library2Reading;
 if(table){for(const key of ['reading','shelfReading','finished'])if(table[key])table[key]=table[key].filter(book=>book.bookId!==id);}
 dispatchEvent(new CustomEvent('library2:shelf-removed',{detail:id}));
}
/** An own book's Delete (its ••• menu, anywhere on My shelf): confirmed, then Add a book's own delete (every device and the account). */
async function deleteOwnBook(book,from){
 if(!await confirmDeleteUpload(book,{from,own:true}))return;
 const leave=leaveShelf(['own:'+book.key,'own-reading:'+book.key,'finished:'+book.key]);
 try{
  const [gone]=await Promise.all([deleteUpload(book),leave.faded]);leave.done();
  if(!gone)notice('Deleted from this device, but not from your account. Try again.');
  dropFromReading(ownTableId(book.key));refreshOwnShelf(list=>list.filter(own=>own.key!==book.key));
 }catch{leave.cancel();notice('This book could not be deleted. Please try again.');}
}
function editOwnBook(book,from){
 void editOwnBookDetails(book,{from,onSaved:updated=>refreshOwnShelf(list=>list.map(item=>item.key===updated.key?{...item,title:updated.title,author:updated.author}:item))});
}
/** A Currently reading card from the reading row itself, for a book the library's list does not hold yet. */
/**
 * A Finished card: one of the reader's own books (finished by its place), a book the shelves list
 * (or a typed search finds), else the row itself. Finished books held from the shelves (Symposium,
 * War and Peace: discoveryAvailable false) used to be dropped here, so Finished showed fewer books
 * than the reader had finished (Anders, 2026-10-20).
 */
// Every Finished card shows "Finished <day>" when the table knows the day (shelf-landing.js addFinishedOn; Anders, 29 Dec 2026).
function finishedCard(row){
 if(row.own){if(!row.ownKey||!row.href||!addEnabled())return null;const card=ownBookCard({key:row.ownKey,kind:row.kind||(row.ownKey.startsWith('pdf:')?'pdf':'epub'),title:row.title||'',author:row.author||'',cover:row.cover||ownShelf?.find(own=>own.key===row.ownKey)?.cover||null,href:row.href},el,{onDelete:(own,from)=>void deleteOwnBook(own,from),onEdit:editOwnBook});card.dataset.shelfGroup='finished';addFinishedOn(card,row.finishedAt);return card;}
 const book=bookById(row.bookId);if(book)return {book,finishedAt:row.finishedAt};const card=readingRowCard(row,'finished');addFinishedOn(card,row.finishedAt);return card;
}
function readingRowCard(row,group='reading'){
 const card=el('article','collection-card');card.dataset.shelfGroup=group;card.dataset.rowBook=row.bookId;
 const wrap=el('div','card-wrap');const open=el('button','book-card cover-button');open.type='button';open.setAttribute('aria-label',`Open ${row.title}${row.author?', by '+row.author:''}`);
 const src=bookCoverSrc({bookId:row.bookId,art:row.cover});
 if(src){const img=el('img','cover');img.src=src;img.alt='';img.decoding='async';open.append(img);}else{const cover=paperCover(row.title,row.author||'','');cover.className='cover';open.append(cover);}
 open.onclick=()=>openInReader({id:row.bookId});
 wrap.append(open,tinctShelfMenu(row.bookId,row.title,group==='reading'));card.append(wrap,el('h2','',shortTitle(row.title)),el('p','',row.author||''));return card;
}
/**
 * A Currently reading card for one of the reader's own books, from its reading-table row: the same
 * book, cover (its own picture, else the paper cover) and place as the desk. A row from an older
 * snapshot without the record's key takes it from the own-books list; without either it waits.
 */
function ownReadingCard(row,ownList){
 const listed=(ownList||[]).find(own=>ownTableId(own.key)===row.bookId)||null;
 const key=row.ownKey||listed?.key;if(!key)return null;
 const book={key,kind:row.kind||listed?.kind||(key.startsWith('pdf:')?'pdf':'epub'),title:row.title||listed?.title||'',author:row.author||listed?.author||'',cover:row.cover||listed?.cover||null,href:row.href||listed?.href||'',percent:row.percent??listed?.percent??null};
 if(!book.href)return null;
 const actions=[{label:READ_LATER,onChoose:own=>void offCurrentlyReading(ownTableId(own.key),{own})},{label:OFF_READING,onChoose:own=>void offCurrentlyReading(ownTableId(own.key),{own,later:false})}];
 const card=ownBookCard(book,el,{onDelete:(own,from)=>void deleteOwnBook(own,from),onEdit:editOwnBook,actions,progress:true});card.dataset.shelfGroup='own-reading';return card;
}
function loadOwnShelf(){if(!ownShelfLoading){const loading=addEngine().then(api=>api.ownBooks()).catch(()=>[]).then(list=>{if(ownShelfLoading!==loading)return;ownShelf=list;persistSaved();if(collectionChoice==='saved')renderMyBooks();});ownShelfLoading=loading;}return ownShelfLoading;}
// Removing a book from My shelf (Anders, 2026-10-09: "like Apple apps in iOS"): the
// book fades and shrinks away while the change is saved, then every re-render lets
// the remaining books glide from where they are to their new places (shelf-motion.js),
// with the page's scroll kept. Keys are group + book, so a book in two groups is two cards.
const leavingShelf=new Set();
const shelfKey=node=>node.dataset.flipKey;
const shelfNodes=()=>$('collection-books').querySelectorAll(':scope > [data-flip-key]');
function leaveShelf(keys){
 keys.forEach(key=>leavingShelf.add(key));
 const cards=[...shelfNodes()].filter(node=>keys.includes(shelfKey(node)));
 const forget=()=>keys.forEach(key=>leavingShelf.delete(key));
 return {faded:Promise.all(cards.map(card=>fadeOut(card,{reduced:reduced.matches}))),done:forget,cancel(){forget();if(collectionChoice==='saved')renderMyBooks();}};
}
// A redraw that arrives while a cover's ••• menu is open (the catalogue or the account's table
// landing late) waits for it to close, then draws the view as it is then (2026-10-22).
let collectionRedrawHeld=false;
function holdCollectionRedraw(){
 if(!shelfMenuOpenIn($('collection-books')))return false;
 if(!collectionRedrawHeld){collectionRedrawHeld=true;afterShelfMenu(()=>{collectionRedrawHeld=false;if(collectionChoice!=='home')renderCollection();});}
 return true;
}
function renderMyBooks(){
 if(holdCollectionRedraw())return;
 const shown=collectionChoice==='saved'&&!$('collection').hidden,before=shown?recordRects(shelfNodes(),shelfKey):null,y=scrollY;
 drawMyBooks();
 if(!before)return;
 if(Math.abs(scrollY-y)>.5)scrollTo({top:y,behavior:'instant'});
 playFlip(shelfNodes(),before,shelfKey,{reduced:reduced.matches});
}
function drawMyBooks(){
 $('collection-title').textContent='My shelf';const grid=$('collection-books');grid.classList.remove('has-collection-reels');grid.replaceChildren();
 // While a just-finished book waits to land (shelf-landing.js), My shelf is drawn with it where it stood.
 const table=landing?.stage||window.__library2Reading||{reading:[],finished:[]},byId=id=>books.find(b=>b.id===id);
 // Desk membership defines Currently reading, including older cached snapshots.
 const reading=table.reading;
 const present=new Set([...reading,...table.finished].map(row=>row.bookId));
 // Currently reading is the reading table's own list (src/preReader/readingNow.ts), in its order:
 // Tinct's books and the reader's own together, as the desk and the reader's book switcher list them.
 const showOwn=addEnabled();
 const readingCards=reading.map(row=>row.own?(showOwn?ownReadingCard(row,ownShelf):null):byId(row.bookId)?{book:byId(row.bookId)}:readingRowCard(row)).filter(Boolean);
 // An own book taken off Currently reading (its place kept) is saved for later, as Tinct's are
 // (Anders, 2026-10-12); its ••• deletes it, as under My private uploads.
 const savedOwn=showOwn&&ownShelf?ownShelf.filter(b=>b&&b.readingAt==null&&b.savedAt!=null&&!present.has(ownTableId(b.key))).sort((a,b)=>b.savedAt-a.savedAt).map(b=>{const card=ownBookCard(b,el,{onDelete:(own,from)=>void deleteOwnBook(own,from),onEdit:editOwnBook,progress:true});card.dataset.shelfGroup='want';return card;}):[];
 const groups=[['Currently reading',readingCards,'reading'],['Saved for later',[...books.filter(b=>savedBooks.has(b.id)&&!present.has(b.id)).map(book=>({book})),...savedOwn],'want'],['Finished',table.finished.map(finishedCard).filter(Boolean),'finished']];
 let total=0;
 groups.forEach(([label,list,kind])=>{
  if(!list.length)return;total+=list.length;grid.append(el('h2','my-books-head',label));
  list.forEach(item=>{
   // A card drawn from its row (an own book, or a book the library's list does not hold yet).
   if(item instanceof Node){grid.append(item);return;}
   const book=item.book;
   const card=el('article','collection-card'),open=coverButton(book);card.dataset.shelfGroup=kind;card.dataset.book=book.id;
   // Every book here, Finished too, has the cover's ••• with Remove from shelf (Anders,
   // 2026-10-20; it replaces the shelf's ×, and the 2026-10-07 rule that Finished books stay),
   // after Read later under Currently reading (2026-10-21).
   open.querySelector('.save-toggle')?.replaceWith(tinctShelfMenu(book.id,book.title,kind==='reading'));
   if(kind==='reading'){
    const b=open.querySelector?.('.cover-button')||open;b.onclick=null;
    b.addEventListener('click',e=>{if(e.target.closest('.save-toggle'))return;if(b.href&&!plainClick(e))return;e.preventDefault();e.stopImmediatePropagation();void openInReader(book);},{capture:true});
   }
   card.append(open,el('h2','',shortTitle(book.title)),el('p','',book.author));if(kind==='finished')addFinishedOn(card,item.finishedAt);grid.append(card);
  });
 });
 // My private uploads: this account's PDFs and EPUBs. Adding one is the + beside My shelf's heading.
 // (Own books being read are already under Currently reading, from the reading table's list.)
 syncShelfAdd(document.querySelector('#collection>header'),()=>setSearch(true));
 if(showOwn){
  if(ownShelf===null)void loadOwnShelf();
  // The reading table's own rows carry each cover at full size (read fresh with the table).
  const covers=new Map(reading.filter(r=>r.own&&r.cover).map(r=>[r.bookId,r.cover]));
  total+=appendOwnShelf(grid,ownShelf||[],el,{covers,currentlyReading:false,onDelete:(book,from)=>void deleteOwnBook(book,from),onEdit:editOwnBook});
 }
 // Not "no books" while a finished book's shelf is still on its way (shelf-landing.js).
 $('collection-empty').hidden=total>0||!!landing;$('collection-empty').textContent='Books you are reading, and books you add with ＋, appear here.';
 for(const node of grid.children){
  node.dataset.flipKey=node.classList.contains('my-books-head')?'head:'+node.textContent:`${node.dataset.shelfGroup}:${node.dataset.book||node.dataset.rowBook||node.dataset.ownKey||''}`;
  if(leavingShelf.has(node.dataset.flipKey))markGone(node);
  // A redraw while a landed book is marked (signed in, the account's later refresh) keeps the mark for the rest of its time.
  // A redraw while a finished book is out of sight between its two places (shelf-landing.js playLanding) keeps it so.
  if(landingHidden&&node.dataset.flipKey===landingHidden)node.style.opacity='0';
  if(landingMark&&node.dataset.flipKey===landingMark.key){const left=landingMark.until-performance.now();if(left>0){node.classList.add('just-finished');setTimeout(()=>node.classList.remove('just-finished'),left);}else landingMark=null;}
 }
}
// Several files added at once (add-to-tinct.js queue): each book on My shelf as it is ready, then My shelf
// itself once the queue is done, unless a book's introduction is open over the page.
addEventListener('library2:own-added',()=>{if(addEnabled())refreshOwnShelf();});
addEventListener('library2:my-shelf',()=>{if(activeBook||searchOpen)return;if(collectionChoice!=='saved')selectCollection('saved');else refreshOwnShelf();});
// A book just finished lands among Finished (shelf-landing.js; Anders, 29 Dec 2026). The reader's note opens My shelf;
// the account's own table, once read fresh, decides: listed under Finished, the book is drawn where it stood among
// Currently reading, lifts from there and lands first in Finished (still, with reduced motion or e-ink: Finished in view, the book marked);
// otherwise My shelf simply shows the books where they are. The note is read once, so it plays once.
var landing=null,landingMark=null,landingHidden=null;
const shelfHead=kind=>[...$('collection-books').querySelectorAll(':scope > .my-books-head')].find(head=>head.textContent===({reading:'Currently reading',finished:'Finished'})[kind])||null;
function startLanding(){
 if(landing)return;
 const note=readJustFinished(sessionStorage);if(!note)return;
 const index=window.__library2Reading?.reading?.findIndex(row=>row.bookId===note.bookId);
 landing={...note,index:index>=0?index:null,tries:0,stage:null,playing:false,timer:setTimeout(()=>endLanding(),8000)};
 if(collectionChoice!=='saved')selectCollection('saved');
}
function endLanding(){if(!landing)return;clearTimeout(landing.timer);forgetJustFinished(sessionStorage);landing=null;if(collectionChoice==='saved')renderMyBooks();}
addEventListener('library2:reading',event=>{
 if(!landing||landing.playing)return;
 const table=event.detail||{},id=landing.bookId;
 // A snapshot painted before the account's table arrives: where the book stood among Currently reading.
 if(!table.fresh){const at=(table.reading||[]).findIndex(row=>row.bookId===id);if(at>=0&&landing.index==null)landing.index=at;return;}
 const row=(table.finished||[]).find(book=>book.bookId===id);
 if(!row){
  // The finish may still be on its way to the account: read once more, then show My shelf as it is.
  if(landing.tries++<1){setTimeout(()=>{if(landing&&!landing.playing)bookshelf.refresh();},1200);return;}
  endLanding();return;
 }
 forgetJustFinished(sessionStorage);clearTimeout(landing.timer);
 if(collectionChoice!=='saved'||$('collection').hidden){landing=null;return;}
 const key='finished:'+(row.own?row.ownKey:id),from=(row.own?'own-reading:'+row.ownKey:'reading:'+id);
 // Still, with reduced motion or e-ink; and when the book never stood among Currently reading on this device (one
 // finished long ago, or elsewhere), since a glide from there would show a reading it never had: the book marked
 // in Finished, its day fading in (not with reduced motion).
 if(reduced.matches||landing.index==null){
  const fade=!reduced.matches;landing=null;
  // The shelf's own redraw (the listener after this one) draws the account's table first.
  requestAnimationFrame(()=>{if(markLanding({card:[...shelfNodes()].find(node=>shelfKey(node)===key),finishedAt:row.finishedAt,head:shelfHead('finished'),fade}))landingMark={key,until:performance.now()+LANDING_MARK_MS};});
  return;
 }
 landing.stage=stagedTable(table,id,landing.index);landing.playing=true;
 const current=landing;
 // Drawn by the redraw below; played once its covers are on the page.
 requestAnimationFrame(()=>void playLanding({
  nodes:shelfNodes,keyOf:shelfKey,from,to:key,finishedAt:row.finishedAt,head:()=>shelfHead('finished'),
  draw:()=>{current.stage=null;drawMyBooks();return shelfNodes();},
  flip:(nodes,before)=>playFlip(nodes,before,shelfKey,{duration:LANDING_MOVE_MS,reduced:false}),
  hide:key=>{landingHidden=key;},
 }).finally(()=>{
  // Whatever happened, no book stays out of sight.
  if(landingHidden){landingHidden=null;for(const node of shelfNodes())if(node.style.opacity==='0')node.style.opacity='';}
  if(landing===current)landing=null;if(current.stage){current.stage=null;if(collectionChoice==='saved')renderMyBooks();}
 }));
});
addEventListener('library2:reading',()=>{if(collectionChoice==='saved')renderMyBooks();persistSaved();if(addEnabled())refreshOwnShelf();});
// Back from a book (the page restored as it was left): its cover or place may have changed since.
// Back to the library always lands on the reading table, never on My shelf as the page was left
// (Anders, 2026-10-12: the back gesture from a book opened from My shelf restored My shelf).
addEventListener('pageshow',event=>{if(event.persisted){ownShelf=null;ownShelfLoading=null;if(collectionChoice!=='home'&&location.hash!=='#my-shelf')selectCollection('home');}});
// Back from a finished book in the frame over this page (reader-frame.js), or from the back/forward cache: its landing.
addEventListener('pageshow',event=>{if(event.persisted)startLanding();});
// Signed in or out on this page (the reading bridge's library2:auth): Add to Tinct appears or goes without a reload.
addEventListener('library2:auth',event=>{if(newReaderOn()&&event.detail?.signedIn===false)forgetSearch();syncAccountButton();resetAddAccess();syncSearchAddFile($('search-add-file'));syncLibraryAdd($('library-add'));ownShelf=null;ownShelfLoading=null;if(searchOpen&&!openedFromSearch)renderResults();if(collectionChoice==='saved')renderMyBooks();});
function collectionCard(book){
 const card=el('article','collection-card');
 card.append(coverButton(book),el('h2','',book.title),el('p','',book.author));
 return card;
}
function renderCollection(){
 if(holdCollectionRedraw())return;
 const [kind,id]=collectionChoice.split(':');let selected=books,title='All books';
 if(kind==='saved'){renderMyBooks();return;}
 const shelfAdd=document.querySelector('#collection .shelf-add');if(shelfAdd)shelfAdd.hidden=true;
 if(kind==='credits'){$('collection-title').textContent='Image credits';const grid=$('collection-books');grid.classList.remove('has-collection-reels');$('collection-empty').hidden=true;void renderImageCredits(grid).catch(()=>{grid.textContent='Image credits could not load. Please try again.';});return;}
 if(kind==='category'){selected=id==='all'?books:books.filter(b=>metadata[b.id]?.form===id);title=categories.find(c=>c.id===id)?.label||title;}
 if(kind==='era'){selected=books.filter(b=>metadata[b.id]?.era===id);title=eras.find(c=>c.id===id)?.label||title;}
 if(kind==='shelf'){const shelf=libraryHouses.flatMap(h=>h.shelves).find(s=>s.id===id),order=shelf?.bookIds||[];selected=books.filter(b=>order.includes(b.id)).sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id));title=shelf?.title||title;}
 if(kind==='period'){const period=periodGroups.find(p=>p.id===id);selected=period?books.filter(b=>inPeriod(b,period)):[];title=period?period.label+' · '+period.range:title;}
 $('collection-title').textContent=title;
 const grid=$('collection-books'),groups=collectionReels(kind,id,selected,libraryHouses,title);
 grid.replaceChildren();grid.classList.toggle('has-collection-reels',groups.length>0);
 if(groups.length)for(const group of groups){
  const section=el('section','shelf collection-reel'),heading=el('h2','',group.title),row=el('div','book-row');
  section.dataset.collectionGroup=group.id;heading.id='collection-group-'+group.id;
  row.setAttribute('role','region');row.setAttribute('aria-labelledby',heading.id);row.tabIndex=0;
  group.books.forEach(book=>row.append(collectionCard(book)));
  section.append(heading,row);grid.append(section);
 }else selected.forEach(book=>grid.append(collectionCard(book)));
 $('collection-empty').hidden=selected.length>0;$('collection-empty').textContent='No books in this group yet.';
}
function renderBrowseMenus(){
 const add=(host,label,value,range)=>{
  const row=el('div','browse-group'),b=el('button','',label);b.onclick=()=>selectCollection(value);
  if(range)b.append(el('small','',range));row.append(b);host.append(row);
 };
 $('menu-categories').replaceChildren();$('menu-periods').replaceChildren();
 // A shelf with a row of its own on the home page is in the menu too, under its house's category ("For young readers" after Novels).
 for(const c of categories){if(c.id!=='all'&&!books.some(b=>metadata[b.id]?.form===c.id))continue;add($('menu-categories'),c.label,'category:'+c.id);
  for(const shelf of menuShelves(c.id,libraryHouses,id=>books.some(b=>b.id===id)))add($('menu-categories'),shelf.title,'shelf:'+shelf.id);}
 for(const era of eras){if(!books.some(b=>metadata[b.id]?.era===era.id))continue;add($('menu-periods'),era.label,'era:'+era.id,era.range);}
 $('menu-periods').append(el('small','browse-date-note','Grouped by approximate composition dates; some works span several periods.'));
}
renderBrowseMenus();
all('[data-collection]').forEach(b=>b.onclick=()=>selectCollection(b.dataset.collection));$('collection-back').onclick=()=>selectCollection('home');persistSaved();

// Warm the optional artwork only after the landing page has finished loading.
// A book's character sketches load when the book is opened, before the Characters tab is shown.
const warmedSheets=new Set(),sheetsNeeded=new Set();function warmSheet(id,signal){const art=signature[id];const src=art?.sketches?.length&&(art.sheet||`assets/${id}-character-ink.png`);if(src&&!signal)sheetsNeeded.add(src);if(!src||warmedSheets.has(src))return;warmedSheets.add(src);const im=new Image();im.decoding='async';const loaded=new Promise((resolve,reject)=>{im.onload=resolve;im.onerror=reject;});loaded.catch(()=>{});im.src=src;if(!signal)return loaded;const stopped=stopOnAbort(im,signal,()=>sheetsNeeded.has(src));stopped.catch(()=>warmedSheets.delete(src));return Promise.race([loaded,stopped]);}
function warmCharacterArt(){
 const warm=()=>featuredBooks.forEach(b=>{quiet.run('sheet:'+b.id,signal=>warmSheet(b.id,signal));quiet.run('cover:'+b.id,signal=>ensureCover(b,COVER_HERO_PX,signal));if(sceneIds.has(b.id))quiet.run('scene:'+b.id,signal=>loadScene(b.id,true,signal));});
 const whenModeKnown=()=>{
  const root=document.documentElement;
  if(root.classList.contains('returning'))return;
  // Account loading can outlast window.load. Keep first-visit scene warming
  // from competing with the returning reader's room, catalogue and covers.
  if(root.classList.contains('returning-pending')){addEventListener('library2:reading',e=>{if(e.detail.mode!=='returning'||!e.detail.reading.length)warm();},{once:true});return;}
  warm();
 };
 if('requestIdleCallback' in window)window.requestIdleCallback(whenModeKnown,{timeout:3000});else setTimeout(whenModeKnown,1000);
}
if(document.readyState==='complete')warmCharacterArt();else addEventListener('load',warmCharacterArt,{once:true});
// Returning readers see their own books on a reading table instead of the featured carousel.
const bookshelf=mountBookshelf({hero:$('hero'),readerHref:href=>{stopReaderWarm();return readerHref(href);},enabled:()=>!activeBook&&!searchOpen&&!menuOpen&&mode==='minimized'&&collectionChoice==='home',onSaved:receiveSaved,notice,
 prepareCover:async(id,canvas)=>{let book=books.find(b=>b.id===id);if(!book){const entry=(await loadCatalogueData()).books.find(b=>b.id===id);if(!entry)return;book=libraryBook(entry);attachCatalogue(book,entry);books.push(book);}await ensureCover(book);paintCover(canvas,id);if(bindingReady)await bindingReady;},
 openBook:async(id,img)=>{
  let book=books.find(b=>b.id===id);
  if(!book){const entry=(await loadCatalogueData()).books.find(b=>b.id===id);if(!entry)return;book=libraryBook(entry);attachCatalogue(book,entry);books.push(book);}
  await openBook(book,img||$('hero-book').querySelector('canvas'));
 }
});
// The linked book stays in the hero (or in focus on a returning reader's desk,
// bookshelf.js) until the reader chooses it: Read or the cover opens the usual
// introduction. Only in-app links asking for that introduction
// (view=book-detail) open it by themselves.
function featureLinked(book,entry){
 featured=book;featuredTarget=featuredBooks.indexOf(book);linkedState='shown';featureRequest++;
 const root=document.documentElement,info=signature[book.id],preview=$('hero-cover-preview'),c=$('hero-book').querySelector('canvas');
 if(root.dataset.linkedBook!==book.id){$('hero-title').textContent=book.title;heroKicker(info?.kicker??book.author+'’s');document.querySelector('.question').textContent=info?.question||reviewedHooks[book.id]||entry.blurb||'';if(book.cover)preview.src=book.cover;}
 $('hero-genre').textContent=info?.genre||bookCategory(book);$('hero-time').textContent=readingTime(book)||(info?`~${info.hours} hours to read`:'');
 $('hero-book').setAttribute('aria-label',`Open ${book.title}`);
 if(c.dataset.book!==book.id){c.dataset.book=book.id;c.removeAttribute('data-painted');preview.hidden=false;}
 paintCover(c,book.id);ensureCover(book,COVER_HERO_PX).catch(()=>{});showScene(book.id);
 all('.hero-dots button').forEach((e,j)=>{e.classList.toggle('active',j===featuredTarget);e.setAttribute('aria-pressed',String(j===featuredTarget));});
 updateHeroAction();root.classList.remove('linked-pending');
}
// A book that is not in the library: back to the featured book.
function linkedUnavailable(){if(linkedState!=='pending')return;linkedState=null;featuredTarget=0;const first=all('.hero-dots button')[0];if(first)first.click();if(document.documentElement.dataset.linkedBook)delete document.documentElement.dataset.linkedBook;refreshMetadata();setTimeout(()=>document.documentElement.classList.remove('linked-pending'),400);}
if(linkedBook)loadCatalogueData().then(data=>{if(linkedState!=='pending')return;const params=new URLSearchParams(location.search);const entry=data.books.find(b=>b.id===linkedBook&&b.discoveryAvailable!==false);if(!entry)return linkedUnavailable();let book=books.find(b=>b.id===linkedBook);if(!book){book=libraryBook(entry);books.push(book);}attachCatalogue(book,entry);const requested=params.get('edition');if(entry.editions?.some(e=>e.key===requested&&(e.language!=='da'||e.discoveryAvailable===true)&&e.discoveryAvailable!==false&&e.availability?.chapterText!==false))editionChoices.set(book.id,{main:requested,explicit:true});featureLinked(book,entry);if(params.get('view')==='book-detail')return openBook(book,$('hero-book').querySelector('canvas'));}).catch(()=>{linkedUnavailable();notice('This book could not load. Please try again.');});

// The Conjecture hero: the five books from the catalogue (title, author, the registry's description,
// cover, reading time as the library computes it). The big cover opens the book in the reader at the
// reader's saved place, else at chapter 1 (openInReader: readerDestination).
let conjectureHero=null;
if(conjecture){
 const signedIn=()=>document.documentElement.classList.contains('signed-in');
 const entryBook=entry=>{let book=books.find(b=>b.id===entry.id);if(!book){book=libraryBook(entry);attachCatalogue(book,entry);books.push(book);}return book;};
 loadCatalogueData().then(data=>{
  const entries=CONJECTURE_IDS.map(id=>data.books.find(b=>b.id===id)).filter(Boolean);
  const list=entries.map(entry=>{const book=entryBook(entry);return {id:entry.id,title:entry.title,author:entry.author,summary:entry.summary||entry.blurb||'',cover:bookCoverSrc({bookId:entry.id,art:entry.art})||book.cover,readingTime:readingTime({...book,wordCount:entry.wordCount??book.wordCount})};});
  conjectureHero=mountConjectureHero({hero:$('hero'),books:list,signedIn,open:item=>openInReader(entryBook(entries.find(e=>e.id===item.id)))});
  if(conjectureHero&&window.__library2Reading)conjectureHero.setReading(window.__library2Reading.reading);
  fitHero();
 }).catch(()=>notice('These books could not load. Please refresh to try again.'));
 addEventListener('library2:reading',e=>conjectureHero?.setReading(e.detail?.reading));
}

// The reader closes onto the shelf it left. Match that picture before revealing the live rows.
// Only home shelves participate. A link, a later visit or a deliberate scroll takes precedence.
function restoreReaderRow(){
 const saved=readVisit()?.returnRow;
 if(!saved)return;
 rememberVisit({returnRow:null});
 if(!newReaderOn()||!document.referrer||new URL(document.referrer).pathname!=='/reader'||linkedBook||location.hash||new URLSearchParams(location.search).has('view'))return;
 const root=document.documentElement,until=performance.now()+650;
 const cancel=new AbortController();
 const finish=()=>{cancel.abort();root.classList.remove('restoring-row');};
 for(const type of ['pointerdown','touchstart','wheel','keydown'])addEventListener(type,finish,{passive:true,signal:cancel.signal});
 root.classList.add('restoring-row');
 const restore=()=>{
  if(cancel.signal.aborted)return;
  const row=all('#shelves .book-row').find(r=>r.getAttribute('aria-label')===saved.label);
  if(row){
   row.scrollTo({left:saved.left,behavior:'instant'});
   scrollBy({top:row.getBoundingClientRect().top-saved.top,behavior:'instant'});
   const painted=[...row.querySelectorAll('canvas[data-book]')].every(c=>{
    const b=c.getBoundingClientRect();return b.right<=0||b.left>=innerWidth||c.hasAttribute('data-painted');
   });
   if(painted&&Math.abs(row.getBoundingClientRect().top-saved.top)<1&&Math.abs(row.scrollLeft-saved.left)<1){finish();return;}
  }
  if(performance.now()<until)requestAnimationFrame(restore);else finish();
 };
 restore();
}
restoreReaderRow();
restoreSearchReturn();

// Reveal a fully drawn, positioned librarian instead of an empty circle at (0, 0).
if(LIBRARIAN)drawOrb(performance.now());else $('librarian').hidden=true;document.documentElement.classList.add('library-ready');

mountHeroNavigation({
 hero:$('hero'),
 enabled:()=>!document.documentElement.classList.contains('returning')&&!activeBook&&!searchOpen&&!menuOpen&&mode==='minimized'&&collectionChoice==='home'&&!document.documentElement.classList.contains('returning-pending'),
 move:direction=>{
  if(conjectureHero){conjectureHero.move(direction);return;}
  if(document.documentElement.classList.contains('returning')){$(direction>0?'rt-next':'rt-prev')?.click();return;}
  const dots=all('.hero-dots button');
  dots[(featuredTarget+direction+dots.length)%dots.length]?.click();
 }
});

if(!linkedBook&&!conjecture&&readVisit()?.mode==='discovery'){const i=featuredBooks.findIndex(b=>b.id===readVisit()?.featured);if(i>0)all('.hero-dots button')[i].click();}



// The desktop shell keeps the complete library: search, collections, introductions,
// saved books, account and the production librarian all retain their normal routes.
let assistantCommand=0;
function openAssistantCommand(next){
 const request=++assistantCommand;openLibrarian();
 void loadAssistant().then(api=>{if(api&&request===assistantCommand&&mode==='welcome'){setMode(next);api.open(next);}});
}
registerCommands({
 prepare:()=>{if(searchOpen)setSearch(false);if(menuOpen)setMenu(false);},
 blocked:()=>!!document.querySelector('dialog[open]')||searchOpen||menuOpen,
 commands:[
  {id:'library-search',label:'Search books and authors',key:'/',run:()=>{setSearch(true);$('search-input').focus();}},
  ...(LIBRARIAN?[
  {id:'library-chat',label:'Chat with your librarian',key:'c',run:()=>openAssistantCommand('chat')},
  {id:'library-talk',label:'Talk with your librarian',key:'t',run:()=>{if(mode==='talk'){minimize();return;}openAssistantCommand('talk');}},
  ]:[]),
  {id:'library-books',label:'My shelf',key:'b',run:()=>{const b=document.querySelector('[data-collection="saved"]');b?.click();}},
  {id:'library-menu',label:'Library categories and time periods',key:'i',run:()=>setMenu(true)},
  {id:'library-read',label:'Read the selected book',key:'r',enabled:()=>mode==='minimized',run:()=>{if(activeBook){$('begin-reading').click();}else{const resume=$('rt-continue');if(resume&&!resume.hidden&&resume.getClientRects().length)resume.click();else $('read-featured').click();}}},
  {id:'library-home',label:'Library home',key:'l',run:()=>location.assign(libraryReturn())},
  {id:'library-account',label:'Account and sign in',key:'a',run:()=>$('sign-in').click()},
  {id:'library-fullscreen',label:'Toggle full screen',key:'f',run:()=>{if(document.fullscreenElement)void document.exitFullscreen();else void document.documentElement.requestFullscreen?.().catch(()=>{});}},
 ]
});
const commandsButton=document.createElement('button');commandsButton.type='button';commandsButton.className='icon-button';commandsButton.id='library-commands';commandsButton.setAttribute('aria-label','Commands and themes');commandsButton.title='Commands & themes (?)';commandsButton.textContent='⌨';commandsButton.onclick=openCommands;if(commandsEnabled)$('search-toggle').before(commandsButton);
// /library?shelf=mine: an alias of /library#my-shelf (below), the one My shelf address; older back arrows from a reader's own book used it.
{const params=new URLSearchParams(location.search);if(params.get('shelf')==='mine'){params.delete('shelf');const rest=params.toString();try{history.replaceState(history.state,'',location.pathname+(rest?'?'+rest:'')+location.hash);}catch{}selectCollection('saved');}}
// Back from sign-in after a signed-out Add (/library?add=<work id>): the add continues once.
{const params=new URLSearchParams(location.search),pendingAdd=params.get(ADD_PARAM);if(pendingAdd!==null){params.delete(ADD_PARAM);const rest=params.toString();try{history.replaceState(history.state,'',location.pathname+(rest?'?'+rest:'')+location.hash);}catch{}if(addEnabled()&&document.documentElement.classList.contains('signed-in')&&/^[a-z]{2,4}:\S{1,200}$/.test(pendingAdd)){const waited=globalThis.TinctWait.waitOn($('library-add'),'Adding to Tinct…',{size:18});void addWork({id:pendingAdd},null).finally(waited);}}}
// /library#my-shelf (the reader's way back to your own books, and Add a book's old links): My shelf.
function openMyShelfFromHash(){if(location.hash!=='#my-shelf')return;try{history.replaceState(history.state,'',location.pathname+location.search);}catch{}if(collectionChoice!=='saved')selectCollection('saved');}
openMyShelfFromHash();addEventListener('hashchange',openMyShelfFromHash);
startLanding();
openOwnEntryFromParam();
// A shelf row scrolls sideways with its scrollbar hidden: with a mouse, previous and next arrows show
// on hover, each hidden at its row's end, and step about one screen of covers. Touch keeps its swipe
// (the arrows exist only for a fine pointer that hovers). QA 18 Nov 2026.
{const finePointer=matchMedia('(hover:hover) and (pointer:fine)');
 const ends=(row,prev,next)=>{prev.hidden=row.scrollLeft<=2;next.hidden=row.scrollLeft+row.clientWidth>=row.scrollWidth-2;};
 const centre=(section,row)=>{const cover=row.querySelector('.book-card');section.style.setProperty('--row-step-top',(row.offsetTop+(cover?cover.offsetHeight/2:row.clientHeight/2))+'px');};
 const steps=row=>{
  const section=row.parentElement;if(row.dataset.rowSteps||!section||!finePointer.matches)return;row.dataset.rowSteps='1';section.classList.add('has-row-steps');
  const step=(direction,label,path)=>{const b=document.createElement('button');b.type='button';b.className='row-step '+(direction<0?'previous':'next');b.setAttribute('aria-label',label);b.tabIndex=-1;b.hidden=true;b.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
   b.onclick=()=>{const inset=parseFloat(getComputedStyle(row).paddingLeft)||0;row.scrollBy({left:direction*Math.max(120,row.clientWidth-2*inset-40),behavior:reduced.matches?'auto':'smooth'});};return b;};
  const prev=step(-1,'Previous books','m15 5-7 7 7 7'),next=step(1,'More books','m9 5 7 7-7 7');
  row.after(prev,next);
  const update=()=>ends(row,prev,next);
  row.addEventListener('scroll',update,{passive:true});section.addEventListener('pointerenter',()=>{centre(section,row);update();});
  centre(section,row);update();
 };
 const scan=()=>document.querySelectorAll('.shelf>.book-row:not([data-row-steps])').forEach(steps);
 const watch=new MutationObserver(()=>requestAnimationFrame(scan));
 for(const id of ['shelves','collection-books'])if($(id))watch.observe($(id),{childList:true,subtree:true});
 finePointer.addEventListener?.('change',scan);scan();}
