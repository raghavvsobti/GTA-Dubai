/** Two bodies never stand in one another in the picture. The simulation lets people pass closely; here each of the two steps aside a little, softly, and comes back when there is room. Only the picture moves, a car meets people where they are. */
export interface Aside { ox: number; oy: number }
interface Body { x: number; y: number; z: number; doll?: unknown; seat?: string; place?: unknown; clip?: string }
/** m between the middles of two people, and the most one steps aside */ export const APART = .62, MOST = .42;
const NEAR: Body[] = [], AT: Aside[] = [];
/** x, y = the eye. of gives where the step aside of a person is kept, or nothing for who has not been drawn yet. */
export function makeRoom(list: readonly Body[], of: (p: Body) => Aside | undefined, x: number, y: number, dt: number, reach = 45) {
  let n = 0; const back = Math.exp(-1.4 * dt);
  for (const p of list) { const a = of(p); if (!a) continue; a.ox *= back; a.oy *= back; if (Math.abs(p.x - x) > reach || Math.abs(p.y - y) > reach || p.place) continue; NEAR[n] = p; AT[n++] = a; }
  for (let i = 0; i < n; i++) { const p = NEAR[i], a = AT[i], pf = p.doll || p.seat || p.clip === 'sit'; for (let j = i + 1; j < n; j++) {
    const q = NEAR[j], dx = q.x - p.x, dy = q.y - p.y; if (dx > 1.5 || dx < -1.5 || dy > 1.5 || dy < -1.5 || Math.abs(q.z - p.z) > 1.5) continue; const b = AT[j], qf = q.doll || q.seat || q.clip === 'sit'; if (pf && qf) continue;
    let u = dx + b.ox - a.ox, v = dy + b.oy - a.oy, d = Math.sqrt(u * u + v * v); if (d >= APART) continue; const gap = APART - d; if (d < .02) { u = Math.cos(i); v = Math.sin(i); d = 1; } const k = gap / d; push(a, pf ? 0 : qf ? -k : -k / 2, u, v); push(b, qf ? 0 : pf ? k : k / 2, u, v);
  } }
}
function push(a: Aside, k: number, u: number, v: number) { a.ox += u * k; a.oy += v * k; const l = Math.sqrt(a.ox * a.ox + a.oy * a.oy); if (l > MOST) { a.ox *= MOST / l; a.oy *= MOST / l; } }
