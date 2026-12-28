// /preparing (approved paste-flow mockup 04, 5 Nov 2026): the step between sign-in and the reader for a
// text pasted or a file chosen on /byob. It takes what /byob kept in this browser (file-handoff.js), adds
// it through the library pop-up's own path (library_2/own-add.js: the same engines, checks, upload and
// keeping), and opens the reader for the new book, where "Added to your shelf" shows once
// (/lab/added-toast.js). Nothing is taken from the handoff until the book is in: on a failure the
// message shows with a way back to /byob (the text is still there) or the library (the file is added there).
// A file here because the site's Content-Security-Policy refuses inline scripts.
import {peekHandoffEntry,takeHandoff,peekPasteHandoff,clearPasteHandoff,putHandoff} from '/lab/addbook/js/file-handoff.js?v=20261109bulk';
import {paperCoverUrl} from '/lab/book-cover.js?v=20261009owncover';
import {cleanPaste,htmlText} from '/lab/library_2/paste-text.js?v=20261109add3';
import {guestMayAdd,guestPdfHref,noteGuestPdf} from '/lab/library_2/guest-pdf.js?v=20261225guest';
import {importedReaderHref,previewImport,addEngine,loadFileEngine,pasteBook,savePastedText,keepOwnFile,noteAdded,draftFromLink,pasteTooLong,isFileLink,importFile,linkedFile} from '/lab/library_2/own-add.js?v=20261111link';
import {ADD_TITLE,RIGHTS_INTRO} from '/lab/library_2/add-choices.js?v=20261227front';

const $=id=>document.getElementById(id);
const own=new URLSearchParams(location.search).get('own')==='file'?'file':'paste';
const SHELF='/library?sharedReader=1#my-shelf';
const preview=previewImport();
if(preview)document.querySelector('.top .logo').href='/library?sharedReader=1';
const here=()=>location.pathname+location.search;
const signIn=()=>location.replace('/sign-in?returnTo='+encodeURIComponent(here()));
const signedInCookie=()=>/(?:^|;\s*)tinct_auth=1(?:;|$)/.test(document.cookie);

const progress=value=>{$('bar').style.setProperty('--p',String(Math.max(.04,Math.min(1,value))));};
const cover=(title,author,kind='')=>{const url=paperCoverUrl(title||'Your text',author||'',kind);if(url)$('cover').src=url;};
const titleFromName=name=>String(name||'').replace(/\.[a-z0-9]{1,5}$/i,'').replace(/[-_]+/g,' ').replace(/\s+/g,' ').trim().replace(/^./,c=>c.toUpperCase())||'Your book';
// The engine's own words for an upload that did not go through (add-engine.js saveToAccount).
function message(error,fallback){
  const code=error?.code,status=error?.status;
  if(code==='offline')return 'No connection. Check your internet and try again.';
  if(code==='signed_out'||status===401)return 'Your Tinct sign-in has expired. Sign in again, then try again.';
  if(code==='account_full')return 'Your account’s storage for books is full.';
  if(code==='file_too_large'||status===413)return 'Files over 50 MB are not saved to your account.';
  const text=String(error?.message||'');
  return text&&!/^[a-z_]+$/.test(text)?text:fallback;
}
function fail(text,{back,backLabel}){
  $('line').textContent=own==='file'?'Your book is not added yet':importing?'The article is not added yet':'Your text is not added yet';
  $('bar').hidden=true;$('problem').textContent=text;$('problem').hidden=false;
  $('back').href=preview&&back==='/byob'?'/byob?sharedReader=1':back;$('back').textContent=backLabel;$('actions').hidden=false;
  $('retry').focus({preventScroll:true});
}
$('retry').onclick=()=>location.reload();

/** Signed in, allowed to add (Premium or the trial), the engine ready; or null when this page has gone elsewhere. */
async function ready(){
  if(!signedInCookie()){signIn();return null;}
  const [engineApi,access]=await Promise.all([
    loadFileEngine(),
    // The library's own check; it also refreshes an expired session before the upload reads it.
    addEngine().then(api=>api.canAdd?api.canAdd():null).catch(()=>null),
  ]);
  if(!engineApi.accountId()){signIn();return null;}
  // As in the library: a free account is offered Premium (the account card); what was kept stays kept.
  if(access===false){location.replace('/sign-in?mode=account&returnTo='+encodeURIComponent(SHELF));return null;}
  return engineApi;
}

/**
 * The rights confirmation, here on the page, before the file is fetched or read (Anders, 28 Dec 2026: he was sent back
 * to the library for it). `given`: the line was shown on /byob, the library's sheet or sign-in. Resolves true once confirmed.
 */
function mayAdd(engineApi,name,given){
  if(engineApi.rightsConfirmed())return true;
  if(given){engineApi.confirmRights();return true;}
  const line=$('line').textContent;
  $('line').textContent=ADD_TITLE;$('bar').hidden=true;
  $('rights-file').textContent=name;$('rights-intro').textContent=RIGHTS_INTRO.one;$('rights-copy').textContent=engineApi.RIGHTS_COPY;
  $('rights-box').checked=false;$('rights-continue').disabled=true;$('rights').hidden=false;
  $('rights-box').onchange=()=>{$('rights-continue').disabled=!$('rights-box').checked;};
  $('rights-box').focus({preventScroll:true});
  return new Promise(resolve=>{
    $('rights-continue').onclick=()=>{engineApi.confirmRights();$('rights').hidden=true;$('bar').hidden=false;$('line').textContent=line;resolve(true);};
    $('rights-cancel').onclick=async()=>{await(own==='file'?takeHandoff():clearPasteHandoff());location.replace(SHELF);resolve(false);};
  });
}

let importing=false;
const hostOf=url=>{try{return new URL(url).hostname.replace(/^www\./,'');}catch{return '';}};
async function addText(draft,{fromFile=false}={}){
  const link=typeof draft.url==='string'&&draft.url?draft.url:'';
  const linked=link?linkedFile(link):null,fetching=linked?.file?`Downloading the file from ${hostOf(link)}…`:`Importing the article from ${hostOf(link)}…`;
  importing=!!link;
  $('line').textContent=link?fetching:'Preparing your text…';
  document.title=(linked?.file?'Preparing your book':link?'Importing the article':'Preparing your text')+' · Tinct';
  cover(draft.title||hostOf(link),draft.author);
  const back=fromFile?{back:'/library?sharedReader=1&own=file',backLabel:'Open the library'}:{back:'/byob',backLabel:'Back to your text'};
  progress(.08);
  let engineApi;
  try{engineApi=await ready();}catch{fail('This text could not be added. Try again.',back);return;}
  if(!engineApi)return;
  // A link: the article is imported now (own-add.js draftFromLink); a page with no text says so, and the link stays kept.
  if(link){
    if(linked.file&&!await mayAdd(engineApi,linked.name,draft.rights))return;
    try{draft=await draftFromLink(draft);}
    catch(error){
      // A link to a PDF or EPUB (Anders, 11 Nov 2026): the file is fetched once, kept as /byob keeps a chosen
      // file, and added on the file path, once the rights are confirmed.
      if(isFileLink(error)){
        if(!await mayAdd(engineApi,linked.name,draft.rights))return;
        $('line').textContent=`Downloading the file from ${hostOf(link)}…`;
        let file;try{file=await importFile(link);}catch(failed){fail(message(failed,'Tinct could not open this file. Download it and add it instead.'),back);return;}
        if(!await putHandoff(file)){fail('This browser could not keep the file. Download it and add it instead.',back);return;}
        // Retry the downloaded file directly after the link draft is cleared.
        if(preview)history.replaceState(history.state,'','/preparing?own=file&sharedReader=1');
        await clearPasteHandoff();importing=false;
        await addFile({file});
        return;
      }
      fail(message(error,'Tinct could not import this page. Paste the article text instead.'),back);return;
    }
    const tooLong=pasteTooLong(htmlText(draft.html),{imported:true});if(tooLong){fail(tooLong,back);return;}
    importing=false;$('line').textContent='Preparing your text…';cover(draft.title,draft.author);progress(.2);
  }
  try{
    const file=pasteBook(draft);
    const added=await savePastedText(engineApi,file,{title:draft.title,author:draft.author,progress});
    if(fromFile)await takeHandoff();else await clearPasteHandoff();
    noteAdded(added.key);
    location.replace(added.href);
  }catch(error){fail(message(error,'This text could not be added. Try again.'),back);}
}

async function addFile(entry){
  const file=entry.file;
  // A .txt file is text: added as a pasted text, as the library pop-up does.
  if(/\.txt$/i.test(file.name)||file.type==='text/plain'){
    let plain='';try{plain=await file.text();}catch{/* below */}
    if(!plain.trim()){fail('This text file is empty.',{back:'/byob',backLabel:'Back'});return;}
    const cleaned=cleanPaste({plain});
    await addText({html:cleaned.html,title:cleaned.title||titleFromName(file.name),author:cleaned.author,uid:''},{fromFile:true});
    return;
  }
  const ext=(String(file.name).match(/\.([a-z0-9]{1,5})$/i)?.[1]||'').toUpperCase();
  $('line').textContent='Preparing your book…';document.title='Preparing your book · Tinct';
  cover(titleFromName(file.name),'',ext);
  const back={back:'/library?sharedReader=1&own=file',backLabel:'Open the library'};
  progress(.08);
  let engineApi,guest=false;
  try{
    // A signed-out reader's first PDF opens without an account, kept in this browser only (guest-pdf.js).
    if(!signedInCookie()&&guestMayAdd(file)){engineApi=await loadFileEngine();guest=!engineApi.accountId();}
    if(!guest)engineApi=await ready();
  }catch{fail('This file could not be opened. Choose another file.',back);return;}
  if(!engineApi)return;
  if(!guest&&!await mayAdd(engineApi,file.name,entry.rights))return;
  try{
    const read=await engineApi.readFile(file);
    if(read.error){fail(read.error,{back:'/byob',backLabel:'Choose another file'});return;}
    // Named a PDF, but its bytes are something else: that needs the account.
    if(guest&&read.kind!=='pdf'){signIn();return;}
    if(!engineApi.rightsConfirmed()){
      // A guest's first PDF: the line was shown where it was chosen (entry.rights), and is recorded as the dialog's is.
      if(entry.rights)engineApi.confirmRights();
      else{location.replace('/byob');return;}
    }
    progress(.3);
    const {kept,opened}=await keepOwnFile(engineApi,file,read,{progress});
    if(guest){
      if(!kept||!noteGuestPdf(read.key,(await engineApi.library.get(read.key))?.title||titleFromName(file.name))){
        fail('This browser could not save the file. Check your available storage and try again.',{back:'/byob',backLabel:'Choose another file'});return;
      }
      await takeHandoff();
      location.replace(guestPdfHref(read.key.slice(read.key.indexOf(':')+1)));
      return;
    }
    // Leave the original handoff in place. Retry reloads it after the reader
    // has made room, without opening the legacy viewer or choosing a file again.
    if(!kept&&preview){
      fail('This browser could not save the file. Check your available storage and try again.',{back:'/byob',backLabel:'Choose another file'});
      return;
    }
    // The original library can still open an unkept file in its viewer.
    if(!kept){location.replace('/lab/addbook/?mode=file&handoff=1');return;}
    await takeHandoff();
    noteAdded(read.key);
    location.replace(importedReaderHref(opened.href,preview));
  }catch(error){fail(message(error,'This file could not be opened. Choose another file.'),back);}
}

/**
 * Several files kept together (bulk adding, 9 Nov 2026): the library's own queue adds them
 * (/library?own=file takes them all; add-to-tinct.js), after the same account checks as one file,
 * with the rights line shown on /byob or sign-in recorded as for one file. It ends on My shelf.
 */
async function addFiles(entry){
  $('line').textContent='Preparing your books…';document.title='Preparing your books · Tinct';
  progress(.08);
  let engineApi;
  try{engineApi=await ready();}catch{fail('These files could not be opened. Choose them again.',{back:'/byob',backLabel:'Choose files again'});return;}
  if(!engineApi)return;
  if(!engineApi.rightsConfirmed()&&entry.rights)engineApi.confirmRights();
  location.replace('/library?sharedReader=1&own=file');
}

async function main(){
  if(own==='file'){
    const entry=await peekHandoffEntry();
    if(entry?.files?.length>1){await addFiles(entry);return;}
    if(entry){await addFile(entry);return;}
  }else{
    const draft=await peekPasteHandoff();
    if(draft){await addText(draft);return;}
  }
  // Nothing waiting (already added, or kept too long ago): My shelf, where added books are.
  location.replace(SHELF);
}
void main();
