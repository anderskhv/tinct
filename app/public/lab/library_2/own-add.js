// Adding your own text or file to the account: the one path shared by the library's "Your own book"
// pop-up (add-to-tinct.js) and the Preparing page after /byob and sign-in (/preparing, preparing.js),
// so a text or file is checked, kept, saved and opened the same way wherever it was chosen.
// No page UI here: callers draw progress and messages.
import {pasteEpub,importedArticle} from './paste-text.js?v=20261109add3';
// In the native apps these pages are local files: API calls go to tinct.app (as src/utils/apiUrl.ts).
const apiUrl=p=>{try{if(window.Capacitor?.isNativePlatform?.())return 'https://tinct.app'+p;}catch{/* web */}return p;};

// Import and private shelf links bypass the catalogue opening animation. Carry
// the active reader with them, including when a cover opens in a new tab.
export function importedReaderHref(href,preview=document.documentElement.dataset.nrLibrary==='1'){
 if(!preview||!(href?.startsWith('/reader?')||href?.startsWith('/lab/addbook/?')))return href;
 const url=new URL(href,location.origin);
 if(!url.searchParams.has('userBook'))return href;
 url.pathname='/reader';
 url.searchParams.set('sharedReader','1');
 return url.pathname+url.search+url.hash;
}

// Only an opted-in guest coming from the library carries the reader through sign-in.
export function previewImport(){
 try{return new URLSearchParams(location.search).get('sharedReader')==='1'&&localStorage.getItem('tinct:new-reader')!=='0';}
 catch{return false;}
}

// ---- The engines, loaded on first use ----
const ENGINE='/lab/library-add.js?v=20261014talkwake';let engine=null;
/** The library's own-books engine (src/libraryAdd.ts): Premium or the trial (canAdd), own books, PDF assessment. */
export function addEngine(){
 if(!engine)engine=import(/* @vite-ignore */ENGINE).then(()=>{if(!window.__tinctLibraryAdd)throw new Error('add engine unavailable');return window.__tinctLibraryAdd;});
 engine.catch(()=>{engine=null;});
 return engine;
}
// Add a book's engine (/lab/addbook/js/add-engine.js, with tinct-api.js and epub.js): reading, keeping and saving a file.
const FILE_ENGINE=['/lab/addbook/js/tinct-api.js?v=20261023paste1','/lab/addbook/js/epub.js','/lab/addbook/js/add-engine.js?v=20261029titles1'];
function loadScript(src){return new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=src;script.onload=()=>resolve();script.onerror=()=>reject(new Error('could not load '+src));document.head.append(script);});}
let fileEngine=null;
/** Add a book's engine on this page (window.TinctAddEngine), loaded on first use. */
export function loadFileEngine(load=loadScript){
 if(window.TinctAddEngine&&window.TinctAI&&window.TinctEpub)return Promise.resolve(window.TinctAddEngine);
 if(!fileEngine){fileEngine=Promise.all(FILE_ENGINE.map(src=>load(src))).then(()=>{if(!window.TinctAddEngine)throw new Error('add engine unavailable');return window.TinctAddEngine;});fileEngine.catch(()=>{fileEngine=null;});}
 return fileEngine;
}

// ---- Pasted text ----
/** Readable size only: larger pastes take too long to lay out (29 Oct 2026: 250k characters opens in about 3.5 s on desktop, 8 s on phone). */
export const PASTE_MAX_CHARS=240000;
/** The refusal for a text over the limit, or ''. `text` is what the box shows. */
export function pasteTooLong(text,{imported=false}={}){
 const chars=String(text).length;if(chars<=PASTE_MAX_CHARS)return '';
 if(imported)return `This article is too long to add: ${(String(text).match(/\S+/g)||[]).length.toLocaleString('en-US')} words. The limit is about 40,000 words. Save it as a PDF and add the file.`;
 return `This text is too long to paste: ${(String(text).match(/\S+/g)||[]).length.toLocaleString('en-US')} words, ${chars.toLocaleString('en-US')} characters. The limit is ${PASTE_MAX_CHARS.toLocaleString('en-US')} characters (about 40,000 words). Trim it, or save it as an EPUB or PDF and add the file.`;
}
/** The pasted text as the EPUB that is added: the box's cleaned HTML, its title and byline (and an imported article's address). Throws the reader-facing message. */
export function pasteBook({html,title,author='',uid='',source=''}){
 const file=pasteEpub({source:html,format:'html',title:String(title||'').trim()||'Pasted text',author,uid,sourceUrl:source});
 if(file.size>50*1024*1024)throw new Error('This text exceeds the private book size limit. Trim it before adding.');
 return file;
}
// ---- A pasted link: the article imported (Anders, 9 Nov 2026) ----
const IMPORT_FAILED='Tinct could not import this page. Paste the article text instead.';
/**
 * The article at `url`, fetched once by Tinct's server (POST /api/import-article, signed in; the server keeps
 * neither the page nor the link): the server's reply. Throws an Error with the reader-facing message.
 */
export async function importArticle(url,{fetchImpl=(...args)=>fetch(...args),token=globalThis.TinctAI?.session?.().token||''}={}){
 if(!token){const error=new Error('Your Tinct sign-in has expired. Sign in again, then try again.');error.code='signed_out';throw error;}
 let response;
 try{response=await fetchImpl(apiUrl('/api/import-article'),{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({url})});}
 catch{const error=new Error('No connection. Check your internet and try again.');error.code='offline';throw error;}
 let reply=null;try{reply=await response.json();}catch{/* below */}
 if(!response.ok||!reply||(reply.kind!=='html'&&reply.kind!=='text')){
  const error=new Error(typeof reply?.error==='string'&&reply.error?reply.error:IMPORT_FAILED);error.code=reply?.code||'failed';error.httpStatus=response.status;throw error;
 }
 return reply;
}
/**
 * A draft whose text is a link ({url, title, uid}) as the text that is added: the imported article, with the
 * title the reader typed (if any) over the page's own. Same shape as a pasted draft, plus `source`.
 */
export async function draftFromLink(draft,{importer=importArticle}={}){
 const article=importedArticle(await importer(draft.url));
 return {html:article.html,title:String(draft.title||'').trim()||article.title,author:article.author,uid:draft.uid||'',source:article.source};
}

// ---- A link to a PDF or EPUB: opened as a chosen file (Anders, 11 Nov 2026) ----
/** The import's answer for a link that is a file: the caller then asks importFile and adds the file. */
export const isFileLink=error=>error?.code==='pdf'||error?.code==='epub'||error?.code==='file';
const FILE_FAILED='Tinct could not open this file. Download it and add it instead.';
/**
 * The PDF or EPUB at `url`, fetched once by Tinct's server (POST /api/import-file, signed in; the server keeps
 * neither the file nor the link), as a File named from the server's answer; `file.source` is the final address.
 * Throws an Error with the reader-facing message.
 */
export async function importFile(url,{fetchImpl=(...args)=>fetch(...args),token=globalThis.TinctAI?.session?.().token||''}={}){
 if(!token){const error=new Error('Your Tinct sign-in has expired. Sign in again, then try again.');error.code='signed_out';throw error;}
 let response;
 try{response=await fetchImpl(apiUrl('/api/import-file'),{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({url})});}
 catch{const error=new Error('No connection. Check your internet and try again.');error.code='offline';throw error;}
 const type=(response.headers.get('content-type')||'').split(';')[0].trim();
 if(!response.ok||(type!=='application/pdf'&&type!=='application/epub+zip')){
  let reply=null;try{reply=await response.json();}catch{/* below */}
  const error=new Error(typeof reply?.error==='string'&&reply.error?reply.error:FILE_FAILED);error.code=reply?.code||'failed';error.httpStatus=response.status;throw error;
 }
 const decoded=value=>{try{return decodeURIComponent(value||'');}catch{return '';}};
 const name=decoded(response.headers.get('x-file-name'))||(type==='application/pdf'?'Linked document.pdf':'Linked document.epub');
 const file=new File([await response.arrayBuffer()],name,{type});
 try{Object.defineProperty(file,'source',{value:decoded(response.headers.get('x-file-url'))||url});}catch{/* the name is enough */}
 return file;
}

/**
 * A link that may be a file: its name as the address gives it, and whether the address says it is a PDF or EPUB
 * (`file`). Such a link is asked about before anything is fetched; another only once the server has found a file there.
 */
export function linkedFile(url){
 let at;try{at=new URL(url);}catch{return {name:String(url||''),file:false};}
 let last=at.pathname.split('/').filter(Boolean).pop()||'';try{last=decodeURIComponent(last);}catch{/* as written */}
 const arxiv=/^(www\.)?arxiv\.org$/.test(at.hostname)&&at.pathname.startsWith('/pdf/');
 return {name:last||at.hostname.replace(/^www\./,''),file:arxiv||/\.(pdf|epub)$/i.test(last)};
}

/** Where a pasted text opens: the Tinct reader, as My shelf opens it. */
export const pastedReaderHref=key=>'/reader?userBook='+encodeURIComponent(String(key).slice(String(key).indexOf(':')+1))+'&sharedReader=1';
/**
 * Save a pasted text's EPUB to the account and keep it here; resolves {key, account, href}.
 * Parsed with the real EPUB engine before the account object is made, so a malformed package is
 * never saved while the page says it failed. Account persistence is required: an offline or refused
 * upload throws, and the caller keeps the text. `account` (a confirmed earlier upload of the same
 * bytes) is reused on a retry. No rights step for pasted text (approved 5 Nov 2026); a confirmation
 * the account already gave still travels with it.
 */
export async function savePastedText(engineApi,file,{title,author='',account=null,progress=()=>{},onAccount=()=>{}}){
 const read=await engineApi.readFile(file);if(read.error)throw new Error(read.error);
 progress(.3);
 await engineApi.prepareEpub(read.bytes,file.name,read.key,null);
 const saved=account||await window.TinctAI.books.upload(file,{kind:'epub',name:file.name,title:String(title).trim(),author:String(author).trim(),rights:engineApi.store.get('rights:'+engineApi.accountId())});
 if(!saved?.id||saved.sha256?.slice(0,24)!==read.key.slice(5))throw new Error('The account could not confirm this book. Try again.');
 onAccount(saved);
 engineApi.cloud.mine().set(read.key,saved);
 progress(.7);
 if(await engineApi.keepFile(file,read,String(title).trim()))await engineApi.library.touch(read.key,{cloudId:saved.id});
 // Validation and metadata use the same EPUB path as a selected private file.
 await engineApi.prepareEpub(read.bytes,file.name,read.key,null);
 progress(1);
 return {key:read.key,account:saved,href:pastedReaderHref(read.key)};
}

// ---- A chosen PDF or EPUB ----
/**
 * Keep a read file in this browser and make it ready to open: {kept:false} when this browser cannot
 * keep it (the caller hands it to Add a book's PDF reader), else {kept:true, opened:{href, …}}.
 * An EPUB's account copy is sent here (bounded); a PDF's from its reader.
 */
export async function keepOwnFile(engineApi,file,read,{notify=()=>{},progress=()=>{}}={}){
 const kept=await engineApi.keepFile(file,read);
 if(!kept)return {kept:false};
 progress(.6);
 const opened=read.kind==='epub'?await engineApi.prepareEpub(read.bytes,file.name,read.key,file,{notify}):await engineApi.preparePdf(file,read.key,{notify});
 progress(1);
 return {kept:true,opened};
}

// ---- "Added to your shelf", once, in the reader the book opens in (/lab/added-toast.js) ----
export const ADDED_KEY='tinct:added-to-shelf';
export function noteAdded(key){
 try{sessionStorage.setItem(ADDED_KEY,JSON.stringify({hex:String(key).slice(String(key).indexOf(':')+1),at:Date.now()}));}catch{/* private mode: no toast */}
}
