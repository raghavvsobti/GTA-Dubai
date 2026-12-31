import type { GameApi, Mode } from './api';

/** A start selected by the player but not yet on the road. Route graphs are
 * rebuilt after a graphics restart, just as they are for saved drives. */
export type StartOptions = Parameters<GameApi['start']>[0] & { passengerTrip?: boolean };
const KEY = 'dd-gl-start', MAX_AGE = 180000;
const modes: readonly Mode[] = ['free', 'navigate', 'commute', 'school', 'assessment', 'mission', 'memory', 'hazard', 'parking', 'explore'];
type Session = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export function savePendingStart(storage: Session, profile: string, start: StartOptions | null, now = Date.now()) {
  try {
    if (!start) { storage.removeItem(KEY); return; }
    const { route: _route, ...options } = start;
    void _route;
    storage.setItem(KEY, JSON.stringify({ profile, at: now, options }));
  } catch { /* private mode or unavailable storage */ }
}
export function takePendingStart(storage: Session, profile: string, now = Date.now()): StartOptions | null {
  try {
    const raw = storage.getItem(KEY);
    storage.removeItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw);
    if (value?.profile !== profile || !Number.isFinite(value.at) || value.at > now || now - value.at >= MAX_AGE || !modes.includes(value.options?.mode)) return null;
    return value.options;
  } catch { return null; }
}
