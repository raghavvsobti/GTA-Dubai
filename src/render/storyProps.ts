/** Things that stand beside the road in one drive of the story: the ice cream truck on an island, a taxi with its lights off. They are solid and gone after the drive. */
import * as THREE from 'three';
import { findSpot } from '../game/story/director';
import { SP } from '../game/story/missions';
import type { Stand, StoryState, Text } from '../game/story/types';
import { libraryGeometry, loadModelFile } from './models/load';
import type { Solid } from '../core/solids';
import type { Post } from '../core/standing';
import { VAN_NAMES } from './outings/counter';
import { blueVan, type Van, type VanLevel } from './outings/karak';
import type { Scene3 } from './scene';

const cone = () => {
  const g = new THREE.Group(), add = (q: THREE.BufferGeometry, c: number, y: number, turn = 0) => { const m = new THREE.Mesh(q, new THREE.MeshStandardMaterial({ color: c, roughness: .55 })); m.position.y = y; m.rotation.x = turn; m.castShadow = true; g.add(m); };
  add(new THREE.ConeGeometry(.42, 1.1, 20), 0xd99a4e, .55, Math.PI); add(new THREE.SphereGeometry(.46, 22, 16), 0xf6a9bd, 1.24); add(new THREE.SphereGeometry(.38, 22, 16), 0xfff3dc, 1.72); add(new THREE.SphereGeometry(.13, 12, 10), 0xc8303a, 2.12); return g;
};
/** Colours of the shared traffic models by part: 1 is the paint, 3 and 4 the lamps. */
async function body(file: string, id: string, paint: (y: number) => number | null) {
  const f = await loadModelFile(file), g = libraryGeometry(f, `${id}_near`).clone(), n = g.attributes.position.count, part = g.attributes.aPart, old = g.attributes.color, col = new Float32Array(n * 3), C = new THREE.Color();
  for (let i = 0; i < n; i++) { const p = Math.round(part.getX(i)), c = p === 1 ? paint(g.attributes.position.getY(i)) : p === 3 ? 0xcfd4d4 : p === 4 ? 0x4a0d0d : null; if (c === null) C.setRGB(old.getX(i), old.getY(i), old.getZ(i)); else C.set(c); col.set([C.r, C.g, C.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); const o = new THREE.Group(), glass = libraryGeometry(f, `${id}_glass`).clone();
  for (const [q, k, m] of [[g, `${id}_near`, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .1 })], [glass, `${id}_glass`, new THREE.MeshStandardMaterial({ color: 0x0c1417, roughness: .1, transparent: true, opacity: .85 })]] as const) { const node = f.scene.getObjectByName(k)!; node.updateWorldMatrix(true, false); q.applyMatrix4(node.matrixWorld); for (const a of ['aORM', 'aPart', 'aHub']) q.deleteAttribute(a); const s = new THREE.Mesh(q, m); s.castShadow = s.receiveShadow = true; o.add(s); }
  return o;
}
/** Three posts along the body: a car stops at them. */
const posts = (q: { x: number; y: number; z: number; h: number }): Post[] => [-1.5, 0, 1.5].map(d => [q.x + Math.cos(q.h) * d, q.y + Math.sin(q.h) * d, .95, q.z, q.z + 1.9, 4 as Solid, q.h] as const);
export class StoryProp {
  private root = new THREE.Group(); private gone = false; private z: number;
  constructor(private s: Scene3, private at: Stand) {
    this.z = s.world.surface(at.x, at.y, s.world.terrain(at.x, at.y)).z; s.scene.add(this.root); void this.load().catch(e => console.warn('[story]', e));
    s.world.standing.set('story', posts({ ...at, z: this.z }));
  }
  private async load() {
    const van = this.at.kind === 'icecream', o = van ? await body('traffic_heavy', 'van_hiace', y => y > 1.15 ? 0xfff3e2 : 0xf3a3b8) : await body('traffic_cars', 'taxi_camry', () => null); if (this.gone) { free(o); return; }
    if (van) { const c = cone(); c.position.set(-.2, new THREE.Box3().setFromObject(o).max.y, 0); o.add(c); } o.rotation.y = this.at.h; this.root.add(o);
  }
  step() { this.s.p(this.at.x, this.at.y, this.z, this.root.position); }
  dispose() { this.gone = true; this.s.world.standing.set('story', []); this.root.removeFromParent(); free(this.root); }
}
const free = (o: THREE.Object3D) => o.traverse(m => { if (m instanceof THREE.Mesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });

const T = (en: string, ar: string, hi: string): Text => ({ en, ar, hi });
/** Where the blue van stands in Explore, and what comes out of its window when the player stops there. */
export const VAN_PLACES: { at: { x: number; y: number }; line: Text }[] = [
  { at: SP.clock, line: T('Zoya: Karak for the boss. The clock says you are late.', 'زويا: كرك للمدير. الساعة تقول إنك متأخر.', 'ज़ोया: बॉस के लिए कड़क। घड़ी कहती है देर हो गई।') },
  { at: SP.beach, line: T('Zoya: Sixty cups today, and one for a seagull. It paid with a shell.', 'زويا: ستون كوباً اليوم، وواحد لنورس. دفع بصدفة.', 'ज़ोया: आज साठ कप, एक समुद्री चिड़िया को। उसने सीपी से पैसे दिए।') },
  { at: SP.tiles, line: T('Zoya: The tailor over there drinks it without sugar. Poor man.', 'زويا: الخياط هناك يشربه بلا سكر. مسكين.', 'ज़ोया: वहाँ का दर्ज़ी बिना चीनी पीता है। बेचारा।') },
  { at: SP.park, line: T('Zoya: A child asked if the van is a toy. I said yes.', 'زويا: سألني طفل هل الشاحنة لعبة. قلت نعم.', 'ज़ोया: एक बच्चे ने पूछा, यह वैन खिलौना है? मैंने कहा, हाँ।') },
  { at: SP.mosque, line: T('Zoya: Ten minutes of honey light, then everybody wants tea at once.', 'زويا: عشر دقائق من ضوء العسل، ثم يريد الجميع الشاي معاً.', 'ज़ोया: दस मिनट शहद जैसी रोशनी, फिर सबको एक साथ चाय चाहिए।') },
];
/** How far the van is. null = it still lies under its cloth, or the story has not reached it. */
export const vanLevel = (s: StoryState | null): VanLevel | null => !s ? null : s.done['one-year-on'] || !s.beat && s.done['the-gift'] ? 5 : s.done['the-gift'] ? 4 : s.done['first-evening'] ? 3 : null;
/** The van beside the road in Explore: comes when the player is near one of its places, solid, with its lights on in the dark. */
export class ParkedVan {
  private van: Van | null = null; private at = -1; private spot: { x: number; y: number; z: number; h: number } | null = null; private busy = false; private gone = false; private said = -1; private t = 0;
  constructor(private s: Scene3, private o: { level: VanLevel; name: string; night(): boolean; say(line: Text): void }) {}
  step(dt: number, c: { x: number; y: number; speed: number }) {
    if (this.spot && this.van) this.s.p(this.spot.x, this.spot.y, this.spot.z, this.van.root.position); if ((this.t -= dt) > 0) return; this.t = .5;
    const i = VAN_PLACES.findIndex(p => Math.hypot(p.at.x - c.x, p.at.y - c.y) < 650); if (i !== this.at) { this.clear(); this.at = i; }
    if (i < 0 || this.busy) return; const p = VAN_PLACES[i];
    if (!this.van) { if (this.s.ready(p.at.x, p.at.y, 260)) void this.come(i); return; }
    if (this.said !== i && c.speed < 1 && this.spot && Math.hypot(this.spot.x - c.x, this.spot.y - c.y) < 16) { this.said = i; this.o.say(p.line); }
  }
  private async come(i: number) {
    // The opening of the van looks to its right, so it stands with that side to the pavement.
    const p = VAN_PLACES[i].at, q = findSpot(this.s.world, p.x, p.y, 1.6); if (!q) { this.at = -2; return; } this.busy = true;
    try { const v = await blueVan({ level: this.o.level, name: this.o.name, night: this.o.night() }); if (this.gone || this.at !== i) { v.dispose(); return; } this.van = v; this.spot = q; v.root.rotation.y = q.h; this.s.scene.add(v.root); this.s.world.standing.set('van', posts(q)); }
    catch (e) { console.warn('[story]', e); this.at = -2; } finally { this.busy = false; }
  }
  private clear() { if (!this.van) return; this.van.dispose(); this.van = null; this.spot = null; this.s.world.standing.set('van', []); }
  dispose() { this.gone = true; this.clear(); }
}
export const vanName = (s: StoryState | null) => VAN_NAMES[s?.choices['van-name'] ?? 'three'] ?? VAN_NAMES.three;
