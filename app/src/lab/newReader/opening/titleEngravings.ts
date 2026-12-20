import { bibleEngravings } from './bibleEngravings'
import { engravingCatalogue } from './engravingCatalogue'
import { blocks } from './engravingBlocks'

const kindsWithHatching = new Set('helmet skull tiger owl crown tree watch bell tower gate mask bird dragon apple cross globe ship lighthouse letter temple castle city globe saturn dagger manor door sword wall flask temple cathedral'.split(' '))

/** Engrave only the book in hand. White deposits ink and black cuts back to the reader's paper.
 * Fixed seeds make the hatch marks identical on the standing page and every strip of its turn.
 * The only inputs to the SVG are our own blocks, numeric paths and the two approved studies. */
export function engraving(book: string): string | null {
 const scene = book.startsWith('bible:')
   ? bibleEngravings[book.slice(6)]
   : engravingCatalogue[book as keyof typeof engravingCatalogue]
 if (typeof scene !== 'string') return null
 let seq=707
 const r=()=>((seq=(seq*16807)%2147483647)/2147483647), f=(n: number)=>Math.round(n*10)/10
 let s=''
 const cut=(d: string,c='currentColor',opacity=1)=>s+='<path d="'+d+'" fill="'+c+'" opacity="'+opacity+'"/>'
 const line=(d: string,w=1,c='currentColor',opacity=1)=>s+='<path d="'+d+'" stroke-width="'+w+'" stroke="'+c+'" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="'+opacity+'"/>'
 const dot=(x: number,y: number,r=.9,c='currentColor')=>s+='<circle cx="'+f(x)+'" cy="'+f(y)+'" r="'+f(r)+'" fill="'+c+'"/>'
 const paper='black'
 const slash=(x: number,y: number,w: number,dy=0)=>'M'+f(x)+' '+f(y)+'l'+f(w)+' '+f(dy)
 const sea=(yy: number,amp=1)=>{
   for(let j=0;j<13;j++){
     let d='',y=yy+j*3.1,w=152*(1-j*j/174),x=160-w+r()*10
     while(x<160+w){
       let dx=Math.min(5+r()*34,160+w-x),h=r()*amp
       if(dx>2)d+='M'+f(x)+' '+f(y+r()*1.8)+'q'+f(dx*.32)+' '+f(-h*2.7)+' '+f(dx*.64)+' '+f(-h*.6)+'t'+f(dx*.36)+' '+f(-h*.45)
       x+=dx+1.5+r()*6
     }
     line(d,f(.6+r()*.85),'currentColor',f(j>9?.6:.9))
   }
 }
 const bird=(x: number,y: number,n: number)=>cut('M'+x+' '+y+'q'+(-.35*n)+' '+(-n*.34)+' '+(-n)+' '+(-n*.27)+'q'+f(.65*n)+' 1 '+n+' '+f(.49*n)+'q'+f(.35*n)+' '+f(-.5*n)+' '+n+' '+f(-.65*n)+'q'+f(-.72*n)+' 0 '+(-n)+' '+f(.43*n))
 if(book==='moby-dick'){
   for(let i=0;i<13;i++) {let d='';for(let j=0;j<4;j++){let x=i<6?69+r()*48:23+r()*57;if(j>1)x=214+r()*38;d+=slash(x,56+i*3+r()*1.9,6+r()*29,-.5)}line(d,.77,'currentColor',.49)}
   bird(227,35,9);bird(245,29,6);bird(253,41,4)
   sea(94,1.3)
   // The flukes, carved as an ink silhouette and a fan of fine cuts on the underside.
   cut('M129 103C141 91 142 79 133 68C122 58 112 57 99 53Q77 46 72 26Q71 21 75 24C86 32 102 29 120 31Q141 33 154 47Q158 49 159 40C162 21 185 15 213 12Q221 11 231 5C229 24 217 40 202 47C183 55 172 64 169 73Q163 92 178 105Q151 100 129 103')
   line('M74 25C98 41 125 23 153 51M159 49C165 23 186 21 213 15L229 8',1.8,paper)
   line('M76 30Q84 47 103 51T137 67M226 15Q218 36 198 45T171 66',1.15,paper)
   for(let i=0;i<20;i++){
     let t=i/20, x=83+65*t, y=33+(t*t*10)
     line('M'+f(x)+' '+f(y)+'q'+f(3+t*4)+' '+f(6+r()*6)+' '+f(9+t*2)+' '+f(10+8*t+r()*4),f(.46+r()*.76),paper,.87)
     x=222-57*t;y=15+11*t+16*t*t
     line('M'+f(x)+' '+f(y)+'q'+f(-4-r()*3)+' '+f(8+r()*4)+' '+f(-11+r()*3)+' '+f(14+r()*7),f(.51+r()*.79),paper,.9)
   }
   for(let j=0;j<7;j++)line('M'+(136+j*4)+' '+(55+j%3*3)+'q'+(15-j*3)+' 18 '+f(r()*6+2)+' '+f(31+r()*14),f(.55+r()*.9),paper)
   for(let i=0;i<18;i++){
     const x=89+r()*127,y=x>168?52-(x-190)*.49:55+(x-108)*.39
     line(slash(x,y+5,.3,1+r()*8),f(.5+r()*.63));dot(x,y+15+r()*8,.6+r()*.58)
   }
   cut('M78 105Q96 100 104 96L100 91Q106 95 112 94L105 83L123 94L121 85L130 95L136 91L143 97Q148 93 154 99L170 96L181 87L179 94L196 85L191 94L205 91L199 97L219 97L214 100L235 105L194 102L162 110L103 107Z',paper)
   for(let j=0;j<4;j++){let d='';for(let i=0;i<5;i++)d+=slash(90+r()*119,98+j*2+r(),2+r()*13,-r()*3);line(d,1.24)}
   for(let i=0;i<27;i++)dot(105+r()*95,79+r()*18,.52+r()*.71)
   line('M15 90L82 89M231 90H303M23 92H90M222 92H295M97 108Q131 111 146 108T210 105M104 116L129 114M146 118L193 116',1)
 }else if(book==='frankenstein'){
   // Mountain lake, a storm lit from behind and a bolt cut through the cloud.
   for(let i=0;i<15;i++){
    let d='',x=153-Math.sqrt(i+1)*29+r()*22,w=298-x*2
    for(let j=0;j<4;j++)d+=slash(x+r()*w*.73,6+i*3.2+r()*2,6+r()*w*.32,-.8)
    line(d,1.06,'currentColor',.75)
   }
   const ridge='M9 99L35 81L48 79L62 66L73 68L98 48L103 56L109 55L123 69L129 67L149 78L179 50L184 53L205 30L220 46L228 44L251 70L260 68L271 82L286 84L307 99Z'
   cut(ridge)
   cut('M34 92L72 69L59 83L76 73L97 51L89 68L93 66L75 83L79 73L53 90ZM98 54L109 70L105 63L122 74L104 57L102 60ZM106 75L123 81L135 88L112 82ZM144 87L179 53L174 67L193 50L185 53L205 32L193 60L196 54L180 75L183 65L164 85L174 69ZM207 34L222 53L215 49L218 61L200 47ZM225 50L242 67L230 61L243 78L236 76L225 62L228 62ZM261 74L278 88L263 81Z',paper)
   for(let i=0;i<44;i++){const x=48+r()*217,y=83+r()*16;line(slash(x,y,3+r()*11,-r()*8),.9,paper)}
   cut('M157 1L128 32L143 31L120 58L136 54L115 83L150 49L132 51L158 24L142 25L162 1Z',paper)
   cut('M160 2L134 29L149 27L126 55L141 52L119 80L146 50L129 53L154 25L138 27Z')
   for(let i=0;i<38;i++){
    const x=12+i*7.9,h=(10+r()*32)*(x<90||x>230?1:.22),y=100+r()*3
    let d='M'+f(x)+' '+f(y-h)
    for(let j=1;j<=6;j++)d+='l'+f(-.05*h*j*.62)+' '+f(h*.17)+'l'+f(.05*h*j*.62)+' '+f(-.045*h)
    for(let j=6;j>=1;j--)d+='l'+f(.05*h*j*.62)+' '+f(.045*h)+'l'+f(-.05*h*j*.62)+' '+f(-h*.17)
    cut(d);line(slash(x,y,0,-h),1)
   }
   sea(105,.35)
   cut('M125 117L179 117L168 121L133 121Z');line('M149 116L149 102L137 115ZM151 104L159 115L151 115Z',1.35)
 } else {
   const [setting, subject, detail] = scene.split(' ')
   for (const ch of book) seq = (seq * 31 + ch.charCodeAt(0)) % 2147483647
   const group = (x: number, y: number, k: number, draw: () => void, turn = 0) => {
     s += '<g transform="translate('+f(x)+' '+f(y)+') scale('+k+') translate(-50 -95) rotate('+turn+' 50 50)">'
     draw()
     s += '</g>'
   }
   const block = (name: string, x: number, y: number, scale: number, turn = 0) => group(x,y,scale,()=>{
     const [a,b,c,d] = blocks[name]
     cut(a)
     // Fine parallel incisions, a little irregular, break up the black masses.
     // Cut before the outlines so the edges of the subject retain their weight.
     if (kindsWithHatching.has(name)) {
       let hatch=''
       for(let j=0;j<20;j++){
         const x=4+j*4.8
         hatch+=slash(x,15+r()*8,-7,14)+slash(x+4,41+r()*7,-8,17)+slash(x+1,66+r()*6,-9,21)
       }
       line(hatch,.86,paper,.63)
     }
     if (b) cut(b,paper)
     if (c) line(c,1.8)
     if (d) line(d,1.1,paper)
     if(name==='windmill') {
       for(let i=0;i<4;i++){
         s+='<g transform="rotate('+i*90+' 48 43)">'
         cut('M13 8L43 34L38 39L8 16Z')
         line('M15 13L39 35M17 15L14 18M23 20L20 23M29 25L26 28M35 30L32 33',1,paper)
         s+='</g>'
       }
     }
   },turn)
   const rays = (cx:number,cy:number,rad:number) => {
     for(let i=0;i<48;i++){
       const a=i*Math.PI/24, dx=Math.cos(a),dy=Math.sin(a),l=rad*(i%2?.46:.9)
       line(slash(cx+dx*rad*1.14,cy+dy*rad*1.14,l*dx,l*dy),.86)
     }
     dot(cx,cy,rad);dot(cx,cy,rad-1.6,paper)
     for(let j=0;j<4;j++)line(slash(cx-rad*.56,cy+rad*(.1+j*.16),rad*(1.24-.08*j)))
   }
   const pine = (x:number,y:number,h:number) => {
     let d='M'+f(x)+' '+f(y-h)
     for(const side of [-1,1]){
       let p='M'+f(x)+' '+f(y-h)
       for(let j=1;j<=7;j++){
         const w=j*h*.033*side
         p+='L'+f(x+w)+' '+f(y-h+j*h*.13)+'l'+f(-w*.68)+' '+f(-h*.05)
       }
       cut(p+'L'+f(x)+' '+f(y)+'Z')
     }
     line(slash(x,y,0,-h),1.6)
     for(let i=3;i<8;i++)d+=slash(x-1,y-h+i*h*.13,-h*.012*i,h*.03)
     line(d,.88,paper)
   }
   const tree = (name:string,x:number,y:number,k:number) => group(x,y,k,()=>{
     block('tree',50,95,1)
     for(const [cx,cy] of [[17,36],[32,20],[56,17],[78,32],[50,41],[82,45]]){
       for(let j=0;j<13;j++){
         const a=j*2.4, radius=Math.sqrt(j)*4.4
         const X=cx+Math.cos(a)*radius,Y=cy+Math.sin(a)*radius*.75
         dot(X,Y,4+r()*5)
         line(slash(X-3,Y-2,3+r()*3,-1-r()*2),.9,paper)
       }
       if(name==='willow')for(let j=0;j<6;j++)line('M'+(cx+j*2-4)+' '+cy+'q-6 28 -2 '+f(44+r()*13),1.4)
     }
     line('M7 95H84M26 92L44 88M54 90L82 93',1.4)
   })
   const draw = (name:string,x:number,y:number,k:number) => {
     if(['oak','fig','olive','trees','willow'].includes(name))tree(name,x,y,k)
     else if(['cypress','firs','pines','poplars'].includes(name)){
       for(let i=-2;i<3;i++)pine(x+16*i*k,y,(60+r()*36)*k)
     } else if(name==='city'||name==='monastery'){
       for(let i=-3;i<=3;i++)block(i===0?'dome':i%2?'house':'church',x+i*16*k,y,f(k*(i===0?.85:.3+r()*.4)))
     } else if(name==='masks'){
       block('mask',x-24*k,y-.1*k,k*.74,-18);block('mask',x+20*k,y,k*.7,15)
     } else if(name==='sun')rays(x,y-38*k,23*k)
     else if(name==='lance')group(x,y,k,()=>{
       line('M24 96L77 4',3)
       cut('M75 5L94 1L83 11L87 17L68 16Z')
       line('M14 72L41 82',4)
     })
     else if(name==='compass')group(x,y,k,()=>{
       dot(50,49,41);dot(50,49,38,paper)
       for(let j=0;j<32;j++){
         const a=j*Math.PI/16, len=j%4?3:7
         line(slash(50+36*Math.sin(a),49+36*Math.cos(a),-len*Math.sin(a),-len*Math.cos(a)),1.6)
       }
       cut('M29 79L44 45L71 18L56 52Z')
       cut('M33 73L54 50L46 46Z',paper)
     })
     else if(name==='moon'||name==='seal'){
       dot(x,y-44*k,32*k)
       if(name==='moon')dot(x+14*k,y-50*k,29*k,paper)
       else {line(slash(x-7*k,y-30*k,-9*k,41*k),5);line(slash(x+7*k,y-30*k,10*k,40*k),5)}
     } else if(name==='sprout'||name==='laurel'||name==='grapes')group(x,y,k,()=>{
       line('M4 94Q58 75 78 3',3)
       for(let i=0;i<7;i++){
         const a=20+i*9,b=92-i*9-i*i*.6
         cut('M'+a+' '+b+'q-22 -13 -14 -29q17 8 14 29q18 -17 29 -10q-8 12 -29 10')
       }
       if(name==='grapes')for(let j=0;j<4;j++)for(let i=0;i<4-j;i++){dot(52+j*6+i*12,56+j*11,7);dot(50+j*6+i*12,54+j*11,2,paper)}
     })
     else if(name==='stars'||name==='galaxy')group(x,y,k,()=>{
       for(let i=0;i<215;i++){
         const a=i*.176,m=i/4, X=50+m*Math.cos(a)+(r()-.5)*6
         dot(X,51+m*Math.sin(a)*.53-X*.15+r()*5,.6+r()*1.7)
       }
     })
     else if(name==='whale'){cut('M'+x+' '+y+'q-37 -36 -48 -30q7 25 48 30q29 -12 31 -32q-31 9 -31 32')}
     else block(name,x,y,k)
   }
   // Cut the sky in broken horizontal strokes. The dark land is incised with sloping cuts.
   const water = ['lake','sea','coast','river','marsh','jungle'].includes(setting)
   const night = ['moon','stars','storm'].includes(setting)
   const landscape = setting !== 'plain' && setting !== 'vine'
   const flip = r()>.5 ? 1 : -1
   const main = 160-(11+r()*20)*flip, side=160+(79+r()*18)*flip, far=160-(85+r()*21)*flip
   if(landscape){
     for(let j=0;j<17;j++){
       let d=''
       for(let m=0;m<6;m++) {
         const x=160+(r()-.5)*Math.min(270,76+18*j)
         d+=slash(x-10,15+j*4+r()*2,5+r()*34,setting==='storm'?-6:-.3)
       }
       line(d,night?1.18:.85,'currentColor',night?.64:.43)
     }
     if(setting==='moon'||setting==='stars'){
       for(let i=0;i<44;i++)dot(36+r()*246,6+r()*65,.45+r()*.95)
       if(detail!=='moon'){dot(far,36,16);dot(far+5,32,14,paper)}
     } else if(setting==='dawn' && detail!=='sun')rays(far,59,17)
     else if(setting==='snow')for(let i=0;i<90;i++)dot(12+r()*287,17+r()*64,.76)
     else {bird(far,46,9);bird(far-17,37,5);bird(far+11,31,6)}
     const width = 126 + r()*20
     const phase = r()*5
     const height = water ? 5 + r()*7 : setting==='ridge' ? 28 : setting==='moor' ? 17 : 10 + r()*10
     for(let j=0;j<2;j++){
       let d='M'+f(160-width)+' 103', z=''
       for(let i=0;i<=38;i++){
         const x=f(160-width+i*width/19)
         const fall = Math.sin(i*Math.PI/38)**.45
         const y=f(102-fall*height*(.73+.39*Math.sin(i*.36+j+phase)+r()*.33)*(j?.62:1))
         d+='L'+x+' '+y
         z+=slash(x,y+2,-3-r()*7,4+r()*5)+slash(x+3,y+1,-2-r()*4,3+r()*3)
       }
       cut(d+'Z','currentColor',j?.84:.42)
       line(z,1,paper)
     }
     if(setting==='park'||setting==='snow'||setting==='moor'||setting==='lake'){
       for(let i=0;i<8;i++)pine(far-27+i*8,104,10+r()*(setting==='park'?21:43))
     }
     if(setting==='jungle')tree('willow',far,102,.6)
   }
   if(water) sea(104,setting==='sea'?1.3:.36)
   else for(let j=0;j<13;j++){
     let d=''
     const half=151-j*j*.73
     for(let n=0;n<9;n++)d+=slash(145+(r()-.5)*half*1.83,102+j*2.5+r()*3,4+r()*27,-.5-r()*1.2)
     line(d,f(.8+r()*.75),'currentColor',j>9?.55:.86)
   }
   if(setting==='vine'||setting==='plain'){
     if (detail!=='laurel')draw(setting==='vine'?'laurel':'sprout',far,110,.53)
     for(let j=0;j<12;j++)line(slash(70+r()*118,68+j*3,26+r()*40,-1),.7,'currentColor',.45)
   }
   const flying=['bird','falcon','wing','galaxy','atom','saturn','lightning'].includes(subject)
   const tall=['lighthouse','castle','church','temple','mountain','windmill','tower','dome'].includes(subject)
   draw(detail,side,detail==='lightning'?64:detail==='sun'?83:104,f(.55+r()*.21))
   draw(subject,main,flying?98:111,tall?1.09:1.04)
 }
 return '<svg viewBox="0 0 320 147" xmlns="http://www.w3.org/2000/svg"><mask id="cut" color="white">'+s+'</mask><path mask="url(#cut)" d="M0 0H320V147H0Z"/></svg>'
}
