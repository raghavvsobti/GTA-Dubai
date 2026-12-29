/** The keys of the player: their names, their groups in the settings, and what happens when one key is wanted twice. */
import type { Action } from '../game/api';

type Keys = Record<Action, string[]>;
export type KeyGroup = 'drive' | 'foot' | 'camera' | 'other';
/** Every action once, in the order a driver looks for it. */
export const KEY_GROUPS: Record<KeyGroup, Action[]> = {
  drive: ['throttle', 'brake', 'left', 'right', 'handbrake', 'horn', 'indicatorLeft', 'indicatorRight', 'hazard', 'lights', 'highBeam', 'wipers', 'seatbelt', 'gearUp', 'gearDown', 'gearP', 'gearR', 'gearN', 'gearD'],
  foot: ['door', 'run'],
  camera: ['camera', 'lookBack', 'zoomIn', 'zoomOut', 'mirrorLeft', 'mirrorRight'],
  other: ['map', 'radioNext', 'radioPrev', 'reset', 'pause'],
};

/** Names for key codes that read badly as they are. */
export const keyName = (code: string) => code.replace(/^(Key|Digit)/, '').replace('Arrow', '').replace(/(Left|Right)$/, (m, _p, at) => at ? ` ${m}` : m).replace('Control', 'Ctrl').trim();
const CAPS: Record<string, string> = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Comma: ',', Period: '.', Minus: '-', Equal: '=', Slash: '/', Backslash: '\\', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backquote: '`', Escape: 'Esc', NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadEnter: 'Num Enter', ShiftLeft: 'Shift', ShiftRight: 'Shift' };
/** What is printed on the key. */
export const capName = (code: string) => CAPS[code] ?? keyName(code).replace(/^Numpad/, 'Num ');
/** The caps of one action. Two keys with the same print count once. */
export const capsOf = (codes: string[]) => [...new Set(codes.map(capName))];

/** One key does one thing: it leaves the action that had it. */
export function assign(keys: Keys, action: Action, code: string): { keys: Keys; from: Action | null } {
  const from = (Object.keys(keys) as Action[]).find(a => a !== action && keys[a].includes(code)) ?? null, next = { ...keys, [action]: [code] };
  if (from) next[from] = keys[from].filter(k => k !== code); return { keys: next, from };
}
export const sameKeys = (a: Keys, b: Keys) => (Object.keys(b) as Action[]).every(k => a[k]?.join() === b[k].join());
