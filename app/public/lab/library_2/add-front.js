// "Add your own" without a window (Anders, 27 Dec 2026: style D, "lets do that style"): the library's front itself
// turns into the paste line. The featured book's words step aside and come back, with the reader's scroll place, on
// Cancel. Where the front is not showing (My shelf, search), the same line stands on the darkened room.
/** The front, when it can be shown: the hero in the page's own flow, under no open search, menu or collection. */
function front(){
 const hero=document.getElementById('hero');
 if(!hero||document.documentElement.classList.contains('collection-conjecture')||!hero.getClientRects().length||hero.closest('[inert],[hidden]'))return null;
 if([...document.querySelectorAll('#search-panel,#library-menu,#book-overlay')].some(panel=>!panel.hidden))return null;
 // My shelf and a collection cover the front with a page of their own.
 const box=hero.getBoundingClientRect(),y=scrollY+box.top;
 return y<innerHeight/2&&box.height>300?hero:null;
}
/** Seat `layer` (a fixed, full-screen dialog layer holding `box`). Returns the undo, to call when it closes. */
export function seatOnFront(layer){
 const root=document.documentElement,hero=front(),from=scrollY;
 layer.classList.add('add-front');layer.dataset.front=String(!!hero);
 const fit=()=>{
  // The line stands above the scene's dots and the first shelf (a phone's scene runs on behind both).
  const floors=hero?[hero,...document.querySelectorAll('.hero-dots,#shelves h2')].map((node,index)=>node.getClientRects().length?node.getBoundingClientRect()[index?'top':'bottom']:Infinity):[Infinity];
  const floor=Math.max(0,innerHeight-Math.min(innerHeight,...floors));
  layer.style.setProperty('--front-floor',`${Math.min(floor,innerHeight*.35)}px`);
 };
 if(hero){root.classList.add('adding-own');if(from)scrollTo({top:0,behavior:'instant'});}
 fit();addEventListener('resize',fit);
 const overflow=root.style.overflow;root.style.overflow='hidden';
 return ()=>{
  removeEventListener('resize',fit);root.style.overflow=overflow;
  if(!hero)return;
  root.classList.remove('adding-own');if(from)scrollTo({top:from,behavior:'instant'});
 };
}
