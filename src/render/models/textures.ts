/** Canvas pictures for the dashboard screens. Return null where there is no DOM. All measures are in units of a 512 by 256 screen, drawn at up to 4 pixels for each unit, so both screens together are 4096 pixels wide. */
import * as THREE from 'three';

type G = CanvasRenderingContext2D;
function canvas(k: number): [HTMLCanvasElement, G] | null {
  if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = 512 * k; c.height = 256 * k; const g = c.getContext('2d'); if (!g || typeof g.createRadialGradient !== 'function') return null; g.scale(k, k); return [c, g];
}
const F = '"Readex Pro", "Segoe UI", Roboto, Arial, sans-serif', TAU = Math.PI * 2;
export interface ScreenDraw { /** driver display */ texture: THREE.CanvasTexture; /** centre screen */ centre: THREE.CanvasTexture; /** what the material shows in the middle: the painted picture, or the live one after show() */ middle: { value: THREE.Texture }; show(live: THREE.Texture | null): void; set(kmh: number, power: number, gear: string, max?: number, tell?: Tell, /** at least so many ms between two pictures, see PACE */ wait?: number): void }
/** The driver display is 2048 by 1024 pixels, and each new picture goes to the graphics card with all its small copies. So: ten a second for the driver. For a camera behind the car the display is a few pixels large: one picture when the car stops and none on the way, because one a second was a small jolt every second. */
export const PACE = { seat: 100 };
/** When the next picture of the display is due, see PACE. near = somebody can read it: the view from the seat, or the game stands and the camera goes round the car. */
export function displayPace() { let stood = false; return (near: boolean, kmh: number) => { const stands = Math.abs(kmh) < .5, now = stands && !stood; stood = stands; return near ? PACE.seat : now ? 0 : Infinity; }; }
/** What the driver display says beside speed and gear. Without it the car is parked and the lamps are off. */
export interface Tell { abs?: boolean; esc?: boolean; clock: string; belt: boolean; handbrake: boolean; left: boolean; right: boolean; lights: 'off' | 'low' | 'high'; braking: boolean; /** full scale of the rev counter and where its red part starts, in rpm */ full: number; red: number }
const text = (g: G, t: string, x: number, y: number, size: number, col: string, weight = 500, align: CanvasTextAlign = 'center') => { g.font = `${weight} ${size}px ${F}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(t, x, y); };

/** One round instrument: ring, small and large marks, numbers, lit arc and needle. */
function dial(g: G, x: number, y: number, r: number, v: number, n: number, minor: number, label: (i: number) => string, col: string, hot = 2) {
  const a0 = Math.PI * 0.77, sw = Math.PI * 1.46, at = (t: number) => a0 + sw * t, ray = (a: number, p: number, q: number) => { g.beginPath(); g.moveTo(x + Math.cos(a) * p, y + Math.sin(a) * p); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); g.stroke(); };
  const bg = g.createRadialGradient(x, y, r * 0.2, x, y, r); bg.addColorStop(0, '#0d141b'); bg.addColorStop(0.82, '#0a0f14'); bg.addColorStop(1, '#1a242d'); g.fillStyle = bg; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  g.lineCap = 'butt'; g.strokeStyle = '#46535e'; g.lineWidth = 0.8; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.lineWidth = 4.5; g.strokeStyle = '#1c262f'; g.beginPath(); g.arc(x, y, r - 5, a0, at(1)); g.stroke();
  const e = Math.min(1, Math.max(0.002, v)); g.strokeStyle = col; g.shadowColor = col; g.shadowBlur = 9; g.beginPath(); g.arc(x, y, r - 5, a0, at(e)); g.stroke(); g.shadowBlur = 0;
  for (let i = 0; i <= n * minor; i++) { const big = i % minor === 0; g.strokeStyle = i / (n * minor) > hot ? '#e2483a' : big ? '#eef3f6' : '#6d7a85'; g.lineWidth = big ? 1.5 : 0.7; ray(at(i / (n * minor)), r - 9, r - (big ? 17 : 13)); }
  for (let i = 0; i <= n; i++) text(g, label(i), x + Math.cos(at(i / n)) * (r - 26), y + Math.sin(at(i / n)) * (r - 26), 9, i / n > hot ? '#ef6a5c' : '#c6d0d8');
  g.lineCap = 'round'; g.strokeStyle = '#ff5a3c'; g.lineWidth = 2; g.shadowColor = '#ff5a3c'; g.shadowBlur = 5; ray(at(e), r * 0.47, r - 8); g.shadowBlur = 0;
}
/** The lamps of the driver display. A lamp that is off is not drawn. Belt and brake are red, they need the driver. */
function lamps(g: G, t: Tell) {
  if (t.abs) text(g, 'ABS', 235, 134, 14, '#ffc251', 700);
  if (t.esc) text(g, 'ESC', 277, 134, 14, '#ffc251', 700);
  g.lineWidth = 2.2; g.lineCap = g.lineJoin = 'round'; for (const s of [-1, 1]) if (s < 0 ? t.left : t.right) { g.fillStyle = '#4fe07c'; g.beginPath(); g.moveTo(256 + s * 54, 52); g.lineTo(256 + s * 40, 42); g.lineTo(256 + s * 40, 48); g.lineTo(256 + s * 28, 48); g.lineTo(256 + s * 28, 56); g.lineTo(256 + s * 40, 56); g.lineTo(256 + s * 40, 62); g.fill(); }
  if (t.lights !== 'off') { const high = t.lights === 'high'; g.strokeStyle = high ? '#58a6ff' : '#4fe07c'; g.beginPath(); g.moveTo(256, 44); g.arc(256, 52, 8, -Math.PI / 2, Math.PI / 2); g.closePath(); for (const y of [46, 52, 58]) { g.moveTo(251, y); g.lineTo(243, y + (high ? 0 : 3)); } g.stroke(); }
  if (t.belt) { g.strokeStyle = g.fillStyle = '#ff4d3d'; g.beginPath(); g.arc(240, 90, 4.5, 0, TAU); g.fill(); g.beginPath(); g.moveTo(232, 110); g.quadraticCurveTo(232, 98, 240, 98); g.quadraticCurveTo(248, 98, 248, 110); g.moveTo(233, 99); g.lineTo(247, 111); g.stroke(); }
  if (t.handbrake) { g.strokeStyle = '#ff4d3d'; g.beginPath(); g.arc(273, 101, 9.5, 0, TAU); g.moveTo(261, 91); g.arc(273, 101, 15, Math.PI * 1.22, Math.PI * .78, true); g.moveTo(285, 91); g.arc(273, 101, 15, -Math.PI * .22, Math.PI * .22); g.stroke(); text(g, 'P', 273, 102, 13, '#ff4d3d', 700); }
}
/** The painted screen of a car that nobody drives, in the menu, the garage and the replay. The player sees src/render/dash.ts instead. */
function centreScreen(g: G) {
  const bg = g.createLinearGradient(0, 0, 0, 256); bg.addColorStop(0, '#141b21'); bg.addColorStop(1, '#0c1115'); g.fillStyle = bg; g.fillRect(0, 0, 512, 256);
  // map: water, blocks, streets and a wide road. No route and no turn: nobody drives here
  g.save(); g.beginPath(); g.roundRect(52, 26, 296, 194, 9); g.clip(); g.fillStyle = '#1b242b'; g.fillRect(52, 26, 296, 194); g.fillStyle = '#16384a'; g.beginPath(); g.moveTo(52, 26); g.lineTo(130, 26); g.bezierCurveTo(112, 74, 96, 104, 88, 150); g.bezierCurveTo(82, 182, 66, 204, 52, 220); g.fill();
  g.translate(210, 122); g.rotate(-0.5); g.fillStyle = '#222d35'; for (let i = -7; i < 8; i++) for (let j = -6; j < 7; j++) if ((i * 7 + j * 3) % 5) g.fillRect(i * 25 + 3, j * 21 + 3, 19 - (i * j % 3) * 2, 15); g.fillStyle = '#1f3a2c'; g.fillRect(28, 24, 44, 36); g.fillRect(-97, -60, 44, 15);
  g.strokeStyle = '#3d4c57'; g.lineWidth = 2.2; for (let i = -7; i < 8; i++) { g.beginPath(); g.moveTo(i * 25, -140); g.lineTo(i * 25, 140); g.stroke(); } g.strokeStyle = '#4c5c68'; g.lineWidth = 3; for (const j of [-63, -21, 42]) { g.beginPath(); g.moveTo(-190, j); g.lineTo(190, j); g.stroke(); } g.strokeStyle = '#8b7340'; g.lineWidth = 8; g.beginPath(); g.moveTo(-190, 84); g.lineTo(190, 84); g.stroke(); g.strokeStyle = '#d6b25c'; g.lineWidth = 6; g.beginPath(); g.moveTo(-190, 84); g.lineTo(190, 84); g.stroke();
 g.restore();
  g.save(); g.translate(222, 152); g.rotate(-0.5); g.fillStyle = 'rgba(63,162,255,.22)'; g.beginPath(); g.arc(0, 0, 15, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -9); g.lineTo(6.5, 7); g.lineTo(0, 3.5); g.lineTo(-6.5, 7); g.fill(); g.restore();
  // status bar, side rail, cards, climate bar
  text(g, '24°', 60, 13, 9, '#c9d3da', 500, 'left'); text(g, 'Map', 200, 13, 9, '#eef3f6', 600); text(g, '5G', 470, 13, 8, '#c9d3da', 600); g.fillStyle = '#c9d3da'; for (let i = 0; i < 4; i++) g.fillRect(484 + i * 4, 16 - i * 2, 2.6, 2 + i * 2);
  for (let i = 0; i < 5; i++) { const y = 42 + i * 38; g.fillStyle = i ? '#1b242c' : '#2c79c9'; g.beginPath(); g.roundRect(13, y - 12, 26, 24, 7); g.fill(); g.strokeStyle = '#e8eef2'; g.lineWidth = 1.5; g.beginPath(); if (i === 0) { g.moveTo(26, y - 7); g.lineTo(31, y + 6); g.lineTo(26, y + 3); g.lineTo(21, y + 6); g.closePath(); } else if (i === 1) { g.arc(23, y + 4, 2.6, 0, TAU); g.moveTo(25.6, y + 4); g.lineTo(25.6, y - 6); g.lineTo(31, y - 7); } else if (i === 2) { g.roundRect(21.5, y - 7, 9, 14, 2); } else if (i === 3) { g.moveTo(19, y + 4); g.lineTo(21, y - 2); g.lineTo(31, y - 2); g.lineTo(33, y + 4); g.closePath(); } else { g.arc(26, y, 3, 0, TAU); g.moveTo(33, y); g.arc(26, y, 7, 0, TAU); } g.stroke(); }
  g.fillStyle = '#1a232b'; g.beginPath(); g.roundRect(358, 26, 142, 92, 9); g.fill(); const al = g.createLinearGradient(368, 36, 412, 80); al.addColorStop(0, '#c98a3f'); al.addColorStop(0.55, '#7f3b4c'); al.addColorStop(1, '#23345e'); g.fillStyle = al; g.beginPath(); g.roundRect(368, 36, 44, 44, 5); g.fill(); g.fillStyle = 'rgba(255,240,210,.85)'; g.beginPath(); g.arc(398, 50, 6, 0, TAU); g.fill();
  text(g, 'Radio', 421, 47, 11, '#f2f6f8', 600, 'left'); text(g, 'Evening drive', 421, 62, 8, '#9dabb5', 400, 'left'); g.fillStyle = '#34414c'; g.fillRect(368, 90, 122, 2.4); g.fillStyle = '#e8b465'; g.fillRect(368, 90, 74, 2.4); g.fillStyle = '#eef3f6'; g.beginPath(); g.moveTo(425, 100); g.lineTo(434, 105); g.lineTo(425, 110); g.fill(); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(429 + s * 26, 101); g.lineTo(429 + s * 33, 105); g.lineTo(429 + s * 26, 109); g.fill(); }
  g.fillStyle = '#1a232b'; g.beginPath(); g.roundRect(358, 126, 142, 94, 9); g.fill(); text(g, 'Trip', 368, 140, 9, '#9dabb5', 500, 'left'); [['Range', '412 km'], ['Average', '7.4 l'], ['Tyres', '2.4 bar']].forEach(([a, b], i) => { const y = 160 + i * 20; text(g, a, 368, y, 9.5, '#c6d0d8', 400, 'left'); text(g, b, 490, y, 10, '#f2f6f8', 600, 'right'); if (i) { g.fillStyle = '#26323b'; g.fillRect(368, y - 10, 122, 0.8); } });
  g.fillStyle = '#0a0e12'; g.fillRect(0, 228, 512, 28); for (const x of [92, 420]) { text(g, '22.0°', x, 242, 13, '#f2f6f8', 600); text(g, '‹', x - 34, 241, 15, '#7d8b96'); text(g, '›', x + 34, 241, 15, '#7d8b96'); } g.fillStyle = '#26323b'; g.beginPath(); g.roundRect(206, 238, 100, 6, 3); g.fill(); g.fillStyle = '#3fa2ff'; g.beginPath(); g.roundRect(206, 238, 46, 6, 3); g.fill();
}
/** Driver display and centre screen. `set` draws the driver display again when something on it has changed. */
export function screenTexture(max = 240): ScreenDraw | null {
  const small = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) < 900, k = small ? 2 : 4, q = canvas(k), m = canvas(k); if (!q || !m) return null; const [c, g] = q, tex = (e: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }, texture = tex(c), centre = tex(m[0]); centreScreen(m[1]);
  let last = '', when = 0; const set = (kmh: number, power: number, gear: string, mx = max, tell?: Tell, wait = PACE.seat) => {
    const key = [Math.round(kmh), Math.round(power * 60), gear, ...Object.values(tell ?? {})].join(), now = performance.now(); if (key === last || (now - when < wait && last)) return; last = key; when = now;
    const bg = g.createLinearGradient(0, 0, 0, 256); bg.addColorStop(0, '#0a0f14'); bg.addColorStop(1, '#05080a'); g.fillStyle = bg; g.fillRect(0, 0, 512, 256);
    dial(g, 108, 128, 88, kmh / mx, mx / 40, 4, i => String(i * 40), '#e8b465'); const full = tell?.full ?? 8000; dial(g, 404, 128, 88, power, 8, 5, i => String(i * full / 8000), '#7fc7c0', (tell?.red ?? 6400) / full);
    text(g, String(Math.round(kmh)), 108, 122, 36, '#ffffff', 600); text(g, 'km/h', 108, 148, 10, '#93a1ab'); text(g, gear, 404, 122, 34, '#ffffff', 600); text(g, '× 1000', 404, 148, 8.5, '#93a1ab');
    // the car from behind, its lamps follow the pedal
    g.fillStyle = '#d9e0e5'; g.beginPath(); g.moveTo(240, 180); g.lineTo(243, 168); g.quadraticCurveTo(244, 160, 250, 159); g.lineTo(262, 159); g.quadraticCurveTo(268, 160, 269, 168); g.lineTo(272, 180); g.lineTo(272, 189); g.lineTo(240, 189); g.fill(); g.fillStyle = '#121a20'; g.beginPath(); g.moveTo(245, 169); g.lineTo(247.5, 162.5); g.lineTo(264.5, 162.5); g.lineTo(267, 169); g.fill(); g.fillStyle = tell?.braking ? '#ff4a35' : '#5c1d18'; g.fillRect(241.5, 175, 7, 3.4); g.fillRect(263.5, 175, 7, 3.4);
    if (tell) { text(g, tell.clock, 256, 26, 12, '#c6d0d8', 600); lamps(g, tell); } texture.needsUpdate = true;
  };
  const middle = { value: centre as THREE.Texture }; set(0, 0.06, 'P'); return { texture, centre, middle, set, show: t => { middle.value = t ?? centre; } };
}
