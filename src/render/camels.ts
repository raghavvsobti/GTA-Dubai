import * as THREE from 'three';
import { env } from './env';
import { gltfLoader } from './models/load';
import type { Scene3 } from './scene';

/** Saddled camels that wait beside the road at the dunes of Lahbab: map metres, heading, size, tone of the fur. ESTIMATED: visitors ride there, the exact place is not in the map. Flat ground, 27 m from the asphalt. */
export const CAMELS: readonly (readonly [number, number, number, number, number])[] = [[31195, -23580, .35, 1, .94], [31198.2, -23576.6, .55, .95, 1.2], [31191.6, -23583.4, .2, 1.03, 1.06], [31201.5, -23572.4, 2.9, .9, 1.3]];
/** Metres from which they are drawn, and from which the file is asked for. */ const SEEN = 260, ASK = 900;

/** One draw call, and nothing at all on the cheapest tier. Only the necks move. */
export class Camels {
  private mesh: THREE.InstancedMesh | null = null; private asked = false;
  constructor(private s: Scene3) { s.onRebase.push(() => this.put()); }
  private put() { const m = this.mesh; if (!m) return; const s = this.s, P = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0); CAMELS.forEach(([x, y, h, k], i) => { s.p(x, y, s.world.terrain(x, y) - .125, P); m.setMatrixAt(i, M.compose(P, Q.setFromAxisAngle(Y, h), new THREE.Vector3(k, k, k))); }); m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); }
  update(x: number, y: number) {
    const [cx, cy] = CAMELS[0], d = Math.hypot(x - cx, y - cy); if (this.s.tier.name === 'low') return; if (d < ASK && !this.asked) { this.asked = true; this.load().catch(e => console.warn('[camels]', e)); }
    const m = this.mesh; if (!m) return; const on = d < SEEN; if (on && !m.visible) this.put(); m.visible = on;
  }
  private async load() {
    const s = this.s, f = await gltfLoader().loadAsync(new URL(`${import.meta.env.BASE_URL}assets/models/outing_camel.glb`, document.baseURI).href), src = f.scene.getObjectByName('camel') as THREE.Mesh; src.updateMatrix(); const g = src.geometry.clone(), p = g.attributes.position, n = p.count, A = new Float32Array(n * 3), K = new Float32Array(n), V = new THREE.Vector3(), C = (src.userData as { cloth: Record<'rug' | 'pad', [number, number]> }).cloth;
    for (let i = 0; i < n; i++) V.fromBufferAttribute(p, i).applyMatrix4(src.matrix).toArray(A, i * 3); K.fill(1, C.rug[0], C.rug[0] + C.rug[1]); K.fill(2, C.pad[0], C.pad[0] + C.pad[1]); g.setAttribute('position', new THREE.BufferAttribute(A, 3)); g.setAttribute('aCloth', new THREE.BufferAttribute(K, 1));
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .93 }); m.name = 'camels'; m.customProgramCacheKey = () => 'camels'; m.onBeforeCompile = q => {
      q.uniforms.uTime = env.uTime; q.vertexShader = 'uniform float uTime;attribute float aCloth;varying vec3 vRest;varying float vCloth;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=position;vCloth=aCloth;{float w=step(1.,position.y)*smoothstep(.7,1.6,position.x),t=uTime*.45+float(gl_InstanceID)*2.1;transformed.z+=w*w*.16*sin(t)*(.6+.4*sin(t*.37));transformed.y+=w*w*.05*sin(t*.8+1.);}');
      q.fragmentShader = 'varying vec3 vRest;varying float vCloth;\n' + q.fragmentShader.replace('#include <color_fragment>', `diffuseColor.rgb*=vColor.rgb*vColor.rgb;if(vCloth>.5){float v=vCloth>1.5?atan(vRest.z,vRest.y-1.45)*3.6:vRest.x*6.4,x=fract(v),w=fwidth(v)+1e-3;vec3 a=vCloth>1.5?vec3(.018,.040,.115):vec3(.20,.010,.018);a=mix(a,vec3(.62,.50,.33),(smoothstep(.36,.36+w,x)-smoothstep(.42,.42+w,x)+smoothstep(.70,.70+w,x)-smoothstep(.76,.76+w,x))*(1.-smoothstep(.2,.6,w)));diffuseColor.rgb=mix(a,vec3(.44,.20,.03),(smoothstep(.50,.50+w,x)-smoothstep(.60,.60+w,x))*(1.-smoothstep(.2,.6,w)));}diffuseColor.a=1.;`); };
    const o = new THREE.InstancedMesh(g, m, CAMELS.length); o.name = 'camels'; o.castShadow = s.tier.name !== 'medium'; o.receiveShadow = true; CAMELS.forEach((c, i) => o.setColorAt(i, new THREE.Color().setScalar(Math.sqrt(c[4])))); o.visible = false; this.mesh = o; this.put();
    /* the shader is made before the camels are near enough to be seen */ await s.renderer.compileAsync(o, s.camera, s.scene).catch(() => { }); s.scene.add(o);
  }
}
