import { describe, expect, it } from 'vitest';
import type { Hud, Lang } from '../src/game/api';
import { DASH, dashInfo, drawDash } from '../src/render/dash';

const nav: NonNullable<Hud['nav']> = { kind: 'right', dist: 347, exitNo: 0, ref: '', toward: [], road: 'Al Wasl Road', lanes: null, shift: 0, shiftUrgent: false, after: null, remaining: 5230, eta: 540, offRoute: false, hidden: false };
const hud = (q: Partial<Hud> = {}) => ({ nav: null, clock: 17.75, road: 'Jumeirah Street', district: 'Jumeirah 1', radio: null, speed: 40, ...q }) as Hud;
/** A canvas that only writes down what somebody reads or sees on it. */
function paper() { const said: string[] = [], calls: string[] = []; const g = new Proxy({} as Record<string, unknown>, { get: (o, k: string) => k === 'measureText' ? (s: string) => ({ width: s.length * 8 }) : k in o ? o[k] : (...a: unknown[]) => { calls.push(k); if (k === 'fillText') said.push(String(a[0])); }, set: (o, k: string, v) => { o[k] = v; return true; } }); return { g: g as unknown as CanvasRenderingContext2D, said, calls }; }
const words = { radio: 'Radio', trip: 'This drive', left: 'To go' }, draw = (h: Hud, lang: Lang = 'en') => { const p = paper(); drawDash(p.g, dashInfo(h, lang, 1234), words, lang === 'ar'); return p; };

describe('the screen in the dashboard', () => {
  it('gives no instruction without a route', () => {
    for (const lang of ['en', 'ar', 'hi'] as const) { const i = dashInfo(hud(), lang, 1234); expect(i.turn).toBeNull(); expect(i.left).toBeNull(); expect(i.note).toBe(''); }
    const p = draw(hud()); expect(p.calls).not.toContain('rotate'); /* no arrow */ expect(p.said.join(' ')).not.toMatch(/turn|350|go straight/i); expect(p.said).not.toContain('To go');
  });
  it('shows the next turn of the route with its distance and what is left', () => { const p = draw(hud({ nav })); expect(p.said).toEqual(expect.arrayContaining(['350 m', 'Al Wasl Road', 'To go', '5.2 km · 9 min'])); expect(p.calls).toContain('rotate'); });
  it('follows the route while it changes', () => { expect(dashInfo(hud({ nav: { ...nav, kind: 'left', dist: 62, road: '' } }), 'en', 0).turn).toEqual({ kind: 'left', dist: '60 m', text: 'Turn left' }); });
  it('keeps quiet in a drive from memory and beside the route', () => { for (const q of [{ hidden: true }, { offRoute: true }]) { const i = dashInfo(hud({ nav: { ...nav, ...q } }), 'en', 0); expect(i.turn).toBeNull(); expect(i.left).toBeNull(); expect(i.note).not.toBe(''); } });
  it('names the station of the game', () => { expect(dashInfo(hud(), 'en', 0).radio).toEqual({ name: 'Off', line: '' }); expect(dashInfo(hud({ radio: { station: 'oud', line: '', news: false } }), 'en', 0).radio.name).toBe('Oud lounge'); });
  it('invents no range, no tyres and no temperature', () => { for (const h of [hud(), hud({ nav })]) expect(draw(h).said.join(' ')).not.toMatch(/range|tyre|bar\b|°|412|7\.4/i); });
  it('is small and slow enough for a phone', () => { expect(DASH.w).toBe(512); expect(DASH.every).toBeGreaterThanOrEqual(250); });
});
