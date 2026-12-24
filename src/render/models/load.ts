/**
 * Runtime side of the art pipeline: Draco compressed GLBs from public/assets/models, decoder served from public/draco.
 * Every call falls back to the TypeScript builders if a file is missing or broken, so the game never lacks a model.
 */
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { pedestrianGeometry, trafficDims, trafficGeometry, TRAFFIC_KINDS, type PedVariant, type TrafficKind, type TrafficModel } from './traffic';
import { assemble, buildCar, type CarModel } from './vehicles';

const base = () => (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';
let shared: GLTFLoader | null = null;
/** The one GLTF loader of the app, with the local Draco decoder attached. */
export function gltfLoader(): GLTFLoader {
  if (!shared) { const d = new DRACOLoader(); d.setDecoderPath(base() + 'draco/'); d.setWorkerLimit(2); shared = new GLTFLoader(); shared.setDRACOLoader(d); }
  return shared;
}
const files = new Map<string, Promise<GLTF>>();
export function loadModelFile(id: string): Promise<GLTF> {
  let f = files.get(id); if (!f) { f = gltfLoader().loadAsync(`${base()}assets/models/${id}.glb`).then(g => { g.scene.traverse(o => { const m = (o as THREE.Mesh).geometry; if (m) restore(m); }); return g; }); files.set(id, f); f.catch(() => files.delete(id)); }
  return f;
}
/** `_PART` in the file is `aPart` in the game: GLTFLoader lower cases application attributes, this gives them back the names the shaders use. */
function restore(g: THREE.BufferGeometry): void {
  for (const from of Object.keys(g.attributes)) if (from[0] === '_') { const to = from === '_orm' ? 'aORM' : 'a' + from[1].toUpperCase() + from.slice(2); g.setAttribute(to, g.attributes[from]); g.deleteAttribute(from); }
}

export async function loadCar(id: string, colour: string): Promise<CarModel> {
  try {
    const scene = (await loadModelFile(id)).scene, src = scene.getObjectByName(id); if (!src) throw new Error(`no node ${id}`);
    return assemble(src.clone(true) as THREE.Group, colour); // geometry is shared between clones, materials are new
  } catch (e) { console.warn(`[models] ${id}.glb not used, building in code:`, e); return buildCar(id, colour); }
}

/** Geometry of a named mesh in a library file. */
export function libraryGeometry(g: GLTF, name: string): THREE.BufferGeometry { const m = g.scene.getObjectByName(name) as THREE.Mesh | undefined; if (!m?.geometry) throw new Error(`no mesh ${name}`); return m.geometry; }

let traffic: Promise<Record<TrafficKind, TrafficModel>> | null = null;
/** All traffic at three levels of detail. Use with trafficMaterial() and InstancedMesh. */
export function loadTraffic(): Promise<Record<TrafficKind, TrafficModel>> {
  return traffic ??= loadModelFile('traffic').then(g => Object.fromEntries(TRAFFIC_KINDS.map(k => [k, { near: libraryGeometry(g, k + '_near'), mid: libraryGeometry(g, k + '_mid'), far: libraryGeometry(g, k + '_far'), dims: trafficDims(k) }])))
    .catch(e => { console.warn('[models] traffic.glb not used, building in code:', e); return Object.fromEntries(TRAFFIC_KINDS.map(k => [k, trafficGeometry(k)])); }) as Promise<Record<TrafficKind, TrafficModel>>;
}
let peds: Promise<THREE.BufferGeometry[]> | null = null;
/** Pedestrians by variant index: kandura, abaya, office wear, site worker. */
export function loadPeds(): Promise<THREE.BufferGeometry[]> {
  const ids = [0, 1, 2, 3] as PedVariant[];
  return peds ??= loadModelFile('people').then(g => ids.map(v => libraryGeometry(g, 'ped' + v))).catch(e => { console.warn('[models] people.glb not used, building in code:', e); return ids.map(pedestrianGeometry); });
}
