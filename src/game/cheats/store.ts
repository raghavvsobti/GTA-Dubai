/** The cheat codes: the list, and which of them are on. It knows nothing of the game, so the rules anywhere may ask cheats.on('NOKHALAS') without a circle. */
import { Store } from '../../core/store';

export type Group = 'car' | 'bring' | 'police' | 'you' | 'gang' | 'sky' | 'city' | 'travel' | 'help';
/** go: happens at once. switch: stays until you switch it off. A number: a switch that ends by itself after so many seconds of the game. */
export type Kind = 'go' | 'switch' | number;
export interface Code { id: CodeId; group: Group; kind: Kind }
const LIST = {
  car: { GARAGE: 'go', CARWASH: 'switch', TURBO: 'switch', GLUE: 'switch', DRIFTKING: 'switch', TANKCAR: 'switch', HOPHOP: 'switch', CARPET: 'switch', SEABREEZE: 'switch', RAINBOW: 'switch', GOLDSOUK: 'switch' },
  bring: { CHOPPER: 'go', FASTLANE: 'go', BIGDUNE: 'go', TWOWHEELS: 'go', PEDALS: 'go', YELLOWCAB: 'go', BIGBUS: 'go', LONGHAUL: 'go', SHIPOFSAND: 'go' },
  police: { NOPOLICE: 'go', DAYOFF: 300, INVISIBLE: 120, SLOWCOPS: 'switch', MORECOPS: 'go', ALLCOPS: 'go', HELIHOME: 'go' },
  you: { FRESHKARAK: 'go', NOKHALAS: 'switch', SPRINTER: 'switch', MOONJUMP: 'switch', DEEPBREATH: 'switch', BIGHEAD: 'switch' },
  gang: { CASHVAN: 'go', TOYBOX: 'go', ENDLESS: 'switch', BOOMFIST: 'switch', SLOWAIM: 'switch', FIREWORKS: 'switch', STICKY: 'go' },
  sky: { BLUESKY: 'go', RAINYDAY: 'go', SHAMAL: 'go', MORNINGFOG: 'go', THUNDER: 'go', SNOWDUBAI: 'switch', HIGHNOON: 'go', SUNSET: 'go', MIDNIGHT: 'go', FASTCLOCK: 'switch', STOPCLOCK: 'switch' },
  city: { EMPTYROADS: 'switch', RUSHHOUR: 'switch', GREENWAVE: 'switch', ONLYTAXIS: 'switch', DANCEFLOOR: 'switch', LOWGRAVITY: 'switch', SLOWMO: 'switch' },
  travel: { PINJUMP: 'go', SURPRISE: 'go', UNSTUCK: 'go', SKYVIEW: 'switch', MOVIE: 'switch', NOTEXT: 'switch' },
  help: { CHEATSOFF: 'go' },
} as const satisfies Record<Group, Record<string, Kind>>;
type Keys<T> = T extends unknown ? keyof T : never;
export type CodeId = Keys<(typeof LIST)[Group]> & string;
export const GROUPS = Object.keys(LIST) as Group[];
export const CODES: readonly Code[] = GROUPS.flatMap(g => Object.entries(LIST[g]).map(([id, kind]) => ({ id: id as CodeId, group: g, kind: kind as Kind })));
const BY = new Map(CODES.map(c => [c.id as string, c]));
/** Two that cannot be on together: the new one ends the other. */
const INSTEAD: readonly (readonly CodeId[])[] = [['GLUE', 'DRIFTKING'], ['RAINBOW', 'GOLDSOUK'], ['FASTCLOCK', 'STOPCLOCK'], ['EMPTYROADS', 'RUSHHOUR'], ['SKYVIEW', 'MOVIE']];

/** What somebody has typed, as a code: small letters, spaces and dashes do not matter. */
export const clean = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
export const find = (s: string): Code | null => BY.get(clean(s)) ?? null;

export interface CheatState { /** the switches that are on */ on: readonly CodeId[]; /** a cheat was used in this drive: no records, no rank */ used: boolean; /** the last code that was typed */ last: string; /** the line at the top is open */ line: boolean; /** what the line answers */ say: string; /** changes with every answer */ n: number; /** grows with every FRESHKARAK: whoever keeps a strength makes it full then */ fresh: number }
const NONE: CheatState = { on: [], used: false, last: '', line: false, say: '', n: 0, fresh: 0 };

export class CheatStore {
  readonly state = new Store<CheatState>(NONE); private set = new Set<CodeId>(); private left = new Map<CodeId, number>();
  on(id: CodeId): boolean { return this.set.has(id); }
  get any() { return this.set.size > 0; } get used() { return this.state.value.used; }
  /** seconds that are left of one that ends by itself, 0 = off or without an end */ rest(id: CodeId) { return this.left.get(id) ?? 0; }
  /** Switches one on or off. Returns what went off for it. */
  turn(id: CodeId, on: boolean): CodeId[] {
    const k = BY.get(id)?.kind, out: CodeId[] = []; if (k === undefined || k === 'go' || this.set.has(id) === on) return out;
    if (on) { for (const l of INSTEAD) if (l.includes(id)) for (const o of l) if (o !== id && this.set.delete(o)) out.push(o); this.set.add(id); if (typeof k === 'number') this.left.set(id, k); } else { this.set.delete(id); this.left.delete(id); }
    this.tell(); return out;
  }
  use() { if (!this.used) this.state.patch({ used: true }); }
  /** Seconds of the game. Returns what has ended by itself. */
  step(dt: number): CodeId[] { if (!this.left.size) return []; const out: CodeId[] = []; for (const [k, v] of this.left) if (v <= dt) out.push(k); else this.left.set(k, v - dt); for (const k of out) this.turn(k, false); return out; }
  /** All switches off. The drive goes on, and still counts as one with a cheat. */
  off(): CodeId[] { const l = [...this.set]; this.set.clear(); this.left.clear(); if (l.length) this.tell(); return l; }
  /** The drive is over. */
  end() { this.set.clear(); this.left.clear(); const { last, n, fresh } = this.state.value; this.state.set({ ...NONE, last, n, fresh }); }
  private tell() { this.state.patch({ on: [...this.set] }); }
}
export const cheats = new CheatStore();
