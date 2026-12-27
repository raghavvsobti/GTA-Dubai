/** The live screen in the middle of the dashboard, seen from the driver's seat: the map of this drive, the next turn, the radio and the trip. It shows only what the game knows: without a route there is no instruction. */
import * as THREE from 'three';
import type { ManeuverKind } from '../core/guidance';
import type { RoadGraph } from '../core/graph';
import type { Hud, Lang } from '../game/api';
import { STATION_NAME } from '../game/play/stations';
import { formatter, nearly } from '../ui/format';
import { dict, t } from '../ui/i18n';
import { drawDriveMap } from '../ui/map/driveMap';
import { pw } from '../ui/play/words';

export interface DashInfo { /** null = no route, or the route is hidden: no instruction */ turn: null | { kind: ManeuverKind; dist: string; text: string }; /** in place of the turn: a new route is coming, or the drive goes from memory */ note: string; /** what is left of the route */ left: null | { dist: string; time: string }; driven: string; clock: string; road: string; area: string; radio: { name: string; line: string } }
/** All texts of the screen, from the values of the drive. driven = metres of this drive. */
export function dashInfo(h: Hud, lang: Lang, driven: number): DashInfo {
  const n = h.nav, f = formatter(lang), on = !!n && !n.hidden && !n.offRoute;
  return {
    turn: on ? { kind: n.kind, dist: f.dist(nearly(n.dist)), text: n.road || (n.exitNo ? t('mv_roundabout_n', lang, { n: n.exitNo }) : t(`mv_${n.kind}`, lang)) } : null,
    note: n && !on ? t(n.hidden ? 'from_memory' : 'off_route', lang) : '', left: on ? { dist: f.dist(nearly(n.remaining)), time: f.time(n.eta) } : null,
    driven: f.dist(Math.round(driven / 10) * 10), clock: f.clock(h.clock * 3600), road: h.road, area: h.district, radio: h.radio ? { name: pw(STATION_NAME[h.radio.station], lang), line: h.radio.line } : { name: pw('r_none', lang), line: '' },
  };
}

type G = CanvasRenderingContext2D;
export const DASH = { w: 512, h: 256, map: { x: 0, y: 0, w: 334, h: 216 }, /** ms between two pictures */ every: 250 };
const F = '"Readex Pro", "Segoe UI", Roboto, Arial, sans-serif';
/** Text that ends with dots when it is wider than its place. */
function put(g: G, s: string, x: number, y: number, size: number, col: string, max: number, weight = 500, align: CanvasTextAlign = 'left') {
  g.font = `${weight} ${size}px ${F}`; g.textAlign = align; g.fillStyle = col; let q = s; while (q.length > 1 && g.measureText(q).width > max) q = q.slice(0, -2).trimEnd() + '…'; if (q) g.fillText(q, x, y);
}
const BEND: Partial<Record<ManeuverKind, number>> = { slight_right: 42, right: 90, sharp_right: 132, exit_right: 36, keep_right: 24, merge: 20 };
/** The arrow of a turn in a square of 40 around x, y. */
function arrow(g: G, kind: ManeuverKind, x: number, y: number) {
  g.save(); g.translate(x, y); if (kind.endsWith('left')) g.scale(-1, 1); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 5; g.lineCap = g.lineJoin = 'round'; g.beginPath();
  if (kind === 'arrive') { g.arc(0, -4, 10, 0, 7); g.moveTo(0, 6); g.lineTo(0, 17); g.stroke(); g.restore(); return; }
  const a = (kind === 'uturn' ? 180 : BEND[kind.replace('left', 'right') as ManeuverKind] ?? 0) * Math.PI / 180, bx = kind === 'uturn' ? 16 : 0; let hx = 0, hy = -13;
  if (kind === 'uturn') { g.moveTo(-8, 17); g.lineTo(-8, -4); g.arc(0, -4, 8, Math.PI, 0); g.lineTo(8, 4); hx = 8; hy = 8; }
  else if (kind === 'roundabout') { g.arc(0, -4, 9, 0, 7); g.moveTo(0, 5); g.lineTo(0, 17); g.moveTo(9, -4); g.lineTo(14, -8); hx = 15; hy = -9; }
  else { const x0 = a > .7 ? -6 : -3; hx = x0 + Math.sin(a) * 17; hy = -2 - Math.cos(a) * 14; g.moveTo(x0, 17); g.lineTo(x0, -2); g.lineTo(hx, hy); }
  g.stroke(); g.translate(hx, hy); g.rotate(kind === 'roundabout' ? .9 : bx ? Math.PI : a); g.beginPath(); g.moveTo(0, -8); g.lineTo(8, 4); g.lineTo(-8, 4); g.fill(); g.restore();
}
/** Draws everything except the map itself. */
export function drawDash(g: G, i: DashInfo, words: { radio: string; trip: string; left: string }, rtl = false) {
  const M = DASH.map, X = M.w + 14, W = DASH.w - X - 12, card = (y: number, h: number) => { g.fillStyle = '#17222a'; g.beginPath(); g.roundRect(M.w + 6, y, DASH.w - M.w - 12, h, 9); g.fill(); }, side: CanvasTextAlign = rtl ? 'right' : 'left', sx = rtl ? DASH.w - 14 : X;
  g.textBaseline = 'middle'; g.direction = rtl ? 'rtl' : 'ltr'; g.fillStyle = '#0c1318'; g.fillRect(M.w, 0, DASH.w - M.w, DASH.h); g.fillRect(0, M.h, DASH.w, DASH.h - M.h);
  if (i.turn) { g.fillStyle = 'rgba(6,20,26,.92)'; g.beginPath(); g.roundRect(8, 8, 246, 56, 10); g.fill(); arrow(g, i.turn.kind, 36, 36); put(g, i.turn.dist, 66, 25, 23, '#fff', 180, 600); put(g, i.turn.text, 66, 49, 14, '#c3d2d6', 180); }
  else if (i.note) { g.fillStyle = 'rgba(6,20,26,.92)'; g.beginPath(); g.roundRect(8, 8, 246, 34, 10); g.fill(); put(g, i.note, 20, 26, 15, '#fff', 224); }
  put(g, i.clock, DASH.w - 14, 20, 20, '#f2f6f8', 90, 600, 'right');
  card(40, 74); put(g, words.radio, sx, 55, 12, '#9dabb5', W, 500, side); put(g, i.radio.name, sx, 76, 17, '#f2f6f8', W, 600, side); put(g, i.radio.line, sx, 98, 12, '#9dabb5', W, 400, side);
  card(122, 88); put(g, words.trip, sx, 137, 12, '#9dabb5', W, 500, side); put(g, i.driven, sx, 158, 17, '#f2f6f8', W, 600, side); if (i.left) { put(g, words.left, sx, 179, 12, '#9dabb5', W, 500, side); put(g, `${i.left.dist} · ${i.left.time}`, sx, 197, 15, '#f2f6f8', W, 600, side); }
  put(g, i.road, 14, 237, 17, '#f2f6f8', 320, 600); put(g, i.area, DASH.w - 14, 237, 14, '#9dabb5', 150, 500, 'right');
}

/** Owns the canvas, its texture and the pace: at most four pictures a second, and only when somebody asks for one. */
export class Dash {
  private c = document.createElement('canvas'); private m = document.createElement('canvas'); private g: G; private mg: G; readonly texture: THREE.CanvasTexture; private last = -1e9; /** ms of the last picture and how many were drawn */ cost = 0; count = 0;
  constructor() { this.c.width = DASH.w; this.c.height = DASH.h; this.m.width = DASH.map.w; this.m.height = DASH.map.h; this.g = this.c.getContext('2d')!; this.mg = this.m.getContext('2d', { alpha: false })!; this.texture = new THREE.CanvasTexture(this.c); this.texture.colorSpace = THREE.SRGBColorSpace; this.texture.anisotropy = 8; }
  update(now: number, h: Hud, graph: RoadGraph, line: ArrayLike<number> | null, lang: Lang, driven: number) {
    if (now - this.last < DASH.every) return; this.last = now; const t0 = performance.now(), M = DASH.map;
    drawDriveMap(this.mg, graph, h, h.nav ? line : null, M.w, M.h, 1, true); this.g.drawImage(this.m, M.x, M.y); drawDash(this.g, dashInfo(h, lang, driven), { radio: pw('radio', lang), trip: pw('dash_trip', lang), left: pw('dash_left', lang) }, dict(lang).dir === 'rtl'); this.texture.needsUpdate = true; this.count++; this.cost = performance.now() - t0;
  }
  dispose() { this.texture.dispose(); }
}
