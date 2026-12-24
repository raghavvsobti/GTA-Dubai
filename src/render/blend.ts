import { codeLibrary, type Library } from './library';
import { loadPeds, loadTraffic } from './models/load';
import { glow, loadProps, propMaterial, SIGNAL_LAMPS } from './models/loadProps';
import { pedestrianMaterial, trafficMaterial } from './models/traffic';

/** Swaps the simple start-up shapes for the Blender-finished models. */
export async function blendLibrary(): Promise<Library> {
  const base = codeLibrary(), [traffic, peds, p] = await Promise.all([loadTraffic(), loadPeds(), loadProps()]);
  return { ...base, traffic: { ...base.traffic, ...traffic }, trafficMat: trafficMaterial(), peds, pedMat: pedestrianMaterial(), props: { palm: p.palm, lamp: p.lampSingle, lampShort: p.lampShort, signal: p.signal, busStop: p.busShelter }, propMat: propMaterial(), signalLamps: SIGNAL_LAMPS.map(l => ({ x: l.position[0], y: l.position[1], z: l.position[2] })), night: [glow], source: 'glb' };
}
