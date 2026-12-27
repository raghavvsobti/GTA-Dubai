import type * as THREE from 'three';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

let one: KTX2Loader | null = null;
/** KTX2Loader wants to know which packed formats the graphics chip reads. A context for a moment answers that before the renderer of the game exists. */
function chip() { const c = document.createElement('canvas').getContext('webgl2'), r = { isWebGLRenderer: true, extensions: { has: (n: string) => !!c?.getExtension(n), get: (n: string) => c?.getExtension(n) } }; return { r: r as unknown as THREE.WebGLRenderer, end: () => c?.getExtension('WEBGL_lose_context')?.loseContext() }; }

/** The one reader of packed textures for the whole game. The decoder is 0.5 MB and each worker keeps its own copy in memory, so ground, houses, plants, rooms and people share them. It lives as long as the page: never dispose it. A renderer that comes later runs on the same chip and reads the same formats. */
export function unpacker(r?: THREE.WebGLRenderer | null, folder = './assets/textures/basis/'): KTX2Loader {
  if (one) return one; const c = r ? null : chip();
  one = new KTX2Loader().setTranscoderPath(new URL(folder, document.baseURI).href).setWorkerLimit(typeof matchMedia === 'function' && !matchMedia('(pointer: coarse)').matches ? 4 : 2).detectSupport(r ?? c!.r); c?.end(); return one;
}
