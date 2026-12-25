import type { Correction, CorrectionInput } from '../../server/corrections';

export type Role = 'player' | 'editor' | 'admin';
export interface Session { token: string; expires: string; user: { name: string; role: Role } }
export type OverrideState = 'draft' | 'approved' | 'rejected' | 'published';
export interface Override { id: string; state: OverrideState; rev: number; authorId: string | null; created: string; updated: string; body: Correction }
export interface AuditEntry { id: number; at: string; actor: string; action: string; entity: string; entityId: string; before: any; after: any; reason: string }
export type { Correction, CorrectionInput };

const KEY = 'dd-admin-session', BASE: string = (import.meta as any).env?.VITE_API_BASE ?? '/api/v1';
let session: Session | null = null, onExpired = () => {};
try { const s = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Session | null; if (s && Date.parse(s.expires) > Date.now()) session = s; } catch { /* storage is off */ }

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details: string[] = []) { super(message); }
}
export const current = () => session;
export const whenExpired = (f: () => void) => { onExpired = f; };
function keep(s: Session | null) { session = s; try { if (s) sessionStorage.setItem(KEY, JSON.stringify(s)); else sessionStorage.removeItem(KEY); } catch { /* storage is off */ } }

export async function call<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`${BASE}/${path}`, { method, headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(session ? { Authorization: `Bearer ${session.token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch { throw new ApiError(0, 'offline', 'The server did not answer. Check that it is running.'); }
  if (r.status === 204) return undefined as T;
  const j = await r.json().catch(() => null);
  if (r.ok) return j as T;
  if (r.status === 401 && session) { keep(null); onExpired(); }
  throw new ApiError(r.status, j?.error?.code ?? 'unknown', j?.error?.message ?? `The server answered with status ${r.status}.`, j?.error?.details ?? []);
}
export async function signIn(username: string, password: string): Promise<Session> {
  const s = await call<Session>('POST', 'auth/login', { username, password });
  if (s.user.role === 'player') { keep(s); await call('POST', 'auth/logout').catch(() => {}); keep(null); throw new ApiError(403, 'forbidden', 'This account cannot use the map desk. Ask an admin for the editor role.'); }
  keep(s); return s;
}
export async function signOut() { await call('POST', 'auth/logout').catch(() => {}); keep(null); }
export const isAdmin = () => session?.user.role === 'admin';
