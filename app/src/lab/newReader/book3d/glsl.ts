// One set of light for everything drawn: a soft room, and one real lamp or window with size, whose shadows are sharp
// where things touch and soften with distance.
/**
 * A leaf's edge taken up under the pointer (item 5, "paper, not board"): only the paper near where the pointer is comes
 * up, most at the edge, less into the page and away along it, and none at the far corner. uPress: the height up the
 * page the pointer is at (cm from the middle), how far it is up (0…1), where the paper further along the edge has got
 * to (it follows a little later), and the share of the page's width from the fold where the lift begins. uLeaf.z: the
 * page's width in cm. The paper does not stretch: what comes up is drawn in toward the fold by as much.
 */
export const PRESS = /* glsl */ `
uniform vec4 uPress; uniform vec4 uLeaf;
#define PRESS_UP 1.05
#define PRESS_WIDE 4.4
// the lift at s (share of the width from the fold) and y (cm up from the middle), and its slope across and up
vec3 pressAt(float s, float y){
  if(abs(uPress.y) < 1e-4) return vec3(0.);
  float L = max(.5, (1.-uPress.w)*uLeaf.z), a = clamp((s-uPress.w)/(1.-uPress.w), 0., 1.);
  float c = mix(uPress.x, uPress.z, smoothstep(1., 7., abs(y-uPress.x))), q = (y-c)/PRESS_WIDE, g = exp(-q*q);
  float k = abs(uPress.y), A = PRESS_UP*k*g;
  return vec3(A*a*a, A*2.*a/L, -PRESS_UP*k*a*a*g*2.*q/PRESS_WIDE);
}
// the point and its normal, the paper taken up: off the page it lies on (the way it turns: the leaf's front for a leaf
// going forward, its back for one coming back, the sign of uPress.y), and in toward the fold by what that used of its length
void pressed(inout vec3 P, inout vec3 N, vec2 st){
  vec3 h = pressAt(st.x, P.y); if(h.x <= 0.) return;
  float w = sign(uPress.y); vec3 T = normalize(cross(vec3(0.,1.,0.), N) + 1e-5), Y = vec3(0.,1.,0.);
  float L = max(.5, (1.-uPress.w)*uLeaf.z), a = clamp((st.x-uPress.w)/(1.-uPress.w), 0., 1.);
  P += w*N*h.x - T*(h.y*h.y*L*a/6.);
  N = normalize(N - w*(T*h.y + Y*h.z));
}`

export const VERT = /* glsl */ `
attribute float aO;
varying vec3 vP; varying vec3 vN; varying vec2 vU; varying float vO; varying vec3 vB;
#ifdef PAPER
${PRESS}
#endif
void main(){ vec3 p = position, n = normal;
#ifdef PAPER
  pressed(p, n, uv);
#endif
  vec4 w = modelMatrix * vec4(p,1.); vP = w.xyz; vN = mat3(modelMatrix) * n; vU = uv; vO = aO; vB = p;
  gl_Position = projectionMatrix * viewMatrix * w; }`

/** What the lamp sees: depth only, a leaf's lifted edge included, so its shadow lifts with it. */
export const DEPTH_VERT = /* glsl */ `
${PRESS}
void main(){ vec3 p = position, n = normal; pressed(p, n, uv); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p,1.); }`
export const DEPTH_FRAG = /* glsl */ `void main(){ gl_FragColor = vec4(1.); }`

export const FRAG = /* glsl */ `
precision highp float;
varying vec3 vP; varying vec3 vN; varying vec2 vU; varying float vO; varying vec3 vB;
uniform mat3 uWood; uniform vec3 uWoodEye; uniform vec2 uCuts[4]; uniform float uHigh; uniform float uCoil; uniform float uFade; uniform sampler2D uMap, uWas, uBack, uGrain, uShadow, uSheet; uniform vec4 uLeaf; // this leaf's own part of the paper, and the page's width and height in cm
uniform mat4 uSun; uniform vec3 uLamp, uKey, uSky, uTint, uEye, uAim;
uniform float uSize, uNear, uFar, uTan, uPane, uSway, uFall, uThrough, uFlick, uPitch, uRecto, uFlip;
uniform vec3 uBook; // half width, half height, gap under it
uniform vec2 uMid; uniform float uTile, uMean, uTooth;
uniform vec3 uTableA, uTrail; uniform float uTable, uNight;
uniform vec4 uRead, uFrom, uWordA, uWordB, uWash; uniform float uSaid; // what the voice has read: from (x, line top, line foot), to the same
#define PI 3.14159265
#define SHEET 11.
#define RELIEF .04
#define NIGHT_TABLE .1
#ifdef EDGE
#define OFF .22
#else
#define OFF .05
#endif
float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+7.1; a*=.5; } return s; }
float dist(vec2 uv){ float d = texture2D(uShadow, uv).r; float z = d*2.-1.; return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }

// how much of a spot lies in the wash round a spoken word: its left, top, right and foot, in shares of the page
float washed(vec4 w, vec2 at){ if(w.z <= w.x) return 0.; vec2 q = abs((at-(w.xy+w.zw)*.5)*uLeaf.zw) - (w.zw-w.xy)*.5*uLeaf.zw + .02; float d = length(max(q,0.)) + min(max(q.x,q.y),0.) - .09; return 1.-smoothstep(-.012,.012,d); }
// the print, its edge a little spread as ink is by paper
vec3 print(sampler2D t, vec2 uv){ vec2 a = dFdx(uv)*.42, b = dFdy(uv)*.42; return .36*texture2D(t, uv, -.4).rgb + .16*(texture2D(t, uv+a, -.4).rgb + texture2D(t, uv-a, -.4).rgb + texture2D(t, uv+b, -.4).rgb + texture2D(t, uv-b, -.4).rgb); }
// the lamp has a size: first how far above here the thing in the way is, then a blur as wide as that makes it
float lampSeen(vec3 P, vec3 N, float deep, out vec2 pane){
  vec4 q = uSun * vec4(P + N*OFF, 1.); vec2 uv = q.xy/q.w*.5+.5; float dR = q.w; pane = uv; if(dR < 1. || dR > uFar*.98) return 1.; // past what the lamp's own picture holds
  if(uv.x<.002||uv.y<.002||uv.x>.998||uv.y>.998) return 1.;
  vec3 L = normalize(uLamp-P); float nl = max(dot(N,L),.12); float slope = min(sqrt(1.-nl*nl)/nl, 3.);
  float w = 2.*uTan*dR, bias = .035 + .03*slope + deep;
  float turn = 6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))));
  float R = uSize*.34, sum=0., cnt=0.;
  for(int i=0;i<16;i++){ float r=sqrt((float(i)+.5)/16.), a=float(i)*2.3999632+turn; vec2 o=vec2(cos(a),sin(a))*r*R;
    float d=dist(uv+o/w); if(d < dR-bias-slope*r*R*.55){ sum+=d; cnt+=1.; } }
  if(cnt<.5) return 1.;
  float dB=sum/cnt, pen=clamp(uSize*(dR-dB)/dB, .03, R*1.5), lit=0.;
  for(int i=0;i<28;i++){ float r=sqrt((float(i)+.5)/28.), a=float(i)*2.3999632+turn*1.7; vec2 o=vec2(cos(a),sin(a))*r*pen;
    lit += dist(uv+o/w) < dR-bias-slope*r*pen*.6 ? 0. : 1.; }
  return lit/28.;
}
// a sash window and the leaves outside it, thrown across the room
float window(vec3 P){
  if(uPane<.001) return 1.;
  vec3 L = normalize(uLamp-uAim); vec2 g = (P.xy - uAim.xy) - L.xy/L.z*(P.z-uAim.z);
  g = mat2(.94,-.34,.34,.94)*g; g.x += g.y*.12;
  vec2 c = abs(fract(g/vec2(15.,19.)+vec2(.5,.42))-.5)*vec2(15.,19.);
  float bars = smoothstep(.35,1.75,min(7.5-c.x, 9.5-c.y));
  vec2 o = vec2(sin(uSway*.7),cos(uSway*.53))*.55; float lf = fbm(g*.17+o*.25+3.);
  float leaves = smoothstep(.36,.62,lf + .1*noise(g*.6+o));
  float edge = smoothstep(27.,17.,abs(g.x+2.))*smoothstep(33.,20.,abs(g.y));
  return mix(1., mix(.3,1.,bars)*mix(.5,1.,leaves)*mix(.5,1.,edge), uPane);
}
float ggx(vec3 N, vec3 V, vec3 L, float r, float f0){ vec3 H=normalize(V+L); float a=r*r, nh=max(dot(N,H),0.), nl=max(dot(N,L),0.), nv=max(dot(N,V),.05);
  float d=nh*nh*(a*a-1.)+1.; float D=a*a/(PI*d*d); float k=a*.5; float G=1./((nl*(1.-k)+k)*(nv*(1.-k)+k)); float F=f0+(1.-f0)*pow(1.-max(dot(H,V),0.),5.); return min(D*G*F*.25*nl,6.); }
vec3 bump(vec3 N, sampler2D t, vec2 uv, float k){ vec2 e = vec2(1./560.,0.); float h=texture2D(t,uv).g, hx=texture2D(t,uv+e.xy).g, hy=texture2D(t,uv+e.yx).g;
  vec3 T=normalize(cross(vec3(0,1,0),N)+1e-4), B=cross(N,T); return normalize(N - k*(T*(hx-h)+B*(hy-h))); }
vec3 show(vec3 c){ float m = max(c.r,max(c.g,c.b)); if(m>.72){ float k = .72+.26*(1.-exp(-(m-.72)/.26)); c = mix(c*(k/m), vec3(k), .10*smoothstep(.9,1.8,m)); } c = mix(c*12.92, 1.055*pow(max(c,0.),vec3(1./2.4))-.055, step(.0031308,c));
  return c + (hash(gl_FragCoord.xy)-.5)/255.; }

void main(){
  vec3 N = normalize(vN);
#ifdef PAPER
  if(uFlip > .5) N = -N;
#else
  if(!gl_FrontFacing) N = -N;
#endif
  vec3 Q = vP, eye = uEye;
#if defined(TABLE) || defined(LONG)
  vec3 q_ = uWood*vec3(vP.xy, 1.); Q.xy = q_.xy/q_.z; // under a scroll: where the book's own eye sees this spot
#endif
#ifdef TABLE
  eye = uWoodEye;
#endif
  vec3 V = normalize(eye-Q), Lv = uLamp-Q; float d2 = dot(Lv,Lv); vec3 L = Lv/sqrt(d2);
  vec3 a0 = uLamp-uAim; float fall = mix(1., dot(a0,a0)/d2, uFall);
  float deep = 0.; vec3 alb = vec3(.8); float ao = 1., rough=.6, f0=0., thru=0.; vec3 specC = vec3(1.); vec3 G = N;
#ifdef PAPER
  vec2 uv = uFlip > .5 ? vec2(1.-vU.x, vU.y) : vU; vec3 ink = print(uMap, uv); if(uFade > .004) ink = mix(ink, print(uWas, uv), uFade);
  // Along the sheet: s from the fold out, t up. What is in the paper bends and turns with it, and both its sides are the same sheet.
  float s = uRecto > .5 ? uv.x : 1.-uv.x; vec2 st = vec2(s, uv.y)*uLeaf.zw, pq = st/SHEET + uLeaf.xy;
  vec4 fib = texture2D(uSheet, pq); float e = max(1./1024., .6*max(fwidth(pq.x), fwidth(pq.y)));
  vec2 slope = vec2(texture2D(uSheet, pq+vec2(e,0.)).g - texture2D(uSheet, pq-vec2(e,0.)).g, texture2D(uSheet, pq+vec2(0.,e)).g - texture2D(uSheet, pq-vec2(0.,e)).g)/(2.*e*SHEET); vec3 back = texture2D(uBack, vec2(1.-uv.x, uv.y), .9).rgb;
  if(uSaid > .5){ // read aloud: its ink goes to the trail's colour
    float to = step(1.-uv.y, uRead.y) + step(uRead.y, 1.-uv.y)*step(1.-uv.y, uRead.z)*step(uv.x, uRead.x);
    float from = step(uFrom.z, 1.-uv.y) + step(uFrom.y, 1.-uv.y)*step(1.-uv.y, uFrom.z)*step(uFrom.x, uv.x);
    ink = uNight > .5 ? ink : mix(ink, mix(uTrail, vec3(1.), ink), clamp(to,0.,1.)*clamp(from,0.,1.)); }
  // The reader's own paper, at the size and strength it has on the flat page (the light's soft shoulder takes some of it back).
  float g = texture2D(uGrain, st*uTile + uLeaf.xy).g/uMean;
  vec3 sheet = uTint*pow(g, uTooth)*(1. + .55*(fib.r-.502)*vec3(.86,1.,1.18));
  if(uNight < .5){ // ink in paper: never black, a little brown, thinner where the sheet stands low or the forme was dry
    float dry = noise(st*2.3 + uLeaf.xy*40.), low = clamp((fib.g-.5)*2.6, -1., 1.);
    ink = pow(ink, vec3(1.55)); ink = mix(vec3(.022,.018,.015)*(.6 + .9*dry - .3*low), vec3(1.), ink); }
  thru = uThrough;
  alb = uNight > .5 ? ink*(.92+.08*g) : sheet*ink*(1.-(1.-back)*(.115+.11*thru));
  float wash = max(washed(uWordA, vec2(uv.x,1.-uv.y)), washed(uWordB, vec2(uv.x,1.-uv.y)))*uWash.a; // the word being said
  alb = uNight > .5 ? mix(alb, uWash.rgb, wash*(1.-ink.g*.8)) : alb*mix(vec3(1.), uWash.rgb, wash);
  float relief = RELIEF*mix(.3, 1., smoothstep(.15, .62, dot(N,L))); // in light that only grazes it, where a page goes down into the fold, its grain is no rougher
  N = normalize(N - (uRecto > .5 ? 1. : -1.)*normalize(vec3(N.z,0.,-N.x))*slope.x*relief - vec3(0.,1.,0.)*slope.y*relief);
  deep = .7*(1.-smoothstep(.05,.16,s)); // the roll into the fold is shaded by the way it faces, not by a shadow of itself
  ao = pow(vO, 1.1); f0 = 0.;
#endif
#ifdef EDGE
  float nl_ = 58.; float t = vU.y*nl_; float fw = clamp(1.-fwidth(t)*.75,0.,1.);
  float ln = hash(vec2(floor(t),3.)); float gap = smoothstep(.0,.35,abs(fract(t)-.5));
  float wav = fbm(vec2(vU.x*9.,t*.35));
  vec3 pap = uTint*vec3(1.,.975,.93)*mix(.78, .60+.34*ln*gap+.06*wav, max(fw,.35));
  alb = pap; rough = .34+.2*ln; ao = vO;
#endif
#ifdef LEATHER
  float h = texture2D(uGrain, vB.xy*.16+vB.z*.1).g;
  alb = uTableA*(.72+.56*h); N = bump(N, uGrain, vB.xy*.16+vB.z*.1, 1.5); f0=.045; rough=.44; ao = vO;
#endif
#ifdef BAND
  float st = step(.5,fract(vU.x*13.)); alb = mix(vec3(.30,.26,.21),vec3(.52,.46,.36),st)*(.8+.2*sin(vU.x*13.*6.2831)); ao = vO; f0=.04; rough=.5;
#endif
#ifdef RIBBON
  float th = .9+.1*sin(vU.x*70.); alb = (uNight > .5 ? vec3(.035,.02,.02) : vec3(.20,.022,.03))*th; f0=.05; rough=.5; ao = vO;
#endif
#ifdef TABLE
  vec2 p = Q.xy; vec3 bn = vec3(0.); f0 = 0.; rough = .5;
  if(uTable < .5){ // linen
    float weave = noise(p*vec2(16.,2.6))*.5+noise(p*vec2(2.6,16.)+9.)*.5;
    alb = vec3(.62,.565,.475)*(.965+.05*fbm(p*.35)+.035*(weave-.5));
  } else if(uTable < 2.5){ // oak, walnut
    float dk = step(1.5,uTable); float wide = mix(9.4,11.7,dk);
    vec2 q = p*vec2(.055,.6); float plank = floor(p.y/wide); float r = fbm(q*vec2(1.,.55)+plank*13.7+fbm(q*.8+plank)*1.4);
    float vein = fbm(vec2(p.x*mix(.11,.32,dk)+plank*5., p.y*mix(9.,7.,dk))); float ring = .5+.5*sin(r*24.+vein*2.2); float pore = smoothstep(.55,.95,noise(vec2(p.x*.35+plank*3.,p.y*30.)))*.7;
    float fy = fract(p.y/wide)*wide; float seam = smoothstep(0.,.09,fy)*smoothstep(0.,.09,wide-fy);
    vec3 oak = mix(vec3(.47,.315,.175),vec3(.60,.43,.26),.30*ring+.70*vein)*(1.-.25*pore);
    vec3 nut = vec3(.105,.037,.0135)*(.42+.5*ring*.6+.5*vein);
    alb = mix(oak,nut,dk)*(.88+.24*hash(vec2(plank,2.)))*mix(.4,1.,seam);
    f0 = mix(.03,.05,dk); rough = .36+.22*vein; bn = vec3((vein-.5)*.05,(ring-.5)*.03,0.);
  } else if(uTable < 3.5){ // marble: veins where a warped field crosses zero
    vec2 q = p*.052; vec2 wp = vec2(fbm(q*1.3+3.),fbm(q*1.3+17.)); float n1 = fbm(q*1.6+wp*2.2), n2 = fbm(q*3.4+wp*3.1+9.);
    float v1 = pow(1.-abs(2.*n1-.98),18.), v2 = pow(1.-abs(2.*n2-.96),26.)*.5; float cloud = fbm(q*2.+wp);
    alb = mix(vec3(.76,.755,.74),vec3(.60,.605,.61),smoothstep(.35,.75,cloud)*.6); alb = mix(alb,vec3(.23,.245,.26),clamp((v1*.55+v2*.35)*smoothstep(.3,.7,fbm(q*.9+5.)),0.,.7));
    f0 = .05; rough = .2;
  } else { // slate
    float c1 = fbm(p*.22), c2 = fbm(p*vec2(1.6,2.6)+c1*3.), e = .16; float c3 = fbm((p+vec2(e,0.))*vec2(1.6,2.6)+c1*3.), c4 = fbm((p+vec2(0.,e))*vec2(1.6,2.6)+c1*3.);
    alb = mix(vec3(.036,.041,.047),vec3(.070,.076,.082),c1*.6+c2*.4)*(.94+.12*noise(p*14.));
    f0 = .045; rough = .42; bn = vec3((c2-c3)*.55,(c2-c4)*.55,0.);
  }
  N = normalize(N + bn);
  // the room the book takes from the table under and round it: tight where it touches, wide where it is off it
  float gap_ = uBook.z + max(0.,(vP.y-uMid.y)*sin(uPitch)) ; float sg = .55 + gap_*1.15;
  vec2 dd = (abs(vP.xy-uMid)-uBook.xy)/sg; vec2 cv = .5-.5*tanh(min(dd*1.15+.1, 9.));
  ao = 1. - (.80/(1.+gap_*.20))*cv.x*cv.y*(1.); 
#endif
#ifdef LONG
  for(int i=0;i<4;i++) if(uCuts[i].y > uCuts[i].x){ float y = gl_FragCoord.y/uHigh; if(uCoil < .5 && y > uCuts[i].x && y < uCuts[i].y) discard; }
  alb = uTint; ao = vO;
  if(uCoil > .5 && abs(vB.x) > .4999){ float q = length(vB.yz); alb *= .74 + .26*smoothstep(.0,.6,abs(fract(q*7. + atan(vB.y,vB.z)/6.2832)*2.-1.)); } // the turns of a roll, at its ends
#endif
#ifdef COVER
  alb = texture2D(uMap, vU).rgb; if(uNight > .5) alb = mix(vec3(dot(alb, vec3(.2126,.7152,.0722))), alb, .3)*.32; // at night the painting is in the dark too
  vec2 lp = vB.xy*vec2(18.,22.)*.16; N = bump(N, uGrain, lp, .7); f0 = .04; rough = .5; ao = vO;
#endif
  vec2 pn; float nl = dot(N,L); float gl = dot(normalize(G),L);
  float seen = lampSeen(gl>0. ? vP : vP + L*.5, gl>0. ? normalize(G) : -normalize(G), deep, pn);
#if defined(PAPER) || defined(LONG)
  seen = mix(.20,1.,seen); // one leaf in the way still lets some through
#endif
#ifdef TABLE
  if(uBook.z > .1){ vec2 in_ = abs(vP.xy-uMid)-uBook.xy; seen *= smoothstep(-.35, 0., max(in_.x, in_.y)); } // between two chapters of a scroll: under the sheet, where no light gets
#endif
  float w = window(Q);
#if defined(PAPER) || defined(LONG)
  w = mix(1., w, .45); // on the page it is a play of light, not a stain
#endif
  w *= fall*uFlick;
  float lit = max(nl,0.)*smoothstep(-.02,.1,gl);
  vec3 key = uKey*w*seen;
  vec3 c = alb*(uSky*ao + key*lit);
#ifdef EDGE
  if(uNight > .5) c *= .045; // a dark page's block is dark too: a little above the table, below the page
  c += (uNight > .5 ? .045 : 1.)*alb*vec3(1.,.93,.82)*(uKey*.16 + uSky*.35)*ao; // the table and the board throw light back at the edges
#endif
#ifdef PAPER
  c += alb*(uKey*.24 + uSky*.10)*thru*(1.-lit*seen);        // the lit room round a leaf in the air
  c += alb*uTint*uSky*(1.-ao)*.40;                      // light the pages throw at each other
  c += sheet*uTint*ink*mix(vec3(1.),back,uNight > .5 ? 0. : .72)*key*max(-gl,0.)*.62*(.35+thru); // light through a lifted leaf, and the print on its other side
  if(uNight > .5) c = alb*(uSky*mix(.6,1.,ao)*1.6 + key*lit*1.25);
  c *= mix(vec3(1.), vec3(1.,.965,.91), (1.-ao)*.75);
  c *= mix(vec3(.46,.41,.36), vec3(1.), smoothstep(-.001,.0065,s)); // the fold itself: a line
  { // a sheet has a body: it rounds off to its cut edges, and the last hair of it is in shade
    vec2 rim = vec2((1.-s)*uLeaf.z, min(uv.y,1.-uv.y)*uLeaf.w); float d = min(rim.x, rim.y*1.25);
    c *= mix(vec3(1.), vec3(.93,.915,.89), exp(-d*1.5)); c *= mix(vec3(.70,.66,.60), vec3(1.), smoothstep(.0,.05,d)); }
#endif
  if(f0>0.) c += specC*key*ggx(N,V,L,rough,f0) + specC*uSky*f0*ao*.5*pow(1.-max(dot(N,V),0.),2.);
#ifdef TABLE
  if(uNight > .5) c *= NIGHT_TABLE; // the table at night: near black, under the dark page (#1f1f1f); its grain still there
#endif
  gl_FragColor = vec4(show(c),1.);
}`
