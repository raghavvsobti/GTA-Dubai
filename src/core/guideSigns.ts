import { PLACE_AR, TOURIST } from './guideNames';
import { CF, EF, type Dir, type Edge, type SignBoard } from './types';
import { halfAt } from './tapers';
import { angle, laneCentre, type World } from './world';

/**
 * Layout of the direction boards: which panels, in which order, with which arrow, and where the gantry stands.
 * Text comes only from mapped sign labels, road names and road numbers. The positions are ours: real gantry positions are not in the data.
 */
export type Arrow = 'up' | 'slight_left' | 'slight_right' | 'left' | 'right' | 'uturn';
export type Theme = 'blue' | 'green' | 'white' | 'brown';
export interface Ref { net: string; num: string; /** North, South, East, West or '' */ way: string }
export interface Line { en: string; ar: string; /** the mapped text this line comes from */ src: string }
export interface Panel {
  to: number; through: boolean; /** angle against the approach, radians, left is positive */ turn: number; arrow: Arrow;
  lines: Line[]; refs: Ref[]; exit: string; /** metres to the exit, 0 on the board at the exit itself */ dist: number;
  /** lanes that lead there, 0 is the leftmost, null where the map does not tell */ lanes: number[] | null; /** offsets from the road centreline of the lanes with a down arrow */ down: number[];
  /** size and centre in metres. lat is the offset from the road centreline, right is positive */ w: number; h: number; lat: number;
}
export interface Guide {
  key: string; kind: 'gantry' | 'arm' | 'post'; theme: Theme; edge: number; dir: Dir; s: number; dist: number; node: number;
  /** foot of the board on the road centreline, and the travel direction */ x: number; y: number; z: number; h: number;
  /** offsets of the columns, and the height of their feet */ posts: { lat: number; z: number }[];
  panels: Panel[]; /** text height in metres */ em: number; /** underside and top of the boards above z */ under: number; top: number; /** the boards touch and share a frame */ joined: boolean; /** angle of the way straight on */ ahead: number;
}
export type Names = readonly (readonly string[])[];

/** Gantries whose real place a photo shows: photo, metres to the exit on the board, x, y. Measured from the size of the boards and the lane dashes, good to about 15 m. */
export const PLACED: readonly (readonly [number, number, number, number])[] = [[1699185769, 1000, 9765, -5260], [1541055737, 0, -3474, -8769]];
const DEG = Math.PI / 180, LOOK = 45;
/** Rows of a roadside board from top to bottom. */
export const ROW: Record<Arrow, number> = { up: 0, slight_left: 1, left: 2, uturn: 3, slight_right: 4, right: 5 };
/** Free height over the lanes. The lamps under the boards hang .25 m lower. */
export const UNDER = 6, CLEAR = 5.6;
const open = (e: Edge) => e.cls < 8 && !(e.flags & (EF.PRIVATE | EF.CLOSED));

// Text ------------------------------------------------------------------------------------------------------------------
const WAYS: Record<string, string> = { North: 'شمال', South: 'جنوب', East: 'شرق', West: 'غرب' };
export const wayAr = (w: string) => WAYS[w] ?? '';
/** Split a mapped label into its text and the compass word in brackets. */
export function splitWay(s: string): [string, string] { const m = /\s*\((north|south|east|west)\)\s*/i.exec(s); return m ? [(s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length)).trim(), m[1][0].toUpperCase() + m[1].slice(1).toLowerCase()] : [s.trim(), '']; }
/** RTA boards write St, Rd and Sh. "Terminal 1 3" in the map means two terminals. */
export const short = (s: string) => s.replace(/\bStreet\b/g, 'St').replace(/\bRoad\b/g, 'Rd').replace(/\bSheikh\b/g, 'Sh').replace(/\bBoulevard\b/g, 'Blvd').replace(/(\d) (?=\d+(\D|$))/g, '$1, ').replace(/\s+/g, ' ').trim();
export function parseRef(s: string): Ref | null { const [t, way] = splitWay(s), m = /^([A-Z]{1,2})\s?-?(\d{1,4})$/.exec(t); return m ? { net: m[1], num: m[2], way } : null; }
const arabic = (s: string) => /[\u0600-\u06ff]/.test(s), dicts = new WeakMap<object, { ar: Map<string, string>; ref: Map<string, string>; n: number }>();
/** Arabic names and numbers of all roads by English name. */
function dict(names: Names) { let d = dicts.get(names); if (!d || d.n !== names.length) { d = { ar: new Map(), ref: new Map(), n: names.length }; for (const n of names) { const k = n[0].toLowerCase(); if (k && n[1] && !d.ar.has(k)) d.ar.set(k, n[1]); if (k && n[2] && !d.ref.has(k)) d.ref.set(k, n[2].split(';')[0].trim()); } dicts.set(names, d); } return d; }
function toAr(s: string, names: Names): string {
  const d = dict(names).ar, k = s.toLowerCase().replace(/^sh /, 'sheikh ').replace(/ rd$/, ' road').replace(/ st$/, ' street').replace(/zaa.beel/, "zaa'beel"), num = /^(.*?[a-z])\s?(\d[\d ,.-]*)$/.exec(k);
  // "Al Warqa'a 3,4": the name, then the numbers.
  if (num && !d.has(k) && !PLACE_AR[k]) { const a = toAr(num[1], names); return a && `${a} ${num[2].replace(/\s*[,.]\s*/g, '، ')}`; }
  return d.get(k) ?? PLACE_AR[k] ?? d.get(k.replace(/ road$/, ' street')) ?? d.get(k.replace(/ street$/, ' road')) ?? '';
}
export const makeLine = (src: string, names: Names): Line => { const t = splitWay(src)[0]; return arabic(t) ? { en: '', ar: t, src } : { en: short(t), ar: toAr(t, names), src }; };
/** Width of one line. The renderer measures the real font and shrinks a line that is longer. */
const widths = new Map<string, number>();
export const textWidth = (s: string, em: number) => { let w = widths.get(s); if (w !== undefined) return w * em; w = 0; for (const c of s) w += c === ' ' ? .26 : /[iljtfrI.,'’()]/.test(c) ? .36 : /[mwMW]/.test(c) ? .9 : /[A-Z0-9]/.test(c) ? .68 : arabic(c) ? .5 : .58; if (widths.size > 5000) widths.clear(); widths.set(s, w); return w * em; };

// Road graph ------------------------------------------------------------------------------------------------------------
interface Arc { edge: Edge; dir: Dir }
const endNode = (a: Arc) => a.dir === 1 ? a.edge.b : a.edge.a, startNode = (a: Arc) => a.dir === 1 ? a.edge.a : a.edge.b, flip = (d: Dir) => -d as Dir;
const lanesOf = (a: Arc) => a.dir === 1 ? a.edge.lf : a.edge.lb, marks = (a: Arc) => a.dir === 1 ? a.edge.turnF : a.edge.turnB;
const outs = (w: World, n: number): Arc[] => (w.nodes.get(n) ?? []).flatMap(e => [...(e.a === n && e.lf ? [{ edge: e, dir: 1 as Dir }] : []), ...(e.b === n && !(e.flags & EF.ONEWAY) ? [{ edge: e, dir: -1 as Dir }] : [])]);
const into = (w: World, n: number): Arc[] => (w.nodes.get(n) ?? []).flatMap(e => [...(e.b === n && e.lf ? [{ edge: e, dir: 1 as Dir }] : []), ...(e.a === n && !(e.flags & EF.ONEWAY) ? [{ edge: e, dir: -1 as Dir }] : [])]);
const nameOf = (e: Edge, names: Names) => { const n = names[e.name]; if (!n) return { en: '', ref: null }; const ref = parseRef((n[2] || '').split(';')[0].trim()); if (ref && !ref.way) ref.way = splitWay(n[0])[1]; return { en: n[0] || n[1], ref }; };

/** Heading of the road just before its end. */
function headingIn(w: World, a: Arc) { const L = a.edge.len, p = w.at(a.edge, a.dir, Math.max(0, L - Math.min(18, L)), 0), q = w.at(a.edge, a.dir, L, 0); return Math.atan2(q.y - p.y, q.x - p.x); }
/** Direction to a point a little way down a branch. Short pieces run on into the next one. */
function headingOut(w: World, a: Arc) {
  const p = w.at(a.edge, a.dir, 0, 0); let c = a, d = LOOK;
  for (let i = 0; i < 6 && c.edge.len < d; i++) { const n = outs(w, endNode(c)).filter(o => open(o.edge) && !(o.edge === c.edge)); if (n.length !== 1) break; d -= c.edge.len; c = n[0]; }
  const q = w.at(c.edge, c.dir, Math.min(d, c.edge.len), 0); return Math.atan2(q.y - p.y, q.x - p.x);
}

interface Branch extends Arc { turn: number; sign: SignBoard | null; through: boolean; arrow: Arrow }
/** All public ways on from a junction, left to right as the driver sees them. */
export function branches(w: World, from: Arc, signs: SignBoard[]): Branch[] {
  const node = endNode(from), h = headingIn(w, from), e = from.edge, out: Branch[] = [];
  for (const o of outs(w, node)) {
    const sign = signs.find(q => q.to === o.edge.id) ?? null; if (o.edge === e || !sign && !open(o.edge)) continue;
    let turn = angle(headingOut(w, o) - h); if (turn < -150 * DEG && !sign?.exit) turn += 2 * Math.PI; // a U-turn in Dubai goes round the left side
    out.push({ ...o, turn, sign, through: false, arrow: 'up' });
  }
  const link = (q: Edge) => q.flags & EF.LINK, score = (b: Branch) => Math.abs(b.turn) + (link(b.edge) && !link(e) ? .8 : 0) + (b.edge.name >= 0 && b.edge.name === e.name ? -.3 : 0) + Math.max(0, b.edge.cls - e.cls) * .15;
  const c = out.filter(b => Math.abs(b.turn) < 42 * DEG).sort((a, b) => score(a) - score(b)), best = c[0];
  // A ramp that splits in two like a Y has no way straight on.
  const fork = best && link(e) && c.length === 2 && c.every(b => link(b.edge)) && c[0].turn * c[1].turn < 0 && Math.min(Math.abs(c[0].turn), Math.abs(c[1].turn)) > 5 * DEG;
  if (best && !fork && !(link(best.edge) && !link(e) && out.length > 1 && Math.abs(best.turn) > 14 * DEG)) best.through = true;
  const t = out.find(b => b.through)?.turn ?? 0;
  for (const b of out) if (!b.through) { const a = Math.abs(b.turn), left = t ? b.turn > t : b.turn > 0; b.arrow = a >= 150 * DEG && left ? 'uturn' : a < 50 * DEG ? left ? 'slight_left' : 'slight_right' : left ? 'left' : 'right'; }
  out.sort((a, b) => b.turn - a.turn);
  // Painted arrows know better than a small angle: as many groups of equal arrows as ways on, so the groups and the ways belong together.
  const m = groups(from); if (m && m.length === out.length && out.length > 1 && out.every(b => Math.abs(b.turn) < 50 * DEG)) out.forEach((b, i) => { const t = m[i].token; b.through = t === 'through'; b.arrow = b.through ? 'up' : t.includes('left') ? 'slight_left' : 'slight_right'; });
  return out;
}
/** Runs of lanes with the same single arrow, left to right. null when a lane has none or more than one. */
function groups(a: Arc) { const m = marks(a); if (!m || m.length !== lanesOf(a) || m.some(t => t.length !== 1 || !/^(through|(slight_|sharp_)?(left|right))$/.test(t[0]))) return null; const out: { token: string; lanes: number[] }[] = []; m.forEach(([t], i) => { const l = out[out.length - 1]; if (l?.token === t) l.lanes.push(i); else out.push({ token: t, lanes: [i] }); }); return new Set(out.map(q => q.token)).size === out.length ? out : null; }
/** Angle that splits left from right: the way straight on, or the middle of a fork. */
const aheadOf = (bs: Branch[]) => { const t = bs.find(b => b.through); if (t) return t.turn; const l = bs.filter(b => /left|uturn/.test(b.arrow)).map(b => b.turn), r = bs.filter(b => b.arrow.includes('right')).map(b => b.turn); return l.length && r.length ? (Math.min(...l) + Math.max(...r)) / 2 : 0; };

const TOKENS: Record<Arrow, string[]> = { up: ['through'], slight_left: ['slight_left', 'left'], left: ['left', 'sharp_left', 'slight_left'], uturn: ['reverse'], slight_right: ['slight_right', 'right'], right: ['right', 'sharp_right', 'slight_right'] };
/** Lanes per branch. From mapped lane arrows, or from the lane counts of a road that splits. null where the map does not tell. */
export function laneMap(at: Arc, sign: Arc, bs: Branch[], split: boolean): (number[] | null)[] {
  const n = lanesOf(at), none = bs.map(() => null); if (!n || at.edge.id !== sign.edge.id && (n !== lanesOf(sign) || !split)) return none;
  const m = marks(sign);
  if (m && m.length === n) { const l = bs.map(b => m.flatMap((t, i) => (b.arrow === 'up' && !t.length || t.some(q => TOKENS[b.arrow].includes(q))) ? [i] : [])); return l.some(q => q.length) ? l.map(q => q.length ? q : null) : none; }
  if (!split || [sign, ...bs].some(b => b.edge.cf & CF.LANES)) return none;
  const c = bs.map(lanesOf), sum = c.reduce((a, b) => a + b, 0); let i = 0;
  if (sum === n) return c.map(k => Array.from({ length: k }, () => i++));
  // One lane more behind the split than before it: the lane at the split serves both.
  // One lane less: a lane of the road that goes on ends behind the split, as on Sheikh Zayed Road at km 2.3 (pictures 1487547049, 1695812265).
  if (sum === n - 1 && bs.length === 2 && bs[0].through !== bs[1].through) { const k = bs[0].through ? n - c[1] : c[0]; return [Array.from({ length: k }, (_, q) => q), Array.from({ length: n - k }, (_, q) => k + q)]; }
  if (sum === n + 1 && bs.length === 2) return [Array.from({ length: c[0] }, (_, k) => k), Array.from({ length: c[1] }, (_, k) => n - c[1] + k)];
  return none;
}

/** First road name or number down a branch without one, as long as there is only one way to go. */
function leadsTo(w: World, b: Arc, names: Names) { let a = b, d = 0; for (let i = 0; i < 12 && d < 700; i++) { const n = nameOf(a.edge, names); if (n.en || n.ref) return n; d += a.edge.len; const o = outs(w, endNode(a)).filter(q => q.edge !== a.edge && open(q.edge)); if (o.length !== 1) break; a = o[0]; } return null; }

interface Words { lines: Line[]; brown: Line[]; refs: Ref[] }
function words(w: World, b: Branch, names: Names): Words | null {
  const lines: Line[] = [], brown: Line[] = [], refs: Ref[] = []; let way = '';
  if (b.sign) b.sign.labels.forEach((l, i) => { for (const raw of l.split('|')) { const s = raw.trim(); if (!s) continue; const r = parseRef(s); if (r) { if (!refs.some(q => q.net === r.net && q.num === r.num)) refs.push(r); } else if (b.sign!.kinds[i] !== 'route_ref') { if (/^(north|south|east|west)$/i.test(s)) way = s; else (TOURIST.has(s.toLowerCase()) ? brown : lines).push(makeLine(s, names)); } } }); if (way && refs.length === 1 && !refs[0].way) refs[0].way = way[0].toUpperCase() + way.slice(1).toLowerCase();
  if (!lines.length && !refs.length && !brown.length) { const n = leadsTo(w, b, names); if (n) { if (n.ref) refs.push(n.ref); if (n.en) lines.push(makeLine(n.en, names)); } }
  // A sign without a number: the road it names has one in the map.
  if (!refs.length) for (const l of [...lines, ...brown]) { const v = parseRef(dict(names).ref.get(splitWay(l.src)[0].toLowerCase()) ?? ''); if (v) { refs.push(v); break; } }
  return lines.length || refs.length || brown.length ? { lines, brown, refs } : null;
}

// Places ----------------------------------------------------------------------------------------------------------------
/** Is a point on or under a road at about this height? */
export function onRoad(w: World, x: number, y: number, z: number, pad = .25, skip?: Edge, band = 5): boolean { for (const e of w.edgesNear(x, y)) { if (e === skip) continue; const p = w.project(e, x, y); if (Math.abs(p.lat) < halfAt(e, p.s, p.lat) + pad && p.over < 1 && Math.abs(w.centreZ(e, p.i, p.t) - z) < band) return true; } return false; }
const inRing = (r: Float32Array, x: number, y: number) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
const inHouse = (w: World, x: number, y: number) => w.buildingsNear(x, y).some(({ t, b }) => inRing(b.rings[0], x - t.ox, y - t.oy));
/** A bridge or a ramp above the boards, or one so low that they would stick in it. */
function roofed(w: World, a: Arc, s: number, reach: number) {
  const c = w.at(a.edge, a.dir, s, 0), up = new Map<Edge, boolean>();
  for (const l of [-reach, -reach / 2, 0, reach / 2, reach]) { const p = w.at(a.edge, a.dir, s, l); for (const e of w.edgesNear(p.x, p.y)) { let u = up.get(e); if (u === undefined) up.set(e, u = e !== a.edge && e.o.some(o => o > c.o + 1.5)); if (!u) continue; const q = w.project(e, p.x, p.y); if (Math.abs(q.lat) > e.hw + 5 || q.over > 5) continue; const dz = w.centreZ(e, q.i, q.t) - c.z; if (dz > 3.5 && dz < 15) return true; } }
  return false;
}

/** Walk back along the approach. Stops where the driver had another choice, because the board would lie before that. */
export function walkBack(w: World, from: Arc, far: number): { a: Arc; /** distance from the end of `a` to the junction */ off: number }[] {
  const out = [{ a: from, off: 0 }]; let a = from, off = 0;
  for (let i = 0; i < 60 && off + a.edge.len < far; i++) {
    const n = startNode(a), choices = outs(w, n).filter(o => o.edge !== a.edge && open(o.edge)); if (choices.length && !(choices.length === 1 && into(w, n).some(q => q.edge === choices[0].edge) && into(w, n).filter(q => open(q.edge)).length < 3)) break;
    const h = a.dir === 1 ? Math.atan2(a.edge.y[1] - a.edge.y[0], a.edge.x[1] - a.edge.x[0]) : Math.atan2(a.edge.y.at(-2)! - a.edge.y.at(-1)!, a.edge.x.at(-2)! - a.edge.x.at(-1)!);
    const q = into(w, n).filter(p => p.edge !== a.edge && open(p.edge)).map(p => ({ p, c: Math.abs(angle(h - headingIn(w, p))) + Math.abs(p.edge.cls - a.edge.cls) * .2 + (p.edge.flags & EF.LINK && !(a.edge.flags & EF.LINK) ? .8 : 0) })).sort((x, y) => x.c - y.c)[0];
    if (!q || q.c > 1) break; off += a.edge.len; a = q.p; out.push({ a, off }); if (out.slice(0, -1).some(o => o.a.edge === a.edge)) { out.pop(); break; }
  }
  return out;
}
/** Metres of approach without another junction, up to `far`. */
const reachOf = (c: ReturnType<typeof walkBack>) => { const l = c[c.length - 1]; return l.off + l.a.edge.len; };
const spot = (c: ReturnType<typeof walkBack>, d: number) => { const q = c.find(r => d <= r.off + r.a.edge.len); return q ? { a: q.a, s: q.a.edge.len - (d - q.off) } : null; };

/** Free places for the two columns, outside the shoulders of every road. null when there is none on that side. */
function column(w: World, a: Arc, s: number, side: 1 | -1, need: number): { lat: number; z: number } | null {
  const c = w.at(a.edge, a.dir, s, 0), hw = halfAt(a.edge, a.dir === 1 ? s : a.edge.len - s, side * a.dir);
  // On a bridge the column stands at the edge of the deck.
  { const p = w.at(a.edge, a.dir, s, side * (hw + .75)); if (c.o > .6 || c.z - w.terrain(p.x, p.y) > 1.6) return onRoad(w, p.x, p.y, c.z, .35) ? null : { lat: side * (hw + .75), z: c.z - 1.1 }; }
  const free = (l: number) => { const p = w.at(a.edge, a.dir, s, side * l); return !onRoad(w, p.x, p.y, c.z, .35) && !inHouse(w, p.x, p.y); };
  let l = hw + .75; while (l < need && free(l) && free(l + .5)) l += .5;
  while (l < hw + 16 && !free(l)) l += .5; if (l >= hw + 16) return null;
  const p = w.at(a.edge, a.dir, s, side * l); return { lat: side * l, z: Math.min(w.terrain(p.x, p.y), c.z) - .3 };
}

// Layout ----------------------------------------------------------------------------------------------------------------
export const HEAD_H = 1.62, PAD = .32, DOWN_H = .95, TAB_H = .98, SHIELD = 1.52, /** shields on a board over several lanes are larger by this */ LARGE = 1.3, /** line pitch */ AR = 1.26, EN = 1.04;
/** Width of a shield with its compass word. */
export const refWidth = (r: Ref, em: number) => em * (SHIELD * (r.num.length > 2 ? 1.12 : 1) + (r.way ? .32 + Math.max(textWidth(`(${r.way})`, .64)) : 0) + .28);
/** Size of a panel. Head row with arrow and shields, then the Arabic lines, then the English lines, then lane arrows. */
export function panelSize(p: Pick<Panel, 'lines' | 'refs' | 'arrow' | 'dist' | 'down'>, em: number) {
  const refs = p.refs.reduce((a, r) => a + refWidth(r, em), 0), txt = Math.max(0, ...p.lines.map(l => Math.max(textWidth(l.en, em), textWidth(l.ar, em * 1.08)))), side = p.down.length > 0;
  const fit = txt > 7.6 * em ? Math.max(7.6 * em, txt * .76) : txt; // a long name is set a little smaller
  const ar = p.lines.filter(l => l.ar).length, en = p.lines.filter(l => l.en).length, body = (ar * AR + en * EN) * em, foot = side ? DOWN_H * em : 0, pad = PAD * em;
  // Over several lanes the shield stands beside the text and the arrows point down at the lanes.
  if (side) return { w: Math.max(refs * LARGE + txt + pad * 3, em * 3), h: Math.max(body, p.refs.length ? SHIELD * LARGE * em : 0) + foot + pad * 1.6 };
  return { w: Math.max(refs + (p.dist ? 3.5 : 1.6) * em + pad * 2, fit + pad * 2, em * 3.4), h: HEAD_H * em + body + foot + pad * 1.6 };
}
/** Put boards over their lanes without overlap. want is the centre each one would like. */
export function spread(ws: number[], want: number[], lo: number, hi: number, gap: number): number[] {
  const x = ws.map((v, i) => want[i] - v / 2); for (let i = 0; i < x.length; i++) x[i] = Math.max(x[i], i ? x[i - 1] + ws[i - 1] + gap : lo);
  for (let i = x.length - 1; i >= 0; i--) x[i] = Math.min(x[i], i < x.length - 1 ? x[i + 1] - gap - ws[i] : hi - ws[i]); return x.map((v, i) => v + ws[i] / 2);
}

const themeOf = (e: Edge, refs: Ref[], names: Names): Theme => { const r = nameOf(e, names).ref; if (e.cls < 2 && !(e.flags & EF.LINK) && r?.net !== 'D' || r?.net === 'E') return 'blue'; if (r) return 'green'; return refs.some(q => q.net === 'E') ? 'blue' : refs.length || e.cls < 3 ? 'green' : 'white'; };

/** Something else that spans the road, such as a toll gate. */
export interface Spot { x: number; y: number }
/** Metres between a board and such a thing. */
export const APART = 65;
/** All boards for one approach: `signs` share the same road and the same junction. */
export function planApproach(w: World, signs: SignBoard[], names: Names, avoid: readonly Spot[] = []): Guide[] {
  const g = signs[0], e = w.edges.get(g.from); if (!e || e.cls > 4) return []; const from: Arc = { edge: e, dir: e.b === g.node ? 1 : -1 }; if (!lanesOf(from)) return [];
  const all = branches(w, from, signs.filter(s => w.edges.has(s.to))), text = all.map(b => b.sign || b.through ? words(w, b, names) : null), use = all.filter((_, i) => text[i]), tx = text.filter(Boolean) as Words[]; if (!use.some(b => b.sign)) return [];
  const link = !!(e.flags & EF.LINK), split = !!(e.flags & EF.ONEWAY) && all.length > 1 && all.every(b => Math.abs(b.turn) < 50 * DEG) && into(w, g.node).length === 1, big = e.cls < 3, ahead = aheadOf(all), out: Guide[] = [];
  const chain = walkBack(w, from, big && !link ? 2150 : 260), run = reachOf(chain), theme: Theme = tx.every(t => !t.lines.length && !t.refs.length) ? 'brown' : themeOf(e, tx.flatMap(t => t.refs), names), base = link ? .72 : e.cls < 2 ? .95 : .8;
  const panel = (i: number, dist: number, n: number): Panel => { const b = use[i], t = tx[i]; return { to: b.edge.id, through: b.through, turn: b.turn, arrow: b.arrow, lines: (t.lines.length ? t.lines : t.refs.length ? [] : t.brown).slice(0, n), refs: t.refs.slice(0, n > 2 ? 3 : 2), exit: b.through ? '' : b.sign?.exit ?? '', dist: b.through ? 0 : dist, lanes: null, down: [], w: 0, h: 0, lat: 0 }; };

  const blocked = (o: Spot) => avoid.some(q => Math.hypot(q.x - o.x, q.y - o.y) < APART);
  const gantry = (dist: number, d: number): Guide | null => {
    const usual = stand(dist, d); if (!usual) return null; const c = Math.cos(usual.h), s = Math.sin(usual.h), p = PLACED.find(q => q[1] === dist && Math.abs((q[2] - usual.x) * s - (q[3] - usual.y) * c) < 15 && Math.abs((q[2] - usual.x) * c + (q[3] - usual.y) * s) < 150); if (!p) return usual;
    return stand(dist, usual.back - (p[2] - usual.x) * c - (p[3] - usual.y) * s) ?? usual;
  };
  const stand = (dist: number, d: number): Guide & { back: number } | null => {
    if (d < 4) return null; for (let k = 0; k < 15; k++) {
      const back = d + k * 11, sp = back > run - 6 ? null : spot(chain, back); if (!sp) return null; const { a, s } = sp, E = a.edge; if (E.flags & (EF.TUNNEL | EF.COVERED) || !lanesOf(a)) continue;
      const map = laneMap(a, from, use, split), only = dist > 1500, idx = use.map((_, i) => i).filter(i => !only || !use[i].through), ps = idx.map(i => panel(i, dist, 2)); if (!ps.length) return null;
      const n = lanesOf(a), c = (l: number) => laneCentre(E, a.dir, l), mean = (l: number[]) => l.reduce((q, v) => q + v, 0) / l.length;
      // Down arrows stand over the lanes that only go on. A lane that also serves the exit belongs to the exit board.
      ps.forEach((p, j) => { p.lanes = map[idx[j]]; if (p.through && p.lanes && split && !link && n > 1) p.down = p.lanes.filter(l => !ps.some((q, k) => k !== j && map[idx[k]]?.includes(l))).map(c); });
      const want = ps.map((p, j) => p.down.length ? mean(p.down) : p.lanes ? mean(p.lanes.map(c)) : c(p.through ? (n - 1) / 2 : ps.length < 2 ? p.turn > 0 ? 0 : n - 1 : j / (ps.length - 1) * (n - 1)));
      const joined = !split, gap = joined ? 0 : .3, size = (em: number) => { ps.forEach(p => Object.assign(p, panelSize(p, em))); if (joined) { const h = Math.max(...ps.map(p => p.h)); ps.forEach(p => { p.h = h; }); } return ps.reduce((q, p) => q + p.w, 0) + gap * (ps.length - 1); };
      let em = base, W = size(em); const room = E.hw * 2 + 1.5, wideAs = (p: Panel) => p.down.length ? Math.max(p.w, p.down.length * E.lw - .5) : p.w;
      // Boards that ask for more room than the road has push the columns outwards, where the ground is free.
      const ideal = spread(ps.map(wideAs), want, -99, 99, gap), z0 = ps.length - 1, R = column(w, a, s, 1, Math.min(ideal[z0] + wideAs(ps[z0]) / 2 + .5, E.hw + 6)), L = only ? null : column(w, a, s, -1, Math.min(wideAs(ps[0]) / 2 - ideal[0] + .5, E.hw + 6)); if (!R && !L) continue;
      const arm = !R || !L, lo = L ? L.lat + .5 : R!.lat - Math.min(room, 11), hi = R ? R.lat - .5 : L!.lat + Math.min(room, 11);
      const fit = (min: number) => { em = base; W = size(em); if (W > hi - lo) W = size(em = Math.max(min, base * (hi - lo) / W * 1.03)); while (W > hi - lo && em > min) W = size(em -= .02); return W <= hi - lo + .01; };
      // Little room: fewer names, not tiny letters.
      if (!fit(base * .72)) { ps.forEach(p => { p.lines = p.lines.slice(0, 1); p.refs = p.refs.slice(0, 1); }); if (!fit(Math.max(.46, base * .55))) continue; }
      ps.forEach(p => { if (p.down.length) { const v = Math.min(wideAs(p), p.w + hi - lo - W); W += v - p.w; p.w = v; } }); // as wide as its lanes
      const lat = spread(ps.map(p => p.w), want, lo, hi, gap); ps.forEach((p, j) => { p.lat = lat[j]; p.down = p.down.filter(l => Math.abs(l - p.lat) < p.w / 2 - .5 * em); });
      if (roofed(w, a, s, Math.max(Math.abs(lo), Math.abs(hi)))) continue;
      const o = w.at(E, a.dir, s, 0); if (blocked(o)) continue; const z = w.surface(o.x, o.y, o.z, E).z, H = Math.max(...ps.map(p => p.h));
      return { key: `${g.from}_${g.node}_${dist}`, kind: arm ? 'arm' : 'gantry', theme, edge: E.id, dir: a.dir, s, dist, node: g.node, x: o.x, y: o.y, z, h: o.h, posts: [L, R].filter(q => !!q), panels: ps, em, under: UNDER, top: UNDER + H, joined, ahead, back };
    }
    return null;
  };
  /** A board on two posts beside the road. One row per direction. */
  const roadside = (d: number, brown: boolean, rows: Panel[]): Guide | null => {
    let em = brown ? .5 : .42; const size = () => { let h = 0; for (const p of rows) { p.w = PAD * em * 2 + 1.6 * em + p.refs.reduce((a, r) => a + refWidth(r, em), 0) + Math.max(...p.lines.map(l => Math.max(textWidth(l.en, em), textWidth(l.ar, em * 1.08))), 0); p.h = Math.max(p.lines.reduce((a, l) => a + (l.ar ? AR : 0) + (l.en ? EN : 0), 0), SHIELD) * em + PAD * em; h += p.h; } const W = Math.max(...rows.map(p => p.w)); rows.forEach(p => { p.w = W; }); return [W, h]; };
    let [W, H] = size(); if (W > 5.4) { em *= 5.4 / W; [W, H] = size(); }
    for (let k = 0; k < 17; k++) {
      const back = d + k * 9, sp = back > run - 4 ? null : spot(chain, back); if (!sp) return null; const { a, s } = sp, E = a.edge; if (E.flags & (EF.TUNNEL | EF.COVERED | EF.BRIDGE)) continue; const o = w.at(E, a.dir, s, 0); if (o.o > .6 || blocked(o) || roofed(w, a, s, E.hw + 4)) continue;
      for (let l = E.hw + .8 + W / 2; l < E.hw + 7 + W / 2; l += .6) {
        const ps = [l - W / 2, l - W * .3, l + W * .3, l + W / 2].map(q => ({ lat: q, ...w.at(E, a.dir, s, q) })); if (ps.some(p => onRoad(w, p.x, p.y, o.z, .3) || inHouse(w, p.x, p.y))) continue;
        rows.forEach(p => { p.lat = l; }); const z = w.surface(o.x, o.y, o.z, E).z;
        return { key: `${g.from}_${g.node}_${brown ? 'b' : 'p'}`, kind: 'post', theme: brown ? 'brown' : theme, edge: E.id, dir: a.dir, s, dist: 0, node: g.node, x: o.x, y: o.y, z, h: o.h, posts: ps.slice(1, 3).map(p => ({ lat: p.lat, z: Math.min(z, w.terrain(p.x, p.y)) - .2 })), panels: rows, em, under: 2.1, top: 2.1 + H, joined: true, ahead };
      }
    }
    return null;
  };
  const add = (q: Guide | null) => { if (q) out.push(q); return q; };
  if (big) {
    const d0 = split ? 32 : link ? 30 : 62; if (!add(gantry(0, d0))) add(roadside(d0, false, use.map((_, i) => panel(i, 0, 2))));
    if (!link) for (const d of [500, 1000, 2000]) if (run > d + 25) add(gantry(d, d));
    // Sights stand on a brown board of their own beside the road.
    const br = use.map((_, i) => i).filter(i => tx[i].brown.length && tx[i].lines.length + tx[i].refs.length); if (br.length) add(roadside(d0 + (link ? 28 : 85), true, br.map(i => ({ ...panel(i, 0, 1), lines: tx[i].brown.slice(0, br.length > 1 ? 2 : 3), refs: [], exit: '' }))));
  } else add(roadside(link ? 24 : 38, false, use.map((_, i) => ({ ...panel(i, 0, 2), refs: tx[i].refs.slice(0, 1) }))));
  return out;
}

/** Boards of all signs in the loaded tiles. Boards at the junction win over boards ahead of it when two would stand too close. */
export function planGuides(w: World, names: Names, avoid: readonly Spot[] = []): Guide[] {
  const groups = new Map<string, SignBoard[]>(); for (const t of w.tiles.values()) for (const s of t.signs) { const e = w.edges.get(s.from); if (!e || !w.edges.has(s.to)) continue; const k = `${s.from}_${s.node}`; (groups.get(k) ?? groups.set(k, []).get(k)!).push(s); }
  const all: Guide[] = []; for (const l of groups.values()) all.push(...planApproach(w, l, names, avoid)); return thin(all);
}
export function thin(all: Guide[]): Guide[] {
  const kept: Guide[] = [], size = (g: Guide) => g.panels.reduce((a, p) => a + p.lines.length + p.refs.length, 0), rank = (g: Guide) => g.dist + (g.theme === 'brown' ? 100 : 0); all.sort((a, b) => rank(a) - rank(b) || size(b) - size(a) || (a.key < b.key ? -1 : 1));
  for (const g of all) if (!kept.some(k => { const dx = k.x - g.x, dy = k.y - g.y; if (Math.abs(dx) > 70 || Math.abs(dy) > 70 || Math.abs(k.z - g.z) > 5 || Math.cos(k.h - g.h) < .8) return false; const along = Math.abs(dx * Math.cos(g.h) + dy * Math.sin(g.h)), side = Math.abs(dx * Math.sin(g.h) - dy * Math.cos(g.h)); return along < (g.kind === 'post' || k.kind === 'post' ? 30 : g.dist || k.dist ? 60 : 14) && side < 16; })) kept.push(g);
  return kept;
}
