/** The picture of a finished drive. Everything on it comes from the drive itself. A name stands on it only when the player types one. */
import type { JourneyResult } from '../../game/api';

export const W = 1080, H = 1350;
export interface CardText { app: string; title: string; score: string; scoreWord: string; facts: string[]; name: string; credit: string }
export interface Words { app: string; score: string; credit: string; title: string; car: string; dist: string; date: string; score_n: string }
/** name = what the player typed on the card. The name of the profile never comes in here. */
export const cardText = (w: Words, name: string): CardText => ({ app: w.app, title: w.title, score: w.score_n, scoreWord: w.score, facts: [w.car, w.dist, w.date].filter(Boolean), name: name.trim().slice(0, 24), credit: w.credit });

/** The driven way inside a box, north up, as x and y in turns. At most 400 points. */
export function fitLine(path: ArrayLike<number>, x: number, y: number, w: number, h: number): number[] {
  const n = path.length >> 1; if (n < 2) return []; let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < n; i++) { a = Math.min(a, path[i * 2]); c = Math.max(c, path[i * 2]); b = Math.min(b, path[i * 2 + 1]); d = Math.max(d, path[i * 2 + 1]); }
  const k = Math.min(w / Math.max(1, c - a), h / Math.max(1, d - b)), ox = x + (w - (c - a) * k) / 2, oy = y + (h - (d - b) * k) / 2, step = Math.max(1, Math.ceil(n / 400)), out: number[] = []; for (let i = 0; i < n; i += step) out.push(ox + (path[i * 2] - a) * k, oy + (d - path[i * 2 + 1]) * k); out.push(ox + (path[n * 2 - 2] - a) * k, oy + (d - path[n * 2 - 1]) * k); return out;
}
export const cardFile = (r: Pick<JourneyResult, 'date'>) => `drive-dubai-${r.date.slice(0, 10)}.jpg`;

/** A photo without light: nothing was drawn, or the device threw the frame away. rgba = pixels of a small copy. */
export function isDark(rgba: ArrayLike<number>): boolean { let n = 0; for (let i = 0; i < rgba.length; i += 4) if (rgba[i] + rgba[i + 1] + rgba[i + 2] > 36) n++; return n < rgba.length / 4 * .05; }
/** The photo as a bitmap, null when it is missing or black. */
async function light(photo: Blob | null): Promise<ImageBitmap | null> { const b = photo && await createImageBitmap(photo).catch(() => null); if (!b) return null; const c = document.createElement('canvas'); c.width = 32; c.height = 18; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(b, 0, 0, 32, 18); if (!isDark(g.getImageData(0, 0, 32, 18).data)) return b; b.close(); return null; }

const FONT = "'Readex Pro Variable', Mukta, sans-serif";
/** Smaller letters until the text fits. */
function fit(g: CanvasRenderingContext2D, s: string, size: number, weight: number, room: number) { do g.font = `${weight} ${size}px ${FONT}`; while (g.measureText(s).width > room && (size -= 2) > 20); return size; }
export async function drawCard(cv: HTMLCanvasElement, t: CardText, path: ArrayLike<number>, photo: Blob | null, dir: 'ltr' | 'rtl') {
  cv.width = W; cv.height = H; const g = cv.getContext('2d')!, P = 740, rtl = dir === 'rtl', x0 = rtl ? W - 84 : 84; g.fillStyle = '#0b2a33'; g.fillRect(0, 0, W, H);
  const b = await light(photo); if (b) { const k = Math.max(W / b.width, P / b.height); g.drawImage(b, (W - b.width * k) / 2, (P - b.height * k) / 2, b.width * k, b.height * k); g.fillStyle = '#0b2a33'; g.fillRect(0, P, W, H - P); b.close(); }
  else { const l = fitLine(path, 120, 190, W - 240, P - 320); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#2f5a66'; g.lineWidth = 30; g.beginPath(); for (let i = 0; i < l.length; i += 2) g.lineTo(l[i], l[i + 1]); g.stroke(); }
  const s = g.createLinearGradient(0, 0, 0, 230); s.addColorStop(0, 'rgb(7 24 31 / .8)'); s.addColorStop(1, 'rgb(7 24 31 / 0)'); g.fillStyle = s; g.fillRect(0, 0, W, 230);
  g.direction = dir; g.textAlign = 'start'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fbfcf8'; fit(g, t.app, 62, 700, 700); g.fillText(t.app, rtl ? W - 60 : 60, 104);
  // The panel is one of the signs of the game.
  g.fillStyle = '#0e5a60'; g.beginPath(); g.roundRect(36, P - 40, W - 72, H - P - 28, 28); g.fill(); g.strokeStyle = '#fbfcf8'; g.lineWidth = 6; g.beginPath(); g.roundRect(50, P - 26, W - 100, H - P - 56, 20); g.stroke();
  const mx = rtl ? 84 : W - 84 - 380, my = P + 100, line = fitLine(path, mx + 34, my + 34, 312, 312); g.fillStyle = '#0b2a33'; g.beginPath(); g.roundRect(mx, my, 380, 380, 18); g.fill();
  if (line.length) { g.lineJoin = g.lineCap = 'round'; for (const [c, w] of [['#fbfcf8', 16], ['#f5a623', 9]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = 0; i < line.length; i += 2) g.lineTo(line[i], line[i + 1]); g.stroke(); } for (const [i, c] of [[0, '#fbfcf8'], [line.length - 2, '#f5a623']] as const) { g.fillStyle = c; g.strokeStyle = '#0b2a33'; g.lineWidth = 6; g.beginPath(); g.arc(line[i], line[i + 1], 17, 0, 7); g.fill(); g.stroke(); } }
  g.fillStyle = '#fbfcf8'; fit(g, t.title, 50, 600, W - 168); g.fillText(t.title, x0, P + 58); g.font = `700 190px ${FONT}`; g.fillText(t.score, x0, P + 270); g.font = `500 34px ${FONT}`; g.fillText(t.scoreWord, x0, P + 322);
  t.facts.forEach((f, i) => { fit(g, f, 34, 500, 500); g.fillText(f, x0, P + 384 + i * 46); }); if (t.name) { fit(g, t.name, 44, 700, 640); g.textAlign = 'end'; g.fillText(t.name, rtl ? 60 : W - 60, 100); g.textAlign = 'start'; }
  g.font = `400 20px ${FONT}`; g.direction = 'ltr'; g.textAlign = 'center'; g.fillStyle = '#c9dcd8'; g.fillText(t.credit, W / 2, H - 22);
}
export const toBlob = (cv: HTMLCanvasElement) => new Promise<Blob | null>(ok => cv.toBlob(ok, 'image/jpeg', .9));
