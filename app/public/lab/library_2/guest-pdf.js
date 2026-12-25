// One PDF without an account (Anders, 25 Dec 2026). A signed-out reader's first PDF opens in the reader at once and
// is kept in this browser only; the next one, and any EPUB, link or text, asks for an account as before. The marker
// and what it means: src/lab/userBook/guestPdf.ts.
export const GUEST_PDF_KEY='tinct-addbook:guest-pdf';
const HEX=/^[0-9a-f]{24}$/;
const marker=()=>{try{return JSON.parse(localStorage.getItem(GUEST_PDF_KEY)||'null');}catch{return null;}};

/** Where a guest's PDF is read. */
export const guestPdfHref=hex=>`/reader?userBook=${hex}&sharedReader=1`;
/** The guest PDF kept here: {hex,title,href}, or null. */
export function guestPdf(){
 const kept=marker();
 return kept&&!kept.removed&&HEX.test(kept.hex||'')?{hex:kept.hex,title:String(kept.title||'')||'Your PDF',href:guestPdfHref(kept.hex)}:null;
}
/** Whether this signed-out reader may add this file now: a PDF, and the first one. */
export function guestMayAdd(file){
 if(!file||!/\.pdf$/i.test(String(file.name||''))&&file.type!=='application/pdf')return false;
 // Storage refused (private mode): nothing could be kept, so the account path, as before.
 try{localStorage.setItem(GUEST_PDF_KEY+':try','1');localStorage.removeItem(GUEST_PDF_KEY+':try');}catch{return false;}
 return !marker();
}
export function noteGuestPdf(key,title){
 try{localStorage.setItem(GUEST_PDF_KEY,JSON.stringify({hex:String(key).slice(String(key).indexOf(':')+1),title:String(title||'').slice(0,200),at:Date.now()}));return true;}
 catch{return false;}
}
/** Take the PDF, its place, highlights and answers off this device. The one free PDF stays used. */
export async function removeGuestPdf(){
 const kept=guestPdf();if(!kept)return true;
 try{
  const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('tinct-addbook',1);r.onupgradeneeded=()=>r.result.createObjectStore('books',{keyPath:'key'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  await new Promise((resolve,reject)=>{
   const tx=db.transaction('books','readwrite'),store=tx.objectStore('books'),r=store.get('pdf:'+kept.hex);
   r.onsuccess=()=>{if(r.result?.owner==='guest')store.delete('pdf:'+kept.hex);};
   tx.oncomplete=()=>resolve();tx.onerror=tx.onabort=()=>reject(tx.error);
  }).finally(()=>db.close());
  for(const key of Object.keys(localStorage))if(key!==GUEST_PDF_KEY&&key.includes(kept.hex))localStorage.removeItem(key);
  localStorage.setItem(GUEST_PDF_KEY,JSON.stringify({removed:true,at:Date.now()}));
  return true;
 }catch{return false;}
}
/** "Continue reading <title>" and "Remove", for the add pages; null when no guest PDF is kept. */
export function guestPdfLine(){
 const kept=guestPdf();if(!kept)return null;
 const line=document.createElement('p');line.className='guest-pdf';line.dataset.testid='guest-pdf';
 const open=document.createElement('a');open.href=kept.href;open.textContent=`Continue reading ${kept.title}`;
 const remove=document.createElement('button');remove.type='button';remove.textContent='Remove';remove.setAttribute('aria-label',`Remove ${kept.title} from this device`);
 // Removing cannot be undone: the button asks once, in place.
 remove.onclick=async()=>{
  if(remove.dataset.sure!=='1'){remove.dataset.sure='1';remove.textContent='Remove the PDF and its notes?';return;}
  remove.disabled=true;
  if(await removeGuestPdf())line.remove();else{remove.disabled=false;remove.textContent='It could not be removed. Try again.';}
 };
 line.append(open,' ',remove);
 return line;
}
