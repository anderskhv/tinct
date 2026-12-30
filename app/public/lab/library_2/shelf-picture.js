// A picture of the library as it stands on screen, for the phone's book opening (leather book step 6). The opening is
// drawn by the reader's page, which cannot see the library; on a phone without a view transition that holds the
// library's own picture (WebKit: every iPhone browser) the reader dims and blurs this picture behind the book as the
// design dims the shelf (delight.js S.phonemorph: brightness 1 → .38, blur 0 → 4 px). It is drawn from the page's own
// parts: backgrounds, images, canvases, video frames and text, in paint order, at the screen's size. `skip` (the cover
// that was tapped) is left out: the opening draws it as the book. Null when the page cannot be drawn (a tainted canvas).

const visibleBox = (r, W, H) => r.width > 0 && r.height > 0 && r.right > 0 && r.bottom > 0 && r.left < W && r.top < H;
const clear = c => !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c);

function radii(cs, r) {
  const v = k => Math.min(parseFloat(cs[k]) || 0, r.width / 2, r.height / 2);
  return [v('borderTopLeftRadius'), v('borderTopRightRadius'), v('borderBottomRightRadius'), v('borderBottomLeftRadius')];
}
function box(x, r, rad) {
  x.beginPath();
  if (rad.some(Boolean) && x.roundRect) x.roundRect(r.left, r.top, r.width, r.height, rad); else x.rect(r.left, r.top, r.width, r.height);
}
// object-fit and object-position (centre only) for an image, a canvas or a video frame.
function drawFitted(x, src, sw, sh, r, fit, pos) {
  if (!sw || !sh) return;
  if (fit === 'cover' || fit === 'contain') {
    const k = fit === 'cover' ? Math.max(r.width / sw, r.height / sh) : Math.min(r.width / sw, r.height / sh);
    const w = sw * k, h = sh * k;
    const [px, py] = (pos || '50% 50%').split(' ').map(p => p.endsWith('%') ? parseFloat(p) / 100 : .5);
    x.save(); x.beginPath(); x.rect(r.left, r.top, r.width, r.height); x.clip();
    x.drawImage(src, r.left + (r.width - w) * px, r.top + (r.height - h) * (py ?? .5), w, h);
    x.restore();
  } else x.drawImage(src, r.left, r.top, r.width, r.height);
}
function drawText(x, node, cs, W, H, alpha) {
  const text = node.textContent;
  if (!text || !text.trim()) return;
  x.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  x.fillStyle = cs.color;
  x.globalAlpha = alpha;
  x.textBaseline = 'alphabetic';
  spaced(x, cs);
  const upper = cs.textTransform === 'uppercase';
  const size = parseFloat(cs.fontSize) || 16;
  const range = document.createRange();
  // Word by word, each at its own place on its own line.
  const re = /\S+/g;
  let m;
  while ((m = re.exec(text))) {
    range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length);
    const r = range.getBoundingClientRect();
    if (!visibleBox(r, W, H)) continue;
    const word = upper ? m[0].toUpperCase() : m[0];
    const base = r.top + (r.height + size * .7) / 2;
    x.fillText(word, r.left, base, r.width + 1);
  }
}

// Spaced capitals ("9 BOOKS FOUND") keep their spacing; each word is still drawn into its own box.
function spaced(x, cs) {
  if ('letterSpacing' in x) x.letterSpacing = cs.letterSpacing && cs.letterSpacing !== 'normal' ? cs.letterSpacing : '0px';
}
// A box the page keeps out of sight: a label for screen readers only (.sr-only, clipped to nothing) and what is inside it.
// Its words were drawn at full size (the search field's "Search" over its ×, Anders's iPhone, 30 Dec 2026).
function outOfSight(cs, r) {
  if (/rect\(\s*0(px)?[\s,]+0(px)?[\s,]+0(px)?[\s,]+0(px)?\s*\)/.test(cs.clip || '')) return true;
  return cs.overflow !== 'visible' && (r.width <= 1 || r.height <= 1);
}
// A text field and a list choice show their words, which are not text in the page: the field's value (or its placeholder,
// in the placeholder's colour) and the choice's selected option (the search's "Jungle" and "Any language" went missing).
function drawField(x, el, cs, r, alpha) {
  let text = '', colour = cs.color;
  if (el.tagName === 'SELECT') text = el.options[el.selectedIndex]?.text || '';
  else if (el.tagName === 'TEXTAREA' || !/^(checkbox|radio|range|color|file|hidden|button|submit|reset|image|password)$/i.test(el.type || 'text')) {
    text = el.value;
    if (!text && el.placeholder) {
      text = el.placeholder;
      let hint = '';
      try { hint = getComputedStyle(el, '::placeholder').color; } catch { /* not supported */ }
      colour = hint && hint !== cs.color ? hint : cs.color;
      if (!hint || hint === cs.color) alpha *= .55;
    }
  }
  text = text.replace(/\s+/g, ' ').trim();
  if (!text) return;
  const padL = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.borderLeftWidth) || 0);
  const padR = (parseFloat(cs.paddingRight) || 0) + (parseFloat(cs.borderRightWidth) || 0);
  const size = parseFloat(cs.fontSize) || 16;
  x.save();
  x.beginPath(); x.rect(r.left + padL, r.top, Math.max(0, r.width - padL - padR), r.height); x.clip();
  x.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  x.fillStyle = colour; x.globalAlpha = alpha; x.textBaseline = 'alphabetic';
  spaced(x, cs);
  x.fillText(cs.textTransform === 'uppercase' ? text.toUpperCase() : text, r.left + padL, r.top + (r.height + size * .7) / 2);
  x.restore();
}

// An inline SVG (icons) as a picture: loaded before the drawing starts.
function svgImages(W, H) {
  const list = [];
  for (const svg of document.querySelectorAll('body svg')) {
    const r = svg.getBoundingClientRect();
    if (!visibleBox(r, W, H)) continue;
    const copy = svg.cloneNode(true), cs = getComputedStyle(svg);
    copy.setAttribute('width', r.width); copy.setAttribute('height', r.height);
    // The icons' paint comes from the page's styles: carried onto the copy.
    const from = [svg, ...svg.querySelectorAll('*')], to = [copy, ...copy.querySelectorAll('*')];
    from.forEach((node, i) => { const c = getComputedStyle(node); for (const k of ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'opacity']) to[i].style.setProperty(k, c.getPropertyValue(k)); });
    if (!copy.getAttribute('xmlns')) copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    copy.setAttribute('color', cs.color);
    copy.style.color = cs.color;
    const im = new Image();
    list.push(new Promise(ok => { im.onload = () => ok([svg, im]); im.onerror = () => ok(null); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(copy).replace(/currentColor/g, cs.color)); }));
  }
  return Promise.all(list).then(pairs => new Map(pairs.filter(Boolean)));
}

// `info.tone` is set to the picture's mean colour: what the reader shows in the picture's place for the frame or two
// its decoding takes (the reader's light paper stood there, one white frame between the dark shelf and the opening:
// WebKit on a slow machine, 17 Dec 2026).
// `keep(url)` stores the picture and answers whether it could: the page's drawn once and coded smaller until it is kept.
// Safari's storage held no more than 1.1 million characters beside the library's catalogue, and the picture of a Retina
// window with its card is 1.2 to 1.3 million: it was refused, and the library went grey under the flying book (Anders,
// 25 Dec 2026, Safari). Null when no size could be kept.
export const PICTURE_FITS = [[1, .7], [.75, .6], [.5, .7], [.5, .45]];
export async function shelfPicture({ skip = null, scale = 1, type = 'image/jpeg', quality = .82, info = null, keep = null, leave = null, ahead = false } = {}) {
  try {
    const icons = await svgImages(innerWidth, innerHeight);
    const W = innerWidth, H = innerHeight;
    const c = document.createElement('canvas');
    c.width = Math.round(W * scale); c.height = Math.round(H * scale);
    const x = c.getContext('2d');
    x.scale(scale, scale);
    const page = getComputedStyle(document.body).backgroundColor;
    x.fillStyle = clear(page) ? getComputedStyle(document.documentElement).backgroundColor || '#111' : page;
    x.fillRect(0, 0, W, H);
    // Fixed and raised parts (the top bar, overlays) are painted over the rest, as the page stacks them: by z-index, each
    // with its own raised parts (the hero's Read button showed through the bar when all were painted in page order).
    let later = [];
    const walk = (el, alpha, top = false) => {
      const cs = getComputedStyle(el);
      if (!top && el !== document.body && (cs.position === 'fixed' || cs.position === 'sticky' || (cs.position !== 'static' && (parseInt(cs.zIndex) || 0) > 0))) { later.push([el, alpha, parseInt(cs.zIndex) || 0]); return; }
      if (cs.display === 'none' || cs.visibility === 'hidden' && !el.children.length) return;
      const a = alpha * (parseFloat(cs.opacity) || (cs.opacity === '0' ? 0 : 1));
      if (a <= .01 || el === skip || leave?.includes(el)) return;
      if (el.getAttribute('aria-hidden') === 'true' && el.classList.contains('nr-opening')) return;
      const r = el.getBoundingClientRect();
      if (outOfSight(cs, r)) return;
      const shown = cs.visibility !== 'hidden' && visibleBox(r, W, H);
      if (shown) {
        x.globalAlpha = a;
        const rad = radii(cs, r);
        if (!clear(cs.backgroundColor)) { x.fillStyle = cs.backgroundColor; box(x, r, rad); x.fill(); }
        const bg = /url\("?([^")]+)"?\)/.exec(cs.backgroundImage);
        if (bg) {
          const im = new Image(); im.src = bg[1];
          if (im.complete && im.naturalWidth) { x.save(); box(x, r, rad); x.clip(); drawFitted(x, im, im.naturalWidth, im.naturalHeight, r, cs.backgroundSize === 'contain' ? 'contain' : 'cover', cs.backgroundPosition); x.restore(); }
        }
        const bw = parseFloat(cs.borderTopWidth) || 0;
        if (bw > 0 && !clear(cs.borderTopColor) && cs.borderTopStyle !== 'none') { x.lineWidth = bw; x.strokeStyle = cs.borderTopColor; box(x, { left: r.left + bw / 2, top: r.top + bw / 2, width: r.width - bw, height: r.height - bw }, rad); x.stroke(); }
        // A rule along the foot only (the search field's line): drawn as the page draws it.
        const fw = parseFloat(cs.borderBottomWidth) || 0;
        if (!bw && fw > 0 && !clear(cs.borderBottomColor) && cs.borderBottomStyle !== 'none') { x.fillStyle = cs.borderBottomColor; x.fillRect(r.left, r.bottom - fw, r.width, fw); }
        const tag = el.tagName;
        if (tag === 'IMG' && el.complete && el.naturalWidth) drawFitted(x, el, el.naturalWidth, el.naturalHeight, r, cs.objectFit, cs.objectPosition);
        else if (tag === 'CANVAS' && el.width) drawFitted(x, el, el.width, el.height, r, cs.objectFit, cs.objectPosition);
        else if (tag === 'VIDEO' && el.readyState >= 2) drawFitted(x, el, el.videoWidth, el.videoHeight, r, cs.objectFit, cs.objectPosition);
        else if (tag === 'svg' && icons.has(el)) { x.drawImage(icons.get(el), r.left, r.top, r.width, r.height); return; }
        else if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') { drawField(x, el, cs, r, a); return; }
      }
      if (cs.overflow !== 'visible' && !visibleBox(r, W, H)) return;
      for (const child of el.childNodes) {
        if (child.nodeType === 1) walk(child, a);
        else if (child.nodeType === 3 && shown !== false && cs.visibility !== 'hidden') drawText(x, child, cs, W, H, a);
      }
    };
    const stack = (el, alpha, top) => {
      later = [];
      walk(el, alpha, top);
      for (const [part, a] of later.sort((p, q) => p[2] - q[2])) stack(part, a, true);
    };
    stack(document.body, 1, false);
    x.globalAlpha = 1;
    if (info) try {
      const small = document.createElement('canvas'); small.width = small.height = 32;
      const y = small.getContext('2d', { willReadFrequently: true });
      y.imageSmoothingQuality = 'high'; y.drawImage(c, 0, 0, 32, 32);
      const d = y.getImageData(0, 0, 32, 32).data;
      let r = 0, g = 0, b = 0;
      for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
      info.tone = `rgb(${Math.round(r / 1024)},${Math.round(g / 1024)},${Math.round(b / 1024)})`;
    } catch { /* no tone: the reader keeps its own ground */ }
    if (ahead) return await codeAhead(c, type);
    if (!keep) return c.toDataURL(type, quality);
    return keepFrom(c, type, 0, keep);
  } catch {
    return null;
  }
}

const sized = (c, size) => {
  if (size >= 1) return c;
  const from = document.createElement('canvas'); from.width = Math.round(c.width * size); from.height = Math.round(c.height * size);
  const y = from.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(c, 0, 0, from.width, from.height);
  return from;
};
function keepFrom(c, type, first, keep) {
  for (const [size, fine] of PICTURE_FITS.slice(first)) {
    const url = sized(c, size).toDataURL(type, fine);
    if (keep(url)) return url;
  }
  return null;
}
// Drawn while the pointer rests on a cover or presses it, and coded off the main thread, so the tap has only to store it:
// drawing it after the tap took most of the 270 ms before the page changed (Anders, 25 Dec 2026). Nothing is stored ahead:
// a full storage could refuse the reader's saved place.
const APPLE_ROOM = 900000;
async function codeAhead(c, type) {
  const room = navigator.vendor === 'Apple Computer, Inc.' ? APPLE_ROOM : Infinity;
  for (let i = 0; i < PICTURE_FITS.length; i++) {
    const [size, fine] = PICTURE_FITS[i];
    const url = await new Promise(done => sized(c, size).toBlob(blob => {
      if (!blob) { done(null); return; }
      const r = new FileReader(); r.onload = () => done(r.result); r.onerror = () => done(null); r.readAsDataURL(blob);
    }, type, fine));
    if (url && (url.length < room || i === PICTURE_FITS.length - 1)) return { c, type, i, url };
  }
  return null;
}
/** Store a picture made ahead: as it is, or coded smaller until it is kept. */
export function keepAhead(shot, keep) {
  return keep(shot.url) ? shot.url : keepFrom(shot.c, shot.type, shot.i + 1, keep);
}
