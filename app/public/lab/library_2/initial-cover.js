// Keep the first HTML cover in the same position as the interactive cover; a first visit shows the featured
// cover (its 1080 px @2x file, the one the hero draws; the tag is book-cover.js COVER_ART_TAG) at once; a returning reader's remembered desk (boot.js deskPlaceholder) is drawn
// into the hero as soon as the hero and the book overlay are parsed, before the rest of the page.
window.__library2Bleed?.start();window.__library2Layout();if(window.__library2Boot&&!window.__library2Boot.hint&&!window.__library2Boot.book&&!window.__library2Boot.collection)document.getElementById("hero-cover-preview").src="/covers/v2/frankenstein@2x.webp?v=20261201";
try{window.__library2Boot?.desk?.paint(document.getElementById("hero"));}catch{}
