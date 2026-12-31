/**
 * The shader of the 380,000 ordinary buildings.
 * Attributes, built in mesh.ts: vF is metres along the wall, height, wall length, wall height. vB is kind, seed, inferred, roof flag. vRoof is the measured roof colour.
 * Colours follow the clusters measured in the photo set. Two texture arrays carry the detail, both made in Blender:
 *   uRooms  64 rooms seen through their window (pipeline/blender/shop_rooms.py). rgb is the square root of the lamp-lit colour, a the way behind the glass, 1 = 5 m.
 *   uParts  windows, shop fronts, curtain wall, stone, shutter, old plaster (pipeline/blender/facade_parts.py). Layer 0 is colour (square root) and height, layer 1 normal, roughness, shade.
 * Close to the camera the shader walks along the view ray through the height or the depth. This relief fades with distance, so nothing shimmers.
 */

import { COAT_GLSL, STOREYS_GLSL } from './grammar';

/** Order of the rooms in the atlas, the same list as ROOMS in shop_rooms.py. */
export const ROOMS = ('bakery pharmacy laundry cafeteria supermarket grocery barber ladies tailor textiles phones electronics optics travel typing hardware ' +
  'perfume jewellery flowers juice grill thali clinic dental books toys shoes bags sweets nuts fish butchery ' +
  'fruit gym pets agency furniture carpets kitchen cargo clothes linen lighting paints sanitary tyres exchange coffee ' +
  'music bikes water dining flat1 flat2 flat3 flat4 flat5 flat6 office1 office2 office3 office4 hotel lobby').split(' ');
/** The room behind each of the 88 signs, in the order of tools/shopsigns.mjs. */
export const SIGN_ROOMS = ('bakery pharmacy laundry cafeteria supermarket grocery barber ladies tailor textiles phones electronics optics travel typing hardware perfume jewellery flowers juice grill thali ' +
  'dining coffee dental clinic books books toys shoes bags sweets nuts fish butchery fruit gym pets agency agency furniture carpets kitchen jewellery phones typing electronics nuts perfume bikes toys clothes textiles toys linen lighting paints sanitary hardware tyres tyres toys ' +
  'music hardware exchange cargo dining grill cafeteria cafeteria sweets coffee dining cafeteria thali thali cafeteria thali grill dining bakery water nuts linen pets bikes laundry clothes').split(' ');
const roomTable = `const int ROOM[88]=int[88](${SIGN_ROOMS.map(r => ROOMS.indexOf(r)).join(',')});`;

/** A room behind glass from the picture stack uRooms. The sights use it too (glaze() in models/landmarks.ts). */
export const ROOM_GLSL = /* glsl */`/* Long footprints are cut, so a small copy of a cell never mixes with its neighbours. */
vec4 cut(vec4 g,float m){return g*min(1.,m/max(max(length(g.xy),length(g.zw)),1e-7));}
/* A room behind glass. q: metres right of its middle and up from its floor, s: slope of the view ray towards the eye, g: change of q per pixel, n: steps, 0 for a flat picture. a comes back as the way behind the glass. */
vec4 room(float c,vec2 q,vec2 s,vec4 g,float n){
 float l=floor(c/32.+.001),k=c-l*32.,z=0.,z0=0.; vec2 o=vec2(mod(k,4.),floor(k*.25)); s/=1.+.24*length(s); /* a flat look along the glass is bent inwards a little: less of what the picture cannot know */ n=floor(n*(1.+.9*min(length(s),1.))); g=cut(vec4(g.x,-g.y,g.z,-g.w)*.0434,.008);
#define ROOMUV(Z) vec3((o+clamp(.5+vec2((q.x-s.x*(Z))/5.76,(1.44-q.y+s.y*(Z))/2.88)*(5./(5.+(Z))),.006,.994))*vec2(.25,.125),l)
 /* Where the picture jumps from a near thing to a far one the ray slips behind and goes on. So a counter keeps a clean edge and the wall behind shows, not a smear. */
 /* Depth is read as wide as one step goes sideways. Things thinner than a step, such as chair legs, then lie on what is behind them and do not break into stripes. */
 float e=.0434*1.6*length(s)/n; vec4 h=vec4(max(e,length(g.xy)),0.,0.,max(e,length(g.zw))); float d0=5.; bool front=true;
 for(float i=1.;i<=n;i++){ float t=i/n; z=5.*t*(.35+.65*t); float d=textureGrad(uRooms,ROOMUV(z),h.xy,h.zw).a*5.; if(z>d&&front){ float a=z0,b=z,da=d0,db=d; for(int j=0;j<4;j++){ float m=.5*(a+b),q_=textureGrad(uRooms,ROOMUV(m),h.xy,h.zw).a*5.; if(m>q_){b=m;db=q_;} else {a=m;da=q_;} } if(da-db<.45){ z=b; break; } } front=z<=d; z0=z;d0=d; }
 vec4 r=textureGrad(uRooms,ROOMUV(z),g.xy*5./(5.+z),g.zw*5./(5.+z)); return vec4(r.rgb*r.rgb,z); }`;

export const FACADE_LIB = /* glsl */`varying vec4 vF;flat varying vec4 vB;flat varying vec3 vRoof;float gWin,gLit,gSh,gMir;vec3 gCity;vec3 gLc,gEm;uniform sampler2D uSigns;uniform float uBare;uniform mediump sampler2DArray uRooms;
#if QUALITY>1
uniform mediump sampler2DArray uParts;
#endif
${roomTable}
float bx(float v,float a,float b){float w=max(fwidth(v),1e-4);return smoothstep(a-w*.6,a+w*.6,v)*(1.-smoothstep(b-w*.6,b+w*.6,v));}
float bxw(float v,float a,float b,float w){return smoothstep(a-w,a+w,v)*(1.-smoothstep(b-w,b+w,v));}
/* Shop sign colours seen on Karama and Deira streets. */vec3 hue(float h){float i=floor(fract(h)*6.);return i<1.?vec3(.50,.035,.03):i<2.?vec3(.03,.22,.09):i<3.?vec3(.03,.10,.36):i<4.?vec3(.62,.36,.03):i<5.?vec3(.05,.26,.32):vec3(.30,.05,.12);}
/* A board: ground, lettering and logo colour. Dark grounds take the first four letter colours, pale ones the next four. */
const vec3 BG[12]=vec3[12](vec3(.42,.025,.025),vec3(.02,.16,.075),vec3(.02,.06,.24),vec3(.60,.33,.03),vec3(.03,.21,.25),vec3(.22,.025,.07),vec3(.022,.022,.025),vec3(.70,.69,.65),vec3(.66,.58,.42),vec3(.12,.035,.17),vec3(.58,.17,.02),vec3(.15,.075,.035));
const vec3 INK[8]=vec3[8](vec3(.78),vec3(.78,.74,.62),vec3(.80,.55,.10),vec3(.78),vec3(.40,.02,.02),vec3(.02,.05,.20),vec3(.02,.15,.07),vec3(.03));
const vec3 MARK[4]=vec3[4](vec3(.80,.48,.05),vec3(.10,.50,.46),vec3(.75,.16,.06),vec3(.45,.62,.12));
/* Towers in the panes of a tower: width, height and tone of each differ, storeys show as lines. a is 0 for the sky. */
vec4 city(vec2 p,float s,float px){ float i=floor(p.x/31.),h=h21(vec2(i,s*23.)),h2=fract(h*17.),top=18.+150.*h*h*h+22.*h2,q=fract(p.x/31.); float in_=smoothstep(.05+.16*h2,.08+.16*h2,q)*(1.-smoothstep(.95-.20*h,.98-.20*h,q))*(1.-smoothstep(top-1.6-px,top+1.6+px,p.y)); float w=clamp(1.3-px*.5,0.,1.),l=mix(.55,bx(fract(p.y/3.8),.22,.90),w)*mix(.75,bx(fract(p.x/2.7),.12,.90),w); vec3 a=h2<.4?vec3(.55,.49,.40):h2<.7?vec3(.40,.42,.44):vec3(.26,.30,.35); a*=mix(.62,1.18,step(.42+.2*h,q)); /* the side in the sun and the side in the shade */ return vec4(mix(a,a*.42+vec3(.02,.04,.06),l),in_); }
/* the sky in a pane beside those towers: a farther row of them in the haze, and clouds. r: the mirrored ray. a is how much of the pane it covers */
vec4 beyond(vec2 p,vec3 r,float s,float px){ vec4 c=city(p*.62+vec2(71.,4.),s+3.,px); c.rgb=mix(c.rgb,vec3(.42,.47,.52),.55); vec2 q=r.xz/(max(r.y,0.)+.30); float w=wn(q*30.+s*9.,.09)*.6+wn(q*vec2(30.,52.),.31)*.4,k=smoothstep(.55,.76,w)*smoothstep(.0,.25,r.y); return vec4(mix(vec3(.74,.76,.78),c.rgb,c.a),max(c.a*.55,k*.62)); }
/* What a pane mirrors by day: the houses across the street, their windows, cars at the kerb, the road. p: where the mirrored ray meets them, c: the same for the cars. a is 0 for the sky. */
vec4 across(vec2 p,vec2 c,float s){ float i=floor(p.x/13.),h=h21(vec2(i,s*19.)),top=7.+13.*h; vec2 w=vec2(p.x/2.6,p.y/3.3); float win=bx(fract(w.x),.24,.74)*bx(fract(w.y),.30,.80)*step(3.6,p.y),shop=bx(p.y,.3,3.1)*bx(fract(p.x/4.3),.08,.92); vec3 o=mix(vec3(.50,.45,.37)*(.7+.6*fract(h*7.)),vec3(.10,.12,.14),max(win,shop)); float in_=1.-smoothstep(top-.1,top+.1,p.y); o=mix(o,vec3(.17,.165,.16),1.-smoothstep(-.1,.1,p.y));
 float j=floor(c.x/6.),q=fract(c.x/6.)-.5,k=h21(vec2(j,s*7.)),car=step(.35,k)*(1.-smoothstep(1.35,1.45,c.y+4.*q*q*step(.24,abs(q))))*step(abs(q),.37)*step(.25,c.y); o=mix(o,mix(vec3(.07),vec3(.55)*fract(k*9.),bx(c.y,.3,.95)),car); return vec4(o,max(in_,car)); }
vec3 lampC(float r){return r<.40?vec3(1.,.55,.24):r<.68?vec3(1.,.78,.52):r<.93?vec3(.74,.88,1.):r<.985?vec3(.55,.62,1.2):vec3(1.15,.50,.62);}
${COAT_GLSL}
/* the colour the map knows, else one of the paints */ vec3 paintOf(float r,float q){ float c=floor(vB.z/64.)-1.; return c<0.?coat(r,q):pow(vec3(floor(c/256.),mod(floor(c/16.),16.),mod(c,16.))/15.,vec3(2.2))*.88; }
${STOREYS_GLSL}
${ROOM_GLSL}
#if QUALITY>1
/* Cells of the parts: middle and half size of the glass opening in metres, in a cell of 2.56 m. */
void part(float w,out vec2 o,out vec4 b){ o=vec2(mod(w,4.),floor(w*.25))*.25; b=w<.5?vec4(0.,1.37,.80,.75):w<1.5?vec4(0.,1.325,.82,.725):w<2.5?vec4(0.,1.375,.75,.825):w<3.5?vec4(0.,1.25,.80,1.09):w<4.5?vec4(0.,1.29,.78,.87):w<5.5?vec4(0.,1.32,.62,.92):w<6.5?vec4(0.,1.36,.80,.66):vec4(0.,1.29,.62,.95); }
float high(vec2 o,vec2 z,vec2 u,vec4 g){return textureGrad(uParts,vec3(o+clamp(u,.002,.998)*z,0.),g.xy,g.zw).a*.5-.25;}
float gSteps; bool shops_(float k,float H,bool g){return (k<.5||(k>3.5&&k<4.5)||(k>5.5&&k<7.5))&&H>8.&&H<70.&&g;}
/* Height in metres where the view ray meets the relief. m: cell widths per metre. */
float dig(vec2 o,vec2 z,vec2 u,vec2 m,vec4 g,float n,float top,float low){ float a=top,b=top; /* A flat view goes sideways fast: more steps, and heights blurred by the width of one step, so thin frames are not torn. */ n=floor(n*gSteps); vec2 e=abs(m*z)*(top-low)/n*.9; g=vec4(max(length(g.xy),e.x),0.,0.,max(length(g.zw),e.y)); for(float i=1.;i<=n;i++){ b=mix(top,low,i/n); if(high(o,z,u+m*b,g)>=b)break; a=b; } for(int i=0;i<4;i++){ float c=.5*(a+b); if(high(o,z,u+m*c,g)>=c)b=c; else a=c; } return b; }
/* Shade that one part of the relief throws on another. m: cell widths per metre towards the sun. */
float shade(vec2 o,vec2 z,vec2 u,vec2 m,vec4 g,float h,float top){ float d=0.; for(float i=1.;i<=6.;i++){ float t=mix(h,top,i/6.); d=max(d,(high(o,z,u+m*(t-h),g)-t+.006)*(70.-i*8.)); } return 1.-clamp(d,0.,1.); }
/* Thin bars. ln: how much of a pixel of width w a bar of half width h covers, d metres from its middle. grid: the railing of a French window (r 0) or the grille before a ground floor window (r 1) as a layer of its own, never deeper than a bar is thick. q: metres right of the middle and up. x is the cover, y the turn of the round bars. From afar the bars melt into a light veil. */
float ln(float d,float h,float w){ return clamp((h-abs(d))/w+.5,0.,1.)*min(1.,2.*h/w); }
vec2 grid(float r,vec2 q,vec2 w){ float P=r<.5?.105:.12667,h=r<.5?.010:.009,x0=r<.5?.87:.80,y0=r<.5?.26:.72,y1=r<.5?1.18:2.0,m=max(w.x,w.y),d=(fract(q.x/P+.5)-.5)*P,in_=clamp((x0-abs(q.x))/w.x+.5,0.,1.)*clamp((q.y-y0)/w.y+.5,0.,1.)*clamp((y1-q.y)/w.y+.5,0.,1.);
 float bar=mix(ln(d,h,w.x),2.*h/P,smoothstep(.45,.9,w.x/P)),c=bar; c=max(c,max(ln(q.y-y0-.012,.014,w.y),ln(q.y-y1+.016,.018,w.y))); c=max(c,ln(abs(q.x)-x0+.016,.018,w.x)); vec2 e=r<.5?vec2(q.x,q.y-.72):vec2((fract((q.x-.127)/.25334+.5)-.5)*.25334,q.y-1.53); c=max(c,ln(length(e)-(r<.5?.115:.062),.009,m)); if(r>.5) c=max(c,ln(q.y-1.34,.013,w.y)); return vec2(c*in_,clamp(d/h,-1.,1.)*in_*step(w.x,h*2.)); }
struct PT{vec3 c;float glass,paint,rough,ao;vec2 n;};
PT look(vec2 o,vec2 z,vec2 u,vec4 g){ PT p; vec2 q=o+clamp(u,.002,.998)*z; vec4 a=textureGrad(uParts,vec3(q,0.),g.xy,g.zw),b=textureGrad(uParts,vec3(q,1.),g.xy,g.zw); p.c=a.rgb*a.rgb; p.glass=1.-smoothstep(.07,.13,b.z); p.paint=smoothstep(.70,.80,b.z); p.rough=b.z; p.ao=b.w; p.n=(b.xy*2.-1.)/sqrt(clamp(1.-dot(b.xy*2.-1.,b.xy*2.-1.),.12,1.)); return p; }
#endif
`;

export const FACADE = /* glsl */`{
 float k=vB.x,s=vB.y,r1=fract(s*17.31),r2=fract(s*91.7),r3=fract(s*313.1),r4=fract(s*733.7); gWin=0.;gLit=0.;gSh=1.;gEm=vec3(0.);gLc=vec3(1.,.78,.5);gMir=0.;gCity=vec3(0.);
 vec3 N=normalize(vWN),Ta=normalize(vec3(N.z,1e-5,-N.x)),V=normalize(cameraPosition-vW); Ta.y=0.; vec3 base; float px=length(vec2(length(dFdx(vF.xy)),length(dFdy(vF.xy)))),far=clamp(1.35-px*.42,0.,1.); px=max(px,uBare);
 float day=1.-uNight;
 if(vB.w>1.5){ /* coping of the parapet: one stone after the other, dust on top, rain marks */ vec2 q=abs(N.x)>abs(N.z)?vW.zx:vW.xz; at(q); TX t=@concrete(q); use(t); gB=flatB(t.n.xy)*N.y; base=mix(paintOf(r3,r1),vec3(.50,.48,.44),.45)*t.c*(1.-.10*smoothstep(.55,.8,wn(q,.7))); }
 else if(vB.w>.5){ vec2 p=vF.w>0.&&N.y>.9?vF.xy:vW.xz; at(p); TX t=@concrete(p); use(t); gB=flatB(t.n.xy); base=mix(vec3(.30,.28,.245),vec3(.42,.40,.36),r2); if(vRoof.g>.001) base=clamp(vRoof*1.12,vec3(.07),vec3(.72)); base*=t.c*(.80+.24*wn(p,.13)+.16*wn(p,.9));
  /* Four kinds of roof: gravel, light felt in long sheets, square tiles, painted concrete with joints. All have water marks, dust in the lee of the parapet, patches of later repairs. */
  { float rt=fract(s*157.3),near_=clamp(1.4-px*2.,0.,1.); vec2 w=fwidth(p)*.75+.008; int R_=rt<.30?0:rt<.55?1:rt<.80?2:3; vec2 z=R_==1?vec2(1.05,7.5):R_==2?vec2(.6):vec2(4.2,4.8),q=p/z+vec2(0.,R_==1?h21(floor(p.xx/1.05)):0.),j=abs(fract(q)-.5)*z,d=z*.5-j; float jw=R_==1?.06:R_==2?.03:.05,seam=R_==0?0.:max(1.-smoothstep(0.,w.x*1.6,d.x),1.-smoothstep(0.,w.y*1.6,d.y))*clamp(jw/max(max(w.x,w.y),.01),0.,1.);
    if(R_==0){ vec3 pebble=mix(vec3(.20,.185,.16),vec3(.52,.48,.41),h21(floor(p*21.)+s*5.)); float f_=1.-smoothstep(.015,.05,px); base=mix(base,mix(vec3(.30,.28,.245),vec3(.38,.35,.30),r2),.7); base=mix(base,base*.35+pebble*.65,f_); gRough=.95; base*=.88+.24*wn(p+s*60.,1.7); vec2 pad=abs(fract(vec2(p.x/31.+r1,p.y/.75))-.5); float way=step(pad.x,.0105)*bx(pad.y,-1.,.42); base=mix(base,vec3(.46,.45,.42)*(.9+.2*h21(floor(p/.75))),way); }
    else if(R_==3) base=mix(base,mix(vec3(.38,.37,.345),vec3(.50,.48,.44),r2),.55);
    base*=1.-(R_==2?.34:.24)*seam; base*=mix(1.,.90+.20*h21(floor(q)+s*9.),near_*(R_==0?0.:1.));
    { vec2 c=floor(p/5.3+s*7.),o=(fract(p/5.3+s*7.)-.5)*5.3,e=vec2(.5+1.2*h21(c+s*3.),.4+.9*h21(c+s*8.)); float m=step(.72,h21(c+s*21.))*step(abs(o.x),e.x)*step(abs(o.y),e.y); base=mix(base,mix(base*.62,vec3(.52,.51,.48),step(.5,h21(c+4.))),m*.6*step(.5,rt+r2)); }
    float pud=smoothstep(.62,.80,wn(p+r1*90.,.21)*.7+wn(p,.8)*.3); base*=1.-.30*pud; float ring_=smoothstep(.56,.62,wn(p+r1*90.,.21)*.7+wn(p,.8)*.3)*(1.-pud); base=mix(base,vec3(.50,.45,.36),ring_*.35); base=mix(base,base*vec3(1.12,1.,.82),smoothstep(.5,.8,wn(p+r2*50.,.07))*.5); }
  if(k>4.5&&k<5.5&&N.y<=.9) base=t.c*vec3(.66,.61,.50); }
 else {
  float U=vF.x,Y=vF.y,L=vF.z,H=vF.w; vec4 dUY=vec4(dFdx(vF.xy),dFdy(vF.xy)); vec2 p=vec2(U+s*577.,-Y); at(p); vec3 vt=vec3(dot(V,Ta),V.y,max(dot(V,N),.12)); vec2 sl=vt.xy/vt.z,sd=sl*min(1.,2.4/max(length(sl),.01)); /* sd is for the relief: it never leans more than 2.4 to 1. */
#if QUALITY>1
  gSteps=1.+.55*length(sd);
#endif
  /* what lies d metres behind the wall appears at U-sl*d */
  vec3 su=vec3(dot(uSunDir,Ta),uSunDir.y,dot(uSunDir,N)); vec2 sm=su.xy/max(su.z,.12); float sunny=step(.04,su.z)*step(.02,su.y)*day;
  float mk=mod(vB.z,4.); bool rl=vB.w<-.75,held=vB.w<-.25; /* the front of a shop the map knows: its room is in vB.w. held: the wall around it, see shopFronts() in mesh.ts */ bool jut=mod(vB.z,64.)>31.5; /* a piece of the wall that stands forward */ bool ground=mk<1.5; /* 2 marks a part that starts above the ground: no shops, no lobby */ bool villa=k>.5&&k<1.5,ind=k>2.5&&k<3.5&&!rl,mosque=k>4.5&&k<5.5,curtain=(k>1.5&&k<2.5&&(H>16.||r4>.55))||(k>5.5&&k<6.5&&H>50.&&r4>.3)||(H>85.&&r4>.38)||(k>11.5),tower=!curtain&&H>42.; if(rl) curtain=false;
  bool old_=mod(vB.z,32.)>15.5; /* a small house between the blocks of an old quarter, see oldHouses() */ vec3 paint=paintOf(r3,r1); if(old_) paint=(paint*.6+vec3(.47,.395,.295)*.4)*.93; float fh,Y1=grid1(k,H,Y,ground,fh),fl=floor(Y1/fh),fv=fract(Y1/fh); TX t; /* whole storeys fill the height, the ground storey of a house with shops is 4.2 m: grammar.ts has the same grid */
  if(ind){ t=@metal(p); float lo=smoothstep(1.2,1.1,Y); vec3 mc=r1<.55?vec3(.55,.54,.51):r1<.8?vec3(.46,.40,.31):vec3(.20,.27,.35); base=t.c*mc; base=mix(base,vec3(.42,.39,.34),lo); gB=(Ta*t.n.x*(1.-lo)+vec3(0.,t.n.y,0.)); use(t);
   float du=fract(U/9.+r2),door=bx(du,.12,.62)*(1.-smoothstep(3.9,3.95,Y))*step(8.,L); base=mix(base,vec3(.30,.31,.32)*(.86+.14*bx(fract(Y/.25),.1,.9)),door); gWin=bx(fract(U/6.),.15,.85)*bx(Y,H-1.5,H-.7)*step(6.,H); base=mix(base,vec3(.07,.09,.10),gWin); gLit=(gWin*.6+door*step(.75,h21(vec2(floor(U/9.+r2),s*70.))))*.8; gLc=vec3(.9,.95,1.);
#if QUALITY>1
   if(door>.01&&px<.35){ /* roller shutter with its rails and a hood */ vec2 o=vec2(.5,.75),q=vec2(U,-Y)/2.4; vec4 g=cut(vec4(dUY.x,-dUY.y,dUY.z,-dUY.w)*(.25/2.4),.03); PT a=look(o,vec2(.25),fract(q),g); float k_=1.-smoothstep(.15,.35,px),rail=1.-bx(du,.128,.612); base=mix(base,mix(a.c*2.,vec3(1.),rail)*mc*.62*(.75+.25*a.ao),door*k_); gB=mix(gB,(Ta*a.n.x+vec3(0.,a.n.y,0.))*(1.-rail),door*k_); gRough=mix(gRough,.5,door); base*=1.-.45*bx(Y,3.72,3.95)*bx(du,.12,.62)*step(8.,L)*k_; }
#endif
  }
  else if(curtain){
   t=@glass(p); float bay=mix(1.35,1.9,r2),fhh=H/max(1.,floor(H/3.8+.51)),pd=2.*fhh; fl=floor(Y/fhh);fv=fract(Y/fhh); float cu=U/bay,id=floor(cu);cu=fract(cu); float mw=.030/bay+.012; float mul=mix(1.-bx(cu,mw,1.-mw)*bx(fv,.012,.988),mix(.06,.04,far),1.-far);
   bool band=r1>.52; float sp=band?bx(fv,0.,.24):0.; float big=step(.5,r4)*bx(fract(U/(bay*floor(mix(4.,7.,r2)))),0.,.10);
   float h=h21(vec2(id,fl)+s*50.); vec3 gc=r2<.30?vec3(.150,.215,.275):r2<.52?vec3(.140,.225,.240):r2<.68?vec3(.265,.300,.325):r2<.80?vec3(.070,.120,.185):r2<.90?vec3(.255,.215,.160):vec3(.080,.095,.108); gc*=mix(1.,.95+.10*h,far); gc=mix(gc,vec3(dot(gc,vec3(.33))),.10*step(.75,fract(h*7.))*far);
   float blind=step(.84,h21(vec2(id,fl)+s*9.))*far*bx(fv,.35+.5*h,1.); vec3 frame=r3<.22?vec3(.50,.49,.46):r3<.55?vec3(.16,.17,.18):r3<.8?vec3(.30,.31,.315):paint*.8; float solid=clamp(max(mul,big)+sp*(.6+.4*far),0.,1.); float pn=floor(mix(11.,21.,fract(s*457.))),plant=H>50.?step(pn-1.,mod(fl+floor(r4*9.),pn))*step(2.,fl)*step(fl*fhh,H-9.)*step(.12,fract(s*211.)):0.; gc*=.88+.24*h21(vec2(floor(fl/(pn*.5)),floor(U/22.)+s*19.)); if(r4<.5&&H>60.) solid=max(solid,step(1.,fl)*(1.-bx(fract(U/(bay*floor(mix(7.,13.,r3)))),.085,1.)));
   /* No two tall towers share a grid: plant floors break the shaft, wide piers split the front, storeys differ in tone. */
   if(k>11.5){frame=vec3(.50,.37,.19);solid=max(solid,step(.4,fract(Y/H*3.)));}
   base=mix(gc*t.c,frame,solid); gWin=1.-solid; base=mix(base,vec3(.30,.29,.27),blind*gWin*.26); use(t); gRough=mix(.42,gRough,gWin); gc=mix(gc,sqrt(gc)*.85,.70); base=mix(base,gc*t.c,gWin*(1.-blind*.6)); gMetal=gWin*(.88-.5*blind); vec2 tilt=vec2(h,h21(vec2(fl,id)+s*3.))-.5,j=tilt*.026*far+(vec2(cu,fv)-.5)*vec2(.018,.014)*far+(vec2(wn(vec2(U,Y*.4)+s*31.,.8),wn(vec2(U*.5,Y)+s*17.,.6))-.5)*.022*far; gB=(Ta*(t.n.x*.6+j.x)+vec3(0.,t.n.y*.6+j.y,0.))*gWin; /* no two panes hang alike, and each is a little hollow */
   float rm=h21(vec2(floor(U/bay/(2.+floor(h21(vec2(fl,s*60.))*5.))),fl)+s*77.),on=step(mix(.34,.90,h21(vec2(fl,s*83.))),rm)*(1.-plant); gLit=on*gWin*mix(.35,.75,h)*mix(1.,bx(fv,.30,.98),far); gLc=lampC(h21(vec2(fl,floor(U/bay/9.))+s*13.));
   if(plant>.5){ float lv=mix(.5,bx(fract(Y/.32),.18,.62),1.-smoothstep(.06,.2,px)); base=mix(base,mix(vec3(.020),mix(vec3(.10,.105,.11),frame*.55,.4),lv),1.); gWin=0.; gMetal=.15; gRough=.55; gLit=0.; }
   if(px<3.&&(Y>pd||H<=26.)){ /* The towers across the road stand in the glass. Each pane hangs a little crooked and shows another piece of them, so their outline breaks from pane to pane. */ float D=38.+30.*r2; vec2 at_=vec2(U,Y)-sl*D+(vt.z<.2?0.:1.)*(tilt*vec2(2.4,3.)+(j-tilt*.026)*70.); vec4 m_=city(at_,s,px); float fr0=pow(1.-min(1.,dot(V,N)),4.),f_=(.46+.54*fr0)*gWin;
#if QUALITY>1
    { vec3 R=reflect(-V,normalize(N+gB)); vec4 b_=beyond(at_,R,s,px); float k_=b_.a*(1.-m_.a)*mix(.7,1.,fr0); m_=vec4(mix(b_.rgb,m_.rgb,m_.a/max(m_.a+k_,.001)),m_.a+k_); }
#endif
    /* Blinds attenuate reflected detail. Preserve the grazing reflection at night. */
    float paneReflect=(1.-.28*blind*(1.-fr0))*mix(.94,1.06,h);
    gCity=m_.rgb*f_*m_.a*mix(.99,.065+.055*fr0,uNight)*paneReflect; gMir=m_.a;
#if QUALITY>1
    /* pale haze over the horizon low in the glass, deep sky at the top */ float yr=Y-sl.y*D,hz=exp(-max(0.,yr)/75.)*(1.-m_.a); gCity+=vec3(.27,.31,.34)*hz*(.25+.55*pow(1.-min(1.,dot(V,N)),2.))*gWin*mix(1.,.02,uNight); base*=mix(1.,mix(1.12,.80,smoothstep(0.,1.,Y/H)),gWin);
#endif
   }
#if QUALITY>1
   gEm+=gLc*step(.90,rm)*gLit*(1.-uNight)*.10; /* a few rooms have their lamps on by day */
#endif
   bool pod=H>26.&&Y<pd&&k<11.5&&ground; float crown=smoothstep(H-1.2,H-.9,Y);
#if QUALITY>1
   { float nr=1.-smoothstep(.10,.26,px); if(nr>0.&&k<11.5&&plant<.5){
     vec2 o=vec2(0.,.75),z=vec2(.25),m=vec2(.5/bay,-1./fhh),u=vec2(fract(U*.5/bay),1.-fv); vec4 g=vec4(dUY.x*m.x,dUY.y*m.y,dUY.z*m.x,dUY.w*m.y)*.25; float hh=0.; if(px<.05){ hh=dig(o,z,u,sd*m,g,5.,.065,-.02)*(1.-smoothstep(.03,.05,px)); u+=sd*m*hh; }
     PT a=look(o,z,u,g); float sg=band?0.:smoothstep(.10,.13,a.rough)*(1.-smoothstep(.16,.20,a.rough)); a.glass=max(a.glass,smoothstep(.20,.16,a.rough))*(1.-big); a.glass*=band?step(u.y,.758):1.;
     vec3 fr=mix(frame*a.c*2.,frame*.30,step(a.paint,.5)*(1.-big)); fr=mix(fr,frame,big); base=mix(base,mix(fr*(.6+.4*a.ao),gc*t.c,a.glass),nr); gWin=mix(gWin,a.glass,nr); gRough=mix(gRough,mix(band&&a.rough<.2?.12:.38,.06,a.glass),nr); gMetal=mix(gMetal,a.glass*.80+(1.-a.glass)*(band&&a.rough<.2?.6:.25),nr); gB=mix(gB,(Ta*a.n.x+vec3(0.,a.n.y,0.))*(1.-a.glass)*(1.-big)+(Ta*j.x+vec3(0.,j.y,0.))*a.glass,nr);
     if(px<.05&&sunny>0.&&a.glass<.5) gSh=mix(1.,shade(o,z,u,sm*m,g,hh,.07),nr);
     if(a.glass>.01){ /* the room behind: four panes wide */ float rw=4.*bay,ri=floor(U/rw); vec2 q=vec2((fract(U/rw)-.5)*5.7,fv*fhh-.42); float e=h21(vec2(ri,fl)+s*31.),lit=step(.52,e),f=e<.5?h21(vec2(fl,ri)+s*3.):fract(e*13.); vec4 c=room(58.+floor(f*4.),q,sl,dUY,px<.05?9.:px<.12?5.:0.); float bl=step(.62,h21(vec2(id,fl)+s*9.))*step(.30+.55*h,fv); vec3 bc=vec3(.40,.39,.36)*(.80+.20*bx(fract(Y*14.),.25,1.)); c.rgb=mix(c.rgb,bc,bl*.9);
      float fre=pow(1.-min(1.,dot(V,N)),3.); gEm+=c.rgb*a.glass*nr*(1.-fre)*mix(.048,lit*.34+.006,uNight); gMetal=mix(gMetal,gMetal*.75,bl*a.glass*nr); gLit*=1.-nr; } } }
#endif
   if(pod){ /* podium: stone piers, tall glass, the lobby behind, a band above */ float pw=bay*3.,pu=fract(U/pw),pier=1.-bx(pu,.10,.90),top=smoothstep(6.55,6.6,Y),st=max(pier,top); t=@concrete(p); vec3 sc=mix(paint,vec3(.50,.46,.39),.6)*mix(vec3(1.),t.c,.6);
#if QUALITY>1
    { vec2 q=vec2(U,-Y)/2.4; vec4 g=cut(vec4(dUY.x,-dUY.y,dUY.z,-dUY.w)*(.25/2.4),.03); PT a=look(vec2(.25,.75),vec2(.25),fract(q),g); float w=1.-smoothstep(.12,.30,px); sc*=mix(1.,a.c.r*2.*(.7+.3*a.ao),w); if(st>.5) gB=(Ta*a.n.x+vec3(0.,a.n.y,0.))*w; }
#endif
    float fr=max(1.-bx(abs(fract(pu*2.)-.5)*pw*.5,-1.,pw*.25-.03),max(1.-bx(Y,.12,9.),bx(Y,3.02,3.30))); vec3 gl=mix(vec3(.03,.04,.045),frame*.8,fr); base=mix(gl,sc,st); gWin=(1.-st)*(1.-fr); gMetal=gWin*.35; gRough=mix(gRough,.05,gWin); gRough=mix(gRough,.55,st); if(st<.5) gB=Ta*j.x*gWin;
    /* the hall at eye level in its true size, a lounge or an office on the gallery above the slab, and their ceiling lights */ bool up_=Y>3.3; float mi=mod(floor(U/pw),2.)<.5?1.:-1.; float sz_=up_?.86:.9; /* a tall pane shows more of the hall than its picture knows: flat looks are bent inwards, else near things smear over the whole pane */ vec2 sp=sl*min(1.,.55/max(length(sl),.01)); vec4 c=room(up_?58.+floor(r2*4.99):63.,vec2((pu-.5)*pw*.8*sz_*mi,clamp((up_?Y-3.3:Y-.08)*sz_,.02,2.82)),sp*vec2(sz_*mi,sz_),dUY*vec4(sz_*mi,sz_,sz_*mi,sz_),px<.05?9.:px<.12?5.:0.); float fr_=pow(1.-min(1.,dot(V,N)),3.); /* by day the street stands in the glass, each pane a little crooked; the hall shows through where you look straight in, with its lamps on */ vec2 tl=(vec2(h21(vec2(floor(U/pw*2.),s*61.)),h21(vec2(floor(U/pw*2.),s*83.+float(up_))))-.5)*.05,rp=vec2(U,Y)-(sl+tl)*17.; vec4 m_=across(rp,vec2(U,Y)-(sl+tl)*6.,s); float day=1.-uNight,rf=(.10+.75*fr_)*day; vec3 sky_=mix(vec3(.50,.56,.62),vec3(.20,.31,.45),clamp(rp.y/70.,0.,1.)); gEm=mix(c.rgb*mix(.34,.50,uNight)*(1.-.8*fr_*day),mix(sky_*.8,m_.rgb*.75,m_.a),rf)*gWin; gLit=0.; gSh=mix(gSh,1.,1.); base*=1.-.35*bx(Y,6.2,6.58)*(1.-st); }
   /* Solid strips at the ends of the walls with small windows, on half of the glass towers. The width is that of sideOf() in grammar.ts. */
   if(H>60.&&k<11.5&&fract(s*97.3)<.5&&!pod){ float sw=2.4+3.2*fract(s*139.7); if(L<sw*3.) sw=L; if(U<sw||U>L-sw){ t=@concrete(p); float u=U<sw?U:U-L+sw,n=max(1.,floor(sw/2.7+.3)),cw=sw/n,e=max(px*.7,.01),wx=abs(fract(u/cw)-.5)*cw,hw=min(.62,cw*.32),wy=fv*fhh; float w=smoothstep(hw+e,hw-e,wx)*smoothstep(1.05-e,1.05+e,wy)*smoothstep(2.65+e,2.65-e,wy); w=mix(w,hw*2./cw*1.6/fhh,smoothstep(.8,2.4,px)); float in_=smoothstep(hw-.05+e,hw-.05-e,wx)*smoothstep(1.10-e,1.10+e,wy)*smoothstep(2.60+e,2.60-e,wy); in_=mix(in_,w,smoothstep(.1,.3,px));
    vec3 c=paint*mix(vec3(1.),t.c,.8)*(1.-.25*(1.-smoothstep(.0,.10+e,abs(wy-.05)))*(1.-smoothstep(.2,.6,px))); c*=mix(1.,.86,wn(vec2(U,Y*.12)+s*40.,.9)*.8); base=mix(c,mix(vec3(.07),gc*.7,in_),w); gWin=in_; gMetal=in_*.7; gRough=mix(.86,.08,in_); gB=mix(Ta*t.n.x+vec3(0.,t.n.y,0.),gB,in_); gCity*=in_; gEm*=in_; gLit*=in_; plant=0.; gSh=mix(gSh,1.,1.-in_); } }
   base=mix(base,frame,crown*.8); gLit+=crown*step(.45,r2)*.9; if(crown>.5) gLc=mix(vec3(1.,.8,.5),hue(r3),step(.7,r1)*.6);
   if(H>60.&&Y>H-7.&&Y<H-.9){ /* crown: open fins in front of the plant floor */ float fin=bx(fract(U/.9),.30,.70),w=1.-smoothstep(.25,.6,px); vec3 f=mix(vec3(.035),frame,mix(.42,fin,w)); base=mix(base,f*(.75+.25*fv),.85); gWin*=.15; gMetal*=.3; gRough=.45; gEm*=.2; gLit*=.2; gEm+=f*uNight*.30*step(.35,r3)*smoothstep(H-1.,H-7.,Y)*mix(vec3(1.,.78,.5),vec3(.7,.85,1.),step(.6,r1)); }
  } else {
   bool rough_=r4>.62; if(rough_){t=@concrete(p);} else {t=@plaster(p);} base=paint*mix(vec3(1.),t.c,.85); use(t); gB=Ta*t.n.x+vec3(0.,t.n.y,0.);
   bool low=!villa&&!mosque&&H<27.; bool shops=(k<.5||(k>3.5&&k<4.5)||(k>5.5&&k<7.5))&&H>8.&&H<70.&&ground,shopB=shops; shops=rl||shops&&L>7.; float shopT=4.14;
#if QUALITY>1
   /* Old plaster with cracks on the older blocks, stone plates on some of the newer ones and at the foot. */
   { float w=1.-smoothstep(.10,.28,px); if(w>0.){ vec4 g=cut(vec4(dUY.x,-dUY.y,dUY.z,-dUY.w)*(.25/2.56),.03); vec2 q=vec2(U,-Y)/2.56+s*7.; bool plates=!mosque&&!old_&&(r4>.86||(villa&&r1<.3&&Y<1.)); 
     if(plates){ PT a=look(vec2(.25,.75),vec2(.25),fract(q*1.7),min(g*1.7,vec4(.03))); base=mix(base,paint*a.c*2.*mix(1.,t.c.g,.5)*(.7+.3*a.ao),w); gB=mix(gB,Ta*a.n.x+vec3(0.,a.n.y,0.),w); gRough=mix(gRough,.55,w); }
     else if(old_||low&&r4<.62){ PT a=look(vec2(.75,.75),vec2(.25),fract(q),g); float m=w*smoothstep(.42,.62,wn(p,.19)*.7+wn(p,.6)*.3)*smoothstep(.75,.15,r4); base*=mix(vec3(1.),a.c*2.,m); gB+=(Ta*a.n.x+vec3(0.,a.n.y,0.))*m; } } }
#endif
 #if QUALITY>1
  if(!mosque){ /* years in the sun: dust that settled in clouds, patches of a later paint, a paler upper part */ float old=old_?1.3:low?1.:.45; vec2 c=vec2(U/3.7,Y/2.3)+s*17.,o=abs(fract(c)-.5),e=vec2(.22+.24*h21(floor(c)+2.),.2+.26*h21(floor(c)+5.)); float m=step(.87,h21(floor(c)+s*5.))*(1.-smoothstep(e.x-.03,e.x,o.x))*(1.-smoothstep(e.y-.04,e.y,o.y))*far; base*=mix(1.,h21(floor(c)+9.)>.5?1.13:.83,m*old*.75);
   float d=smoothstep(.38,.78,wn(vec2(U,Y*.6)+s*70.,.13)*.65+wn(vec2(U,Y)+s*30.,.5)*.35); base=mix(base,mix(base*.80,vec3(.40,.32,.225),.32),d*(.30+.45*r4)*old); base*=mix(1.,mix(.92,1.05,smoothstep(0.,1.,Y/H)),old); /* walls to the south and west lost colour */ { float bl=clamp(dot(N,vec3(-.55,0.,.83)),0.,1.)*min(old,1.); base=mix(base,mix(vec3(dot(base,vec3(.33))),base,.62)*vec3(1.13,1.12,1.10),bl*.55); } }
#endif
#if QUALITY>1
  if(!mosque&&L>17.){ /* joints that let a long wall move, filled with black putty */ float n=floor(L/11.),d=abs(fract(U/L*n+.5)-.5)*L/n,i=floor(U/L*n+.5); float w=(1.-smoothstep(.012,.014+px,d))*min(1.,.03/px)*step(.5,i)*step(i,n-.5)*step(shops_(k,H,ground)?4.2:0.,Y); base*=1.-.55*w; base*=1.-.10*(1.-smoothstep(.02,.22,d))*step(.5,i)*step(i,n-.5)*wn(vec2(U*3.,Y*.4),1.); }
#endif
#if QUALITY>1
  { /* no wall is flat: the board of the plasterer left waves, a low sun finds them */ float w=(1.-smoothstep(.03,.14,px)); if(w>.01) gB+=relief(wn(vec2(U,Y)+s*40.,.8)*.009+wn(vec2(U,Y)+s*90.,2.9)*.0022,N,dFdx(vW),dFdy(vW))*w; }
#endif
  vec3 wall=base; vec3 wB=gB; float wR=gRough;
   float bay=villa?mix(3.8,4.8,r2):mix(2.9,4.1,r1),cnt=max(1.,floor(L/bay+.3)),cw=L/cnt,cu=U/cw,id=floor(cu);cu=fract(cu); float rh=h21(vec2(id,fl)+s*31.),style=tower?.2+.55*r2:r2; if(H>26.&&style<.30) style=.86; // Taller blocks without balconies get long strip windows. Same result as balconies() in mesh.ts: none.
   // Style: below .30 plain windows, to .62 balcony stacks, above that long strip windows.
   float stack=fract(id*.618034+fract(s*97.)),bal=villa?0.:step(.30,style)*step(style,.80)*step(tower?.25:.45,stack)*step(1.,fl)*step(2.4,cw); if((shopB||held)&&fl<1.5) bal=0.; /* the board of a shop reaches into the first floor: no balcony in front of it, see balconies() */ float strip=step(.80,style)*(villa?0.:1.);
   /* The window type of the house: 0 sliding, 1 bronze, 2 with a light above, 3 French, 4 mashrabiya, 5 arch, 6 grille, 7 stone frame. */
   float wt=fract(r1*7.3+r3*3.1),wc=old_?(wt<.6?6.:0.):villa?(wt<.34?7.:wt<.58?5.:wt<.80?2.:0.):tower?step(.5,wt):wt<.30?0.:wt<.52?1.:wt<.68?2.:wt<.80?6.:wt<.90?3.:4.; if(wc>3.5&&wc<4.5&&mod(id+floor(s*50.),3.)>.5) wc=1.; if(low&&fl<.5&&wt<.68) wc=6.; if((shops||held)&&fl<1.5&&wc>2.5&&wc<3.5) wc=0.; if(bal>.5||strip>.5) wc=step(.5,fract(r1*5.7));
   vec2 co; vec4 wb;
#if QUALITY>1
   part(wc,co,wb);
#else
   wb=vec4(0.,1.35,.80,.76);
#endif
   bool slim=!villa&&!tower&&!mosque&&style<.8&&bal<.5&&fract(id*.381966+fract(s*61.))<.3; /* the small window of a bath or a kitchen */ float sx=clamp(cw/2.9,.6,1.2)*(slim?.5:1.),sy=min(fh,3.7)/3.3*(villa?.95:1.)*(slim?.62:1.),up=slim?.62*min(fh,3.7)/3.3:0.,z0=.34; /* scale of the cell and its place in the bay */
   float w0=bal>.5?.07:strip>.5?.02:.5-wb.z*sx/cw,v0=bal>.5?.03:strip>.5?.34:((wb.y-wb.w+z0)*sy+up)/fh,v1=bal>.5?.86:strip>.5?.80:((wb.y+wb.w+z0)*sy+up)/fh;
   float dep=(bal>.5?1.15:.13)*far; vec2 sh=-dep*sl; float cu2=cu+sh.x/cw,fv2=fv+sh.y/fh; float aU=max(fwidth(U)/cw,1e-4),aV=max(fwidth(Y)/fh,1e-4);
   float ok=step(Y,H-.6)*step(1.9,L); if(!mosque&&(villa||style<.3)) ok*=step(villa?.2:.07,fract(id*.8034+fl*.7548777+fract(s*53.))); if(shops&&Y<shopT) ok=0.; float vdoor=villa?step(abs(id-floor(cnt*.5)),.1)*step(6.,L)*step(Y,2.95)*step(.35,fract(s*171.)):0.; if(rl) vdoor=0.; ok*=1.-vdoor; float plant=0.; if(tower){ float pn=floor(mix(12.,20.,fract(s*457.))); plant=H>62.?step(pn-1.,mod(fl+floor(r4*9.),pn))*step(2.,fl)*step(.4,fract(s*211.)):0.; if(bal<.5&&cnt>5.&&mod(id+floor(s*50.),floor(mix(4.,7.,r4)))<.5) ok=0.; plant*=1.-bal; ok*=1.-plant; } /* blind piers and plant floors break the grid of tall fronts */
   float open=bxw(cu,w0,1.-w0,aU*.6)*bxw(fv,v0,v1,aV*.6)*ok, glass=open*bxw(cu2,w0,1.-w0,aU*.7)*bxw(fv2,v0+(bal>.5?-.03:0.),v1,aV*.7);
   if(mosque){ float a=length(vec2((cu-.5)*cw,max(0.,Y-H*.60)*.8)); open=(1.-smoothstep(.70,.70+px,a))*bx(Y,H*.16,H*.84)*step(1.6,L); glass=open; base=t.c*vec3(.66,.61,.51)*(1.-.12*bx(Y,H*.90,H*.93)); }
   open=mix(open,(1.-2.*w0)*(v1-v0)*ok,1.-far); glass=mix(glass,(1.-2.*w0)*(v1-v0)*ok,1.-far);
   float line=bx(fv,.955,1.)*far*(1.-open)*(villa?0.:1.); base*=1.-.18*line; base*=.93+.07*smoothstep(.0,.05,fv); if(line>.01) gB.y+=line*(fv-.978)*18.;
   if(plant>.5) base*=mix(.62,mix(.40,.92,bx(fract(Y/.36),.2,.7)),1.-smoothstep(.06,.2,px)); if(tower) base*=.93+.12*h21(vec2(floor(fl/5.),s*31.));
   if(!villa&&!mosque){ float rib=step(.5,r1)*bx(cu,.0,.055)*far; base=mix(base,base*1.12,rib); }
   { /* Moulding under the coping, a painted foot, water marks that run down from the roof. */ float top=mosque?0.:bx(Y,H-.34,H+.06)*far,ft=villa?bx(Y,-2.,.5)*far:0.,w=1.-smoothstep(.12,.4,px); base*=1.+.10*top-.26*ft-.30*bx(Y,H-.42,H-.34)*far; if(w>0.){ gB.y+=w*(bx(Y,H-.02,H+.06)-bx(Y,H-.38,H-.30))*.8*step(.01,top+bx(Y,H-.42,H-.3)); float run=smoothstep(.56,.86,wn(vec2(U+s*91.,Y*.04),2.6))*smoothstep(H-4.5*r2-1.5,H-.3,Y); base*=1.-.22*run*w*(villa?.6:1.); }
    if(vdoor>.5){ /* front door: two carved leaves in a stone frame */ vec2 q=vec2((cu-.5)*cw,Y-.12); float fw=max(px,.004),in_=bxw(q.x,-.82,.82,fw)*bxw(q.y,0.,2.35,fw),st=bxw(q.x,-1.05,1.05,fw)*bxw(q.y,-.3,2.62,fw)*(1.-in_); vec2 c=vec2(abs(abs(q.x)-.41),abs(fract(q.y/.783)-.5)*.783); float pan=bxw(c.x,-1.,.27,fw)*bxw(c.y,-1.,.29,fw),edge_=pan*(1.-bxw(c.x,-1.,.23,fw)*bxw(c.y,-1.,.25,fw)); vec3 wd=mix(vec3(.17,.075,.032),vec3(.075,.045,.03),step(.5,r2))*(.8+.4*wn(vec2(q.x*22.,q.y*1.3),1.)); wd*=1.-.55*edge_-.6*(1.-bxw(abs(q.x),.012,2.,fw)); wd=mix(wd,vec3(.55,.42,.20),bxw(abs(q.x),.05,.085,fw)*bxw(q.y,.92,1.28,fw)); base=mix(mix(base,vec3(.50,.46,.38)*mix(vec3(1.),t.c,.6),st),wd,in_); gRough=mix(gRough,.38,in_); gB*=1.-in_; gAO*=1.-.4*in_*smoothstep(1.9,2.35,q.y); } }
   wall=base;
   vec3 reveal=base*mix(.42,.62,step(cu2,w0)+step(1.-w0,cu2)); if(bal>.5) reveal=base*(.40+.25*smoothstep(1.,.3,fv));
   vec3 gl=mix(vec3(.055,.068,.075),vec3(.10,.125,.135),rh); float curt=step(.55,h21(vec2(id,fl)+s*63.))*far; gl=mix(gl,mix(vec3(.42,.39,.34),vec3(.30,.25,.19),r1),curt*.55*step(.5+.3*sin(rh*40.),cu2));
   float mu=(1.-bx(abs(cu2-.5),.012,1.))*far; if(bal>.5||strip>.5) mu=max(mu,(1.-bx(abs(fract(cu2*3.)-.5),.03,1.))*.8*far); vec3 fr=wc<.5||wc>1.5?vec3(.55,.54,.51):vec3(.16,.13,.11); gl=mix(gl,fr,mu*glass);
   base=mix(base,reveal,open*(1.-glass)); base=mix(base,gl,glass); gWin=glass*(1.-mu);
   float lit=step(villa?.50:mix(.34,.80,h21(vec2(fl,s*83.))),h21(vec2(id,fl)+s*77.)); gLit=glass*lit*(1.-mu)*mix(.25,1.,rh*rh)*(.75+.5*smoothstep(.2,.9,fv2)); gLc=lampC(h21(vec2(fl,id)+s*21.)); if(curt>.5) gLit*=.65;
   gB*=1.-gWin; gRough=mix(gRough,.06,gWin); base=mix(base,base*.6+vec3(.17,.20,.215)*(1.-curt*.6),gWin); gMetal=gWin*.62; gAO*=1.-.35*open*(1.-glass);
#if QUALITY>1
   float rec_=bal<.5&&strip<.5&&!mosque&&(abs(wc-3.)<.5||abs(wc-6.)<.5)?ok:0.;
   { float nr=(1.-smoothstep(.11,.26,px))*ok; if(nr>0.&&!mosque){
     vec2 o=co,z=vec2(.25),m,u; float in_=1.,rec=0.; float ph=0.; vec2 c0;
     if(bal>.5||strip>.5){ /* the back of a balcony or a long window: sliding panes side by side, behind the edge of the wall */ float rep=strip>.5?max(1.,floor(cw*.96/1.7+.5)):max(1.,floor(cw*.86/1.9+.5)),a=(cu2-w0)/(1.-2.*w0); in_=glass; rec=1.; m=vec2(rep*2.*wb.z/2.56/(cw*(1.-2.*w0)),-2.*wb.w/2.56/((v1-v0)*fh)); u=vec2(.5+(fract(a*rep)*2.-1.)*wb.z/2.56,1.-(wb.y+(clamp((fv2-v0)/(v1-v0),0.,1.)*2.-1.)*wb.w)/2.56); }
     else { m=vec2(1./sx,-1./sy)/2.56; u=vec2(.5+(cu-.5)*cw*m.x,1.+(fv*fh-up-z0*sy)*m.y); in_=step(abs(u.x-.5),.499)*step(abs(u.y-.5),.499); }
     vec4 g=vec4(dUY.x*m.x,dUY.y*m.y,dUY.z*m.x,dUY.w*m.y)*.25; float hh=0.;
     if(in_>.01){
      if(px<.075&&rec<.5){ hh=dig(o,z,u,sd*m,g,px<.03?14.:8.,.11,-.25)*(1.-smoothstep(.05,.075,px)); u+=sd*m*hh; }
      PT a=look(o,z,u,g); float w=nr*in_; vec3 c=mix(a.c,a.c*2.*wall,a.paint); c*=mix(1.,.62+.38*a.ao,1.-a.glass); { /* frames of white, brown, black or gold coloured metal, the same all over one house */ float ft=fract(s*389.7); vec3 fc=ft<.40?vec3(1.):ft<.58?vec3(.36,.24,.16):ft<.74?vec3(.16,.16,.165):ft<.88?vec3(.80,.66,.45):vec3(.62,.64,.65); c*=mix(fc,vec3(1.),max(a.paint,wc>.5&&wc<1.5||wc>3.5&&wc<4.5?1.:0.)); }
      
      if(rec<.5&&px<.075&&sunny>0.) gSh=mix(1.,shade(o,z,u,sm*m,g,hh,.11),w*(1.-smoothstep(.05,.075,px)));
      if(rec<.5&&sunny>0.){ float hd=clamp(su.y/max(su.z,.12),0.,4.)*.15/fh; gSh=min(gSh,1.-w*a.glass*(1.-smoothstep(-.012,.012,v1-hd-fv))); }
      if(rec>.5&&bal>.5) gSh=mix(gSh,0.,w*sunny*step(v1-.35*clamp(su.y/max(su.z,.12),0.,2.4),fv2));
      vec3 b1=mix(reveal,c,rec>.5?glass:1.); if(rec>.5) w=nr*open; base=mix(base,mix(b1,vec3(.045,.055,.06),a.glass*in_),w); gWin=mix(gWin,a.glass*in_,w); gRough=mix(gRough,mix(mix(a.rough,wR,a.paint),.045,a.glass),w); gMetal=mix(gMetal,a.glass*.16+(1.-a.glass)*(1.-a.paint)*.25,w); gAO=mix(gAO,mix(a.ao,1.,a.glass),w);
      gB=mix(gB,(Ta*a.n.x+vec3(0.,a.n.y,0.))*(1.-a.glass)+wB*a.paint+Ta*((rh-.5)*.03)*a.glass,w);
      if(a.glass>.01){ /* curtain, blind or the room */ float e=h21(vec2(id,fl)+s*63.),e2=fract(e*7.7),x=(cu-.5)*cw+sl.x*hh; vec3 rc; vec2 q=vec2(x+(e2-.5)*1.5,fv*fh/sy*.87+sl.y*hh+.05);
       if(e<.30){ float f=x*19.+sin(x*7.+e*50.)*2.; vec3 cc=e2<.22?vec3(.62,.56,.45):e2<.34?vec3(.42,.20,.14):e2<.46?vec3(.30,.36,.38):e2<.56?vec3(.50,.36,.10):e2<.64?vec3(.16,.26,.20):e2<.72?vec3(.46,.24,.28):vec3(.66,.64,.58); rc=cc*(.62+.38*sin(f))*(.8+.2*sin(f*.37+2.)); rc=mix(rc,vec3(.02),step(abs(x-(e2-.5)*.7),.05+.12*step(.7,e2))); }
       else if(e<.44&&fv>mix(v0+.1,v1-.05,e2)){ rc=(e2<.5?vec3(.60,.57,.50):vec3(.40,.35,.28))*(.78+.22*bx(fract(fv*fh*16.),.18,1.)); }
       else if(low&&e<.44+.07*step(r4,.62)){ /* foil against the sun, or a sheet of board */ float cr=wn(vec2(x,fv*fh)*9.+e*70.,1.); rc=e2<.6?vec3(.52,.53,.54)*(.45+.9*cr):vec3(.34,.24,.14)*(.8+.3*cr); }
       else rc=room(mix(k>1.5&&k<4.5||k>5.5?58.+floor(e2*4.):52.+floor(e2*6.),62.,step(3.5,k)*step(k,4.5)*step(.3,e2)),q,sl,dUY,px<.035?9.:px<.09?5.:0.).rgb;
       float fre=pow(1.-min(1.,dot(V,N)),3.); gEm+=rc*a.glass*w*(1.-fre)*mix(e<.30?.16:.10,lit*mix(.20,.42,rh)+.006,uNight); gLit*=1.-w; } } } }
   if(rec_>.5&&px<.6){ /* railing or grille, a hand in front of the wall */ float r_=step(4.5,wc),dp=r_<.5?.09:.035; vec2 k_=vec2(sx,sy),q=vec2((cu-.5)*cw,fv*fh-up)/k_-vec2(0.,z0),w=max(vec2(fwidth(U),fwidth(Y))*1.1/k_,.002); vec2 c=grid(r_,q+sd*dp/k_,w)*(1.-smoothstep(.35,.6,px)); if(sunny>0.&&px<.15) gSh=min(gSh,1.-.8*(1.-gWin)*grid(r_,q+sm*(dp+.02)/k_,max(w,.012)).x);
    vec3 iron=r_>.5&&r2>.5?vec3(.60,.585,.54):vec3(.075,.072,.07); base=mix(base,iron,c.x); gB=mix(gB,Ta*c.y*1.2,c.x); gRough=mix(gRough,.45,c.x); gMetal=mix(gMetal,.15,c.x); gAO=mix(gAO,1.,c.x); float o_=1.-c.x; gWin*=o_; gEm*=o_; gLit*=o_; }
#endif
   if(bal>.5&&far>.02){ float rail=bxw(cu,.035,.965,aU)*bx(fv,.0,.30)*ok,slab=bx(fv,.0,.055)*bxw(cu,.02,.98,aU)*ok; float bars=r3<.4?1.:r3<.75?bx(fract(U/.12),.32,.68):.35; vec3 rc=r3<.4?paint*1.05:r3<.75?vec3(.20,.19,.18):vec3(.30,.40,.42); bars=mix(bars,r3<.4?1.:.4,clamp(px*9.,0.,1.)); float m=rail*bars*far; base=mix(base,rc,m); base=mix(base,paint*1.05,slab*far); gWin*=1.-m; gMetal*=1.-m; gLit*=1.-m; gEm*=1.-m; gB*=1.-m; }
   if(low&&strip<.5){ /* wall units. Near the camera real models stand in front of these, see mesh.ts */ /* between two windows */ float ib=floor(U/cw+.5),au_=U/cw-ib+.5,ah=fract(ib*.618034*1.7+fl*.7548777+fract(s*53.)),ac0=.5-.42/cw,ac1=.5+.42/cw,on=step(mix(.3,.78,fract(s*29.3)),ah)*far*step(fl,floor((shopB?H-4.2+fh:H)/fh+.01)-1.5)*step(1.,fl)*step(.5,ib)*step(ib,cnt-.5),on0=on; { float a=step(.45,fract(ib*.618034+fract(s*97.))),b=step(.45,fract((ib-1.)*.618034+fract(s*97.))); on*=1.-max(a,b)*step(.30,style)*step(style,.80)*step(2.4,cw); }
#if QUALITY>1
    on*=smoothstep(44.,50.,distance(vW,cameraPosition)); /* models take over */
#endif
    float ac=on*bxw(au_,ac0,ac1,aU)*bxw(fv,.315,.505,aV),shd=on*bxw(au_,ac0+.02,ac1+.03,aU)*bxw(fv,.27,.34,aV); base*=1.-.45*shd*(1.-ac); vec2 fan=vec2((au_-ac0)*cw-.30,(fv-.41)*fh); vec3 au=mix(vec3(.60,.59,.56),vec3(.30),1.-smoothstep(.21,.21+px,length(fan))); base=mix(base,au*(.85+.3*fract(ah*9.)),ac); gWin*=1.-ac; glass*=1.-ac; gMetal*=1.-ac; gEm*=1.-ac; gLit*=1.-ac; gB*=1.-ac;
    // Rust and water marks under each unit.
    { float x=(au_-ac0)*cw,y=(.33-fv)*fh; float drip=on0*bxw(x,.22,.60,.09)*step(0.,y)*(1.-smoothstep(.2+.5*fract(ah*31.),1.1+1.6*fract(ah*17.),y)),n=wn(vec2(U*11.,Y*.35),1.); base=mix(base,base*vec3(.60,.50,.40),drip*(.25+.65*n)*(1.-open)); }
#if QUALITY>1
    /* Rain pipe beside the corner, one cable that somebody added later. */
    float dp=U-.34; if(px<.14&&L>6.&&r4<.62&&!jut){ float w=1.-smoothstep(.07,.14,px),a=dp+sl.x*.06,c=(1.-smoothstep(.055,.055+px,abs(a)))*step(shops?4.3:.2,Y)*w,b=c*step(abs(fract(Y/1.65)-.5),.018); base=mix(base*(1.-.35*w*(1.-smoothstep(.0,.11,abs(dp-.06)))*step(shops?4.3:.2,Y)),mix(paint*.92,vec3(.42,.41,.39),step(.5,r1))*(.85+.3*b),c); gB=mix(gB,Ta*clamp(a/.055,-1.,1.)*1.4,c); gRough=mix(gRough,.45,c); gWin*=1.-c; gEm*=1.-c;
     float yc=fh*(1.+floor(r2*3.))+.18+.05*sin(U*.9+s*30.),q=(1.-smoothstep(.011,.011+px,abs(Y-yc)))*min(1.,.022/px)*w*step(.4,r3)*(1.-open); base=mix(base,vec3(.05),q*.85); }
#endif
   }
   if(shops&&Y<shopT){ float n=max(1.,floor(L/5.4+.5)),wq=L/n,sc=U/wq,si=floor(sc),sf=fract(sc),sr=h21(vec2(si,s*40.)); float sign_=bx(sf,.015,.985)*bx(Y,3.12,4.08),vr=-1.,sj=floor(fract(sr*61.7)*88.),rm=float(ROOM[int(sj)]),mr=step(.5,fract(sr*37.))*2.-1.,shut=step(fract(sr*23.),.07),open_=step(.10,fract(sr*17.)); if(rl){ float e=-vB.w-.75,hf=floor(e/64.); vr=floor(hf*.25); hf-=4.*vr; rm=floor(e-64.*(hf+4.*vr)); if(vr>1.5) mr=-1.; else if(vr>.5) mr=1.; if(hf>.5){ sf=fract(sf*2.); wq*=.5; } shut=0.; open_=1.; sign_=0.; /* the board is a thing of its own, see boards.ts */ } float below=step(Y,3.12);
    int hi=int(fract(sr*37.7)*12.); vec3 hc=BG[hi]; float tx1=0.,tx2=0.,lg=0.,rais=step(.45,fract(sr*43.));
    if(!rl){ float k_=max(1.,wq/5.12); vec2 c=vec2(mod(sj,4.),floor(sj*.25)),g=vec2(k_/wq*.25,-1./.96*.045410),q_=vec2(.5+(sf-.5)*k_,1.-(Y-3.12)/.96); /* 88 boards, 4 beside each other, 186 of 4096 pixels high */ if(q_.x>.004&&q_.x<.996&&q_.y>0.&&q_.y<1.) tx1=textureGrad(uSigns,vec2((c.x+q_.x)*.25,(c.y+q_.y)*.045410),vec2(dUY.x,dUY.y)*g,vec2(dUY.z,dUY.w)*g).r; lg=step(q_.x,.178)*(1.-step(.5,mod(c.x,2.))); if(tx1<.9&&rais>.5&&px<.05&&bx(q_.x,.02,.98)*bx(q_.y,.07,.93)>.5) tx2=textureGrad(uSigns,vec2((c.x+q_.x-.0022)*.25,(c.y+q_.y-.030)*.045410),vec2(.0016,0.),vec2(0.,.0016)).r; /* the same letters, blurred and a little lower: their shade by day, their glow at night */ }
    float kin=mix(.36,.52,uNight)*mix(1.,.06,uNight*(1.-open_))*mix(.45,1.,open_),fre=pow(1.-min(1.,dot(V,N)),3.); vec3 fc,fB=vec3(0.),em=vec3(0.),gB_=vec3(0.); float fg,fR=.5,fM=0.,fA=1.,fS=1.;
#if QUALITY>1
    if(uBare>0.){ float sh_=bx(sf,.035,.965)*bx(Y,.12,3.),dr=max(1.-bx(abs(fract(sf*3.)-.5),.0,.49),bx(Y,2.3,2.37)); fg=sh_*(1.-dr)*(1.-shut); fc=mix(wall,mix(vec3(.40,.41,.41),vec3(.33),shut),sh_); em=room(rm,vec2((sf-.5)*mr*min(wq,5.76),Y-.12),vec2(0.),dUY,0.).rgb*fg*kin; } else { /* the front: frames, door, handles, step, papers on the glass, a tiled foot */ bool two=vr<0.?fract(sr*51.)>.5:vr>.5; vec2 o=vec2(two?.5:0.,.5),z=vec2(.5,.25),m=vec2(mr/wq,-1./3.04),u=vec2(.5+(sf-.5)*mr,1.-Y/3.04); vec4 g=cut(vec4(dUY.x*m.x*.5,dUY.y*m.y*.25,dUY.z*m.x*.5,dUY.w*m.y*.25),.02); float hh=0.,kd=1.-smoothstep(.05,.075,px); if(kd>0.){ hh=dig(o,z,u,sd*m,g,px<.03?14.:8.,.16,-.25)*kd; u+=sd*m*hh; }
     PT a=look(o,z,u,g); vec3 al=fract(sr*71.)<.5?vec3(1.):fract(sr*71.)<.75?vec3(.35):hc*1.4; fg=a.glass; fc=mix(a.c*(u.y>.80&&two?vec3(1.):al),a.c*2.*wall,a.paint); fR=a.rough; fM=(1.-a.paint)*.3; fA=a.ao; fB=(Ta*a.n.x*mr+vec3(0.,a.n.y,0.));
     /* papers on the glass keep their colour beside dark frames, and the lit room shines through them */ float pp=smoothstep(.10,.22,max(a.c.r,max(a.c.g,a.c.b))-min(a.c.r,min(a.c.g,a.c.b)))*(1.-a.paint)*(1.-fg)*step(.7,Y)*step(Y,2.35)*(1.-shut); vec3 pc=a.c; fc=mix(fc,pc,pp);
     if(shut>.5&&u.y<.955&&u.y>.045&&abs(u.x-.5)<.478){ vec4 g2=cut(vec4(dUY.x,-dUY.y,dUY.z,-dUY.w)*(.25/2.4),.03); a=look(vec2(.5,.75),vec2(.25),fract(vec2(U,-Y)/2.4),g2); fg=0.; fc=a.c*2.*mix(vec3(.40,.41,.41),hc*.5,step(.6,fract(sr*81.)))*(.8+.2*wn(p,2.)); fR=.5; fM=.35; fB=Ta*a.n.x+vec3(0.,a.n.y,0.); }
     if(kd>0.&&sunny>0.&&shut<.5) fS=mix(1.,shade(o,z,u,sm*m,g,hh,.16),kd);
     fc*=mix(1.,.6+.4*fA,1.-fg);
     if(fg>.01){ float x=((u.x-.5)*5.76)*min(wq/5.76,1.); vec4 c=room(rm,vec2(x,(1.-u.y)*2.88-.10),sl*vec2(mr,1.),dUY,px<.03?18.:px<.06?11.:px<.14?6.:0.); em=c.rgb*fg*(1.-.85*fre)*kin; if(px<.09){ vec2 q_=vec2(floor(U*1.02),s*53.),tl=(vec2(h21(q_),h21(q_+7.))-.5)*.05+(vec2(wn(vec2(U,Y*.5),1.3),wn(vec2(U*.5,Y),1.1))-.5)*.05; /* each pane hangs a little crooked and is not quite flat */ vec4 m_=across(vec2(U,Y)-(sl+tl)*17.,vec2(U,Y)-(sl+tl)*6.,s); em=em*(1.-.18*m_.a*(1.-uNight))+m_.rgb*m_.a*fg*(.15+.75*fre)*mix(.66,.02,uNight); gB_=Ta*tl.x+vec3(0.,tl.y,0.); } } em+=pc*pp*kin*.45*uNight; }
#else
    { float sh_=bx(sf,.035,.965)*bx(Y,.12,3.),dr=max(1.-bx(abs(fract(sf*3.)-.5),.0,.49),bx(Y,2.3,2.37)); fg=sh_*(1.-dr)*(1.-shut); fc=mix(wall,mix(vec3(.40,.41,.41),vec3(.33),shut),sh_); em=room(rm,vec2((sf-.5)*mr*min(wq,5.76),Y-.12),vec2(0.),dUY,0.).rgb*fg*kin; }
#endif
    /* The board stands 16 cm in front of the wall and shades what is below. */
    fS*=mix(1.,1.-smoothstep(-.04,.02,Y-(3.12-.16*clamp(su.y/max(su.z,.05),0.,9.))),sunny); fA*=1.-.35*bx(Y,2.80,3.12);
    float pale=step(.5,hc.g); vec3 ink=mix(INK[int(fract(sr*5.3)*4.)+int(pale)*4],MARK[int(fract(sr*8.1)*4.)],lg*step(.35,fract(sr*3.1))),sc_=hc; if(rais>.5&&px<.05){ float r_=fract(U/.11); sc_*=mix(1.,.72+.28*bx(r_,.10,.94),step(.62,fract(sr*77.))*(1.-smoothstep(.012,.04,px))); /* a third of the boards is made of slats */ } sc_*=1.-.55*tx2*(1.-tx1); sc_=mix(sc_,ink,tx1); float edge=max(1.-bx(sf,.015+.035/wq,.985-.035/wq),1.-bx(Y,3.155,4.045)); sc_=mix(sc_,vec3(.42,.43,.43),edge*far); vec3 sB=vec3(0.); if(px<.08){ sB+=Ta*(smoothstep(.015+.05/wq,.015,sf)*-1.+smoothstep(.985-.05/wq,.985,sf))*.8; sB.y+=(smoothstep(4.04,4.08,Y)-smoothstep(3.17,3.12,Y))*.8; }
    base=mix(mix(wall,sc_,sign_),mix(fc,vec3(.02,.025,.027),fg),below); gWin=fg*below; gB=mix(mix(wB,sB,sign_),fB*(1.-fg)+(Ta*(sr-.5)*.02+gB_)*fg,below); gRough=mix(mix(wR,.38,sign_),mix(fR,.04,fg),below); gMetal=mix(edge*sign_*.4,fM*(1.-fg)+.03*fg,below); gAO=mix(1.-.3*bx(Y,4.08,4.3)*0.,mix(fA,1.,fg),below); gSh=mix(1.,fS,below); gEm=em*below+sc_*sign_*(1.-edge)*.30*(1.-uNight); /* the boards are light boxes, also by day */ /* At night the lettering glows, a pale board only faintly behind dark letters. */ gLit=sign_*(1.-edge)*open_*step(.10,sr)*mix(mix(mix(.34,.04+.85*tx2,rais),1.1,tx1),mix(.46,.04,tx1),pale)*(1.25+.7*fract(sr*13.)); vec3 glow=ink/max(.05,max(ink.r,max(ink.g,ink.b))); gLc=mix(mix(mix(hc*1.6+.03,glow,rais),glow,tx1),vec3(1.,.90,.74),pale); gWin*=1.-shut; }
   else if(!villa&&!mosque&&Y<.55&&far>0.){ base=mix(base,wall*vec3(.52,.50,.48),bx(Y,-2.,.45)*far); }
  }
  if(px<.12&&!ind){ /* the edge of a real corner is broken by 3 cm and rubbed lighter */ float a=step(3.5,mod(vB.z,8.))*(1.-smoothstep(.012,.045,U)),b=step(7.5,mod(vB.z,16.))*smoothstep(L-.045,L-.012,U),w=(1.-smoothstep(.04,.12,px))*(1.-gWin); gB+=Ta*(b-a)*.85*w; base*=1.+.12*(a+b)*w; }
  gLit*=mix(.5,1.,far); base*=mix(vec3(.66,.63,.58),vec3(1.),max(smoothstep(-.2,1.6+1.4*wn(p,.4),Y),gWin)); 
  if(k>9.5&&k<10.5){ base=mix(vec3(.40,.385,.35),vec3(.09,.085,.08),bx(fract(U/6.),.08,.92)*bx(fract(Y/3.4),.12,.90)); gWin=0.;gLit=0.;gMetal=0.;gEm=vec3(0.);gSh=1.;gB=vec3(0.); }
  if(k>7.5&&k<8.5){ /* car park: open decks. The view ray goes on to the ceiling or the floor, past a column and a row of parked cars. */
   float y=fract(Y/3.1)*3.1,o=bx(y/3.1,.36,.88)*bx(fract(U/8.),.05,.95),fin=step(.6,r1)*mix(.4,bx(fract(U/.45),.0,.35),1.-smoothstep(.08,.25,px)); base=vec3(.50,.48,.44)*t.c; vec3 c=vec3(.05); float lamp=0.;
#if QUALITY>1
   { float z=min(12.,sl.y<0.?(2.85-y)/max(-sl.y,.02):y/max(sl.y,.02)),x=U-sl.x*z,up=step(sl.y,0.),dk=floor(Y/3.1); c=mix(vec3(.17),vec3(.26,.25,.235)*(1.-.45*bx(fract(x/8.),.0,.10)),up)*exp(-z*.16); c=mix(c,vec3(.045),step(11.9,z)); lamp=up*bx(fract(x/4.),.32,.68)*bx(fract(z/5.),.45,.50)*step(z,11.8);
     float x1=U-sl.x*1.7,y1=y-sl.y*1.7,cb=floor(x1/2.6),cx=fract(x1/2.6)-.5,h=h21(vec2(cb,dk)+s*41.); if(z>1.7&&h>.35){ float top=1.52-2.2*pow(abs(cx)*2.,5.)*.4,body=step(abs(cx),.36)*step(y1,top)*step(.22,y1); vec3 cc=h>.75?vec3(.62):h>.6?vec3(.30):h>.48?vec3(.05):vec3(.30,.05,.04); c=mix(c,mix(cc,vec3(.03),bx(y1,.95,1.40)*step(abs(cx),.27))*.55,body); lamp*=1.-body; }
     float x2=U-sl.x*3.2; if(z>3.2){ float q=1.-bx(fract(x2/8.+.5),.035,.965); c=mix(c,vec3(.20,.195,.18),q); lamp*=1.-q; } }
#endif
   o*=1.-fin; base=mix(mix(base,vec3(.40,.40,.39),fin*bx(y/3.1,.36,.88)),vec3(.01),o); gEm=o*(c*mix(.42,.30,uNight)+lamp*vec3(.75,.88,1.)*mix(.5,1.1,uNight)); gWin=0.;gMetal=0.;gSh=1.;gB=vec3(0.);gRough=.85;gAO=1.;
#if QUALITY>1
   gLit=0.;
#else
   gLit=o*mix(.05,.30,bx(fract(Y/3.1),.72,.84));
#endif
   gLc=vec3(.80,.92,1.); }
 }
 gEm+=gCity*gWin; gAO*=1.-.50*gMir*gWin; base=mix(base,vec3(.42,.33,.23),uDust*.22); diffuseColor.rgb=base*(1.-.18*uWet*(1.-gWin)); gRough=mix(gRough,gRough*.6,uWet);
}`;
