/**
 * Runtime side of the art pipeline: Draco compressed GLBs from public/assets/models, decoder served from public/draco.
 * Every call falls back to the TypeScript builders if a file is missing or broken, so the game never lacks a model.
 */
import * as THREE from 'three';
import { again } from '../../core/again';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { bikeRow, type BikeId } from '../../core/bike';
import { bytes, once } from '../../core/packs';
import { carId } from '../../core/models';
import { assemble, type CarModel } from './assemble';
import { pedestrianGeometry, type PedVariant } from './traffic';

const base = () => (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';
let shared: GLTFLoader | null = null;
/** The one GLTF loader of the app, with the local Draco decoder attached. */
export function gltfLoader(): GLTFLoader {
  if (!shared) { const d = new DRACOLoader(); d.setDecoderPath(base() + 'draco/'); d.setWorkerLimit(2); shared = new GLTFLoader(); shared.setDRACOLoader(d); }
  return shared;
}
/** A model file, out of its pack when it has one (src/core/packs.ts). both = another part of the game reads the same file, about now or, with 'keep', at any time later. */
export async function loadGlb(path: string, both: boolean | 'keep' = false): Promise<GLTF> { const u = new URL(base() + path, document.baseURI).href; return gltfLoader().parseAsync(await (both ? once(u, both === 'keep') : bytes(u)), THREE.LoaderUtils.extractUrlBase(u)); }
const files = new Map<string, Promise<GLTF>>();
export function loadModelFile(id: string): Promise<GLTF> {
  let f = files.get(id); if (!f) { f = loadGlb(`assets/models/${id}.glb`, id === 'props').then(g => { g.scene.traverse(o => { const m = (o as THREE.Mesh).geometry; if (m) restore(m); }); return g; }); files.set(id, f); f.catch(() => files.delete(id)); }
  return f;
}
/** For a file whose shapes went into a batch: the page need not hold it any longer. */
export const forgetModelFile = (id: string) => { files.delete(id); };
/** `_PART` in the file is `aPart` in the game: GLTFLoader lower cases application attributes, this gives them back the names the shaders use. */
function restore(g: THREE.BufferGeometry): void {
  for (const from of Object.keys(g.attributes)) if (from[0] === '_') { const to = from === '_orm' ? 'aORM' : 'a' + from[1].toUpperCase() + from.slice(2); g.setAttribute(to, g.attributes[from]); g.deleteAttribute(from); }
}

/** A car for the player. An id from an old save gives the car that took its place. */
export async function loadCar(old: string, colour: string): Promise<CarModel> {
  const id = carId(old); if (bikeRow(id)) return (await import('../bike/model')).buildBike(id as BikeId, colour); try {
    const scene = (await loadModelFile(id)).scene, src = scene.getObjectByName(id); if (!src) throw new Error(`no node ${id}`);
    return assemble(src.clone(true) as THREE.Group, colour); // geometry is shared between clones, materials are new
  } catch (e) { console.warn(`[models] ${id}.glb not used, building in code:`, e); return (await again(() => import('./vehicles'))).buildCar(id, colour); }
}

/** Geometry of a named mesh in a library file. */
export function libraryGeometry(g: GLTF, name: string): THREE.BufferGeometry { const m = g.scene.getObjectByName(name) as THREE.Mesh | undefined; if (!m?.geometry) throw new Error(`no mesh ${name}`); return m.geometry; }

export interface CarShape { near: THREE.BufferGeometry; mid: THREE.BufferGeometry; far: THREE.BufferGeometry; glass: THREE.BufferGeometry }
/** The light versions of one private car, for scenery. The road itself uses fleet.ts. */
export async function loadShape(id: string): Promise<CarShape> { const g = await loadModelFile('traffic_cars'), q = (l: string) => libraryGeometry(g, `${id}_${l}`); return { near: q('near'), mid: q('mid'), far: q('far'), glass: q('glass') }; }
/** One car for each body type. */
export async function loadTraffic(): Promise<Record<'sedan' | 'suv' | 'hatch' | 'pickup', CarShape>> { const [sedan, suv, hatch, pickup] = await Promise.all(['corolla', 'lc300', 'mini', 'hilux'].map(loadShape)); return { sedan, suv, hatch, pickup }; }
/** Simple walkers built in code, for the moment before walkers/people.glb is there or when it is missing. The real ones: peds.ts. */
export function loadPeds(): Promise<THREE.BufferGeometry[]> { return Promise.resolve(([0, 1, 2, 3] as PedVariant[]).map(pedestrianGeometry)); }
