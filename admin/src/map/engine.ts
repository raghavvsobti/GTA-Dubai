import type { RoadGraph } from '../../../src/core/graph';
import { CF, EF, type Edge, type Tile } from '../../../src/core/types';
import { World } from '../../../src/core/world';
import { arrowPath } from '../arrows';
import { coverage, graph, names, pointAt, tile, type Coverage } from '../world';

export type Overlay = 'plain' | 'lanes' | 'speed' | 'elevation' | 'district';
export interface Mark { id: string; x: number; y: number; colour: string; shape: 'square' | 'circle'; label: string }
export const COLOURS = { mapped: '#1f6f8b', inferred: '#d9822b', select: '#c2255c', target: '#6741d9', draft: '#d9822b', approved: '#1f6f8b', rejected: '#868e96', published: '#2b8a3e', report: '#c2255c' };
const GROUND = ['#c9dbe3', '#dbe5d2', '#efe9db', '#e8e8e5', '#eeedea', '#e6e4e4', '#e3e5e9', '#cfdfc9', '#dde3c8', '#e6dccb', '#dfd9d0', '#e2e3e6', '#dfe4d3', '#d2e2c5'];
const ROAD = ['#f3c37a', '#f5cd8c', '#f8dba6', '#fbe8c4', '#ffffff', '#ffffff', '#ffffff', '#ffffff', '#f6f6f4', '#e9e2d3'];
/** Below this scale (pixels per metre) the map draws the routing graph. Above it, it draws full tiles. */
export const TILE_SCALE = .28;
const MAX_TILES = 90, BIN = 2000;
const overlayBit = (o: Overlay) => o === 'lanes' ? CF.LANES : o === 'speed' ? CF.SPEED : CF.ELEV;

interface Group { lev: number; cls: number; hw: number; inferred: number; path: Path2D }
interface Drawn { t: Tile; ground: [string, Path2D][]; water: Path2D; pave: Path2D; medians: Path2D; joints: Path2D; buildings: Path2D; roads: Group[]; lines: Path2D | null; centre: Path2D | null; arrows: { x: number; y: number; a: number; p: Path2D }[] | null }

const ring = (p: Path2D, r: Float32Array) => { for (let i = 0; i < r.length; i += 2) i ? p.lineTo(r[i], r[i + 1]) : p.moveTo(r[0], r[1]); p.closePath(); };
const polys = (l: Float32Array[][]) => { const p = new Path2D(); for (const g of l) for (const r of g) ring(p, r); return p; };

function prepare(t: Tile): Drawn {
  const m = new Map<string, Group>();
  for (const e of t.edges) {
    const k = `${e.lev}|${e.cls}|${e.hw.toFixed(1)}|${e.cf & 19}`; let g = m.get(k);
    if (!g) m.set(k, g = { lev: e.lev, cls: e.cls, hw: e.hw, inferred: e.cf, path: new Path2D() });
    for (let i = 0; i < e.x.length; i++) i ? g.path.lineTo(e.x[i] - t.ox, e.y[i] - t.oy) : g.path.moveTo(e.x[0] - t.ox, e.y[0] - t.oy);
  }
  const water = new Path2D(); for (const w of t.water) for (const r of w.rings) ring(water, r);
  return {
    t, ground: t.ground.map(g => { const p = new Path2D(); for (const r of g.rings) ring(p, r); return [GROUND[g.k] ?? GROUND[3], p]; }), water,
    pave: polys(t.sidewalks), medians: polys(t.medians), joints: polys(t.fillets), buildings: polys(t.buildings.map(b => b.rings)), roads: [...m.values()], lines: null, centre: null, arrows: null,
  };
}
/** Line parallel to the edge, d metres to the right of a to b, without the junction areas. */
function offset(p: Path2D, e: Edge, ox: number, oy: number, d: number) {
  const s0 = e.trimA, s1 = e.len - e.trimB; if (s1 - s0 < 2) return;
  const n = e.x.length; let open = false;
  const put = (s: number) => {
    let i = 1; while (i < n - 1 && e.s[i] < s) i++;
    const [x, y] = pointAt(e, s), dx = e.x[i] - e.x[i - 1], dy = e.y[i] - e.y[i - 1], l = Math.hypot(dx, dy) || 1, X = x + dy / l * d - ox, Y = y - dx / l * d - oy;
    if (open) p.lineTo(X, Y); else { p.moveTo(X, Y); open = true; }
  };
  put(s0); for (let i = 1; i < n - 1; i++) if (e.s[i] > s0 && e.s[i] < s1) put(e.s[i]); put(s1);
}
function paint(d: Drawn) {
  d.lines = new Path2D(); d.centre = new Path2D(); d.arrows = [];
  const { ox, oy } = d.t;
  for (const e of d.t.edges) {
    const n = e.lf + e.lb, left = -n * e.lw / 2; if (e.cls > 7) continue;
    for (let i = 1; i < n; i++) offset(i === e.lb ? d.centre : d.lines, e, ox, oy, left + i * e.lw);
    for (const [turns, back] of [[e.turnF, false], [e.turnB, true]] as const) {
      const k = back ? e.lb : e.lf; if (!turns || turns.length !== k) continue;
      const s = back ? e.trimA + 7 : e.len - e.trimB - 7; if (s < 1 || s > e.len - 1) continue;
      let i = 1; while (i < e.x.length - 1 && e.s[i] < s) i++;
      const a = Math.atan2(e.y[i] - e.y[i - 1], e.x[i] - e.x[i - 1]), [x, y] = pointAt(e, s);
      turns.forEach((t, j) => {
        const path = arrowPath(t); if (!path) return;
        const lat = back ? left + (e.lb - 1 - j + .5) * e.lw : left + (e.lb + j + .5) * e.lw;
        d.arrows!.push({ x: x + Math.sin(a) * lat - ox, y: y - Math.cos(a) * lat - oy, a: a + (back ? Math.PI : 0), p: new Path2D(path) });
      });
    }
  }
}

export class MapView {
  readonly world = new World();
  cx = 0; cy = 0; scale = 1; overlay: Overlay = 'plain'; marks: Mark[] = []; pin: [number, number] | null = null;
  selected: Edge | null = null; target: Edge | null = null;
  graph: RoadGraph | null = null; graphMissing = false;
  onClick: (x: number, y: number, hits: Edge[], mark: Mark | null) => void = () => {};
  onChange: () => void = () => {};
  onTile: () => void = () => {};
  private g: CanvasRenderingContext2D; private w = 1; private h = 1; private dpr = 1; private drawn = new Map<string, Drawn>(); private wait = new Set<string>(); private missing = new Set<string>(); private used = new Map<string, number>();
  private bins = new Map<number, number[]>(); private cover: Coverage[] = []; private nameList: [string, string, string][] = [];
  private raf = 0; private cost = 0; private moving = 0; private snap = document.createElement('canvas'); private at = { cx: 0, cy: 0, scale: 0 }; private ro: ResizeObserver; private dead = false; private keyboard = false;

  constructor(private canvas: HTMLCanvasElement, o: { x?: number; y?: number; scale?: number } = {}) {
    this.g = canvas.getContext('2d')!; this.cx = o.x ?? 0; this.cy = o.y ?? 0; this.scale = o.scale ?? 1;
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(canvas); this.resize(); this.bind();
    void names().then(n => { this.nameList = n; this.redraw(); }).catch(() => {});
    if (this.scale < TILE_SCALE) this.needGraph();
  }
  destroy() { this.dead = true; this.ro.disconnect(); cancelAnimationFrame(this.raf); clearTimeout(this.moving); }

  private asked = false;
  private needGraph() {
    if (this.asked) return; this.asked = true;
    void graph().then(g => {
      if (this.dead) return; this.graph = g;
      for (let e = 0; e < g.m; e++) { const k = this.bin(Math.floor(g.nx[g.a[e]] / 10 / BIN), Math.floor(g.ny[g.a[e]] / 10 / BIN)); (this.bins.get(k) ?? this.bins.set(k, []).get(k)!).push(e); }
      this.redraw(); this.onChange();
    }).catch(() => { this.graphMissing = true; this.redraw(); this.onChange(); });
    void coverage().then(c => { this.cover = c; this.redraw(); }).catch(() => {});
  }
  private bin = (i: number, j: number) => (i + 512) * 1024 + j + 512;
  get loading() { return this.wait.size > 0 || this.asked && !this.graph && !this.graphMissing; }
  name(i: number): [string, string, string] | null { return i >= 0 ? this.nameList[i] ?? null : null; }
  label = (e: Edge) => { const n = this.name(e.name); return n ? n[0] || n[2] || n[1] : ''; };

  toScreen(x: number, y: number): [number, number] { return [(x - this.cx) * this.scale + this.w / 2, this.h / 2 - (y - this.cy) * this.scale]; }
  toWorld(px: number, py: number): [number, number] { return [(px - this.w / 2) / this.scale + this.cx, (this.h / 2 - py) / this.scale + this.cy]; }
  go(x: number, y: number, scale = this.scale) { this.cx = x; this.cy = y; this.scale = Math.max(.004, Math.min(24, scale)); this.changed(); }
  zoom(f: number, px = this.w / 2, py = this.h / 2) { const [x, y] = this.toWorld(px, py), s = Math.max(.004, Math.min(24, this.scale * f)); this.cx = x - (px - this.w / 2) / s; this.cy = y + (py - this.h / 2) / s; this.scale = s; this.changed(); }
  private changed() { this.redraw(true); this.onChange(); }

  /** Roads under a point, the closest centreline first. Stacked roads all appear. */
  hits(x: number, y: number): Edge[] {
    const tol = 6 / this.scale;
    return this.world.edgesNear(x, y).map(e => ({ e, p: this.world.project(e, x, y) })).filter(({ e, p }) => p.d <= e.hw + tol).sort((a, b) => (a.p.d / a.e.hw) - (b.p.d / b.e.hw)).map(h => h.e);
  }
  private click(px: number, py: number) {
    const [x, y] = this.toWorld(px, py), mark = this.marks.find(m => { const [a, b] = this.toScreen(m.x, m.y); return Math.hypot(a - px, b - py) < 11; }) ?? null;
    this.onClick(x, y, this.scale >= TILE_SCALE ? this.hits(x, y) : [], mark);
  }

  private bind() {
    const c = this.canvas, ptr = new Map<number, [number, number]>(); let moved = 0, pinch = 0;
    const at = (e: PointerEvent | WheelEvent | MouseEvent): [number, number] => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    c.addEventListener('pointerdown', e => { if (e.button) return; c.setPointerCapture(e.pointerId); ptr.set(e.pointerId, at(e)); moved = 0; pinch = 0; this.keyboard = false; });
    c.addEventListener('pointermove', e => {
      const p = ptr.get(e.pointerId); if (!p) return; const q = at(e), dx = q[0] - p[0], dy = q[1] - p[1]; moved += Math.abs(dx) + Math.abs(dy); if (moved < 4) return;
      ptr.set(e.pointerId, q); const n = ptr.size; this.cx -= dx / this.scale / n; this.cy += dy / this.scale / n;
      if (n === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) this.zoom(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d; }
      this.changed();
    });
    const up = (e: PointerEvent) => { const p = ptr.get(e.pointerId); if (!p) return; ptr.delete(e.pointerId); pinch = 0; if (e.type === 'pointerup' && moved < 4 && !ptr.size) this.click(...p); };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('dblclick', e => this.zoom(2.5, ...at(e)));
    c.addEventListener('wheel', e => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0016)), ...at(e)); }, { passive: false });
    c.addEventListener('keydown', e => {
      const d = (e.shiftKey ? 240 : 60) / this.scale, k = e.key; let used = true;
      if (k === 'ArrowLeft') this.cx -= d; else if (k === 'ArrowRight') this.cx += d; else if (k === 'ArrowUp') this.cy += d; else if (k === 'ArrowDown') this.cy -= d;
      else if (k === '+' || k === '=') this.zoom(1.4); else if (k === '-') this.zoom(1 / 1.4); else if (k === 'Enter') this.click(this.w / 2, this.h / 2); else used = false;
      if (used) { e.preventDefault(); this.keyboard = true; this.changed(); }
    });
    c.addEventListener('blur', () => { this.keyboard = false; this.redraw(); });
  }
  private resize() {
    const r = this.canvas.getBoundingClientRect(); this.dpr = Math.min(2, devicePixelRatio || 1); this.w = Math.max(1, r.width); this.h = Math.max(1, r.height);
    this.canvas.width = Math.round(this.w * this.dpr); this.canvas.height = Math.round(this.h * this.dpr); this.at.scale = 0; this.redraw();
  }

  redraw(gesture = false) {
    if (gesture) { clearTimeout(this.moving); this.moving = window.setTimeout(() => { this.moving = 0; this.redraw(); }, 140); }
    if (this.raf || this.dead) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0; const g = this.g;
      // Slow scenes slide the last picture while the user moves the map, then draw once at rest.
      if (this.moving && this.cost > 22 && this.at.scale) {
        const k = this.scale / this.at.scale, [x, y] = this.toScreen(this.at.cx, this.at.cy);
        g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.fillStyle = '#f1eee8'; g.fillRect(0, 0, this.w, this.h); g.drawImage(this.snap, x - this.w / 2 * k, y - this.h / 2 * k, this.w * k, this.h * k); this.top(); return;
      }
      const t = performance.now(); g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.fillStyle = '#f1eee8'; g.fillRect(0, 0, this.w, this.h);
      if (this.scale >= TILE_SCALE) this.tiles(); else { this.needGraph(); this.lines(); }
      this.cost = performance.now() - t;
      this.snap.width = this.canvas.width; this.snap.height = this.canvas.height; this.snap.getContext('2d')!.drawImage(this.canvas, 0, 0); this.at = { cx: this.cx, cy: this.cy, scale: this.scale };
      this.top();
    });
  }

  private lines() {
    const G = this.graph, g = this.g, s = this.scale; if (!G) return;
    const max = s < .009 ? 1 : s < .02 ? 2 : s < .045 ? 3 : s < .09 ? 5 : 8, coarse = s < .03, plain = this.overlay === 'plain' || this.overlay === 'district', bit = overlayBit(this.overlay);
    const [x0, y1] = this.toWorld(0, 0), [x1, y0] = this.toWorld(this.w, this.h), paths = new Map<number, Path2D>(), X = this.w / 2 - this.cx * s, Y = this.h / 2 + this.cy * s;
    for (let i = Math.floor(x0 / BIN) - 1; i <= Math.floor(x1 / BIN) + 1; i++) for (let j = Math.floor(y0 / BIN) - 1; j <= Math.floor(y1 / BIN) + 1; j++) for (const e of this.bins.get(this.bin(i, j)) ?? []) {
      const c = G.cls[e]; if (c > max) continue;
      const k = c * 2 + (!plain && G.cf[e] & bit ? 1 : 0); let p = paths.get(k); if (!p) paths.set(k, p = new Path2D());
      let x = G.nx[G.a[e]], y = G.ny[G.a[e]]; p.moveTo(x / 10 * s + X, Y - y / 10 * s);
      for (let q = G.go[e]; q < G.go[e + 1]; q++) { x += G.gd[q * 2]; y += G.gd[q * 2 + 1]; if (!coarse || q === G.go[e + 1] - 1) p.lineTo(x / 10 * s + X, Y - y / 10 * s); }
    }
    g.lineCap = 'round'; g.lineJoin = 'round';
    const width = (c: number) => Math.max(c < 2 ? 1.6 : c < 4 ? 1.1 : .7, [22, 18, 14, 11, 8, 6, 5, 6, 4, 4][c] * s);
    const keys = [...paths.keys()].sort((a, b) => (b >> 1) - (a >> 1) || a - b);
    for (const k of keys) { g.strokeStyle = plain ? ['#c4822a', '#cc9142', '#a49a88', '#aaa396', '#b8b2a7', '#c6c1b8', '#c6c1b8', '#c6c1b8', '#d3cfc7', '#d8d1c0'][k >> 1] : k & 1 ? COLOURS.inferred : COLOURS.mapped; g.lineWidth = width(k >> 1); g.stroke(paths.get(k)!); }
    if (this.overlay === 'district') this.districts();
  }
  private districts() {
    const g = this.g, taken: [number, number, number][] = []; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '500 12px system-ui, sans-serif';
    for (const c of [...this.cover].filter(q => q.km_main).sort((a, b) => b.km - a.km)) {
      const [x, y] = this.toScreen(c.x, c.y); if (x < -50 || y < -50 || x > this.w + 50 || y > this.h + 50) continue;
      const share = (c.km_lanes ?? 0) / c.km_main!, text = `${c.d}  ${Math.round(share * 100)}%`, w = g.measureText(text).width / 2 + 7; if (taken.some(t => Math.abs(t[0] - x) < t[2] + w + 4 && Math.abs(t[1] - y) < 24)) continue;
      taken.push([x, y, w]); g.fillStyle = '#fffffff2'; g.fillRect(x - w, y - 10, w * 2, 20); g.fillStyle = COLOURS.inferred; g.fillRect(x - w, y + 8, w * 2, 3); g.fillStyle = COLOURS.mapped; g.fillRect(x - w, y + 8, w * 2 * share, 3); g.fillStyle = '#1c2b33'; g.fillText(text, x, y - 1);
    }
  }

  private load(key: string) {
    this.wait.add(key);
    void tile(key).then(t => {
      this.wait.delete(key); if (this.dead) return;
      if (t) { this.world.add(t); this.drawn.set(key, prepare(t)); this.trim(); this.onTile(); } else this.missing.add(key);
      this.redraw(); this.onChange();
    });
  }
  private trim() {
    if (this.drawn.size <= MAX_TILES) return;
    for (const [k] of [...this.used].sort((a, b) => a[1] - b[1])) { if (this.drawn.size <= MAX_TILES - 15) break; if (this.selected?.tile === k || this.target?.tile === k) continue; this.drawn.delete(k); this.world.remove(k); this.used.delete(k); }
  }
  private tiles() {
    const g = this.g, s = this.scale, [x0, y1] = this.toWorld(0, 0), [x1, y0] = this.toWorld(this.w, this.h), seen: Drawn[] = [], now = performance.now(); let gaps = 0;
    for (let i = Math.floor(x0 / 1000); i <= Math.floor(x1 / 1000); i++) for (let j = Math.floor(y0 / 1000); j <= Math.floor(y1 / 1000); j++) {
      const k = `${i}_${j}`, d = this.drawn.get(k); if (d) { seen.push(d); this.used.set(k, now); } else if (this.missing.has(k)) gaps++; else if (!this.wait.has(k) && this.wait.size < 48) this.load(k);
    }
    const local = (d: Drawn) => { const [a, b] = this.toScreen(d.t.ox, d.t.oy), z = this.dpr; g.setTransform(s * z, 0, 0, -s * z, a * z, b * z); };
    for (const d of seen) { local(d); for (const [c, p] of d.ground) { g.fillStyle = c; g.fill(p, 'evenodd'); } g.fillStyle = GROUND[0]; g.fill(d.water, 'evenodd'); g.fillStyle = '#e4e2de'; g.fill(d.pave, 'evenodd'); }
    for (const d of seen) { local(d); g.fillStyle = '#d9d5ce'; g.strokeStyle = '#bdb8ae'; g.lineWidth = .8 / s; g.fill(d.buildings, 'evenodd'); if (s > .6) g.stroke(d.buildings); }
    const plain = this.overlay === 'plain' || this.overlay === 'district', bit = overlayBit(this.overlay), levels = [...new Set(seen.flatMap(d => d.roads.map(r => r.lev)))].sort((a, b) => a - b);
    g.lineJoin = 'round';
    for (const lev of levels) {
      g.lineCap = 'butt';
      for (const d of seen) { local(d); g.strokeStyle = lev > 0 ? '#6f7a80' : '#b3aca0'; if (lev < 0) g.setLineDash([4, 3]); for (const r of d.roads) if (r.lev === lev) { g.lineWidth = r.hw * 2 + (lev > 0 ? 2.6 : 1.8) / s; g.stroke(r.path); } g.setLineDash([]); }
      if (!lev) for (const d of seen) { local(d); g.fillStyle = '#fdfcfa'; g.fill(d.joints, 'evenodd'); }
      g.lineCap = 'round';
      for (let c = 9; c >= 0; c--) for (const d of seen) for (const r of d.roads) if (r.lev === lev && r.cls === c) { local(d); g.globalAlpha = lev < 0 ? .55 : 1; g.strokeStyle = plain ? ROAD[c] : r.inferred & bit ? '#eeb47c' : '#8fbccb'; g.lineWidth = r.hw * 2; g.stroke(r.path); }
      g.globalAlpha = 1;
    }
    for (const d of seen) { local(d); g.fillStyle = '#d6dccb'; g.fill(d.medians, 'evenodd'); }
    if (s > 2) for (const d of seen) {
      if (!d.lines) paint(d); local(d); g.lineCap = 'butt'; g.lineWidth = Math.max(.14, .8 / s);
      g.strokeStyle = '#7d8387'; g.setLineDash([3, 5]); g.stroke(d.lines!); g.setLineDash([]); g.strokeStyle = '#a56a12'; g.stroke(d.centre!);
      if (s > 3.5) for (const a of d.arrows!) { g.save(); g.translate(a.x, a.y); g.rotate(a.a - Math.PI / 2); g.scale(1.5, -2.4); g.strokeStyle = '#39444a'; g.lineWidth = .13; g.lineCap = 'round'; g.stroke(a.p); g.restore(); }
    }
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (s > .7) for (const d of seen) this.furniture(d.t);
    if (s > .9) this.roadNames(seen, x0, y0, x1, y1);
    if (!seen.length && gaps && !this.wait.size) { g.fillStyle = '#4a5a63'; g.font = '14px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('No map tiles here', this.w / 2, this.h / 2); }
  }
  private furniture(t: Tile) {
    const g = this.g, w = this.world, dot = (x: number, y: number, r: number, fill: string) => { const [a, b] = this.toScreen(x, y); if (a < -9 || b < -9 || a > this.w + 9 || b > this.h + 9) return; g.beginPath(); g.arc(a, b, r, 0, 7); g.fillStyle = fill; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1; g.stroke(); };
    for (const c of t.signals) for (const a of c.ap) { const e = w.edges.get(a.edge); if (!e) continue; const half = a.dir === 1 ? e.lf : e.lb, left = a.dir === 1 ? -(e.lf + e.lb) / 2 + e.lb : -(e.lf + e.lb) / 2 + e.lf, p = w.at(e, a.dir, a.s, left * e.lw), q = w.at(e, a.dir, a.s, (left + half) * e.lw), [x, y] = this.toScreen(p.x, p.y), [u, v] = this.toScreen(q.x, q.y); g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.strokeStyle = '#c92a2a'; g.lineWidth = Math.max(2, .5 * this.scale); g.stroke(); }
    if (this.scale > 1.2) { for (const c of t.signals) dot(c.x, c.y, 4.5, '#c92a2a'); for (const c of t.crossings) { const e = w.edges.get(c.edge); if (e) dot(...pointAt(e, c.s), 2.6, '#5c6b73'); } }
    for (const q of t.stops) { const e = w.edges.get(q.edge); if (e) dot(...pointAt(e, q.s), 4, q.kind === 'stop' ? '#a61e4d' : '#e67700'); }
    for (const q of t.posts ?? []) { const [x, y] = this.toScreen(q.x, q.y); g.fillStyle = '#5f3dc4'; g.fillRect(x - 4, y - 4, 8, 8); g.strokeStyle = '#fff'; g.lineWidth = 1; g.strokeRect(x - 4, y - 4, 8, 8); if (q.text && this.scale > 1.2) { g.font = '600 11px system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#5f3dc4'; g.fillText(q.text, x + 7, y); } }
    for (const q of t.signs) { const e = w.edges.get(q.to); if (!e) continue; const [x, y] = this.toScreen(...pointAt(e, Math.min(6, e.len / 2))); g.fillStyle = '#1b6b3a'; g.fillRect(x - 5, y - 3.5, 10, 7); g.strokeStyle = '#fff'; g.lineWidth = 1; g.strokeRect(x - 5, y - 3.5, 10, 7); }
  }
  private roadNames(seen: Drawn[], x0: number, y0: number, x1: number, y1: number) {
    const g = this.g, put: [string, number, number][] = []; g.font = '500 11.5px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3; g.lineJoin = 'round'; let n = 0;
    for (const d of seen) for (const e of d.t.edges) {
      if (e.name < 0 || e.cls > 8 || e.len * this.scale < 90 || n > 70) continue; const [wx, wy] = pointAt(e, e.len / 2); if (wx < x0 || wx > x1 || wy < y0 || wy > y1) continue;
      const text = this.label(e), w = g.measureText(text).width; if (!text || w > e.len * this.scale * .95) continue; const [x, y] = this.toScreen(wx, wy);
      if (put.some(p => Math.hypot(p[1] - x, p[2] - y) < (p[0] === text ? 260 : 70))) continue; put.push([text, x, y]); n++;
      const [ax, ay] = pointAt(e, e.len * .42), [bx, by] = pointAt(e, e.len * .58); let a = -Math.atan2(by - ay, bx - ax); if (a > Math.PI / 2) a -= Math.PI; else if (a < -Math.PI / 2) a += Math.PI;
      g.save(); g.translate(x, y); g.rotate(a); g.strokeStyle = '#ffffffe6'; g.strokeText(text, 0, 0); g.fillStyle = '#33424a'; g.fillText(text, 0, 0); g.restore();
    }
  }
  private outline(e: Edge, colour: string) {
    const g = this.g; g.beginPath(); for (let i = 0; i < e.x.length; i++) { const [x, y] = this.toScreen(e.x[i], e.y[i]); i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.lineCap = 'butt'; g.lineJoin = 'round'; g.strokeStyle = colour; g.globalAlpha = .22; g.lineWidth = Math.max(6, e.hw * 2 * this.scale); g.stroke(); g.globalAlpha = 1; g.lineWidth = 2.5; g.stroke();
    for (const [i, name] of [[0, 'A'], [e.x.length - 1, 'B']] as const) { const [x, y] = this.toScreen(e.x[i], e.y[i]); g.beginPath(); g.arc(x, y, 8, 0, 7); g.fillStyle = colour; g.fill(); g.fillStyle = '#fff'; g.font = '600 10px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, x, y + .5); }
  }
  private top() {
    const g = this.g; g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.selected) this.outline(this.selected, COLOURS.select); if (this.target) this.outline(this.target, COLOURS.target);
    for (const m of this.marks) { const [x, y] = this.toScreen(m.x, m.y); if (x < -9 || y < -9 || x > this.w + 9 || y > this.h + 9) continue; g.fillStyle = m.colour; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); m.shape === 'square' ? g.rect(x - 6, y - 6, 12, 12) : g.arc(x, y, 6.5, 0, 7); g.fill(); g.stroke(); if (this.scale > 1 && m.label) { g.font = '500 11px system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeText(m.label, x + 11, y); g.fillStyle = '#1c2b33'; g.fillText(m.label, x + 11, y); } }
    if (this.pin) { const [x, y] = this.toScreen(...this.pin); g.beginPath(); g.moveTo(x, y); g.lineTo(x - 7, y - 14); g.arc(x, y - 16, 7.5, Math.PI * .9, Math.PI * 2.1); g.closePath(); g.fillStyle = COLOURS.target; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); }
    if (this.keyboard) { const x = this.w / 2, y = this.h / 2; g.strokeStyle = '#1c2b33'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - 12, y); g.lineTo(x + 12, y); g.moveTo(x, y - 12); g.lineTo(x, y + 12); g.stroke(); }
    // Scale bar
    const want = 110 / this.scale, p = 10 ** Math.floor(Math.log10(want)), m = [5, 2, 1].find(k => k * p <= want)! * p, L = m * this.scale, y = this.h - 14, x = 12;
    g.fillStyle = '#ffffffd9'; g.fillRect(x - 6, y - 18, L + 12, 25); g.strokeStyle = '#33424a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y - 4); g.lineTo(x, y); g.lineTo(x + L, y); g.lineTo(x + L, y - 4); g.stroke(); g.fillStyle = '#33424a'; g.font = '11px system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(m >= 1000 ? `${m / 1000} km` : `${m} m`, x + 3, y - 5);
  }
}
export const isOneway = (e: Edge) => (e.flags & EF.ONEWAY) !== 0;
