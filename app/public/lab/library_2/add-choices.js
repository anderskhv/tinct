// Small parts of "Add your own": the title, how files are routed, how a link is read, the file named on the rights
// step. The library's pop-up and signed-out sheet are one page since 27 Dec 2026 (add-entry.js); /byob still shows the
// three choices of 9 Nov 2026 (its own markup, named here) and the "Insert link" form.
import {articleUrl} from './paste-text.js?v=20261109add3';

export const ADD_TITLE='Add your own';
export const LINK_COPY={title:'Insert link',label:'Link to an article',add:'Add',back:'Back',invalid:'Enter the address of a web page, such as https://example.com/article.'};
/** /byob's three choices, in their order. */
export const CHOICES=[
 {id:'upload',label:'Upload',line:'PDF, EPUB, text'},
 {id:'link',label:'Insert link',line:'An article online'},
 {id:'paste',label:'Paste text',line:'Any text you copied'},
];
const svg=(paths,cls='')=>`<svg${cls?` class="${cls}"`:''} viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
let ids=0;

/** The file about to be added, by name, on a card of its own above what adding it means (26 Dec 2026). */
export function fileCard(name){
 const card=make('p','own-file-card');
 card.append(make('strong','',name));return card;
}

/** What adding a file means, above the rights confirmation: the pop-up's and /preparing's. */
export const RIGHTS_INTRO={
 one:'Tinct opens this here and keeps a private copy in your account, so you can open it on your other devices. It is never shared.',
 several:'Tinct opens these here and keeps private copies in your account, so you can open them on your other devices. They are never shared.',
};

/** Where chosen or dropped files go: none, the one-file path, or the queue (own-queue.js). */
export function filesRoute(list){
 const n=[...(list||[])].filter(Boolean).length;
 return n===0?'none':n===1?'one':'several';
}

/**
 * What the link field holds as the address to import: {url} or {error}. A missing "https://" is added
 * (people often copy "example.com/article"); anything else that is not one web address is refused.
 */
export function linkInput(value){
 const t=String(value||'').trim();
 if(!t)return {error:''};
 const url=articleUrl(t)||(!/^[a-z][a-z0-9+.-]*:/i.test(t)&&/^[^\s/]+\.[^\s/.]{2,}(\/\S*)?$/.test(t)?articleUrl('https://'+t):'');
 return url?{url}:{error:LINK_COPY.invalid};
}

/**
 * A paste that is one link and nothing else, as the link to import (or ''). Paste text hands such a
 * paste to Insert link (decision 9 Nov 2026), so a link always shows the step that imports it.
 */
export const pastedLink=({plain='',text=''}={})=>articleUrl(plain)||(!String(plain).trim()?articleUrl(text):'');

/** The back chevron for a step's head (Insert link, Paste text): back to the three choices. */
export function backButton(onBack,cls='add-own-back'){
 const b=make('button',cls);b.type='button';b.setAttribute('aria-label',LINK_COPY.back);
 b.innerHTML=svg('<path d="m15 5-7 7 7 7"/>');
 b.addEventListener('click',()=>onBack());
 return b;
}

/**
 * The "Insert link" form: one field labelled "Link to an article" and an Add button (disabled while
 * empty). `onSubmit(url)` gets a checked address; a wrong one shows why under the field.
 * Returns {el, input, add, alert, show(message), busy(on), focus()}.
 */
export function linkForm({value='',message='',onSubmit,inputClass='',buttonClass='',actionsClass=''}){
 const el=make('form','add-link');el.noValidate=true;
 const n=++ids;
 const label=make('label','add-link__label',LINK_COPY.label);label.htmlFor=`add-link-${n}`;
 const input=make('input',`add-link__input${inputClass?' '+inputClass:''}`);input.id=label.htmlFor;
 Object.assign(input,{type:'url',inputMode:'url',autocomplete:'url',spellcheck:false,placeholder:'https://',value:String(value||'')});
 input.setAttribute('autocapitalize','off');
 const alert=make('p','own-link-error',message);alert.setAttribute('role','alert');
 const add=make('button',`add-link__add${buttonClass?' '+buttonClass:''}`,LINK_COPY.add);add.type='submit';
 const actions=make('div',`add-link__actions${actionsClass?' '+actionsClass:''}`);actions.append(add);
 el.append(label,input,alert,actions);
 let busy=false;
 const sync=()=>{add.disabled=busy||!input.value.trim();};
 input.addEventListener('input',()=>{alert.textContent='';sync();});
 el.addEventListener('submit',event=>{
  event.preventDefault();
  if(add.disabled)return;
  const read=linkInput(input.value);
  if(!read.url){alert.textContent=read.error||LINK_COPY.invalid;input.focus();return;}
  input.value=read.url;
  onSubmit?.(read.url);
 });
 sync();
 return {el,input,add,alert,
  show:text=>{alert.textContent=text||'';},
  busy:on=>{busy=!!on;input.readOnly=busy;sync();},
  focus:()=>{input.focus({preventScroll:true});try{input.setSelectionRange(input.value.length,input.value.length);}catch{/* type=url */}},
 };
}
