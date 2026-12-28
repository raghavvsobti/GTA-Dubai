/** Portraits of the people, taken from the same 3D models that stand in the scenes. The game takes them (src/render/cast.ts), the interface shows them (src/ui/story/Face.tsx). Named people have a finished picture, the player's own look is taken when the models are there. */
import { Store } from './store';

/** The studio that takes a picture: key = a look as JSON. */
type Studio = (key: string) => Promise<string | null>;
export const photos = new Store<Record<string, string>>({});
/** Room of the open scene. Some people who share one name differ from room to room. */
export const place = new Store<string | null>(null);
/** People with a finished picture in assets/portraits. */
const DONE = new Set(['friend', 'hr', 'agent', 'instructor', 'examiner', 'clerk', 'driver', 'family', 'flatmate', 'guide', 'rival', 'elder', 'auntie', 'clerk@blood-room', 'clerk@xray-room', 'clerk@medical-hall']);
let studio: Studio | null = null, busy = false; const queue: string[] = [], tried = new Set<string>(), KEEP = 'dd-photo';

const add = (k: string, url: string) => { const all = Object.entries({ ...photos.value, [k]: url }); photos.set(Object.fromEntries(all.slice(-80))); };
async function work() {
  if (busy || !studio) return; busy = true;
  for (let k = queue.pop(); k && studio; k = queue.pop()) { tried.add(k); try { const u = await studio(k); if (u) add(k, u); } catch (e) { console.warn('[photo]', e); } } busy = false;
}
/** The game has models and a renderer. null = it has closed. */
export function openStudio(s: Studio | null) { studio = s; if (s) void work(); else tried.clear(); }
/** The portrait of a named person or of a look as JSON, or null while it is not there. The newest wish comes first. */
export function photo(k: string): string | null {
  if (!k.startsWith('{')) { const at = `${k}@${place.value}`; return new URL(`${(import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './'}assets/portraits/${DONE.has(at) ? at.replace('@', '-') : k}.webp`, document.baseURI).href; }
  const have = photos.value[k]; if (have) return have; if (!tried.has(k)) { const i = queue.indexOf(k); if (i >= 0) queue.splice(i, 1); queue.push(k); if (queue.length > 24) queue.shift(); queueMicrotask(() => void work()); }
  try { const [old, url] = JSON.parse(localStorage.getItem(KEEP) ?? '[]') as string[]; if (old === k) return url; } catch { /* no storage */ } return null;
}
/** The face of the player stays on this device, so that the menu shows it before the models load. */
export function keep(k: string) { const u = photos.value[k]; if (u) try { localStorage.setItem(KEEP, JSON.stringify([k, u])); } catch { /* no storage */ } }
