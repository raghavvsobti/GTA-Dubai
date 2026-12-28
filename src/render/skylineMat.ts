import * as THREE from 'three';

/** Towers of the far skyline are plain boxes, a tile replaces them when it is near. Storeys, windows, solid strips, a dark plant floor and lit rooms by night keep them from looking like cardboard. One draw call, no texture. */
export function skylineMaterial(night: { value: number }[]): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: .55, metalness: .15 }), lit = { value: 0 };
  m.onBeforeCompile = s => {
    s.uniforms.uLit = lit; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBox;varying vec4 vSize;').replace('#include <begin_vertex>', `#include <begin_vertex>
 { vec3 k=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz)); bool side=abs(normal.x)>.5; vBox=vec3((side?position.z*k.z:position.x*k.x)+500.,position.y*k.y,abs(normal.y)); vSize=vec4(side?k.z:k.x,k.y,fract(sin(dot(floor(instanceMatrix[3].xz/40.),vec2(12.99,78.23)))*4375.8),0.); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBox;varying vec4 vSize;uniform float uLit;float skyWin=0.,skyRoom=0.;').replace('#include <color_fragment>', `#include <color_fragment>
 if(vBox.z<.5){ float r=vSize.z,H=vSize.y,fh=H/max(1.,floor(H/3.6)),U=vBox.x-500.+vSize.x*.5,bay=mix(1.6,3.4,fract(r*7.3)),px=max(fwidth(vBox.x),fwidth(vBox.y)),fl=floor(vBox.y/fh),e=clamp(px/fh,.02,.5),y=fract(vBox.y/fh),x=fract(U/bay),ex=clamp(px/bay,.02,.5);
  bool glass=fract(r*3.7)<.6; float lo=glass?.10:.30,hi=glass?.94:.80,w=(smoothstep(lo-e,lo+e,y)-smoothstep(hi-e,hi+e,y))*(smoothstep(.08-ex,.08+ex,x)-smoothstep(.92-ex,.92+ex,x)); w=mix(w,(hi-lo)*.84,smoothstep(.45,1.1,px/min(fh,bay)));
  float sw=3.+3.*fract(r*5.1); if(vSize.x>sw*3.&&fract(r*9.7)<.6) w*=mix(1.,.25,1.-step(sw,U)*step(U,vSize.x-sw)); float plant=step(fl,floor(H/fh*.55)+.5)*step(floor(H/fh*.55)-.5,fl)*step(80.,H); w*=1.-plant; w*=step(6.,vBox.y);
  vec3 paint=mix(diffuseColor.rgb,vec3(.50,.47,.41),.55),pane=mix(vec3(.10,.15,.20),vec3(.13,.19,.20),fract(r*13.)); diffuseColor.rgb=mix(paint,pane,w)*mix(1.,.45,plant)*mix(.92,1.06,vBox.y/H); skyWin=w; vec2 c=floor(vec2(U/bay/2.,vBox.y/fh))+r*91.; skyRoom=step(.72,fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453))*w; } else diffuseColor.rgb*=.8;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(.8,.22,skyWin);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor=skyWin*.7;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=vec3(1.,.78,.5)*skyRoom*uLit*.55;');
  };
  m.customProgramCacheKey = () => 'skyline'; night.push(lit); return m;
}
