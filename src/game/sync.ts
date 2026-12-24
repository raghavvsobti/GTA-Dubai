import { mergeProfiles } from '../../server/merge';
import { Store } from '../core/store';
import type { GameApi, Profile } from './api';
import { readProfile, save, type Account } from './save';

/** Account and cloud save against our own server. Without a server the game stays a guest and says so. */
export function makeSync(profile: Store<Profile>, apply: (p: Profile) => void, root = apiRoot()): GameApi['sync'] {
  let acct: Account | null = save.account();
  const state: GameApi['sync']['state'] = new Store({ mode: acct ? 'account' as const : 'guest' as const, user: acct?.user ?? '', last: acct?.last ?? '', busy: false as boolean, error: '' }) as never;
  const call = async (method: string, path: string, body?: unknown): Promise<{ status: number; data: any }> => { const c = new AbortController(), t = setTimeout(() => c.abort(), 12000); try { const r = await fetch(root + path, { method, signal: c.signal, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(acct ? { Authorization: `Bearer ${acct.token}` } : {}) }, body: body ? JSON.stringify(body) : undefined }); if (!r.headers.get('content-type')?.includes('json')) throw new Error('no_server'); return { status: r.status, data: await r.json() }; } finally { clearTimeout(t); } };
  const agree = (p: Profile, rev: number) => { acct = { ...acct!, rev, last: new Date().toISOString() }; save.setAccount(acct); save.setBase(p); state.patch({ last: acct.last, error: '' }); };
  const now = async () => {
    if (!acct || state.value.busy) return; state.patch({ busy: true, error: '' });
    try {
      for (let k = 0; k < 3; k++) {
        const mine = profile.value, r: { status: number; data: any } = await call('PUT', '/save', { rev: acct.rev, profile: mine }).catch(async () => { const g = await call('GET', '/save'); if (g.status === 200 && g.data.profile?.updated === mine.updated) return { status: 200, data: g.data }; return { status: 409, data: { error: { save: g.data } } }; });
        if (r.status === 200) { agree(mine, r.data.rev); break; }
        if (r.status === 409) { const s = r.data.error.save, theirs = readProfile(JSON.stringify(s.profile)); acct = { ...acct, rev: s.rev }; if (theirs) { apply(mergeProfiles(save.base(), theirs, mine)); save.setBase(theirs); } continue; }
        if (r.status === 401) { signOut(); state.patch({ error: 'signed_out' }); break; } throw new Error(r.data?.error?.code ?? 'failed');
      }
    } catch (e) { state.patch({ error: String((e as Error).message) }); } finally { state.patch({ busy: false }); }
  };
  const signOut = () => { if (acct) void call('POST', '/auth/logout').catch(() => {}); acct = null; save.setAccount(null); save.setBase(null); state.patch({ mode: 'guest', user: '', last: '' }); };
  return {
    state, now, signOut,
    async signIn(user, pass, create) {
      state.patch({ busy: true, error: '' }); try { const r = await call('POST', create ? '/auth/register' : '/auth/login', { username: user, password: pass }); if (r.status >= 300) { state.patch({ busy: false, error: r.data?.error?.message ?? 'failed' }); return false; } acct = { token: r.data.token, user, rev: 0, last: '' }; save.setAccount(acct); state.patch({ mode: 'account', user, busy: false }); const g = await call('GET', '/save'); acct.rev = g.data.rev ?? 0; const p = g.data.profile && readProfile(JSON.stringify(g.data.profile)); if (p) apply(mergeProfiles(null, p, profile.value)); await now(); return true; }
      catch (e) { state.patch({ busy: false, error: String((e as Error).message) }); return false; }
    },
  };
}
export const apiRoot = () => (import.meta.env?.VITE_API as string | undefined) ?? '/api/v1';
