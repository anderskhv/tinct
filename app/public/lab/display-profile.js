const KEY='tinct:display-profile'
// The Android app adds this to its user agent on a known e-reader (MainActivity.java).
const EINK_DEVICE=/\bTinctEink\//
export function readEinkProfile(){
 try {
  const query=new URLSearchParams(location.search).get('eink');if(query==='1'||query==='0')return query==='1'
  // No choice saved: on in the Android app on a known e-reader (TinctEink/ in its user agent, MainActivity.java).
  const stored=localStorage.getItem(KEY);if(stored===null)return EINK_DEVICE.test(navigator.userAgent||'')
  return stored==='eink'
 } catch { return false }
}
/**
 * Whether the screen is an e-ink panel: the e-ink profile is on, or this is the Android app on a known e-reader.
 * Unlike the profile, choosing Light, White, Book or Night in the reader does not turn it off: an e-reader's panel
 * stays greyscale whatever paper is picked (Anders, 1 Dec 2026: Night and White were grainy and dim on the device).
 */
export function readEinkPanel(){
 try { return readEinkProfile()||EINK_DEVICE.test(navigator.userAgent||'') } catch { return false }
}
/**
 * `data-eink-paper` is what the shared e-ink sheet (display-profile.css) paints on a panel: `light` (flat white paper,
 * near-black ink) or `night` (flat black paper, near-white ink). Night is the reader's dark theme (`data-theme="dark"`,
 * set by LabApp); the e-ink profile itself is always light. No panel, no attribute: phones and the web are unchanged.
 */
export function einkPaper(panel,eink,theme){
 if(!panel)return null
 return !eink&&theme==='dark'?'night':'light'
}
function syncPaper(){
 const root=document.documentElement
 const paper=einkPaper(root.dataset.einkPanel==='true',root.dataset.eink==='true',root.getAttribute('data-theme'))
 if(paper){if(root.dataset.einkPaper!==paper)root.dataset.einkPaper=paper}else if(root.hasAttribute('data-eink-paper'))root.removeAttribute('data-eink-paper')
 if(paper)postPanel(paper)
}
// On an e-reader the Android status bar follows the paper (TinctStatusBarPlugin.java). A web page or a phone has no
// panel, and a page outside the app has no Capacitor bridge, so both skip this.
let lastPosted=null
function postPanel(paper){
 if(paper===lastPosted)return
 try{
  const cap=window.Capacitor
  if(!cap||typeof cap.nativePromise!=='function'||(typeof cap.isNativePlatform==='function'&&!cap.isNativePlatform()))return
  lastPosted=paper
  cap.nativePromise('TinctStatusBar','setPaper',{paper}).catch(()=>{lastPosted=null})
 }catch{}
}
// The panel's library is set in Playfair Display and EB Garamond (display-profile.css). Pages that do not already
// link Tinct's fonts (the library) get them on a panel only, so phones and the web load and render nothing new.
function loadPanelFonts(){
 if(document.querySelector('link[href^="/fonts/tinct-fonts.css"]'))return
 const link=document.createElement('link');link.rel='stylesheet';link.href='/fonts/tinct-fonts.css';link.dataset.panelFonts='';document.head.appendChild(link)
}
export function applyEinkProfile(enabled){
 const root=document.documentElement
 root.toggleAttribute('data-eink',enabled)
 if(enabled)root.setAttribute('data-eink','true')
 const panel=enabled||readEinkPanel()
 root.toggleAttribute('data-eink-panel',panel)
 if(panel)root.setAttribute('data-eink-panel','true')
 syncPaper()
 if(panel)loadPanelFonts()
 if(window.__TINCT_PLATFORM){window.__TINCT_PLATFORM.isEink=enabled;window.__TINCT_PLATFORM.isEinkPanel=panel}
 window.dispatchEvent(new CustomEvent('tinct:display-profile',{detail:{eink:enabled,panel}}))
}
export function setEinkProfile(enabled){
 try{localStorage.setItem(KEY,enabled?'eink':'normal');const url=new URL(location.href);if(url.searchParams.has('eink')){url.searchParams.delete('eink');history.replaceState(history.state,'',url)}}catch{}
 applyEinkProfile(enabled)
}
if(typeof document!=='undefined'){
 if(!document.querySelector('link[data-display-profile]')){
  const style=document.createElement('link');style.rel='stylesheet';style.href='/lab/display-profile.css';style.dataset.displayProfile='';document.head.appendChild(style)
 }
 const query=new URLSearchParams(location.search).get('eink')
 if(query==='1'||query==='0')setEinkProfile(query==='1');else applyEinkProfile(readEinkProfile())
 addEventListener('storage',event=>{if(event.key===KEY)applyEinkProfile(readEinkProfile())})
 // The reader switches Light and Night by `data-theme`; the panel's paper follows it.
 if(typeof MutationObserver==='function')new MutationObserver(syncPaper).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','data-eink']})
}
