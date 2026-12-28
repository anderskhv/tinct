// "Bring your own text" in the library hero, signed out (Anders, 5 Nov 2026): the add step opens here,
// on tinct.app, instead of going to /byob. Since 9 Nov 2026 the same "Add your own" sheet as the signed-in
// pop-up; since 27 Dec 2026 one page (add-entry.js): paste a link or text, or choose a file (or drop it, on a desktop). What is chosen,
// linked or pasted is kept in this browser (file-handoff.js, 30 minutes), sent nowhere, and the reader goes to
// sign-in, which names it; the Preparing page (/preparing) then adds it (a link: imports the article) and opens
// the reader. The hero link's href="/byob" stays as the no-script fallback.
import {putHandoff,putHandoffFiles,putPasteHandoff,peekPasteHandoff} from '../addbook/js/file-handoff.js?v=20261109bulk';
import {pasteTooLong,linkedFile} from './own-add.js?v=20261111link';
import {linkHtml} from './paste-text.js?v=20261109add3';
import {guestMayAdd,guestPdfLine} from './guest-pdf.js?v=20261225guest';
import {ADD_TITLE,fileCard,filesRoute,backButton} from './add-choices.js?v=20261227front';
import {seatOnFront} from './add-front.js?v=20261227front';
import {addEntry} from './add-entry.js?v=20261227front';

const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const button=(cls,text)=>{const b=make('button',cls,text);b.type='button';return b;};
const OK=/\.(pdf|epub|txt)$/i;
const toSignIn=own=>`/sign-in?returnTo=${encodeURIComponent(`/preparing?own=${own}${document.documentElement.dataset.nrLibrary==='1'?'&sharedReader=1':''}`)}`;
let open=null;

export function closeOwnStart(){
 if(!open)return;
 const {layer,from,onKey,unseat}=open;open=null;
 removeEventListener('keydown',onKey,true);layer.remove();unseat();from?.focus?.({preventScroll:true});
}

/** Open the sheet. `go` navigates (tests pass their own). */
export function openOwnStart({from=null,go=href=>location.assign(href)}={}){
 closeOwnStart();
 const layer=make('div','tui-scrim own-file-layer own-start-layer');layer.dataset.testid='own-start';
 const box=make('div','tui-dialog own-file-dialog own-start add-own');box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-labelledby','own-start-title');
 const title=make('h2','tui-dialog__title',ADD_TITLE);title.id='own-start-title';
 const close=button('own-file-close','Cancel');
 const head=make('div','tui-dialog__head');head.append(title);
 const input=make('input');input.type='file';input.hidden=true;input.accept='application/pdf,.pdf,application/epub+zip,.epub,text/plain,.txt';
 const content=make('div','own-file-content');
 box.append(head,content,input,close);layer.append(box);document.body.append(layer);
 const unseat=seatOnFront(layer);
 const busy=()=>box.dataset.busy==='1';
 close.onclick=()=>{if(!busy())closeOwnStart();};
 const onKey=event=>{if(event.key==='Escape'&&!busy()){event.preventDefault();event.stopPropagation();closeOwnStart();}};
 addEventListener('keydown',onKey,true);
 layer.addEventListener('click',event=>{if(event.target===layer&&!busy())closeOwnStart();});
 open={layer,from,onKey,unseat};
 const step=(name,...children)=>{box.dataset.step=name;content.replaceChildren(...children);};
 const status=make('p','own-start-status');status.setAttribute('role','status');

 async function take(file,confirmed=false){
  if(!file)return;
  if(!OK.test(file.name)){status.textContent='Choose a PDF, an EPUB or a .txt file.';return;}
  // The first PDF opens without an account (guest-pdf.js); anything after it asks for one.
  if(guestMayAdd(file)&&!confirmed){rightsStep(file);return;}
  box.dataset.busy='1';status.textContent=`Opening ${file.name}…`;
  // `rights` only when it was confirmed here; sign-in notes it when the reader goes on past its own line.
  if(!await putHandoff(file,confirmed?{rights:true}:{})){delete box.dataset.busy;status.textContent='This browser could not keep the file. Sign in first, then choose it again.';return;}
  go(guestMayAdd(file)?'/preparing?own=file'+(document.documentElement.dataset.nrLibrary==='1'?'&sharedReader=1':''):toSignIn('file'));
 }
 // Several files at once (9 Nov 2026): all kept together; after sign-in the library's queue adds them
 // one after another (/preparing, add-to-tinct.js) and says why any could not be added. One file is `take`.
 async function takeAll(list){
  const files=[...(list||[])].filter(Boolean);
  if(filesRoute(files)!=='several'){void take(files[0]);return;}
  if(!files.some(file=>OK.test(file.name))){status.textContent='Choose PDFs, EPUBs or .txt files.';return;}
  box.dataset.busy='1';status.textContent=`Opening ${files.length} files…`;
  if(!await putHandoffFiles(files)){delete box.dataset.busy;status.textContent='This browser could not keep the files. Sign in first, then choose them again.';return;}
  go(toSignIn('file'));
 }
 input.multiple=true;
 input.onchange=()=>{const files=[...(input.files||[])];input.value='';void takeAll(files);};
 // Files dropped anywhere on the sheet (desktop).
 for(const type of ['dragenter','dragover'])box.addEventListener(type,e=>{if(!e.dataTransfer?.types?.includes('Files')||box.dataset.step==='paste')return;e.preventDefault();box.classList.add('is-over');});
 for(const type of ['dragleave','drop'])box.addEventListener(type,()=>box.classList.remove('is-over'));
 box.addEventListener('drop',e=>{if(!e.dataTransfer?.files?.length||box.dataset.step==='paste'||busy())return;e.preventDefault();void takeAll(e.dataTransfer.files);});

 let back=null;
 const setBack=onBack=>{back?.remove();back=onBack?backButton(onBack):null;if(back)head.prepend(back);};
 const plainHead=(text=ADD_TITLE)=>{setBack(null);box.classList.remove('paste-dialog');title.className='tui-dialog__title';delete title.dataset.empty;delete title.dataset.named;title.textContent=text;box.setAttribute('aria-labelledby','own-start-title');box.removeAttribute('aria-label');};
 // One page for a link, a text or a file (approved drawing, Anders, 27 Dec 2026).
 function chooseStep({link='',draft=null}={}){
  plainHead();
  let uid=draft?.uid||'';
  const entry=addEntry({heading:title,link,draft,note:'Kept on this device until you sign in.',action:'Continue',
   onFile:()=>input.click(),onState:state=>{box.dataset.step=state;},
   onAdd:async({url,draft:read})=>{
    if(busy())return;
    const tooLong=url?'':pasteTooLong(read.text);if(tooLong){entry.show(tooLong);return;}
    box.dataset.busy='1';entry.busy(true);uid||=crypto.randomUUID();
    // A link is kept as a link: /preparing imports the article once the reader is signed in.
    // A link to a file: sign-in says what adding it confirms, as for a chosen file, and notes that it did.
    const linked=url&&linkedFile(url);
    const kept=url?{html:linkHtml(url),title:'',author:'',uid,url,...(linked.file?{file:linked.name}:{})}:{html:read.html,title:read.title||'Pasted text',author:read.author,uid};
    if(!await putPasteHandoff(kept)){delete box.dataset.busy;entry.busy(false);entry.show(`This browser could not keep your ${url?'link':'text'}. Sign in first, then add it again.`);return;}
    go(toSignIn('paste'));
   }});
  box.classList.add('paste-dialog');box.removeAttribute('aria-labelledby');box.setAttribute('aria-label',ADD_TITLE);
  const kept=guestPdfLine();
  step(entry.empty()?'choose':'paste',...(kept?[kept]:[]),...entry.parts,status);
  entry.focus();
 }
 // Sign-in says this line for every other file; the one PDF without an account never passes it.
 function rightsStep(file){
  plainHead();setBack(()=>{status.textContent='';chooseStep();});
  const next=button('tui-btn tui-btn--primary tui-btn--lg own-start-open','Open');
  next.onclick=()=>{if(busy())return;next.disabled=true;void take(file,true).finally(()=>{next.disabled=busy();});};
  const row=make('div','tui-dialog__actions');row.append(next);
  step('rights',fileCard(file.name),make('p','own-start-rights','Opening it confirms you may read this file. It stays in this browser until you create an account.'),row,status);
  next.focus({preventScroll:true});
 }
 chooseStep();
 // Text kept earlier and not yet added: shown again as it was left.
 void peekPasteHandoff().then(draft=>{if(!draft||open?.layer!==layer||box.dataset.step!=='choose')return;chooseStep(draft.url?{link:draft.url,draft:null}:{draft});});
 layer.showPaste=()=>chooseStep();
 layer.showLink=()=>chooseStep();
 return layer;
}
