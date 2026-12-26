import { useUi } from '../ctx';
import { Icon } from '../icons';
import { usePlay } from './use';

export type Hint = 'move' | 'ok' | 'back' | 'turn';
/** The bottom line: which keys work on this screen, for the device in use. */
export function Hints({ items }: { items: Hint[] }) {
  const { input } = useUi(), { w } = usePlay(), touch = input === 'touch' || input === 'tilt', pad = input === 'gamepad' || input === 'wheel';
  const cap = (k: Hint) => k === 'move' ? pad ? <kbd>{w('k_stick')}</kbd> : <><kbd>↑</kbd><kbd>↓</kbd></> : k === 'ok' ? <kbd>{pad ? 'A' : 'Enter'}</kbd> : k === 'back' ? <kbd>{pad ? 'B' : 'Esc'}</kbd> : <Icon n="restart" size={18} />;
  if (touch && !items.includes('turn')) return null;
  return <footer class="hints" aria-label={w('hints')}>{touch ? <span>{w('k_turn')}</span> : items.map(k => <span key={k}><span class="caps" dir="ltr">{cap(k)}</span>{w(({ move: 'k_move', ok: 'k_ok', back: 'k_back', turn: 'k_turn' } as const)[k])}</span>)}</footer>;
}
