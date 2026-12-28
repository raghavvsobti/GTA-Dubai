/** The codes of Gangster mode. Rules only: the mode itself draws and sounds as always. */
import type { Drive } from '../drive';
import type { Gang } from '../gang/mode';
import { ARMS, ORDER, type Arsenal } from '../gang/arms';
import type { CodeId } from './store';

type On = (id: CodeId) => boolean; export type Mob = Pick<Gang, 'save' | 'guns' | 'brawl' | 'view' | 'lands'>;
/** AED of CASHVAN */ export const CASH = 10000; /** how slow it is while you aim */ export const CALM = .35;
/** TOYBOX: one of each, full. */
export function toybox(a: Arsenal) { for (const k of ORDER) { if (k === 'fists') continue; const w = ARMS[k], s = a.stock[k] ??= [0, 0]; s[0] = w.clip; s[1] = Math.max(s[1], w.most); } }
/** STICKY: ten, whatever the pocket holds. */
export function sticky(a: Arsenal) { a.stock.halwa = [1, 9]; a.take('halwa'); }
/** ENDLESS */
export function refill(a: Arsenal) { for (const k of ORDER) { const s = a.stock[k], w = ARMS[k]; if (s && w.clip) { s[0] = w.clip; if (!w.rays) s[1] = Math.max(s[1], 1); } } a.loading = -1; }
/** BOOMFIST: the cars in front of the fist fly away. Returns how many. */
export function boom(d: Drive, me: { x: number; y: number; z: number; h: number }): number {
  const W = d.wrecks, c = Math.cos(me.h), s = Math.sin(me.h), hit = (x: number, y: number, z: number, h: number, len: number, wid: number) => { const dx = me.x + c * .9 - x, dy = me.y + s * .9 - y, C = Math.cos(h), S = Math.sin(h); return Math.abs(z - me.z) < 2 && Math.abs(dx * C + dy * S) < len / 2 + .8 && Math.abs(dy * C - dx * S) < wid / 2 + .8; }; let n = 0;
  const fly = (q: ReturnType<typeof W.loose>) => { if (!q) return; const v = Math.min(15, 21000 / q.b.m); q.b.vx = c * v; q.b.vy = s * v; q.b.w = (n % 2 ? -1 : 1) * 2.4; q.up = Math.max(q.up ?? 0, .05); q.vz = v * .62; q.tipW = 1.6; q.calm = 0; n++; };
  for (const a of [...d.traffic.near(me.x, me.y)]) if (hit(a.x, a.y, a.z, a.h, a.len, a.wid)) fly(W.loose(a)); if (n) return n;
  for (const t of d.o.world.tiles.values()) { const q = t.street?.cars; if (!q || me.x < t.ox - 6 || me.y < t.oy - 6 || me.x > t.ox + 1006 || me.y > t.oy + 1006) continue; for (let i = 0; i < q.n; i++) { if (q.off[i]) continue; const o = i * 7, x = t.ox + q.d[o], y = t.oy + q.d[o + 1]; if (Math.abs(x - me.x) + Math.abs(y - me.y) < 7 && hit(x, y, q.d[o + 2], q.d[o + 3], 4.6, 1.9)) { fly(W.parked(x, y)); if (n) return n; } } } return n;
}
/** Keeps the switches of the mode. */
export class RoughCodes {
  private m: Mob | null = null;
  step(m: Mob | null, d: Drive, on: On, fire: (x: number, y: number, z: number) => void) { if (this.m && this.m !== m) this.end(); this.m = m; if (!m) return; if (on('ENDLESS') && m.guns) refill(m.guns.arms); if (m.brawl) m.brawl.boom = on('BOOMFIST') ? me => { boom(d, me); } : null; m.lands = on('FIREWORKS') ? p => fire(p.x, p.y, p.z) : null; }
  end() { if (this.m) { if (this.m.brawl) this.m.brawl.boom = null; this.m.lands = null; } this.m = null; }
}
