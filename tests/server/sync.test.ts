import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Store } from '../../src/core/store';
import type { Profile } from '../../src/game/api';
import { newProfile, readProfile, type Account, type save } from '../../src/game/save';
import { makeSync } from '../../src/game/sync';
import { bench, PASS, type Bench } from './helpers';

let b: Bench, net: { cut: boolean; lose: string; calls: string[] };
beforeAll(async () => { b = await bench(); }); afterAll(() => b.stop());
const real = globalThis.fetch;
beforeEach(() => {
  net = { cut: false, lose: '', calls: [] }; b.clock.t += 61 * 60e3; // no limit from the test before
  vi.stubGlobal('fetch', async (u: string, o: RequestInit) => { if (!String(u).includes('/api/v1')) return real(u, o); const k = `${o.method} ${new URL(u).pathname.slice(7)}`; net.calls.push(k); if (net.cut) throw new TypeError('Failed to fetch'); const r = await real(u, o); if (net.lose === k) { net.lose = ''; throw new TypeError('Failed to fetch'); } return r; });
});
const story = (n: number, extra = {}) => ({ v: 1, beat: `b${n + 1}`, licence: 'none', look: {}, done: Object.fromEntries(Array.from({ length: n }, (_, i) => [`b${i + 1}`, '2026-12-01T00:00:00Z'])), choices: {}, unread: [], tests: Object.fromEntries(['theory', 'yard', 'road'].map(k => [k, { tries: 0, best: 0, passed: false }])), lessons: { km: 0, min: 0 }, ...extra }) as unknown as Profile['story'];

/** A phone or a laptop: its own storage and the part of the game that the sync talks to. */
function device(from?: Map<string, unknown>) {
  const mem = from ?? new Map<string, unknown>(), copy = <T>(v: T): T => structuredClone(v), get = <T>(k: string) => copy(mem.get(k) ?? null) as T | null, set = (k: string, v: unknown) => { if (v === null) mem.delete(k); else mem.set(k, copy(v)); return true; };
  const store = { profile: () => { const p = get<Profile>('profile'); return p && readProfile(JSON.stringify(p)); }, base: () => get<Profile>('base'), setBase: (p: Profile | null) => set('base', p), account: () => get<Account>('acct'), setAccount: (a: Account | null) => set('acct', a), wipe: () => mem.clear() } as unknown as typeof save;
  let has = mem.has('profile'), left = 0; const profile = new Store(store.profile() ?? newProfile('Driver')); profile.subscribe(p => { if (has) set('profile', p); });
  const wipe = () => { mem.clear(); has = false; left++; profile.set(newProfile('Driver')); };
  const sync = makeSync(profile, p => { has = true; profile.set(p); }, `${b.base}/api/v1`, { store, leave: wipe, delay: 60000 });
  const change = (p: Partial<Profile>) => profile.patch({ ...p, updated: new Date(Date.parse(profile.value.updated) + 1000).toISOString() });
  return { mem, profile, sync, change, wipe, left: () => left, start: (name: string) => { has = true; profile.set(newProfile(name)); }, play: (n: number, money = 0) => change({ story: story(n), xp: n * 10, money: profile.value.money + money }), get beats() { return Object.keys(profile.value.story?.done ?? {}).length; } };
}
type D = ReturnType<typeof device>;
let n = 0; const fresh = () => `player${++n}`;
const signIn = (d: D, user: string, pass = PASS) => d.sync.signIn(user, pass, false), stored = async (user: string) => { const t = (await b.call('POST', '/api/v1/auth/login', { username: user, password: PASS })).body.token; return (await b.call('GET', '/api/v1/save', undefined, t)).body; };
async function pair() { const user = fresh(), a = device(); a.start('Asha'); expect(await a.sync.signIn(user, PASS, true)).toBe(true); a.sync.codeSaved(); const c = device(); expect(await signIn(c, user)).toBe(true); return { user, a, c }; }

describe('one player, several devices', () => {
  it('a new account takes the progress of the device, a new device takes the story', async () => {
    const user = fresh(), a = device(); a.start('Asha'); a.play(3, 500);
    expect(await a.sync.signIn(user, PASS, true)).toBe(true); expect(a.sync.state.value).toMatchObject({ mode: 'account', user, save: 'saved', ask: null }); expect(a.sync.state.value.code).toMatch(/-/);
    expect(JSON.stringify([...a.mem])).not.toContain(a.sync.state.value.code); a.sync.codeSaved(); expect(a.sync.state.value.code).toBe('');
    const c = device(); expect(await signIn(c, user)).toBe(true); expect(c.sync.state.value.ask).toBeNull(); expect(c.profile.value).toMatchObject({ name: 'Asha', story: { beat: 'b4' } }); expect(c.profile.value.money).toBe(a.profile.value.money); expect(c.beats).toBe(3);
  });
  it('logs out only after saving, and leaves nothing on the device', async () => {
    const { user, a } = await pair(); a.play(5); expect(await a.sync.signOut()).toBe(true); expect([...a.mem.keys()]).toEqual([]); expect(a.left()).toBe(1); expect(a.sync.state.value).toMatchObject({ mode: 'guest', user: '', save: 'none' });
    const s = await stored(user); expect(Object.keys(s.profile.story.done)).toHaveLength(5);
    // The stand-in profile of the empty game never reaches an account.
    a.change({ money: 1 }); expect(await signIn(a, user)).toBe(true); expect(a.sync.state.value.ask).toBeNull(); expect(a.beats).toBe(5); expect(a.profile.value.name).toBe('Asha');
  });
  it('warns when the last progress did not reach the account', async () => {
    const { user, a } = await pair(); a.play(2); net.cut = true;
    expect(await a.sync.signOut()).toBe(false); expect(a.sync.state.value).toMatchObject({ mode: 'account', error: 'unsaved', save: 'offline' }); expect(a.beats).toBe(2); expect(a.mem.size).toBeGreaterThan(0);
    expect(await a.sync.signOut(true)).toBe(true); expect(a.mem.size).toBe(0); net.cut = false; expect((await stored(user)).profile.story).toBeNull();
  });
  it('two devices at once lose nothing', async () => {
    const { a, c } = await pair(), start = a.profile.value.money; a.play(2, 300); c.play(4, -100); c.change({ properties: ['karama', 'marina'] });
    await a.sync.now(); await c.sync.now(); await a.sync.now();
    for (const d of [a, c]) { expect(d.beats).toBe(4); expect(d.profile.value.money).toBe(start + 200); expect(d.profile.value.properties).toContain('marina'); expect(d.sync.state.value.save).toBe('saved'); }
    expect({ ...a.profile.value, rev: 0 }).toEqual({ ...c.profile.value, rev: 0 }); const calls = net.calls.length; await a.sync.now(); await c.sync.now(); expect(net.calls.slice(calls)).toEqual(['GET /save', 'GET /save']);
  });
  it('a merge keeps the story and the first car, and pays each step once', async () => {
    const { user, a, c } = await pair(), k = (d: D, ids: string[], extra: Partial<Profile> = {}) => d.change({ story: { ...story(0), beat: 'z', done: Object.fromEntries(ids.map(i => [i, '2026-12-01T00:00:00Z'])) } as unknown as Profile['story'], ...extra }), car = [{ spec: 'sunny', colour: '#fff', odometer: 0, damage: 0 }];
    k(a, ['dubai'], { cars: [], money: 9000 }); await a.sync.now(); await c.sync.now(); expect(c.profile.value.cars).toEqual([]);
    k(a, ['dubai', 'first-car'], { cars: car, money: 2000 }); k(c, ['dubai', 'first-car', 'nol'], { cars: car, money: 1975 }); await a.sync.now(); await c.sync.now(); await a.sync.now();
    for (const p of [a.profile.value, c.profile.value, (await stored(user)).profile]) { expect(p.cars).toEqual(car); expect(p.money).toBe(1975); expect(Object.keys(p.story!.done).sort()).toEqual(['dubai', 'first-car', 'nol']); }
    k(a, ['dubai', 'first-car', 'nol', 'medical']); await a.sync.now(); expect(await a.sync.signOut()).toBe(true); expect(await signIn(a, user)).toBe(true); expect(a.profile.value.cars).toEqual(car); expect(Object.keys(a.profile.value.story!.done)).toHaveLength(4);
  });
  it('counts money once when the answer to a save gets lost', async () => {
    const { a, c } = await pair(), start = a.profile.value.money; net.lose = 'PUT /save'; a.change({ money: start + 200 }); await a.sync.now(); expect(a.sync.state.value.save).toBe('offline');
    a.change({ money: start + 300 }); net.lose = 'PUT /save'; await a.sync.now(); a.change({ money: start + 350 }); await a.sync.now(); expect(a.sync.state.value.save).toBe('saved'); expect(a.profile.value.money).toBe(start + 350); await c.sync.now(); expect(c.profile.value.money).toBe(start + 350);
  });
  it('keeps offline progress over a restart of the game', async () => {
    const { user, a } = await pair(); net.cut = true; a.play(3); await a.sync.now(); expect(a.sync.state.value).toMatchObject({ save: 'offline', error: 'no_server' });
    const again = device(a.mem); expect(again.beats).toBe(3); net.cut = false; await again.sync.now(); expect(again.sync.state.value.save).toBe('saved'); expect(Object.keys((await stored(user)).profile.story.done)).toHaveLength(3);
  });
  it('saves by itself after a change', async () => {
    const user = fresh(), a = device(); a.start('Asha'); const s = makeSync(a.profile, p => a.profile.set(p), `${b.base}/api/v1`, { store: { ...({} as typeof save), profile: () => a.profile.value, account: () => null, setAccount: () => false, base: () => null, setBase: () => true, wipe: () => {} }, delay: 20 });
    expect(await s.signIn(user, PASS, true)).toBe(true); a.play(1); expect(s.state.value.save).toBe('saving'); await vi.waitFor(async () => expect(s.state.value.save).toBe('saved'), { timeout: 5000 }); expect(Object.keys((await stored(user)).profile.story.done)).toHaveLength(1);
  });
});

describe('two different players', () => {
  it('asks before guest progress meets an account, and does what the player picks', async () => {
    const { user, a } = await pair(); a.play(4, 100); await a.sync.now(); const guest = () => { const g = device(); g.start('Guest'); g.play(6, 50); return g; };
    const x = guest(); expect(await signIn(x, user)).toBe(true); expect(x.sync.state.value).toMatchObject({ mode: 'guest', ask: { user, account: { name: 'Asha', beats: 4 }, device: { name: 'Guest', beats: 6 }, owner: '' } });
    await x.sync.now(); expect((await stored(user)).profile.name).toBe('Asha'); expect(await x.sync.choose(null)).toBe(false); expect(x.sync.state.value).toMatchObject({ mode: 'guest', ask: null }); expect(x.profile.value.name).toBe('Guest'); expect(x.mem.has('acct')).toBe(false);
    await signIn(x, user); expect(await x.sync.choose('account')).toBe(true); expect(x.profile.value.name).toBe('Asha'); expect(x.beats).toBe(4); expect(JSON.stringify([...x.mem])).not.toContain('Guest'); expect((await stored(user)).profile.name).toBe('Asha');
    const y = guest(); await signIn(y, user); expect(await y.sync.choose('device')).toBe(true); expect(y.beats).toBe(6); expect(Object.keys((await stored(user)).profile.story.done)).toHaveLength(6);
  });
  it('an account without a save can start empty', async () => {
    const user = fresh(); await b.user(user); const g = device(); g.start('Guest'); g.play(2); await signIn(g, user); expect(g.sync.state.value.ask).toMatchObject({ account: null });
    expect(await g.sync.choose('account')).toBe(true); expect(g.left()).toBe(1); expect(g.sync.state.value).toMatchObject({ mode: 'account', user }); expect(g.mem.has('acct')).toBe(true); expect((await stored(user)).profile).toBeNull();
    g.start('New'); g.play(1); await g.sync.now(); expect((await stored(user)).profile.name).toBe('New');
  });
  it('after an expired session the same player goes on, another one gets the question', async () => {
    const { user, a } = await pair(), other = await pair(); b.clock.t += 31 * 864e5; a.play(3); await a.sync.now(); expect(a.sync.state.value).toMatchObject({ mode: 'account', user, save: 'expired', error: 'signed_out' }); expect(a.beats).toBe(3); expect(JSON.parse(JSON.stringify(a.mem.get('acct'))).token).toBe('');
    const again = device(a.mem); expect(again.sync.state.value.save).toBe('expired');
    expect(await signIn(again, other.user)).toBe(true); expect(again.sync.state.value.ask).toMatchObject({ user: other.user, owner: user }); await again.sync.choose(null); expect(again.beats).toBe(3);
    expect(await signIn(again, user)).toBe(true); expect(again.sync.state.value).toMatchObject({ save: 'saved', ask: null }); expect(Object.keys((await stored(user)).profile.story.done)).toHaveLength(3);
  });
  it('the reset button signs out and never empties the account', async () => {
    const { user, a } = await pair(); a.play(3); await a.sync.now(); a.wipe(); expect(a.sync.state.value.mode).toBe('guest'); await a.sync.now(); a.start('Someone'); a.play(1); await a.sync.now(); expect((await stored(user)).profile.name).toBe('Asha');
  });
});

describe('account', () => {
  it('names the problem', async () => {
    const user = fresh(), d = device(); expect(await d.sync.signIn(user, 'short', true)).toBe(false); expect(d.sync.state.value.error).toBe('invalid'); await d.sync.signIn(user, PASS, true); const e = device(); expect(await e.sync.signIn(user, PASS, true)).toBe(false); expect(e.sync.state.value.error).toBe('name_unavailable');
    expect(await signIn(e, user, 'wrong password 1')).toBe(false); expect(e.sync.state.value).toMatchObject({ mode: 'guest', error: 'login_failed' }); for (let i = 0; i < 11; i++) await signIn(e, user, 'wrong password 1'); expect(e.sync.state.value).toMatchObject({ error: 'rate_limited' }); expect(e.sync.state.value.wait).toBeGreaterThan(60);
  });
  it('recovers, changes the password, lists and ends devices, deletes', async () => {
    const user = fresh(), a = device(); a.start('Asha'); a.play(2); await a.sync.signIn(user, PASS, true); const code = a.sync.state.value.code, c = device();
    expect(await c.sync.recover(user, code, 'brand new pass 5')).toBe(true); expect(c.beats).toBe(2); expect(c.sync.state.value.code).toMatch(/-/); expect(c.sync.state.value.code).not.toBe(code);
    a.play(3); await a.sync.now(); expect(a.sync.state.value.save).toBe('expired'); expect(await signIn(a, user, 'brand new pass 5')).toBe(true); expect(await a.sync.devices()).toHaveLength(2); expect(await a.sync.password('wrong password 1', 'x'.repeat(3) + 'yz 12345')).toBe(false); expect(a.sync.state.value.mode).toBe('account');
    expect(await a.sync.password('brand new pass 5', PASS)).toBe(true); expect(await a.sync.devices()).toHaveLength(1); await signIn(c, user); expect(await a.sync.endOthers()).toBe(true); expect(await a.sync.devices()).toHaveLength(1); expect(await a.sync.download()).toContain('"story"');
    expect(await a.sync.remove('wrong password 1')).toBe(false); expect(await a.sync.remove(PASS)).toBe(true); expect(a.mem.size).toBe(0); expect(await signIn(a, user)).toBe(false);
  });
  it('says whether the server is there', async () => { const d = device(); expect(await d.sync.reach()).toBe(''); net.cut = true; expect(await d.sync.reach()).toBe('no_server'); });
});
