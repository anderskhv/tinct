// Library funnel: landing_view, pageview and visible-time durations for /library.
// Same wire format and rules as src/utils/funnel.ts (which the reader uses): events are queued
// and sent to /api/events with sendBeacon, fire and forget, never blocking the page. Only an
// anonymous device id, a per-tab session id and the page path are sent.
// Off on localhost and in automated browsers so QA runs do not pollute the numbers.
// Tinct's own testing (?internal=1, see ../internal-traffic.js) still sends, marked internal: true.
import {isInternal} from '../internal-traffic.js';
const DEVICE_KEY='tinct-lab-device-id',SESSION_KEY='tinct-funnel-session',ONCE_KEY='tinct:funnel-once';
// Visible time goes up every 5 minutes and in full on hide/pagehide (one analytics row each).
export const BEAT_MS=5*60_000;
const FLUSH_MS=4000,BATCH=10;
// The campaign and click-id parameters a touch records: src/utils/attribution.ts TRACKED_PARAMS, same storage keys.
export const TRACKED_PARAMS=['utm_source','utm_medium','utm_campaign','utm_term','utm_content','gclid','fbclid','msclkid','ttclid','rdt_cid'];
const FIRST_TOUCH_KEY='tinct:first-touch',LAST_TOUCH_KEY='tinct:last-touch';
const newId=()=>{try{if(crypto.randomUUID)return crypto.randomUUID();}catch{}return `${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`.padEnd(16,'0');};
const memory={device:null,session:null,once:new Set()};
function stored(store,key,make){try{let v=store.getItem(key);if(!v){v=make();store.setItem(key,v);}return v;}catch{return null;}}
export const deviceId=()=>stored(localStorage,DEVICE_KEY,newId)||(memory.device??=newId());
export const sessionId=()=>(stored(sessionStorage,SESSION_KEY,()=>newId().replace(/-/g,''))||(memory.session??=newId().replace(/-/g,''))).replace(/-/g,'');
// The visitor's touch is kept on the device as the reader and the scene pages keep it (src/utils/attribution.ts
// captureAttribution), so an ad's landing on /library?book=… still names its campaign in the reader and at sign-up
// (11 Dec 2026; before, the library sent only this address's utm tags, no click id, and kept nothing). The landing
// path is the address and its book, never the rest of the query.
const readTouch=(store,key)=>{try{const raw=store.getItem(key);return raw?JSON.parse(raw):null;}catch{return null;}};
export function captureTouch(store,{search,pathname,referrer,now=new Date().toISOString()}){
  const params=new URLSearchParams(search),captured={};
  for(const key of TRACKED_PARAMS){const value=params.get(key);if(value)captured[key]=value.slice(0,250);}
  if(!Object.keys(captured).length&&!referrer)return;
  const book=params.get('book');
  const snapshot={landing_path:pathname+(book?`?book=${encodeURIComponent(book.slice(0,80))}`:''),landing_referrer:referrer?referrer.slice(0,250):undefined,first_seen_at:now,last_seen_at:now,...captured};
  try{
    if(!readTouch(store,FIRST_TOUCH_KEY))store.setItem(FIRST_TOUCH_KEY,JSON.stringify(snapshot));
    // A new campaign's touch drops the older campaign's tags (src/utils/attribution.ts withoutOlderCampaign).
    const previous=readTouch(store,LAST_TOUCH_KEY);
    if(previous&&TRACKED_PARAMS.some(key=>captured[key]))for(const key of TRACKED_PARAMS)delete previous[key];
    store.setItem(LAST_TOUCH_KEY,JSON.stringify({...previous,...snapshot,first_seen_at:previous?.first_seen_at||snapshot.first_seen_at,last_seen_at:snapshot.last_seen_at}));
  }catch{}
}
export const storedAttribution=store=>({first_touch:readTouch(store,FIRST_TOUCH_KEY),last_touch:readTouch(store,LAST_TOUCH_KEY)});
function attribution(){try{return storedAttribution(localStorage);}catch{return {first_touch:null,last_touch:null};}}
export function createLibraryFunnel(deps){
  let queue=[],timer=null,beat=null,visibleSince=null;
  const flush=()=>{
    if(timer!==null){clearTimeout(timer);timer=null;}
    while(queue.length){
      let events=queue.splice(0,20);
      try{if(deps.internal?.())events=events.map(event=>({...event,props:{...event.props,internal:true}}));}catch{}
      try{deps.send(JSON.stringify({deviceId:deps.deviceId(),sessionId:deps.sessionId(),surface:'library',path:deps.path(),referrer:deps.referrer(),attribution:deps.attribution(),events}));}catch{}
    }
  };
  const track=(name,props={})=>{
    try{
      if(!deps.enabled())return;
      queue.push({name,props});
      if(queue.length>=BATCH)flush();else if(timer===null)timer=setTimeout(flush,FLUSH_MS);
    }catch{}
  };
  const once=(name,props)=>{try{if(!deps.enabled()||deps.once.has(name))return;deps.once.add(name);track(name,props);}catch{}};
  const takeVisible=()=>{const now=deps.now(),ms=visibleSince===null?0:now-visibleSince;if(visibleSince!==null)visibleSince=now;return ms;};
  const duration=()=>{const ms=takeVisible();if(ms>=1000)track('page_duration',{duration_ms:Math.round(ms)});};
  const visibility=visible=>{try{if(visible){if(visibleSince===null)visibleSince=deps.now();return;}duration();visibleSince=null;flush();}catch{}};
  const start=()=>{
    try{
      if(!deps.enabled())return;
      track('pageview');
      // The first funnel step: someone reached the library. Counted once per tab session, not per reload.
      if(!deps.sessionSeen.has('landing_view')){deps.sessionSeen.add('landing_view');track('landing_view');}
      visibleSince=deps.visible()?deps.now():null;
      beat=setInterval(duration,BEAT_MS);
    }catch{}
  };
  return {track,once,flush,start,visibility,stop(){if(beat!==null)clearInterval(beat);beat=null;}};
}
function browserDeps(){
  const seen=new Set();
  return {
    enabled:()=>!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)&&!navigator.webdriver,
    internal:()=>isInternal(),
    deviceId,sessionId,path:()=>location.pathname,referrer:()=>document.referrer,attribution,
    visible:()=>document.visibilityState!=='hidden',now:()=>Date.now(),
    sessionSeen:{has:n=>{try{return sessionStorage.getItem('tinct-funnel-seen-'+n)==='1'||seen.has(n);}catch{return seen.has(n);}},add:n=>{seen.add(n);try{sessionStorage.setItem('tinct-funnel-seen-'+n,'1');}catch{}}},
    once:{has:n=>{try{return JSON.parse(localStorage.getItem(ONCE_KEY)||'[]').includes(n);}catch{return memory.once.has(n);}},add:n=>{memory.once.add(n);try{const l=JSON.parse(localStorage.getItem(ONCE_KEY)||'[]');if(!l.includes(n))localStorage.setItem(ONCE_KEY,JSON.stringify([...l,n]));}catch{}}},
    send:body=>{
      const url='/api/events';
      if(typeof navigator.sendBeacon==='function'&&navigator.sendBeacon(url,new Blob([body],{type:'text/plain;charset=UTF-8'})))return;
      fetch(url,{method:'POST',keepalive:true,body,headers:{'Content-Type':'text/plain;charset=UTF-8'}}).catch(()=>{});
    },
  };
}
export function startLibraryFunnel(){
  // Before the library's own script tidies the address (its book link, its add and shelf parameters).
  try{captureTouch(localStorage,{search:location.search,pathname:location.pathname,referrer:document.referrer});}catch{}
  const client=createLibraryFunnel(browserDeps());
  document.addEventListener('visibilitychange',()=>client.visibility(document.visibilityState!=='hidden'));
  addEventListener('pagehide',()=>client.visibility(false));
  client.start();
  // Other library modules report events without importing this one (it loads on its own tag).
  addEventListener('tinct:funnel',event=>{const {name,props}=event.detail||{};if(LIBRARY_EVENTS.has(name))client.track(name,props);});
  return client;
}
const LIBRARY_EVENTS=new Set(['book_intro_viewed']);
if(typeof window!=='undefined'&&typeof document!=='undefined'&&!window.__tinctNoFunnel)startLibraryFunnel();
