import { codeLibrary, type Library } from './library';
import { loadPeds } from './models/load';
import { glow, loadProps, propMaterial, SIGNAL_LAMPS } from './models/loadProps';
import { pedestrianMaterial } from './models/traffic';

/** Swaps the simple start-up shapes for the Blender-finished models. */
export async function blendLibrary(): Promise<Library> {
  const base = codeLibrary(), [peds, p] = await Promise.all([loadPeds(), loadProps()]);
  return { ...base, peds, pedMat: pedestrianMaterial(), props: { palm: p.palm, lamp: p.lampSingle, lampShort: p.lampShort, signal: p.signal, busStop: p.busShelter }, propMat: propMaterial(), signalLamps: SIGNAL_LAMPS.map(l => ({ x: l.position[0], y: l.position[1], z: l.position[2] })), night: [glow], source: 'glb' };
}
