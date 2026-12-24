import { toLonLat } from '../core/geo';
import { apiRoot } from './sync';
interface Report { kind: string; note: string; x: number; y: number; src?: string; map: string }
const KEY = 'dd.reports';
/** Sends a map correction, or keeps it until a server answers. */
export async function report(r: Report): Promise<boolean> {
  let q: Report[] = []; try { q = JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { /* unreadable queue */ } q.push(r); let sent = false;
  while (q.length) { const c = q[0], [lon, lat] = toLonLat(c.x, c.y); try { const a = await fetch(apiRoot() + '/map-reports', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: c.kind.toLowerCase().replace(/[^a-z_-]/g, '_').slice(0, 32), note: c.note.slice(0, 500), lon, lat, src: c.src, mapVersion: c.map }) }); if (a.status >= 500 || !a.headers.get('content-type')?.includes('json')) break; q.shift(); sent = a.ok; } catch { break; } }
  try { localStorage.setItem(KEY, JSON.stringify(q.slice(-50))); } catch { /* full */ } return sent && !q.length;
}
