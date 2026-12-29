/** Things that stand at a closed road: barriers, the gantry of the start and the finish with its lamps, arrows before bends, flags on the sand. x ahead, y up, z to the right, metres. White parts take the colour of the thing. */
import { GLOW } from './capers';
import { KIT } from './caperKit';
import { Buf, cyl, rbox, T } from './models/geo';

const DARK = 0x23262b, WHITE = 0xffffff, STEEL = 0x4a5057, SHINE = 0xf4f1e6;
export const RACE_KIT = {
  /** one block of a barrier, two metres along z */ racebar: () => { const b = new Buf(); b.add(rbox(.62, .34, 1.96, .06), { c: WHITE, r: .5 }, T(0, .17, 0)); b.add(rbox(.34, .5, 1.9, .06), { c: WHITE, r: .5 }, T(0, .58, 0)); b.add(rbox(.36, .16, 1.7, .03), { c: SHINE, r: .4 }, T(0, .62, 0)); return b; },
  /** a leg of the gantry, 6.6 m */ racepost: () => { const b = new Buf(); for (const [x, z] of [[-.22, -.22], [.22, -.22], [-.22, .22], [.22, .22]]) b.add(cyl(.055, .055, 6.6, 7), { c: STEEL, r: .4 }, T(x, 0, z)); for (let i = 0; i < 7; i++) b.add(rbox(.5, .05, .5, .01), { c: STEEL, r: .4 }, T(0, .3 + i, 0)); b.add(rbox(1.1, .3, 1.1, .04), { c: DARK }, T(0, .15, 0)); return b; },
  /** two metres of its beam */ racebeam: () => { const b = new Buf(); for (const [x, y] of [[-.22, -.22], [.22, -.22], [-.22, .22], [.22, .22]]) b.add(rbox(.08, .08, 2, .01), { c: STEEL, r: .4 }, T(x, 6.4 + y, 0)); for (const z of [-.95, 0, .95]) b.add(rbox(.5, .5, .05, .01), { c: STEEL, r: .4 }, T(0, 6.4, z)); return b; },
  /** the box behind one lamp */ racecase: () => { const b = new Buf(); b.add(rbox(.22, .62, .62, .06), { c: DARK }, T(0, 5.6, 0)); return b; },
  racelamp: () => { const b = new Buf(); b.add(cyl(.22, .22, .06, 20), { c: WHITE }, T(-.1, 5.6, 0, 0, 0, Math.PI / 2)); b.add(cyl(.22, .22, .06, 20), { c: WHITE }, T(.16, 5.6, 0, 0, 0, Math.PI / 2)); return b; },
  /** an arrow board at the outside of a bend; it points to +z. Turned half round it points the other way */ racearrow: () => { const b = new Buf(); b.add(rbox(.08, .9, 1.5, .02), { c: 0xb8202a, r: .5 }, T(0, .85, 0)); for (const s of [1, -1]) for (const k of [-.42, .12]) for (const e of [1, -1]) b.add(rbox(.02, .52, .16, .01), { c: SHINE, r: .4 }, T(s * .05, .85 + e * .17, k + .13, e * .72)); for (const z of [-.55, .55]) b.add(cyl(.035, .035, .5, 6), { c: DARK }, T(0, 0, z)); return b; },
  /** a flag at a gate on the sand */ raceflag: () => { const b = new Buf(); b.add(cyl(.06, .04, 4.4, 8), { c: 0x3a3f45 }, T(0, 0, 0)); b.add(rbox(.9, 2.6, .03, .01), { c: WHITE, r: .7 }, T(-.5, 2.95, 0)); b.add(cyl(.32, .36, .16, 12), { c: DARK }, T(0, -.02, 0)); return b; },
};
Object.assign(KIT, RACE_KIT); GLOW.add('racelamp');
export const RACE_KINDS = [...Object.keys(RACE_KIT), 'cone'];
