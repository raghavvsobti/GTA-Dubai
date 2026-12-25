/** Canvas textures for plates and dashboard screens. Return null where there is no DOM. */
import * as THREE from 'three';

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); return g ? [c, g] : null;
}
const CODES = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
/** Long private plate of Dubai: code letter, the name of the emirate in two scripts, number. The letter follows from the number. Real private plates do not start with a zero as far as we know, so none of these should match a car. */
export function plateTexture(num: string, code = CODES[(+num * 7 + 3) % 26]): THREE.Texture | null {
  const q = canvas(512, 112); if (!q) return null; const [c, g] = q;
  g.fillStyle = '#f3f3ef'; g.fillRect(0, 0, 512, 112); g.strokeStyle = '#15161a'; g.lineWidth = 5; g.beginPath(); g.roundRect(5, 5, 502, 102, 10); g.stroke();
  g.fillStyle = '#14151a'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = '700 74px "DIN Condensed", "Arial Narrow", Arial, sans-serif'; g.fillText(code, 82, 60); g.fillText(num.split('').join(' '), 352, 60);
  g.font = '700 25px Arial, sans-serif'; g.fillText('دبي', 180, 40); g.font = '700 19px Arial, sans-serif'; g.fillText('DUBAI', 180, 74);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export interface ScreenDraw { texture: THREE.CanvasTexture; set(kmh: number, power: number, gear: string, max?: number): void }
/** Left half: driver display. Right half: centre screen. `set` redraws the driver display. */
export function screenTexture(max = 240): ScreenDraw | null {
  const q = canvas(1024, 256); if (!q) return null; const [c, g] = q; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const dial = (x: number, v: number, n: number, label: (i: number) => string, col: string) => {
    const a0 = Math.PI * 0.78, a1 = Math.PI * 2.22, r = 78; g.lineCap = 'butt'; g.lineWidth = 7; g.strokeStyle = '#1d2630'; g.beginPath(); g.arc(x, 128, r, a0, a1); g.stroke(); g.strokeStyle = col; g.beginPath(); g.arc(x, 128, r, a0, a0 + (a1 - a0) * Math.min(1, Math.max(0.004, v))); g.stroke();
    g.fillStyle = '#aeb9c2'; g.font = '500 11px Arial, sans-serif'; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; g.strokeStyle = '#d5dde3'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + Math.cos(a) * 73, 128 + Math.sin(a) * 73); g.lineTo(x + Math.cos(a) * 66, 128 + Math.sin(a) * 66); g.stroke(); g.fillText(label(i), x + Math.cos(a) * 54, 128 + Math.sin(a) * 54); }
  };
  const set = (kmh: number, power: number, gear: string, mx = max) => {
    g.fillStyle = '#05080b'; g.fillRect(0, 0, 512, 256); g.textAlign = 'center'; g.textBaseline = 'middle';
    dial(110, kmh / mx, mx / 40, i => String(i * 40), '#e8b465'); dial(402, power, 8, i => String(i), '#7fc7c0');
    g.fillStyle = '#ffffff'; g.font = '600 34px Arial, sans-serif'; g.fillText(String(Math.round(kmh)), 110, 124); g.font = '500 12px Arial, sans-serif'; g.fillStyle = '#93a1ab'; g.fillText('km/h', 110, 150);
    g.fillStyle = '#ffffff'; g.font = '600 30px Arial, sans-serif'; g.fillText(gear, 402, 128); g.fillStyle = '#182028'; g.fillRect(212, 58, 88, 140); g.fillStyle = '#3a4650'; g.beginPath(); g.moveTo(236, 194); g.lineTo(250, 70); g.lineTo(262, 70); g.lineTo(276, 194); g.fill(); g.strokeStyle = '#e8b465'; g.lineWidth = 5; g.beginPath(); g.moveTo(256, 192); g.lineTo(256, 92); g.stroke();
    t.needsUpdate = true;
  };
  // centre screen: an abstract map with a side rail
  g.fillStyle = '#10161b'; g.fillRect(512, 0, 512, 256); g.fillStyle = '#18222a'; for (const [x, y, w, h] of [[590, 14, 120, 70], [730, 14, 90, 70], [590, 100, 80, 60], [690, 100, 130, 60], [590, 176, 230, 66]]) g.fillRect(x, y, w, h);
  g.strokeStyle = '#33444f'; g.lineWidth = 9; g.beginPath(); g.moveTo(574, 92); g.lineTo(846, 92); g.moveTo(574, 168); g.lineTo(846, 168); g.moveTo(720, 0); g.lineTo(720, 256); g.stroke(); g.strokeStyle = '#e8b465'; g.lineWidth = 7; g.beginPath(); g.moveTo(640, 256); g.lineTo(640, 168); g.lineTo(720, 168); g.lineTo(720, 20); g.stroke(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(640, 206, 8, 0, 7); g.fill();
  g.fillStyle = '#0a0e12'; g.fillRect(512, 0, 56, 256); g.fillStyle = '#5b6a75'; for (let i = 0; i < 4; i++) { g.beginPath(); g.roundRect(528, 26 + i * 56, 24, 24, 6); g.fill(); }
  g.fillStyle = '#0a0e12'; g.fillRect(852, 0, 172, 256); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#e9eef1'; g.font = '600 30px Arial, sans-serif'; g.fillText('24°', 872, 44); g.fillStyle = '#93a1ab'; g.font = '500 14px Arial, sans-serif'; g.fillText('Cabin', 872, 72); g.fillStyle = '#1b252d'; g.fillRect(872, 100, 132, 58); g.fillRect(872, 172, 132, 58); g.fillStyle = '#e9eef1'; g.fillText('Radio', 884, 129); g.fillText('Phone', 884, 201);
  set(0, 0.06, 'P'); return { texture: t, set };
}
