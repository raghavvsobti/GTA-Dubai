import * as THREE from 'three';
import type { Parts } from './grammar';

/** Draws the boxes of grammar.ts: one call for all parts of a cell. With distance a part sinks into its wall, so nothing pops when its cell comes or goes. */
/** 1 where models of sights show grain, dust and rain marks close up. The low tier has 0. */
export const wearU = { value: 0 };
export const dressU = { /** the eye in render space, also for the shadow pictures */ uEye: { value: new THREE.Vector3() }, /** metres where the parts of each reach are gone */ uReach: { value: new THREE.Vector3(120, 420, 1500) } };

/** A unit box, for what is seen close up without its back: x along the wall, y up, z out of the wall. */
const shapes: (THREE.BufferGeometry | undefined)[] = [];
function unit(back: boolean) {
  const had = shapes[+back]; if (had) return had; const p: number[] = [], n: number[] = [], i: number[] = [], face = (N: number[], c: number[][]) => { const v = p.length / 3; for (const q of c) { p.push(...q); n.push(...N); } i.push(v, v + 1, v + 2, v, v + 2, v + 3); };
  face([0, 0, 1], [[-.5, 0, 1], [.5, 0, 1], [.5, 1, 1], [-.5, 1, 1]]); face([-1, 0, 0], [[-.5, 0, 0], [-.5, 0, 1], [-.5, 1, 1], [-.5, 1, 0]]); face([1, 0, 0], [[.5, 0, 1], [.5, 0, 0], [.5, 1, 0], [.5, 1, 1]]); face([0, 1, 0], [[-.5, 1, 1], [.5, 1, 1], [.5, 1, 0], [-.5, 1, 0]]); face([0, -1, 0], [[-.5, 0, 0], [.5, 0, 0], [.5, 0, 1], [-.5, 0, 1]]);
  if (back) face([0, 0, -1], [[.5, 0, 0], [-.5, 0, 0], [-.5, 1, 0], [.5, 1, 0]]);
  const shape = shapes[+back] = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); shape.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); shape.setIndex(i); return shape;
}
export const PART_ATTR = 'attribute vec3 aPos;attribute vec4 aSize,aTone;uniform vec3 uEye;uniform vec3 uReach;uniform int uClass;\n';
/** gives: partP the point, partN the normal, partS the size in metres, both relative to the tile */
export const PART_PLACE = /* glsl */`vec3 partS=aSize.xyz*.01;float partA=aSize.w*9.58737992e-5;vec3 partU=vec3(cos(partA),0.,-sin(partA)),partO=vec3(sin(partA),0.,cos(partA)),partN=normalize(partU*normal.x+vec3(0.,normal.y,0.)+partO*normal.z);
{ float reach=uReach[uClass],k=1.-smoothstep(.68*reach,reach,distance((modelMatrix*vec4(aPos,1.)).xyz,uEye)); partS.z*=k; if(k<=0.) partS=vec3(0.); }
transformed=aPos+partU*position.x*partS.x+vec3(0.,position.y*partS.y,0.)+partO*position.z*partS.z;
{ float t=floor(aTone.a/16.+.01); if(t>.5){ t=t<1.5?-.45:.45; transformed.y+=t*position.z*partS.z; if(abs(normal.y)>.5) partN=normalize(partN-partO*t*partN.y); } }`;

export function dressGeo(c: Parts) {
  const u = unit(c.reach > 0), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', u.attributes.position); g.setAttribute('normal', u.attributes.normal); g.setIndex(u.index); g.instanceCount = c.pos.length / 3;
  g.setAttribute('aPos', new THREE.InstancedBufferAttribute(c.pos, 3)); g.setAttribute('aSize', new THREE.InstancedBufferAttribute(c.size, 4)); g.setAttribute('aTone', new THREE.InstancedBufferAttribute(c.tone, 4)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.x, c.y, c.z), c.r); return g;
}
/** The shadow of the parts. */
function depth(reach: number) {
  const m = new THREE.MeshDepthMaterial(); m.onBeforeCompile = s => { Object.assign(s.uniforms, dressU, { uClass: { value: reach } }); s.vertexShader = PART_ATTR + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${PART_PLACE}\nfloat leafK=mod(aTone.a+.01,16.);vLeaf=vec3(position.x*partS.x,(position.y+position.z*step(.9,normal.y))*(normal.y>.9?partS.z:partS.y),leafK>7.5&&leafK<8.5||leafK>9.5?1.:0.);`); /* the shade of leaves has holes */ s.vertexShader = 'varying vec3 vLeaf;\n' + s.vertexShader; s.fragmentShader = 'varying vec3 vLeaf;\n' + s.fragmentShader.replace('void main() {', 'void main() {\nif(vLeaf.z>.5&&fract(sin(dot(floor(vLeaf.xy*13.),vec2(12.99,78.23)))*43758.5)>.55) discard;'); }; m.customProgramCacheKey = () => 'dress-depth'; return m;
}
const shade = [depth(0), depth(1), depth(2)];
/** one for each reach */ export type DressMaterials = THREE.Material[];
export function dressMesh(c: Parts, m: DressMaterials) { const o = new THREE.Mesh(dressGeo(c), m[c.reach]); o.customDepthMaterial = shade[c.reach]; o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; o.userData.reach = c.reach; return o; }
/** One part of no size that always stands in the scene, so the shaders are linked with the first picture and not while driving. */
export function dressSeed(m: DressMaterials) { const g = new THREE.Group(); for (const reach of [0, 1, 2] as const) { const o = dressMesh({ x: 0, y: 0, z: 0, r: 1e6, reach, pos: new Float32Array([0, -500, 0]), size: new Uint16Array([0, 0, 0, 0]), tone: new Uint8Array(4) }, m); o.frustumCulled = false; g.add(o); } return g; }
