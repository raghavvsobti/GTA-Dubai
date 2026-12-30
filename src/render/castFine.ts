/** Small things of skin, eyes and cloth that only show when a face fills the picture. High and ultra only: rich.on is set when the cast opens. */
export const rich = { on: false };
const HASH = 'vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}';
/** Pores: small pits, one in each cell, less than a millimetre apart. Gives the slope, and in z how deep the pit is. They fade before they are smaller than a pixel. */
export const PORES = `${HASH}
vec3 pores(vec2 p){vec2 c=floor(p),f=p-c;vec3 o=vec3(0.);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(float(i),float(j)),h=h22(c+g),d=f-g-h;float r=dot(d,d),k=exp(-r*9.)*(.35+.65*h.x);o+=vec3(d*k*9.,k);}return o;}`;
/** Slope of the relief at this place. k = how much of it: cheeks and nose have more than the forehead. */
export const PORE_BUMP = '{vec2 pu=vNormalMapUv*vec2(620.,460.);float pf=1.-smoothstep(.35,1.1,max(length(dFdx(pu)),length(dFdy(pu))));if(pf>.01){vec3 pq=pores(pu);float pk=pf*(1.-hs)*(1.-vX.w);mapN.xy+=pq.xy*.055*pk;poreK=pq.z*pk;}}';
/** After the lights: pits hold a little shade and no shine. The oil of the skin is a second, narrower highlight over the wide one. */
export const SKIN_LIGHT = `reflectedLight.directDiffuse*=1.-.10*poreK;reflectedLight.directSpecular*=1.-.5*poreK;
#if NUM_DIR_LIGHTS > 0
{vec3 so=normalize(normalize(vViewPosition)+directionalLights[0].direction),sn=normalize(mix(normal,nonPerturbedNormal,.35));float nl=saturate(dot(normal,directionalLights[0].direction)),sh=min(1.,dot(reflectedLight.directDiffuse,LUM)/max(1e-4,dot(diffuseColor.rgb*directionalLights[0].color,LUM)*max(nl,.05)*.318));reflectedLight.directSpecular+=directionalLights[0].color*sh*nl*(1.-hs)*(1.-vX.w)*.010*pow(saturate(dot(sn,so)),90.);}
#endif
`;
/** The white of the eye is never one colour: redder towards the corners, with a few fine veins, and a little brighter beside the iris. */
export const EYE_WHITE = '{float ca=smoothstep(.0014,.0058,abs(vRest.x))*wh,vn=sin(vRest.y*5200.+sin(vRest.x*2100.)*2.4+sin(vRest.y*1900.)*1.7);diffuseColor.rgb*=mix(vec3(1.26),vec3(1.06,.84,.78),ca*.75);diffuseColor.rgb*=1.-vec3(.02,.16,.16)*ca*smoothstep(.93,1.,vn);}';
/** The light of the sky on the wet ball of the eye: a soft window high on one side and a small one opposite, and the line of water on the lower lid. */
export const EYE_LIGHT = `{vec3 en=normalize(nonPerturbedNormal),ev=normalize(vViewPosition),er=reflect(-ev,en);float sky=dot(reflectedLight.indirectDiffuse,vec3(.33))/max(dot(diffuseColor.rgb,vec3(.33)),.02),w1=smoothstep(.962,.982,dot(er,normalize(vec3(-.42,.62,.95)))),w2=smoothstep(.985,.996,dot(er,normalize(vec3(.5,-.12,.95))));reflectedLight.directSpecular+=vec3(1.,.98,.95)*min(sky,2.)*(w1*1.05+w2*.25);}`;
/** The same for the hero: the window stands lower, beside the pupil, where the lid does not cover it, and it is brighter. */
export const EYE_CLEAR = EYE_LIGHT.replace('vec3(-.42,.62,.95)', 'vec3(-.40,.40,.95)').replace('min(sky,2.)*(w1*1.05+w2*.25)', 'min(sky,2.)*(w1*2.2+w2*.45)');
/** Cloth close to the camera: single threads stand out of the outline and catch the light from behind. */
export const FUZZ = 'float nv=saturate(dot(normal,normalize(vViewPosition))),th=h22(floor(gl_FragCoord.xy*.7)).x,fz=pow(1.-nv,3.)*isCloth*(.16+.10*th);reflectedLight.indirectDiffuse*=1.+fz*2.;reflectedLight.directDiffuse*=1.+fz*1.5;';
export { HASH };
