import * as THREE from 'three';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { coming, heritageSize, heritageUrl, textureState } from './textures';

/** Relief for the old quarters: 21 pictures of two layers each, made by pipeline/blender/heritage_parts.py. Loads when the first old house draws. */
export const CELLS: readonly (readonly [string, number, number])[] = [['coral', 2.56, 2.56], ['star', .84, .84], ['leaf', .72, .72], ['mash', .92, .92], ['boards', 1.52, 2.6], ['win', 1.12, 1.5], ['closed', 1.12, 1.5], ['tall', 1.9, 2.35], ['small', .72, .65], ['door', 1.7, 2.75], ['plank', 1.5, 2.5], ['shutter', 2.74, 3.05], ['lamp', .24, .38],
  ['spice', 2.6, 2.7], ['dates', 2.6, 2.7], ['lamps', 2.6, 2.7], ['brass', 2.6, 2.7], ['plates', 2.6, 2.7], ['cloth', 2.6, 2.7], ['gold', 1.5, 2.53], ['perfume', 1.5, 2.53]];
const none = new THREE.DataArrayTexture(new Uint8Array(CELLS.flatMap(() => [180, 180, 180, 128, 128, 128, 230, 255])), 1, 1, CELLS.length * 2); none.needsUpdate = true;
export const heritage = { value: none as THREE.Texture };
let have = 0, busy = false, wait = 0, loader: KTX2Loader | null = null;
export function needHeritage(r: THREE.WebGLRenderer) {
  const size = heritageSize(textureState().tier); if (busy || have === size || performance.now() < wait) return; busy = true; coming.n++;
  loader ??= new KTX2Loader().setTranscoderPath(new URL('./assets/textures/basis/', document.baseURI).href).setWorkerLimit(1).detectSupport(r);
  loader.loadAsync(heritageUrl(size)).then(t => { const old = heritage.value; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = Math.min(size > 512 ? 8 : 2, r.capabilities.getMaxAnisotropy()); t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; r.initTexture(t); heritage.value = t; if (old !== none) old.dispose(); have = size; for (const m of t.mipmaps as { data: Uint8Array }[]) m.data = new Uint8Array(0); })
    .catch(e => { console.debug('texture', 'heritage', e); wait = performance.now() + 20000; }).finally(() => { busy = false; coming.n--; });
  r.domElement.addEventListener('webglcontextrestored', () => { have = 0; heritage.value = none; }, { once: true });
}
