/** Single hairs for heads whose hair and lashes are only painted on: short tufts on the scalp, which break its smooth outline and the straight edge at forehead and temples, and lashes on the lids. High and ultra, for who stands near. The picture of the head says in the shader where hair grows, so a tuft whose root lies on skin does not show. */
import * as THREE from 'three';

/** Heads with painted hair and nothing on it. */
export const SHORT = new Set(['business_m05', 'business_m06', 'm_a02', 'm_a03', 'm_a04', 'm_a06', 'm_a07', 'm_a08', 'm_a09', 'm_a10', 'm_a12', 'medical_m01']);
/** cm in one unit of the files */ const CM = 200, TUFTS = 1500, ROWS = 3, LASHES = 26;
type V = [number, number, number];
/** Place on the mesh: a corner of each of three vertices. */ interface Root { v: V; w: V; p: V; n: V }
const rng = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const unit = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], flat = (a: V, n: V): V => { const k = dot(a, n); return unit([a[0] - n[0] * k, a[1] - n[1] * k, a[2] - n[2] * k]); };

/** Edges of the two lids of one eye as rays from the front find them: the skin above and below the place where the ball comes out of it. eye = middle of the ball, cm. */
export function lids(P: Float32Array, I: ArrayLike<number>, eye: V, /** radius of the ball, cm */ R: number): { up: Root[]; low: Root[] } {
  const near: number[] = []; let here = near; const f = (i: number, k: number) => P[i * 3 + k]; for (let t = 0; t < I.length; t += 3) { const a = I[t]; if (Math.abs(f(a, 0) - eye[0]) < 2.8 && Math.abs(f(a, 1) - eye[1]) < 2.4 && f(a, 2) > eye[2] - 2.6) near.push(t); }
  const hit = (x: number, y: number): { z: number; r: Root } | null => {
    let z = -99, best: Root | null = null; for (const t of here) { const a = I[t], b = I[t + 1], c = I[t + 2], ax = f(a, 0) - x, ay = f(a, 1) - y, bx = f(b, 0) - x, by = f(b, 1) - y, cx = f(c, 0) - x, cy = f(c, 1) - y, u = bx * cy - by * cx, v = cx * ay - cy * ax, w = ax * by - ay * bx, s = u + v + w; if (Math.abs(s) < 1e-9 || u / s < 0 || v / s < 0 || w / s < 0) continue; const q: V = [u / s, v / s, w / s], h = f(a, 2) * q[0] + f(b, 2) * q[1] + f(c, 2) * q[2]; if (h > z) { z = h; best = { v: [a, b, c], w: q, p: [x, y, h], n: [0, 0, 1] }; } } return best && { z, r: best };
  };
  const open = (x: number, y: number) => { const q = R * R - (x - eye[0]) ** 2 - (y - eye[1]) ** 2; if (q < 0) return false; const h = hit(x, y); return !h || h.z < eye[2] + Math.sqrt(q); };
  const edge = (x: number, a: number, b: number) => { for (let k = 0; k < 9; k++) { const m = (a + b) / 2; if (open(x, m)) a = m; else b = m; } return b; }, up: Root[] = [], low: Root[] = [];
  const rim = (x: number, y: number, way: number) => { let best = null as { z: number; r: Root } | null, top = -99; for (let d = .015; d < .42; d += .02) { const h = hit(x, y + way * d); if (h && h.z - d * .25 > top) { top = h.z - d * .25; best = h; } } return best; };
  for (let i = 0; i < LASHES; i++) {
    const x = eye[0] + ((i + .5) / LASHES * 2 - 1) * 1.3; here = near.filter(t => { const a = f(I[t], 0), b = f(I[t + 1], 0), c = f(I[t + 2], 0); return Math.min(a, b, c) <= x && Math.max(a, b, c) >= x; }); let from = 0, to = 0, run = -1; for (let y = eye[1] - 1.1, s = -1; y <= eye[1] + 1.1; y += .06) { if (open(x, y)) { if (s < 0) s = y; if (y - s > run) { run = y - s; from = s; to = y; } } else s = -1; } if (run < .1) continue;
    const t = edge(x, to, to + .07), b = edge(x, from, from - .07), h = hit(x, t + .035), l = hit(x, b - .035); if (h && l && h.z > eye[2] && l.z > eye[2]) { up.push(h.r); low.push(l.r); }
  } return { up, low };
}

/** Adds the hairs to nothing but their own mesh, which bends, blinks and speaks like the skin under it. tufts = the scalp gets hair too. ball = middle and radius of the left one, cm. */
export function strands(g: THREE.BufferGeometry, ball: readonly [number, number, number, number], tufts: boolean, seed = 5): THREE.BufferGeometry | null {
  const pos = g.getAttribute('position'), nor = g.getAttribute('normal'), uv = g.getAttribute('uv'), x = g.getAttribute('_x'), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'); if (!g.index || !x || !si) return null; const I = g.index.array, n = pos.count, P = new Float32Array(n * 3); for (let i = 0; i < n; i++) { P[i * 3] = pos.getX(i) * CM; P[i * 3 + 1] = pos.getY(i) * CM; P[i * 3 + 2] = pos.getZ(i) * CM; }
  const out = { p: [] as number[], n: [] as number[], uv: [] as number[], x: [] as number[], s: [] as number[], i: [] as number[], from: [] as [V, V][] }, rnd = rng(seed), at = (i: number): V => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], mix = (r: Root, f: (i: number) => number) => f(r.v[0]) * r.w[0] + f(r.v[1]) * r.w[1] + f(r.v[2]) * r.w[2];
  const put = (r: Root, p: V, m: V, s: [number, number, number, number]) => { out.p.push(p[0] / CM, p[1] / CM, p[2] / CM); out.n.push(...m); out.uv.push(mix(r, i => uv.getX(i)), mix(r, i => uv.getY(i))); out.x.push(mix(r, i => x.getX(i)), s[3] ? 1 : mix(r, i => x.getY(i)), 0, 0); out.s.push(...s); out.from.push([r.v, r.w]); return out.p.length / 3 - 1; };
  const tile = (a: number, b: number, c: number, d: number) => out.i.push(a, b, c, b, d, c);
  if (tufts) {
    const top = ball[1], sum: number[] = [], tri: number[] = []; let all = 0; for (let t = 0; t < I.length; t += 3) { const v = [I[t], I[t + 1], I[t + 2]], c = v.map(at), y = (c[0][1] + c[1][1] + c[2][1]) / 3, z = (c[0][2] + c[1][2] + c[2][2]) / 3; if (!v.every(i => x.getY(i) > .5) || y < top - 5.5 || z > 4.5 && y < top + 3.4 || z > 2.5 && y < top - 1 || /* the ear */ y < top + 2.4 && z > -4.5 && z < 3.5 && Math.abs(c[0][0]) > 6.5) continue; const k = cross([c[1][0] - c[0][0], c[1][1] - c[0][1], c[1][2] - c[0][2]], [c[2][0] - c[0][0], c[2][1] - c[0][1], c[2][2] - c[0][2]]); /* more of them where the edge is */ all += Math.hypot(...k) * (z > 1 ? 1.9 : 1); sum.push(all); tri.push(t); }
    if (tri.length) for (let k = 0; k < TUFTS; k++) {
      const u = rnd() * all; let a = 0, b = sum.length - 1; while (a < b) { const m = (a + b) >> 1; if (sum[m] < u) a = m + 1; else b = m; } const t = tri[a], v: V = [I[t], I[t + 1], I[t + 2]]; let q = rnd(), w = rnd(); if (q + w > 1) { q = 1 - q; w = 1 - w; }
      const r: Root = { v, w: [1 - q - w, q, w], p: [0, 0, 0], n: [0, 0, 1] }; r.p = [0, 1, 2].map(j => mix(r, i => P[i * 3 + j])) as V; r.n = unit([mix(r, i => nor.getX(i)), mix(r, i => nor.getY(i)), mix(r, i => nor.getZ(i))]);
      // it grows away from the crown, as short hair does, and each tuft a little its own way
      const front = Math.min(1, Math.max(0, (r.p[2] - 4) / 4)), way = flat([r.p[0], r.p[1] - top - 9.5, r.p[2] + 3], r.n), side = cross(r.n, way), turn = (rnd() - .5) * 1.5, d = unit([0, 1, 2].map(j => way[j] * Math.cos(turn) + side[j] * Math.sin(turn)) as V), e = cross(r.n, d), L = (.75 + rnd() * .55) * (1 - .35 * front), W = .30 + rnd() * .12, own = rnd(), o: number[] = [];
      for (let j = 0; j < ROWS; j++) { const h = j / (ROWS - 1), rise = L * (.42 * h - .16 * h * h) - .04; for (const s of [-1, 1]) o.push(put(r, [0, 1, 2].map(i => r.p[i] + d[i] * L * h * .92 + r.n[i] * rise + e[i] * W * s * (1 - h * .25)) as V, unit([0, 1, 2].map(i => r.n[i] + e[i] * s * .35) as V), [(s + 1) / 2, h, own, 0])); }
      for (let j = 0; j < ROWS - 1; j++) tile(o[j * 2], o[j * 2 + 1], o[j * 2 + 2], o[j * 2 + 3]);
    }
  }
  const tufted = out.from.length;
  for (const sx of [1, -1]) { const eye: V = [ball[0] * sx, ball[1], ball[2]], l = lids(P, I, eye, ball[3]); for (const [e, up] of [[l.up, 1], [l.low, -1]] as const) { if (e.length < 8) continue; const o: number[][] = [], own = rnd();
    e.forEach((r, i) => { const a = (r.p[0] - eye[0]) / 1.4, far = Math.min(i, e.length - 1 - i) / 4, L = (up > 0 ? .54 + .16 * a * sx : .27) * Math.min(1, .45 + far * .55), row: number[] = []; for (let j = 0; j < ROWS; j++) { const h = j / (ROWS - 1), y = up > 0 ? .10 * h + .62 * h * h : -(.34 * h + .16 * h * h); row.push(put(r, [r.p[0] + L * h * a * .55, r.p[1] + L * y, r.p[2] + .015 + L * h * (.86 - .26 * h)], unit([a * .6, up * .4, .8]), [i / (e.length - 1), h, own, up > 0 ? 1 : 2])); } o.push(row); });
    for (let i = 0; i + 1 < o.length; i++) for (let j = 0; j < ROWS - 1; j++) tile(o[i][j], o[i + 1][j], o[i][j + 1], o[i + 1][j + 1]); } }
  if (!out.i.length) return null; const b = new THREE.BufferGeometry(), N = out.from.length, f = (a: number[], k: number) => new THREE.BufferAttribute(new Float32Array(a), k); b.setAttribute('position', f(out.p, 3)); b.setAttribute('normal', f(out.n, 3)); b.setAttribute('uv', f(out.uv, 2)); b.setAttribute('_x', f(out.x, 4)); b.setAttribute('aS', f(out.s, 4)); b.setIndex(out.i);
  const main = out.from.map(([v, w]) => v[w.indexOf(Math.max(...w))]); for (const [k, a] of [['skinIndex', si], ['skinWeight', sw]] as const) { const q = k === 'skinIndex' ? new Uint16Array(N * 4) : new Float32Array(N * 4); main.forEach((i, j) => { q[j * 4] = a.getX(i); q[j * 4 + 1] = a.getY(i); q[j * 4 + 2] = a.getZ(i); q[j * 4 + 3] = a.getW(i); }); b.setAttribute(k, new THREE.BufferAttribute(q, 4)); }
  // a lid takes its lashes along, the scalp hardly moves
  const m = g.morphAttributes.position; if (m) { b.morphAttributes.position = m.map(a => { const q = new Float32Array(N * 3); for (let j = tufted; j < N; j++) { const [v, w] = out.from[j]; for (let c = 0; c < 3; c++) { q[j * 3] += a.getX(v[c]) * w[c]; q[j * 3 + 1] += a.getY(v[c]) * w[c]; q[j * 3 + 2] += a.getZ(v[c]) * w[c]; } } return new THREE.BufferAttribute(q, 3); }); b.morphTargetsRelative = g.morphTargetsRelative; }
  return b;
}
/** How much of a pixel the hairs of a card cover. vS: across, along, own number, 0 = tuft, 1 and 2 = upper and lower lashes. hs = share of hair in the picture at the root. */
export const STRAND = /* glsl */`{float kd=floor(vS.w+.5),nn=kd<.5?6.:kd<1.5?34.:26.,su=vS.x*nn,px=max(fwidth(su),.02),ca=0.;for(int k=-1;k<=1;k++){float c=floor(su)+float(k);if(c<0.||c>=nn)continue;vec2 h=h22(vec2(c,vS.z*97.+kd*13.)),q=h22(vec2(c+31.,vS.z*57.));float mid=c+.5+(h.x-.5)*.8+(q.x-.5)*(kd<.5?1.7:1.3)*vS.y,len=kd<.5?.55+.45*h.y:.55+.45*h.y,w=(kd<.5?.20:.17)*(1.-smoothstep(.15,1.,vS.y/len)*.85);ca=max(ca,saturate((w-abs(su-mid))/px+.5)*min(1.,w*2./px+.25)*step(vS.y,len));}
if(kd<.5){ca*=smoothstep(.35,.75,hs);float own=uHair.a>0.?dot(uHair.rgb,LUM)*1.1:uLum.y;diffuseColor.rgb*=min(1.,own/max(dot(diffuseColor.rgb,LUM),1e-4))*(.75+.4*h22(vec2(floor(su),vS.z*31.)).x);}else{hs=1.;diffuseColor.rgb=vec3(.012,.009,.008);}ca=mix(step(.4,ca),saturate(ca*1.25),uSoft);if(ca<.04)discard;diffuseColor.a=ca;}`;
