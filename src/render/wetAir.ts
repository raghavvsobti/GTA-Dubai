import * as THREE from 'three';
/** Passes at half size and smaller after the scene.
 *  MIRROR: wet road shows the houses, cars and lights around it. It walks along the mirrored ray through the finished picture, so nothing is drawn twice.
 *  What lies outside of the picture is missing there: the road then keeps the mirror of the sky and the lamps from its own shader. The road writes how much of a mirror it is into the alpha channel, 1 = none, 2 = water.
 *  BOUNCE: light that one surface throws on another. Each place looks at the picture around it and takes in what stands in front of it: a sunny pavement lights the wall and the chin above it, a shop window the stones before it.
 *  SHAFTS: light in the dusty air, walked along each line of sight through the widest shadow ring: beams between towers. */
const DEPTH = /* glsl */`uniform highp sampler2D tD;uniform mat4 uInv;uniform float uRev;varying vec2 vU;
float raw(vec2 u){return texture2D(tD,u).r;}bool sky(float d){return uRev>.5?d<=0.:d>=1.;}
vec3 P(vec2 u,float d){vec4 v=uInv*vec4(u*2.-1.,uRev>.5?d:d*2.-1.,1.);return v.xyz/v.w;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
`;
export const MIRROR = DEPTH + /* glsl */`uniform sampler2D tC;
#ifdef STREAK
uniform sampler2D tB;uniform float uStreak;
#endif
uniform mat4 uProj,uCam;uniform vec3 uUp;uniform float uTime,uRain;
float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y);}
float n1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+1.),f.x),f.y);}
vec2 uvOf(vec3 p){vec4 q=uProj*vec4(p,1.);return q.xy/q.w*.5+.5;}
#ifdef STREAK
/* Stone is rough, so a lamp in it is no point but a long upright stroke. For each place on the road: all bright things above it in the picture, weighed by how far the road would have to tilt to show them. */
vec3 strokes(vec3 p,vec3 v,float m){float need=-dot(v,uUp)/max(length(v+uUp*dot(v,-uUp)),.001),tilt=mix(.16,.045,smoothstep(.2,1.,m)),j=ign(gl_FragCoord.xy)/* the whole step: with gaps between the steps every lamp stood on the road a second time */,top=1.-vU.y,j2=h1(gl_FragCoord.xy);vec3 sum=vec3(0.);
 for(int i=0;i<STREAK;i++){float f=(float(i)+j)/float(STREAK),s=pow(f,1.6)*top,ds=1.6*pow(max(f,.02),.6)*top/float(STREAK);vec2 u=vec2(vU.x+(fract(j2+float(i)*.618034)-.5)*(.012+.10*s),vU.y+s);/* the sides of a stroke are soft */vec3 c=texture2D(tB,u).rgb;if(c.r+c.g+c.b<.02)continue;float g=raw(u);if(sky(g))continue;vec3 e=P(u,g)-p;float h=dot(e,uUp);if(h<.2)continue;float a=(h/max(length(e-uUp*h),.3)-need)/(2.*tilt);sum+=min(c,vec3(6.))*exp(-a*a)*ds;}
 return sum/(tilt*3.54)*(2./uProj[1][1]);}
#endif
void main(){gl_FragColor=vec4(0.);float m=texture2D(tC,vU).a-1.;if(m<.02)return;float d=raw(vU);if(sky(d))return;
 vec3 p=P(vU,d),v=normalize(p);
#ifdef STREAK
 if(uStreak>0.){float c=max(0.,-dot(v,uUp));gl_FragColor.rgb=strokes(p,v,m)*uStreak*(.025+.975*pow(1.-c,4.));/* from steeply above stone gives back next to nothing. A row of lit shop windows is wide: a soft limit keeps it a shimmer */gl_FragColor.rgb/=1.+1.1*max(gl_FragColor.r,max(gl_FragColor.g,gl_FragColor.b));}
#endif
 if(m<.2)return;
 vec3 w=(uCam*vec4(p,1.)).xyz;float far=-p.z;
 /* small waves: from the drops while it rains, and a trembling that breaks a mirror on rough stone */
 vec2 q=mod(w.xz,512.);float a=(.008+.030*uRain+.05*(1.-m))*exp(-far*.012);vec3 e=vec3(n1(q*5.+uTime*2.1)-.5,0.,n1(q*5.-uTime*1.7+31.)-.5)*a;
 vec3 n=normalize(uUp+(transpose(mat3(uCam))*e)*2.),r=reflect(v,n);float c=max(0.,dot(-v,n)),F=(.02+.98*pow(1.-c,5.))*mix(.55,1.,smoothstep(.4,.9,m)); /* water gives back 2 % from above and all of it only at the horizon. A thin film on rough stone gives back about half of this */
 float t=max(.12,far*.012),k=1.+.30*(24./float(STEPS)),j=ign(gl_FragCoord.xy);t*=1.+(k-1.)*j;float t0=0.;vec2 u=vU;bool hit=false;
 for(int i=0;i<STEPS;i++){vec3 s=p+r*t;if(s.z>-.2)break;u=uvOf(s);if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;float g=raw(u);if(!sky(g)){float z=P(u,g).z,b=z-s.z;if(b>0.&&b<max(.35,(t-t0)*1.7)){hit=true;break;}}t0=t;t*=k;}
 if(!hit)return;for(int i=0;i<5;i++){float x=(t0+t)*.5;vec3 s=p+r*x;vec2 o=uvOf(s);float g=raw(o);if(!sky(g)&&P(o,g).z>s.z){t=x;u=o;}else t0=x;}
 /* longer ways through rough water blur, most of all upright */
 float o=min(.045,(.0010+.10*(1.-m)+.008*uRain)*t/max(4.,far));vec4 x0=texture2D(tC,u);vec3 s=vec3(0.);float W=0.;for(int i=-4;i<=4;i++){float f=(float(i)+j-.5)*.25,q_=exp(-f*f*2.);vec2 z=vec2(f*.25*sin(float(i)*2.4),f)*o*2.;s+=min(texture2D(tC,clamp(u+z,.001,.999)).rgb,vec3(6.))*q_;W+=q_;}s/=W;
 /* a lamp or a tail light is many times brighter than the street: its mirror keeps the colour, not the full strength */ float hi=max(s.r,max(s.g,s.b));s*=1./(1.+max(0.,hi-mix(.25,.6,m))*mix(2.4,.55,smoothstep(.45,.85,m)));
 vec2 b=smoothstep(vec2(0.),vec2(.12),u)*smoothstep(vec2(0.),vec2(.10),1.-u);float g=F*b.x*b.y*(1.-smoothstep(1.25,1.6,x0.a)*.8)*(1.-smoothstep(160.,320.,t));gl_FragColor=vec4(gl_FragColor.rgb*(1.-.6*g)+s*g,g);}`;
export const SHAFTS = DEPTH + /* glsl */`uniform highp sampler2DShadow tS;uniform mat4 uCam,uSm;uniform vec3 uSun,uEye;uniform float uSeed;

void main(){float d=raw(vU);vec3 v=P(vU,sky(d)?(uRev>.5?1e-6:.999999):d),w=mat3(uCam)*normalize(v);float L=sky(d)?FAR:min(length(v),FAR),c=dot(w,uSun),g=.72,j=ign(gl_FragCoord.xy+uSeed),sum=0.,t=0.;
 float ph=(1.-g*g)/(12.566*pow(max(1.+g*g-2.*g*c,1e-4),1.5));
 for(int i=0;i<STEPS;i++){float f=(float(i)+j)/float(STEPS),s=f*f*L,ds=2.*f*L/float(STEPS);vec3 p=uEye+w*s;vec4 q=uSm*vec4(p,1.);q.xyz/=q.w;vec2 e=abs(q.xy*2.-1.);float in_=1.-smoothstep(.85,.98,max(e.x,e.y)),lit=q.z<=1.&&q.z>=0.?texture(tS,q.xyz):1.;sum+=mix(1.,lit,in_)*exp(-max(p.y-6.,0.)/70.)*ds;}
 gl_FragColor=vec4(sum*ph,0.,0.,1.);}`.replaceAll('FAR', '520.');
/** Light from the neighbours, at a quarter of the size. rgb: light that arrives, as a white wall would show it. a: depth, for the soft filter in the last pass. tC is a small copy of the picture. */
export const BOUNCE = DEPTH + /* glsl */`uniform sampler2D tC;uniform mat4 uProj;uniform vec2 uPx;uniform float uR;
void main(){float d0=raw(vU);gl_FragColor=vec4(0.,0.,0.,1.);if(sky(d0))return;vec3 p=P(vU,d0);if(-p.z>120.){gl_FragColor.a=min(1.,-p.z/160.);return;}
 vec3 l=P(vU-vec2(uPx.x,0.),raw(vU-vec2(uPx.x,0.))),r=P(vU+vec2(uPx.x,0.),raw(vU+vec2(uPx.x,0.))),b=P(vU-vec2(0.,uPx.y),raw(vU-vec2(0.,uPx.y))),t=P(vU+vec2(0.,uPx.y),raw(vU+vec2(0.,uPx.y)));
 vec3 dx=abs(l.z-p.z)<abs(r.z-p.z)?p-l:r-p,dy=abs(b.z-p.z)<abs(t.z-p.z)?p-b:t-p,n=normalize(cross(dx,dy));p+=n*.03;
 float k=uProj[1][1]*.5/-p.z,R=clamp(uR*k,.03,.42),W=R/k,j=ign(gl_FragCoord.xy),a=j*6.2831853;vec3 s=vec3(0.);
 for(int i=0;i<TAPS;i++){float f=(float(i)+fract(j*7.31+.5))/float(TAPS);a+=2.3999632;vec2 u=vU+vec2(cos(a)*uPx.x/uPx.y,sin(a))*R*f;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)continue;float g=raw(u);if(sky(g))continue;
  vec3 v=P(u,g)-p;float e=dot(v,v),q=dot(v,n)/sqrt(max(e,1e-4));if(q<=.02||e>W*W*4.)continue;s+=min(texture2D(tC,u).rgb,vec3(2.6))*q*(f*W*W*1.2/float(TAPS)/(e+.06*W*W/float(TAPS)+.02));}
 gl_FragColor=vec4(s,min(1.,-p.z/160.));}`;
/** Takes the grain out of BOUNCE. What lies at another depth does not mix in. */
export const CALM = /* glsl */`uniform sampler2D tC;uniform vec2 uPx;varying vec2 vU;
void main(){vec4 m=texture2D(tC,vU);vec4 s=vec4(m.rgb,1.);for(int i=0;i<12;i++){float a=float(i)*2.3999632,r=1.+float(i)*.42;vec4 q=texture2D(tC,vU+vec2(cos(a),sin(a))*r*uPx);s+=vec4(q.rgb,1.)*exp(-abs(q.a-m.a)/(.004+m.a*.06));}gl_FragColor=vec4(s.rgb/s.a,m.a);}`;
