/** What does this device have? The one place that answers it. Texts, settings and controls ask here and nowhere else. */
import type { InputKind, Settings } from './api';

/** What the player holds now. A steering wheel on the desk counts as a controller. */
export type Hands = 'touch' | 'keys' | 'pad';
export interface Device { /** phone or tablet: a finger is the main pointer */ finger: boolean; /** the screen feels fingers, also on some laptops */ glass: boolean; /** a controller is connected */ pad: boolean; /** it can vibrate */ shakes: boolean }

const media = (q: string) => typeof matchMedia === 'function' && matchMedia(q).matches;
export const isFinger = () => media('(pointer: coarse)');
/** A tablet gets or loses its keyboard case. */
export const onFinger = (f: () => void): () => void => { const l = typeof matchMedia === 'function' ? matchMedia('(pointer: coarse)') : null; l?.addEventListener?.('change', f); return () => l?.removeEventListener?.('change', f); };
export function readDevice(): Device {
  const nav = typeof navigator === 'undefined' ? null : navigator, finger = isFinger(); let pad = false; try { pad = !!nav?.getGamepads && [...nav.getGamepads()].some(p => p?.connected); } catch { /* not allowed here */ }
  return { finger, glass: finger || media('(any-pointer: coarse)'), pad, shakes: finger && !!nav && 'vibrate' in nav };
}
/** Before the first press: a finger on a phone, the keyboard on a computer. */
export const firstKind = (d: Pick<Device, 'finger'> = { finger: isFinger() }): InputKind => d.finger ? 'touch' : 'keyboard';
/** The device in use: the choice of the settings where this device has it, else the last one the player used. Settings travel with the account, so a phone may get the choice of a computer. */
export function inUse(choice: Settings['input'], last: InputKind, d: Device): InputKind {
  if (choice === 'auto') return last;
  return hands(choice) === 'touch' ? d.glass ? choice : last : hands(choice) === 'keys' ? d.finger ? last : choice : d.pad ? choice : last;
}
export const hands = (k: InputKind): Hands => k === 'touch' || k === 'tilt' ? 'touch' : k === 'keyboard' ? 'keys' : 'pad';

/** Which rows of the settings and which helps fit. h = what the player holds now. */
export interface Fits { /** pedals and steering on the glass, their size and side */ touch: boolean; tilt: boolean; vibrate: boolean; /** the list of keys */ keys: boolean; pad: boolean; /** sizes of the picture beyond a phone */ large: boolean; /** what the player can choose as input */ inputs: Settings['input'][] }
export function fits(d: Device, h: Hands): Fits {
  const touch = d.finger || d.glass && h === 'touch', keys = !d.finger || h === 'keys', pads: Settings['input'][] = d.pad || h === 'pad' ? ['gamepad', 'wheel'] : [];
  return { touch, tilt: d.finger, vibrate: d.shakes, keys, pad: pads.length > 0, large: !d.finger, inputs: ['auto', ...(d.glass ? ['touch' as const] : []), ...(d.finger ? [] : ['keyboard' as const]), ...pads] };
}

/** Typing a word is no wish to drive with keys. The keyboard on the glass of a phone sends keys too, often without a code. */
export const isDriveKey = (e: { code?: string; target?: unknown }): boolean => !!e.code && e.code !== 'Unidentified' && !(e.target as HTMLElement | null)?.closest?.('input,textarea,select,[contenteditable="true"]');

/** Follows the last device the player used. A mouse on a computer ends touch, on a phone it does not. Gives the function that stops it. */
export function followKind(set: (k: InputKind) => void, now: () => InputKind, on: Pick<Window, 'addEventListener' | 'removeEventListener'> = window): () => void {
  const key = (e: Event) => { if (isDriveKey(e as KeyboardEvent)) set('keyboard'); }, pad = () => set('gamepad'), gone = () => { if (hands(now()) === 'pad') set(firstKind()); };
  const point = (e: Event) => { const t = (e as PointerEvent).pointerType; if (t === 'touch') set('touch'); else if (t === 'mouse' && hands(now()) === 'touch' && !isFinger()) set('keyboard'); };
  const list: [string, (e: Event) => void, boolean?][] = [['keydown', key], ['gamepadconnected', pad], ['gamepaddisconnected', gone], ['pointerdown', point, true]];
  for (const [n, f, c] of list) on.addEventListener(n, f, c); return () => { for (const [n, f, c] of list) on.removeEventListener(n, f, c); };
}
