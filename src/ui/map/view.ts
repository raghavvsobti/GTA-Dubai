import type { CoverageRow, Lang } from '../../game/api';
import { drawIcon, MARK_COLOUR, type MarkKind } from '../../render/funMarks';
import type { RoadGraph } from '../../core/graph';
import type { PoliceView } from '../../game/police/types';
import { drawPolice } from './police';
import { MAP, RoadTiles, type Cam } from './tiles';

export type PinKind = 'from' | 'to' | 'stop' | 'place' | 'home' | 'forsale' | 'fault' | 'car' | 'job' | 'tag' | 'gate' | 'turn' | 'mine';
export interface Pin { x: number; y: number; kind: PinKind; text?: string; heading?: number; active?: boolean; /** name under an own pin */ label?: string }
/** main = the way you take, done = the part behind you */
export interface MapLine { line: ArrayLike<number>; main: boolean; done?: boolean }
export interface Layer {
  lang: Lang; districts: CoverageRow[]; coverage: boolean; routes: MapLine[]; pins: Pin[]; gulf: string; /** what the police shows at this moment */ police?: PoliceView | null;
  statusMark: (row: CoverageRow) => string;
}
export interface Insets { l: number; t: number; r: number; b: number }
interface Label { x: number; y: number; text: string; kind: 'district' | 'road' | 'shield'; angle: number; w: number; size: number }

const FONT = "'Readex Pro Variable', Mukta, sans-serif";
/** Kinder on the eye than a jump: ease out cubic. */
const ease = (t: number) => 1 - (1 - t) ** 3;

/** Trace of a polyline in world metres, y up. */
function trace(ctx: CanvasRenderingContext2D, line: ArrayLike<number>, sx: (x: number) => number, sy: (y: number) => number) {
  ctx.beginPath(); let px = Infinity, py = Infinity;
  for (let i = 0; i < line.length; i += 2) {
    const x = sx(line[i]), y = sy(line[i + 1]);
    if (i && Math.abs(x - px) + Math.abs(y - py) < 1.5 && i < line.length - 2) continue;
    if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); px = x; py = y;
  }
}

/** Interactive map on one canvas. Owns the camera and gestures, draws only when something changed. */
export class MapEngine {
  cam: Cam = { x: 0, y: 0, k: .02, rot: 0 }; /** place in the world and pixels per metre */ onTap: ((x: number, y: number, k: number) => void) | null = null; still = false;
  private ctx: CanvasRenderingContext2D; private tiles: RoadTiles; private w = 0; private h = 0; private dpr = 1;
  private layer: Layer | null = null; private labels: Label[] = []; private labelCam: Cam | null = null; private movedAt = 0;
  private raf = 0; private pointers = new Map<number, { x: number; y: number }>(); private vel = { x: 0, y: 0, t: 0 }; private press: { x: number; y: number; t: number } | null = null;
  private zoom: { k: number; ax: number; ay: number } | null = null; private fly: { from: Cam; to: Cam; t: number; ms: number } | null = null;
  private off: (() => void)[] = [];

  constructor(private canvas: HTMLCanvasElement, private g: RoadGraph, interactive: boolean) {
    this.ctx = canvas.getContext('2d', { alpha: false })!; this.tiles = RoadTiles.of(g);
    if (interactive) this.listen();
  }
  dispose() { cancelAnimationFrame(this.raf); this.off.forEach(f => f()); }
  resize(w: number, h: number) {
    if (!w || !h) return; this.w = w; this.h = h; this.dpr = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * this.dpr); this.canvas.height = Math.round(h * this.dpr); this.labelCam = null; this.ask();
  }
  setLayer(l: Layer) { this.layer = l; this.labelCam = null; this.ask(); }

  /** Moves the camera so all points show inside the insets. */
  fit(points: ArrayLike<number>, inset: Insets, ms = 0, maxK = .5) {
    if (points.length < 2 || !this.w) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < points.length; i += 2) { x0 = Math.min(x0, points[i]); x1 = Math.max(x1, points[i]); y0 = Math.min(y0, points[i + 1]); y1 = Math.max(y1, points[i + 1]); }
    const iw = Math.max(60, this.w - inset.l - inset.r), ih = Math.max(60, this.h - inset.t - inset.b), k = Math.min(maxK, iw / Math.max(x1 - x0, 1), ih / Math.max(y1 - y0, 1));
    const to = { x: (x0 + x1) / 2 + (inset.r - inset.l) / 2 / k, y: (y0 + y1) / 2 + (inset.t - inset.b) / 2 / k, k, rot: 0 };
    if (ms && !this.still) this.fly = { from: { ...this.cam }, to, t: performance.now(), ms }; else this.cam = to;
    this.ask();
  }
  zoomBy(f: number, ax = this.w / 2, ay = this.h / 2) { this.fly = null; this.zoom = { k: this.clampK((this.zoom?.k ?? this.cam.k) * f), ax, ay }; if (this.still) this.applyZoom(1); this.ask(); }
  pan(dx: number, dy: number) { this.fly = null; this.cam.x -= dx / this.cam.k; this.cam.y += dy / this.cam.k; this.ask(); }

  private clampK = (k: number) => { const b = this.tiles.bounds; return Math.max(Math.min(this.w / (b.x1 - b.x0), this.h / (b.y1 - b.y0)) * .7, Math.min(3, k)); };
  private sx = (x: number) => (x - this.cam.x) * this.cam.k + this.w / 2;
  private sy = (y: number) => this.h / 2 - (y - this.cam.y) * this.cam.k;
  private ask() { if (!this.raf) this.raf = requestAnimationFrame(this.frame); }

  private applyZoom(f: number) {
    const z = this.zoom!, k0 = this.cam.k, k1 = k0 * (z.k / k0) ** f, dx = z.ax - this.w / 2, dy = z.ay - this.h / 2;
    this.cam.x += dx / k0 - dx / k1; this.cam.y -= dy / k0 - dy / k1; this.cam.k = k1;
    if (Math.abs(k1 / z.k - 1) < .003) this.zoom = null;
  }

  private frame = (now: number) => {
    this.raf = 0; if (!this.w || !this.layer) return;
    let moving = false; const { cam } = this;
    if (this.zoom) { this.applyZoom(.28); moving = true; }
    if (this.fly) {
      const f = this.fly, t = Math.min(1, (now - f.t) / f.ms), e = ease(t), k = f.from.k * (f.to.k / f.from.k) ** e;
      this.cam = { x: f.from.x + (f.to.x - f.from.x) * e, y: f.from.y + (f.to.y - f.from.y) * e, k, rot: 0 }; moving = true; if (t === 1) this.fly = null;
    }
    if (!this.pointers.size && Math.hypot(this.vel.x, this.vel.y) > .02) {
      this.cam.x -= this.vel.x * 16 / cam.k; this.cam.y += this.vel.y * 16 / cam.k; this.vel.x *= .93; this.vel.y *= .93; moving = true;
    }
    const b = this.tiles.bounds; this.cam.x = Math.max(b.x0, Math.min(b.x1, this.cam.x)); this.cam.y = Math.max(b.y0, Math.min(b.y1, this.cam.y));
    if (moving || this.pointers.size) this.movedAt = now;
    const done = this.tiles.draw(this.ctx, this.cam, this.w, this.h, this.dpr);
    const c = this.labelCam;
    if (!c || (now - this.movedAt > 90 && done && (c.x !== this.cam.x || c.y !== this.cam.y || c.k !== this.cam.k))) this.place();
    this.overlay();
    if (moving || !done || (c && (c.x !== this.cam.x || c.k !== this.cam.k || c.y !== this.cam.y))) this.ask();
  };

  /** Chooses labels that fit without touching each other. Runs only when the camera rests. */
  private place() {
    const { ctx, layer, cam, w, h, g } = this; if (!layer) return;
    const boxes: number[][] = [], out: Label[] = [];
    const free = (x: number, y: number, bw: number, bh: number) => { const b = [x - bw / 2, y - bh / 2, x + bw / 2, y + bh / 2]; if (b[2] < 0 || b[0] > w || b[3] < 0 || b[1] > h || boxes.some(o => o[0] < b[2] && o[2] > b[0] && o[1] < b[3] && o[3] > b[1])) return false; boxes.push(b); return true; };
    for (const p of layer.pins) boxes.push([this.sx(p.x) - 14, this.sy(p.y) - 34, this.sx(p.x) + 14, this.sy(p.y) + 8]);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const cap = layer.coverage ? 40 : 34;
    for (const d of layer.districts) {
      if (out.length >= cap) break; if (cam.k < .03 && d.km < 25) continue; if (cam.k > 1) break;
      const size = d.km > 120 && cam.k < .06 ? 13 : 12, text = layer.lang === 'ar' ? d.ar || d.d : d.d; ctx.font = `600 ${size}px ${FONT}`;
      const tw = ctx.measureText(text).width; if (free(this.sx(d.x), this.sy(d.y), tw + 26, layer.coverage ? 64 : 30)) out.push({ x: d.x, y: d.y, text, kind: 'district', angle: 0, w: tw, size });
    }
    const maxCls = cam.k < .025 ? 1 : cam.k < .08 ? 2 : cam.k < .3 ? 4 : 6, best = new Map<number, { e: number; score: number }>(), hw = w / 2 / cam.k, hh = h / 2 / cam.k;
    this.tiles.query(cam.x - hw, cam.y - hh, cam.x + hw, cam.y + hh, maxCls, e => {
      const n = g.name[e]; if (n < 0) return; const mx = (g.nx[g.a[e]] + g.nx[g.b[e]]) / 20, my = (g.ny[g.a[e]] + g.ny[g.b[e]]) / 20;
      const score = g.len[e] / 100 * cam.k - Math.hypot(mx - cam.x, my - cam.y) * cam.k * .15 - g.cls[e] * 20, b = best.get(n); if (!b || score > b.score) best.set(n, { e, score });
    });
    for (const [n, { e }] of [...best].sort((p, q) => q[1].score - p[1].score).slice(0, 80)) {
      const ax = g.nx[g.a[e]] / 10, ay = g.ny[g.a[e]] / 10, bx = g.nx[g.b[e]] / 10, by = g.ny[g.b[e]] / 10, x = (ax + bx) / 2, y = (ay + by) / 2, chord = Math.hypot(bx - ax, by - ay) * cam.k, ref = g.names[n][2];
      if (ref && ref.length < 8) { ctx.font = `700 11px ${FONT}`; const tw = ctx.measureText(ref).width; if (free(this.sx(x), this.sy(y), tw + 40, 44)) out.push({ x, y, text: ref, kind: 'shield', angle: 0, w: tw, size: 11 }); continue; }
      const text = g.roadName(e, layer.lang); if (!text) continue; ctx.font = `500 11px ${FONT}`; const tw = ctx.measureText(text).width; if (chord < tw * 1.1) continue;
      let angle = Math.atan2(ay - by, bx - ax); if (angle > Math.PI / 2) angle -= Math.PI; else if (angle < -Math.PI / 2) angle += Math.PI;
      if (free(this.sx(x), this.sy(y), Math.abs(Math.cos(angle)) * tw + 24, Math.abs(Math.sin(angle)) * tw + 24)) out.push({ x, y, text, kind: 'road', angle, w: tw, size: 11 });
    }
    this.labels = out; this.labelCam = { ...cam };
  }

  private overlay() {
    const { ctx, layer, dpr, cam } = this; if (!layer) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (cam.k < .09) { ctx.font = `300 ${Math.min(24, 13 + cam.k * 260)}px ${FONT}`; ctx.fillStyle = '#8f9197'; ctx.fillText(layer.gulf, this.sx(-15500), this.sy(1500)); }
    for (const r of [...layer.routes].sort((a, b) => +a.main - +b.main)) {
      trace(ctx, r.line, this.sx, this.sy); const w = (r.main ? 6 : r.done ? 5 : 4) * Math.max(1, Math.min(2.4, cam.k * 2.2)) /* near by it fills a lane */;
      ctx.lineWidth = w + 4; ctx.strokeStyle = MAP.casing; ctx.stroke(); ctx.lineWidth = w; ctx.strokeStyle = r.main ? MAP.route : r.done ? '#7d8088' : MAP.alt; ctx.setLineDash(r.main || r.done ? [] : [1, 8]); ctx.stroke(); ctx.setLineDash([]);
    }
    if (layer.coverage) this.rings();
    for (const l of this.labels) {
      const x = this.sx(l.x), y = this.sy(l.y); if (x < -90 || y < -30 || x > this.w + 90 || y > this.h + 30) continue;
      ctx.font = `${l.kind === 'road' ? 500 : l.kind === 'shield' ? 700 : 600} ${l.size}px ${FONT}`;
      if (l.kind === 'shield') { ctx.fillStyle = MAP.label; ctx.beginPath(); ctx.roundRect(x - l.w / 2 - 5, y - 9, l.w + 10, 18, 3); ctx.fill(); ctx.fillStyle = MAP.ground; ctx.fillText(l.text, x, y + .5); continue; }
      ctx.save(); ctx.translate(x, y + (layer.coverage && l.kind === 'district' ? 24 : 0)); ctx.rotate(l.angle); ctx.lineWidth = 4; ctx.strokeStyle = MAP.halo; ctx.strokeText(l.text, 0, 0); ctx.fillStyle = l.kind === 'road' ? '#cdcbc5' : MAP.label; ctx.fillText(l.text, 0, 0); ctx.restore();
    }
    if (layer.police) drawPolice(ctx, layer.police, this.sx, this.sy, cam.k, 1);
    for (const p of layer.pins) this.pin(p);
  }

  /** Ring length = share of mapped lanes. The mark in the middle says whether anyone checked it on the road. */
  private rings() {
    const { ctx, layer } = this, shown = new Set(this.labels.filter(l => l.kind === 'district').map(l => l.x * 1e6 + l.y));
    for (const d of layer!.districts) {
      if (!shown.has(d.x * 1e6 + d.y)) continue; const x = this.sx(d.x), y = this.sy(d.y), share = d.km_main ? (d.km_lanes ?? 0) / d.km_main : 0;
      ctx.beginPath(); ctx.arc(x, y, 14, 0, 7); ctx.fillStyle = MAP.casing; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#5b5d64'; ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, share)); ctx.strokeStyle = MAP.route; ctx.stroke();
      ctx.font = `700 12px ${FONT}`; ctx.fillStyle = MAP.label; ctx.fillText(layer!.statusMark(d), x, y + 1);
    }
  }

  private pin(p: Pin) {
    const { ctx } = this, x = this.sx(p.x), y = this.sy(p.y); if (x < -40 || y < -40 || x > this.w + 40 || y > this.h + 60) return;
    ctx.save(); ctx.translate(x, y);
    if (p.kind === 'job') {
      // A thing to do in Explore Dubai: the round sign of the street, text = its kind.
      const k = p.text as MarkKind; ctx.beginPath(); ctx.arc(0, 0, 11, 0, 7); ctx.fillStyle = MARK_COLOUR[k]; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fbfaf4'; ctx.stroke(); ctx.scale(.2, .2); ctx.translate(-50, -50); drawIcon(ctx, k);
    } else if (p.kind === 'tag' || p.kind === 'gate') {
      // A small plate: the time of another route, or a toll gate.
      ctx.font = `700 ${p.kind === 'tag' ? 13 : 11}px ${FONT}`; const w = ctx.measureText(p.text ?? '').width + 14, h = p.kind === 'tag' ? 24 : 18; ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 5); ctx.lineWidth = 3; ctx.strokeStyle = MAP.casing; ctx.stroke(); ctx.fillStyle = p.kind === 'tag' ? '#f4f6f1' : '#1f6f8b'; ctx.fill(); ctx.fillStyle = p.kind === 'tag' ? MAP.ground : '#fff'; ctx.fillText(p.text ?? '', 0, .5);
    } else if (p.kind === 'turn') {
      ctx.beginPath(); ctx.arc(0, 0, p.active ? 9 : 4, 0, 7); ctx.lineWidth = p.active ? 7 : 3; ctx.strokeStyle = MAP.casing; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fill(); if (p.active) { ctx.lineWidth = 3; ctx.strokeStyle = MAP.route; ctx.stroke(); }
    } else if (p.kind === 'car') {
      ctx.rotate(-(p.heading ?? 0) + Math.PI / 2); ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(9, 10); ctx.lineTo(0, 5); ctx.lineTo(-9, 10); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.lineWidth = 5; ctx.strokeStyle = MAP.casing; ctx.stroke(); ctx.fill();
    } else if (p.kind === 'from') {
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, 7); ctx.lineWidth = 9; ctx.strokeStyle = MAP.casing; ctx.stroke(); ctx.lineWidth = 5; ctx.strokeStyle = '#fff'; ctx.stroke();
    } else {
      const s = p.active || p.kind === 'to' ? 1.15 : .9, fill = p.kind === 'fault' ? '#d63c2f' : p.kind === 'to' || p.active ? MAP.route : '#f4f6f1';
      ctx.scale(s, s); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-6, -9); ctx.lineTo(-13, -9); ctx.lineTo(-13, -33); ctx.lineTo(13, -33); ctx.lineTo(13, -9); ctx.lineTo(6, -9); ctx.closePath();
      ctx.lineWidth = 4; ctx.strokeStyle = MAP.casing; ctx.stroke(); ctx.lineWidth = 2; ctx.strokeStyle = fill; ctx.stroke(); ctx.fillStyle = fill; ctx.fill();
      ctx.fillStyle = p.kind === 'fault' ? '#fff' : MAP.ground; ctx.strokeStyle = ctx.fillStyle;
      if (p.kind === 'mine') {
        ctx.lineWidth = 2.2; ctx.beginPath();
        if (p.text === 'home') { ctx.moveTo(-8, -20); ctx.lineTo(0, -28); ctx.lineTo(8, -20); ctx.moveTo(-5.5, -21); ctx.lineTo(-5.5, -14); ctx.lineTo(5.5, -14); ctx.lineTo(5.5, -21); ctx.stroke(); }
        else if (p.text === 'work') { ctx.rect(-7.5, -24, 15, 10); ctx.moveTo(-3, -24); ctx.lineTo(-3, -27.5); ctx.lineTo(3, -27.5); ctx.lineTo(3, -24); ctx.stroke(); }
        else if (p.text === 'friend') { ctx.arc(0, -24.5, 3.6, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(0, -13, 7, Math.PI, 0); ctx.fill(); }
        else { for (let i = 0; i < 10; i++) { const r = i % 2 ? 3.6 : 8, a = i * Math.PI / 5 - Math.PI / 2; ctx.lineTo(Math.cos(a) * r, -20.5 + Math.sin(a) * r); } ctx.closePath(); ctx.fill(); }
        if (p.label && (this.cam.k > .02 || p.active)) { ctx.font = `600 13px ${FONT}`; const t = p.label.length > 24 ? p.label.slice(0, 23) + '…' : p.label; const w = ctx.measureText(t).width + 14; ctx.beginPath(); ctx.roundRect(-w / 2, 3, w, 20, 4); ctx.fillStyle = MAP.casing; ctx.fill(); ctx.fillStyle = MAP.label; ctx.fillText(t, 0, 13.5); }
      } else if (p.kind === 'home' || p.kind === 'forsale') { ctx.beginPath(); ctx.moveTo(-8, -20); ctx.lineTo(0, -28); ctx.lineTo(8, -20); ctx.moveTo(-5.5, -21); ctx.lineTo(-5.5, -14); ctx.lineTo(5.5, -14); ctx.lineTo(5.5, -21); ctx.lineWidth = 2.2; ctx.stroke(); if (p.kind === 'home') { ctx.fillRect(-2.5, -20, 5, 6); } }
      else if (p.text) { ctx.font = `700 14px ${FONT}`; ctx.fillText(p.text, 0, -20.5); } else { ctx.beginPath(); ctx.arc(0, -21, 5, 0, 7); ctx.fill(); }
    }
    ctx.restore();
  }

  private listen() {
    const el = this.canvas, on = <K extends keyof HTMLElementEventMap>(type: K, f: (e: HTMLElementEventMap[K]) => void) => { el.addEventListener(type, f, { passive: false }); this.off.push(() => el.removeEventListener(type, f)); };
    const at = (e: MouseEvent) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    on('pointerdown', e => {
      el.setPointerCapture(e.pointerId); const p = at(e); this.pointers.set(e.pointerId, p); this.fly = this.zoom = null; this.vel = { x: 0, y: 0, t: performance.now() };
      this.press = this.pointers.size === 1 ? { ...p, t: performance.now() } : null;
    });
    on('pointermove', e => {
      const prev = this.pointers.get(e.pointerId); if (!prev) return; const p = at(e), others = [...this.pointers.entries()].filter(([id]) => id !== e.pointerId).map(([, v]) => v);
      if (this.press && Math.hypot(p.x - this.press.x, p.y - this.press.y) > 7) this.press = null;
      if (others.length) {
        const o = others[0], d0 = Math.hypot(prev.x - o.x, prev.y - o.y), d1 = Math.hypot(p.x - o.x, p.y - o.y); this.pan((p.x - prev.x) / 2, (p.y - prev.y) / 2);
        if (d0 > 5) { this.zoom = { k: this.clampK(this.cam.k * d1 / d0), ax: (p.x + o.x) / 2, ay: (p.y + o.y) / 2 }; this.applyZoom(1); }
      } else if (!this.press) {
        const now = performance.now(), dt = Math.max(1, now - this.vel.t); this.pan(p.x - prev.x, p.y - prev.y);
        this.vel = { x: this.vel.x * .6 + (p.x - prev.x) / dt * .4, y: this.vel.y * .6 + (p.y - prev.y) / dt * .4, t: now };
      }
      if (!this.press) this.pointers.set(e.pointerId, p);
    });
    const up = (e: PointerEvent) => {
      if (!this.pointers.delete(e.pointerId)) return; const s = this.press; this.press = null;
      if (performance.now() - this.vel.t > 60) this.vel.x = this.vel.y = 0;
      if (s && e.type === 'pointerup' && performance.now() - s.t < 500) this.onTap?.((s.x - this.w / 2) / this.cam.k + this.cam.x, this.cam.y - (s.y - this.h / 2) / this.cam.k, this.cam.k);
      this.ask();
    };
    on('pointerup', up); on('pointercancel', up);
    on('wheel', e => { e.preventDefault(); const p = at(e); this.zoomBy(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0022)), p.x, p.y); });
    on('keydown', e => {
      const step: Record<string, [number, number]> = { ArrowLeft: [80, 0], ArrowRight: [-80, 0], ArrowUp: [0, 80], ArrowDown: [0, -80] };
      if (step[e.key]) this.pan(...step[e.key]); else if (e.key === '+' || e.key === '=') this.zoomBy(1.6); else if (e.key === '-') this.zoomBy(1 / 1.6); else if (e.key === 'Enter') this.onTap?.(this.cam.x, this.cam.y, this.cam.k); else return;
      e.preventDefault(); e.stopPropagation();
    });
  }
}
