import * as THREE from 'three';

/** The light box on the tall lamps of Sheikh Zayed Road: a pale frame with a picture on both sides, seen along the road. 1.3 by 2.9 m with its foot 1.9 m above the ground, read from picture 1834518681 beside a mast of 20 m.
 *  The picture is our own and shows no maker: a field in the colour of the instance, a sail with its reflection and lines of text. */
export function lightBox(fine: boolean): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], orm: number[] = [], part: number[] = [], idx: number[] = [], D = .17, W = .65, L = 1.9, H = 4.8, FRAME = [.55, .56, .57], PALE = [.86, .85, .80], FIELD = [.62, .62, .62], DARK = [.20, .20, .20];
  const put = (p: number[][], n: number[], c: number[], tint: boolean) => { /* the corners turn against the clock as seen from outside */ const [a, q, r] = p, e = [0, 1, 2].map(i => q[i] - a[i]), f = [0, 1, 2].map(i => r[i] - a[i]); if ((e[1] * f[2] - e[2] * f[1]) * n[0] + (e[2] * f[0] - e[0] * f[2]) * n[1] + (e[0] * f[1] - e[1] * f[0]) * n[2] < 0) p = [...p].reverse(); const b = pos.length / 3; for (const v of p) { pos.push(...v); nor.push(...n); col.push(...c); orm.push(1, tint ? .35 : .5, 0); part.push(tint ? 5 : 0); } for (let i = 2; i < p.length; i++) idx.push(b, b + i - 1, b + i); };
  for (const s of [1, -1]) { put([[-D, L, s * W], [D, L, s * W], [D, H, s * W], [-D, H, s * W]], [0, 0, s], FRAME, false); }
  put([[-D, H, W], [D, H, W], [D, H, -W], [-D, H, -W]], [0, 1, 0], FRAME, false); put([[-D, L, W], [D, L, W], [D, L, -W], [-D, L, -W]], [0, -1, 0], FRAME, false);
  for (const s of [1, -1]) {
    const flat = (o: number, p: [number, number][], c: number[], tint: boolean) => put(p.map(([u, v]) => [s * (D + o), L + v, -s * u]), [s, 0, 0], c, tint), box = (o: number, u0: number, v0: number, u1: number, v1: number, c: number[], tint: boolean) => flat(o, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], c, tint);
    box(0, -W, 0, W, H - L, FRAME, false); box(.012, -.57, .09, .57, 2.81, FIELD, true); if (!fine) continue; box(.02, -.57, .09, .57, .82, DARK, true);
    flat(.026, [[-.30, 1.18], [.34, 1.18], [-.02, 2.42]], PALE, false); flat(.032, [[-.02, 1.18], [.34, 1.18], [-.02, 2.42]], FIELD, true); box(.026, -.42, 1.06, .42, 1.11, PALE, false); box(.026, -.40, .56, .40, .66, PALE, false); box(.026, -.30, .38, .30, .45, PALE, false); box(.026, -.20, .22, .20, .28, PALE, false);
  }
  const g = new THREE.BufferGeometry(), f = (n: string, a: number[], k: number) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k)); f('position', pos, 3); f('normal', nor, 3); f('color', col, 3); f('aORM', orm, 3); f('aGlow', part, 1); g.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1)); return g;
}
/** Colours of the pictures as the photos show them: red, night blue, black, green, violet, brown, sand. */
export const FIELDS = [[.62, .05, .06], [.05, .11, .30], [.05, .05, .06], [.04, .30, .20], [.26, .09, .36], [.30, .14, .07], [.66, .50, .30]].map(c => new THREE.Vector4(...c as [number, number, number], .5));
