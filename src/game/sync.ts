import { mergeProfiles, type Pay } from '../../server/merge';
import { Store } from '../core/store';
import type { GameApi, Profile } from './api';
import { readProfile, save, type Account } from './save';
import { SCRIPT } from './story/script';

/** none = guest. saved = the account holds everything. saving = on its way. offline = kept on this device, tries again by itself. expired = kept on this device until the player signs in again. */
export type SaveState = 'none' | 'saved' | 'saving' | 'offline' | 'expired';
/** What one side holds, for the question which progress to keep. */
export interface Progress { name: string; level: number; beats: number; drives: number; money: number; updated: string }
export interface Device { id: string; device: string; created: string; expires: string; current: boolean }
export interface SyncState {
  mode: 'guest' | 'account'; user: string; last: string; busy: boolean; /** an error code, see SyncError */ error: string; save: SaveState;
  /** seconds to wait after rate_limited */ wait: number;
  /** a new recovery code that the player has to write down. Never stored. */ code: string;
  /** Signed in on a device with other progress on it. choose() answers. account = null when the account is empty. */ ask: null | { user: string; account: Progress | null; device: Progress; /** the account this progress belongs to, '' for a guest */ owner: string };
}
/** no_server = no answer or a page in place of the API. unsaved = the last progress is not in the account yet. Other codes come from the server. */
export type SyncError = 'no_server' | 'signed_out' | 'unsaved' | 'failed' | 'login_failed' | 'recover_failed' | 'name_unavailable' | 'invalid' | 'rate_limited' | 'too_large' | 'setup' | 'database';
export interface SyncApi {
  state: Store<SyncState>;
  /** false = failed, state.error says why. true = signed in, but look at state.ask first. */
  signIn(user: string, pass: string, create: boolean): Promise<boolean>;
  /** A new password with the recovery code. Signs in and puts the next code into state.code. */ recover(user: string, code: string, pass: string): Promise<boolean>;
  /** account = the account's story replaces what is on this device. device = the progress on this device joins the account. null = sign out again, nothing changes. */ choose(keep: 'account' | 'device' | null): Promise<boolean>;
  /** true = this device holds a profile, not only the stand-in of an empty game. */ loaded(): boolean;
  /** The player wrote the code down. */ codeSaved(): void;
  /** Brings device and account together now. */ now(): Promise<void>;
  /** Saves, then removes everything of this player from the device. false = the last progress did not reach the account. force leaves in any case. */ signOut(force?: boolean): Promise<boolean>;
  /** Asks whether the server is there. '' = yes. */ reach(): Promise<'' | 'no_server' | 'setup' | 'database'>;
  password(old: string, next: string): Promise<boolean>; newCode(pass: string): Promise<boolean>;
  devices(): Promise<Device[] | null>; endDevice(id: string): Promise<boolean>; endOthers(): Promise<boolean>;
  /** Deletes the account on the server and the progress on this device. */ remove(pass: string): Promise<boolean>;
  /** Everything the server holds about the account, as JSON text. */ download(): Promise<string | null>;
}
export interface SyncOptions { /** clears the running game and shows the start screen. The device is already empty then. */ leave?: () => void; store?: typeof save; /** ms before a change goes out */ delay?: number }

/** sent = marks of saves without an answer. The server may hold one of them. */
type Acct = Account & { sent?: string[] };
interface Answer { status: number; data: any }
const flat = (p: object) => JSON.stringify({ ...p, rev: 0 });
/** Short mark of a profile, to recognise our own save when its answer got lost. */
const mark = (p: object) => { const s = flat(p); let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return `${s.length}-${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`; };
const progress = (p: Profile): Progress => ({ name: p.name, level: p.level, beats: Object.keys(p.story?.done ?? {}).length, drives: p.history.length, money: p.money, updated: p.updated });
const played = (p: Profile) => p.xp > 0 || p.history.length > 0 || Object.keys(p.story?.done ?? {}).length > 0;
const pay: Pay = (id, choice) => { const b = SCRIPT.beats.find(q => q.id === id); return (b?.money ?? 0) + (b?.t === 'choice' ? b.options.find(q => q.id === choice)?.money ?? 0 : 0); };
const EMPTY: SyncState = { mode: 'guest', user: '', last: '', busy: false, error: '', save: 'none', wait: 0, code: '', ask: null };

/** Account and cloud save against our own server. Without a server the game keeps everything on the device and says so.
 *  base is the last profile that device and account agreed on. All changes since then are the difference to it. */
export function makeSync(profile: Store<Profile>, apply: (p: Profile) => void, root = apiRoot(), o: SyncOptions = {}): SyncApi & GameApi['sync'] {
  const store = o.store ?? save, works = store.setBase(store.base()), delay = o.delay ?? 2000, leave = o.leave ?? (() => { if (typeof location !== 'undefined') location.reload?.(); });
  let acct: Acct | null = store.account(), base: Profile | null = acct ? store.base() : null, stored = !!acct, quiet = false, blank = store.profile() ? '' : profile.value.id;
  let pend: { acct: Acct; theirs: Profile | null } | null = null, running: Promise<boolean> | null = null, timer: ReturnType<typeof setTimeout> | undefined, tries = 0, sends: number[] = [];
  const state = new Store<SyncState>({ ...EMPTY, ...(acct ? { mode: 'account' as const, user: acct.user, last: acct.last, save: acct.token ? 'saving' as const : 'expired' as const } : {}) });
  /** The game starts with an unsaved stand-in profile. It must never reach an account. */
  const has = () => profile.value.id !== blank;
  const dirty = () => has() && (!base || flat(base) !== flat(profile.value));
  const keep = (a: Acct) => { acct = a; stored = store.setAccount(a); };
  const setBase = (p: Profile | null) => { base = p; store.setBase(p); };
  const put = (p: Profile) => { quiet = true; try { apply(p); } finally { quiet = false; } };

  async function call(method: string, path: string, body?: unknown, token = acct?.token, last = false): Promise<Answer> {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 20000), text = body === undefined ? undefined : JSON.stringify(body);
    try {
      const r = await fetch(root + path, { method, signal: c.signal, cache: 'no-store', credentials: 'omit', headers: { ...(text ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: text, ...(last && (text?.length ?? 0) < 20000 ? { keepalive: true } : {}) });
      if (r.status === 204) return { status: 204, data: null }; if (!r.headers.get('content-type')?.includes('json')) throw new Error('no_server'); return { status: r.status, data: await r.json() };
    } finally { clearTimeout(t); }
  }
  const code = (r: Answer): string => { const e = r.data?.error?.code; return typeof e === 'string' ? e : 'failed'; };
  const wait = (r: Answer) => Number(r.data?.error?.retryAfter) || 60;
  /** One answer for the forms: runs a call, keeps busy and error up to date. */
  async function form(f: () => Promise<Answer>): Promise<Answer | null> {
    state.patch({ busy: true, error: '', wait: 0 });
    try { const r = await f(); if (r.status < 300) return r; if (code(r) === 'sign_in') { expire(); return null; } state.patch({ error: code(r), wait: r.status === 429 ? wait(r) : 0 }); } catch { state.patch({ error: 'no_server' }); } finally { state.patch({ busy: false }); }
    return null;
  }

  // Saving ------------------------------------------------------------------------------------------------------------
  function expire() { if (!acct) return; keep({ ...acct, token: '' }); clearTimeout(timer); state.patch({ save: 'expired', error: 'signed_out' }); }
  const agree = (p: Profile, rev: number) => { setBase(p); keep({ ...acct!, rev, last: new Date().toISOString(), sent: [] }); };
  /** The account changed since the last contact. Afterwards the device holds both. */
  function meet(s: { rev: number; profile: any }) {
    const theirs = s.profile && readProfile(JSON.stringify(s.profile)); if (s.profile && !theirs) throw new Error('failed');
    if (!theirs) setBase(null); // The save on the server is gone. The next round writes ours.
    else if (!has() || !dirty()) { put(theirs); setBase(theirs); }
    else if (acct!.sent?.includes(mark(s.profile))) setBase(theirs); // Our own save. Only its answer got lost.
    else { put(mergeProfiles(base, theirs, profile.value, pay)); setBase(theirs); }
    keep({ ...acct!, rev: s.rev, sent: [] });
  }
  async function round(last: boolean): Promise<boolean> {
    for (let k = 0; k < 5 && acct?.token; k++) {
      const mine = profile.value, me = acct;
      if (!dirty()) {
        const g = await call('GET', '/save', undefined, undefined, last); if (acct !== me) return false;
        if (g.status !== 200) throw g; if (g.data.rev !== acct.rev) { meet(g.data); continue; }
        if (dirty()) continue; keep({ ...acct, last: new Date().toISOString() }); return true;
      }
      keep({ ...me, sent: [...(me.sent ?? []), mark(mine)].slice(-8) }); const now: Acct = acct!; sends = [...sends.filter(t => t > Date.now() - 36e5), Date.now()];
      const r = await call('PUT', '/save', { rev: now.rev, profile: mine }, undefined, last); if (acct !== now) return false;
      if (r.status === 200) { agree(mine, r.data.rev); if (dirty()) continue; return true; }
      if (r.status === 409) { meet(r.data.error.save); continue; }
      throw r;
    }
    return false;
  }
  /** Runs one exchange at a time. true = the account holds everything. */
  function push(last = false): Promise<boolean> {
    if (running) return running; if (!acct?.token || !alive()) return Promise.resolve(false); clearTimeout(timer); timer = undefined; state.patch({ save: 'saving', error: '' });
    const run = (async () => {
      const who = acct!.user;
      try { const ok = await round(last); if (acct?.user !== who) return false; tries = 0; if (ok) state.patch({ save: 'saved', last: acct.last }); else plan(delay); return ok; }
      catch (e) {
        if (acct?.user !== who) return false; const r = e as Answer;
        if (r.status === 401) { expire(); return false; }
        state.patch({ save: 'offline', error: r.status ? code(r) : 'no_server', wait: r.status === 429 ? wait(r) : 0 }); if (r.status !== 400 && r.status !== 413) plan(r.status === 429 ? wait(r) * 1000 : Math.min(120000, 5000 * 2 ** tries++)); return false;
      }
    })().finally(() => { running = null; });
    return running = run;
  }
  const plan = (ms: number) => { clearTimeout(timer); timer = setTimeout(() => void push(), ms); (timer as { unref?: () => void }).unref?.(); };
  /** The server takes 120 saves in an hour, so the gap grows with the number of saves. */
  const gap = () => { const h = sends.filter(t => t > Date.now() - 36e5); return h.length ? Math.max(delay, h.at(-1)! + h.length * 500 - Date.now()) : delay; };
  /** False when the profile was removed from this device by the reset button or in another tab. */
  function alive() { if (acct && stored && !store.account()) { const t = acct.token; drop(); if (t) void call('POST', '/auth/logout', undefined, t).catch(() => {}); return false; } return true; }
  /** Forgets the account in memory. */
  function drop() { acct = null; base = null; stored = false; pend = null; tries = 0; sends = []; clearTimeout(timer); blank = profile.value.id; state.set({ ...EMPTY }); }

  /** Empties the running game. What it holds afterwards is a stand-in again. */
  function exit() { drop(); leave(); blank = profile.value.id; }

  profile.subscribe(() => {
    if (works && !quiet && !store.profile()) blank = profile.value.id; // The game does not store its stand-in.
    if (quiet || !acct || !alive() || !acct.token) return; if (!timer || state.value.save !== 'offline') { state.patch({ save: 'saving' }); plan(gap()); }
  });
  if (typeof addEventListener === 'function' && typeof document !== 'undefined') {
    addEventListener('online', () => { if (acct?.token) void push(); });
    document.addEventListener('visibilitychange', () => { if (acct?.token && (!document.hidden || dirty())) void push(document.hidden); });
    // Another tab signed out, or saved a newer state.
    addEventListener('storage', (e: Event) => { if (!acct || (e as StorageEvent).key !== 'dd.account') return; if (!store.account()) exit(); else if (acct.token) plan(delay); });
  }
  if (acct?.token) plan(0);

  // Signing in and out ----------------------------------------------------------------------------------------------------
  /** A session is there. Loads the account, and asks before two different progresses meet. */
  async function enter(token: string, user: string, isNew: boolean): Promise<boolean> {
    if (acct && !acct.token && acct.user === user) { keep({ ...acct, token }); state.patch({ save: 'saving', error: '' }); await push(); return true; } // The same player after an expired session.
    const g = await form(() => call('GET', '/save', undefined, token)); if (!g) { void call('POST', '/auth/logout', undefined, token).catch(() => {}); return false; }
    const theirs = g.data.profile ? readProfile(JSON.stringify(g.data.profile)) : null, next: Acct = { token, user, rev: g.data.rev ?? 0, last: '' }, mine = has() ? profile.value : null; pend = { acct: next, theirs };
    if (mine && !acct && (isNew || !theirs && !played(mine))) return settle('device');
    if (mine && (played(mine) || acct)) { state.patch({ ask: { user, account: theirs && progress(theirs), device: progress(mine), owner: acct?.user ?? '' } }); return true; }
    return settle('account');
  }
  async function settle(side: 'account' | 'device'): Promise<boolean> {
    const { acct: next, theirs } = pend!, mine = profile.value, note = state.value.code; pend = null;
    if (side === 'account') {
      const full = has(); drop(); store.wipe(); if (!theirs && full) { leave(); blank = profile.value.id; } keep(next); setBase(theirs); if (theirs) put(theirs);
    } else { keep(next); setBase(null); if (theirs) { put(mergeProfiles(null, theirs, mine)); setBase(theirs); } }
    state.patch({ mode: 'account', user: next.user, last: '', ask: null, error: '', save: 'saving', code: note }); if (has()) await push(); else state.patch({ save: 'saved' }); return true;
  }
  const session = async (path: string, body: unknown, isNew: boolean) => {
    const r = await form(() => call('POST', path, body, '')); if (!r) return false; if (r.data.recovery) state.patch({ code: r.data.recovery }); return enter(r.data.token, r.data.user.name, isNew);
  };
  async function clear() { const t = acct?.token; store.wipe(); exit(); if (t) await Promise.race([call('POST', '/auth/logout', undefined, t).catch(() => {}), new Promise(ok => setTimeout(ok, 3000))]); }

  return {
    state,
    signIn: (username, password, create) => session(create ? '/auth/register' : '/auth/login', { username, password }, create),
    recover: (username, c, password) => session('/auth/recover', { username, code: c, password }, false),
    async choose(side) { if (!pend) return false; if (side) return settle(side); const t = pend.acct.token; pend = null; state.patch({ ask: null, code: '' }); void call('POST', '/auth/logout', undefined, t).catch(() => {}); return false; },
    loaded: has, codeSaved: () => state.patch({ code: '' }),
    async now() { await push(); },
    async signOut(force = false) {
      if (!acct) return true; state.patch({ busy: true });
      try { if (running) await running; if (!force && dirty() && !await push()) { state.patch({ error: 'unsaved' }); return false; } await clear(); return true; } finally { state.patch({ busy: false }); }
    },
    async reach() { try { const r = await call('GET', '/health', undefined, ''); return r.status < 300 ? '' : code(r) === 'setup' ? 'setup' : 'database'; } catch { return 'no_server'; } },
    password: async (password, next) => !!await form(() => call('POST', '/account/password', { password, next })),
    async newCode(password) { const r = await form(() => call('POST', '/account/recovery', { password })); if (r) state.patch({ code: r.data.recovery }); return !!r; },
    async devices() { const r = await form(() => call('GET', '/account/sessions')); return r && r.data.sessions; },
    endDevice: async id => !!await form(() => call('DELETE', `/account/sessions/${encodeURIComponent(id)}`, {})), endOthers: async () => !!await form(() => call('DELETE', '/account/sessions', {})),
    async remove(password) { if (!await form(() => call('DELETE', '/account', { password }))) return false; store.wipe(); exit(); return true; },
    async download() { const r = await form(() => call('GET', '/account/export')); return r && JSON.stringify(r.data, null, 2); },
  } satisfies SyncApi as SyncApi & GameApi['sync'];
}
export const apiRoot = () => (import.meta as { env?: Record<string, string> }).env?.VITE_API || '/api/v1';
