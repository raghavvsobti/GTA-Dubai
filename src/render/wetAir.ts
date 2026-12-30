import * as THREE from 'three';
/** Two passes at half size after the scene.
 *  MIRROR: wet road shows the houses, cars and lights around it. It walks along the mirrored ray through the finished picture, so nothing is drawn twice.
 *  What lies outside of the picture is missing there: the road then keeps the mirror of the sky and the lamps from its own shader. The road writes how much of a mirror it is into the alpha channel, 1 = none, 2 = water.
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
vec3 strokes(vec3 p,vec3 v,float m){float need=-dot(v,uUp)/max(length(v+uUp*dot(v,-uUp)),.001),tilt=mix(.16,.045,smoothstep(.2,1.,m)),j=ign(gl_FragCoord.xy),top=1.-vU.y;vec3 sum=vec3(0.);
 for(int i=0;i<STREAK;i++){float f=(float(i)+j)/float(STREAK),s=pow(f,1.6)*top,ds=1.6*pow(max(f,.02),.6)*top/float(STREAK);vec2 u=vec2(vU.x,vU.y+s);vec3 c=texture2D(tB,u).rgb;if(c.r+c.g+c.b<.02)continue;float g=raw(u);if(sky(g))continue;vec3 e=P(u,g)-p;float h=dot(e,uUp);if(h<.2)continue;float a=(h/max(length(e-uUp*h),.3)-need)/(2.*tilt);sum+=min(c,vec3(6.))*exp(-a*a)*ds;}
 return sum/(tilt*3.54)*(2./uProj[1][1]);}
#endif
void main(){gl_FragColor=vec4(0.);float m=texture2D(tC,vU).a-1.;if(m<.02)return;float d=raw(vU);if(sky(d))return;
 vec3 p=P(vU,d),v=normalize(p);
#ifdef STREAK
 if(uStreak>0.){float c=max(0.,-dot(v,uUp));gl_FragColor.rgb=strokes(p,v,m)*uStreak*(.10+.90*pow(1.-c,3.));}
#endif
 if(m<.25)return;
 vec3 w=(uCam*vec4(p,1.)).xyz;float far=-p.z;
 /* small waves: from the drops while it rains, and a trembling that breaks a mirror on rough stone */
 vec2 q=mod(w.xz,512.);float a=(.006+.020*uRain+.03*(1.-m))*exp(-far*.012);vec3 e=vec3(n1(q*5.+uTime*2.1)-.5,0.,n1(q*5.-uTime*1.7+31.)-.5)*a;
 vec3 n=normalize(uUp+(transpose(mat3(uCam))*e)*2.),r=reflect(v,n);float c=max(0.,dot(-v,n)),F=min(1.,.03+1.15*pow(1.-c,4.));
 float t=max(.12,far*.012),k=1.+.30*(24./float(STEPS)),j=ign(gl_FragCoord.xy);t*=1.+(k-1.)*j;float t0=0.;vec2 u=vU;bool hit=false;
 for(int i=0;i<STEPS;i++){vec3 s=p+r*t;if(s.z>-.2)break;u=uvOf(s);if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;float g=raw(u);if(!sky(g)){float z=P(u,g).z,b=z-s.z;if(b>0.&&b<max(.35,(t-t0)*1.7)){hit=true;break;}}t0=t;t*=k;}
 if(!hit)return;for(int i=0;i<5;i++){float x=(t0+t)*.5;vec3 s=p+r*x;vec2 o=uvOf(s);float g=raw(o);if(!sky(g)&&P(o,g).z>s.z){t=x;u=o;}else t0=x;}
 /* longer ways through rough water blur, most of all upright */
 float o=min(.012,(.0006+.010*(1.-m))*t/max(6.,far));vec4 x0=texture2D(tC,u);vec3 s=x0.rgb*.4+texture2D(tC,u+vec2(0.,o)).rgb*.2+texture2D(tC,u-vec2(0.,o)).rgb*.2+texture2D(tC,u+vec2(o*.4,o*1.8)).rgb*.1+texture2D(tC,u-vec2(o*.4,o*1.8)).rgb*.1;
 vec2 b=smoothstep(vec2(0.),vec2(.07),u)*smoothstep(vec2(0.),vec2(.05),1.-u);float g=F*b.x*b.y*(1.-smoothstep(1.25,1.6,x0.a)*.8)*(1.-smoothstep(160.,320.,t));gl_FragColor=vec4(gl_FragColor.rgb*(1.-.6*g)+min(s,vec3(12.))*g,g);}`;
export const SHAFTS = DEPTH + /* glsl */`uniform highp sampler2DShadow tS;uniform mat4 uCam,uSm;uniform vec3 uSun,uEye;uniform float uSeed,uFoot;uniform vec2 uPx;
/* Share of the ground before a wall or under a roof that has sun. What is bright there throws light back into the shade. */
float ground(vec3 p){vec4 q=uSm*vec4(p,1.);q.xyz/=q.w;vec2 e=abs(q.xy*2.-1.);return max(e.x,e.y)>.97||q.z>1.||q.z<0.?0.:texture(tS,q.xyz);}
float bounce(float d,vec3 v){if(sky(d)||-v.z>220.)return 0.;vec3 a=P(vU+vec2(uPx.x,0.),raw(vU+vec2(uPx.x,0.)))-v,b=v-P(vU-vec2(uPx.x,0.),raw(vU-vec2(uPx.x,0.))),e=P(vU+vec2(0.,uPx.y),raw(vU+vec2(0.,uPx.y)))-v,f=v-P(vU-vec2(0.,uPx.y),raw(vU-vec2(0.,uPx.y)));
 vec3 n=normalize(mat3(uCam)*cross(abs(a.z)<abs(b.z)?a:b,abs(e.z)<abs(f.z)?e:f)),w=(uCam*vec4(v,1.)).xyz;float up=max(n.y,0.),k=(1.-up)*(1.-up)*exp(-max(w.y-uFoot-3.,0.)/22.);if(k<.05)return 0.;
 vec2 o=normalize(n.xz+vec2(1e-3)),t=vec2(-o.y,o.x)*2.5;float g=0.;w.y=uFoot+.4;g+=ground(w+vec3(o*2.+t,0.).xzy);g+=ground(w+vec3(o*5.-t,0.).xzy);g+=ground(w+vec3(o*9.+t*2.,0.).xzy);g+=ground(w+vec3(o*15.-t*2.,0.).xzy);return g*.25*k;}

void main(){float d=raw(vU);vec3 v=P(vU,sky(d)?(uRev>.5?1e-6:.999999):d),w=mat3(uCam)*normalize(v);float L=sky(d)?FAR:min(length(v),FAR),c=dot(w,uSun),g=.72,j=ign(gl_FragCoord.xy+uSeed),sum=0.,t=0.;
 float ph=(1.-g*g)/(12.566*pow(max(1.+g*g-2.*g*c,1e-4),1.5));
 for(int i=0;i<STEPS;i++){float f=(float(i)+j)/float(STEPS),s=f*f*L,ds=2.*f*L/float(STEPS);vec3 p=uEye+w*s;vec4 q=uSm*vec4(p,1.);q.xyz/=q.w;vec2 e=abs(q.xy*2.-1.);float in_=1.-smoothstep(.85,.98,max(e.x,e.y)),lit=q.z<=1.&&q.z>=0.?texture(tS,q.xyz):1.;sum+=mix(1.,lit,in_)*exp(-max(p.y-6.,0.)/70.)*ds;}
 gl_FragColor=vec4(sum*ph,bounce(d,v),0.,1.);}`.replaceAll('FAR', '520.');
