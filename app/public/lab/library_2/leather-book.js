// The leather book for the library (Anders, 16 Dec 2026; the design reference docs/design/leather-book-2026-12-11/
// delight/delight.js `drawCover` style 'inset', `S.row`, `S.fromlib`). The library is not bundled, so this is a plain
// copy of the reader's engine: drawCover from src/lab/newReader/delight/cover.ts, the easing and `flightFrame` /
// `flightBox` / `closedBookRect` from motion.ts, the leathers from realism/covers.json and cover-map.json.
// leatherBook.parity.test.ts holds every number here to the TypeScript engine (1e-6) and the data to the JSON files.
// Loaded only with the new reader on (app.js newReaderOn), so nothing changes for anyone else.
export const LEATHERS={"forest":{"top":"#2a3a2f","bottom":"#233127"},"oxblood":{"top":"#4e1d1c","bottom":"#3c1615"},"navy":{"top":"#1f2b45","bottom":"#172036"},"cognac":{"top":"#6a4024","bottom":"#52311c"},"black":{"top":"#252423","bottom":"#1a1918"},"plum":{"top":"#3e2438","bottom":"#2e1a2a"}};
export const LEATHER_OF={"a-little-princess":"navy","adventures-of-sherlock-holmes":"black","alice-in-wonderland":"forest","anna-karenina":"plum","antigone":"forest","antony-and-cleopatra":"black","apology":"cognac","arabian-nights":"oxblood","aristotle-politics":"cognac","around-the-world-80-days":"forest","as-you-like-it":"forest","bacchae":"black","beautiful-stories-from-shakespeare":"forest","beowulf":"cognac","beyond-good-and-evil":"cognac","bible":"oxblood","bold-conjectures-volume-1":"cognac","bold-conjectures-volume-2":"navy","brothers-karamazov":"plum","candide":"cognac","comedy-of-errors":"cognac","communist-manifesto":"black","confessions":"forest","coriolanus":"plum","crime-and-punishment":"forest","crito":"black","cymbeline":"plum","dead-souls":"cognac","democracy-in-america":"black","descartes-meditations":"cognac","discourse-on-inequality":"forest","divine-comedy":"cognac","don-quixote":"oxblood","essays-montaigne":"cognac","faust-part-1":"cognac","fear-and-trembling":"cognac","federalist-papers":"cognac","frankenstein":"forest","frederick-douglass":"cognac","genealogy-of-morals":"forest","gilgamesh":"forest","great-expectations":"black","grimms-fairy-tales":"plum","hamlet":"cognac","heart-of-darkness":"forest","henry-iv-part-1":"forest","henry-iv-part-2":"cognac","henry-v":"black","hume-enquiry":"forest","iliad":"cognac","iliad-for-boys-and-girls":"cognac","imitation-of-christ":"cognac","ivan-ilyich":"forest","jane-eyre":"black","jekyll-and-hyde":"black","jerusalem":"navy","julius-caesar":"black","jungle-book":"forest","kant-groundwork":"black","king-lear":"black","leviathan":"forest","lords-of-the-cosmos":"plum","macbeth":"black","magna-carta":"black","master-and-margarita":"cognac","measure-for-measure":"forest","medea":"oxblood","meditations":"black","merchant-of-venice":"cognac","merry-adventures-of-robin-hood":"forest","merry-wives-of-windsor":"cognac","middlemarch":"black","midsummer":"cognac","moby-dick":"forest","much-ado-about-nothing":"forest","nicomachean-ethics":"black","niels-lyhne":"forest","notes-from-underground":"black","odyssey":"black","odyssey-for-boys-and-girls":"black","oedipus-at-colonus":"forest","oedipus-rex":"cognac","on-liberty":"black","oresteia":"cognac","othello":"cognac","paradise-lost":"navy","peloponnesian-war":"plum","phaedo":"black","phaedrus":"forest","pinocchio":"cognac","poetics":"black","pride-and-prejudice":"cognac","richard-ii":"black","richard-iii":"black","romeo-and-juliet":"forest","second-treatise":"cognac","sense-and-sensibility":"forest","social-contract":"forest","sonnets":"forest","story-of-king-arthur-and-his-knights":"forest","symposium":"cognac","taming-of-the-shrew":"cognac","the-aeneid":"plum","the-art-of-war":"oxblood","the-awakening":"forest","the-farthest-reaches":"navy","the-histories":"black","the-manual":"forest","the-prince":"cognac","the-republic":"black","the-secret-garden":"forest","the-sovereign-child":"navy","the-tempest":"plum","to-the-lighthouse":"cognac","treasure-island":"black","twelfth-night":"forest","two-gentlemen-of-verona":"cognac","ulysses":"forest","us-founding-documents":"black","utilitarianism":"forest","vindication-rights-of-woman":"cognac","walden":"plum","war-and-peace":"cognac","wealth-of-nations":"cognac","werther":"cognac","wind-in-the-willows":"cognac","winters-tale":"cognac","wonder-book-and-tanglewood-tales":"forest","wuthering-heights":"navy"};
export const leatherOf=(id)=>LEATHERS[LEATHER_OF[id]]||LEATHERS.forest;
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const seg=(t,a,b)=>clamp((t-a)/(b-a));
function bezier(x1,y1,x2,y2){const cx=3*x1,bx=3*(x2-x1)-cx,ax=1-cx-bx,cy=3*y1,by=3*(y2-y1)-cy,ay=1-cy-by;
 const X=(t)=>((ax*t+bx)*t+cx)*t,Y=(t)=>((ay*t+by)*t+cy)*t,dX=(t)=>(3*ax*t+2*bx)*t+cx;
 return(x)=>{x=clamp(x);let t=x;for(let i=0;i<10;i++){const d=X(t)-x;if(Math.abs(d)<1e-6)break;t=clamp(t-d/(dX(t)||1e-6));}return Y(t);};}
const E={inOut:bezier(.45,0,.2,1),out:bezier(.22,.8,.24,1)};
export const QUIET=.5;
/** The reader's page block at this window (newReader/core/styles.css: W − 128 wide up to 1712, wider by the same rule at 940–1070; H − 130 high, 76 down). */
export function readerBookGeom(W,H){const w=Math.min(1712,W-128+(W>=940&&W<1070?1070-W:0)),h=H-130;return{W:w,H:h,mid:w/2,L:(W-w)/2,T:76,phone:false,ov:{l:.0224*h,r:.0247*h,t:.0067*h,b:.0135*h}};}
export function closedBookRect(G){const shift0=G.phone?0:-G.W/4;return{x:G.L+G.mid+shift0,y:G.T-G.ov.t,w:G.W/2+G.ov.r,h:G.H+G.ov.t+G.ov.b};}
export function flightFrame(t,A,B,phone=false){
 const lift=E.out(seg(t,500,640)),p=seg(t,620,1520),e=E.inOut(p),arc=Math.sin(Math.PI*p),q=seg(t,620,1300);
 const R={x:lerp(A.x,B.x,e),y:lerp(A.y,B.y,e)-(phone?30:46)*arc-6*lift*(1-p),w:lerp(A.w,B.w,e),h:lerp(A.h,B.h,e)};
 const rot=-24*arc;
 return{lift,p,e,arc,shelf:{brightness:1-.5*q,blur:Number((5*q).toFixed(2)),opacity:1-seg(t,1050,1500)},cardHidden:t>500,under:seg(t,1440,1520),
  bar:QUIET*E.inOut(seg(t,1250,1600)),fly:t>=500&&t<1660,R,rot,sc:1+.03*lift*(1-p)+.04*arc,shadow:.25+.5*lift+.4*arc,wrapOpacity:1-seg(t,1520,1660),
  brightness:Number((1-.45*Math.sin(Math.abs(rot)*Math.PI/180)).toFixed(3)),openT:t>=1520?t-1520+450:0};}
export function flightBox(R,shadow){return{T:R.w*.075,filter:`drop-shadow(0 ${3+18*shadow}px ${4+22*shadow}px rgba(10,8,4,${.25+.25*shadow}))`,perspectiveOrigin:`${R.x+R.w/2}px ${R.y+R.h/2}px`};}
export function coverInset(w,h,art){
 const gx=Math.max(4,w*.045);
 const m=Math.max(6,Math.min(w,h)*.085),aw=art.width/art.height;
 let ph=h-m*2.25,pw=ph*aw;
 if(pw>w-gx-2*m){pw=w-gx-2*m;ph=pw/aw;}
 const px=gx+(w-gx-pw)/2,py=(h-ph)/2-m*.14;
 return {px,py,pw,ph};
}

/** The front board in the book's leather with the painting set in (cover.ts drawCover, the reference's style 'inset'). */
export function drawCover(x,w,h,{art,colours,leather,unit=h,stamp,printContext}){
 x.save();
 const r=Math.min(w,h)*.014,{top,bottom}=colours,u=unit/808;
 x.beginPath();x.roundRect(0,0,w,h,[2*u,r,r,2*u]);x.clip();
 const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,top);g.addColorStop(1,bottom);x.fillStyle=g;x.fillRect(0,0,w,h);
 const pat=x.createPattern(leather,'repeat');
 pat.setTransform(new DOMMatrix().scale(.5*Math.max(.25,u)));x.globalCompositeOperation='overlay';x.fillStyle=pat;x.fillRect(0,0,w,h);
 x.globalCompositeOperation='source-over';
 const edge=(x0,y0,x1,y1,c0)=>{const e=x.createLinearGradient(x0,y0,x1,y1);e.addColorStop(0,c0);e.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=e;x.fillRect(0,0,w,h);};
 edge(0,0,0,10*u,'rgba(255,245,220,.16)');edge(0,h,0,h-12*u,'rgba(0,0,0,.28)');edge(w,0,w-10*u,0,'rgba(0,0,0,.18)');
 const gx=Math.max(4,w*.045);x.fillStyle='rgba(0,0,0,.32)';x.fillRect(gx,0,2.2*Math.max(.4,u),h);x.fillStyle='rgba(255,240,210,.10)';x.fillRect(gx+2.2*Math.max(.4,u),0,1.2*Math.max(.4,u),h);
 edge(0,0,gx,0,'rgba(0,0,0,.22)');
 const gold=(y0,y1)=>{const q=x.createLinearGradient(0,y0,0,y1);q.addColorStop(0,'#f6e3a6');q.addColorStop(.45,'#c9a14f');q.addColorStop(.55,'#a9832f');q.addColorStop(1,'#ecd290');return q;};
 const cx=gx+(w-gx)/2;
 const text=(t,size,y,{italic=false,spacing=0,weight=500}={})=>{x.font=`${italic?'italic ':''}${weight} ${size}px "EB Garamond"`;x.letterSpacing=spacing+'px';x.textAlign='center';x.textBaseline='alphabetic';
  x.fillStyle='rgba(0,0,0,.45)';x.fillText(t,cx,y+1.2*u);x.fillStyle=gold(y-size*.8,y);x.fillText(t,cx,y);};
 const {px,py,pw,ph}=coverInset(w,h,art),k=Math.max(.35,u),m=Math.max(6,Math.min(w,h)*.085);
 // During the desktop flight the rigid print rides on a separate transparent plane.
 if(printContext){x.restore();x=printContext;x.save();}
 x.lineWidth=1.3*k;x.strokeStyle=gold(py-6*k,py+ph+6*k);x.strokeRect(px-5.5*k,py-5.5*k,pw+11*k,ph+11*k);
 x.fillStyle='rgba(0,0,0,.5)';x.fillRect(px-1.5*k,py-1.5*k,pw+3*k,ph+3*k);
 x.drawImage(art,px,py,pw,ph);
 const sh=(x0,y0,x1,y1,c0)=>{const e=x.createLinearGradient(x0,y0,x1,y1);e.addColorStop(0,c0);e.addColorStop(1,'rgba(0,0,0,0)');return e;};
 x.fillStyle=sh(0,py,0,py+9*k,'rgba(0,0,0,.42)');x.fillRect(px,py,pw,9*k);
 x.fillStyle=sh(px,0,px+7*k,0,'rgba(0,0,0,.30)');x.fillRect(px,py,7*k,ph);
 x.fillStyle='rgba(255,240,210,.22)';x.fillRect(px,py+ph-.8*k,pw,.8*k);x.fillRect(px+pw-.8*k,py,.8*k,ph);
 if(stamp)text(stamp,Math.max(8,w*.024),h-m*.42,{italic:true,weight:400});
 x.restore();
 return {px,py,pw,ph};
}
let grain=null;
/** The leather's grain (realism/leather-grain.webp), loaded once. */
export function leatherGrain(){return grain??=new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=new URL('./assets/leather-grain.webp',import.meta.url).href;});}
/** The flying book (leafView.ts FlyingBook; the reference's S.fromlib.place): front board, fore-edge, shadow on the wrapper. */
export function flyingBook(parent,draw,leatherBottom){
 const el=(tag,cls)=>{const e=document.createElement(tag);e.className=cls;return e;};
 const wrap=el('div','flywrap'),bk=el('div','flybook'),front=el('canvas','front'),fore=el('div','fore');
 bk.append(fore,front);wrap.append(bk);parent.append(wrap);
 return{wrap,place(R,rot,sc,shadow,brightness,dpr=devicePixelRatio||1){
  const w=Math.round(R.w*dpr),h=Math.round(R.h*dpr);if(front.width!==w||front.height!==h){front.width=w;front.height=h;}
  const x=front.getContext('2d');if(x){x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,R.w,R.h);draw(x,R.w,R.h);}
  const box=flightBox(R,shadow);wrap.style.perspectiveOrigin=box.perspectiveOrigin;
  Object.assign(bk.style,{left:R.x+'px',top:R.y+'px',width:R.w+'px',height:R.h+'px',transform:`scale(${sc}) rotateY(${rot}deg)`});
  wrap.style.filter=box.filter;front.style.filter=`brightness(${brightness.toFixed(3)})`;
  Object.assign(fore.style,{width:box.T+'px',left:R.w+'px',display:box.T?'':'none'});fore.style.setProperty('--leather',leatherBottom);
 },remove(){wrap.remove();}};
}
/** delight.css's flight rules (the library does not load the reader's CSS), put in once. */
export function flightStyles(){if(document.getElementById('leather-flight-css'))return;const s=document.createElement('style');s.id='leather-flight-css';s.textContent=`.flywrap { position: fixed; inset: 0; z-index: 2147483001; perspective: 1700px; pointer-events: none }
.flybook { position: absolute; transform-style: preserve-3d; transform-origin: 50% 50% }
.flybook .front { position: absolute; inset: 0; width: 100%; height: 100%; backface-visibility: hidden }
.flybook .fore { position: absolute; top: 0; height: 100%; transform-origin: 0 50%; transform: rotateY(90deg); backface-visibility: hidden;
  background: linear-gradient(90deg, var(--leather) 0 11%, transparent 11% 89%, var(--leather) 89%),
    linear-gradient(180deg, #14110c 0 2.4%, transparent 2.4% 97.6%, #14110c 97.6%),
    linear-gradient(90deg, rgba(0,0,0,.4), rgba(0,0,0,0) 22%, rgba(0,0,0,0) 78%, rgba(0,0,0,.4)),
    repeating-linear-gradient(90deg, #efe7d4 0 1px, #d8ccb2 1px 2.2px) }`;document.head.append(s);}
