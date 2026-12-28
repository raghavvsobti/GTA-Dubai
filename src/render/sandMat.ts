import { DUNES, FOOT, QUDRA, TOE } from '../core/dunes';

/**
 * Sand for the ground shader: dunes, ripples, gravel plains and the beach. All of it is light and colour, no height is changed here.
 * The wind of the picture is the wind of src/core/dunes.ts: it blows to the south east. In the shader x is east and y is south.
 * Colours and the places of plains and light dunes are estimated from the look of the land: pale gold round Al Qudra, red orange east of Lahbab.
 */
const f = (v: number) => v.toFixed(5), W = `vec2(${f(DUNES.wx)},${f(-DUNES.wy)})`;
const box = (d: { x0: number; y0: number; x1: number; y1: number }) => `inBox(G,vec4(${[d.x0, -d.y1, d.x1, -d.y0].map(v => v.toFixed(1)).join(',')}))`;
export const SAND_LIB = /* glsl */`
#define WIND ${W}
float hm(vec2 i){return h21(mod(i,289.)+1.);}
// noise in map metres, it does not repeat for kilometres. x value, yz its slope
vec3 gnd(vec2 p){vec2 i=floor(p),q=p-i,u=q*q*(3.-2.*q),d=6.*q*(1.-q);float a=hm(i),b=hm(i+vec2(1.,0.)),c=hm(i+vec2(0.,1.)),e=hm(i+1.);return vec3(mix(mix(a,b,u.x),mix(c,e,u.x),u.y),d.x*mix(b-a,e-c,u.y),d.y*mix(c-a,e-b,u.x));}
float gn(vec2 p){return gnd(p).x;}
float inBox(vec2 G,vec4 b){vec2 q=min(G-b.xy,b.zw-G);return smoothstep(0.,220.,min(q.x,q.y));}
// 1 where the ground has dunes of its own, src/core/dunes.ts
float realField(vec2 G){return max(${box(DUNES)},${box(QUDRA)});}
// The light of a field of dunes L metres apart and H high: ridges across the wind that bend, end and start again, with a long soft side, a sharp crest and a steep face behind it.
// Comes back as the slope of the ground. o: height 0 to 1, metres behind the crest, how much of the pixel lies on the steep face
vec2 ridges(vec2 G,float L,float H,float fw,out vec3 o){
 vec2 C=vec2(-WIND.y,WIND.x),P=vec2(dot(G,WIND),dot(G,C));vec3 a=gnd(P/(L*2.9)),b=gnd(P/(L*.85)+37.);
 float q=P.x/L+a.x*1.9+b.x*.30;vec2 dq=vec2(1.,0.)/L+a.yz*(1.9/(L*2.9))+b.yz*(.30/(L*.85));
 float k=floor(q),g=q-k,A=smoothstep(.28,.70,gn(vec2(k*5.37+.5,P.y/(L*2.1)+k*11.7))),w=max(fw*length(dq),.004);
 float up=g/.76,dn=(1.-g)/.24,lee=smoothstep(.76-w,.76+w,g);
 float hu=(up<.3?up*up/.6:up-.15)/.85,hd=(dn<.2?dn*dn/.4:dn-.1)/.9,su=min(up/.3,1.)/(.85*.76),sd=-min(dn/.2,1.)/(.9*.24);
 float s=mix(su,sd,lee)*H*A*(1.-smoothstep(.10,.32,fw/L));o=vec3(mix(hu,hd,lee)*A,(g-.76)*L,lee*A);vec2 t=dq*s;return WIND*t.x+C*t.y;}
// The same for a real dune: d metres behind the crest, H its height. The slopes are those of the ground, so the light breaks on the crest line and not on the corners of the mesh.
vec2 crestLight(float d,float H,float fw,out float lee){float up=H/${f(DUNES.windward * (1 - FOOT / 2))},dn=H/${f(DUNES.lee * (1 - TOE / 2))},e=max(fw,.03);lee=smoothstep(-e,e,d);
 return WIND*mix(${f(DUNES.windward)}*clamp((d+up)/(up*${f(FOOT)}),0.,1.),-${f(DUNES.lee)}*clamp((dn-d)/(dn*${f(TOE)}),0.,1.),lee);}
// Ripples: k waves for each metre, east and south. Their numbers fit 500 m. x height -1 to 1, y slope along the wind
vec2 ripple(vec2 p,vec2 k,float bend){float a=6.28319*(dot(p,k)+bend),s=sin(a+.55*sin(a)),c=cos(a+.55*sin(a))*(1.+.55*cos(a));return vec2(s,c);}
`;

/** Open desert. Reads S, c, T, N, wild, p, G, fw, gf and writes c, N, Tl, sandy. Goes where the relief of the land is worked out. */
export const DESERT = /* glsl */`
 { float inF=realField(G),red=smoothstep(16000.,29500.,G.x+3000.*(gn(G/2600.)-.5)),lee=0.; vec3 o=vec3(0.); vec2 sl=vec2(0.);
  /* metres past the foot of a real dune, below 0 on it */ float real=smoothstep(.12,.6,vDune.y),foot_=vDune.y>.05?max(-vDune.x-vDune.y/.1346,vDune.x-vDune.y/.4293):20.,grv=mix(smoothstep(.52,.66,gn(G/610.)*.62+gn(G/143.+9.)*.38)*(1.-.75*red),.62*smoothstep(-1.,15.,foot_+9.*(gn(G/23.)-.5)+5.*(gn(G/5.)-.5)-7.*gn(G/90.)),inF);
  if(real>0.){ float l; vec2 s=crestLight(vDune.x,vDune.y,fw,l); float up=vDune.y/.1346,dn=vDune.y/.4293,on=real*smoothstep(-up-1.,-up+1.,vDune.x)*smoothstep(dn+1.,dn-1.,vDune.x); N=normalize(mix(N,normalize(vec3(-s.x,1.,-s.y)),on)); lee=l*on; o=vec3(on*(1.-clamp(abs(vDune.x)/max(vDune.x<0.?up:dn,.1),0.,1.)),vDune.x,lee); real=on; }
  float big_=wild*(1.-inF)*(1.-grv); vec3 o1; if(big_>.02){ sl+=ridges(G,62.,5.2,fw,o1)*big_; o=mix(o,o1,big_); lee=max(lee,o1.z*big_); }
  vec3 tone=mix(vec3(.56,.415,.262),vec3(.570,.302,.146),red),gy=vec3(.425,.375,.305); float ls=dot(S,vec3(.3,.59,.11));
  tone*=mix(1.,mix(.86,1.10,smoothstep(0.,.8,o.x)),.8); tone=mix(tone,gy*(.86+.28*gn(G/9.)),grv*.8); c=mix(c,tone*mix(1.,ls/.36,.45)*mix(vec3(1.),a.c,.7),wild*.86);
  float dry_=wild*(1.-grv*.85);
#if QUALITY>1
  { vec3 o2; float s2=dry_*(1.-lee)*(1.-smoothstep(.8,3.,fw)); if(s2>.02){ sl+=ridges(G+311.,13.5,.42,fw,o2)*s2; c*=1.+(o2.x-.4)*.10*s2; lee=max(lee,o2.z*s2*.5); } }
  float rp=dry_*(1.-lee),n1=1.-smoothstep(.022,.075,gf),n2=1.-smoothstep(.25,.95,gf),be=(wn(p,.31)-.5);
  if(rp*n2>.01){ vec2 r=ripple(p,vec2(.586,.410),be*2.6); float k=rp*n2*(.35+.65*smoothstep(.35,.65,wn(p,.07))); sl+=WIND*r.y*.075*k; c*=1.+r.x*.035*k; }
  if(rp*n1>.01){ vec2 r=ripple(p,vec2(6.552,4.588),be*7.+(wn(p,1.3)-.5)*2.6+(wn(p,3.7)-.5)*.5); float k=rp*n1*(.45+.55*smoothstep(.25,.6,wn(p+77.,.19))); sl+=WIND*r.y*.21*k; c*=1.+r.x*.075*k; t.n.xy*=1.-.65*k; }
  /* the steep face is smooth, with fans of sand that slid down */ if(lee>.02){ vec2 q=vec2(dot(p,vec2(-WIND.y,WIND.x)),dot(p,WIND)); float fan=vn(vec2(q.x*1.7,q.y*.22))*.6+vn(vec2(q.x*5.1,q.y*.5))*.4; c*=1.+(fan-.5)*.16*lee*n2; t.n.xy*=1.-.6*lee; }
  /* the crest: a pale line of fresh sand, and sand that blows over it */ float rim=exp(-pow((o.y+.35)/(.55+fw),2.))*min(o.x*1.6,1.)*wild; c*=1.+.16*rim;
  /* thin streams of sand that the wind drives over the ground */ { float ws=.30+1.1*uDust; vec2 q=vec2(dot(p,vec2(-WIND.y,WIND.x)),dot(p,WIND)); float st=vn(vec2(q.x*.75+vn(q*.21)*2.2,q.y*.085-uTime*.55)); st=smoothstep(.62,.95,st)*(1.-smoothstep(.12,.8,fw))*ws*wild; c=mix(c,tone*1.22,st*.45); sl*=1.-.4*st; }
  /* single grains that catch the sun */ if(gf<.02){ vec2 cell=floor(p*170.); float h=h21(mod(cell,500.)+3.); if(h>.985){ vec3 gN=normalize(vec3(h21(cell+7.)-.5,.75,h21(cell+19.)-.5)),V=normalize(cameraPosition-vW); c+=vec3(1.9,1.6,1.15)*smoothstep(.965,1.,dot(gN,normalize(V+uSunDir)))*(1.-smoothstep(.006,.02,gf))*wild; } }
#endif
  Tl-=sl; sandy=wild*(1.-grv); }
`;

/** Dry sand of a beach that many feet have crossed, the line of shells the last high water left, and the wet strip. */
export const BEACH = /* glsl */`
 if(bz>.01||sh.y>.05&&abs(sh.x)<14.){ if(had)a=SANDTX; float up=vW.y-.6,sf=smoothstep(.55,.95,sh.y),by=min(sh.y*2.2,1.),near_=step(up,1.1),w=wn(p,.02);
  float hum=wn(p,.17),mm=wn(p,.55); vec3 bs=mix(vec3(.585,.490,.360),vec3(.655,.570,.440),hum*.7+mm*.3)*mix(vec3(1.),a.c,.75); c=mix(c,bs,bz); t=mx(t,a,bz); t.n.z=mix(t.n.z,.96,bz);
  float wetm=near_*by*smoothstep(.62,.20,up+.22*(wn(p,.13)-.5)+.10*(mm-.5)),dryk=bz*(1.-wetm)*(1.-smoothstep(.10,.50,gf));
  if(dryk>.01){ /* feet leave hollows with a soft rim, two sizes */ vec2 q; float tread=smoothstep(.30,.62,wn(p+31.,.045)*.6+hum*.4); vec4 v=pebble(p,1.45,.30+.65*tread,gf,q); Tl-=q*.42*dryk; c*=1.-.13*v.x*dryk; v=pebble(p*mat2(.8,-.6,.6,.8)+3.3,2.35,.35+.6*tread,gf,q); Tl-=vec2(.8*q.x+.6*q.y,.8*q.y-.6*q.x)*.34*dryk; c*=1.-.10*v.x*dryk; vec3 g1=gnd(p*.9),g2=gnd(p*2.3+11.); Tl-=(g1.yz*.10+g2.yz*.10)*dryk; }
  if(near_*by>.01&&gf<.4){ /* shells and dry weed on the line of the last high water */ float l=exp(-pow((up-.80-.10*(wn(p,.06)-.5)-.05*(mm-.5))/.045,2.)),s=smoothstep(.70,.80,wn(p,9.)*.6+wn(p,3.3)*.4); c=mix(c,mix(vec3(.17,.125,.08),vec3(.78,.74,.68),step(.45,h21(floor(mod(p,500.)*7.)))),l*s*.8*by*(1.-smoothstep(.05,.35,gf))); }
  if(near_>.5&&by>.01){ float run=.03+.20*pow(.5-.5*sin(uTime*.92+w*21.),1.6),e=up+.07*(wn(p,.33)-.5)+.03*(wn(p,1.4)-.5),film=sf*smoothstep(run+.010,run-.025,e),shine=by*smoothstep(.30,.10,e);
   c*=mix(vec3(1.),vec3(.47,.46,.47),wetm); t.n.z=mix(t.n.z,.42,wetm); t.n.z=mix(t.n.z,.13,shine); t.n.z=mix(t.n.z,.05,film); t.n.xy*=1.-.85*max(shine,film); t.n.w=mix(t.n.w,1.,wetm);
   float la=wn(p,3.1)*.55+wn(p,7.)*.45,lip=film*smoothstep(run-.050,run-.012,e),web=film*smoothstep(.12,.05,abs(la-.5))*.35; c=mix(c,vec3(.76,.77,.75),max(lip*smoothstep(.30,.52,la),web)*.9); if(lip>.3)t.n.z=.8; } }
`;
