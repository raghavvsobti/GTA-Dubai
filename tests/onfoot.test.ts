import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { reach, BESIDE } from '../src/core/door';
import { Drive } from '../src/game/drive';
import { OnFoot, type FootHost } from '../src/game/foot/onFoot';
import { LOOK } from '../src/game/story/types';
import type { Hud } from '../src/game/api';
import { loadGraph, loadWorld } from './util';
import { footTexts, hello } from '../src/game/foot/text';
import { KEYS } from '../src/game/save';
import { readClips } from '../src/render/outings/clips';

describe('on foot', () => {
  it('every text is there in three languages, without long dashes', () => { for (const t of footTexts()) { expect(t.length).toBe(3); for (const s of t) { expect(s.trim().length).toBeGreaterThan(0); expect(s).not.toMatch(/[–—]/); } expect(t[1]).toMatch(/[\u0600-\u06ff]/); expect(t[2]).toMatch(/[\u0900-\u097f]/); const v = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(); expect(v(t[1])).toBe(v(t[0])); expect(v(t[2])).toBe(v(t[0])); } });
  it('a greeting fits the hour and does not repeat', () => { for (let h = 0; h < 24; h++) for (let u = 0; u < 1; u += .09) { const a = hello('en', h, u), b = hello('en', h, u, a.i); expect(b.i).not.toBe(a.i); if (h >= 12) expect(a.text).not.toContain('morning'); if (h < 17) expect(a.text).not.toMatch(/evening/i); } });
  it('no key does two things', () => { const all = Object.values(KEYS).flat(); expect(new Set(all).size).toBe(all.length); });
  it('the clips for both figures say how far a step goes', () => { const b = readFileSync('public/assets/models/foot_clips.bin'), buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, c = readClips(buf), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, new DataView(buf).getUint32(0, true)))) as { clips: { name: string; way: number }[] }; for (const k of ['a', 'b'] as const) for (const n of ['slow', 'walk', 'fast', 'jog', 'run', 'around']) expect(c[k].get(n)!.duration).toBeGreaterThan(.4); for (const q of head.clips) if (q.name !== 'around') expect(q.way).toBeGreaterThan(1); });
});

describe('the walk in a drive', () => {
  const make = async () => {
    const w = await loadWorld(['0_0', '0_1', '1_0', '1_1', '-1_0', '0_-1', '-1_-1', '1_-1']), g = await loadGraph(), d = new Drive({ world: w, graph: g, car: 'corolla', mode: 'explore', mission: null, route: null, dest: null, density: 'light', seed: 3 }); d.placeAt(g.snap(460, 296)!);
    const notes: string[] = [], hud = {} as Hud, state = { drive: d as Drive | null, may: true, saved: 0 }, input = { kind: 'keyboard', held: new Set<string>(), look: { x: 0, y: 0 }, read: () => ({}), release() { this.held.clear(); } };
    const scene = { world: w, camera: new THREE.PerspectiveCamera(60, 16 / 9, .1, 100), ready: () => true, update: () => {}, p: (x: number, y: number, z: number, o: THREE.Vector3) => o.set(x, z, -y) };
    const f = new OnFoot({ drive: () => state.drive, may: () => state.may, scene: () => scene as never, hud, lang: () => 'en', settings: () => ({ input: 'keyboard', keys: KEYS }) as never, input: () => input as never, hour: () => 10, look: () => LOOK, cast: () => new Promise(() => {}), clips: 'none', note: t => notes.push(t), key: () => 'G', world: () => {}, sights: () => [], seen: () => [], visit: () => {}, focus: () => {}, out: () => {}, back: () => {}, blink: () => {}, step: () => {}, quiet: () => {}, roadText: () => 'A road', district: () => 'Karama', save: () => { state.saved++; } } satisfies FootHost);
    const go = (s: number, ...keys: string[]) => { input.held.clear(); for (const k of keys) input.held.add(k); for (let i = 0; i < s * 30; i++) { if (f.step(1 / 30)) f.show(1 / 30, true); } input.held.clear(); }; return { w, d, f, hud, notes, state, input, go };
  };
  it('out, a walk, a run back and in again; the car waits with its hazard lights', async () => {
    const { d, f, hud, notes, go } = await make(); d.car.vx = 5; expect(f.getOut()).toBe(false); expect(notes.at(-1)).toContain('Stop'); d.car.vx = 0; go(.1); expect(hud.foot!.can).toBe(true); expect(f.action('door', true)).toBe(true); expect(f.on).toBe(true); expect(d.ind).toBe('hazard'); const c = [d.car.x, d.car.y], p = f.person!; expect(reach(p, { x: c[0], y: c[1], h: d.car.heading, len: d.car.spec.length, wid: d.car.spec.width, z: 0, v: 0 })).toBeLessThan(1.2);
    go(7, 'throttle'); const far = hud.foot!.dist; expect(far).toBeGreaterThan(4); expect(hud.foot!.near).toBe(false); expect(hud.speed).toBe(0); expect([d.car.x, d.car.y]).toEqual(c); f.getIn(); expect(f.on).toBe(true); expect(notes.at(-1)).toMatch(/\d+ m away/);
    // The keys follow the camera: back is towards the camera, so towards the car.
    for (let i = 0; i < 90 && !hud.foot!.near; i++) { const a = Math.atan2(c[1] - p.y, c[0] - p.x) - f.cam!.yaw; go(.2, Math.cos(a) > 0 ? 'throttle' : 'brake', ...(Math.abs(Math.sin(a)) > .35 ? [Math.sin(a) > 0 ? 'left' : 'right'] : []), ...(hud.foot!.dist > 4 ? ['run'] : [])); } expect(hud.foot!.near).toBe(true); const b = d.car.heading + Math.PI / 2, off = d.car.spec.width / 2 + .4; p.place(c[0] + Math.cos(b) * off, c[1] + Math.sin(b) * off, p.z, d.car.heading); go(.5); expect(f.action('door', true)).toBe(true); expect(f.on).toBe(false); /* the place where you stood pushes nothing */ for (let i = 0; i < 60; i++) d.step(1 / 60, { steer: 0, throttle: 0, brake: 1, handbrake: true }, { wet: 0, night: false }); expect(Math.hypot(d.car.x - c[0], d.car.y - c[1])).toBeLessThan(.03); expect(d.ind).toBe('off'); expect(d.traffic.eye).toBe(null); expect(f.keep()).toBe(undefined);
  }, 120000);
  it('from five metres away the person goes to the door alone and gets in, and the stick stops that', async () => {
    const { d, f, hud, notes, go } = await make(); go(.1); expect(f.getOut()).toBe(true); const p = f.person!, c = { x: d.car.x, y: d.car.y, h: d.car.heading, len: d.car.spec.length, wid: d.car.spec.width, z: d.car.z, v: 0 }, k = Math.cos(c.h), s = Math.sin(c.h); let tried = 0;
    // From the driver's side, from behind, from in front and from the other side: around the car, never through it.
    for (const [a, l] of [[0, c.wid / 2 + 4], [-c.len / 2 - 4, .3], [c.len / 2 + 4, -.4], [.4, -c.wid / 2 - 3.5]]) {
      const x = c.x + k * a - s * l, y = c.y + s * a + k * l; if (!p.free(x, y, p.z)) continue; if (!f.on) { go(.5); expect(f.getOut()).toBe(true); } tried++; p.place(x, y, p.z, 0); go(.2); expect(hud.foot!.near).toBe(true); f.action('door', true); expect(f.on).toBe(true); const x0 = p.x, y0 = p.y; go(1.1); expect(Math.hypot(p.x - x0, p.y - y0)).toBeGreaterThan(.3); go(.1, 'throttle'); const x1 = p.x, y1 = p.y; go(4); expect(f.on).toBe(true); expect(Math.hypot(p.x - x1, p.y - y1)).toBeLessThan(.6);
      const far = reach(p, c) > BESIDE; f.action('door', true); let inside = 0, t = 0; for (; t < 12 && f.on; t += .1) { go(.1); if (f.on) { const u = Math.abs((p.x - c.x) * k + (p.y - c.y) * s) - c.len / 2, v = Math.abs((p.y - c.y) * k - (p.x - c.x) * s) - c.wid / 2; if (u < .1 && v < .1) inside++; } } expect(inside).toBe(0); expect(f.on, `from ${a} ${l}: ${notes.at(-1)}`).toBe(false); if (far) expect(t).toBeGreaterThan(.7);
    } expect(tried).toBeGreaterThan(1); expect(Math.hypot(d.car.x - c.x, d.car.y - c.y)).toBeLessThan(.03);
  }, 120000);
  it('brings the car to a road near you, and a reload keeps the place', async () => {
    const { w, d, f, go, state } = await make(); f.getOut(); const p = f.person!, e = [...w.edges.values()].find(e => e.len > 80 && Math.hypot(e.x[0] - p.x, e.y[0] - p.y) > 300 && e.cls > 3 && p.free(w.at(e, 1, 30, 0).x, w.at(e, 1, 30, 0).y, w.at(e, 1, 30, 0).z))!, m = w.at(e, 1, 30, 0); p.place(m.x, m.y, m.z, 0); go(.1); f.bring(); const l = Math.hypot(d.car.x - p.x, d.car.y - p.y); expect(l).toBeGreaterThan(2.5); expect(l).toBeLessThan(60); expect(d.car.vx).toBe(0); expect(p.solid(d.car.x, d.car.y, d.car.z, .5)).toBeFalsy();
    const k = JSON.parse(JSON.stringify(f.keep())); f.stop(); expect(f.on).toBe(false); f.restore(k); go(.1); expect(f.on).toBe(true); expect(Math.hypot(f.person!.x - k.x, f.person!.y - k.y)).toBeLessThan(.6); state.drive = null; f.check(); expect(f.on).toBe(false); f.restore({ x: NaN, y: 0, z: 0, h: 0, yaw: 0 }); expect(f.on).toBe(false);
  }, 120000);
  it('Enter at speed: the car is told to stop, then the player gets out; the pedal takes it back', async () => { const { d, f, state, go, input } = await make(); d.car.vx = 9; f.action('door', true); expect(f.on).toBe(false); expect(f.leaving).toBe(true); go(.3); expect(f.leaving).toBe(true); d.car.vx = 0; go(.1); expect(f.on).toBe(true); expect(f.leaving).toBe(false); f.stop(); state.may = true; d.car.vx = 9; f.action('door', true); input.held.add('throttle'); f.step(1 / 30); expect(f.leaving).toBe(false); d.car.vx = 0; go(.2); expect(f.on).toBe(false); }, 60000);
  it('Space jumps and does not run, held or not; on a controller A runs and X jumps', async () => {
    const { f, go, input } = await make(); go(.1); expect(f.getOut()).toBe(true); const p = f.person!, pad = input as unknown as { byPad: boolean }; go(1); expect(p.leap.on).toBe(false); f.action('handbrake', true); expect(p.leap.on).toBe(true); let top = 0; for (let i = 0; i < 24; i++) { go(1 / 30, 'throttle', 'handbrake'); top = Math.max(top, p.lift); } expect(top).toBeGreaterThan(.38); expect(p.lift).toBe(0); go(2.5, 'throttle', 'handbrake'); expect(p.v).toBeLessThan(2.1); f.action('handbrake', false); f.action('radioNext', true); expect(p.leap.on).toBe(false);
    pad.byPad = true; f.action('handbrake', true); expect(p.leap.on).toBe(false); let fast = 0; for (let i = 0; i < 40; i++) { go(.1, 'throttle', 'handbrake'); fast = Math.max(fast, p.v); } expect(fast).toBeGreaterThan(3); f.action('radioNext', true); expect(p.leap.on).toBe(true); f.action('handbrake', false); go(3, 'throttle'); expect(p.v).toBeLessThan(2.1); pad.byPad = false;
  }, 60000);
  it('nobody leaves the car where the host does not allow it', async () => { const { f, state, hud, go } = await make(); state.may = false; go(.2); expect(hud.foot!.can).toBe(false); expect(f.getOut()).toBe(false); }, 60000);
});
