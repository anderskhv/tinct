// "Add your own" as one page (approved drawing, Anders, 27 Dec 2026): a link or text pasted where you would read
// it, or a file chosen. Shared by the library's pop-up (add-to-tinct.js) and the signed-out sheet (own-start.js).
// Nothing is routed here: `onAdd({url}|{draft})` and `onFile()` are each caller's own.
import {pasteBox} from './paste-box.js?v=20261109add3';
import {linkHtml} from './paste-text.js?v=20261109add3';
import {ADD_TITLE,LINK_COPY,linkInput} from './add-choices.js?v=20261227window';

const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
export const ENTRY_COPY={paste:'Paste a link or text',file:'choose a file',kinds:'PDF, EPUB or text',add:'Add'};

/**
 * `heading`: the dialog's h2. It says "Add your own" until there is text, then it is that text's title, edited in
 * place. `link` or `draft` ({html,title,author} or {plain,title}) shows what was kept. `canPaste` false (the shared
 * reader off) leaves the file alone. Returns {parts, paste, add, show(message), busy(on), focus(), empty()}.
 */
export function addEntry({heading,onFile,onAdd,onState=()=>{},canPaste=true,link='',draft=null,message='',note='',action=ENTRY_COPY.add}){
 const alert=make('p','own-paste-error',message);alert.setAttribute('role','alert');
 const foot=make('div','tui-dialog__actions add-entry__foot');
 const file=make('button','add-entry__file',ENTRY_COPY.file);file.type='button';file.addEventListener('click',()=>onFile());
 const files=make('span','add-entry__files');files.append(canPaste?'or ':'',file,make('span','add-entry__kinds',` · ${ENTRY_COPY.kinds}`));
 foot.append(files);
 if(!canPaste){heading.textContent=ADD_TITLE;return {parts:[alert,foot],paste:null,add:null,show:text=>{alert.textContent=text||'';},busy(){},focus:()=>file.focus({preventScroll:true}),empty:()=>true};}
 const paste=pasteBox({heading,placeholder:ADD_TITLE});
 paste.box.dataset.placeholder=ENTRY_COPY.paste;paste.box.setAttribute('aria-label',ENTRY_COPY.paste);
 const kept=make('span','add-entry__note',note);
 const add=make('button','tui-btn tui-btn--primary own-paste-save',action);add.type='button';
 foot.append(add);if(note)foot.append(kept);
 let busy=false;
 // One address and nothing else, with or without its https://, is a link; anything else is text.
 const url=()=>{const read=paste.read();if(read.url)return read.url;return /\s/.test(read.text.trim())?'':linkInput(read.text).url||'';};
 const sync=()=>{
  // A single word may still become an address: only words open the page, so typing a link never makes it jump.
  const none=paste.empty(),text=!none&&/\s/.test(paste.read().text.trim());
  add.disabled=none||busy;add.hidden=none;files.hidden=!none;kept.hidden=none||!note;
  // One line for a link; a text opens it into a page.
  paste.wrap.dataset.lines=text?'page':'one';
  // The heading is a title to edit only when there is a text for it to name.
  heading.dataset.named=String(text);paste.title.contentEditable=text?'true':'false';
  if(text)paste.title.removeAttribute('tabindex');
  onState(none?'choose':'paste');
 };
 const go=()=>{if(add.disabled)return;const address=url();
  if(!address&&/^(https?:|www\.)\S*$/i.test(paste.read().text.trim())){alert.textContent=LINK_COPY.invalid;return;}
  onAdd(address?{url:address}:{draft:paste.read()});};
 add.addEventListener('click',go);
 paste.box.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.isComposing&&url()){event.preventDefault();go();}});
 if(draft?.plain!==undefined)paste.showPasted(draft.plain,draft.title);
 else if(draft)paste.restore(draft);
 else if(link)paste.restore({html:linkHtml(link),title:'',author:''});
 paste.onChange(()=>{alert.textContent='';sync();});
 sync();
 return {parts:[paste.meta,paste.wrap,alert,foot],paste,add,empty:paste.empty,
  show:text=>{alert.textContent=text||'';},
  busy:on=>{busy=!!on;paste.box.contentEditable=busy?'false':'true';sync();},
  // A phone's keyboard stays down until the page is tapped.
  focus:()=>{if(paste.empty()&&globalThis.matchMedia?.('(pointer:coarse)').matches)return;paste.focus();}};
}
