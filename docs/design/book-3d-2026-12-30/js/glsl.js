// One set of light for everything drawn: a soft room, and one real lamp or window with size, whose shadows are sharp
// where things touch and soften with distance.
export const VERT = /* glsl */ `
attribute float aO;
varying vec3 vP; varying vec3 vN; varying vec2 vU; varying float vO; varying vec3 vB;
void main(){ vec4 w = modelMatrix * vec4(position,1.); vP = w.xyz; vN = mat3(modelMatrix) * normal; vU = uv; vO = aO; vB = position;
  gl_Position = projectionMatrix * viewMatrix * w; }`

export const FRAG = /* glsl */ `
precision highp float;
varying vec3 vP; varying vec3 vN; varying vec2 vU; varying float vO; varying vec3 vB;
uniform sampler2D uMap, uBack, uGrain, uShadow;
uniform mat4 uSun; uniform vec3 uLamp, uKey, uSky, uTint, uEye, uAim;
uniform float uSize, uNear, uFar, uTan, uPane, uSway, uFall, uThrough, uWood, uGilt, uFlick, uK, uFloat, uPitch, uRecto, uFlip;
uniform vec3 uBook; // half width, half height, gap under it
uniform vec2 uMid;
uniform vec3 uTableA, uTableB;
uniform vec4 uSay, uRead; uniform float uSaid; // the word being read aloud, and what has been read
#define PI 3.14159265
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

// the lamp has a size: first how far above here the thing in the way is, then a blur as wide as that makes it
float lampSeen(vec3 P, vec3 N, out vec2 pane){
  vec4 q = uSun * vec4(P + N*OFF, 1.); vec2 uv = q.xy/q.w*.5+.5; float dR = q.w; pane = uv;
  if(uv.x<.002||uv.y<.002||uv.x>.998||uv.y>.998) return 1.;
  vec3 L = normalize(uLamp-P); float nl = max(dot(N,L),.12); float slope = min(sqrt(1.-nl*nl)/nl, 3.);
  float w = 2.*uTan*dR, bias = .035 + .03*slope;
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
  vec3 V = normalize(uEye-vP), Lv = uLamp-vP; float d2 = dot(Lv,Lv); vec3 L = Lv/sqrt(d2);
  vec3 a0 = uLamp-uAim; float fall = mix(1., dot(a0,a0)/d2, uFall);
  vec3 alb = vec3(.8); float ao = 1., rough=.6, f0=0., thru=0.; vec3 specC = vec3(1.); vec3 G = N;
#ifdef PAPER
  vec2 uv = uFlip > .5 ? vec2(1.-vU.x, vU.y) : vU; vec3 ink = texture2D(uMap, uv).rgb; vec3 back = texture2D(uBack, vec2(1.-uv.x, uv.y), .9).rgb;
  if(uSaid > .5){ // read: paler. now: a warm patch under the word
    float past = step(uv.y, uRead.w)*max(step(uRead.y, uv.y), step(uRead.z, uv.y)*step(uv.x, uRead.x)); ink = mix(ink, vec3(1.), .42*past);
    vec2 c = (uSay.xy+uSay.zw)*.5, hs = abs(uSay.zw-uSay.xy)*.5, asp = vec2(1., 1.45); vec2 q = abs(uv-c)*asp-hs*asp+.006; float sd = length(max(q,0.))+min(max(q.x,q.y),0.)-.006;
    ink *= mix(vec3(1.), vec3(.93,.74,.40), .62*smoothstep(.0012,-.0012,sd)); }
  float g = texture2D(uGrain, vB.xy*.075).g; float cl = fbm(vB.xy*.9);
  vec3 sheet = uTint*(1. - .022*(cl-.5))*(.985+.03*(g-.5));
  thru = uThrough;
  alb = sheet*ink*(1.-(1.-back)*(.155+.14*thru));
  N = bump(N, uGrain, vB.xy*.11, .16);
  ao = pow(vO, 1.35); f0 = 0.;
#endif
#ifdef EDGE
  float nl_ = 58.; float t = vU.y*nl_; float fw = clamp(1.-fwidth(t)*.75,0.,1.);
  float ln = hash(vec2(floor(t),3.)); float gap = smoothstep(.0,.35,abs(fract(t)-.5));
  float wav = fbm(vec2(vU.x*9.,t*.35));
  vec3 pap = uTint*vec3(1.,.975,.93)*mix(.86, .74+.26*ln*gap+.06*wav, max(fw,.25));
  vec3 gold = vec3(1.,.70,.27)*(.75+.5*mix(.5,ln,fw)+.12*wav);
  alb = mix(pap, gold*.62, uGilt); f0 = .55*uGilt; rough = .34+.2*ln; specC = mix(vec3(1.),vec3(1.,.74,.34),uGilt); ao = vO;
#endif
#ifdef LEATHER
  float h = texture2D(uGrain, vB.xy*.16+vB.z*.1).g;
  alb = uTableA*(.72+.56*h); N = bump(N, uGrain, vB.xy*.16+vB.z*.1, 1.5); f0=.045; rough=.44; ao = vO;
#endif
#ifdef COVER
  alb = texture2D(uMap, vU).rgb; N = bump(N, uGrain, vB.xy*.16, .8); f0=.05; rough=.42;
  float gd = smoothstep(.12,.4,alb.r-alb.b)*smoothstep(.3,.6,alb.r); f0 = mix(f0,.5,gd*.6); specC = mix(vec3(1.),vec3(1.,.8,.45),gd);
#endif
#ifdef BAND
  float st = step(.5,fract(vU.x*13.)); alb = mix(vec3(.30,.035,.04),vec3(.72,.62,.42),st)*(.8+.2*sin(vU.x*13.*6.2831)); ao = vO; f0=.04; rough=.5;
#endif
#ifdef RIBBON
  float th = .9+.1*sin(vU.x*70.); alb = vec3(.20,.022,.03)*th; f0=.05; rough=.5; ao = vO;
#endif
#ifdef TABLE
  vec2 p = vP.xy; 
  // plaster-smooth linen by day, walnut by night
  float weave = noise(p*vec2(16.,2.6))*.5+noise(p*vec2(2.6,16.)+9.)*.5;
  vec3 day = uTableA*(.965+.05*fbm(p*.35)+.035*(weave-.5));
  vec2 q = p*vec2(.055,.6); float plank = floor(p.y/11.7); float r = fbm(q*vec2(1.,.55)+plank*13.7+fbm(q*.8+plank)*1.4);
  float vein = fbm(vec2(p.x*.32+plank*5., p.y*7.)); float ring = .5+.5*sin(r*24.+vein*2.2);
  float seam = smoothstep(0.,.09,abs(fract(p.y/11.7)-.0)*11.7)*smoothstep(0.,.09,(1.-fract(p.y/11.7))*11.7);
  vec3 wood = uTableB*(.42+.5*ring*.6+.5*vein)*(.86+.28*hash(vec2(plank,2.)))*mix(.35,1.,seam);
  alb = mix(day, wood, uWood); f0 = .05*uWood; rough = .34+.22*vein;
  N = normalize(N + vec3((vein-.5)*.05*uWood,(ring-.5)*.03*uWood,0.));
  // the room the book takes from the table under and round it: tight where it touches, wide where it is off it
  float gap_ = uBook.z + max(0.,(p.y-uMid.y)*sin(uPitch)) ; float sg = .55 + gap_*1.15;
  vec2 dd = (abs(p-uMid)-uBook.xy)/sg; vec2 cv = .5-.5*tanh(dd*1.15+.1);
  ao = 1. - (.80/(1.+gap_*.20))*cv.x*cv.y*(1.+0.*uK); 
#endif
  vec2 pn; float nl = dot(N,L); float gl = dot(normalize(G),L);
  float seen = lampSeen(gl>0. ? vP : vP + L*.5, gl>0. ? normalize(G) : -normalize(G), pn);
#ifdef PAPER
  seen = mix(.20,1.,seen); // one leaf in the way still lets some through
#endif
  float w = window(vP)*fall*uFlick;
  float lit = max(nl,0.)*smoothstep(-.02,.1,gl);
  vec3 key = uKey*w*seen;
  vec3 c = alb*(uSky*ao + key*lit);
#ifdef PAPER
  c += alb*uTint*uSky*(1.-ao)*.40;                      // light the pages throw at each other
  c += sheet*uTint*ink*mix(vec3(1.),back,.72)*key*max(-gl,0.)*.62*(.35+thru); // light through a lifted leaf, and the print on its other side
  c *= mix(vec3(1.), vec3(1.,.965,.91), (1.-ao)*.75);
  c *= mix(vec3(.50,.45,.40), vec3(1.), smoothstep(-.012,.04, uRecto > .5 ? uv.x : 1.-uv.x)); // the crease itself
#endif
  if(f0>0.) c += specC*key*ggx(N,V,L,rough,f0) + specC*uSky*f0*ao*.5*pow(1.-max(dot(N,V),0.),2.);
  gl_FragColor = vec4(show(c),1.);
}`
