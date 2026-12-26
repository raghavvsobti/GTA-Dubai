/** Number plates of Dubai drawn on a canvas. White long plate: code letter, the name of the emirate in two scripts, number with five digits. All numbers here start with a zero, so none of them should match a real car. */
import * as THREE from 'three';

const CODES = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', FACE = '"DIN Condensed", "Oswald", "Bahnschrift", "Roboto Condensed", "Arial Narrow", "Liberation Sans Narrow", Arial, sans-serif';
export const codeOf = (num: string) => CODES[(+num * 7 + 3) % 26];
/** Text squeezed or stretched to a fixed width, as the dies of the plate shop have it. */
function fit(g: CanvasRenderingContext2D, t: string, x: number, y: number, w: number, h: number) { const m = g.measureText(t), a = m.actualBoundingBoxAscent, d = m.actualBoundingBoxDescent, l = m.actualBoundingBoxLeft, r = m.actualBoundingBoxRight; g.save(); g.translate(x, y); g.scale(w / Math.max(1, l + r), h / Math.max(1, a + d)); g.fillText(t, l, a); g.restore(); }
/** The digit 1 as an outline: a squeezed glyph loses its stem. */
function one(g: CanvasRenderingContext2D, x: number, y: number, h: number) { const s = h * 0.15; g.beginPath(); g.moveTo(x + s, y); g.lineTo(x + s, y + h); g.lineTo(x - s * 0.1, y + h); g.lineTo(x - s * 0.1, y + h * 0.2); g.lineTo(x - s * 1.7, y + h * 0.33); g.lineTo(x - s * 1.7, y + h * 0.17); g.lineTo(x, y); g.closePath(); g.fill(); }
/** One plate in the box x, y, w, h. `relief` draws the height of the pressed letters in greys instead of the colours. */
export function drawPlate(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, num: string, code = codeOf(num), relief = false) {
  const u = h / 110, bg = relief ? '#404040' : '#f4f4f0', ink = relief ? '#e0e0e0' : '#111216'; g.save(); g.translate(x, y); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = ink; g.lineWidth = 3.6 * u; g.beginPath(); g.roundRect(4 * u, 4 * u, w - 8 * u, h - 8 * u, 9 * u); g.stroke(); g.fillStyle = ink; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.font = `600 ${100 * u}px ${FACE}`; const top = 21 * u, tall = 68 * u; fit(g, code, 30 * u, top, (code === 'I' ? 12 : code === 'M' || code === 'W' ? 50 : 40) * u, tall);
  g.font = `700 ${40 * u}px "Noto Naskh Arabic", "Geeza Pro", Tahoma, Arial, sans-serif`; fit(g, 'دبي', 101 * u, 22 * u, 54 * u, 31 * u); g.font = `700 ${30 * u}px Arial, sans-serif`; fit(g, 'DUBAI', 98 * u, 69 * u, 60 * u, 17 * u);
  g.font = `600 ${100 * u}px ${FACE}`; const n = num.length, x0 = 186 * u, step = (w - x0 - 22 * u) / n; for (let i = 0; i < n; i++) { const c = num[i], cw = 41 * u, at = x0 + step * i; if (c === '1') one(g, at + step / 2, top, tall); else fit(g, c, at + (step - cw) / 2, top, cw, tall); }
  g.restore();
}
function canvas(w: number, h: number) { if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); return g && typeof g.roundRect === 'function' ? { c, g } : null; }
/** Plate of the player's car with a relief for the pressed letters. */
export function plateMaps(num: string): { map: THREE.Texture; bump: THREE.Texture } | null {
  const a = canvas(2048, 433), b = canvas(1024, 217); if (!a || !b) return null; drawPlate(a.g, 0, 0, 2048, 433, num); b.g.filter = 'blur(2px)'; drawPlate(b.g, 0, 0, 1024, 217, num, undefined, true);
  const map = new THREE.CanvasTexture(a.c), bump = new THREE.CanvasTexture(b.c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; bump.anisotropy = 4; return { map, bump };
}
/** Sheet with 8 by 16 plates for the traffic. The shader picks one for each car. */
export const SHEET: readonly [cols: number, rows: number] = [8, 16];
let sheet: THREE.Texture | null = null;
export function plateSheet(small = false): THREE.Texture {
  if (sheet) return sheet; const [nx, ny] = SHEET, w = small ? 256 : 512, h = small ? 64 : 128, q = canvas(nx * w, ny * h);
  if (!q) { sheet = new THREE.DataTexture(new Uint8Array([240, 240, 236, 255]), 1, 1); sheet.needsUpdate = true; return sheet; }
  for (let i = 0; i < nx * ny; i++) drawPlate(q.g, (i % nx) * w, Math.floor(i / nx) * h, w, h, String(1009 + i * 67 + (i * i * 31) % 53).padStart(5, '0'), CODES[(i * 11 + 5) % 26]);
  sheet = new THREE.CanvasTexture(q.c); sheet.colorSpace = THREE.SRGBColorSpace; sheet.anisotropy = 8; sheet.generateMipmaps = true; return sheet;
}
